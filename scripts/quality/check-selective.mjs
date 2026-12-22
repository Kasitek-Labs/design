#!/usr/bin/env node
// Builds tiny selective imports from the packed artifact with Vite and checks
// that unrelated features are tree-shaken out and compressed budgets hold.
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { build } from "vite";
import { packConsumer } from "./package-harness.mjs";
import { formatBytes, readJson } from "./lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(here, "../..");

const CASES = [
  {
    id: "primitives",
    code: 'import { Button, DesignProvider } from "@kasitek-labs/design";\nconsole.log(Button, DesignProvider);\n',
    forbidden: [
      ["kt-chart", "charts"],
      ["kt-codeblock", "editor"],
      ["kt-chat-composer-", "chat"],
      ["kt-switcher-chevron", "shell"],
      ["kt-table", "table"],
    ],
  },
  {
    id: "icons",
    code: 'import { Plus } from "@kasitek-labs/design/icons";\nconsole.log(Plus);\n',
    forbidden: [
      ["kt-chart", "charts"],
      ["kt-codeblock", "editor"],
      ["kt-chat-composer-", "chat"],
      ["kt-table", "table"],
    ],
  },
  {
    id: "table",
    code: 'import { DataTable } from "@kasitek-labs/design/table";\nconsole.log(DataTable);\n',
    forbidden: [
      ["kt-chart", "charts"],
      ["kt-codeblock", "editor"],
      ["kt-chat-composer-", "chat"],
      ["kt-switcher-chevron", "shell"],
    ],
  },
  {
    id: "charts",
    code: 'import { Sparkline } from "@kasitek-labs/design/charts";\nconsole.log(Sparkline);\n',
    forbidden: [
      ["kt-codeblock", "editor"],
      ["kt-chat-composer-", "chat"],
      ["kt-switcher-chevron", "shell"],
    ],
  },
  {
    id: "editor",
    code: 'import { Markdown } from "@kasitek-labs/design/editor";\nconsole.log(Markdown);\n',
    forbidden: [
      ["kt-chart", "charts"],
      ["kt-chat-composer-", "chat"],
      ["kt-switcher-chevron", "shell"],
    ],
  },
];

function parseArgs(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === "--help" || arg === "-h") options.help = true;
    else if (arg === "--json") options.json = true;
    else if (arg.startsWith("--")) {
      const value = argv[++index];
      if (value === undefined) throw new Error(`${arg} requires a value`);
      if (arg === "--root") options.root = resolve(process.cwd(), value);
      else if (arg === "--budgets")
        options.budgets = resolve(process.cwd(), value);
      else throw new Error(`Unknown option ${arg}`);
    } else throw new Error(`Unexpected argument ${arg}`);
  }
  return options;
}

function listFiles(dir) {
  const result = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) result.push(...listFiles(path));
    else result.push(path);
  }
  return result;
}

async function buildCase(consumerDir, workDir, testCase) {
  const entriesDir = join(consumerDir, "selective-entries");
  mkdirSync(entriesDir, { recursive: true });
  const entry = join(entriesDir, `${testCase.id}.js`);
  writeFileSync(entry, testCase.code);
  const outDir = join(workDir, "selective-out", testCase.id);
  await build({
    configFile: false,
    root: consumerDir,
    logLevel: "silent",
    build: {
      write: true,
      emptyOutDir: true,
      minify: "esbuild",
      target: "es2022",
      outDir,
      rollupOptions: {
        input: entry,
        external: [
          "react",
          "react-dom",
          "react/jsx-runtime",
          "react/jsx-dev-runtime",
        ],
        output: {
          format: "es",
          entryFileNames: "bundle.js",
          chunkFileNames: "chunk-[hash].js",
          assetFileNames: "asset-[name][extname]",
        },
      },
    },
  });
  const files = listFiles(outDir);
  let raw = 0;
  let gzip = 0;
  let code = "";
  for (const file of files) {
    const buffer = readFileSync(file);
    raw += buffer.length;
    gzip += gzipSync(buffer, { level: 9 }).length;
    code += buffer.toString("utf8");
  }
  return { id: testCase.id, raw, gzip, files: files.length, code };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log(`Usage: node scripts/quality/check-selective.mjs [--root <repo>] [--budgets <file>] [--json]

Packs @kasitek-labs/design, builds isolated imports (primitives, icons, table, charts, editor)
with Vite from the packed artifact and verifies unrelated feature markers are absent.
Compressed gzip budgets live under "selective" in scripts/quality/budgets.json.`);
    return;
  }
  const root = options.root ?? repositoryRoot;
  const budgetsPath = options.budgets ?? join(here, "budgets.json");
  const budgets = readJson(budgetsPath, "budget config");
  const packageDir = join(root, "packages/design");
  if (
    !statSync(join(packageDir, "dist"), {
      throwIfNoEntry: false,
    })?.isDirectory()
  ) {
    console.error(
      "Selective import check needs built dist. Run `npm run build` first (this check never edits workspace dist).",
    );
    process.exitCode = 1;
    return;
  }
  let pack;
  try {
    pack = packConsumer({ packageDir, workspaceRoot: root });
  } catch (error) {
    console.error(
      `Selective import check could not pack the package: ${error.message}`,
    );
    process.exitCode = 1;
    return;
  }
  const results = [];
  try {
    for (const testCase of CASES) {
      const built = await buildCase(pack.consumer, pack.tmp, testCase);
      const forbiddenHits = testCase.forbidden
        .filter(([marker]) => built.code.includes(marker))
        .map(([, feature]) => feature);
      const markerHits = testCase.forbidden
        .filter(([marker]) => built.code.includes(marker))
        .map(([marker]) => marker);
      const limit = budgets.selective?.[testCase.id];
      const errors = [];
      if (forbiddenHits.length) {
        errors.push(
          `Importing "${testCase.id}" pulled in unrelated feature output (${[...new Set(forbiddenHits)].join(", ")}; markers ${markerHits.join(", ")}).`,
        );
      }
      if (typeof limit !== "number") {
        errors.push(
          `Missing numeric selective.${testCase.id} budget in ${budgetsPath}.`,
        );
      } else if (built.gzip > limit) {
        errors.push(
          `Selective "${testCase.id}" bundle is ${formatBytes(built.gzip)} compressed, over the ${formatBytes(limit)} budget by ${formatBytes(built.gzip - limit)}.`,
        );
      }
      results.push({ ...built, code: undefined, limit, errors });
    }
  } finally {
    pack.cleanup();
  }
  const failed = results.filter((item) => item.errors.length > 0);
  if (options.json) {
    console.log(
      JSON.stringify(
        {
          ok: failed.length === 0,
          budgets: budgetsPath,
          results: results.map(({ id, raw, gzip, files, limit, errors }) => ({
            id,
            rawBytes: raw,
            gzipBytes: gzip,
            files,
            budgetBytes: limit,
            errors,
          })),
        },
        null,
        2,
      ),
    );
  } else {
    console.log("KasiTek selective import isolation & budgets");
    for (const item of results) {
      const status = item.errors.length ? "FAIL" : "PASS";
      console.log(
        `  ${status}  ${item.id.padEnd(11)} ${formatBytes(item.gzip).padStart(9)} gzip / ${formatBytes(item.limit ?? 0).padStart(9)} budget (${item.files} file${item.files === 1 ? "" : "s"})`,
      );
      for (const error of item.errors) console.log(`        - ${error}`);
    }
    console.log(
      failed.length
        ? `\nFAIL  ${failed.length} selective import case(s) failed. Trim imports or submit a reviewed budgets.json change.`
        : `\nPASS  ${results.length} selective import cases within budget and isolated.`,
    );
  }
  if (failed.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error.stack || error.message);
  process.exit(1);
});

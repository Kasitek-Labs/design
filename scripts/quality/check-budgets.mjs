#!/usr/bin/env node
// Measures compressed package, packed tarball and built hub artifacts against
// docs/quality/bundle-budgets.md limits. Reads existing build output only.
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { run } from "./package-harness.mjs";
import { formatBytes, readJson } from "./lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(here, "../..");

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
  const files = [];
  if (!existsSync(dir)) return files;
  for (const entry of readdirSync(dir).sort()) {
    const path = join(dir, entry);
    const info = statSync(path);
    if (info.isDirectory()) files.push(...listFiles(path));
    else files.push(path);
  }
  return files;
}

function measure(dir) {
  const files = listFiles(dir);
  let raw = 0;
  let gzip = 0;
  for (const file of files) {
    const buffer = readFileSync(file);
    raw += buffer.length;
    gzip += gzipSync(buffer, { level: 9 }).length;
  }
  return { files: files.length, raw, gzip };
}

function measurePackageDist(distDir) {
  const files = listFiles(distDir);
  const totals = {
    styles: { raw: 0, gzip: 0, files: 0 },
    js: { raw: 0, gzip: 0, files: 0 },
    fonts: { raw: 0, gzip: 0, files: 0 },
    other: { raw: 0, gzip: 0, files: 0 },
  };
  let raw = 0;
  let gzip = 0;
  for (const file of files) {
    const buffer = readFileSync(file);
    const gz = gzipSync(buffer, { level: 9 }).length;
    const ext = extname(file).toLowerCase();
    const bucket =
      ext === ".css"
        ? "styles"
        : [".js", ".mjs"].includes(ext)
          ? "js"
          : [".woff2", ".woff", ".ttf", ".otf"].includes(ext)
            ? "fonts"
            : "other";
    totals[bucket].raw += buffer.length;
    totals[bucket].gzip += gz;
    totals[bucket].files++;
    raw += buffer.length;
    gzip += gz;
  }
  return { files: files.length, raw, gzip, buckets: totals };
}

function measureTarball(packageDir) {
  const tmp = mkdtempSync(join(tmpdir(), "kt-budget-pack-"));
  try {
    const output = run(
      "npm",
      ["pack", "--ignore-scripts", "--json", "--pack-destination", tmp],
      packageDir,
      { describe: "npm pack" },
    );
    const packed = JSON.parse(output);
    const filename = packed[0]?.filename;
    if (!filename) throw new Error("npm pack returned no filename.");
    const path = join(tmp, filename);
    return { filename, bytes: statSync(path).size };
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log(`Usage: node scripts/quality/check-budgets.mjs [--root <repo>] [--budgets <file>] [--json]

Reads packages/design/dist and apps/site/dist, packs a temporary tarball and compares
gzip/file sizes against scripts/quality/budgets.json. Run npm run build first.`);
    return;
  }
  const root = options.root ?? repositoryRoot;
  const budgetsPath = options.budgets ?? join(here, "budgets.json");
  const budgets = readJson(budgetsPath, "budget config");
  const limits = budgets.limits ?? {};
  const packageDir = join(root, "packages/design");
  const packageDist = join(packageDir, "dist");
  const siteDist = join(root, "apps/site/dist");
  const errors = [];
  if (
    !existsSync(packageDist) ||
    statSync(packageDist).isDirectory() === false
  ) {
    errors.push(
      `Package dist not found at ${relative(root, packageDist) || packageDist}. Run \`npm run build\` first.`,
    );
  }
  if (!existsSync(siteDist) || statSync(siteDist).isDirectory() === false) {
    errors.push(
      `Hub dist not found at ${relative(root, siteDist) || siteDist}. Run \`npm run build\` first.`,
    );
  }
  if (errors.length) {
    for (const error of errors)
      console.error(`Budgets cannot be measured: ${error}`);
    process.exitCode = 1;
    return;
  }
  let pkg;
  let site;
  let tarball;
  try {
    pkg = measurePackageDist(packageDist);
    site = measure(siteDist);
    tarball = measureTarball(packageDir);
  } catch (error) {
    console.error(`Budget measurement failed: ${error.message}`);
    process.exitCode = 1;
    return;
  }
  const measured = [
    {
      key: "package.styles.gzip",
      actual: pkg.buckets.styles.gzip,
      detail: `${pkg.buckets.styles.files} stylesheet file(s)`,
    },
    {
      key: "package.js.gzip",
      actual: pkg.buckets.js.gzip,
      detail: `${pkg.buckets.js.files} JS file(s)`,
    },
    {
      key: "package.fonts.raw",
      actual: pkg.buckets.fonts.raw,
      detail: `${pkg.buckets.fonts.files} bundled font file(s), pinned by lockfile`,
    },
    {
      key: "package.total.gzip",
      actual: pkg.gzip,
      detail: `${pkg.files} file(s), sum of per-file gzip`,
    },
    {
      key: "site.dist.raw",
      actual: site.raw,
      detail: `${site.files} built hub file(s)`,
    },
    {
      key: "site.dist.gzip",
      actual: site.gzip,
      detail: `${site.files} built hub file(s), sum of per-file gzip`,
    },
    {
      key: "packed.tarball.raw",
      actual: tarball.bytes,
      detail: `${tarball.filename}`,
    },
  ];
  const results = measured.map((item) => {
    const limit = limits[item.key];
    const itemErrors = [];
    if (typeof limit !== "number" || limit <= 0) {
      itemErrors.push(
        `Missing numeric limit "${item.key}" in ${relative(root, budgetsPath) || budgetsPath}.`,
      );
    } else if (item.actual > limit) {
      itemErrors.push(
        `${item.key} is ${formatBytes(item.actual)}, over the ${formatBytes(limit)} budget by ${formatBytes(item.actual - limit)}.`,
      );
    }
    return {
      ...item,
      limit: limit ?? null,
      status: itemErrors.length ? "FAIL" : "PASS",
      errors: itemErrors,
    };
  });
  const failed = results.filter((item) => item.errors.length);
  if (options.json) {
    console.log(
      JSON.stringify(
        {
          ok: failed.length === 0,
          budgets: budgetsPath,
          results: results.map(
            ({ key, actual, limit, status, detail, errors }) => ({
              key,
              actual,
              limit,
              status,
              detail,
              errors,
            }),
          ),
        },
        null,
        2,
      ),
    );
  } else {
    console.log("KasiTek bundle budgets");
    for (const item of results) {
      const ratio = item.limit
        ? `${Math.round((item.actual / item.limit) * 100)}% of budget`
        : "no budget";
      console.log(
        `  ${item.status}  ${item.key.padEnd(22)} ${formatBytes(item.actual).padStart(10)} <= ${formatBytes(item.limit ?? 0).padStart(10)}  (${ratio}; ${item.detail})`,
      );
      for (const error of item.errors) console.log(`        - ${error}`);
    }
    console.log(
      failed.length
        ? `\nFAIL  ${failed.length} budget(s) exceeded or unmeasured. Reduce output or update budgets.json with justification after review.`
        : `\nPASS  ${results.length} bundle budgets within limits.`,
    );
  }
  if (failed.length) process.exitCode = 1;
}

main();

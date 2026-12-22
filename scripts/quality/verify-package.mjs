#!/usr/bin/env node
// Verifies the packed @kasitek-labs/design artifact without publishing or
// workspace aliases: tarball contents, export map, runtime entry imports,
// and TypeScript consumer tests against the packed declarations.
import { cpSync, existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { packConsumer, run } from "./package-harness.mjs";
import { formatBytes } from "./lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(here, "../..");
const typeFixture = join(here, "fixtures/types");
const packageName = "@kasitek-labs/design";

function parseArgs(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === "--help" || arg === "-h") options.help = true;
    else if (arg === "--json") options.json = true;
    else if (arg.startsWith("--")) {
      const value = argv[++index];
      if (value === undefined) throw new Error(`${arg} requires a value`);
      if (arg === "--package-dir")
        options.packageDir = resolve(process.cwd(), value);
      else if (arg === "--workspace-root")
        options.workspaceRoot = resolve(process.cwd(), value);
      else throw new Error(`Unknown option ${arg}`);
    } else throw new Error(`Unexpected argument ${arg}`);
  }
  return options;
}

function normalizeTarget(target) {
  return target.replace(/^\.\//, "");
}

export function verifyPack(pack, { workspaceRoot = repositoryRoot } = {}) {
  const checks = [];
  const errors = [];
  const manifest = pack.manifest;
  const files = new Set(pack.files);
  const ok = (label) => checks.push(label);
  const fail = (message, fix) => errors.push({ message, fix });

  const forbidden = pack.files.filter(
    (file) =>
      file.startsWith("src/") ||
      file.startsWith("test/") ||
      file.startsWith("tests/") ||
      file.includes("node_modules/"),
  );
  if (forbidden.length) {
    fail(
      `Tarball includes source/test output that should not be published: ${forbidden.slice(0, 5).join(", ")}`,
      "Keep files restricted to dist in packages/design/package.json and rebuild.",
    );
  } else {
    ok(
      `tarball contains built files only (${pack.files.length} files, ${formatBytes(pack.tarballSize)})`,
    );
  }

  if (manifest.name !== packageName) {
    fail(
      `Unexpected package name ${manifest.name}; expected ${packageName}.`,
      "Restore the public package name in package.json.",
    );
  }
  if (!manifest.exports || typeof manifest.exports !== "object") {
    fail(
      "package.json has no exports map.",
      "Declare public entrypoints in package.json exports.",
    );
  }

  const exports =
    manifest.exports && typeof manifest.exports === "object"
      ? manifest.exports
      : {};
  const jsSpecifiers = [];
  let checkedTargets = 0;

  if (manifest.types) {
    const typesTarget = normalizeTarget(manifest.types);
    checkedTargets++;
    if (!files.has(typesTarget)) {
      fail(
        `package.json types target "${manifest.types}" is missing from the tarball.`,
        "Build declarations before packing (npm run build).",
      );
    }
  }

  for (const [subpath, entry] of Object.entries(exports)) {
    const specifier = `${packageName}${subpath === "." ? "" : subpath.slice(1)}`;
    if (typeof entry === "string") {
      const target = normalizeTarget(entry);
      checkedTargets++;
      if (!files.has(target)) {
        fail(
          `Export ${subpath} points to "${entry}", which is missing from the packed artifact.`,
          "Run npm run build and make sure the target path matches the built file.",
        );
      }
      if (target.endsWith(".css")) {
        if (!existsSync(join(pack.installedDir, target))) {
          fail(
            `Extracted package is missing stylesheet "${entry}".`,
            "Rebuild assets so styles.css is copied into dist.",
          );
        }
      }
      continue;
    }
    if (!entry || typeof entry !== "object") {
      fail(
        `Export ${subpath} must be a path string or condition object.`,
        "Use the documented types/import condition shape.",
      );
      continue;
    }
    if (!entry.types) {
      fail(
        `Export ${subpath} has no "types" condition.`,
        "Add a types declaration for every JS entrypoint.",
      );
    }
    if (!entry.import) {
      fail(
        `Export ${subpath} has no "import" condition.`,
        "Add an ESM import target for every JS entrypoint.",
      );
    }
    let hasValidTarget = true;
    for (const [condition, value] of Object.entries(entry)) {
      if (typeof value !== "string") {
        fail(
          `Export ${subpath} condition "${condition}" must resolve to a string path.`,
          "Use the documented types/import condition shape.",
        );
        hasValidTarget = false;
        continue;
      }
      const target = normalizeTarget(value);
      checkedTargets++;
      if (!files.has(target)) {
        fail(
          `Export ${subpath} condition "${condition}" points to "${value}", which is missing from the packed artifact.`,
          "Run npm run build and keep package.json targets aligned with dist output.",
        );
        hasValidTarget = false;
      } else if (!existsSync(join(pack.installedDir, target))) {
        fail(
          `Extracted package is missing "${value}" for export ${subpath}.`,
          "Re-pack after a clean build.",
        );
        hasValidTarget = false;
      }
    }
    if (entry.import && hasValidTarget) jsSpecifiers.push([specifier, subpath]);
  }
  if (errors.length === 0) {
    ok(`all ${checkedTargets} export targets exist in the packed artifact`);
  }

  if (errors.length > 0) return { checks, errors, jsSpecifiers: [] };

  // Runtime import of every public JS entry from the clean consumer.
  const importScript = `const entries = ${JSON.stringify(jsSpecifiers)};
for (const [specifier, subpath] of entries) {
  try {
    const mod = await import(specifier);
    if (!mod || Object.keys(mod).length === 0) {
      throw new Error("module loaded with no exports");
    }
  } catch (error) {
    console.error(specifier + " (" + subpath + "): " + error.message);
    process.exitCode = 1;
  }
}`;
  try {
    run(
      process.execPath,
      ["--input-type=module", "-e", importScript],
      pack.consumer,
      {
        describe: "import packed entries",
      },
    );
    ok(`${jsSpecifiers.length} packed JS entries import by package specifier`);
  } catch (error) {
    fail(
      `Packed entries failed to import from the clean consumer:\n${error.message}`,
      "Check package exports and dependencies; re-run npm run build before packing.",
    );
  }

  // TypeTests compile against the packed .d.ts files only.
  cpSync(typeFixture, pack.consumer, { recursive: true });
  const tscPath = join(workspaceRoot, "node_modules/typescript/bin/tsc");
  if (!existsSync(tscPath)) {
    fail(
      `TypeScript is not installed at ${tscPath}.`,
      "Run npm ci before executing the quality checks.",
    );
  } else {
    try {
      run(
        process.execPath,
        [
          tscPath,
          "-p",
          join(pack.consumer, "tsconfig.json"),
          "--pretty",
          "false",
        ],
        pack.consumer,
        { describe: "type tests" },
      );
      ok("consumer type tests compile against packed declarations");
    } catch (error) {
      fail(
        `Consumer type tests failed against the packed declarations:\n${error.message}`,
        "Update declarations/types or fix the fixture; rebuild before packing.",
      );
    }
  }

  return { checks, errors, jsSpecifiers };
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log(`Usage: node scripts/quality/verify-package.mjs [--package-dir <dir>] [--json]

Packs the package with --ignore-scripts, verifies tarball contents and export targets,
imports every public entry in a clean temporary consumer, and runs TypeScript tests
against the packed .d.ts files. Never publishes and never writes workspace dist.`);
    return;
  }
  const packageDir =
    options.packageDir ?? join(repositoryRoot, "packages/design");
  const workspaceRoot = options.workspaceRoot ?? repositoryRoot;
  let pack;
  try {
    pack = packConsumer({ packageDir, workspaceRoot });
  } catch (error) {
    console.error(`Package verification failed to start: ${error.message}`);
    process.exit(1);
  }
  try {
    const result = verifyPack(pack, { workspaceRoot });
    if (options.json) {
      console.log(
        JSON.stringify(
          {
            ok: result.errors.length === 0,
            packageDir,
            tarball: pack.tarballName,
            tarballBytes: pack.tarballSize,
            fileCount: pack.files.length,
            checks: result.checks,
            errors: result.errors,
          },
          null,
          2,
        ),
      );
    } else {
      console.log(
        `KasiTek package verification — ${pack.tarballName} (${pack.tarballSize} bytes)`,
      );
      for (const check of result.checks) console.log(`  ok  ${check}`);
      for (const error of result.errors) {
        console.error(`\n  error  ${error.message}`);
        if (error.fix) console.error(`  Fix:   ${error.fix}`);
      }
      console.log(
        result.errors.length === 0
          ? `\nPASS  ${result.checks.length} check(s) passed`
          : `\nFAIL  ${result.errors.length} error(s)`,
      );
    }
    process.exitCode = result.errors.length === 0 ? 0 : 1;
  } finally {
    pack.cleanup();
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main();
}

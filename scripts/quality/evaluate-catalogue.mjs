#!/usr/bin/env node
// #23 read-only component catalogue prototype validator and local lookup.
// Continuously checks the versioned manifest against package exports and built
// modules, rejects unknown versions/stale examples, and blocks sensitive fields.
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readJson } from "./lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(here, "../..");
const defaultManifest = join(
  repositoryRoot,
  "docs/quality/catalogue-manifest.prototype.json",
);

function parseArgs(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === "--help" || arg === "-h") options.help = true;
    else if (arg === "--json") options.json = true;
    else if (arg.startsWith("--")) {
      const value = argv[++index];
      if (value === undefined) throw new Error(`${arg} requires a value`);
      if (arg === "--manifest")
        options.manifest = resolve(process.cwd(), value);
      else if (arg === "--root") options.root = resolve(process.cwd(), value);
      else if (arg === "--lookup") options.lookup = value;
      else if (arg === "--version") options.version = value;
      else throw new Error(`Unknown option ${arg}`);
    } else throw new Error(`Unexpected argument ${arg}`);
  }
  return options;
}

const DISALLOWED_KEY =
  /^(?:credentials?|secrets?|passwords?|private[-_]?source|api[-_]?key|access[-_]?token|private[-_]?key)$/i;

function findDisallowedFields(value, path = "", errors = []) {
  if (Array.isArray(value)) {
    value.forEach((item, index) =>
      findDisallowedFields(item, `${path}[${index}]`, errors),
    );
  } else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      if (DISALLOWED_KEY.test(key)) {
        errors.push(
          `Manifest field "${path ? `${path}.` : ""}${key}" is disallowed: a read-only catalogue must not contain credentials, tokens or private source.`,
        );
      }
      findDisallowedFields(child, path ? `${path}.${key}` : key, errors);
    }
  }
  return errors;
}

function parseImportSpecifiers(code) {
  const imports = [];
  const pattern = /import\s+(?:type\s+)?([\s\S]*?)\s+from\s+["']([^"']+)["']/g;
  let match;
  while ((match = pattern.exec(code))) {
    const clause = match[1].trim();
    const specifier = match[2];
    const names = [];
    const named = /\{([\s\S]*?)\}/.exec(clause);
    if (named) {
      for (const part of named[1].split(",")) {
        const cleaned = part.replace(/\btype\b/g, "").trim();
        if (!cleaned) continue;
        const name = cleaned.split(/\s+as\s+/)[0].trim();
        if (name) names.push(name);
      }
    }
    const defaultName = clause
      .replace(/\{[\s\S]*?\}/g, "")
      .replace(/,/g, "")
      .trim();
    if (
      defaultName &&
      !defaultName.startsWith("*") &&
      !/\s/.test(defaultName)
    ) {
      names.push(defaultName);
    }
    imports.push({ clause, specifier, names });
  }
  return imports;
}

async function loadEntryModule(packageDir, packageManifest, subpath) {
  const entry = packageManifest.exports?.[subpath];
  const target = typeof entry === "string" ? entry : entry?.import;
  if (!target)
    return { error: `Package export ${subpath} has no import target.` };
  const file = join(packageDir, target.replace(/^\.\//, ""));
  if (!existsSync(file)) {
    return {
      error: `Built entry ${target.replace(/^\.\//, "")} for ${subpath} is missing; run npm run build before validating the catalogue manifest.`,
    };
  }
  try {
    const loaded = await import(pathToFileURL(file).href);
    return { module: loaded, target };
  } catch (error) {
    return {
      error: `Could not import ${subpath} (${target}) for manifest validation: ${error.message}`,
    };
  }
}

export async function validateManifest({
  manifestPath,
  root = repositoryRoot,
}) {
  const errors = [];
  const warnings = [];
  const packageDir = join(root, "packages/design");
  const packageManifestPath = join(packageDir, "package.json");
  let manifest;
  let packageManifest;
  try {
    manifest = readJson(manifestPath, "catalogue manifest");
    packageManifest = readJson(packageManifestPath, "package manifest");
  } catch (error) {
    return {
      errors: [error.message],
      warnings,
      manifest: null,
      packageManifest: null,
    };
  }
  const raw = readFileSync(manifestPath);
  if (manifest.schemaVersion !== 1) {
    errors.push(
      `Unsupported manifest schemaVersion ${manifest.schemaVersion}; expected 1.`,
    );
  }
  if (manifest.package !== packageManifest.name) {
    errors.push(
      `Manifest targets package "${manifest.package}", but the package is "${packageManifest.name}".`,
    );
  }
  if (manifest.packageVersion !== packageManifest.version) {
    errors.push(
      `Stale catalogue manifest version "${manifest.packageVersion}"; package.json is "${packageManifest.version}". Update docs/quality/catalogue-manifest.prototype.json or defer the catalogue.`,
    );
  }
  findDisallowedFields(manifest, "", errors);

  const packageName = packageManifest.name;
  const exportsMap = packageManifest.exports ?? {};
  const components = [];
  const loadedModules = new Map();

  for (const entry of manifest.entries ?? []) {
    if (!entry || typeof entry.subpath !== "string") {
      errors.push("Each manifest entry needs a string subpath.");
      continue;
    }
    if (!Object.hasOwn(exportsMap, entry.subpath)) {
      errors.push(
        `Manifest entry subpath "${entry.subpath}" is not in ${packageName}'s exports map (stale entry).`,
      );
      continue;
    }
    const expectedImport =
      entry.subpath === "."
        ? packageName
        : `${packageName}${entry.subpath.slice(1)}`;
    if (entry.import !== expectedImport) {
      errors.push(
        `Manifest entry ${entry.subpath} uses import "${entry.import}", expected "${expectedImport}".`,
      );
    }
    let loaded = loadedModules.get(entry.subpath);
    if (!loaded) {
      loaded = await loadEntryModule(
        packageDir,
        packageManifest,
        entry.subpath,
      );
      loadedModules.set(entry.subpath, loaded);
    }
    if (loaded.error) {
      errors.push(loaded.error);
      continue;
    }
    for (const component of entry.components ?? []) {
      if (!component || typeof component.name !== "string") {
        errors.push(
          `Manifest entry ${entry.subpath} has a component without a name.`,
        );
        continue;
      }
      components.push({
        name: component.name,
        subpath: entry.subpath,
        import: entry.import,
        props: component.props ?? [],
        example: component.example ?? null,
      });
      if (!(component.name in loaded.module)) {
        errors.push(
          `Stale catalogue component "${component.name}" in ${entry.subpath}: not exported by ${loaded.target}.`,
        );
      }
      if (
        !Array.isArray(component.props) ||
        component.props.some((prop) => typeof prop !== "string")
      ) {
        errors.push(
          `Component ${component.name} props must be an array of strings.`,
        );
      }
      const example = component.example;
      if (
        !example ||
        typeof example.code !== "string" ||
        typeof example.title !== "string"
      ) {
        errors.push(
          `Component ${component.name} needs an example with title and code.`,
        );
        continue;
      }
      for (const imported of parseImportSpecifiers(example.code)) {
        const spec = imported.specifier;
        let subpath = null;
        if (spec === packageName) subpath = ".";
        else if (spec.startsWith(`${packageName}/`))
          subpath = `./${spec.slice(packageName.length + 1)}`;
        if (!subpath || !Object.hasOwn(exportsMap, subpath)) {
          errors.push(
            `Stale example for "${component.name}" imports unsupported module "${spec}".`,
          );
          continue;
        }
        let importedEntry = loadedModules.get(subpath);
        if (!importedEntry) {
          importedEntry = await loadEntryModule(
            packageDir,
            packageManifest,
            subpath,
          );
          loadedModules.set(subpath, importedEntry);
        }
        if (importedEntry.error) {
          errors.push(importedEntry.error);
          continue;
        }
        for (const name of imported.names) {
          if (!(name in importedEntry.module)) {
            errors.push(
              `Stale example for "${component.name}" imports missing export "${name}" from "${spec}".`,
            );
          }
        }
      }
    }
  }
  for (const entry of manifest.entries ?? []) {
    if (entry?.subpath && !Object.hasOwn(exportsMap, entry.subpath)) continue;
  }
  const readmePath = join(root, "README.md");
  const hubPath = join(root, "apps/site/dist/index.html");
  return {
    errors,
    warnings,
    manifest,
    packageManifest,
    components,
    stats: {
      manifestBytes: raw.length,
      manifestEntries: manifest.entries?.length ?? 0,
      componentCount: components.length,
      readmeBytes: existsSync(readmePath) ? statSync(readmePath).size : null,
      hubHtmlBytes: existsSync(hubPath) ? statSync(hubPath).size : null,
    },
  };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log(`Usage: node scripts/quality/evaluate-catalogue.mjs [options]

Validates the read-only #23 catalogue manifest against package exports and built
declarations, rejects unknown versions/stale examples/sensitive fields, and can
perform a local read-only lookup. Never exposes credentials or writes files.

Options:
  --manifest <file>   Manifest path (default docs/quality/catalogue-manifest.prototype.json)
  --root <repo>       Repository root
  --version <ver>     Request a specific catalogue version; unknown versions fail closed
  --lookup <name>     Print import path, props and examples for a component (local read-only)
  --json              Machine-readable output
`);
    return;
  }
  const root = options.root ?? repositoryRoot;
  const manifestPath = options.manifest ?? defaultManifest;
  const result = await validateManifest({ manifestPath, root });
  if (result.manifest) {
    const available = result.manifest.packageVersion;
    if (options.version && options.version !== available) {
      result.errors.push(
        `Unknown catalogue version "${options.version}". This read-only prototype is pinned to "${available}"; request an exact version rather than guessing.`,
      );
    }
    if (options.lookup) {
      const query = options.lookup.toLowerCase();
      const matches = result.components.filter(
        (component) => component.name.toLowerCase() === query,
      );
      if (matches.length === 0) {
        result.errors.push(
          `Component "${options.lookup}" was not found in the read-only catalogue version "${available}". Check the manifest or fall back to the documentation hub.`,
        );
      }
      if (options.json) {
        console.log(
          JSON.stringify(
            {
              ok: result.errors.length === 0,
              version: available,
              lookup: options.lookup,
              matches,
              errors: result.errors,
              warnings: result.warnings,
              stats: result.stats,
            },
            null,
            2,
          ),
        );
      } else if (result.errors.length === 0) {
        console.log(
          `Catalogue ${result.manifest.package}@${available} — lookup "${options.lookup}"`,
        );
        for (const match of matches) {
          console.log(`\n${match.name}  (import from "${match.import}")`);
          console.log(`  props: ${match.props.join(", ") || "(none listed)"}`);
          if (match.example) {
            console.log(`  example: ${match.example.title}`);
            console.log(
              match.example.code
                .split("\n")
                .map((line) => `    ${line}`)
                .join("\n"),
            );
          }
        }
      } else {
        for (const error of result.errors) console.error(`error: ${error}`);
        for (const warning of result.warnings)
          console.warn(`warning: ${warning}`);
      }
      if (result.errors.length) process.exitCode = 1;
      return;
    }
  }
  if (options.json) {
    console.log(
      JSON.stringify(
        {
          ok: result.errors.length === 0,
          version: result.manifest?.packageVersion ?? null,
          package: result.manifest?.package ?? null,
          errors: result.errors,
          warnings: result.warnings,
          stats: result.stats ?? null,
        },
        null,
        2,
      ),
    );
  } else {
    if (result.errors.length === 0) {
      console.log(
        `KasiTek read-only catalogue prototype — ${result.manifest.package}@${result.manifest.packageVersion}`,
      );
      console.log(
        `  validated ${result.stats.manifestEntries} entries / ${result.stats.componentCount} components; manifest ${result.stats.manifestBytes} bytes; read-only, no credentials.`,
      );
      console.log(
        "\nPASS  catalogue manifest is current and matches built exports.",
      );
    } else {
      for (const error of result.errors) console.error(`  error: ${error}`);
      for (const warning of result.warnings)
        console.warn(`  warning: ${warning}`);
      console.log(
        `\nFAIL  ${result.errors.length} catalogue manifest error(s).`,
      );
    }
  }
  if (result.errors.length) process.exitCode = 1;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().catch((error) => {
    console.error(error.stack || error.message);
    process.exit(1);
  });
}

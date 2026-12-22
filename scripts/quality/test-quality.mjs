#!/usr/bin/env node
// Fixture tests for accessibility, visual regression, package/export and
// catalogue checks. Requires Chromium (playwright) and built dist for catalogue
// and budget checks; run after `npm run build` and `playwright install chromium`.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(here, "../..");
const fixtures = join(here, "fixtures");
const results = [];

function run(script, args, options = {}) {
  const child = spawnSync(process.execPath, [join(here, script), ...args], {
    cwd: options.cwd ?? repositoryRoot,
    encoding: "utf8",
    env: options.env ?? process.env,
    timeout: options.timeout ?? 120000,
  });
  let json = null;
  if (args.includes("--json") && child.stdout.trim()) {
    try {
      json = JSON.parse(child.stdout);
    } catch {
      /* some failure paths print human text */
    }
  }
  return {
    status: child.status,
    stdout: child.stdout,
    stderr: child.stderr,
    json,
  };
}

async function test(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`  ok  ${name}`);
  } catch (error) {
    results.push({ name, ok: false });
    console.error(`  FAIL ${name}\n${error.stack}`);
  }
}

await test("accessible fixture passes a11y smoke check", () => {
  const result = run("check-a11y.mjs", [
    "--file",
    join(fixtures, "a11y/good.html"),
    "--json",
  ]);
  assert.equal(result.status, 0, result.stderr + result.stdout);
  assert.equal(result.json.ok, true);
  assert.equal(result.json.issueCount, 0);
  assert.equal(result.json.runtimeProblems.length, 0);
});

await test("missing accessible name triggers a11y failure with element and fix", () => {
  const result = run("check-a11y.mjs", [
    "--file",
    join(fixtures, "a11y/missing-name.html"),
    "--json",
  ]);
  assert.equal(result.status, 1, result.stdout);
  assert.equal(result.json.ok, false);
  const issue = result.json.issues.find(
    (item) => item.kind === "missing-accessible-name",
  );
  assert.ok(issue, "missing-accessible-name issue reported");
  assert.match(issue.element, /button\.icon-only/);
  assert.match(issue.message, /no accessible name/i);
  assert.match(issue.fix, /aria-label|label/);
});

await test("built hub passes automated accessible-name smoke checks", () => {
  const hub = join(repositoryRoot, "apps/site/dist/index.html");
  if (!existsSync(hub))
    throw new Error("Run npm run build before test-quality.mjs");
  const result = run("check-a11y.mjs", ["--json"], { timeout: 120000 });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.equal(result.json.ok, true);
  assert.ok(result.json.pagesChecked > 0);
  assert.equal(result.json.issueCount, 0);
});

await test("broken export fixture fails package verification with actionable error", () => {
  const result = run("verify-package.mjs", [
    "--package-dir",
    join(fixtures, "broken-package"),
    "--json",
  ]);
  assert.equal(result.status, 1, result.stdout);
  assert.equal(result.json.ok, false);
  const messages = result.json.errors.map((error) => error.message).join("\n");
  assert.match(
    messages,
    /Export \.\/missing condition "import" points to "\.\/dist\/missing\.js"/,
  );
  assert.match(messages, /missing from the packed artifact/);
  assert.ok(
    result.json.errors.every(
      (error) => typeof error.fix === "string" && error.fix.length > 10,
    ),
    "every error includes a fix suggestion",
  );
});

await test("packed reference package verifies exports, runtime imports and types", () => {
  const result = run("verify-package.mjs", ["--json"]);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.equal(result.json.ok, true);
  assert.ok(result.json.checks.some((check) => /export targets/.test(check)));
  assert.ok(
    result.json.checks.some((check) => /JS entries import/.test(check)),
  );
  assert.ok(
    result.json.checks.some((check) => /type tests compile/.test(check)),
  );
});

await test("over-budget fixture fails bundle budgets with numbers and guidance", () => {
  if (!existsSync(join(repositoryRoot, "packages/design/dist"))) {
    throw new Error("Run npm run build before test-quality.mjs");
  }
  const tmp = mkdtempSync(join(tmpdir(), "kt-budget-fixture-"));
  try {
    const budgets = JSON.parse(
      readFileSync(join(here, "budgets.json"), "utf8"),
    );
    budgets.limits["package.styles.gzip"] = 1;
    budgets.limits["site.dist.raw"] = 1;
    const budgetsPath = join(tmp, "budgets.json");
    writeFileSync(budgetsPath, JSON.stringify(budgets, null, 2));
    const result = run("check-budgets.mjs", [
      "--budgets",
      budgetsPath,
      "--json",
    ]);
    assert.equal(result.status, 1, result.stdout);
    assert.equal(result.json.ok, false);
    const failed = result.json.results.filter((item) => item.status === "FAIL");
    assert.ok(failed.length >= 2, "both deliberately tiny budgets fail");
    assert.ok(
      failed.every((item) =>
        item.errors.some((message) => /over the .* budget by/.test(message)),
      ),
    );
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

await test("catalogue manifest validates, supports lookup and fails closed on unknown version", () => {
  const valid = run("evaluate-catalogue.mjs", ["--json"]);
  assert.equal(valid.status, 0, valid.stdout + valid.stderr);
  assert.equal(valid.json.ok, true);
  assert.ok(valid.json.stats.componentCount > 0);

  const lookedUp = run("evaluate-catalogue.mjs", [
    "--lookup",
    "Button",
    "--json",
  ]);
  assert.equal(lookedUp.status, 0, lookedUp.stdout);
  assert.equal(lookedUp.json.matches.length, 1);
  assert.equal(lookedUp.json.matches[0].import, "@kasitek-labs/design");
  assert.ok(lookedUp.json.matches[0].props.includes("variant"));
  assert.match(lookedUp.json.matches[0].example.code, /import \{ Button \}/);

  const unknown = run("evaluate-catalogue.mjs", [
    "--version",
    "9.9.9",
    "--json",
  ]);
  assert.equal(unknown.status, 1);
  assert.equal(unknown.json.ok, false);
  assert.match(
    unknown.json.errors.join("\n"),
    /Unknown catalogue version "9\.9\.9"/,
  );

  const missing = run("evaluate-catalogue.mjs", [
    "--lookup",
    "DoesNotExist",
    "--json",
  ]);
  assert.equal(missing.status, 1);
  assert.match(missing.json.errors.join("\n"), /was not found/);
});

await test("catalogue fixture rejects stale version, stale example and sensitive fields", () => {
  const source = JSON.parse(
    readFileSync(
      join(repositoryRoot, "docs/quality/catalogue-manifest.prototype.json"),
      "utf8",
    ),
  );
  const tmp = mkdtempSync(join(tmpdir(), "kt-catalogue-fixture-"));
  try {
    const write = (name, mutate) => {
      const copy = structuredClone(source);
      mutate(copy);
      const path = join(tmp, name);
      writeFileSync(path, JSON.stringify(copy, null, 2));
      return path;
    };
    const staleVersion = write("stale-version.json", (manifest) => {
      manifest.packageVersion = "9.9.9";
    });
    const versionResult = run("evaluate-catalogue.mjs", [
      "--manifest",
      staleVersion,
      "--json",
    ]);
    assert.equal(versionResult.status, 1);
    assert.match(
      versionResult.json.errors.join("\n"),
      /Stale catalogue manifest version/,
    );

    const staleExample = write("stale-example.json", (manifest) => {
      manifest.entries[0].components[0].example.code =
        'import { RemovedThing } from "@kasitek-labs/design";\n<RemovedThing />';
    });
    const staleResult = run("evaluate-catalogue.mjs", [
      "--manifest",
      staleExample,
      "--json",
    ]);
    assert.equal(staleResult.status, 1);
    assert.match(
      staleResult.json.errors.join("\n"),
      /Stale example.*RemovedThing|missing export "RemovedThing"/,
    );

    const secretSentinel = "SENTINEL-DO-NOT-PRINT";
    const sensitive = write("sensitive.json", (manifest) => {
      manifest.credentials = secretSentinel;
      manifest.privateSource = secretSentinel;
    });
    const sensitiveResult = run("evaluate-catalogue.mjs", [
      "--manifest",
      sensitive,
      "--json",
    ]);
    assert.equal(sensitiveResult.status, 1);
    assert.match(
      sensitiveResult.json.errors.join("\n"),
      /must not contain credentials/,
    );
    assert.equal(
      sensitiveResult.stdout.includes(secretSentinel),
      false,
      "disallowed field values are never echoed",
    );
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

await test("visual regression detects unchanged and changed fixtures", () => {
  const tmp = mkdtempSync(join(tmpdir(), "kt-visual-fixture-"));
  try {
    const fixture = join(fixtures, "visual/site.html");
    const original = join(tmp, "site-original.html");
    const changed = join(tmp, "site-changed.html");
    cpSync(fixture, original);
    writeFileSync(
      changed,
      readFileSync(fixture, "utf8").replace("#f4f5f6", "#ffe8c2"),
    );
    const baselines = join(tmp, "baselines");
    const diffDir = join(tmp, "diff");
    const localEnv = { ...process.env, CI: "" };
    const update = run(
      "check-visual.mjs",
      [
        "--site",
        original,
        "--baselines",
        baselines,
        "--diff-dir",
        diffDir,
        "--only",
        "overview-light-1320",
        "--update-baselines",
        "--json",
      ],
      { env: localEnv },
    );
    assert.equal(update.status, 0, update.stdout + update.stderr);
    assert.equal(update.json.results[0].status, "UPDATED");
    assert.ok(existsSync(update.json.results[0].baselinePath));

    const same = run("check-visual.mjs", [
      "--site",
      original,
      "--baselines",
      baselines,
      "--diff-dir",
      diffDir,
      "--only",
      "overview-light-1320",
      "--json",
    ]);
    assert.equal(same.status, 0, same.stdout);
    assert.equal(same.json.results[0].status, "PASS");

    const regression = run("check-visual.mjs", [
      "--site",
      changed,
      "--baselines",
      baselines,
      "--diff-dir",
      diffDir,
      "--only",
      "overview-light-1320",
      "--json",
    ]);
    assert.equal(regression.status, 1, regression.stdout);
    const failed = regression.json.results[0];
    assert.equal(failed.status, "FAIL");
    assert.ok(
      failed.errors.some((message) =>
        /Visual change: \d+\/\d+ pixels/.test(message),
      ),
    );
    assert.ok(failed.actualPath && existsSync(failed.actualPath));
    assert.ok(failed.diffPath && existsSync(failed.diffPath));

    const ciUpdate = run(
      "check-visual.mjs",
      [
        "--site",
        original,
        "--baselines",
        baselines,
        "--only",
        "overview-light-1320",
        "--update-baselines",
      ],
      { env: { ...process.env, CI: "true" } },
    );
    assert.equal(ciUpdate.status, 1);
    assert.match(ciUpdate.stderr, /Refusing to update visual baselines in CI/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

const failed = results.filter((result) => !result.ok);
console.log(
  `\n[quality fixtures] ${results.length - failed.length}/${results.length} checks passed`,
);
if (failed.length) process.exit(1);

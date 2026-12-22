#!/usr/bin/env node
// Fixture tests for scripts/quality/check-design.mjs. Runs offline with Node only.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "../..");
const script = join(here, "check-design.mjs");
const fixtures = join(here, "fixtures/compliance");
const fixtureConfig = join(fixtures, "fixture.config.json");
const results = [];

function run(args) {
  const child = spawnSync(process.execPath, [script, ...args], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  return {
    status: child.status,
    stdout: child.stdout,
    stderr: child.stderr,
    json:
      args.includes("--json") && child.stdout.trim()
        ? JSON.parse(child.stdout)
        : null,
  };
}

function test(name, fn) {
  try {
    fn();
    results.push({ name, ok: true });
    console.log(`  ok  ${name}`);
  } catch (error) {
    results.push({ name, ok: false });
    console.error(`  FAIL ${name}\n${error.stack}`);
  }
}

const fixtureArgs = (name, extra = []) => [
  "--root",
  join(fixtures, name),
  "--config",
  fixtureConfig,
  ...extra,
];

test("passing fixture exits 0 with no diagnostics", () => {
  const result = run(
    fixtureArgs("passing", [
      "--today",
      "2026-12-22",
      "--no-baseline",
      "--json",
    ]),
  );
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.json.summary.newViolations, 0);
  assert.equal(result.json.diagnostics.length, 0);
  assert.equal(result.json.filesScanned, 2);
});

test("failing fixture reports every rule with file, line, column and fix", () => {
  const result = run(
    fixtureArgs("failing", [
      "--today",
      "2026-12-22",
      "--no-baseline",
      "--json",
    ]),
  );
  assert.equal(result.status, 1);
  const diagnostics = result.json.diagnostics;
  const find = (rule, file, line) =>
    diagnostics.find(
      (item) => item.rule === rule && item.file === file && item.line === line,
    );
  assert.ok(
    find("no-deprecated-import", "src/BadCode.tsx", 2),
    "deprecated import at line 2",
  );
  assert.match(
    find("no-deprecated-import", "src/BadCode.tsx", 2).hint,
    /@kasitek-labs\/design/,
  );
  assert.ok(
    find("no-duplicate-primitive", "src/BadCode.tsx", 1),
    "duplicate Button import",
  );
  assert.ok(
    find("no-duplicate-primitive", "src/BadCode.tsx", 6),
    "duplicate local Text",
  );
  assert.ok(find("no-raw-colour", "src/BadCode.tsx", 4), "raw colour in TSX");
  assert.ok(find("no-raw-colour", "src/BadStyles.css", 2), "raw colour in CSS");
  const selector = find("no-unsupported-override", "src/BadStyles.css", 3);
  assert.ok(selector, "unsupported .kt-* selector override");
  assert.match(selector.message, /\.kt-btn/);
  const token = find("no-unsupported-override", "src/BadStyles.css", 4);
  assert.ok(token, "unsupported --kt-* token override");
  assert.match(token.message, /--kt-accent/);
  assert.ok(
    diagnostics.every((item) => item.line >= 1 && item.column >= 1),
    "every diagnostic has a positive line and column",
  );
  assert.ok(
    diagnostics.every((item) => /^[0-9a-f]{16}$/.test(item.fingerprint)),
    "every diagnostic has a stable fingerprint",
  );
  assert.ok(
    diagnostics.every((item) => item.hint && item.hint.length > 20),
    "every diagnostic includes an actionable hint",
  );
  assert.deepEqual(
    diagnostics.filter(
      (item) => item.file === "src/BadStyles.css" && item.line === 1,
    ),
    [],
    "comment-only raw colour is ignored",
  );
});

test("human diagnostics include path:line:col, rule, snippet and docs", () => {
  const result = run(
    fixtureArgs("failing", ["--today", "2026-12-22", "--no-baseline"]),
  );
  assert.equal(result.status, 1);
  assert.match(
    result.stdout,
    /src\/BadStyles\.css:2:17\s+error\s+no-raw-colour/,
  );
  assert.match(result.stdout, /> \.panel \{ color: #123456; \}/);
  assert.match(result.stdout, /Fix: Use a --kt-\* token/);
  assert.match(result.stdout, /docs\/quality\/compliance\.md#no-raw-colour/);
  assert.match(result.stdout, /FAIL\s+8 violation\(s\): 8 new/);
});

test("token definitions and generated assets are excluded from scope", () => {
  const result = run(
    fixtureArgs("scope", ["--today", "2026-12-22", "--no-baseline", "--json"]),
  );
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.json.summary.violations, 0);
  assert.equal(result.json.filesScanned, 1);
});

test("active scoped exception suppresses its match through its expiry date", () => {
  const exceptions = join(fixtures, "exceptions/exceptions.json");
  for (const today of ["2026-12-22", "2027-01-01"]) {
    const result = run(
      fixtureArgs("exceptions", [
        "--exceptions",
        exceptions,
        "--today",
        today,
        "--no-baseline",
        "--json",
      ]),
    );
    assert.equal(result.status, 0, `${today}: ${result.stdout}`);
    assert.equal(result.json.summary.suppressedByExceptions, 1);
    assert.equal(result.json.summary.newViolations, 0);
  }
});

test("expired exception fails with its owner and expiry date", () => {
  const exceptions = join(fixtures, "exceptions/exceptions-expired.json");
  const result = run(
    fixtureArgs("exceptions", [
      "--exceptions",
      exceptions,
      "--today",
      "2026-12-22",
      "--no-baseline",
      "--json",
    ]),
  );
  assert.equal(result.status, 1);
  assert.equal(result.json.summary.newViolations, 1);
  assert.equal(result.json.summary.configErrors, 1);
  assert.match(result.json.configErrors[0], /expired on 2026-01-01/);
  assert.match(result.json.configErrors[0], /Fixture Maintainer/);
});

test("invalid exceptions fail validation; wrong scope does not suppress and warns", () => {
  const exceptions = join(fixtures, "exceptions/exceptions-invalid.json");
  const result = run(
    fixtureArgs("exceptions", [
      "--exceptions",
      exceptions,
      "--today",
      "2026-12-22",
      "--no-baseline",
      "--json",
    ]),
  );
  assert.equal(result.status, 1);
  assert.equal(
    result.json.summary.newViolations,
    1,
    "wrong-scoped exception does not suppress",
  );
  assert.match(result.json.configErrors.join("\n"), /must name an "owner"/);
  assert.match(result.json.configErrors.join("\n"), /invalid expires date/);
  assert.match(
    result.json.configErrors.join("\n"),
    /unknown rule "no-such-rule"/,
  );
  assert.match(
    result.json.warnings.join("\n"),
    /fixture-wrong-scope.*matched no violations/,
  );
});

test("baseline suppresses tracked debt; new debt still fails", () => {
  const baseline = join(fixtures, "baseline/baseline.json");
  const result = run(
    fixtureArgs("baseline", [
      "--baseline",
      baseline,
      "--today",
      "2026-12-22",
      "--json",
    ]),
  );
  assert.equal(result.status, 1);
  assert.equal(result.json.summary.suppressedByBaseline, 1);
  assert.equal(result.json.summary.newViolations, 1);
  assert.deepEqual(
    result.json.diagnostics.map((item) => item.file),
    ["src/NewViolation.css"],
  );
});

test("--no-baseline exposes tracked debt and expired baseline fails with owner", () => {
  const baseline = join(fixtures, "baseline/baseline.json");
  const without = run(
    fixtureArgs("baseline", [
      "--today",
      "2026-12-22",
      "--no-baseline",
      "--json",
    ]),
  );
  assert.equal(without.status, 1);
  assert.equal(without.json.summary.newViolations, 2);
  assert.equal(without.json.summary.suppressedByBaseline, 0);
  const expired = run(
    fixtureArgs("baseline", [
      "--baseline",
      baseline,
      "--today",
      "2027-07-01",
      "--json",
    ]),
  );
  assert.equal(expired.status, 1);
  assert.match(
    expired.json.configErrors[0],
    /Baseline review expired on 2027-06-30/,
  );
  assert.match(expired.json.configErrors[0], /Fixture Maintainer/);
  assert.equal(expired.json.summary.newViolations, 2);
});

test("--write-baseline records current debt in a temporary copy and passes", () => {
  const tmp = mkdtempSync(join(tmpdir(), "kt-design-baseline-"));
  try {
    cpSync(join(fixtures, "baseline"), tmp, { recursive: true });
    const baseline = join(tmp, "generated-baseline.json");
    const write = run([
      "--root",
      tmp,
      "--config",
      fixtureConfig,
      "--baseline",
      baseline,
      "--write-baseline",
      "--today",
      "2026-12-22",
      "--owner",
      "Fixture Maintainer",
      "--review-by",
      "2027-06-30",
    ]);
    assert.equal(write.status, 0, write.stdout + write.stderr);
    const parsed = JSON.parse(readFileSync(baseline, "utf8"));
    assert.equal(parsed.owner, "Fixture Maintainer");
    assert.equal(parsed.reviewBy, "2027-06-30");
    assert.ok(parsed.entries.some((entry) => entry.file === "src/Legacy.css"));
    const check = run([
      "--root",
      tmp,
      "--config",
      fixtureConfig,
      "--baseline",
      baseline,
      "--today",
      "2026-12-22",
      "--json",
    ]);
    assert.equal(check.status, 0, check.stdout);
    assert.equal(check.json.summary.newViolations, 0);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("repository consumer code passes with its reviewed baseline and exceptions", () => {
  const result = run(["--today", "2026-12-22", "--json"]);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.equal(result.json.summary.newViolations, 0);
  assert.ok(
    result.json.summary.suppressedByBaseline > 0,
    "legacy debt is tracked separately",
  );
  assert.ok(
    result.json.summary.suppressedByExceptions > 0,
    "active exception is applied",
  );
  assert.equal(result.json.summary.configErrors, 0);
  assert.equal(result.json.summary.warnings, 0);
});

const failed = results.filter((result) => !result.ok);
console.log(
  `\n[compliance fixtures] ${results.length - failed.length}/${results.length} checks passed`,
);
if (failed.length) process.exit(1);

#!/usr/bin/env node
// #22 acceptance fixture: builds the clean API-key screen using only the skill's
// public imports against the packed tarball, then verifies compliance, types,
// accessibility, responsive overflow and destructive-action safety in Chromium.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { build } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { packConsumer, run } from "./package-harness.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(here, "../..");
const fixtureDir = join(here, "fixtures/api-key-screen");
const checks = [];
const ok = (label) => {
  checks.push(label);
  console.log(`  ok  ${label}`);
};

function spawnNode(script, args) {
  const child = spawnSync(process.execPath, [join(here, script), ...args], {
    cwd: repositoryRoot,
    encoding: "utf8",
  });
  let json = null;
  if (args.includes("--json") && child.stdout.trim())
    json = JSON.parse(child.stdout);
  return {
    status: child.status,
    stdout: child.stdout,
    stderr: child.stderr,
    json,
  };
}

function staticImportAudit() {
  const source = readFileSync(join(fixtureDir, "src/ApiKeyScreen.tsx"), "utf8");
  const main = readFileSync(join(fixtureDir, "src/main.tsx"), "utf8");
  const imports = [...source.matchAll(/from\s+["']([^"']+)["']/g)].map(
    (match) => match[1],
  );
  const allowed = (specifier) =>
    specifier === "react" ||
    specifier === "@kasitek-labs/design" ||
    specifier.startsWith("@kasitek-labs/design/") ||
    specifier.startsWith("./");
  assert.ok(
    imports.every(allowed),
    `fixture imports must stay on public package entries: ${imports.join(", ")}`,
  );
  assert.match(main, /import\s+"@kasitek-labs\/design\/styles\.css"/);
  assert.equal(
    (source.match(/@kasitek-labs\/design\/styles\.css/g) ?? []).length,
    0,
    "styles imported once at the app root, not duplicated in the component",
  );
  assert.doesNotMatch(source, /<(?:button|input|select|textarea)[\s>]/);
  assert.match(
    source,
    /<ConfirmationDialog[\s\S]*?tone="danger"[\s\S]*?initialFocus="cancel"/,
  );
  assert.match(source, /<TextField[\s\S]*?label="Key name"/);
  assert.match(source, /<PasswordField[\s\S]*?label="API key"/);
  ok(
    "fixture imports only shared package entries and composes shared controls",
  );
}

async function main() {
  // 1. Compliance check on the fixture itself.
  const compliance = spawnNode("check-design.mjs", [
    "--root",
    fixtureDir,
    "--config",
    join(here, "fixtures/compliance/fixture.config.json"),
    "--today",
    "2026-12-22",
    "--no-baseline",
    "--json",
  ]);
  assert.equal(compliance.status, 0, compliance.stdout + compliance.stderr);
  assert.equal(compliance.json.summary.violations, 0);
  ok("fixture passes design compliance with zero violations");
  staticImportAudit();

  const packageDir = join(repositoryRoot, "packages/design");
  if (!existsSync(join(packageDir, "dist"))) {
    throw new Error("Run npm run build before test-skill-fixture.mjs");
  }
  const pack = packConsumer({ packageDir, workspaceRoot: repositoryRoot });
  const work = mkdtempSync(join(tmpdir(), "kt-skill-fixture-"));
  let browser;
  try {
    // 2. Copy fixture into the clean packed consumer and type-check/build it.
    cpSync(join(fixtureDir, "src"), join(pack.consumer, "src"), {
      recursive: true,
    });
    cpSync(join(fixtureDir, "index.html"), join(pack.consumer, "index.html"));
    writeFileSync(
      join(pack.consumer, "tsconfig.json"),
      JSON.stringify(
        {
          compilerOptions: {
            target: "ES2022",
            lib: ["ES2022", "DOM", "DOM.Iterable"],
            module: "ESNext",
            moduleResolution: "Bundler",
            jsx: "react-jsx",
            strict: true,
            noEmit: true,
            skipLibCheck: true,
            types: [],
          },
          include: ["src"],
        },
        null,
        2,
      ),
    );
    const tsc = join(repositoryRoot, "node_modules/typescript/bin/tsc");
    run(
      process.execPath,
      [tsc, "-p", join(pack.consumer, "tsconfig.json"), "--pretty", "false"],
      pack.consumer,
      { describe: "fixture typecheck" },
    );
    ok("fixture type-checks against the packed package declarations");

    await build({
      configFile: false,
      root: pack.consumer,
      logLevel: "silent",
      plugins: [viteSingleFile()],
      esbuild: { jsx: "automatic" },
      build: {
        target: "es2022",
        outDir: join(pack.consumer, "dist"),
        emptyOutDir: true,
      },
    });
    const htmlPath = join(pack.consumer, "dist/index.html");
    assert.ok(existsSync(htmlPath), "Vite built single-file fixture HTML");
    ok("fixture builds with Vite from the packed package");

    // 3. Accessibility smoke check on initial rendered state.
    const a11y = spawnNode("check-a11y.mjs", ["--file", htmlPath, "--json"]);
    assert.equal(a11y.status, 0, a11y.stdout + a11y.stderr);
    assert.equal(
      a11y.json.issueCount,
      0,
      JSON.stringify(a11y.json.issues, null, 2),
    );
    ok("initial fixture render passes accessible-name smoke checks");

    // 4. Drive the workflow in Chromium.
    browser = await chromium.launch();
    const context = await browser.newContext({
      viewport: { width: 1100, height: 900 },
    });
    const page = await context.newPage();
    const runtimeProblems = [];
    page.on("pageerror", (error) =>
      runtimeProblems.push(`page error: ${error.message}`),
    );
    page.on("console", (message) => {
      if (message.type() === "error")
        runtimeProblems.push(`console: ${message.text()}`);
    });
    page.on("request", (request) => {
      if (!/^(file|data|blob):/.test(request.url()))
        runtimeProblems.push(`external request: ${request.url()}`);
    });
    const url = pathToFileURL(htmlPath).href;
    await page.goto(url, { waitUntil: "load" });
    await page.waitForSelector(".kt-design h1");
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator("h1").innerText(), "API keys");
    assert.equal(await page.locator(".kt-table tbody tr").count(), 2);

    // Create key: validation then success + one-time reveal.
    await page.getByRole("button", { name: "Create key" }).first().click();
    const createDialog = page.locator("dialog[open]");
    await createDialog.waitFor();
    await createDialog.getByRole("button", { name: "Create key" }).click();
    await createDialog
      .getByText("Enter a name so operators know what uses this key.")
      .waitFor();
    await createDialog.getByLabel("Key name").fill("Production deploy");
    await createDialog.getByRole("button", { name: "Create key" }).click();
    const reveal = page
      .locator("dialog[open]")
      .filter({ hasText: "Copy your new key" });
    await reveal.waitFor();
    const secret = await reveal.getByLabel("API key").inputValue();
    assert.match(secret, /^kt_live_fx_synthetic_/);
    assert.equal(
      await reveal.getByLabel("API key").getAttribute("type"),
      "password",
    );
    await reveal.getByRole("button", { name: "Done" }).click();
    await reveal.waitFor({ state: "detached" });
    await page.getByText("Production deploy").first().waitFor();
    assert.equal(await page.locator(".kt-table tbody tr").count(), 3);
    ok(
      "create flow validates input, reveals a synthetic one-time key and adds a row",
    );

    // Revoke: cancel keeps data; confirm removes it.
    const revokeTrigger = page.getByRole("button", {
      name: "Revoke Production deploy",
    });
    await revokeTrigger.click();
    const confirmDialog = page.locator("dialog[role='alertdialog']");
    await confirmDialog.waitFor();
    assert.match(
      await confirmDialog.innerText(),
      /Applications using this key will fail immediately/,
    );
    const activeText = await page.evaluate(() =>
      document.activeElement?.textContent?.trim(),
    );
    assert.equal(
      activeText,
      "Keep key",
      "initial focus lands on the safe cancel action",
    );
    await confirmDialog.getByRole("button", { name: "Keep key" }).click();
    await confirmDialog.waitFor({ state: "hidden" });
    assert.equal(
      await page.locator(".kt-table tbody tr").count(),
      3,
      "cancel keeps the key",
    );
    await revokeTrigger.click();
    await confirmDialog.waitFor();
    await confirmDialog.getByRole("button", { name: "Revoke key" }).click();
    await confirmDialog.waitFor({ state: "hidden" });
    await page.waitForFunction(
      () =>
        ![...document.querySelectorAll(".kt-table tbody tr")].some((row) =>
          row.textContent.includes("Production deploy"),
        ),
    );
    assert.equal(await page.locator(".kt-table tbody tr").count(), 2);
    await page.getByText("Revoked Production deploy.").waitFor();
    ok(
      "destructive revoke requires confirmation, focuses cancel first and updates the table",
    );

    // Narrow viewport and enlarged text must not scroll the page horizontally.
    await page.setViewportSize({ width: 320, height: 800 });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
    });
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    assert.ok(
      overflow.scrollWidth <= overflow.innerWidth + 1,
      `320px/200% layout overflows: ${overflow.scrollWidth} > ${overflow.innerWidth}`,
    );
    await page.getByRole("button", { name: "Create key" }).first().waitFor();
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "";
    });
    assert.deepEqual(runtimeProblems, []);
    ok(
      "fixture stays usable without horizontal overflow at 320px with 200% text",
    );
    await context.close();
  } finally {
    await browser?.close();
    pack.cleanup();
    rmSync(work, { recursive: true, force: true });
  }
  console.log(`\n[skill fixture] ${checks.length} checks passed`);
}

main().catch((error) => {
  console.error("\nFAILED:", error.message);
  process.exit(1);
});

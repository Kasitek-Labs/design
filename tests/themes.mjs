// Verifies the portable theme foundations, DesignProvider contrast/motion
// preferences, constrained Vessel tenant branding, scoped portals, SSR,
// CSS-only usage and the interactive appearance demo in Chromium.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const siteUrl = pathToFileURL(resolve(root, "apps/site/dist/index.html")).href;
const designDist = resolve(root, "packages/design/dist");
const design = await import(pathToFileURL(join(designDist, "index.js")).href);
const { DesignProvider, defaults } = design;

const KEY = "kasitek-design:site:v1";
const DARK = {
  mode: "dark",
  accent: "teal",
  density: "comfortable",
  uiSize: 14,
  contentSize: 15,
  codeSize: 13,
};
const TINY = 0.05;

function track(page, label, problems) {
  page.on("pageerror", (error) =>
    problems.push(`${label}: page error: ${error.message}`),
  );
  page.on("console", (message) => {
    if (message.type() === "error")
      problems.push(`${label}: console error: ${message.text()}`);
  });
  page.on("request", (request) => {
    if (!/^(file|data|blob|http:\/\/127\.0\.0\.1)/.test(request.url()))
      problems.push(`${label}: external request: ${request.url()}`);
  });
}

async function openSite(
  browser,
  {
    width = 1320,
    height = 900,
    hash = "foundations/appearance",
    prefs,
    colorScheme,
  } = {},
) {
  const context = await browser.newContext({
    viewport: { width, height },
    colorScheme,
  });
  const page = await context.newPage();
  const problems = [];
  track(page, `${width}/${hash}`, problems);
  if (prefs !== undefined) {
    await page.addInitScript(
      ([key, value]) => {
        if (sessionStorage.getItem("kt-seeded")) return;
        localStorage.setItem(key, JSON.stringify(value));
        sessionStorage.setItem("kt-seeded", "1");
      },
      [KEY, prefs],
    );
  }
  await page.goto(`${siteUrl}#/${hash}`);
  await page.waitForSelector(".kt-design h1");
  await page.evaluate(() => document.fonts.ready);
  return { context, page, problems };
}

async function pickOption(page, trigger, option) {
  await trigger.click();
  await page.getByRole("option").filter({ hasText: option }).first().click();
  await page.waitForFunction(() => !document.querySelector('[role="listbox"]'));
}

async function expectAccentFocus(locator, rgb) {
  await locator.focus();
  assert.equal(
    await locator.evaluate((node) => getComputedStyle(node).borderColor),
    rgb,
  );
}

const results = [];
async function test(name, fn) {
  try {
    await fn();
    results.push(true);
    console.log("  ok", name);
  } catch (error) {
    results.push(false);
    console.log("  FAIL", name);
    console.log(
      String(error.message)
        .split("\n")
        .map((line) => "       " + line)
        .join("\n"),
    );
  }
}

let server;
const browser = await chromium.launch();
try {
  // ---------------------------------------------------------------- SSR --
  await test("SSR renders defaults, independent sizes, contrast/motion and tenant validation", async () => {
    assert.deepEqual(
      {
        mode: defaults.mode,
        accent: defaults.accent,
        density: defaults.density,
        uiSize: defaults.uiSize,
        contentSize: defaults.contentSize,
        codeSize: defaults.codeSize,
        contrast: defaults.contrast,
        motion: defaults.motion,
      },
      {
        mode: "system",
        accent: "teal",
        density: "comfortable",
        uiSize: 14,
        contentSize: 15,
        codeSize: 13,
        contrast: "system",
        motion: "system",
      },
    );

    const base = renderToStaticMarkup(
      createElement(DesignProvider, null, "Content"),
    );
    assert.match(base, /class="kt-design\s?"/);
    assert.match(base, /data-mode="system"/);
    assert.match(base, /data-accent="teal"/);
    assert.match(base, /data-density="comfortable"/);
    assert.doesNotMatch(base, /data-contrast/);
    assert.doesNotMatch(base, /data-motion/);
    assert.doesNotMatch(base, /data-tenant-accent/);
    assert.doesNotMatch(base, /--kt-accent/);
    assert.match(base, /--kt-ui:\s*0\.875rem/);
    assert.match(base, /--kt-content:\s*0\.9375rem/);
    assert.match(base, /--kt-code:\s*0\.8125rem/);

    const sized = renderToStaticMarkup(
      createElement(
        DesignProvider,
        {
          mode: "light",
          accent: "vessel",
          density: "compact",
          uiSize: 18,
          contentSize: 20,
          codeSize: 16,
          contrast: "high",
          motion: "reduce",
          tenantBrand: { accent: { light: "#0f5f8f", dark: "#8fd3ff" } },
        },
        "Content",
      ),
    );
    assert.match(sized, /data-mode="light"/);
    assert.match(sized, /data-accent="vessel"/);
    assert.match(sized, /data-density="compact"/);
    assert.match(sized, /data-contrast="high"/);
    assert.match(sized, /data-motion="reduce"/);
    assert.match(sized, /data-tenant-accent="custom"/);
    assert.match(sized, /--kt-ui:\s*1\.125rem/);
    assert.match(sized, /--kt-content:\s*1\.25rem/);
    assert.match(sized, /--kt-code:\s*1rem/);
    assert.match(sized, /--kt-accent:\s*light-dark\(#0f5f8f,\s*#8fd3ff\)/);

    const fallback = renderToStaticMarkup(
      createElement(
        DesignProvider,
        {
          accent: "vessel",
          tenantBrand: { accent: { light: "#ffff00", dark: "#050505" } },
        },
        "Content",
      ),
    );
    assert.match(fallback, /data-tenant-accent="fallback"/);
    assert.match(fallback, /--kt-accent:\s*light-dark\(#176b4b,\s*#bce8c9\)/);

    const partial = renderToStaticMarkup(
      createElement(
        DesignProvider,
        { accent: "vessel", tenantBrand: { accent: "#0f5f8f" } },
        "Content",
      ),
    );
    assert.match(partial, /data-tenant-accent="partial"/);
    assert.match(partial, /--kt-accent:\s*light-dark\(#0f5f8f,\s*#bce8c9\)/);

    const invalidSyntax = renderToStaticMarkup(
      createElement(
        DesignProvider,
        {
          accent: "vessel",
          tenantBrand: { accent: "url(javascript:alert(1))" },
        },
        "Content",
      ),
    );
    assert.match(invalidSyntax, /data-tenant-accent="fallback"/);
    assert.match(
      invalidSyntax,
      /--kt-accent:\s*light-dark\(#176b4b,\s*#bce8c9\)/,
    );

    const ignored = renderToStaticMarkup(
      createElement(
        DesignProvider,
        {
          accent: "nexus",
          tenantBrand: {
            id: "acme",
            accent: { light: "#0f5f8f", dark: "#8fd3ff" },
          },
        },
        "Content",
      ),
    );
    assert.doesNotMatch(ignored, /data-tenant-accent/);
    assert.doesNotMatch(ignored, /--kt-accent/);

    const badValues = renderToStaticMarkup(
      createElement(
        DesignProvider,
        {
          contrast: "neon",
          motion: "bounce",
          uiSize: -3,
          contentSize: Number.NaN,
        },
        "Content",
      ),
    );
    assert.doesNotMatch(badValues, /data-contrast/);
    assert.doesNotMatch(badValues, /data-motion/);
    assert.match(badValues, /--kt-ui:\s*0\.875rem/);
    assert.match(badValues, /--kt-content:\s*0\.9375rem/);
  });

  // ------------------------------------------------------------ CSS-only --
  const cssHtml = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/styles.css"></head>
<body style="margin:0">
<div id="default" class="kt-design" data-mode="light" data-accent="vessel"
  style="--kt-ui:0.875rem;--kt-content:0.9375rem;--kt-code:0.8125rem">
  <button id="default-btn" class="kt-btn">Default</button>
  <span id="default-spinner" class="kt-spinner"></span>
  <span id="ui-a" class="kt-ui">Interface</span>
  <span id="content-a" class="kt-content">Content</span>
  <span id="code-a" class="kt-code">Code</span>
</div>
<div id="high" class="kt-design" data-mode="light" data-accent="vessel"
  data-contrast="high" data-motion="reduce"
  style="--kt-ui:1.125rem;--kt-content:1.25rem;--kt-code:0.8125rem">
  <button id="high-btn" class="kt-btn">High</button>
  <span id="high-spinner" class="kt-spinner"></span>
  <span id="ui-b" class="kt-ui">Interface</span>
  <span id="content-b" class="kt-content">Content</span>
  <span id="code-b" class="kt-code">Code</span>
</div>
</body></html>`;

  server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://127.0.0.1");
    if (url.pathname === "/" || url.pathname === "/index.html") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(cssHtml);
      return;
    }
    if (url.pathname === "/favicon.ico") {
      response.writeHead(204);
      response.end();
      return;
    }
    const relative = decodeURIComponent(url.pathname).replace(/^\/+/, "");
    const file = resolve(designDist, relative);
    if (
      !file.startsWith(designDist) ||
      !existsSync(file) ||
      statSync(file).isDirectory()
    ) {
      response.writeHead(404);
      response.end();
      return;
    }
    const types = {
      ".css": "text/css",
      ".woff2": "font/woff2",
    };
    response.writeHead(200, {
      "content-type": types[extname(file)] ?? "application/octet-stream",
    });
    response.end(readFileSync(file));
  });
  await new Promise((resolveListen) =>
    server.listen(0, "127.0.0.1", resolveListen),
  );
  const cssUrl = `http://127.0.0.1:${server.address().port}/`;

  await test("CSS-only high contrast, reduced motion and independent rem sizing with root zoom", async () => {
    const context = await browser.newContext({
      viewport: { width: 320, height: 800 },
    });
    const page = await context.newPage();
    const problems = [];
    track(page, "css-only", problems);
    try {
      await page.goto(cssUrl);
      await page.waitForSelector(".kt-design");
      await page.evaluate(() => document.fonts.ready);
      const read = () =>
        page.evaluate(() => {
          const box = (selector) => document.querySelector(selector);
          const style = (selector) => getComputedStyle(box(selector));
          return {
            defaultInk: style("#default").color,
            highInk: style("#high").color,
            defaultBorder: style("#default-btn").borderColor,
            highBorder: style("#high-btn").borderColor,
            defaultSpinner: style("#default-spinner").animationName,
            highSpinner: style("#high-spinner").animationName,
            defaultSizes: ["#ui-a", "#content-a", "#code-a"].map((selector) =>
              parseFloat(style(selector).fontSize),
            ),
            highSizes: ["#ui-b", "#content-b", "#code-b"].map((selector) =>
              parseFloat(style(selector).fontSize),
            ),
            overflow: document.documentElement.scrollWidth - 320,
          };
        });
      let state = await read();
      assert.equal(state.defaultInk, "rgb(32, 34, 40)");
      assert.equal(state.highInk, "rgb(0, 0, 0)");
      assert.equal(state.defaultBorder, "rgb(191, 195, 203)");
      assert.equal(state.highBorder, "rgb(47, 52, 61)");
      assert.equal(state.defaultSpinner, "kt-spin");
      assert.equal(state.highSpinner, "none");
      assert.deepEqual(state.defaultSizes, [14, 15, 13]);
      assert.deepEqual(state.highSizes, [18, 20, 13]);
      assert.equal(state.overflow, 0);

      await page.keyboard.press("Tab");
      const first = await page.evaluate(
        () => getComputedStyle(document.activeElement).outlineWidth,
      );
      await page.keyboard.press("Tab");
      const second = await page.evaluate(() => ({
        outline: getComputedStyle(document.activeElement).outlineWidth,
        id: document.activeElement.id,
      }));
      assert.equal(first, "2px");
      assert.deepEqual(second, { outline: "3px", id: "high-btn" });

      // Root-size/zoom scaling keeps each role independent.
      await page.evaluate(() => {
        document.documentElement.style.fontSize = "32px";
      });
      state = await read();
      assert.deepEqual(state.defaultSizes, [28, 30, 26]);
      assert.deepEqual(state.highSizes, [36, 40, 26]);

      await page.emulateMedia({ reducedMotion: "reduce" });
      state = await read();
      assert.equal(state.defaultSpinner, "none");
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  // ----------------------------------------------------------- Site flows --
  await test("appearance settings expose high contrast and reduced motion and persist them", async () => {
    const { context, page, problems } = await openSite(browser, {
      prefs: DARK,
    });
    try {
      const hub = page.locator(".hub");
      assert.deepEqual(await hub.evaluate((node) => ({ ...node.dataset })), {
        mode: "dark",
        accent: "teal",
        density: "comfortable",
      });
      const contrast = page.getByRole("group", { name: "Contrast" });
      const motion = page.getByRole("group", { name: "Motion" });
      assert.equal(
        await contrast.getByRole("button", { name: "System", exact: true }).getAttribute("aria-pressed"),
        "true",
      );
      assert.equal(
        await motion.getByRole("button", { name: "System", exact: true }).getAttribute("aria-pressed"),
        "true",
      );

      await contrast.getByRole("button", { name: "High", exact: true }).click();
      assert.equal(await hub.getAttribute("data-contrast"), "high");
      assert.equal(
        await hub.evaluate((node) =>
          getComputedStyle(node).getPropertyValue("--kt-focus-width").trim(),
        ),
        "3px",
      );
      assert.equal(
        await hub.evaluate((node) => getComputedStyle(node).color),
        "rgb(255, 255, 255)",
      );

      await motion.getByRole("button", { name: "Reduced", exact: true }).click();
      assert.equal(await hub.getAttribute("data-motion"), "reduce");
      assert.equal(
        await page
          .locator('[data-demo="tenant-preview"] .kt-spinner')
          .evaluate((node) => getComputedStyle(node).animationName),
        "none",
      );

      await page.reload();
      await page.waitForSelector(".kt-design h1");
      assert.equal(await hub.getAttribute("data-contrast"), "high");
      assert.equal(await hub.getAttribute("data-motion"), "reduce");
      assert.equal(
        await page
          .getByRole("group", { name: "Contrast" })
          .getByRole("button", { name: "High", exact: true })
          .getAttribute("aria-pressed"),
        "true",
      );
      assert.equal(
        await page
          .getByRole("group", { name: "Motion" })
          .getByRole("button", { name: "Reduced", exact: true })
          .getAttribute("aria-pressed"),
        "true",
      );

      await page.getByRole("button", { name: "Reset to defaults" }).click();
      assert.equal(await hub.getAttribute("data-contrast"), null);
      assert.equal(await hub.getAttribute("data-motion"), null);
      assert.equal(
        await page
          .getByRole("group", { name: "Contrast" })
          .getByRole("button", { name: "System", exact: true })
          .getAttribute("aria-pressed"),
        "true",
      );
      assert.equal(
        await page
          .getByRole("group", { name: "Motion" })
          .getByRole("button", { name: "System", exact: true })
          .getAttribute("aria-pressed"),
        "true",
      );
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("interactive tenant preview validates accents, scopes portals and nested dialogs", async () => {
    const { context, page, problems } = await openSite(browser, {
      prefs: { ...DARK, mode: "light" },
    });
    try {
      const preview = page.locator('[data-demo="tenant-preview"]');
      const input = preview.getByLabel("Preview workspace name");
      const danger = preview.locator(".kt-badge[data-tone='danger']");
      const vesselLight = "rgb(23, 107, 75)";
      const vesselDark = "rgb(188, 232, 201)";
      const customLight = "rgb(15, 95, 143)";
      const customDark = "rgb(143, 211, 255)";

      assert.equal(await preview.getAttribute("data-tenant-accent"), null);
      await expectAccentFocus(input, vesselLight);
      assert.equal(
        await danger.evaluate((node) => getComputedStyle(node).color),
        "rgb(176, 42, 34)",
      );

      await preview
        .getByRole("button", { name: "Apply valid tenant brand" })
        .click();
      assert.equal(await preview.getAttribute("data-tenant-accent"), "custom");
      await expectAccentFocus(input, customLight);
      assert.equal(
        await danger.evaluate((node) => getComputedStyle(node).color),
        "rgb(176, 42, 34)",
      );

      const scheme = preview.getByRole("combobox", { name: "Preview scheme" });
      await scheme.click();
      await page.waitForSelector('[role="listbox"]');
      const portal = await page.evaluate(() => {
        const listbox = document.querySelector('[role="listbox"]');
        const provider = document.querySelector('[data-demo="tenant-preview"]');
        const listStyle = getComputedStyle(listbox);
        const providerStyle = getComputedStyle(provider);
        return {
          scoped: listbox.closest(".kt-design") === provider,
          contains: provider.contains(listbox),
          ui: listStyle.getPropertyValue("--kt-ui").trim(),
          providerUi: providerStyle.getPropertyValue("--kt-ui").trim(),
          accent: listStyle.getPropertyValue("--kt-accent").trim(),
          providerAccent: providerStyle.getPropertyValue("--kt-accent").trim(),
        };
      });
      assert.equal(portal.scoped, true);
      assert.equal(portal.contains, true);
      assert.equal(portal.ui, portal.providerUi);
      assert.equal(portal.accent, portal.providerAccent);
      assert.match(portal.accent, /#0f5f8f/);
      await page.getByRole("option").filter({ hasText: "Dark" }).click();
      await page.waitForFunction(
        () => !document.querySelector('[role="listbox"]'),
      );
      assert.equal(await preview.getAttribute("data-mode"), "dark");
      await expectAccentFocus(input, customDark);

      await preview
        .getByRole("button", { name: "Apply invalid tenant brand" })
        .click();
      assert.equal(
        await preview.getAttribute("data-tenant-accent"),
        "fallback",
      );
      await expectAccentFocus(input, vesselDark);

      await preview.getByRole("button", { name: "Open tenant dialog" }).click();
      await page.waitForSelector("dialog[open]");
      assert.deepEqual(
        await page.evaluate(() => ({
          inside: document
            .querySelector("dialog[open]")
            .closest(".kt-design")
            ?.getAttribute("data-demo"),
          focus: document.activeElement?.getAttribute("aria-label"),
          accent: getComputedStyle(document.querySelector("dialog[open]"))
            .getPropertyValue("--kt-accent")
            .trim(),
          providerAccent: getComputedStyle(
            document.querySelector('[data-demo="tenant-preview"]'),
          )
            .getPropertyValue("--kt-accent")
            .trim(),
        })),
        {
          inside: "tenant-preview",
          focus: "Dialog note",
          accent: "light-dark(#176b4b, #bce8c9)",
          providerAccent: "light-dark(#176b4b, #bce8c9)",
        },
      );
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));

      await preview.getByRole("button", { name: "Clear tenant brand" }).click();
      assert.equal(await preview.getAttribute("data-tenant-accent"), null);
      await page.getByRole("combobox", { name: "Preview rendering" }).click();
      await page.getByRole("option").filter({ hasText: "High" }).click();
      await page.waitForFunction(
        () => !document.querySelector('[role="listbox"]'),
      );
      assert.equal(await preview.getAttribute("data-contrast"), "high");
      assert.equal(
        await preview.evaluate((node) => getComputedStyle(node).color),
        "rgb(255, 255, 255)",
      );

      await preview
        .getByRole("combobox", { name: "Preview animation" })
        .click();
      await page.getByRole("option").filter({ hasText: "Reduced" }).click();
      await page.waitForFunction(
        () => !document.querySelector('[role="listbox"]'),
      );
      assert.equal(await preview.getAttribute("data-motion"), "reduce");
      assert.equal(
        await preview
          .locator(".kt-spinner")
          .evaluate((node) => getComputedStyle(node).animationName),
        "none",
      );

      // Custom single hex is accepted in light mode and falls back in dark.
      await preview.getByLabel("Tenant brand hex").fill("#0f5f8f");
      await preview.getByRole("button", { name: "Apply tenant hex" }).click();
      assert.equal(await preview.getAttribute("data-tenant-accent"), "partial");
      await preview.getByLabel("Tenant brand hex").fill("not-a-colour");
      await preview.getByRole("button", { name: "Apply tenant hex" }).click();
      assert.equal(
        await preview.getAttribute("data-tenant-accent"),
        "fallback",
      );
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("appearance page stays responsive at 320px with enlarged independent sizes", async () => {
    const { context, page, problems } = await openSite(browser, {
      width: 320,
      prefs: {
        ...DARK,
        uiSize: 18,
        contentSize: 20,
        codeSize: 16,
        contrast: "high",
        motion: "reduce",
      },
    });
    try {
      const metrics = await page.evaluate(() => {
        const width = document.documentElement.clientWidth;
        const unreachable = [
          ...document.querySelectorAll(
            "article button, article input, article select, article textarea, article a[href], article [role='combobox']",
          ),
        ]
          .filter((el) => !el.closest(".kt-scroll") && !el.closest("dialog"))
          .filter((el) => {
            const rect = el.getBoundingClientRect();
            return (
              (rect.width > 0 || rect.height > 0) &&
              (rect.left < -0.5 || rect.right > width + 0.5)
            );
          })
          .map((el) =>
            (el.getAttribute("aria-label") || el.textContent || el.tagName)
              .trim()
              .slice(0, 40),
          );
        let min = Infinity;
        const walker = document.createTreeWalker(
          document.body,
          NodeFilter.SHOW_TEXT,
        );
        while (walker.nextNode()) {
          const text = walker.currentNode.textContent.trim();
          const el = walker.currentNode.parentElement;
          if (
            !text ||
            !el ||
            el.closest("svg") ||
            el.classList.contains("visually-hidden") ||
            !el.getClientRects().length
          )
            continue;
          min = Math.min(min, parseFloat(getComputedStyle(el).fontSize));
        }
        return {
          overflow: document.documentElement.scrollWidth - width,
          unreachable,
          min,
        };
      });
      assert.equal(metrics.overflow, 0);
      assert.deepEqual(metrics.unreachable, []);
      assert(metrics.min >= 11 - TINY, `minimum text ${metrics.min}px`);
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });
} finally {
  await browser.close();
  server?.close();
}

const passed = results.filter(Boolean).length;
console.log(`\n[themes] ${passed}/${results.length} checks passed`);
if (passed !== results.length) process.exit(1);

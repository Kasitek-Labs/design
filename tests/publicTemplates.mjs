// Exercises the public Marketing and Documentation templates in the built hub:
// public identity, product marks and previews, functional CTA, docs guides/API,
// search, code blocks, product switching, responsive layouts to 320 px and
// clean offline rendering.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// Point KT_PUBLIC_TEMPLATES_SITE (or KT_TEMPLATES_SITE) at an isolated build
// to verify these templates without touching a shared apps/site/dist.
const siteFile =
  (process.env.KT_PUBLIC_TEMPLATES_SITE ?? process.env.KT_TEMPLATES_SITE)
    ? resolve(
        process.env.KT_PUBLIC_TEMPLATES_SITE ??
          process.env.KT_TEMPLATES_SITE ??
          "",
      )
    : resolve(root, "apps/site/dist/index.html");
const url = pathToFileURL(siteFile).href;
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
const DARK_CANVAS = "rgb(28, 28, 31)";
const LIGHT_CANVAS = "rgb(255, 255, 255)";

function track(page, label, problems) {
  page.on("pageerror", (error) =>
    problems.push(`${label}: page error: ${error.message}`),
  );
  page.on("console", (message) => {
    if (message.type() === "error")
      problems.push(`${label}: console error: ${message.text()}`);
  });
  page.on("request", (request) => {
    if (!/^(file|data|blob):/.test(request.url()))
      problems.push(`${label}: external request: ${request.url()}`);
  });
}

async function openPage(
  browser,
  { width = 1320, height = 960, prefs = DARK, colorScheme, permissions } = {},
) {
  const context = await browser.newContext({
    viewport: { width, height },
    colorScheme,
    permissions,
  });
  const page = await context.newPage();
  const problems = [];
  track(page, `${width}/templates`, problems);
  if (prefs !== undefined) {
    await page.addInitScript(
      ([key, value]) => {
        if (sessionStorage.getItem("kt-public-templates-seeded")) return;
        localStorage.setItem(key, JSON.stringify(value));
        sessionStorage.setItem("kt-public-templates-seeded", "1");
      },
      [KEY, prefs],
    );
  }
  await page.goto(`${url}#/patterns/templates`);
  await page.waitForFunction(
    () =>
      document.querySelector(".kt-design h1")?.textContent === "Page templates",
  );
  await page.evaluate(() => document.fonts.ready);
  return { context, page, problems };
}

async function openPublicTemplate(page, tab, id, selector) {
  await page.getByRole("tab", { name: tab, exact: true }).click();
  await page.waitForFunction(
    ({ id, selector }) => {
      const root = document.querySelector(selector);
      if (!root || !root.closest(`[data-template="${id}"]`)) return false;
      const rect = root.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    },
    { id, selector },
  );
  await page.waitForTimeout(140);
  return page
    .locator(selector)
    .locator(`xpath=ancestor-or-self::*[@data-template="${id}"][1]`)
    .first();
}

function pageMetrics(page, selector) {
  return page.evaluate((selector) => {
    const width = document.documentElement.clientWidth;
    const visible = (el) => {
      if (!el) return false;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 && rect.height <= 0) return false;
      const style = getComputedStyle(el);
      return style.visibility !== "hidden" && style.display !== "none";
    };
    const roots = [...document.querySelectorAll(selector)].filter(visible);
    const root = roots[0] ?? null;
    const scope = root ?? document.body;
    const unreachable = [
      ...document.querySelectorAll("button, input, select, textarea, a[href]"),
    ]
      .filter((el) => !el.closest(".kt-scroll") && !el.closest("dialog"))
      .filter(visible)
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.left < -0.5 || rect.right > width + 0.5;
      })
      .map((el) =>
        (el.getAttribute("aria-label") || el.textContent || el.tagName)
          .trim()
          .slice(0, 40),
      );
    const unnamed = [
      ...scope.querySelectorAll("button, a[href], input, select, textarea"),
    ]
      .filter(visible)
      .filter((el) => {
        const label = el.labels?.[0]?.textContent ?? "";
        return !(
          el.getAttribute("aria-label") ||
          el.getAttribute("title") ||
          el.textContent ||
          label ||
          el.getAttribute("placeholder") ||
          ""
        ).trim();
      })
      .map((el) => el.outerHTML.slice(0, 120));
    const headings = [...scope.querySelectorAll("h2, h3, h4")].filter(visible);
    const headingFits = headings.every((el) => {
      const rect = el.getBoundingClientRect();
      return rect.left >= -0.5 && rect.right <= width + 0.5;
    });
    const provider = root?.closest(".kt-design") ?? null;
    const frame = root?.closest(".tpl-frame") ?? null;
    let min = Infinity;
    let sample = "";
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = walker.currentNode.textContent.trim();
      const el = walker.currentNode.parentElement;
      if (
        !text ||
        !el ||
        el.closest("svg") ||
        el.closest(".visually-hidden, .kt-visually-hidden, .kt-sr-only") ||
        !visible(el)
      )
        continue;
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size < min) {
        min = size;
        sample = text.slice(0, 40);
      }
    }
    return {
      overflow: document.documentElement.scrollWidth - width,
      rootOverflow: root ? root.scrollWidth - root.clientWidth : 0,
      rootWidth: root ? Math.round(root.getBoundingClientRect().width) : 0,
      unreachable,
      unnamed,
      headingFits,
      minFont: { min, sample },
      frameWidth: frame
        ? Math.round(frame.getBoundingClientRect().width * 10) / 10
        : null,
      provider: provider
        ? {
            mode: provider.getAttribute("data-mode"),
            accent: provider.getAttribute("data-accent"),
            bg: getComputedStyle(provider).backgroundColor,
          }
        : null,
    };
  }, selector);
}

function scopedSelectors(css) {
  const clean = css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/@keyframes\s+[\w-]+\s*\{(?:[^{}]*\{[^}]*\})*[^{}]*\}/g, "")
    .replace(/@(?:media|supports|container)[^{]*\{/g, "");
  return [...clean.matchAll(/([^{}]+)\{/g)]
    .flatMap((match) => {
      const parts = [];
      let depth = 0;
      let start = 0;
      for (let i = 0; i < match[1].length; i++) {
        if (match[1][i] === "(") depth++;
        else if (match[1][i] === ")") depth--;
        else if (match[1][i] === "," && depth === 0) {
          parts.push(match[1].slice(start, i));
          start = i + 1;
        }
      }
      parts.push(match[1].slice(start));
      return parts;
    })
    .map((selector) => selector.trim())
    .filter(Boolean);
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

const browser = await chromium.launch();
try {
  await test("public template CSS is .ptpl-scoped, token-only and declares no imports or :root rules", async () => {
    const css = readFileSync(
      resolve(root, "apps/site/src/public-templates.css"),
      "utf8",
    );
    assert(!/@import\b/.test(css), "CSS must not use @import");
    assert(!/:root\b/.test(css), "CSS must not declare :root rules");
    assert(!/\.kt-/.test(css), "CSS must not target .kt-* selectors");
    assert(
      !/(^|[;{\s])(--kt-[a-z0-9-]+)\s*:/i.test(css),
      "CSS must not redefine --kt-* tokens",
    );
    assert(
      !/(?<![\w-])#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![\w-])/.test(
        css,
      ),
      "CSS must not contain raw hex colours",
    );
    assert(
      !/(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\s*\(/i.test(
        css,
      ),
      "CSS must not contain raw colour functions",
    );
    const selectors = scopedSelectors(css);
    assert(
      selectors.length > 100,
      `expected substantial template styles, found ${selectors.length}`,
    );
    const leaks = selectors.filter(
      (selector) => !selector.trim().startsWith(".ptpl-"),
    );
    assert.deepEqual(
      leaks,
      [],
      "every public template selector must start with .ptpl-",
    );
    assert(
      selectors.some((selector) => selector.includes(".ptpl-landing")) &&
        selectors.some((selector) => selector.includes(".ptpl-docs")) &&
        selectors.some((selector) => selector.includes(".ptpl-window")) &&
        selectors.some((selector) => selector.includes(".ptpl-docs-result")),
      "core public template rules should be present",
    );
    assert(/@container\s+ptpl/.test(css), "container queries should exist");
    assert(
      /prefers-reduced-motion:\s*reduce/.test(css),
      "reduced motion rules should exist",
    );

    const source = readFileSync(
      resolve(root, "apps/site/src/pages/PublicTemplates.tsx"),
      "utf8",
    );
    const importHeader = source.slice(0, source.indexOf("export interface"));
    const imports = [...importHeader.matchAll(/from\s+"([^"]+)"/g)].map(
      (match) => match[1],
    );
    const publicEntries = new Set([
      "@kasitek-labs/design",
      "@kasitek-labs/design/brand",
      "@kasitek-labs/design/editor",
      "@kasitek-labs/design/icons",
      "@kasitek-labs/design/table",
      "@kasitek-labs/design/chat",
      "@kasitek-labs/design/shell",
      "@kasitek-labs/design/charts",
      "@kasitek-labs/design/integrations",
    ]);
    for (const entry of imports) {
      if (entry === "react" || entry === "react-dom") continue;
      assert(
        publicEntries.has(entry),
        `unexpected import path ${entry}; use public @kasitek-labs/design entries`,
      );
    }
    assert(
      /export function LandingTemplate/.test(source) &&
        /export function DocumentationTemplate/.test(source),
      "both public templates must be exported",
    );
    assert(!/\/src\/|\/dist\//.test(source), "no internal package imports");
  });

  await test("marketing tab renders the landing template with product marks, preview and working shared controls", async () => {
    const { context, page, problems } = await openPage(browser);
    try {
      const view = await openPublicTemplate(
        page,
        "Marketing",
        "landing",
        ".ptpl-landing",
      );
      assert.equal(
        await view.locator(".ptpl-landing").getAttribute("data-product"),
        "nexus",
      );
      assert.equal(
        await view.locator(".ptpl-brand-name").textContent(),
        "Nexus",
      );
      assert.equal(
        await view.locator(".ptpl-display").textContent(),
        "Quiet control for busy agents.",
      );
      assert(
        (await view.locator(".kt-mark svg").count()) >= 3,
        "landing should render the real product mark in header, preview and footer",
      );
      assert(
        (await view.locator('.kt-mark svg[aria-label="Nexus"]').count()) >= 3,
        "product mark should keep its accessible product name",
      );
      assert(
        (await view
          .getByRole("button", { name: "Start free", exact: true })
          .count()) >= 3,
        "primary CTA should appear in nav, hero and closing band",
      );
      assert(await page.locator(".tpl-toolbar").isVisible());
      assert.equal(await view.locator(".ptpl-window").count(), 1);
      assert.equal(await view.locator(".ptpl-metric").count(), 3);
      assert.match(
        (await view.locator(".ptpl-window-url").textContent()).trim(),
        /^nexus\.example\/northstar-labs$/,
      );

      // Shared product control flows through to the template and marks.
      await page.getByRole("button", { name: "Spectra", exact: true }).click();
      await page.waitForFunction(
        () =>
          document
            .querySelector('[data-template="landing"] .ptpl-landing')
            ?.getAttribute("data-product") === "spectra",
      );
      assert.equal(
        await view.locator(".ptpl-display").textContent(),
        "Measure every model change.",
      );
      assert.equal(
        await view.locator(".ptpl-brand-name").textContent(),
        "Spectra",
      );
      assert(
        (await view.locator('.kt-mark svg[aria-label="Spectra"]').count()) >= 3,
      );
      assert.equal(
        (await view.locator(".ptpl-queue-foot button").textContent()).trim(),
        "Accept baseline",
      );

      await page.getByRole("button", { name: "Ripple", exact: true }).click();
      await page.waitForFunction(
        () =>
          document
            .querySelector('[data-template="landing"] .ptpl-landing')
            ?.getAttribute("data-product") === "ripple",
      );
      assert.equal(
        await view.locator(".ptpl-display").textContent(),
        "Campaigns without the scramble.",
      );
      assert.equal(
        (await view.locator(".ptpl-queue-foot button").textContent()).trim(),
        "Publish campaign",
      );

      await page.getByRole("button", { name: "Vessel", exact: true }).click();
      await page.waitForFunction(
        () =>
          document
            .querySelector('[data-template="landing"] .ptpl-landing')
            ?.getAttribute("data-product") === "vessel",
      );
      assert.equal(
        await view.locator(".ptpl-display").textContent(),
        "Every client, one composed workspace.",
      );
      assert.equal(
        (await view.locator(".ptpl-queue-foot button").textContent()).trim(),
        "Approve handoff",
      );

      // Shared appearance and viewport controls still drive the preview.
      await page.getByRole("button", { name: "Light", exact: true }).click();
      await page.waitForFunction(() => {
        const root = document.querySelector(
          '[data-template="landing"] .ptpl-landing',
        );
        const provider = root?.closest(".kt-design");
        return (
          provider?.getAttribute("data-mode") === "light" &&
          getComputedStyle(provider).backgroundColor === "rgb(255, 255, 255)"
        );
      });
      await page.getByRole("button", { name: "Mobile", exact: true }).click();
      await page.waitForFunction(() => {
        const root = document.querySelector(
          '[data-template="landing"] .ptpl-landing',
        );
        const frame = root?.closest(".tpl-frame");
        return frame && frame.getBoundingClientRect().width <= 391;
      });
      await page.getByRole("button", { name: "Reset preview" }).click();
      await page.waitForFunction(
        () =>
          document
            .querySelector('[data-template="landing"] .ptpl-landing')
            ?.getAttribute("data-product") === "nexus",
      );
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("landing CTA validates, confirms offline, dismisses with Done and Escape and preview action approves work", async () => {
    const { context, page, problems } = await openPage(browser);
    try {
      const view = await openPublicTemplate(
        page,
        "Marketing",
        "landing",
        ".ptpl-landing",
      );

      // Product preview approval is interactive and resets with product change.
      const queue = view.locator(".ptpl-queue");
      assert.match(
        (await queue.locator(".kt-badge").first().textContent()).trim(),
        /^Pending$/,
      );
      await queue
        .getByRole("button", { name: "Approve run", exact: true })
        .click();
      await queue
        .getByRole("status")
        .filter({
          hasText: "Run approved. The next preview step is ready.",
        })
        .waitFor();
      assert.equal(
        (await queue.locator(".kt-badge").first().textContent()).trim(),
        "Approved",
      );
      const approvedButton = queue.getByRole("button", {
        name: "Approved",
        exact: true,
      });
      assert.equal(await approvedButton.isDisabled(), true);
      await page.getByRole("button", { name: "Spectra", exact: true }).click();
      await page.waitForFunction(
        () =>
          document
            .querySelector('[data-template="landing"] .ptpl-landing')
            ?.getAttribute("data-product") === "spectra",
      );
      assert.match(
        (
          await view.locator(".ptpl-queue .kt-badge").first().textContent()
        ).trim(),
        /^Pending$/,
      );
      await page.getByRole("button", { name: "Reset preview" }).click();

      // Primary hero CTA opens the synthetic workspace dialog.
      await view
        .locator(".ptpl-hero .ptpl-actions")
        .getByRole("button", { name: "Start free", exact: true })
        .click();
      const dialog = page.getByRole("dialog");
      await dialog.waitFor();
      assert.equal(
        (await dialog.locator("h2").textContent()).trim(),
        "Start your Nexus workspace",
      );
      assert.equal(
        await dialog
          .getByLabel("Work email", { exact: true })
          .evaluate((el) => document.activeElement === el),
        true,
        "work email should receive initial focus",
      );
      assert.equal(
        await dialog.getByLabel("Workspace name", { exact: true }).inputValue(),
        "Northstar Labs",
      );

      await dialog
        .getByRole("button", { name: "Start free", exact: true })
        .click();
      assert.deepEqual(await dialog.locator(".kt-error").allInnerTexts(), [
        "Enter a valid work email.",
      ]);
      await dialog.getByLabel("Work email", { exact: true }).fill("bad");
      await dialog.getByLabel("Workspace name", { exact: true }).fill("");
      await dialog
        .getByRole("button", { name: "Start free", exact: true })
        .click();
      const errors = await dialog.locator(".kt-error").allInnerTexts();
      assert(errors.includes("Enter a valid work email."));
      assert(errors.includes("Enter a workspace name."));

      await dialog
        .getByLabel("Work email", { exact: true })
        .fill("naledi@northstar.example");
      await dialog
        .getByLabel("Workspace name", { exact: true })
        .fill("Sandbox Studio");
      await dialog
        .getByRole("button", { name: "Start free", exact: true })
        .click();
      await dialog
        .getByRole("status")
        .filter({
          hasText:
            "Workspace “Sandbox Studio” is ready for naledi@northstar.example (preview).",
        })
        .waitFor();
      await dialog.getByRole("button", { name: "Done", exact: true }).click();
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));

      // Closing-band CTA opens again and Escape dismisses it.
      await view
        .locator(".ptpl-closing-actions")
        .getByRole("button", { name: "Start free", exact: true })
        .click();
      await page.getByRole("dialog").waitFor();
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("documentation tab shows guides, API, search, code copy, feedback and product-specific content", async () => {
    const { context, page, problems } = await openPage(browser, {
      permissions: ["clipboard-read", "clipboard-write"],
    });
    try {
      const view = await openPublicTemplate(
        page,
        "Documentation",
        "documentation",
        ".ptpl-docs",
      );
      assert.equal(
        await view.locator(".ptpl-docs").getAttribute("data-product"),
        "nexus",
      );
      assert.equal(
        await view.locator(".ptpl-brand-name").textContent(),
        "Nexus",
      );
      assert.equal(
        (await view.locator(".ptpl-docs-badge").textContent()).trim(),
        "Docs",
      );
      const activePanel = () => view.locator('[role="tabpanel"]:not([hidden])');
      const tabs = view.getByRole("tablist", { name: "Documentation section" });
      assert.equal(
        await tabs
          .getByRole("tab", { name: "Guides" })
          .getAttribute("aria-selected"),
        "true",
      );
      assert.equal(
        await view.getByRole("tab", { name: "API", exact: true }).count(),
        1,
      );

      // Guides default: Quickstart with code blocks and copy.
      assert.equal(
        (await activePanel().locator(".ptpl-docs-title").textContent()).trim(),
        "Quickstart",
      );
      assert.match(
        await activePanel().locator(".ptpl-docs-summary").textContent(),
        /Connect Nexus to Northstar Labs/,
      );
      assert.equal(await activePanel().locator(".ptpl-docs-code").count(), 2);
      const codeText = await view
        .locator(".ptpl-docs-code")
        .first()
        .innerText();
      assert.match(codeText, /npm install @kasitek-labs\/nexus/);
      assert.match(
        await activePanel().locator(".ptpl-docs-code").nth(1).innerText(),
        /class NexusClient|NexusClient/,
      );
      await view.getByRole("button", { name: "Copy code" }).first().click();
      await view
        .getByRole("button", { name: "Copied", exact: true })
        .first()
        .waitFor();

      // Guide navigation, metadata, feedback and product copy.
      const side = activePanel().getByRole("complementary", {
        name: "Guides navigation",
      });
      assert.equal(
        (await side.getByRole("button").allInnerTexts())
          .map((text) => text.trim())
          .join("|"),
        "Quickstart|Workspaces|Approve work",
      );
      await side
        .getByRole("button", { name: "Workspaces", exact: true })
        .click();
      assert.equal(
        (await activePanel().locator(".ptpl-docs-title").textContent()).trim(),
        "Workspaces",
      );
      assert.match(
        await activePanel().locator(".ptpl-docs-meta").textContent(),
        /Updated 16 Dec 2026/,
      );
      assert.match(
        await activePanel().locator(".ptpl-docs-meta").textContent(),
        /Northstar Labs/,
      );
      assert.match(
        await activePanel().locator(".ptpl-docs-code").first().innerText(),
        /workspaces\.update/,
      );
      await view.getByRole("button", { name: "Helpful", exact: true }).click();
      await view
        .getByRole("status")
        .filter({ hasText: "Thanks — noted for Workspaces." })
        .waitFor();
      assert.equal(
        await view
          .getByRole("button", { name: "Helpful", exact: true })
          .getAttribute("aria-pressed"),
        "true",
      );
      await view
        .getByRole("button", { name: "Not helpful", exact: true })
        .click();
      await view
        .getByRole("status")
        .filter({
          hasText: "Thanks. Tell us what was missing in the template.",
        })
        .waitFor();

      // Guides search: result count, opening a result clears the query, empty state.
      const search = view.getByLabel("Search documentation", {
        exact: true,
      });
      await search.fill("roles");
      await view
        .getByRole("status")
        .filter({ hasText: "1 page for “roles”" })
        .waitFor();
      const results = activePanel().getByRole("region", {
        name: "Search results",
      });
      assert.equal(await results.locator("li").count(), 1);
      assert.match(
        await results.locator("li").first().textContent(),
        /Workspaces/,
      );
      await results
        .getByRole("button")
        .filter({ hasText: "Workspaces" })
        .click();
      assert.equal(
        (await activePanel().locator(".ptpl-docs-title").textContent()).trim(),
        "Workspaces",
      );
      assert.equal(await search.inputValue(), "");

      await search.fill("zzz");
      await view
        .getByRole("status")
        .filter({ hasText: "0 pages for “zzz”" })
        .waitFor();
      await activePanel()
        .locator('[role="status"]')
        .filter({ hasText: "No pages match “zzz”" })
        .waitFor();
      await view
        .getByRole("button", { name: "Clear search", exact: true })
        .click();
      assert.equal(await search.inputValue(), "");
      assert.equal(
        (await activePanel().locator(".ptpl-docs-title").textContent()).trim(),
        "Workspaces",
      );

      await search.fill("roles");
      await view.getByRole("button", { name: "Clear", exact: true }).click();
      assert.equal(await search.inputValue(), "");

      // API tab: endpoints, request/response code, page switching and search.
      await view.getByRole("tab", { name: "API", exact: true }).click();
      await page.waitForFunction(() => {
        const panel = document.querySelector(
          '[data-template="documentation"] [role="tabpanel"]:not([hidden])',
        );
        return panel?.textContent?.includes("API overview") === true;
      });
      assert.equal(
        (await activePanel().locator(".ptpl-docs-title").textContent()).trim(),
        "API overview",
      );
      assert.equal(
        await activePanel().locator(".ptpl-docs-endpoint").count(),
        3,
      );
      const methods = await view.locator(".ptpl-docs-method").allInnerTexts();
      assert.deepEqual(
        methods.map((text) => text.trim()),
        ["GET", "POST", "GET"],
      );
      assert.match(
        await activePanel().locator(".ptpl-docs-path").first().textContent(),
        /^\/runs$/,
      );
      assert.match(
        await activePanel().locator(".ptpl-docs-code").first().innerText(),
        /curl https:\/\/api\.nexus\.example\/v1\/runs/,
      );
      assert.match(
        await activePanel().locator(".ptpl-docs-code").nth(1).innerText(),
        /"request_id": "req_synthetic_01"/,
      );
      const apiSide = activePanel().getByRole("complementary", {
        name: "API navigation",
      });
      await apiSide
        .getByRole("button", { name: "Webhooks", exact: true })
        .click();
      assert.equal(
        (await activePanel().locator(".ptpl-docs-title").textContent()).trim(),
        "Webhooks",
      );
      assert.match(
        await activePanel().locator(".ptpl-docs-code").nth(1).innerText(),
        /verify\(raw: string, signature: string, secret: string\)/,
      );
      await search.fill("signature");
      await view
        .getByRole("status")
        .filter({ hasText: "1 page for “signature”" })
        .waitFor();
      assert.match(
        await activePanel()
          .getByRole("region", { name: "Search results" })
          .locator("li")
          .first()
          .textContent(),
        /Webhooks/,
      );
      await view
        .getByRole("button", { name: "Clear search", exact: true })
        .click();
      assert.equal(
        (await activePanel().locator(".ptpl-docs-title").textContent()).trim(),
        "Webhooks",
      );

      // Tabs support keyboard arrow navigation.
      await view.getByRole("tab", { name: "API", exact: true }).focus();
      await page.keyboard.press("ArrowLeft");
      await page.waitForFunction(
        () =>
          document
            .querySelector(
              '[data-template="documentation"] [role="tab"][aria-selected="true"]',
            )
            ?.textContent?.includes("Guides") === true,
      );

      // Product switch updates docs copy, package names and review guide.
      await page.getByRole("button", { name: "Spectra", exact: true }).click();
      await page.waitForFunction(
        () =>
          document
            .querySelector('[data-template="documentation"] .ptpl-docs')
            ?.getAttribute("data-product") === "spectra",
      );
      assert.equal(
        await view.locator(".ptpl-brand-name").textContent(),
        "Spectra",
      );
      await activePanel()
        .getByRole("complementary", { name: "Guides navigation" })
        .getByRole("button", { name: "Quickstart", exact: true })
        .click();
      assert.match(
        await activePanel().locator(".ptpl-docs-code").nth(1).innerText(),
        /@kasitek-labs\/spectra/,
      );
      assert.match(
        await activePanel().locator(".ptpl-docs-code").nth(1).innerText(),
        /SpectraClient/,
      );
      assert.equal(
        await activePanel()
          .getByRole("complementary", { name: "Guides navigation" })
          .getByRole("button", { name: "Accept a baseline", exact: true })
          .count(),
        1,
      );
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("both public templates render cleanly from 1320 to 320 px in dark and light with desktop and mobile previews", async () => {
    const failures = [];
    const templates = [
      { tab: "Marketing", id: "landing", selector: ".ptpl-landing" },
      {
        tab: "Documentation",
        id: "documentation",
        selector: ".ptpl-docs",
      },
    ];
    for (const width of [1320, 640, 390, 320]) {
      for (const mode of ["dark", "light"]) {
        const { context, page, problems } = await openPage(browser, {
          width,
          height: 900,
        });
        try {
          if (mode === "light")
            await page
              .getByRole("button", { name: "Light", exact: true })
              .click();
          for (const viewport of ["desktop", "mobile"]) {
            if (viewport === "mobile") {
              await page
                .getByRole("button", { name: "Mobile", exact: true })
                .click();
              await page.waitForFunction(
                () =>
                  Math.round(
                    document
                      .querySelector(
                        ".tpl-tabs > .kt-tabpanel:not([hidden]) .tpl-frame",
                      )
                      ?.getBoundingClientRect().width ?? 9999,
                  ) <= 391,
              );
            }
            for (const template of templates) {
              await openPublicTemplate(
                page,
                template.tab,
                template.id,
                template.selector,
              );
              const m = await pageMetrics(page, template.selector);
              const label = `${width}/${mode}/${viewport}/${template.id}`;
              if (m.overflow > 0)
                failures.push(`${label}: page overflows by ${m.overflow}px`);
              if (m.rootOverflow > 1)
                failures.push(
                  `${label}: template overflows by ${m.rootOverflow}px`,
                );
              if (!m.headingFits) failures.push(`${label}: heading is cut off`);
              if (m.unreachable.length)
                failures.push(
                  `${label}: controls outside viewport ${m.unreachable.join(", ")}`,
                );
              if (m.unnamed.length)
                failures.push(
                  `${label}: unnamed controls ${m.unnamed.join(" | ")}`,
                );
              if (m.minFont.min < 11 - TINY)
                failures.push(
                  `${label}: ${m.minFont.min}px text ("${m.minFont.sample}")`,
                );
              const expectedBg = mode === "dark" ? DARK_CANVAS : LIGHT_CANVAS;
              if (m.provider?.mode !== mode)
                failures.push(
                  `${label}: wrong provider mode ${m.provider?.mode}`,
                );
              if (m.provider?.accent !== "nexus")
                failures.push(
                  `${label}: wrong provider accent ${m.provider?.accent}`,
                );
              if (m.provider?.bg !== expectedBg)
                failures.push(
                  `${label}: provider background ${m.provider?.bg}`,
                );
              if (m.rootWidth > width)
                failures.push(
                  `${label}: template ${m.rootWidth}px exceeds viewport ${width}px`,
                );
              if (
                viewport === "mobile" &&
                m.frameWidth !== null &&
                m.frameWidth > Math.min(390, width) + 0.5
              ) {
                failures.push(
                  `${label}: mobile frame ${m.frameWidth}px exceeds ${Math.min(390, width)}px`,
                );
              }
            }
          }
          failures.push(...problems.map((item) => `${width}/${mode}: ${item}`));
        } finally {
          await context.close();
        }
      }
    }
    assert.deepEqual(failures, []);
  });
} finally {
  await browser.close();
}

const passed = results.filter(Boolean).length;
console.log(`\n[publicTemplates] ${passed}/${results.length} checks passed`);
if (passed !== results.length) process.exit(1);

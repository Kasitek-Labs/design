// Exercises the Integrations and Monitoring operations templates in the built
// design hub: provider and tool catalogues with genuine icons, filtering,
// multiple mock accounts per provider, disconnect confirmation, logs, traces,
// failures, execution history, shared preview controls, 320px reflow and
// offline synthetic data.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// Point KT_OPERATIONS_TEMPLATES_SITE (or KT_TEMPLATES_SITE) at an isolated
// build when verifying the templates before parent wiring lands in shared dist.
const siteFile = process.env.KT_OPERATIONS_TEMPLATES_SITE
  ? resolve(process.env.KT_OPERATIONS_TEMPLATES_SITE)
  : process.env.KT_TEMPLATES_SITE
    ? resolve(process.env.KT_TEMPLATES_SITE)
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

const operationTemplates = [
  { id: "integrations", name: "Integrations" },
  { id: "monitoring", name: "Monitoring" },
];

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
  { width = 1320, height = 960, prefs = DARK, permissions } = {},
) {
  const context = await browser.newContext({
    viewport: { width, height },
    permissions,
  });
  const page = await context.newPage();
  const problems = [];
  track(page, `${width}/templates`, problems);
  if (prefs !== undefined) {
    await page.addInitScript(
      ([key, value]) => {
        if (sessionStorage.getItem("kt-operations-templates-seeded")) return;
        localStorage.setItem(key, JSON.stringify(value));
        sessionStorage.setItem("kt-operations-templates-seeded", "1");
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

function panel(page) {
  return page.locator(".tpl-tabs > .kt-tabpanel:not([hidden])");
}

async function openTemplate(page, name) {
  const entry = operationTemplates.find((item) => item.name === name);
  assert(entry, `unknown template ${name}`);
  await page
    .locator(".tpl-tabs > .kt-tablist > .kt-tab")
    .filter({ hasText: name })
    .click();
  await page.waitForFunction(
    (id) =>
      document.querySelector(
        `.tpl-tabs > .kt-tabpanel:not([hidden]) .tpl-panel[data-template="${id}"]`,
      ) !== null,
    entry.id,
  );
  await page.waitForTimeout(140);
  return panel(page);
}

async function pickOption(page, trigger, option) {
  await trigger.click();
  await page.getByRole("option", { name: option, exact: true }).first().click();
  await page.waitForFunction(() => !document.querySelector('[role="listbox"]'));
}

async function waitForDialogClosed(page) {
  await page.waitForFunction(() => !document.querySelector("dialog[open]"));
}

function pageMetrics(page) {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const visible = (el) => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 && rect.height <= 0) return false;
      const style = getComputedStyle(el);
      return style.visibility !== "hidden" && style.display !== "none";
    };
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
          .slice(0, 44),
      );
    const unnamed = [
      ...document.querySelectorAll("button, a[href], input, select, textarea"),
    ]
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        return (
          rect.width > 0 &&
          rect.height > 0 &&
          el.type !== "hidden" &&
          getComputedStyle(el).visibility !== "hidden"
        );
      })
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
    const innerOverflow = [
      ...document.querySelectorAll(
        '[class*="tpl-ops"], [class*="tpl-int"], [class*="tpl-mon"]',
      ),
    ]
      .filter((el) => !el.closest(".kt-scroll") && !el.closest("dialog"))
      .filter(visible)
      .filter((el) => el.scrollWidth > el.clientWidth + 1)
      .map(
        (el) =>
          `${el.className.split(/\s+/)[0]}+${el.scrollWidth - el.clientWidth}px`,
      )
      .slice(0, 6);
    const heading = document.querySelector("h1")?.getBoundingClientRect();
    const visiblePanel = document.querySelector(
      ".tpl-tabs > .kt-tabpanel:not([hidden])",
    );
    const frame = visiblePanel?.querySelector(".tpl-frame");
    const provider = visiblePanel?.querySelector(".tpl-provider");
    return {
      overflow: document.documentElement.scrollWidth - width,
      unreachable,
      unnamed,
      innerOverflow,
      headingFits: !heading || heading.right <= width + 0.5,
      minFont: (() => {
        let min = Infinity;
        let sample = "";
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
            el.closest(".visually-hidden, .kt-visually-hidden, .kt-sr") ||
            !el.getClientRects().length
          )
            continue;
          const size = parseFloat(getComputedStyle(el).fontSize);
          if (size < min) {
            min = size;
            sample = text.slice(0, 44);
          }
        }
        return { min, sample };
      })(),
      frame: frame
        ? {
            width: Math.round(frame.getBoundingClientRect().width * 10) / 10,
            data: { ...frame.dataset },
            providerData: provider ? { ...provider.dataset } : null,
            providerBg: provider
              ? getComputedStyle(provider).backgroundColor
              : null,
          }
        : null,
    };
  });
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
  await test("operations template CSS is scoped, token-only and the source stays public and offline", async () => {
    const css = readFileSync(
      resolve(root, "apps/site/src/operations-templates.css"),
      "utf8",
    );
    const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
    assert(!/@import\b/.test(clean), "CSS must not use @import");
    assert(!/:root\b/.test(clean), "CSS must not declare :root rules");
    const selectors = scopedSelectors(css);
    assert(
      selectors.length > 80,
      `expected operations template rules, found ${selectors.length}`,
    );
    const leaks = selectors.filter(
      (selector) => !/^\.tpl-(?:ops|int|mon)-/.test(selector.trim()),
    );
    assert.deepEqual(
      leaks,
      [],
      "every selector must start with .tpl-ops-, .tpl-int- or .tpl-mon-",
    );
    assert(
      !selectors.some((selector) => selector.includes(".kt-")),
      "must not target library .kt-* internals",
    );
    assert(
      !/--kt-[a-z0-9-]+\s*:/i.test(clean),
      "must not redefine --kt-* tokens",
    );
    assert(
      !/#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|hwb|lab|lch|color)\s*\(/i.test(
        clean,
      ),
      "must not contain raw colour literals",
    );
    assert(/@container\s+tplvp/.test(css), "container queries should exist");
    for (const token of [
      ".tpl-ops-head",
      ".tpl-ops-metric-grid",
      ".tpl-int-layout",
      ".tpl-int-tile",
      ".tpl-mon-logs",
      ".tpl-mon-trace-layout",
      ".tpl-mon-span",
      ".tpl-mon-failure",
    ]) {
      assert(
        selectors.some((selector) => selector.includes(token)),
        `missing rule for ${token}`,
      );
    }

    const tsx = readFileSync(
      resolve(root, "apps/site/src/pages/OperationsTemplates.tsx"),
      "utf8",
    );
    assert(
      /import\s+["']\.\.\/operations-templates\.css["']/.test(tsx),
      "OperationsTemplates.tsx must import operations-templates.css",
    );
    assert(
      /export function IntegrationsTemplate\([\s\S]*?product[\s\S]*?workspaceName/.test(
        tsx,
      ),
      "IntegrationsTemplate should receive product and workspaceName",
    );
    assert(
      /export function MonitoringTemplate\([\s\S]*?product[\s\S]*?workspaceName/.test(
        tsx,
      ),
      "MonitoringTemplate should receive product and workspaceName",
    );
    assert(
      /@kasitek-labs\/design\/integrations/.test(tsx) &&
        /ProviderIcon/.test(tsx) &&
        /ToolIcon/.test(tsx),
      "must use public provider and tool icons",
    );
    assert(
      !/@kasitek-labs\/design\/(?:dist|src)|["']kasitek-design/.test(tsx),
      "must use public design package entries only",
    );
    assert(
      !/\bfetch\s*\(|XMLHttpRequest|navigator\.sendBeacon|new WebSocket|EventSource/.test(
        tsx,
      ),
      "templates must stay offline with synthetic data",
    );
  });

  await test("hub exposes Integrations and Monitoring tabs and shared preview controls update both", async () => {
    const { context, page, problems } = await openPage(browser);
    try {
      const tabLabels = (
        await page.locator(".tpl-tabs > .kt-tablist > .kt-tab").allInnerTexts()
      ).map((label) => label.trim());
      for (const template of operationTemplates) {
        assert(
          tabLabels.includes(template.name),
          `missing template tab ${template.name}`,
        );
      }

      const integrations = await openTemplate(page, "Integrations");
      assert.equal(
        await integrations.locator(".tpl-panel").getAttribute("data-template"),
        "integrations",
      );
      assert.equal(
        await integrations.locator(".tpl-ops-head h2").textContent(),
        "Integrations",
      );
      assert.match(
        await integrations.locator(".tpl-ops-product").textContent(),
        /Nexus.*Northstar Labs/,
      );
      assert.equal(await integrations.locator("[data-provider]").count(), 27);
      assert.equal(await integrations.locator("[data-tool]").count(), 24);
      const iconCount = await integrations.locator("img").count();
      assert(
        iconCount >= 51,
        `expected genuine catalogue icons, got ${iconCount}`,
      );
      for (const name of ["openai", "anthropic", "deepseek", "ollama"]) {
        const icon = integrations.locator(`[data-provider="${name}"] img`);
        assert.equal(await icon.count(), 1, `missing provider icon ${name}`);
        assert.match(
          await icon.getAttribute("src"),
          /^data:image\/(?:svg\+xml|png)/,
        );
        assert(
          await icon.evaluate((img) => img.complete && img.naturalWidth > 0),
          `provider icon ${name} did not load`,
        );
      }
      for (const name of ["slack", "linear", "github", "stripe"]) {
        const icon = integrations.locator(`[data-tool="${name}"] img`);
        assert.equal(await icon.count(), 1, `missing tool icon ${name}`);
        assert.match(
          await icon.getAttribute("src"),
          /^data:image\/(?:svg\+xml|png)/,
        );
        assert(
          await icon.evaluate((img) => img.complete && img.naturalWidth > 0),
          `tool icon ${name} did not load`,
        );
      }

      // Filter state survives preview changes.
      await integrations.getByLabel("Filter providers and tools").fill("slack");
      assert.equal(await integrations.locator("[data-tool]").count(), 1);
      await page.getByRole("button", { name: "Spectra", exact: true }).click();
      await page
        .getByRole("button", { name: "Comfortable", exact: true })
        .click();
      await page.getByRole("button", { name: "Light", exact: true }).click();
      await page.getByRole("button", { name: "Reduced", exact: true }).click();
      await page.getByRole("button", { name: "Mobile", exact: true }).click();
      const provider = integrations.locator(".tpl-provider");
      const frame = integrations.locator(".tpl-frame");
      assert.deepEqual(await provider.evaluate((el) => ({ ...el.dataset })), {
        mode: "light",
        accent: "spectra",
        density: "comfortable",
        motion: "reduce",
      });
      assert.equal(
        await provider.evaluate((el) => getComputedStyle(el).backgroundColor),
        LIGHT_CANVAS,
      );
      assert.equal(await frame.getAttribute("data-motion"), "reduced");
      assert.equal(await frame.getAttribute("data-viewport"), "mobile");
      assert.equal(
        await integrations.locator("[data-tool]").count(),
        1,
        "filter should survive preview changes",
      );
      assert.equal(
        await integrations.locator("[data-tool]").getAttribute("data-tool"),
        "slack",
      );
      await page.getByRole("button", { name: "Reset preview" }).click();
      assert.deepEqual(await provider.evaluate((el) => ({ ...el.dataset })), {
        mode: "dark",
        accent: "nexus",
        density: "compact",
      });
      assert.equal(
        await provider.evaluate((el) => getComputedStyle(el).backgroundColor),
        DARK_CANVAS,
      );
      assert.equal(await frame.getAttribute("data-motion"), "full");
      assert.equal(await frame.getAttribute("data-viewport"), "desktop");

      const monitoring = await openTemplate(page, "Monitoring");
      assert.equal(
        await monitoring.locator(".tpl-panel").getAttribute("data-template"),
        "monitoring",
      );
      assert.equal(
        await monitoring.locator(".tpl-ops-head h2").textContent(),
        "Monitoring",
      );
      assert.match(
        await monitoring.locator(".tpl-ops-product").textContent(),
        /Nexus.*Northstar Labs/,
      );
      assert.equal(await monitoring.locator(".kt-metric").count(), 4);
      assert.equal(await monitoring.locator(".kt-chart").count(), 2);
      assert.equal(
        await monitoring
          .locator('.kt-chart[data-kt-chart="line"]')
          .getAttribute("data-points"),
        "24",
      );
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("integrations filters the catalogue and connects multiple accounts per provider with confirmed disconnect", async () => {
    const { context, page, problems } = await openPage(browser);
    try {
      const view = await openTemplate(page, "Integrations");
      assert.equal(
        await view.locator(".tpl-int-account").count(),
        4,
        "initial synthetic accounts",
      );
      assert.equal(
        await view
          .locator("[data-provider='openai'] .tpl-int-meta")
          .textContent(),
        "2 accounts",
      );
      assert.equal(
        await view
          .locator("[data-provider='anthropic'] .tpl-int-meta")
          .textContent(),
        "1 account",
      );

      // Search and category filters.
      const search = view.getByLabel("Filter providers and tools");
      await search.fill("slack");
      assert.equal(await view.locator("[data-provider]").count(), 0);
      assert.equal(await view.locator("[data-tool]").count(), 1);
      assert.equal(
        await view.locator("[data-tool]").getAttribute("data-tool"),
        "slack",
      );
      assert.match(
        (await view.locator(".tpl-int-shown").textContent()).trim(),
        /^1 shown$/,
      );
      await search.fill("openai");
      assert.equal(await view.locator("[data-provider]").count(), 2);
      assert.equal(await view.locator("[data-tool]").count(), 0);
      await search.fill("zzzz");
      await view.getByText("No matches").waitFor();
      await view.getByRole("button", { name: "Clear filters" }).click();
      assert.equal(await view.locator("[data-provider]").count(), 27);
      assert.equal(await view.locator("[data-tool]").count(), 24);

      const catalogueFilter = view.getByRole("radiogroup", {
        name: "Catalogue filter",
      });
      await catalogueFilter
        .getByRole("radio", { name: "Tools", exact: true })
        .click();
      assert.equal(await view.locator("[data-provider]").count(), 0);
      assert.equal(await view.locator("[data-tool]").count(), 24);
      await catalogueFilter
        .getByRole("radio", { name: "Connected", exact: true })
        .click();
      assert.equal(await view.locator("[data-provider]").count(), 3);
      assert.equal(await view.locator("[data-tool]").count(), 0);
      assert.deepEqual(
        (
          await view
            .locator("[data-provider]")
            .evaluateAll((els) =>
              els.map((el) => el.getAttribute("data-provider")),
            )
        ).sort(),
        ["anthropic", "ollama", "openai"],
      );
      await catalogueFilter
        .getByRole("radio", { name: "Providers", exact: true })
        .click();
      assert.equal(await view.locator("[data-provider]").count(), 27);
      assert.equal(await view.locator("[data-tool]").count(), 0);
      await catalogueFilter
        .getByRole("radio", { name: "All", exact: true })
        .click();
      assert.equal(await view.locator("[data-provider]").count(), 27);
      assert.equal(await view.locator("[data-tool]").count(), 24);

      // Connect another OpenAI account: validation then success.
      await view
        .getByRole("button", { name: "Add another OpenAI account" })
        .click();
      const dialog = page.getByRole("dialog");
      await dialog.waitFor();
      assert.equal(await dialog.locator("h2").textContent(), "Connect OpenAI");
      const labelInput = dialog.getByLabel("Account label", { exact: true });
      assert.equal(
        await labelInput.evaluate((el) => document.activeElement === el),
        true,
        "account label should receive initial focus",
      );
      await labelInput.fill("");
      await dialog.getByLabel("API key", { exact: true }).fill("");
      await dialog
        .getByRole("button", { name: "Connect", exact: true })
        .click();
      assert.deepEqual(
        (await dialog.locator(".kt-error").allInnerTexts()).sort(),
        ["Enter a preview key.", "Enter an account label."],
      );
      await labelInput.fill("Preview EU");
      await dialog
        .getByLabel("API key", { exact: true })
        .fill("sk-preview-eu-0042");
      await dialog
        .getByRole("button", { name: "Connect", exact: true })
        .click();
      await waitForDialogClosed(page);
      await view
        .getByRole("status")
        .filter({ hasText: "Connected Preview EU to OpenAI." })
        .waitFor();
      assert.equal(await view.locator(".tpl-int-account").count(), 5);
      assert.equal(
        await view
          .locator("[data-provider='openai'] .tpl-int-meta")
          .textContent(),
        "3 accounts",
      );
      const previewAccount = view
        .locator(".tpl-int-account")
        .filter({ hasText: "Preview EU" });
      assert.equal(await previewAccount.count(), 1);
      assert.match(
        await previewAccount.textContent(),
        /OpenAI.*••••0042.*Just now/,
      );
      assert.match(
        (await view.locator(".tpl-ops-tags").textContent()).replace(
          /\s+/g,
          " ",
        ),
        /3 connected.*5 accounts/,
      );

      // Connect a new provider and check the card updates.
      await view.getByRole("button", { name: "Connect DeepSeek" }).click();
      await dialog.waitFor();
      assert.equal(
        await dialog.locator("h2").textContent(),
        "Connect DeepSeek",
      );
      await dialog
        .getByLabel("Account label", { exact: true })
        .fill("DeepSeek staging");
      await dialog
        .getByRole("button", { name: "Connect", exact: true })
        .click();
      await waitForDialogClosed(page);
      await view
        .getByRole("status")
        .filter({ hasText: "Connected DeepSeek staging to DeepSeek." })
        .waitFor();
      assert.equal(await view.locator(".tpl-int-account").count(), 6);
      assert.equal(
        await view
          .locator("[data-provider='deepseek'] .tpl-int-meta")
          .textContent(),
        "1 account",
      );
      await view
        .getByRole("button", { name: "Add another DeepSeek account" })
        .waitFor();

      // Escape closes the connect dialog without adding an account.
      await view
        .getByRole("button", { name: "Add another Ollama account" })
        .click();
      await dialog.waitFor();
      await page.keyboard.press("Escape");
      await waitForDialogClosed(page);
      assert.equal(await view.locator(".tpl-int-account").count(), 6);

      // Disconnect uses a danger confirmation, initially focused on cancel.
      await view
        .getByRole("button", {
          name: "Disconnect Preview EU from OpenAI",
        })
        .click();
      const confirm = page.getByRole("alertdialog");
      await confirm.waitFor();
      assert.equal(
        await confirm.locator("h2").textContent(),
        "Disconnect Preview EU?",
      );
      assert.match(
        await confirm.locator(".kt-confirm-desc").textContent(),
        /OpenAI.*Runs in Northstar Labs will stop using this account/,
      );
      const keep = confirm.getByRole("button", { name: "Keep connected" });
      assert.equal(
        await keep.evaluate((el) => document.activeElement === el),
        true,
        "destructive confirmation should focus cancel first",
      );
      await keep.click();
      await waitForDialogClosed(page);
      assert.equal(await view.locator(".tpl-int-account").count(), 6);

      await view
        .getByRole("button", {
          name: "Disconnect Preview EU from OpenAI",
        })
        .click();
      await confirm.waitFor();
      await confirm.getByRole("button", { name: "Disconnect account" }).click();
      await waitForDialogClosed(page);
      await view
        .getByRole("status")
        .filter({ hasText: "Disconnected Preview EU from OpenAI." })
        .waitFor();
      assert.equal(await view.locator(".tpl-int-account").count(), 5);
      assert.equal(
        await view
          .locator(".tpl-int-account")
          .filter({ hasText: "Preview EU" })
          .count(),
        0,
      );
      assert.equal(
        await view
          .locator("[data-provider='openai'] .tpl-int-meta")
          .textContent(),
        "2 accounts",
      );
      assert.match(
        (await view.locator(".tpl-ops-tags").textContent()).replace(
          /\s+/g,
          " ",
        ),
        /4 connected.*5 accounts/,
      );
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("monitoring changes range, filters and expands logs, and inspects trace spans with cross-links", async () => {
    const { context, page, problems } = await openPage(browser);
    try {
      const view = await openTemplate(page, "Monitoring");
      const line = view.locator('.kt-chart[data-kt-chart="line"]');
      const runsValue = view.locator('[data-metric="runs"] .kt-metric-value');
      assert.equal(
        (await runsValue.textContent()).replace(/\s+/g, " ").trim(),
        "2,480",
      );
      assert.equal(await line.getAttribute("data-points"), "24");
      await pickOption(
        page,
        view.getByRole("combobox", { name: "Time range" }),
        "Last 7 days",
      );
      assert.equal(await line.getAttribute("data-points"), "7");
      assert.match(
        await line.locator(".kt-panel-desc").textContent(),
        /Last 7 days · Northstar Labs/,
      );
      assert.equal(
        (await runsValue.textContent()).replace(/\s+/g, " ").trim(),
        "17,940",
      );
      await pickOption(
        page,
        view.getByRole("combobox", { name: "Time range" }),
        "Last hour",
      );
      assert.equal(await line.getAttribute("data-points"), "12");
      assert.equal(
        (await runsValue.textContent()).replace(/\s+/g, " ").trim(),
        "102",
      );
      await pickOption(
        page,
        view.getByRole("combobox", { name: "Time range" }),
        "Last 24 hours",
      );
      assert.equal(await line.getAttribute("data-points"), "24");

      const mon = view.locator(".tpl-mon-views .tpl-mon-view:visible");
      assert.equal(await mon.locator(".tpl-mon-log").count(), 15);

      // Log level filter, search, empty state and expansion.
      const levelGroup = mon.getByRole("radiogroup", {
        name: "Filter by level",
      });
      await levelGroup
        .getByRole("radio", { name: "Error", exact: true })
        .click();
      assert.equal(await mon.locator(".tpl-mon-log").count(), 3);
      await levelGroup.getByRole("radio", { name: "All", exact: true }).click();
      const logSearch = mon.getByLabel("Search logs");
      await logSearch.fill("fetch_invoices");
      assert.equal(await mon.locator(".tpl-mon-log").count(), 2);
      await logSearch.fill("zzzz");
      await mon.getByText("No log entries").waitFor();
      await mon.getByRole("button", { name: "Clear filters" }).click();
      assert.equal(await mon.locator(".tpl-mon-log").count(), 15);

      const timeoutLog = mon
        .locator(".tpl-mon-log")
        .filter({ hasText: "fetch_invoices timed out after 1200 ms" });
      const timeoutButton = timeoutLog.locator(".tpl-mon-log-row");
      await timeoutButton.click();
      assert.equal(await timeoutButton.getAttribute("aria-expanded"), "true");
      assert.match(
        (await timeoutLog.locator(".tpl-mon-attrs").textContent()).replace(
          /\s+/g,
          " ",
        ),
        /Run\s*#?4812\s*Trace\s*tr-8f2a91\s*tool\s*billing\.fetch_invoices\s*timeout_ms\s*1200/,
      );
      await timeoutLog.getByRole("button", { name: "View trace" }).click();
      await view
        .locator(".tpl-mon-views .kt-tab")
        .filter({ hasText: "Traces" })
        .waitFor();
      assert.equal(
        await view
          .locator(".tpl-mon-views .kt-tab")
          .filter({ hasText: "Traces" })
          .getAttribute("aria-selected"),
        "true",
      );
      assert.equal(
        await mon.locator(".tpl-mon-trace-detail h3").textContent(),
        "nightly-report",
      );
      assert.equal(await mon.locator(".tpl-mon-span").count(), 5);
      const invoiceSpan = mon
        .locator(".tpl-mon-span")
        .filter({ hasText: "fetch_invoices" });
      assert.equal(await invoiceSpan.getAttribute("aria-pressed"), "true");
      const spanDetail = mon.getByRole("region", { name: "Span details" });
      assert.match(
        (await spanDetail.textContent()).replace(/\s+/g, " "),
        /fetch_invoices.*tools.*tool.*1200 ms.*Error.*TimeoutError.*Timeout budget 1200 ms exceeded/,
      );

      // Trace filters and selecting other traces and spans.
      const traceFilter = mon.getByRole("radiogroup", {
        name: "Filter traces",
      });
      assert.equal(await mon.locator(".tpl-mon-trace-item").count(), 6);
      await traceFilter
        .getByRole("radio", { name: "Failed", exact: true })
        .click();
      assert.equal(await mon.locator(".tpl-mon-trace-item").count(), 2);
      await traceFilter
        .getByRole("radio", { name: "Successful", exact: true })
        .click();
      assert.equal(await mon.locator(".tpl-mon-trace-item").count(), 4);
      assert.equal(
        await mon.locator(".tpl-mon-trace-detail h3").textContent(),
        "support-triage",
      );
      assert.equal(await mon.locator(".tpl-mon-span").count(), 4);
      const classify = mon
        .locator(".tpl-mon-span")
        .filter({ hasText: "classify_ticket" });
      await classify.click();
      assert.equal(await classify.getAttribute("aria-pressed"), "true");
      assert.match(
        (await spanDetail.textContent()).replace(/\s+/g, " "),
        /classify_ticket.*gpt-5.*intent.*billing/,
      );
      await traceFilter
        .getByRole("radio", { name: "Failed", exact: true })
        .click();
      await mon
        .locator(".tpl-mon-trace-item")
        .filter({ hasText: "invoice-reconciler" })
        .click();
      assert.equal(
        await mon.locator(".tpl-mon-trace-detail h3").textContent(),
        "invoice-reconciler",
      );
      assert.match(
        (await mon.locator(".tpl-mon-span").first().textContent()).replace(
          /\s+/g,
          " ",
        ),
        /load_ledger.*900 ms/,
      );
      const exportSpan = mon
        .locator(".tpl-mon-span")
        .filter({ hasText: "export_ledger" });
      assert.equal(await exportSpan.getAttribute("aria-pressed"), "true");
      assert.match(
        (await spanDetail.textContent()).replace(/\s+/g, " "),
        /export_ledger.*Policy check failed: approved workspace scope missing/,
      );
      await traceFilter
        .getByRole("radio", { name: "All", exact: true })
        .click();
      assert.equal(await mon.locator(".tpl-mon-trace-item").count(), 6);
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("monitoring retries failures, filters and sorts execution history, and links runs to traces", async () => {
    const { context, page, problems } = await openPage(browser);
    try {
      const view = await openTemplate(page, "Monitoring");
      const openFailures = view.locator(
        '[data-metric="open-failures"] .kt-metric-value',
      );
      assert.equal((await openFailures.textContent()).trim(), "2");

      // Execution history: search, status filter, clear, sort and inspect.
      await view
        .locator(".tpl-mon-views .kt-tab")
        .filter({ hasText: "Execution history" })
        .click();
      const mon = view.locator(".tpl-mon-views .tpl-mon-view:visible");
      const table = mon.getByRole("table", { name: "Execution history" });
      const rows = table.locator("tbody tr");
      assert.equal(await rows.count(), 9);
      const runSearch = mon.getByLabel("Search execution history");
      await runSearch.fill("nightly");
      assert.equal(await rows.count(), 2);
      const statusSelect = mon.getByRole("combobox", { name: "Status" });
      await statusSelect.selectOption("Failed");
      assert.equal(await rows.count(), 1);
      assert.match(
        (await rows.first().textContent()).replace(/\s+/g, " "),
        /#4812.*nightly-report.*Failed/,
      );
      await mon.getByRole("button", { name: "Clear run search" }).click();
      assert.equal(await rows.count(), 2);
      await statusSelect.selectOption("");
      assert.equal(await rows.count(), 9);

      await table.getByRole("button", { name: "Run", exact: true }).click();
      assert.equal(await table.locator('th[aria-sort="ascending"]').count(), 1);
      assert.match(
        (await rows.first().textContent()).replace(/\s+/g, " "),
        /^#4804/,
      );
      await table.getByRole("button", { name: "Run", exact: true }).click();
      assert.equal(
        await table.locator('th[aria-sort="descending"]').count(),
        1,
      );
      assert.match(
        (await rows.first().textContent()).replace(/\s+/g, " "),
        /^#4823/,
      );

      await mon.getByRole("button", { name: "Inspect run #4812" }).click();
      assert.equal(
        await view
          .locator(".tpl-mon-views .kt-tab")
          .filter({ hasText: "Traces" })
          .getAttribute("aria-selected"),
        "true",
      );
      const traces = view.locator(".tpl-mon-views .tpl-mon-view:visible");
      assert.equal(
        await traces.locator(".tpl-mon-trace-detail h3").textContent(),
        "nightly-report",
      );

      // Failures: filter, retry and cross-link to a trace.
      await view
        .locator(".tpl-mon-views .kt-tab")
        .filter({ hasText: "Failures" })
        .click();
      const failures = view.locator(".tpl-mon-views .tpl-mon-view:visible");
      assert.equal(await failures.locator(".tpl-mon-failure").count(), 3);
      const failureFilter = failures.getByRole("radiogroup", {
        name: "Filter failures",
      });
      await failureFilter
        .getByRole("radio", { name: "Open", exact: true })
        .click();
      assert.equal(await failures.locator(".tpl-mon-failure").count(), 2);
      await failureFilter
        .getByRole("radio", { name: "Resolved", exact: true })
        .click();
      assert.equal(await failures.locator(".tpl-mon-failure").count(), 1);
      await failureFilter
        .getByRole("radio", { name: "All", exact: true })
        .click();
      assert.equal(await failures.locator(".tpl-mon-failure").count(), 3);

      const failureCard = failures.locator('[data-failure="fail-1"]');
      assert.match(
        (await failureCard.textContent()).replace(/\s+/g, " "),
        /fetch_invoices timed out.*Run #4812.*nightly-report.*TimeoutError.*Raise the step timeout to 4000 ms/,
      );
      await failureCard
        .getByRole("button", { name: "Retry run #4812" })
        .click();
      await view
        .getByRole("status")
        .filter({ hasText: "Retry queued for run #4812 (preview)." })
        .waitFor();
      assert.equal((await openFailures.textContent()).trim(), "1");
      assert.match(
        (await failureCard.textContent()).replace(/\s+/g, " "),
        /Resolved/,
      );
      assert.equal(
        await failureCard
          .getByRole("button", { name: "Retry run #4812" })
          .count(),
        0,
      );
      await failureFilter
        .getByRole("radio", { name: "Open", exact: true })
        .click();
      assert.equal(await failures.locator(".tpl-mon-failure").count(), 1);
      assert.match(
        (await failures.locator(".tpl-mon-failure").textContent()).replace(
          /\s+/g,
          " ",
        ),
        /Ledger export rejected/,
      );

      await failureFilter
        .getByRole("radio", { name: "All", exact: true })
        .click();
      await failures
        .getByRole("button", { name: "View trace for run #4804" })
        .click();
      assert.equal(
        await view
          .locator(".tpl-mon-views .kt-tab")
          .filter({ hasText: "Traces" })
          .getAttribute("aria-selected"),
        "true",
      );
      assert.equal(
        await traces.locator(".tpl-mon-trace-detail h3").textContent(),
        "invoice-reconciler",
      );

      // The retried run shows up as running from a retry trigger.
      await view
        .locator(".tpl-mon-views .kt-tab")
        .filter({ hasText: "Execution history" })
        .click();
      const historyRow = view
        .locator(".tpl-mon-views .tpl-mon-view:visible tbody tr")
        .filter({ hasText: "#4812" });
      assert.match(
        (await historyRow.textContent()).replace(/\s+/g, " "),
        /#4812.*nightly-report.*Retry.*Running/,
      );
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("all operations templates render cleanly from 1320 to 320 px in dark and light with desktop and mobile previews", async () => {
    const failures = [];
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
          for (const template of operationTemplates) {
            await openTemplate(page, template.name);
            const m = await pageMetrics(page);
            const label = `${width}/${mode}/${template.id}`;
            if (m.overflow > 0)
              failures.push(`${label}: page overflows by ${m.overflow}px`);
            if (!m.headingFits) failures.push(`${label}: heading is cut off`);
            if (m.unreachable.length)
              failures.push(
                `${label}: controls outside viewport ${m.unreachable.join(", ")}`,
              );
            if (m.unnamed.length)
              failures.push(
                `${label}: unnamed controls ${m.unnamed.join(" | ")}`,
              );
            if (m.innerOverflow.length)
              failures.push(
                `${label}: inner overflow ${m.innerOverflow.join(", ")}`,
              );
            if (m.minFont.min < 11 - TINY)
              failures.push(
                `${label}: ${m.minFont.min}px text ("${m.minFont.sample}")`,
              );
            if (!m.frame) failures.push(`${label}: missing preview frame`);
            else {
              const expectedBg = mode === "dark" ? DARK_CANVAS : LIGHT_CANVAS;
              if (m.frame.providerData?.mode !== mode)
                failures.push(
                  `${label}: wrong provider mode ${m.frame.providerData?.mode}`,
                );
              if (m.frame.providerData?.accent !== "nexus")
                failures.push(
                  `${label}: wrong provider accent ${m.frame.providerData?.accent}`,
                );
              if (m.frame.providerBg !== expectedBg)
                failures.push(
                  `${label}: provider background ${m.frame.providerBg}`,
                );
              if (m.frame.width > width)
                failures.push(
                  `${label}: frame ${m.frame.width}px exceeds viewport ${width}px`,
                );
            }
          }
          // Mobile preview width at this hub width.
          await page
            .getByRole("button", { name: "Mobile", exact: true })
            .click();
          for (const template of operationTemplates) {
            await openTemplate(page, template.name);
            const m = await pageMetrics(page);
            const label = `${width}/${mode}/mobile/${template.id}`;
            if (m.overflow > 0)
              failures.push(`${label}: page overflows by ${m.overflow}px`);
            if (m.unreachable.length)
              failures.push(
                `${label}: controls outside viewport ${m.unreachable.join(", ")}`,
              );
            if (m.innerOverflow.length)
              failures.push(
                `${label}: inner overflow ${m.innerOverflow.join(", ")}`,
              );
            if (m.minFont.min < 11 - TINY)
              failures.push(
                `${label}: ${m.minFont.min}px text ("${m.minFont.sample}")`,
              );
            if (!m.frame) failures.push(`${label}: missing preview frame`);
            else if (m.frame.width > Math.min(390, width) + 0.5)
              failures.push(
                `${label}: mobile frame ${m.frame.width}px exceeds ${Math.min(390, width)}px`,
              );
          }
          failures.push(...problems.map((item) => `${width}/${mode}: ${item}`));
        } finally {
          await context.close();
        }
      }
    }
    assert.deepEqual(failures, []);
  });

  await test("every monitoring view fits 320 px in dark and light", async () => {
    const failures = [];
    for (const mode of ["dark", "light"]) {
      const { context, page, problems } = await openPage(browser, {
        width: 320,
        height: 900,
      });
      try {
        if (mode === "light")
          await page
            .getByRole("button", { name: "Light", exact: true })
            .click();
        const view = await openTemplate(page, "Monitoring");
        for (const tab of ["Logs", "Traces", "Failures", "Execution history"]) {
          await view
            .locator(".tpl-mon-views .kt-tab")
            .filter({ hasText: tab })
            .click();
          if (tab === "Logs") {
            const logButton = view
              .locator(".tpl-mon-log-row")
              .filter({ hasText: "fetch_invoices timed out" });
            await logButton.click();
          }
          if (tab === "Failures") {
            await view
              .getByRole("button", { name: "Retry run #4812" })
              .waitFor();
          }
          const m = await pageMetrics(page);
          const label = `320/${mode}/${tab}`;
          if (m.overflow > 0)
            failures.push(`${label}: page overflows by ${m.overflow}px`);
          if (m.unreachable.length)
            failures.push(
              `${label}: controls outside viewport ${m.unreachable.join(", ")}`,
            );
          if (m.innerOverflow.length)
            failures.push(
              `${label}: inner overflow ${m.innerOverflow.join(", ")}`,
            );
          if (m.minFont.min < 11 - TINY)
            failures.push(
              `${label}: ${m.minFont.min}px text ("${m.minFont.sample}")`,
            );
        }
        failures.push(...problems.map((item) => `320/${mode}: ${item}`));
      } finally {
        await context.close();
      }
    }
    assert.deepEqual(failures, []);
  });
} finally {
  await browser.close();
}

const passed = results.filter(Boolean).length;
console.log(
  `\n[operationsTemplates] ${passed}/${results.length} checks passed`,
);
if (passed !== results.length) process.exit(1);

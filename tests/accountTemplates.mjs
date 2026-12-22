// Exercises the Billing and Developer settings account templates in the built
// design hub: shared preview controls, plans, credits, usage, invoices, masked
// synthetic keys, tokens, webhooks, create/revoke confirmations, 320px reflow
// and offline synthetic data.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// Point KT_ACCOUNT_TEMPLATES_SITE (or KT_TEMPLATES_SITE) at an isolated build
// when verifying the templates before parent wiring lands in the shared dist.
const siteFile = process.env.KT_ACCOUNT_TEMPLATES_SITE
  ? resolve(process.env.KT_ACCOUNT_TEMPLATES_SITE)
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

const accountTemplates = [
  { id: "billing", name: "Billing" },
  { id: "developer", name: "Developer settings" },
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
        if (sessionStorage.getItem("kt-account-templates-seeded")) return;
        localStorage.setItem(key, JSON.stringify(value));
        sessionStorage.setItem("kt-account-templates-seeded", "1");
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
  const entry = accountTemplates.find((item) => item.name === name);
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
  await page.waitForTimeout(120);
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
    const innerOverflow = [...document.querySelectorAll('[class*="tpl-acct"]')]
      .filter((el) => !el.closest(".kt-scroll") && !el.closest("dialog"))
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
  await test("account template CSS is scoped to .tpl-acct-* with tokens only and no overrides", async () => {
    const css = readFileSync(
      resolve(root, "apps/site/src/account-templates.css"),
      "utf8",
    );
    const clean = css.replace(/\/\*[\s\S]*?\*\//g, "");
    assert(!/@import\b/.test(clean), "CSS must not use @import");
    assert(!/:root\b/.test(clean), "CSS must not declare :root rules");
    const selectors = scopedSelectors(css);
    assert(
      selectors.length > 50,
      `expected account template rules, found ${selectors.length}`,
    );
    const leaks = selectors.filter(
      (selector) => !selector.trim().startsWith(".tpl-acct"),
    );
    assert.deepEqual(leaks, [], "every selector must start with .tpl-acct");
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
      ".tpl-acct-billing-top",
      ".tpl-acct-usage-grid",
      ".tpl-acct-resource",
      ".tpl-acct-dev-grid",
    ]) {
      assert(
        selectors.some((selector) => selector.includes(token)),
        `missing rule for ${token}`,
      );
    }

    const tsx = readFileSync(
      resolve(root, "apps/site/src/pages/AccountTemplates.tsx"),
      "utf8",
    );
    assert(
      /import\s+["']\.\.\/account-templates\.css["']/.test(tsx),
      "AccountTemplates.tsx must import account-templates.css",
    );
    assert(
      /export function BillingTemplate\([\s\S]*?product[\s\S]*?workspaceName/.test(
        tsx,
      ),
      "BillingTemplate should receive product and workspaceName",
    );
    assert(
      /export function DeveloperTemplate\([\s\S]*?product[\s\S]*?workspaceName/.test(
        tsx,
      ),
      "DeveloperTemplate should receive product and workspaceName",
    );
    assert(
      !/@kasitek-labs\/design\/(?:dist|src)|["']kasitek-design/.test(tsx),
      "must use public design package entries only",
    );
    assert(
      !/\bfetch\s*\(|XMLHttpRequest|navigator\.sendBeacon/.test(tsx),
      "templates must stay offline with synthetic data",
    );
  });

  await test("hub exposes Billing and Developer settings tabs and shared preview controls update both", async () => {
    const { context, page, problems } = await openPage(browser);
    try {
      const tabLabels = (
        await page.locator(".tpl-tabs > .kt-tablist > .kt-tab").allInnerTexts()
      ).map((label) => label.trim());
      for (const account of accountTemplates) {
        assert(
          tabLabels.includes(account.name),
          `missing template tab ${account.name}`,
        );
      }
      const view = await openTemplate(page, "Billing");
      assert.equal(
        await view.locator(".tpl-panel").getAttribute("data-template"),
        "billing",
      );
      assert.equal(await view.locator(".tpl-acct h2").textContent(), "Billing");
      assert.match(
        await view.locator(".tpl-acct-product").textContent(),
        /Nexus.*Northstar Labs/,
      );
      const provider = view.locator(".tpl-provider");
      const frame = view.locator(".tpl-frame");
      const providerData = async (locator) =>
        locator.evaluate((el) => ({ ...el.dataset }));
      assert.equal((await providerData(provider)).mode, "dark");
      assert.equal((await providerData(provider)).accent, "nexus");
      assert.equal((await providerData(provider)).density, "compact");
      assert.equal(await frame.getAttribute("data-viewport"), "desktop");
      assert.equal(await frame.getAttribute("data-motion"), "full");

      const toolbar = page.locator(".tpl-toolbar");
      await toolbar
        .getByRole("button", { name: "Spectra", exact: true })
        .click();
      await toolbar
        .getByRole("button", { name: "Comfortable", exact: true })
        .click();
      await toolbar.getByRole("button", { name: "Light", exact: true }).click();
      await toolbar
        .getByRole("button", { name: "Reduced", exact: true })
        .click();
      await toolbar
        .getByRole("button", { name: "Mobile", exact: true })
        .click();
      await page.waitForFunction(
        () =>
          document
            .querySelector(".tpl-tabs > .kt-tabpanel:not([hidden]) .tpl-frame")
            ?.getAttribute("data-viewport") === "mobile",
      );
      const changedProvider = await providerData(provider);
      assert.equal(changedProvider.mode, "light");
      assert.equal(changedProvider.accent, "spectra");
      assert.equal(changedProvider.density, "comfortable");
      assert.equal(await frame.getAttribute("data-motion"), "reduced");
      assert.equal(
        await provider.evaluate((el) => getComputedStyle(el).backgroundColor),
        LIGHT_CANVAS,
      );
      assert.match(
        await view.locator(".tpl-acct-product").textContent(),
        /Spectra.*Northstar Labs/,
      );
      assert.match(
        await view.locator(".tpl-acct-head h2").textContent(),
        /^Billing$/,
      );

      const developerView = await openTemplate(page, "Developer settings");
      assert.equal(
        await developerView.locator(".tpl-panel").getAttribute("data-template"),
        "developer",
      );
      assert.equal(
        await developerView.locator(".tpl-acct h2").textContent(),
        "Developer settings",
      );
      assert.match(
        await developerView.locator(".tpl-acct-product").textContent(),
        /Spectra.*Northstar Labs/,
      );
      assert.equal(
        await developerView.locator(".tpl-frame").getAttribute("data-viewport"),
        "mobile",
      );

      await toolbar.getByRole("button", { name: "Reset preview" }).click();
      const resetProvider = await providerData(provider);
      assert.equal(resetProvider.mode, "dark");
      assert.equal(resetProvider.accent, "nexus");
      assert.equal(resetProvider.density, "compact");
      const resetFrame = developerView.locator(".tpl-frame");
      assert.equal(await resetFrame.getAttribute("data-viewport"), "desktop");
      assert.equal(await resetFrame.getAttribute("data-motion"), "full");
      assert.match(
        await developerView.locator(".tpl-acct-product").textContent(),
        /Nexus.*Northstar Labs/,
      );
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("billing changes plans, adds credits, switches usage ranges, sorts and downloads invoices", async () => {
    const { context, page, problems } = await openPage(browser);
    try {
      const view = await openTemplate(page, "Billing");
      const rootView = view.locator(".tpl-acct-billing");
      assert.equal(
        await rootView.locator(".tpl-acct-credit-balance strong").textContent(),
        "1,240",
      );
      const creditBar = rootView.getByRole("progressbar", {
        name: "Credit balance",
      });
      assert.equal(await creditBar.getAttribute("aria-valuenow"), "1240");
      assert.equal(await creditBar.getAttribute("aria-valuemax"), "2000");

      // Credits confirmation: safe initial focus, Escape keeps the balance.
      await rootView.getByRole("button", { name: "Add 500 credits" }).click();
      let dialog = page.getByRole("alertdialog");
      await dialog.waitFor();
      assert.equal(
        (await dialog.locator("h2").textContent()).trim(),
        "Add 500 credits?",
      );
      const cancelCredits = dialog.getByRole("button", {
        name: "Cancel",
        exact: true,
      });
      await page.waitForFunction(
        () => document.activeElement?.textContent?.trim() === "Cancel",
      );
      assert.equal(
        await cancelCredits.evaluate((el) => document.activeElement === el),
        true,
      );
      await page.keyboard.press("Escape");
      await waitForDialogClosed(page);
      await page.waitForFunction(
        () => document.activeElement?.textContent?.trim() === "Add 500 credits",
      );
      assert.equal(
        await rootView.locator(".tpl-acct-credit-balance strong").textContent(),
        "1,240",
      );

      await rootView.getByRole("button", { name: "Add 500 credits" }).click();
      dialog = page.getByRole("alertdialog");
      await dialog.waitFor();
      await dialog.getByRole("button", { name: "Add credits" }).click();
      await waitForDialogClosed(page);
      await rootView
        .getByRole("status")
        .filter({ hasText: "Added 500 credits." })
        .waitFor();
      assert.equal(
        await rootView.locator(".tpl-acct-credit-balance strong").textContent(),
        "1,740",
      );
      assert.match(
        await rootView.locator(".tpl-acct-credit-balance").textContent(),
        /of 2,500 credits left/,
      );
      assert.equal(await creditBar.getAttribute("aria-valuenow"), "1740");
      assert.equal(await creditBar.getAttribute("aria-valuemax"), "2500");

      // Plan switch confirmation.
      const changePlan = rootView.getByRole("button", {
        name: "Change plan",
        exact: true,
      });
      assert.equal(await changePlan.isDisabled(), true);
      await rootView.getByRole("radio", { name: /Growth/ }).check();
      assert.equal(await changePlan.isEnabled(), true);
      await changePlan.click();
      dialog = page.getByRole("alertdialog");
      await dialog.waitFor();
      assert.equal(
        (await dialog.locator("h2").textContent()).trim(),
        "Switch to Growth?",
      );
      assert.match(
        (await dialog.textContent()).replace(/\s+/g, " "),
        /Northstar Labs moves to Growth at \$29 per month/,
      );
      await page.waitForFunction(
        () =>
          document.activeElement?.textContent?.trim() === "Keep current plan",
      );
      await page.keyboard.press("Escape");
      await waitForDialogClosed(page);
      await page.waitForFunction(
        () => document.activeElement?.textContent?.trim() === "Change plan",
      );
      assert.match(
        (
          await rootView.locator(".tpl-acct-plan-summary").textContent()
        ).replace(/\s+/g, " "),
        /Current planScale\$79\s*\/ month/,
      );

      await changePlan.click();
      dialog = page.getByRole("alertdialog");
      await dialog.waitFor();
      await dialog.getByRole("button", { name: "Switch plan" }).click();
      await waitForDialogClosed(page);
      await rootView
        .getByRole("status")
        .filter({ hasText: "Plan changed to Growth." })
        .waitFor();
      assert.match(
        (
          await rootView.locator(".tpl-acct-plan-summary").textContent()
        ).replace(/\s+/g, " "),
        /Current planGrowth\$29\s*\/ month/,
      );
      assert.equal(
        await rootView.getByRole("radio", { name: /Growth/ }).isChecked(),
        true,
      );
      assert.equal(await changePlan.isDisabled(), true);

      // Usage range updates meters; storage stays current.
      const usageCard = rootView.locator(".tpl-acct-usage-card");
      assert.match(
        (await usageCard.textContent()).replace(/\s+/g, " "),
        /14,960 \/ 50,000/,
      );
      assert.equal(
        await usageCard
          .getByRole("progressbar", { name: "Agent runs usage" })
          .getAttribute("aria-valuenow"),
        "14960",
      );
      await pickOption(
        page,
        usageCard.getByRole("combobox", { name: "Usage period" }),
        "Last 7 days",
      );
      assert.match(
        (await usageCard.textContent()).replace(/\s+/g, " "),
        /3,820 \/ 50,000/,
      );
      assert.match(
        (await usageCard.textContent()).replace(/\s+/g, " "),
        /12,400 \/ 100,000/,
      );
      assert.match(
        (await usageCard.textContent()).replace(/\s+/g, " "),
        /18\.6 of 25 GB/,
      );
      assert.equal(
        await usageCard
          .getByRole("progressbar", { name: "Agent runs usage" })
          .getAttribute("aria-valuenow"),
        "3820",
      );
      await pickOption(
        page,
        usageCard.getByRole("combobox", { name: "Usage period" }),
        "This cycle",
      );
      assert.match(
        (await usageCard.textContent()).replace(/\s+/g, " "),
        /19,840 \/ 50,000/,
      );

      // Invoices: controlled sort and simulated download feedback.
      const invoices = rootView.getByRole("table", { name: "Invoices" });
      const rows = invoices.locator("tbody tr");
      assert.equal(await rows.count(), 4);
      assert.match(
        (await rows.first().textContent()).replace(/\s+/g, " "),
        /INV-2026-014.*14 Dec 2026.*\$79\.00.*Paid/,
      );
      const invoiceHeader = invoices.getByRole("button", {
        name: "Invoice",
        exact: true,
      });
      await invoiceHeader.click();
      assert.equal(
        await invoices.locator('th[aria-sort="ascending"]').count(),
        1,
      );
      assert.equal(
        await rows.first().locator("td").first().textContent(),
        "INV-2026-011",
      );
      await invoiceHeader.click();
      assert.equal(
        await invoices.locator('th[aria-sort="descending"]').count(),
        1,
      );
      assert.equal(
        await rows.first().locator("td").first().textContent(),
        "INV-2026-014",
      );
      await rootView
        .getByRole("button", { name: "Download INV-2026-014" })
        .click();
      await rootView
        .getByRole("status")
        .filter({
          hasText: "Invoice INV-2026-014 download prepared (preview).",
        })
        .waitFor();
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("developer settings masks keys, reveals and copies secrets, creates and revokes with confirmations", async () => {
    const { context, page, problems } = await openPage(browser, {
      permissions: ["clipboard-read", "clipboard-write"],
    });
    try {
      const view = await openTemplate(page, "Developer settings");
      const rootView = view.locator(".tpl-acct-dev");
      assert.equal(
        await rootView.locator(".tpl-acct-keys .tpl-acct-resource").count(),
        2,
      );
      assert.equal(
        await rootView.locator(".tpl-acct-tokens .tpl-acct-resource").count(),
        2,
      );
      assert.equal(
        await rootView.locator(".tpl-acct-webhooks .tpl-acct-resource").count(),
        2,
      );

      const keysCard = rootView.locator(".tpl-acct-keys");
      const production = keysCard
        .locator(".tpl-acct-resource")
        .filter({ hasText: "Production API" });
      const productionInput = production.getByLabel("Secret key", {
        exact: true,
      });
      const fullSecret = await productionInput.inputValue();
      assert.match(fullSecret, /^•+6c8e$/);
      await rootView
        .getByRole("button", { name: "Reveal Production API key" })
        .click();
      assert.equal(
        await productionInput.inputValue(),
        "nx_sim_7f3a9c2e4b1d8f6a5c0e9d7b2a4f6c8e",
      );
      await rootView
        .getByRole("button", { name: "Hide Production API key" })
        .click();
      assert.match(await productionInput.inputValue(), /^•+6c8e$/);
      await rootView
        .getByRole("button", { name: "Copy Production API key" })
        .click();
      await production.getByRole("button", { name: "Copied" }).waitFor();
      assert.equal(
        await page.evaluate(() => navigator.clipboard.readText()),
        "nx_sim_7f3a9c2e4b1d8f6a5c0e9d7b2a4f6c8e",
      );

      // Create API key: inline validation, disabled duplicate, then success.
      await rootView
        .locator(".tpl-acct-head")
        .getByRole("button", { name: "Create API key" })
        .click();
      let dialog = page.getByRole("dialog");
      await dialog.waitFor();
      assert.equal(
        (await dialog.locator("h2").textContent()).trim(),
        "Create API key",
      );
      await dialog.getByRole("button", { name: "Create key" }).click();
      assert.deepEqual(await dialog.locator(".kt-error").allInnerTexts(), [
        "Enter a key name.",
      ]);
      await dialog
        .getByLabel("Key name", { exact: true })
        .fill("Local scripts");
      await pickOption(
        page,
        dialog.getByRole("combobox", { name: "Scope" }),
        "Read only",
      );
      await dialog.getByRole("button", { name: "Create key" }).click();
      await waitForDialogClosed(page);
      await rootView
        .getByRole("status")
        .filter({ hasText: "Created API key “Local scripts”." })
        .waitFor();
      assert.equal(await keysCard.locator(".tpl-acct-resource").count(), 3);
      const localKey = keysCard
        .locator(".tpl-acct-resource")
        .filter({ hasText: "Local scripts" });
      assert.match(await localKey.textContent(), /Read only/);
      await rootView
        .getByRole("button", { name: "Reveal Local scripts key" })
        .click();
      const newSecret = await localKey
        .getByLabel("Secret key", { exact: true })
        .inputValue();
      assert.match(newSecret, /^nx_sim_[a-z0-9]+$/);
      assert.notEqual(newSecret, "nx_sim_7f3a9c2e4b1d8f6a5c0e9d7b2a4f6c8e");
      await rootView
        .getByRole("button", { name: "Hide Local scripts key" })
        .click();

      // Duplicate key names are blocked without closing the dialog.
      await rootView
        .locator(".tpl-acct-head")
        .getByRole("button", { name: "Create API key" })
        .click();
      dialog = page.getByRole("dialog");
      await dialog.waitFor();
      await dialog
        .getByLabel("Key name", { exact: true })
        .fill("Local scripts");
      await dialog.getByRole("button", { name: "Create key" }).click();
      assert.deepEqual(await dialog.locator(".kt-error").allInnerTexts(), [
        "A key with this name already exists.",
      ]);
      await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
      await waitForDialogClosed(page);

      // Revoke confirmation: Escape keeps the key, confirm removes it.
      const revokeProduction = rootView.getByRole("button", {
        name: "Revoke Production API key",
      });
      await revokeProduction.click();
      dialog = page.getByRole("alertdialog");
      await dialog.waitFor();
      assert.equal(
        (await dialog.locator("h2").textContent()).trim(),
        "Revoke Production API?",
      );
      await page.waitForFunction(
        () => document.activeElement?.textContent?.trim() === "Keep key",
      );
      await page.keyboard.press("Escape");
      await waitForDialogClosed(page);
      await page.waitForFunction(
        () =>
          document.activeElement?.getAttribute("aria-label") ===
          "Revoke Production API key",
      );
      assert.equal(await keysCard.locator(".tpl-acct-resource").count(), 3);
      await revokeProduction.click();
      dialog = page.getByRole("alertdialog");
      await dialog.waitFor();
      await dialog.getByRole("button", { name: "Revoke key" }).click();
      await waitForDialogClosed(page);
      await rootView
        .getByRole("status")
        .filter({ hasText: "Revoked API key “Production API”." })
        .waitFor();
      assert.equal(await keysCard.locator(".tpl-acct-resource").count(), 2);
      assert.equal(
        await keysCard.getByText("Production API", { exact: true }).count(),
        0,
      );

      // Tokens: create with access and expiry, then revoke with confirmation.
      const tokensCard = rootView.locator(".tpl-acct-tokens");
      await tokensCard.getByRole("button", { name: "Create token" }).click();
      dialog = page.getByRole("dialog");
      await dialog.waitFor();
      assert.equal(
        (await dialog.locator("h2").textContent()).trim(),
        "Create personal token",
      );
      await dialog.getByRole("button", { name: "Create token" }).click();
      assert.deepEqual(await dialog.locator(".kt-error").allInnerTexts(), [
        "Enter a token name.",
      ]);
      await dialog
        .getByLabel("Token name", { exact: true })
        .fill("Build runner");
      await pickOption(
        page,
        dialog.getByRole("combobox", { name: "Access" }),
        "Deploy",
      );
      await pickOption(
        page,
        dialog.getByRole("combobox", { name: "Expiry" }),
        "30 days",
      );
      await dialog.getByRole("button", { name: "Create token" }).click();
      await waitForDialogClosed(page);
      await rootView
        .getByRole("status")
        .filter({ hasText: "Created token “Build runner”." })
        .waitFor();
      assert.equal(await tokensCard.locator(".tpl-acct-resource").count(), 3);
      const buildToken = tokensCard
        .locator(".tpl-acct-resource")
        .filter({ hasText: "Build runner" });
      assert.match(await buildToken.textContent(), /Deploy/);
      assert.match(await buildToken.textContent(), /Expires 21 Jan 2027/);
      await rootView
        .getByRole("button", { name: "Reveal Build runner token" })
        .click();
      const tokenSecret = await buildToken
        .getByLabel("Token value", { exact: true })
        .inputValue();
      assert.match(tokenSecret, /^nx_tok_sim_[a-z0-9]+$/);
      await rootView
        .getByRole("button", { name: "Hide Build runner token" })
        .click();
      await rootView
        .getByRole("button", { name: "Revoke Build runner token" })
        .click();
      dialog = page.getByRole("alertdialog");
      await dialog.waitFor();
      assert.equal(
        (await dialog.locator("h2").textContent()).trim(),
        "Revoke Build runner?",
      );
      await page.waitForFunction(
        () => document.activeElement?.textContent?.trim() === "Keep token",
      );
      await page.keyboard.press("Escape");
      await waitForDialogClosed(page);
      assert.equal(await tokensCard.locator(".tpl-acct-resource").count(), 3);
      await rootView
        .getByRole("button", { name: "Revoke Build runner token" })
        .click();
      dialog = page.getByRole("alertdialog");
      await dialog.waitFor();
      await dialog.getByRole("button", { name: "Revoke token" }).click();
      await waitForDialogClosed(page);
      await rootView
        .getByRole("status")
        .filter({ hasText: "Revoked token “Build runner”." })
        .waitFor();
      assert.equal(await tokensCard.locator(".tpl-acct-resource").count(), 2);
      assert.equal(
        await tokensCard.getByText("Build runner", { exact: true }).count(),
        0,
      );

      // Webhooks: validate URL, add endpoint, remove with confirmation.
      const webhooksCard = rootView.locator(".tpl-acct-webhooks");
      await webhooksCard.getByRole("button", { name: "Add endpoint" }).click();
      dialog = page.getByRole("dialog");
      await dialog.waitFor();
      assert.equal(
        (await dialog.locator("h2").textContent()).trim(),
        "Add webhook endpoint",
      );
      await dialog.getByRole("button", { name: "Add endpoint" }).click();
      assert.deepEqual(await dialog.locator(".kt-error").allInnerTexts(), [
        "Enter an endpoint URL.",
      ]);
      await dialog
        .getByLabel("Endpoint URL", { exact: true })
        .fill("hooks.northstar.example/events");
      await dialog.getByRole("button", { name: "Add endpoint" }).click();
      assert.deepEqual(await dialog.locator(".kt-error").allInnerTexts(), [
        "Enter an https:// endpoint URL.",
      ]);
      await dialog
        .getByLabel("Endpoint URL", { exact: true })
        .fill("https://events.northstar.example/hooks/nexus");
      await pickOption(
        page,
        dialog.getByRole("combobox", { name: "Event" }),
        "Run failed",
      );
      await dialog.getByRole("button", { name: "Add endpoint" }).click();
      await waitForDialogClosed(page);
      await rootView
        .getByRole("status")
        .filter({
          hasText:
            "Added endpoint https://events.northstar.example/hooks/nexus.",
        })
        .waitFor();
      assert.equal(await webhooksCard.locator(".tpl-acct-resource").count(), 3);
      assert.match(
        (await webhooksCard.textContent()).replace(/\s+/g, " "),
        /Run failed/,
      );

      const removeEndpoint = rootView.getByRole("button", {
        name: "Remove endpoint events.northstar.example",
      });
      await removeEndpoint.click();
      dialog = page.getByRole("alertdialog");
      await dialog.waitFor();
      assert.equal(
        (await dialog.locator("h2").textContent()).trim(),
        "Remove webhook?",
      );
      await page.waitForFunction(
        () => document.activeElement?.textContent?.trim() === "Keep endpoint",
      );
      await page.keyboard.press("Escape");
      await waitForDialogClosed(page);
      assert.equal(await webhooksCard.locator(".tpl-acct-resource").count(), 3);
      await removeEndpoint.click();
      dialog = page.getByRole("alertdialog");
      await dialog.waitFor();
      await dialog.getByRole("button", { name: "Remove webhook" }).click();
      await waitForDialogClosed(page);
      await rootView
        .getByRole("status")
        .filter({
          hasText:
            "Removed endpoint https://events.northstar.example/hooks/nexus.",
        })
        .waitFor();
      assert.equal(await webhooksCard.locator(".tpl-acct-resource").count(), 2);
      assert.equal(
        await webhooksCard
          .getByText("https://events.northstar.example/hooks/nexus", {
            exact: true,
          })
          .count(),
        0,
      );
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("both account templates reflow cleanly from 1320 to 320 px in dark and light with desktop and mobile previews", async () => {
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
          for (const template of accountTemplates) {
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
                `${label}: clipped template content ${m.innerOverflow.join(", ")}`,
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
              if (m.frame.providerData?.density !== "compact")
                failures.push(
                  `${label}: wrong provider density ${m.frame.providerData?.density}`,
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

          await page
            .getByRole("button", { name: "Mobile", exact: true })
            .click();
          for (const template of accountTemplates) {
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
                `${label}: clipped template content ${m.innerOverflow.join(", ")}`,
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
} finally {
  await browser.close();
}

const passed = results.filter(Boolean).length;
console.log(`\n[accountTemplates] ${passed}/${results.length} checks passed`);
if (passed !== results.length) process.exit(1);

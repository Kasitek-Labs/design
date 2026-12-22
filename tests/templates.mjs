// Exercises the Page templates hub route in Chromium: preview controls,
// editable auth, dashboard, settings, chat, resource and analytics templates,
// light/dark + compact/comfortable + Nexus product + motion + viewport states,
// and clean responsive layouts down to 320 px.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// Point KT_TEMPLATES_SITE at an isolated build (e.g. a baseline copy with only
// the route added) to verify this page without touching a shared dist.
const siteFile = process.env.KT_TEMPLATES_SITE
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

const templateTabs = [
  { id: "auth", name: "Authentication" },
  { id: "dashboard", name: "Dashboard" },
  { id: "settings", name: "Settings" },
  { id: "chat", name: "Chat" },
  { id: "resources", name: "Resource management" },
  { id: "analytics", name: "Analytics" },
];
const appTemplateIds = [
  "dashboard",
  "settings",
  "chat",
  "resources",
  "analytics",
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
        if (sessionStorage.getItem("kt-templates-seeded")) return;
        localStorage.setItem(key, JSON.stringify(value));
        sessionStorage.setItem("kt-templates-seeded", "1");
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
  const entry = templateTabs.find((item) => item.name === name);
  assert(entry, `unknown template ${name}`);
  await page
    .locator(".tpl-tabs > .kt-tablist > .kt-tab")
    .filter({ hasText: new RegExp(`^${name}$`) })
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
          .slice(0, 40),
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
            el.closest(".visually-hidden, .kt-visually-hidden") ||
            !el.getClientRects().length
          )
            continue;
          const size = parseFloat(getComputedStyle(el).fontSize);
          if (size < min) {
            min = size;
            sample = text.slice(0, 40);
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
  await test("templates.css is scoped to .tpl-* and declares no imports or :root rules", async () => {
    const css = readFileSync(
      resolve(root, "apps/site/src/templates.css"),
      "utf8",
    );
    assert(!/@import\b/.test(css), "templates.css must not use @import");
    assert(!/:root\b/.test(css), "templates.css must not declare :root rules");
    const selectors = scopedSelectors(css);
    assert(
      selectors.length > 120,
      `expected template rules, found ${selectors.length}`,
    );
    const leaks = selectors.filter(
      (selector) => !selector.trim().startsWith(".tpl-"),
    );
    assert.deepEqual(
      leaks,
      [],
      "every template selector must start with .tpl-",
    );
    assert(
      selectors.some((selector) => selector.includes(".tpl-auth")) &&
        selectors.some((selector) => selector.includes(".tpl-toolbar")) &&
        selectors.some((selector) => selector.includes(".tpl-stage")) &&
        selectors.some((selector) => selector.includes(".tpl-chat")),
      "core template rules should be present",
    );
    assert(
      /data-motion="reduced"/.test(css),
      "reduced motion rules should exist",
    );
    assert(/@container\s+tplvp/.test(css), "container queries should exist");
  });

  await test("hub route shows all templates with quiet compact Nexus defaults and live preview controls", async () => {
    const { context, page, problems } = await openPage(browser);
    try {
      assert.equal(
        await page.locator("h1").first().textContent(),
        "Page templates",
      );
      const tabs = (
        await page.locator(".tpl-tabs > .kt-tablist > .kt-tab").allInnerTexts()
      ).map((label) => label.trim());
      for (const name of [
        ...templateTabs.map((item) => item.name),
        "Billing",
        "Developer settings",
        "Onboarding",
        "Team management",
        "Integrations",
        "Monitoring",
        "Full-screen chat",
        "System pages",
        "Marketing",
        "Documentation",
      ]) {
        assert(tabs.includes(name), `expected template tab "${name}"`);
      }
      assert.equal(
        new Set(tabs).size,
        tabs.length,
        "template tab names must be unique",
      );
      assert.equal(
        await panel(page).locator(".tpl-panel").getAttribute("data-template"),
        "dashboard",
      );
      const provider = panel(page).locator(".tpl-provider");
      const frame = panel(page).locator(".tpl-frame");
      assert.deepEqual(await provider.evaluate((el) => ({ ...el.dataset })), {
        mode: "dark",
        accent: "nexus",
        density: "compact",
      });
      assert.equal(await frame.getAttribute("data-motion"), "full");
      const summary = page.locator(".tpl-preview-line");
      assert.match(
        (await summary.textContent()).replace(/\s+/g, " "),
        /Previewing Nexus · Compact · Dark · Full motion · Desktop viewport/,
      );
      assert.equal(
        await provider.evaluate((el) => getComputedStyle(el).backgroundColor),
        DARK_CANVAS,
      );
      assert.equal(
        await provider.evaluate((el) =>
          getComputedStyle(el).getPropertyValue("--kt-pad").trim(),
        ),
        "12px",
      );
      assert.equal(await frame.getAttribute("data-viewport"), "desktop");
      assert.equal(await frame.getAttribute("data-motion"), "full");
      assert(
        (await frame.boundingBox()).width > 800,
        "desktop preview should be wide at 1320 px",
      );
      assert.equal(await panel(page).locator(".kt-metric").count(), 4);
      assert.equal(
        await panel(page)
          .locator('.kt-chart[data-kt-chart="line"]')
          .first()
          .getAttribute("data-points"),
        "14",
      );

      // Product + density.
      await page.getByRole("button", { name: "Spectra", exact: true }).click();
      await page
        .getByRole("button", { name: "Comfortable", exact: true })
        .click();
      assert.deepEqual(await provider.evaluate((el) => ({ ...el.dataset })), {
        mode: "dark",
        accent: "spectra",
        density: "comfortable",
      });
      assert.equal(
        await provider.evaluate((el) =>
          getComputedStyle(el).getPropertyValue("--kt-pad").trim(),
        ),
        "16px",
      );
      assert.match(
        (await summary.textContent()).replace(/\s+/g, " "),
        /Spectra · Comfortable/,
      );

      // Appearance is independent from the hub theme.
      await page.getByRole("button", { name: "Light", exact: true }).click();
      assert.equal(await provider.getAttribute("data-mode"), "light");
      assert.equal(
        await provider.evaluate((el) => getComputedStyle(el).backgroundColor),
        LIGHT_CANVAS,
      );
      assert.equal(
        await page.evaluate(() =>
          document.querySelector(".hub").getAttribute("data-mode"),
        ),
        "dark",
        "hub theme should not follow the preview control",
      );

      // Motion.
      const dot = page.locator(".tpl-preview-dot");
      const viewport = panel(page).locator(".tpl-viewport");
      assert.notEqual(
        await dot.evaluate((el) => getComputedStyle(el).animationName),
        "none",
      );
      await page.getByRole("button", { name: "Reduced", exact: true }).click();
      assert.equal(await frame.getAttribute("data-motion"), "reduced");
      assert.equal(
        await page
          .getByRole("button", { name: "Reduced", exact: true })
          .getAttribute("aria-pressed"),
        "true",
      );
      assert.equal(
        await dot.evaluate((el) => getComputedStyle(el).animationName),
        "none",
      );
      assert.equal(
        await viewport.evaluate(
          (el) => getComputedStyle(el).transitionDuration,
        ),
        "0s",
      );
      assert.equal(
        await panel(page)
          .locator(".kt-app .kt-sidebar, .tpl-frame .kt-composer")
          .first()
          .evaluate((el) => {
            const child = el.querySelector("*") ?? el;
            return getComputedStyle(child).transitionDuration;
          }),
        "0s",
      );
      await page.getByRole("button", { name: "Full", exact: true }).click();
      assert.notEqual(
        await dot.evaluate((el) => getComputedStyle(el).animationName),
        "none",
      );

      // Viewport.
      await page.getByRole("button", { name: "Mobile", exact: true }).click();
      await page.waitForFunction(
        () =>
          Math.round(
            document
              .querySelector(
                ".tpl-tabs > .kt-tabpanel:not([hidden]) .tpl-frame",
              )
              .getBoundingClientRect().width,
          ) <= 391,
      );
      const mobileBox = await panel(page).locator(".tpl-frame").boundingBox();
      assert(
        mobileBox.width >= 380 && mobileBox.width <= 391,
        `mobile frame should clamp to 390px, got ${mobileBox.width}`,
      );
      assert.equal(
        await panel(page).locator(".kt-app").getAttribute("data-kt-layout"),
        "narrow",
      );
      assert.equal(
        await panel(page)
          .locator(".kt-app-sidebar")
          .evaluate((el) => getComputedStyle(el).display),
        "none",
      );
      await page.getByRole("button", { name: "Tablet", exact: true }).click();
      await page.waitForFunction(() => {
        const width = Math.round(
          document
            .querySelector(".tpl-tabs > .kt-tabpanel:not([hidden]) .tpl-frame")
            .getBoundingClientRect().width,
        );
        return width >= 759 && width <= 761;
      });
      const tabletBox = await panel(page).locator(".tpl-frame").boundingBox();
      assert(
        tabletBox.width >= 750 && tabletBox.width <= 761,
        `tablet frame should clamp to 760px, got ${tabletBox.width}`,
      );
      assert.equal(
        await panel(page).locator(".kt-app").getAttribute("data-kt-layout"),
        "wide",
      );

      // Reset restores the quiet compact Nexus defaults.
      await page.getByRole("button", { name: "Reset preview" }).click();
      assert.deepEqual(await provider.evaluate((el) => ({ ...el.dataset })), {
        mode: "dark",
        accent: "nexus",
        density: "compact",
      });
      assert.equal(await frame.getAttribute("data-viewport"), "desktop");
      assert.equal(await frame.getAttribute("data-motion"), "full");
      assert.match(
        (await summary.textContent()).replace(/\s+/g, " "),
        /Previewing Nexus · Compact · Dark · Full motion · Desktop viewport/,
      );
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("authentication keeps all preview controls visible and preserves drafts", async () => {
    const { context, page, problems } = await openPage(browser);
    try {
      const view = await openTemplate(page, "Authentication");
      const email = view.getByLabel("Work email", { exact: true });
      await email.fill("draft@example.com");
      const toolbar = page.locator(".tpl-toolbar");
      for (const name of [
        "Spectra",
        "Comfortable",
        "Light",
        "Reduced",
        "Mobile",
      ]) {
        const control = toolbar.getByRole("button", { name, exact: true });
        assert(await control.isVisible(), name);
        await control.click();
        assert.equal(await control.getAttribute("aria-pressed"), "true");
      }
      assert.equal(
        await view.locator(".tpl-auth h2").innerText(),
        "Sign in to Spectra",
      );
      const provider = view.locator(".tpl-provider");
      assert.equal(await provider.getAttribute("data-density"), "comfortable");
      assert.equal(await provider.getAttribute("data-mode"), "light");
      assert.equal(
        await view.locator(".tpl-frame").getAttribute("data-motion"),
        "reduced",
      );
      assert.equal(
        await view.locator(".tpl-frame").getAttribute("data-viewport"),
        "mobile",
      );
      assert.equal(await email.inputValue(), "draft@example.com");
      await toolbar.getByRole("button", { name: "Reset preview" }).click();
      assert.equal(await email.inputValue(), "draft@example.com");
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("authentication template validates, reveals passwords and completes each flow", async () => {
    const { context, page, problems } = await openPage(browser);
    try {
      const view = await openTemplate(page, "Authentication");
      assert.equal(await view.locator(".tpl-auth").count(), 1);
      assert.equal(await view.locator("aside, .tpl-auth-aside").count(), 0);
      assert.equal(
        await view.locator(".tpl-auth-switch, [role='tablist']").count(),
        0,
      );
      assert.equal(await view.getByRole("tab").count(), 0);

      async function expectHeading(text, { focus = true } = {}) {
        await page.waitForFunction(
          ({ expected, requireFocus }) => {
            const auth = document.querySelector(
              ".tpl-tabs > .kt-tabpanel:not([hidden]) .tpl-auth",
            );
            if (!auth) return false;
            const headings = auth.querySelectorAll("h1, h2, h3, h4, h5, h6");
            const h2 = auth.querySelector("h2");
            if (headings.length !== 1 || h2?.textContent?.trim() !== expected)
              return false;
            return !requireFocus || document.activeElement === h2;
          },
          { expected: text, requireFocus: focus },
        );
        assert.equal(
          await view
            .locator(
              ".tpl-auth h1, .tpl-auth h2, .tpl-auth h3, .tpl-auth h4, .tpl-auth h5, .tpl-auth h6",
            )
            .count(),
          1,
        );
        assert.equal(
          await view.locator(".tpl-auth h2").count(),
          1,
          `expected one h2 inside .tpl-auth for "${text}"`,
        );
        assert.equal(
          (await view.locator(".tpl-auth h2").textContent()).trim(),
          text,
        );
        if (focus) {
          assert.equal(
            await view
              .locator(".tpl-auth h2")
              .evaluate((el) => document.activeElement === el),
            true,
            `focus should move to "${text}"`,
          );
        }
      }

      await expectHeading("Sign in to Nexus", { focus: false });
      assert.equal(
        await view.getByLabel("Work email", { exact: true }).inputValue(),
        "alex@northstar.example",
      );
      await view.getByRole("button", { name: "Show password" }).click();
      assert.equal(
        await view.getByLabel("Password", { exact: true }).getAttribute("type"),
        "text",
      );
      await view.getByRole("button", { name: "Hide password" }).click();
      assert.equal(
        await view.getByLabel("Password", { exact: true }).getAttribute("type"),
        "password",
      );

      await view.getByRole("button", { name: "Sign in", exact: true }).click();
      assert.equal(
        await view
          .getByRole("button", { name: "Sign in", exact: true })
          .getAttribute("aria-busy"),
        "true",
      );
      await view
        .getByRole("status")
        .filter({ hasText: "Signed in as alex@northstar.example (preview)." })
        .waitFor();

      await view
        .getByRole("button", { name: "Continue with SSO", exact: true })
        .click();
      await view
        .getByRole("status")
        .filter({ hasText: "Single sign-on is simulated in this preview." })
        .waitFor();

      // The footer Create account link stays a button and moves focus to the heading.
      await view
        .getByRole("button", { name: "Create account", exact: true })
        .click();
      await expectHeading("Create your account");
      await view.getByLabel("Full name", { exact: true }).fill("");
      await view.getByLabel("Work email", { exact: true }).fill("not-an-email");
      await view.getByLabel("Workspace name", { exact: true }).fill("");
      await view
        .getByRole("button", { name: "Create account", exact: true })
        .click();
      const authErrors = await view.locator(".kt-error").allInnerTexts();
      assert(authErrors.includes("Enter your full name."));
      assert(authErrors.includes("Enter a valid work email."));
      assert(authErrors.includes("Enter a workspace name."));
      await view
        .getByLabel("Full name", { exact: true })
        .fill("Naledi Mokoena");
      await view
        .getByLabel("Work email", { exact: true })
        .fill("naledi@northstar.example");
      await view
        .getByLabel("Workspace name", { exact: true })
        .fill("Sandbox Studio");
      await view
        .getByRole("button", { name: "Create account", exact: true })
        .click();
      await view
        .getByRole("status")
        .filter({
          hasText:
            "Workspace “Sandbox Studio” is ready for naledi@northstar.example (preview).",
        })
        .waitFor();

      // Reset starts from signup via Back to sign in, then Forgot password?.
      await view
        .getByRole("button", { name: "Back to sign in", exact: true })
        .click();
      await expectHeading("Sign in to Nexus");
      await view
        .getByRole("button", { name: "Forgot password?", exact: true })
        .click();
      await expectHeading("Reset your password");
      await view.getByLabel("Work email", { exact: true }).fill("bad");
      await view.getByRole("button", { name: "Send reset link" }).click();
      assert.deepEqual(await view.locator(".kt-error").allInnerTexts(), [
        "Enter a valid work email.",
      ]);
      await view
        .getByLabel("Work email", { exact: true })
        .fill("ops@northstar.example");
      await view.getByRole("button", { name: "Send reset link" }).click();
      await view
        .getByRole("status")
        .filter({
          hasText: "Reset link ready for ops@northstar.example (preview).",
        })
        .waitFor();
      await view
        .getByRole("button", { name: "Back to sign in", exact: true })
        .click();
      await expectHeading("Sign in to Nexus");
      assert.equal(
        await view
          .getByRole("button", { name: "Sign in", exact: true })
          .count(),
        1,
      );
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("dashboard edits tasks and notes, changes chart range and navigates through the sidebar", async () => {
    const { context, page, problems } = await openPage(browser);
    try {
      const view = await openTemplate(page, "Dashboard");
      assert.equal(await view.locator(".kt-metric").count(), 4);
      const chart = view.locator('.kt-chart[data-kt-chart="line"]');
      assert.equal(await chart.getAttribute("data-points"), "14");
      assert.match(
        await view.locator(".kt-chart .kt-panel-title").first().textContent(),
        /Runs per day/,
      );

      await pickOption(
        page,
        view.getByRole("combobox", { name: "Chart range" }),
        "Last 7 days",
      );
      assert.equal(await chart.getAttribute("data-points"), "7");
      assert.match(
        await chart.locator(".kt-panel-desc").textContent(),
        /Last 7 days/,
      );
      await pickOption(
        page,
        view.getByRole("combobox", { name: "Chart range" }),
        "Last 28 days",
      );
      assert.equal(await chart.getAttribute("data-points"), "28");
      assert.equal(await view.locator(".kt-timeline, .kt-activity").count(), 1);

      // Tasks are editable, addable and update progress.
      assert.equal(
        await view.locator(".tpl-task-list .kt-checkbox").count(),
        3,
      );
      const progress = view.locator('.kt-progress[role="progressbar"]');
      assert.equal(await progress.getAttribute("aria-valuetext"), "33%");
      await view.getByLabel("New task").fill("Check mobile preview");
      await view.getByRole("button", { name: "Add", exact: true }).click();
      assert.equal(
        await view.locator(".tpl-task-list .kt-checkbox").count(),
        4,
      );
      await view
        .getByRole("checkbox", { name: "Check mobile preview" })
        .click();
      assert.equal(await progress.getAttribute("aria-valuetext"), "50%");

      // Quick note stays editable across preview changes.
      await view.getByLabel("Quick note").fill("Keep this draft");
      await view.getByRole("button", { name: "Save note" }).click();
      await view
        .getByRole("status")
        .filter({ hasText: "Note saved in this preview." })
        .waitFor();
      await page.getByRole("button", { name: "Light", exact: true }).click();
      await page
        .getByRole("button", { name: "Comfortable", exact: true })
        .click();
      assert.equal(
        await view.getByLabel("Quick note").inputValue(),
        "Keep this draft",
      );
      assert.equal(
        await view.locator(".tpl-task-list .kt-checkbox").count(),
        4,
      );

      await view.getByRole("button", { name: "New run" }).click();
      await view
        .getByRole("status")
        .filter({ hasText: "Preview run queued for Northstar Labs." })
        .waitFor();
      await view.getByRole("button", { name: "Notifications" }).click();
      await view
        .getByRole("status")
        .filter({ hasText: "You are all caught up — no new notifications." })
        .waitFor();

      // In-template sidebar links to the matching library template.
      await view
        .getByRole("button", { name: "Analytics", exact: true })
        .click();
      await page.waitForFunction(
        () =>
          document
            .querySelector(".tpl-tabs > .kt-tabpanel:not([hidden]) .tpl-panel")
            ?.getAttribute("data-template") === "analytics",
      );
      assert.equal(
        await page
          .locator(".tpl-tabs > .kt-tablist > .kt-tab")
          .filter({ hasText: "Analytics" })
          .getAttribute("aria-selected"),
        "true",
      );
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("settings tabs validate, switch with the keyboard and save each section", async () => {
    const { context, page, problems } = await openPage(browser);
    try {
      const view = await openTemplate(page, "Settings");
      assert.equal(
        await view.locator(".kt-settings-heading h2").textContent(),
        "Workspace settings",
      );
      const tabs = view.getByRole("tablist", { name: "Settings sections" });
      await tabs.getByRole("tab", { name: "Profile" }).waitFor();
      await view.getByRole("button", { name: "Save profile" }).click();
      await view
        .getByRole("status")
        .filter({ hasText: "Profile saved for Alex Mokoena." })
        .waitFor();

      await view.getByLabel("Full name", { exact: true }).fill("");
      await view.getByLabel("Work email", { exact: true }).fill("bad");
      await view.getByRole("button", { name: "Save profile" }).click();
      const errors = await view.locator(".kt-error").allInnerTexts();
      assert(errors.includes("Enter your full name."));
      assert(errors.includes("Enter a valid work email."));
      await view
        .getByLabel("Full name", { exact: true })
        .fill("Naledi Mokoena");
      await view
        .getByLabel("Work email", { exact: true })
        .fill("naledi@northstar.example");
      await view.getByRole("button", { name: "Save profile" }).click();
      await view
        .getByRole("status")
        .filter({ hasText: "Profile saved for Naledi Mokoena." })
        .waitFor();
      assert.equal(
        await view
          .locator(".tpl-profile-row .kt-avatar")
          .getAttribute("aria-label"),
        "Naledi Mokoena",
      );

      // SettingsLayout keyboard navigation.
      await tabs.getByRole("tab", { name: "Profile" }).focus();
      await page.keyboard.press("ArrowRight");
      await page.waitForFunction(
        () =>
          document
            .querySelector(
              '.tpl-tabs > .kt-tabpanel:not([hidden]) [role="tab"][aria-selected="true"]',
            )
            ?.textContent?.includes("Notifications") === true,
      );
      await view.getByRole("switch", { name: "Weekly digest" }).click();
      await pickOption(
        page,
        view.getByRole("combobox", { name: "Digest frequency" }),
        "Weekly",
      );
      await view.getByRole("button", { name: "Save notifications" }).click();
      await view
        .getByRole("status")
        .filter({
          hasText:
            "Notification preferences saved · 3 alerts on · weekly digest.",
        })
        .waitFor();

      await view.getByRole("tab", { name: "Workspace" }).click();
      await view.getByLabel("Workspace name", { exact: true }).fill("");
      await view.getByRole("button", { name: "Save workspace" }).click();
      assert.deepEqual(await view.locator(".kt-error").allInnerTexts(), [
        "Enter a workspace name.",
      ]);
      await view
        .getByLabel("Workspace name", { exact: true })
        .fill("Northstar Studio");
      await pickOption(
        page,
        view.getByRole("combobox", { name: "Default product" }),
        "Vessel",
      );
      await view.getByRole("button", { name: "Save workspace" }).click();
      await view
        .getByRole("status")
        .filter({ hasText: "Workspace “Northstar Studio” saved." })
        .waitFor();

      await view.getByRole("tab", { name: "Security" }).click();
      await view.getByLabel("New password", { exact: true }).fill("short");
      await view
        .getByLabel("Confirm password", { exact: true })
        .fill("different");
      await view.getByRole("button", { name: "Update password" }).click();
      const securityErrors = await view.locator(".kt-error").allInnerTexts();
      assert(securityErrors.includes("Use at least 8 characters."));
      assert(securityErrors.includes("Passwords do not match."));
      await view
        .getByRole("switch", { name: "Two-factor authentication" })
        .click();
      await view
        .getByText(
          "Two-factor authentication is recommended for workspace admins.",
        )
        .waitFor();
      await view
        .getByRole("switch", { name: "Two-factor authentication" })
        .click();
      await view
        .getByLabel("New password", { exact: true })
        .fill("quiet-preview-123");
      await view
        .getByLabel("Confirm password", { exact: true })
        .fill("quiet-preview-123");
      await view.getByRole("button", { name: "Update password" }).click();
      await view
        .getByRole("status")
        .filter({ hasText: "Password updated for this preview." })
        .waitFor();
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("chat approves tools, sends and stops replies, edits, branches and switches models", async () => {
    const { context, page, problems } = await openPage(browser, {
      permissions: ["clipboard-read", "clipboard-write"],
    });
    try {
      const view = await openTemplate(page, "Chat");
      assert.equal(await view.locator(".kt-msg").count(), 2);
      assert.equal(await view.locator(".kt-tool-call").count(), 2);
      const approval = view.locator(".kt-approval");
      assert.equal(await approval.getAttribute("data-status"), "pending");
      await view.getByRole("button", { name: "Approve" }).click();
      await view
        .locator(".kt-approval-result")
        .filter({ hasText: "Fix approved · ready to deploy" })
        .waitFor();
      assert.equal(await approval.getAttribute("data-status"), "approved");
      assert.equal(await view.locator(".kt-msg").count(), 3);
      assert.match(
        (await view.locator(".kt-msg").last().textContent()).replace(
          /\s+/g,
          " ",
        ),
        /raised runner\.timeout_ms to 4000/,
      );

      // Message actions: feedback, edit and branch.
      await view.getByRole("button", { name: "Helpful reply" }).first().click();
      assert.equal(
        await view
          .getByRole("button", { name: "Helpful reply" })
          .first()
          .getAttribute("aria-pressed"),
        "true",
      );
      await view.getByRole("button", { name: "Edit message" }).first().click();
      await view
        .getByRole("textbox", { name: "Edit message" })
        .fill("Why did run #4812 fail?");
      await view.getByRole("button", { name: "Save", exact: true }).click();
      await view.getByText("Why did run #4812 fail?").waitFor();
      await view
        .getByRole("button", { name: "Branch from this reply" })
        .first()
        .click();
      await page.waitForFunction(
        () =>
          document
            .querySelector(
              ".tpl-tabs > .kt-tabpanel:not([hidden]) .kt-conv-branch-select",
            )
            ?.textContent?.includes("Branch 2") === true,
      );

      // Rich composer: send, stream, stop, model picker and attachment removal.
      const composer = view.getByLabel("Message Nexus", { exact: true });
      const send = view.getByRole("button", { name: "Send message" });
      const before = await view.locator(".kt-msg").count();
      await composer.fill("Run the preview checks");
      await send.click();
      await view.getByRole("button", { name: "Stop generating" }).waitFor();
      await view
        .getByText(/All 18 preview checks pass/)
        .waitFor({ timeout: 5000 });
      assert.equal(await view.locator(".kt-msg").count(), before + 2);
      await view.getByRole("button", { name: "Stop generating" }).waitFor({
        state: "detached",
      });

      await composer.fill("Deploy the preview");
      await send.click();
      await view.getByRole("button", { name: "Stop generating" }).click();
      await view.getByRole("button", { name: "Send message" }).waitFor();
      await page.waitForTimeout(150);
      assert.equal(
        await view.locator(".kt-msg").count(),
        before + 3,
        "stopped reply should not append an assistant message",
      );

      await view.getByRole("button", { name: /^Model: Nexus Local/ }).click();
      await page
        .getByRole("option")
        .filter({ hasText: "GPT-5" })
        .first()
        .click();
      await view.getByRole("button", { name: /^Model: GPT-5/ }).waitFor();

      await view.getByRole("button", { name: "Remove run-4812.log" }).click();
      assert.equal(
        await view.getByRole("button", { name: "Remove run-4812.log" }).count(),
        0,
      );
      await view
        .getByRole("button", { name: "Tools and integrations, 2 enabled" })
        .click();
      await page.getByRole("checkbox", { name: "Terminal" }).click();
      await view
        .getByRole("button", { name: "Tools and integrations, 3 enabled" })
        .waitFor();
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("resource management adds, edits, sorts, filters and toggles resources", async () => {
    const { context, page, problems } = await openPage(browser);
    try {
      const view = await openTemplate(page, "Resource management");
      const table = view.getByRole("table", { name: "Resources" });
      const rows = table.locator("tbody tr");
      assert.equal(await rows.count(), 6);
      assert.match(
        (await view.locator(".tpl-table-foot").textContent()).replace(
          /\s+/g,
          " ",
        ),
        /Showing 6 of 6 resources/,
      );

      // Add with validation.
      await view.getByRole("button", { name: "Add resource" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.waitFor();
      assert.equal(await dialog.locator("h2").textContent(), "Add resource");
      await dialog.getByRole("button", { name: "Create resource" }).click();
      assert.deepEqual(await dialog.locator(".kt-error").allInnerTexts(), [
        "Enter a resource name.",
      ]);
      await dialog
        .getByLabel("Resource name", { exact: true })
        .fill("Support Triage Agent");
      await dialog.getByLabel("Owner", { exact: true }).fill("Zanele Khumalo");
      await pickOption(
        page,
        dialog.getByRole("combobox", { name: "Kind" }),
        "Server",
      );
      await dialog.getByRole("button", { name: "Create resource" }).click();
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));
      await view
        .getByRole("status")
        .filter({ hasText: "Created Support Triage Agent." })
        .waitFor();
      assert.equal(await rows.count(), 7);
      assert.match(
        (await view.locator(".tpl-table-foot").textContent()).replace(
          /\s+/g,
          " ",
        ),
        /Showing 7 of 7 resources/,
      );

      // Search, status filter, clear and empty state.
      await view.getByLabel("Search resources").fill("Triage");
      assert.equal(await rows.count(), 1);
      assert.match(
        (await rows.first().textContent()).replace(/\s+/g, " "),
        /Support Triage Agent.*Server.*Zanele Khumalo.*Draft/,
      );
      await view.getByRole("button", { name: "Clear filters" }).click();
      assert.equal(await rows.count(), 7);
      await view
        .getByRole("group", { name: "Filter by status" })
        .getByRole("button", { name: "Error", exact: true })
        .click();
      assert.equal(await rows.count(), 1);
      assert.match(
        (await rows.first().textContent()).replace(/\s+/g, " "),
        /Deploy Webhook/,
      );
      await view
        .getByRole("group", { name: "Filter by status" })
        .getByRole("button", { name: "All", exact: true })
        .click();
      assert.equal(await rows.count(), 7);
      await view.getByLabel("Search resources").fill("zzz");
      assert.equal(await rows.count(), 1);
      assert.equal(
        await rows.first().textContent(),
        "No resources match these filters.",
      );
      await view.getByRole("button", { name: "Clear filters" }).click();

      // Sorting is consumer-controlled through DataTable.
      const nameHeader = table.getByRole("button", {
        name: "Name",
        exact: true,
      });
      await nameHeader.click();
      assert.equal(await table.locator('th[aria-sort="ascending"]').count(), 1);
      assert.equal(
        await rows.first().locator("td").first().textContent(),
        "Deploy Webhook",
      );
      await nameHeader.click();
      assert.equal(
        await table.locator('th[aria-sort="descending"]').count(),
        1,
      );
      assert.equal(
        await rows.first().locator("td").first().textContent(),
        "Support Triage Agent",
      );

      // Edit modal, including status toggle actions.
      await view
        .getByRole("button", { name: "Edit Support Triage Agent" })
        .click();
      await dialog.waitFor();
      assert.equal(await dialog.locator("h2").textContent(), "Edit resource");
      assert.equal(
        await dialog.getByLabel("Resource name", { exact: true }).inputValue(),
        "Support Triage Agent",
      );
      await dialog
        .getByLabel("Resource name", { exact: true })
        .fill("Support Triage Lead");
      await dialog.getByRole("button", { name: "Save changes" }).click();
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));
      await view
        .getByRole("status")
        .filter({ hasText: "Updated Support Triage Lead." })
        .waitFor();
      assert.match(
        (await table.textContent()).replace(/\s+/g, " "),
        /Support Triage Lead/,
      );

      await view
        .getByRole("button", { name: "Pause Northstar Support Agent" })
        .click();
      await view
        .getByRole("status")
        .filter({ hasText: "Northstar Support Agent is now paused." })
        .waitFor();
      await view
        .getByRole("button", { name: "Resume Northstar Support Agent" })
        .waitFor();
      await view
        .getByRole("button", { name: "Resume Northstar Support Agent" })
        .click();
      await view
        .getByRole("status")
        .filter({ hasText: "Northstar Support Agent is now active." })
        .waitFor();
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("analytics edits the report title and responds to metric, range and comparison switches", async () => {
    const { context, page, problems } = await openPage(browser);
    try {
      const view = await openTemplate(page, "Analytics");
      assert.equal(
        await view.locator(".tpl-page-head h2").textContent(),
        "Workspace analytics",
      );
      assert.equal(await view.locator(".kt-metric").count(), 4);
      assert.equal(await view.locator(".kt-chart").count(), 2);
      assert.equal(await view.locator(".kt-progress").count(), 4);
      const line = view.locator('.kt-chart[data-kt-chart="line"]');
      const bar = view.locator('.kt-chart[data-kt-chart="bar"]');
      assert.equal(await line.getAttribute("data-points"), "14");
      assert.match(
        await line.locator(".kt-panel-title").textContent(),
        /Sessions trend/,
      );
      assert.match(
        await bar.locator(".kt-panel-title").textContent(),
        /Runs by weekday/,
      );
      assert.equal(await view.locator(".kt-chart-svg").count(), 2);
      const firstFunnel = view.locator(".tpl-funnel-head strong").first();
      assert.equal(await firstFunnel.textContent(), "4,820");

      await view
        .getByLabel("Report title", { exact: true })
        .fill("Q4 Nexus review");
      assert.equal(
        await view.locator(".tpl-page-head h2").textContent(),
        "Q4 Nexus review",
      );
      await view.getByLabel("Report title", { exact: true }).fill("   ");
      assert.equal(
        await view.locator(".tpl-page-head h2").textContent(),
        "Untitled report",
      );
      await view
        .getByLabel("Report title", { exact: true })
        .fill("Q4 Nexus review");

      await pickOption(
        page,
        view.getByRole("combobox", { name: "Metric" }),
        "Agent runs",
      );
      assert.match(
        await line.locator(".kt-panel-title").textContent(),
        /Agent runs trend/,
      );
      assert.match(
        await view.locator(".kt-metric-label").first().textContent(),
        /Total runs/,
      );
      assert.equal(await line.getAttribute("data-points"), "14");

      await pickOption(
        page,
        view.getByRole("combobox", { name: "Date range" }),
        "Last 7 days",
      );
      assert.equal(await line.getAttribute("data-points"), "7");
      assert.match(
        await line.locator(".kt-panel-desc").textContent(),
        /Last 7 days · compared with previous period/,
      );
      assert.equal(await firstFunnel.textContent(), "2,410");

      await view.getByRole("switch", { name: "Compare period" }).click();
      assert.match(
        await line.locator(".kt-panel-desc").textContent(),
        /current period only/,
      );
      await view.locator(".kt-timeline").waitFor();
      assert.match(
        (await view.locator(".kt-timeline").textContent()).replace(/\s+/g, " "),
        /Deployed nexus-api v2\.4\.1/,
      );
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("mobile and tablet preview controls switch the shell and preserve navigation", async () => {
    const { context, page, problems } = await openPage(browser);
    try {
      const view = await openTemplate(page, "Dashboard");
      await page.getByRole("button", { name: "Mobile", exact: true }).click();
      await page.waitForFunction(
        () =>
          Math.round(
            document
              .querySelector(
                ".tpl-tabs > .kt-tabpanel:not([hidden]) .tpl-frame",
              )
              .getBoundingClientRect().width,
          ) <= 391,
      );
      const app = view.locator(".kt-app");
      await page.waitForFunction(
        () =>
          document
            .querySelector(".tpl-tabs > .kt-tabpanel:not([hidden]) .kt-app")
            ?.getAttribute("data-kt-layout") === "narrow",
      );
      assert.equal(await app.getAttribute("data-kt-layout"), "narrow");
      await view.getByRole("button", { name: "Open navigation" }).click();
      assert.equal(await app.getAttribute("data-kt-drawer"), "open");
      await view
        .getByRole("button", { name: "Assistant", exact: true })
        .click();
      await page.waitForFunction(
        () =>
          document
            .querySelector(".tpl-tabs > .kt-tabpanel:not([hidden]) .tpl-panel")
            ?.getAttribute("data-template") === "chat",
      );
      await page.waitForFunction(
        () =>
          document
            .querySelector(".tpl-tabs > .kt-tabpanel:not([hidden]) .kt-app")
            ?.getAttribute("data-kt-drawer") === "closed",
      );
      assert.equal(
        await page
          .locator(".tpl-tabs > .kt-tabpanel:not([hidden]) .kt-app")
          .getAttribute("data-kt-layout"),
        "narrow",
      );

      await page.getByRole("button", { name: "Tablet", exact: true }).click();
      await page.waitForFunction(() => {
        const width = Math.round(
          document
            .querySelector(".tpl-tabs > .kt-tabpanel:not([hidden]) .tpl-frame")
            .getBoundingClientRect().width,
        );
        return width >= 759 && width <= 761;
      });
      await page.waitForFunction(
        () =>
          document
            .querySelector(".tpl-tabs > .kt-tabpanel:not([hidden]) .kt-app")
            ?.getAttribute("data-kt-layout") === "wide",
      );
      assert.equal(
        await page
          .locator(".tpl-tabs > .kt-tabpanel:not([hidden]) .kt-app")
          .getAttribute("data-kt-layout"),
        "wide",
      );
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("all six templates render cleanly from 1320 to 320 px in dark and light with desktop and mobile previews", async () => {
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
          for (const template of templateTabs) {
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
          for (const template of templateTabs) {
            await openTemplate(page, template.name);
            const m = await pageMetrics(page);
            const label = `${width}/${mode}/mobile/${template.id}`;
            if (m.overflow > 0)
              failures.push(`${label}: page overflows by ${m.overflow}px`);
            if (m.unreachable.length)
              failures.push(
                `${label}: controls outside viewport ${m.unreachable.join(", ")}`,
              );
            if (m.minFont.min < 11 - TINY)
              failures.push(
                `${label}: ${m.minFont.min}px text ("${m.minFont.sample}")`,
              );
            if (!m.frame) failures.push(`${label}: missing preview frame`);
            else {
              if (m.frame.width > Math.min(390, width) + 0.5)
                failures.push(
                  `${label}: mobile frame ${m.frame.width}px exceeds ${Math.min(390, width)}px`,
                );
              if (
                appTemplateIds.includes(template.id) &&
                m.frame.width <= 390
              ) {
                const layout = await page
                  .locator(".tpl-tabs > .kt-tabpanel:not([hidden]) .kt-app")
                  .getAttribute("data-kt-layout");
                if (layout !== "narrow")
                  failures.push(
                    `${label}: app shell layout is ${layout}, expected narrow`,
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
console.log(`\n[templates] ${passed}/${results.length} checks passed`);
if (passed !== results.length) process.exit(1);

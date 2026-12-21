// Exercises the built catalogue in Chromium: layout, themes, preferences,
// accessible names, and every interactive example. Run after `npm run build`.
import assert from "node:assert/strict";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const url = pathToFileURL(resolve(root, "apps/catalogue/dist/index.html")).href;
const KEY = "kasitek-design:catalogue:v1";
const DARK = {
  mode: "dark",
  accent: "teal",
  density: "comfortable",
  uiSize: 14,
  contentSize: 15,
  codeSize: 13,
};
const LIGHT_BG = "rgb(244, 245, 246)";
const DARK_BG = "rgb(20, 20, 22)";
const TEAL_DARK = "rgb(71, 213, 178)";
const TEAL_LIGHT = "rgb(0, 111, 91)";
const NEXUS_DARK = "rgb(190, 160, 255)";
const NEXUS_LIGHT = "rgb(107, 63, 209)";
const pages = [
  { id: "appearance", title: "Appearance" },
  { id: "actions", title: "Actions & feedback" },
  { id: "forms", title: "Forms" },
  { id: "table", title: "Data table" },
  { id: "chat", title: "Chat" },
];
const widths = [1320, 768, 640, 390, 320];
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
    if (!/^(file|data|blob):/.test(request.url()))
      problems.push(`${label}: external request: ${request.url()}`);
  });
}

async function openPage(
  browser,
  {
    width = 1320,
    height = 900,
    hash = "appearance",
    prefs,
    colorScheme,
    permissions,
  } = {},
) {
  const context = await browser.newContext({
    viewport: { width, height },
    colorScheme,
    permissions,
  });
  const page = await context.newPage();
  const problems = [];
  track(page, `${width}/${hash}`, problems);
  if (prefs !== undefined) {
    // Seed once per tab so in-app preference changes and reloads stay testable.
    await page.addInitScript(
      ([key, value]) => {
        if (sessionStorage.getItem("kt-seeded")) return;
        localStorage.setItem(key, JSON.stringify(value));
        sessionStorage.setItem("kt-seeded", "1");
      },
      [KEY, prefs],
    );
  }
  await page.goto(`${url}#${hash}`);
  await page.waitForSelector(".kt-design h1");
  await page.evaluate(() => document.fonts.ready);
  return { context, page, problems };
}

function readAppearance(page) {
  return page.evaluate(() => {
    const design = document.querySelector(".kt-design");
    const cs = getComputedStyle(design);
    const size = (selector) =>
      parseFloat(getComputedStyle(document.querySelector(selector)).fontSize);
    const active = document.activeElement;
    return {
      data: { ...design.dataset },
      vars: {
        ui: cs.getPropertyValue("--kt-ui").trim(),
        content: cs.getPropertyValue("--kt-content").trim(),
        code: cs.getPropertyValue("--kt-code").trim(),
        pad: cs.getPropertyValue("--kt-pad").trim(),
      },
      sizes: {
        ui: size(".kt-table tbody td"),
        content: size(".kt-composer textarea"),
        read: size(".reply .kt-content"),
        code: size(".reply .kt-code"),
        badge: size(".kt-badge"),
      },
      accent: getComputedStyle(
        document.querySelector(".catalogue nav [aria-current]"),
      ).color,
      background: getComputedStyle(document.querySelector(".catalogue"))
        .backgroundColor,
      draft: document.querySelector(".kt-composer textarea").value,
      model: document.querySelector(".kt-tools select").value,
      focus: active?.getAttribute("aria-label") || active?.tagName,
      outputs: [...document.querySelectorAll(".kt-stepper output")].map(
        (output) => output.textContent,
      ),
      selected: [...document.querySelectorAll(".kt-preferences select")].map(
        (select) => select.value,
      ),
    };
  });
}

function minimumFontSize(page) {
  return page.evaluate(() => {
    let min = Infinity;
    let sample = "";
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    );
    while (walker.nextNode()) {
      const text = walker.currentNode.textContent.trim();
      const el = walker.currentNode.parentElement;
      if (!text || !el || el.closest("svg") || !el.getClientRects().length)
        continue;
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size < min) {
        min = size;
        sample = text.slice(0, 40);
      }
    }
    return { min, sample };
  });
}

async function pageMetrics(page) {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const unreachable = [
      ...document.querySelectorAll("button, input, select, textarea, a[href]"),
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
    const unnamed = [
      ...document.querySelectorAll("button, a[href], input, select, textarea"),
    ]
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && el.type !== "hidden";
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
      .map((el) => el.outerHTML.slice(0, 100));
    const heading = document.querySelector("h1")?.getBoundingClientRect();
    return {
      overflow: document.documentElement.scrollWidth - width,
      unreachable,
      unnamed,
      headingFits: !heading || heading.right <= width + 0.5,
    };
  });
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
  await test("all pages render cleanly at 1320, 768, 640, 390 and 320 px in both themes", async () => {
    const failures = [];
    for (const width of widths) {
      for (const mode of ["dark", "light"]) {
        const { context, page, problems } = await openPage(browser, {
          width,
          hash: "appearance",
          prefs: { ...DARK, mode },
        });
        for (const item of pages) {
          await page.goto(`${url}#${item.id}`);
          await page.waitForFunction(
            (title) => document.querySelector("h1")?.textContent === title,
            item.title,
          );
          const m = await pageMetrics(page);
          const chrome = await page.evaluate(() => ({
            aside: getComputedStyle(document.querySelector("aside")).display,
            menu: document.querySelector("header .menu").getBoundingClientRect()
              .width,
            current: document
              .querySelector('.catalogue nav [aria-current="page"]')
              ?.textContent.trim(),
            active: document.querySelector(".kt-design").dataset.mode,
          }));
          const label = `${width}/${mode}/${item.id}`;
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
          if (chrome.active !== mode)
            failures.push(`${label}: wrong mode ${chrome.active}`);
          if (chrome.current !== item.title)
            failures.push(`${label}: nav current is ${chrome.current}`);
          if (width > 800 && (chrome.aside === "none" || chrome.menu > 0))
            failures.push(`${label}: desktop layout wrong`);
          if (width <= 800 && (chrome.aside !== "none" || chrome.menu === 0))
            failures.push(`${label}: mobile layout wrong`);
        }
        await context.close();
        failures.push(...problems);
      }
    }
    assert.deepEqual(failures, []);
  });

  await test("sizes, density, accent and mode are independent and keep drafts and focus", async () => {
    const { context, page, problems } = await openPage(browser, {
      prefs: DARK,
    });
    let m = await readAppearance(page);
    assert.deepEqual(m.data, {
      mode: "dark",
      accent: "teal",
      density: "comfortable",
    });
    assert.deepEqual(m.vars, {
      ui: "0.875rem",
      content: "0.9375rem",
      code: "0.8125rem",
      pad: "16px",
    });
    assert(Math.abs(m.sizes.ui - 13) < TINY);
    assert(Math.abs(m.sizes.content - 15) < TINY);
    assert(Math.abs(m.sizes.read - 15) < TINY);
    assert(Math.abs(m.sizes.code - 13) < TINY);
    assert.equal(m.accent, TEAL_DARK);
    assert.equal(m.background, DARK_BG);
    assert.deepEqual(m.outputs, ["14 px", "15 px", "13 px"]);

    // Draft and model selection must survive every preference change below.
    await page.locator(".kt-composer textarea").fill("Keep this draft");
    await page.locator(".kt-tools select").selectOption("Spectra");

    await page.getByRole("button", { name: "Increase interface size" }).click();
    m = await readAppearance(page);
    assert.deepEqual(m.outputs, ["15 px", "15 px", "13 px"]);
    assert.equal(m.vars.ui, "0.9375rem");
    assert(
      Math.abs(m.sizes.ui - 15 * 0.92857) < TINY,
      "table text follows interface size",
    );
    assert(Math.abs(m.sizes.content - 15) < TINY, "content size stays fixed");
    assert(Math.abs(m.sizes.read - 15) < TINY);
    assert(Math.abs(m.sizes.code - 13) < TINY, "code size stays fixed");
    assert.equal(m.focus, "Increase interface size");
    assert.equal(m.draft, "Keep this draft");

    await page.getByRole("button", { name: "Increase content size" }).click();
    m = await readAppearance(page);
    assert.deepEqual(m.outputs, ["15 px", "16 px", "13 px"]);
    assert.equal(m.vars.content, "1rem");
    assert(
      Math.abs(m.sizes.content - 16) < TINY,
      "composer follows content size",
    );
    assert(
      Math.abs(m.sizes.read - 16) < TINY,
      "reading text follows content size",
    );
    assert(
      Math.abs(m.sizes.ui - 15 * 0.92857) < TINY,
      "interface size stays fixed",
    );
    assert(Math.abs(m.sizes.code - 13) < TINY);
    assert.equal(m.focus, "Increase content size");
    // Keyboard activation must keep focus and the draft as well.
    await page.keyboard.press("Enter");
    m = await readAppearance(page);
    assert.deepEqual(m.outputs, ["15 px", "17 px", "13 px"]);
    assert.equal(m.focus, "Increase content size");
    assert.equal(m.draft, "Keep this draft");
    assert.equal(m.model, "Spectra");

    await page.getByRole("button", { name: "Increase code size" }).click();
    m = await readAppearance(page);
    assert.deepEqual(m.outputs, ["15 px", "17 px", "14 px"]);
    assert.equal(m.vars.code, "0.875rem");
    assert(Math.abs(m.sizes.code - 14) < TINY, "code block follows code size");
    assert(Math.abs(m.sizes.content - 17) < TINY, "content size stays fixed");
    assert(
      Math.abs(m.sizes.ui - 15 * 0.92857) < TINY,
      "interface size stays fixed",
    );
    assert.equal(m.focus, "Increase code size");
    assert.equal(m.draft, "Keep this draft");

    await page.getByLabel("Density").selectOption("compact");
    m = await readAppearance(page);
    assert.equal(m.data.density, "compact");
    assert.equal(m.vars.pad, "12px", "compact density only changes spacing");
    assert(Math.abs(m.sizes.ui - 15 * 0.92857) < TINY);
    assert(Math.abs(m.sizes.content - 17) < TINY);
    assert(Math.abs(m.sizes.code - 14) < TINY);

    await page.getByLabel("Accent").selectOption("nexus");
    m = await readAppearance(page);
    assert.equal(m.data.accent, "nexus");
    assert.equal(m.accent, NEXUS_DARK);

    await page.getByLabel("Colour mode").selectOption("light");
    m = await readAppearance(page);
    assert.equal(m.data.mode, "light");
    assert.equal(m.background, LIGHT_BG);
    assert.equal(m.accent, NEXUS_LIGHT);
    assert.deepEqual(m.data, {
      mode: "light",
      accent: "nexus",
      density: "compact",
    });
    assert.deepEqual(m.outputs, ["15 px", "17 px", "14 px"]);
    assert.equal(m.draft, "Keep this draft");
    assert.equal(m.model, "Spectra");

    await page.getByRole("button", { name: "Switch theme" }).click();
    m = await readAppearance(page);
    assert.equal(m.data.mode, "dark");
    assert.equal(m.background, DARK_BG);
    assert.equal(m.accent, NEXUS_DARK);
    assert.equal(m.draft, "Keep this draft");
    assert.equal(m.model, "Spectra");

    // Preferences persist across reloads.
    await page.reload();
    await page.waitForSelector(".kt-design h1");
    m = await readAppearance(page);
    assert.deepEqual(m.data, {
      mode: "dark",
      accent: "nexus",
      density: "compact",
    });
    assert.deepEqual(m.outputs, ["15 px", "17 px", "14 px"]);
    assert.deepEqual(m.selected, ["dark", "nexus", "compact"]);
    assert.equal(m.vars.pad, "12px");

    // Invalid stored preferences fall back to the catalogue defaults.
    for (const bad of [
      "{broken",
      JSON.stringify({ ...DARK, mode: "neon" }),
      JSON.stringify({ ...DARK, uiSize: 99 }),
    ]) {
      await page.evaluate(
        ([key, value]) => localStorage.setItem(key, value),
        [KEY, bad],
      );
      await page.reload();
      await page.waitForSelector(".kt-design h1");
      m = await readAppearance(page);
      assert.deepEqual(m.data, {
        mode: "dark",
        accent: "teal",
        density: "comfortable",
      });
      assert.deepEqual(m.outputs, ["14 px", "15 px", "13 px"]);
    }
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("reset, size limits and the 11px legibility floor", async () => {
    const { context, page } = await openPage(browser, { prefs: DARK });
    for (let i = 0; i < 3; i++)
      await page
        .getByRole("button", { name: "Decrease interface size" })
        .click();
    let m = await readAppearance(page);
    assert.deepEqual(m.outputs, ["11 px", "15 px", "13 px"]);
    assert(
      await page
        .getByRole("button", { name: "Decrease interface size" })
        .isDisabled(),
    );
    assert(Math.abs(m.sizes.ui - 11) < TINY, "small text is clamped to 11px");
    assert(Math.abs(m.sizes.badge - 11) < TINY, "badges are clamped to 11px");
    assert(Math.abs(m.sizes.content - 15) < TINY);
    const smallest = await minimumFontSize(page);
    assert(
      smallest.min >= 11 - TINY,
      `found ${smallest.min}px text: "${smallest.sample}"`,
    );

    for (let i = 0; i < 13; i++)
      await page
        .getByRole("button", { name: "Increase interface size" })
        .click();
    m = await readAppearance(page);
    assert.deepEqual(m.outputs, ["24 px", "15 px", "13 px"]);
    assert(
      await page
        .getByRole("button", { name: "Increase interface size" })
        .isDisabled(),
    );

    await page.getByRole("button", { name: "Reset to defaults" }).click();
    m = await readAppearance(page);
    assert.deepEqual(m.outputs, ["14 px", "15 px", "13 px"]);
    assert.deepEqual(m.data, {
      mode: "dark",
      accent: "teal",
      density: "comfortable",
    });
    const floor = await minimumFontSize(page);
    assert(floor.min >= 11 - TINY);
    await context.close();
  });

  await test("system mode follows the operating system theme", async () => {
    const { context, page } = await openPage(browser, {
      prefs: { ...DARK, mode: "system" },
      colorScheme: "light",
    });
    const sample = () =>
      page.evaluate(() => ({
        background: getComputedStyle(document.querySelector(".catalogue"))
          .backgroundColor,
        accent: getComputedStyle(
          document.querySelector(".catalogue nav [aria-current]"),
        ).color,
        scheme: getComputedStyle(document.querySelector(".kt-design"))
          .colorScheme,
      }));
    let s = await sample();
    assert.equal(s.background, LIGHT_BG);
    assert.equal(s.accent, TEAL_LIGHT);
    assert.equal(s.scheme, "light dark");
    await page.emulateMedia({ colorScheme: "dark" });
    await page.waitForFunction(
      (value) =>
        getComputedStyle(document.querySelector(".catalogue"))
          .backgroundColor === value,
      DARK_BG,
    );
    s = await sample();
    assert.equal(s.accent, TEAL_DARK);
    await page.emulateMedia({ colorScheme: "light" });
    await page.waitForFunction(
      (value) =>
        getComputedStyle(document.querySelector(".catalogue"))
          .backgroundColor === value,
      LIGHT_BG,
    );
    await context.close();
  });

  await test("actions: buttons, loading, modal focus handling and snippet copy", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "actions",
      prefs: DARK,
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const deploy = page.getByRole("button", { name: "Deploy" });
    assert(await deploy.isDisabled());

    // Loading state.
    await page.getByRole("button", { name: "Save", exact: true }).click();
    const saving = page.getByRole("button", { name: "Saving…" });
    await saving.waitFor();
    assert.equal(await saving.getAttribute("aria-busy"), "true");
    assert(await saving.isDisabled());
    await page
      .getByRole("button", { name: "Saved" })
      .waitFor({ timeout: 4000 });
    assert.equal(await page.locator(".kt-btn[aria-busy]").count(), 0);

    // Modal: autofocus, validation, submit, focus return.
    const trigger = page.getByRole("button", { name: "New project" });
    const name = page.getByLabel("Project name");
    await trigger.click();
    await page.waitForSelector("dialog[open]");
    assert(
      name.evaluate((el) => el === document.activeElement),
      "project name is focused on open",
    );
    for (let i = 0; i < 7; i++) {
      await page.keyboard.press("Tab");
      // Native modal dialogs keep the page inert; Tab may hand focus to the browser chrome (body).
      const where = await page.evaluate(() => {
        const el = document.activeElement;
        if (el?.closest("dialog[open]")) return "dialog";
        if (!el || el === document.body) return "browser";
        return (
          "outside:" +
          (el.getAttribute("aria-label") || el.textContent || el.tagName)
            .trim()
            .slice(0, 30)
        );
      });
      assert(
        where === "dialog" || where === "browser",
        `Tab escaped the modal onto page content (${where})`,
      );
    }
    await page.getByRole("button", { name: "Create project" }).click();
    assert.equal(
      await page.locator("dialog[open]").count(),
      1,
      "empty required field blocks submit",
    );
    assert(name.evaluate((el) => !el.validity.valid));
    await name.fill("   ");
    await page.getByRole("button", { name: "Create project" }).click();
    assert.equal(
      await page.locator("dialog[open]").count(),
      1,
      "whitespace-only name blocks submit",
    );
    await name.fill("Atlas");
    await page.getByRole("button", { name: "Create project" }).click();
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    assert.equal(
      await page
        .getByRole("status")
        .filter({ hasText: "Project created in preview." })
        .count(),
      1,
    );
    assert(
      await trigger.evaluate((el) => el === document.activeElement),
      "focus returns to the trigger after submit",
    );

    // Escape, close button and backdrop all dismiss and restore focus.
    await trigger.click();
    await page.waitForSelector("dialog[open]");
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    assert(await trigger.evaluate((el) => el === document.activeElement));
    await trigger.click();
    await page.waitForSelector("dialog[open]");
    await page.getByRole("button", { name: "Close" }).click();
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    assert(await trigger.evaluate((el) => el === document.activeElement));
    await trigger.click();
    await page.waitForSelector("dialog[open]");
    await page.mouse.click(12, 12);
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    assert(await trigger.evaluate((el) => el === document.activeElement));
    assert.equal(await page.locator("dialog[open]").count(), 0);

    // Snippet copy.
    const code = await page.locator("pre .kt-code").first().textContent();
    await page.getByRole("button", { name: "Copy code" }).click();
    await page.getByRole("button", { name: "Copied" }).waitFor();
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    assert.equal(clip, code);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("forms: validation, error wiring, password toggle and switch", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "forms",
      prefs: DARK,
    });
    const email = page.getByLabel("Email");
    const submit = page.getByRole("button", { name: "Preview invite" });

    await submit.click();
    const error = page.locator(".kt-error");
    assert.equal(await error.textContent(), "Enter a valid email address.");
    assert.equal(await email.getAttribute("aria-invalid"), "true");
    const noteId = await email.getAttribute("aria-describedby");
    assert(noteId, "invalid field is described by its error");
    assert(
      await email.evaluate((el) => el === document.activeElement),
      "invalid field receives focus",
    );
    const note = await page.evaluate((id) => {
      const el = document.getElementById(id);
      return el
        ? { text: el.textContent, role: el.getAttribute("role") }
        : null;
    }, noteId);
    assert.deepEqual(note, {
      text: "Enter a valid email address.",
      role: "alert",
    });

    await email.fill("not-an-email");
    await submit.click();
    assert.equal(await error.textContent(), "Enter a valid email address.");

    await email.fill("ops@example.com");
    assert.equal(await page.locator(".kt-error").count(), 0);
    assert.equal(await email.getAttribute("aria-invalid"), null);
    await submit.click();
    const status = page
      .getByRole("status")
      .filter({ hasText: "Invitation ready for ops@example.com." });
    await status.waitFor();
    await email.fill("ops2@example.com");
    assert.equal(
      await status.count(),
      0,
      "editing the form clears the previous confirmation",
    );
    await submit.click();
    await page
      .getByRole("status")
      .filter({ hasText: "Invitation ready for ops2@example.com." })
      .waitFor();

    // Password reveal keeps the value and reports the state.
    const password = page.getByLabel("Demo password");
    assert.equal(await password.getAttribute("type"), "password");
    const reveal = page.getByRole("button", { name: "Show password" });
    assert.equal(
      await reveal.getAttribute("aria-controls"),
      await password.getAttribute("id"),
    );
    await reveal.click();
    assert.equal(await password.getAttribute("type"), "text");
    assert.equal(await password.inputValue(), "test-only");
    await page.getByRole("button", { name: "Hide password" }).click();
    assert.equal(await password.getAttribute("type"), "password");

    // Switch toggles with pointer and keyboard.
    const toggle = page.getByRole("switch", { name: "Send a welcome message" });
    assert(await toggle.isChecked());
    await page.getByText("Send a welcome message").click();
    assert(!(await toggle.isChecked()));
    await toggle.focus();
    await page.keyboard.press("Space");
    assert(await toggle.isChecked());
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("data table: sorting by mouse and keyboard, searching and empty state", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "table",
      prefs: DARK,
    });
    const rows = () =>
      page.locator(".kt-table tbody tr td:first-child").allInnerTexts();
    const region = page.getByRole("region", { name: "Products" });
    assert.equal(await region.count(), 1);
    assert.equal(await region.getAttribute("tabindex"), "0");
    assert.equal(
      await page.getByRole("table", { name: "Products" }).count(),
      1,
    );
    assert.deepEqual(await rows(), ["Nexus", "Spectra", "Ripple", "Vessel"]);

    const runs = page.getByRole("button", { name: "Runs" });
    const runsHeader = page.locator("th").filter({ hasText: "Runs" });
    const product = page.getByRole("button", { name: "Product" });
    const productHeader = page.locator("th").filter({ hasText: "Product" });
    await runs.click();
    assert.deepEqual(await rows(), ["Ripple", "Vessel", "Spectra", "Nexus"]);
    assert.equal(await runsHeader.getAttribute("aria-sort"), "ascending");
    assert.equal(await productHeader.getAttribute("aria-sort"), null);
    await runs.click();
    assert.deepEqual(await rows(), ["Nexus", "Spectra", "Vessel", "Ripple"]);
    assert.equal(await runsHeader.getAttribute("aria-sort"), "descending");

    await runs.focus();
    await page.keyboard.press("Enter");
    assert.deepEqual(await rows(), ["Ripple", "Vessel", "Spectra", "Nexus"]);
    assert.equal(await runsHeader.getAttribute("aria-sort"), "ascending");

    await product.focus();
    await page.keyboard.press("Enter");
    assert.deepEqual(await rows(), ["Nexus", "Ripple", "Spectra", "Vessel"]);
    assert.equal(await productHeader.getAttribute("aria-sort"), "ascending");
    assert.equal(await runsHeader.getAttribute("aria-sort"), null);
    await page.keyboard.press("Enter");
    assert.deepEqual(await rows(), ["Vessel", "Spectra", "Ripple", "Nexus"]);
    assert.equal(await productHeader.getAttribute("aria-sort"), "descending");

    const search = page.getByLabel("Search products");
    await search.fill("ri");
    assert.deepEqual(await rows(), ["Ripple"]);
    await search.fill("zzz");
    assert.equal(await page.locator(".kt-table tbody tr").count(), 1);
    assert.equal(await page.locator(".kt-empty").textContent(), "No results");
    assert.equal(await page.locator(".kt-empty").getAttribute("colspan"), "3");
    await search.fill("");
    assert.deepEqual(await rows(), ["Vessel", "Spectra", "Ripple", "Nexus"]);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("chat: send, stream, stop, model selection, multiline and auto-grow", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "chat",
      prefs: DARK,
    });
    const composer = page.locator(".kt-composer textarea");
    const log = page.getByRole("log");
    const action = page.locator(".kt-composer .kt-icon");
    const messages = () => log.locator(".kt-content").allTextContents();
    const count = () => log.locator(".kt-content").count();
    const waitForCount = (n) =>
      page.waitForFunction(
        (expected) =>
          document.querySelectorAll(".messages .kt-content").length >= expected,
        n,
        { timeout: 5000 },
      );
    const singleLine = await composer.evaluate(
      (el) => el.getBoundingClientRect().height,
    );

    assert.equal(await composer.inputValue(), "");
    assert.equal(await action.getAttribute("aria-label"), "Send");
    assert(await action.isDisabled(), "send is disabled while empty");
    assert.equal(
      await page
        .locator(".messages")
        .evaluate((el) => getComputedStyle(el).display),
      "none",
      "empty log stays hidden",
    );

    // Click send.
    await composer.fill("Check status");
    assert(!(await action.isDisabled()));
    await action.click();
    assert.equal(await composer.inputValue(), "");
    assert.equal(await action.getAttribute("aria-label"), "Stop");
    assert.deepEqual(await messages(), ["Check status"]);
    await waitForCount(2);
    assert((await messages()).includes("Nexus · Preview complete"));
    assert.equal(await action.getAttribute("aria-label"), "Send");

    // Shift+Enter adds a line without sending; height grows and shrinks back.
    const before = await count();
    await composer.pressSequentially("Line A");
    await composer.press("Shift+Enter");
    await composer.pressSequentially("Line B");
    assert.equal(await composer.inputValue(), "Line A\nLine B");
    const grown = await composer.evaluate(
      (el) => el.getBoundingClientRect().height,
    );
    assert(grown > singleLine + 10, "composer grows for multiple lines");
    assert.equal(await count(), before, "Shift+Enter does not send");
    await composer.fill(
      Array.from({ length: 30 }, (_, i) => "line " + i).join("\n"),
    );
    await page.waitForFunction(
      (max) =>
        document.querySelector(".kt-composer textarea").getBoundingClientRect()
          .height <=
        max + 1,
      singleLine * 10,
      { timeout: 2000 },
    );
    const capped = await composer.evaluate((el) => ({
      height: el.getBoundingClientRect().height,
      scroll: el.scrollHeight,
      client: el.clientHeight,
    }));
    assert(
      capped.height <= singleLine * 10 + 1,
      "composer stops growing at max-height",
    );
    assert(
      capped.scroll > capped.client,
      "overflowing lines scroll inside the textarea",
    );
    await composer.fill("");
    await page.waitForFunction(
      (line) =>
        document.querySelector(".kt-composer textarea").getBoundingClientRect()
          .height <=
        line + 1,
      singleLine,
    );

    // Model selection flows into the reply; Enter sends.
    await page.getByLabel("Assistant").selectOption("Spectra");
    await composer.fill("Second");
    await composer.press("Enter");
    assert.equal(await composer.inputValue(), "");
    const expected = before + 2;
    await waitForCount(expected);
    assert((await messages()).includes("Spectra · Preview complete"));
    await page.waitForFunction(
      () =>
        document
          .querySelector(".kt-composer .kt-icon")
          ?.getAttribute("aria-label") === "Send",
    );

    // Enter during streaming inserts a newline instead of being swallowed; the draft survives and sends afterwards.
    await composer.fill("first");
    await composer.press("Enter");
    assert.equal(await action.getAttribute("aria-label"), "Stop");
    await composer.fill("queued draft");
    await composer.press("Enter");
    assert.equal(
      await composer.inputValue(),
      "queued draft\n",
      "Enter adds a newline while a reply is streaming",
    );
    assert(!(await messages()).includes("queued draft"));
    await page.waitForFunction(
      () =>
        document
          .querySelector(".kt-composer .kt-icon")
          ?.getAttribute("aria-label") === "Send",
      null,
      { timeout: 5000 },
    );
    assert.equal(
      await composer.inputValue(),
      "queued draft\n",
      "the queued draft survives the reply",
    );
    assert.deepEqual((await messages()).slice(-1), [
      "Spectra · Preview complete",
    ]);
    await composer.press("Enter");
    assert.equal(await composer.inputValue(), "");
    assert(
      (await messages()).includes("queued draft"),
      "the queued draft sends once the reply finishes",
    );
    const afterQueue = (await count()) + 1;
    await waitForCount(afterQueue);
    await page.waitForFunction(
      () =>
        document
          .querySelector(".kt-composer .kt-icon")
          ?.getAttribute("aria-label") === "Send",
      null,
      { timeout: 5000 },
    );

    // Stop cancels the pending reply.
    const stoppedAt = await count();
    await composer.fill("cancel me");
    await action.click();
    assert.equal(await action.getAttribute("aria-label"), "Stop");
    assert((await messages()).includes("cancel me"));
    await action.click();
    assert.equal(await action.getAttribute("aria-label"), "Send");
    await page.waitForTimeout(2100);
    assert.equal(await count(), stoppedAt + 1, "no reply arrives after Stop");
    assert.equal((await messages()).at(-1), "cancel me");
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("mobile drawer opens, navigates, closes with Escape and restores focus at 390 and 320 px", async () => {
    for (const width of [390, 320]) {
      const { context, page, problems } = await openPage(browser, {
        width,
        height: 844,
        prefs: DARK,
      });
      const menu = page.getByRole("button", { name: "Menu" });
      assert(await menu.isVisible());
      await menu.click();
      await page.waitForSelector("dialog[open]");
      assert.equal(
        await page.locator("dialog[open] nav a").count(),
        pages.length,
      );
      assert(
        await page.evaluate(() =>
          Boolean(document.activeElement?.closest("dialog[open]")),
        ),
        "focus moves into the drawer",
      );
      await page.locator("dialog[open] a", { hasText: "Chat" }).click();
      await page.waitForFunction(
        () =>
          !document.querySelector("dialog[open]") &&
          document.querySelector("h1")?.textContent === "Chat",
      );
      assert.equal(await page.evaluate(() => location.hash), "#chat");
      assert(
        await menu.evaluate((el) => el === document.activeElement),
        "focus returns to the menu button",
      );
      assert.equal(
        await page.locator('a[aria-current="page"]').textContent(),
        "Chat",
      );
      await menu.click();
      await page.waitForSelector("dialog[open]");
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));
      assert(await menu.evaluate((el) => el === document.activeElement));
      assert.deepEqual(problems, []);
      await context.close();
    }
  });

  await test("enlarged text, 200% zoom and 320 px keep pages readable and controls reachable", async () => {
    const failures = [];
    const big = {
      mode: "dark",
      accent: "teal",
      density: "comfortable",
      uiSize: 20,
      contentSize: 22,
      codeSize: 18,
    };
    const scenarios = [
      ...[true, false].map((compact) => ({
        label: "320px large compact=" + compact,
        width: 320,
        prefs: { ...big, density: compact ? "compact" : "comfortable" },
      })),
      {
        label: "320px large light",
        width: 320,
        prefs: { ...big, mode: "light" },
      },
      {
        label: "640px (1280 at 200%) dark",
        width: 640,
        prefs: { ...big, mode: "dark" },
      },
      {
        label: "640px (1280 at 200%) light",
        width: 640,
        prefs: { ...big, mode: "light" },
      },
      {
        label: "640px minimum sizes",
        width: 640,
        prefs: {
          ...DARK,
          mode: "light",
          uiSize: 11,
          contentSize: 11,
          codeSize: 11,
        },
      },
    ];
    for (const scenario of scenarios) {
      const { context, page, problems } = await openPage(browser, {
        width: scenario.width,
        height: 800,
        prefs: scenario.prefs,
      });
      for (const item of pages) {
        await page.goto(`${url}#${item.id}`);
        await page.waitForFunction(
          (title) => document.querySelector("h1")?.textContent === title,
          item.title,
        );
        const m = await pageMetrics(page);
        const smallest = await minimumFontSize(page);
        const label = `${scenario.label}/${item.id}`;
        if (m.overflow > 0)
          failures.push(`${label}: page overflows by ${m.overflow}px`);
        if (!m.headingFits) failures.push(`${label}: heading is cut off`);
        if (m.unreachable.length)
          failures.push(
            `${label}: unreachable controls ${m.unreachable.join(", ")}`,
          );
        if (smallest.min < 11 - TINY)
          failures.push(
            `${label}: ${smallest.min}px text "${smallest.sample}"`,
          );
        if (item.id === "table" || item.id === "appearance") {
          const scroll = await page
            .locator(".kt-scroll")
            .first()
            .evaluate((el) => ({
              tabIndex: el.tabIndex,
              label: el.getAttribute("aria-label"),
            }));
          if (scroll.tabIndex !== 0 || !scroll.label)
            failures.push(
              `${label}: scrollable table region is not keyboard reachable`,
            );
        }
      }
      await context.close();
      failures.push(...problems);
    }
    assert.deepEqual(failures, []);
  });
} finally {
  await browser.close();
}

const failed = results.filter((ok) => !ok).length;
console.log(
  `\n[catalogue] ${results.length - failed}/${results.length} checks passed`,
);
if (failed) process.exit(1);

// Exercises the built hub's fields pages: FieldGroup, SearchField,
// ValidatedField (async + stale), MultiSelect, TagInput, NumberInput, Slider,
// ColorPicker, TimePicker, DateTimePicker, Stepper and the multi-step demo.
import assert from "node:assert/strict";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const url = pathToFileURL(resolve(root, "apps/site/dist/index.html")).href;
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

const pages = [
  { id: "field-layout", title: "FieldGroup & SearchField" },
  { id: "validated-field", title: "ValidatedField" },
  { id: "multi-select", title: "MultiSelect & TagInput" },
  { id: "numeric-fields", title: "NumberInput & Slider" },
  { id: "pickers", title: "Colour & time pickers" },
  { id: "stepper", title: "Stepper & multi-step form" },
];
const previewPages = new Map([
  ["Field group", "field-layout"],
  ["Search field", "field-layout"],
  ["Validated field", "validated-field"],
  ["Multi select", "multi-select"],
  ["Tag input", "multi-select"],
  ["Number input", "numeric-fields"],
  ["Slider", "numeric-fields"],
  ["Color picker", "pickers"],
  ["Time picker", "pickers"],
  ["Date time picker", "pickers"],
  ["Stepper", "stepper"],
]);
const exportNames = [
  "FieldGroup",
  "SearchField",
  "ValidatedField",
  "MultiSelect",
  "TagInput",
  "NumberInput",
  "Slider",
  "ColorPicker",
  "TimePicker",
  "DateTimePicker",
  "Stepper",
];
const widths = [1320, 640, 320];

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
    hash = "field-layout",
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
  await page.goto(
    hash === "components" ? `${url}#/components` : `${url}#/components/${hash}`,
  );
  await page.waitForSelector(".kt-design h1");
  await page.evaluate(() => document.fonts.ready);
  return { context, page, problems };
}

async function goto(page, id, title) {
  await page.goto(`${url}#/components/${id}`);
  await page.waitForFunction(
    (expected) => document.querySelector("h1")?.textContent === expected,
    title,
  );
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
      if (
        !text ||
        !el ||
        el.closest("svg") ||
        el.closest(".visually-hidden") ||
        el.closest(".kt-sr") ||
        el.closest(".kt-select-list") ||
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
  });
}

function pageMetrics(page) {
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

function localDate(date = new Date()) {
  return (
    date.getFullYear() +
    "-" +
    String(date.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(date.getDate()).padStart(2, "0")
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
      String(error.message ?? error)
        .split("\n")
        .map((line) => "       " + line)
        .join("\n"),
    );
  }
}

const browser = await chromium.launch();
try {
  await test("all fields pages render cleanly at 1320, 640 and 320 px in both themes", async () => {
    const failures = [];
    for (const width of widths) {
      for (const mode of ["dark", "light"]) {
        const { context, page, problems } = await openPage(browser, {
          width,
          hash: "field-layout",
          prefs: { ...DARK, mode },
        });
        for (const item of pages) {
          await goto(page, item.id, item.title);
          const m = await pageMetrics(page);
          const min = await minimumFontSize(page);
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
          if (min.min < 11 - TINY)
            failures.push(`${label}: ${min.min}px text ("${min.sample}")`);
          const modeNow = await page.evaluate(
            () => document.querySelector(".kt-design").dataset.mode,
          );
          if (modeNow !== mode)
            failures.push(`${label}: wrong mode ${modeNow}`);
        }
        await context.close();
        failures.push(...problems);
      }
    }
    assert.deepEqual(failures, []);
  });

  await test("gallery previews cover every public field component and stay searchable", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components",
      prefs: DARK,
    });
    const links = await page
      .locator(".gallery a")
      .evaluateAll((items) =>
        items.map((a) => ({ text: a.textContent.trim(), hash: a.hash })),
      );
    for (const [name, pageId] of previewPages) {
      const matches = links.filter((link) => link.text === name);
      assert.equal(matches.length, 1, `expected one gallery preview "${name}"`);
      assert.equal(matches[0].hash, `#/components/${pageId}`);
    }
    const search = page.getByLabel("Search components");
    for (const name of exportNames) {
      await search.fill(name);
      const texts = (await page.locator(".gallery a").allTextContents()).map(
        (text) => text.trim(),
      );
      assert(texts.length > 0, `no gallery preview matched "${name}"`);
    }
    await search.fill("");
    await page.getByRole("button", { name: "Forms", exact: true }).click();
    const formsNames = (await page.locator(".gallery a").allTextContents()).map(
      (text) => text.trim(),
    );
    for (const name of previewPages.keys()) {
      assert(formsNames.includes(name), `"${name}" missing from Forms filter`);
    }
    const overflow = await page.locator(".specimen").evaluateAll(
      (tiles, names) =>
        tiles
          .filter((tile) => {
            const name = tile.querySelector("a")?.textContent.trim();
            const stage = tile.querySelector(".specimen-stage");
            return (
              names.includes(name) && stage.scrollWidth > stage.clientWidth + 1
            );
          })
          .map((tile) => tile.querySelector("a").textContent.trim()),
      [...previewPages.keys()],
    );
    assert.deepEqual(overflow, []);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("FieldGroup groups fields responsively and SearchField searches, loads and clears", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "field-layout",
      prefs: DARK,
    });
    const group = page.getByRole("group", { name: "Run filters" });
    await group.waitFor();
    assert.equal(await group.evaluate((el) => el.tagName), "FIELDSET");
    assert.equal(
      await group.locator("legend.kt-fieldgroup-legend").textContent(),
      "Run filters",
    );
    const describedBy = await group.getAttribute("aria-describedby");
    assert(describedBy);
    const descriptionId = await group
      .locator(".kt-fieldgroup-desc")
      .getAttribute("id");
    assert(describedBy.split(/\s+/).includes(descriptionId));

    // Wide layout uses on the two-column field grid; 320px stacks.
    const columnsAtWide = await group
      .locator(".kt-fieldgroup-fields")
      .evaluate(
        (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
      );
    assert(columnsAtWide >= 2, `expected two columns, got ${columnsAtWide}`);

    const search = page.getByLabel("Find a run");
    assert.equal(await search.getAttribute("type"), "search");
    await search.fill("Spectra");
    await page.getByText("1 run matches “Spectra”.").waitFor();
    assert(
      (
        await page
          .locator(".kt-card")
          .filter({ hasText: "Nexus run search" })
          .innerText()
      ).includes("Spectra baseline"),
    );
    await search.press("Enter");
    const spinner = page.locator(".kt-searchfield-spinner");
    await spinner.waitFor();
    assert.equal(await search.getAttribute("aria-busy"), "true");
    await spinner.waitFor({ state: "detached", timeout: 2500 });
    assert.equal(await search.getAttribute("aria-busy"), null);
    await page
      .getByRole("status")
      .filter({ hasText: "1 run matches “Spectra”." })
      .waitFor();

    await page.getByRole("button", { name: "Clear search" }).click();
    assert.equal(await search.inputValue(), "");
    assert.equal(
      await page.getByRole("button", { name: "Clear search" }).count(),
      0,
    );
    await page
      .getByRole("status")
      .filter({ hasText: "Showing every run." })
      .waitFor();
    assert(
      await search.evaluate((el) => el === document.activeElement),
      "clear returns focus to the search input",
    );

    await search.fill("Ripple");
    await search.press("Escape");
    assert.equal(await search.inputValue(), "");
    assert(
      await search.evaluate((el) => el === document.activeElement),
      "Escape clears and keeps focus",
    );

    await page.setViewportSize({ width: 320, height: 800 });
    const columnsAtNarrow = await group
      .locator(".kt-fieldgroup-fields")
      .evaluate(
        (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
      );
    assert.equal(columnsAtNarrow, 1, "field grid collapses at 320px");
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("ValidatedField runs async checks, ignores stale results and recovers", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "validated-field",
      prefs: DARK,
    });
    const input = page.getByLabel("Nexus handle");
    const field = page.locator(".kt-validated");
    assert.equal(await input.inputValue(), "calm-nexus");
    assert.equal(await field.getAttribute("data-status"), "idle");

    await input.fill("ab");
    await page.locator(".kt-validated .kt-error").waitFor();
    assert.equal(
      await page.locator(".kt-validated .kt-error").textContent(),
      "Use at least 3 characters.",
    );
    assert.equal(await input.getAttribute("aria-invalid"), "true");
    assert.equal(await field.getAttribute("data-status"), "invalid");

    await input.fill("taken");
    await page
      .getByRole("status")
      .filter({ hasText: "Checking “taken”…" })
      .waitFor();
    assert.equal(await field.getAttribute("data-status"), "validating");
    assert.equal(await input.getAttribute("aria-busy"), "true");

    // Edit before the slow "taken" response resolves. The stale error must be
    // ignored when it eventually arrives.
    await input.fill("calm-nexus");
    await page.locator(".kt-validated .kt-field-valid").waitFor({
      timeout: 3000,
    });
    assert.equal(
      await page.locator(".kt-validated .kt-field-valid").textContent(),
      "Handle is available.",
    );
    assert.equal(await field.getAttribute("data-status"), "valid");
    assert.equal(await input.getAttribute("aria-invalid"), null);
    await page
      .getByRole("status")
      .filter({ hasText: "“calm-nexus” is available." })
      .waitFor();

    await page.waitForTimeout(1100);
    assert.equal(await field.getAttribute("data-status"), "valid");
    assert.equal(
      await page.locator(".kt-validated .kt-error").count(),
      0,
      "stale slow error must not replace the latest valid result",
    );
    assert.equal(
      await page.locator(".kt-validated .kt-field-valid").textContent(),
      "Handle is available.",
    );

    await input.fill("admin");
    await page.locator(".kt-validated .kt-error").waitFor();
    assert.equal(
      await page.locator(".kt-validated .kt-error").textContent(),
      "That handle is reserved.",
    );
    assert.equal(await field.getAttribute("data-status"), "invalid");

    await page.getByRole("button", { name: "Clear field" }).click();
    assert.equal(await input.inputValue(), "");
    await page.locator(".kt-validated .kt-error").waitFor();
    assert.equal(
      await page.locator(".kt-validated .kt-error").textContent(),
      "This field is required.",
    );
    assert.equal(await field.getAttribute("data-status"), "invalid");
    assert(
      await input.evaluate((el) => el === document.activeElement),
      "clear keeps focus in the field",
    );

    await input.fill("support");
    await page.locator(".kt-validated .kt-error").waitFor();
    assert.equal(
      await page.locator(".kt-validated .kt-error").textContent(),
      "That handle is reserved.",
    );
    await input.fill("studio-nexus");
    await page.locator(".kt-validated .kt-field-valid").waitFor({
      timeout: 2000,
    });
    assert.equal(await field.getAttribute("data-status"), "valid");
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("MultiSelect toggles chips, limits picks and supports keyboard and menu dismissal", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "multi-select",
      prefs: DARK,
    });
    const trigger = page.getByRole("combobox", {
      name: "Capabilities",
      exact: true,
    });
    assert.equal(await trigger.getAttribute("aria-expanded"), "false");
    assert.equal(await page.locator('input[name="capabilities"]').count(), 2);
    assert.equal(
      await page
        .locator(".kt-chip")
        .filter({ hasText: "Web browsing" })
        .count(),
      1,
    );
    assert.equal(
      await page.locator(".kt-chip").filter({ hasText: "Files" }).count(),
      1,
    );

    await trigger.click();
    const listbox = page.getByRole("listbox", { name: "Capabilities" });
    await listbox.waitFor();
    assert.equal(await trigger.getAttribute("aria-expanded"), "true");
    assert.equal(await listbox.getAttribute("aria-multiselectable"), "true");
    assert.equal(
      await page
        .locator(".kt-multiselect-menu")
        .evaluate((el) => el.matches(":popover-open")),
      true,
      "the multi-select menu uses the top layer",
    );
    const options = listbox.getByRole("option");
    assert.equal(await options.count(), 5);
    assert.equal(
      await listbox
        .getByRole("option", { name: /Web browsing/ })
        .getAttribute("aria-selected"),
      "true",
    );
    assert(
      (await trigger.getAttribute("aria-activedescendant")) ===
        (await listbox
          .getByRole("option", { name: /Web browsing/ })
          .getAttribute("id")),
    );

    await listbox.getByRole("option", { name: /Terminal/ }).click();
    await listbox.getByRole("option", { name: /Knowledge search/ }).click();
    await page
      .getByRole("status")
      .filter({
        hasText: "Selected Web browsing, Files, Terminal, Knowledge search.",
      })
      .waitFor();
    assert.equal(await page.locator('input[name="capabilities"]').count(), 4);
    assert.equal(
      await listbox
        .getByRole("option", { name: /Notifications/ })
        .getAttribute("aria-disabled"),
      "true",
    );
    await listbox
      .getByRole("option", { name: /Notifications/ })
      .click({ force: true });
    assert.equal(
      await page.locator('input[name="capabilities"]').count(),
      4,
      "max prevents a fifth selection",
    );
    assert.equal(
      await listbox
        .getByRole("option", { name: /Notifications/ })
        .getAttribute("aria-selected"),
      "false",
    );

    await listbox.getByRole("option", { name: /Files/ }).click();
    assert.equal(await page.locator('input[name="capabilities"]').count(), 3);
    assert.equal(
      await listbox
        .getByRole("option", { name: /Notifications/ })
        .getAttribute("aria-disabled"),
      null,
    );
    await page
      .locator(".kt-multiselect-menu")
      .getByRole("button", { name: "Clear" })
      .click();
    assert.equal(await page.locator('input[name="capabilities"]').count(), 0);
    assert.equal(
      await page.locator(".kt-multiselect-chips .kt-chip").count(),
      0,
    );
    await page
      .getByRole("status")
      .filter({ hasText: "No capabilities selected." })
      .waitFor();

    await page.keyboard.press("Escape");
    await page.waitForFunction(
      () => !document.querySelector(".kt-multiselect-menu"),
    );
    assert(
      await trigger.evaluate((el) => el === document.activeElement),
      "Escape returns focus to the trigger",
    );

    // Keyboard selection: open, move, toggle with Space, close with Escape.
    await trigger.focus();
    await page.keyboard.press("ArrowDown");
    await listbox.waitFor();
    assert.equal(
      await trigger.getAttribute("aria-activedescendant"),
      await listbox
        .getByRole("option", { name: /Web browsing/ })
        .getAttribute("id"),
    );
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowDown");
    assert.equal(
      await trigger.getAttribute("aria-activedescendant"),
      await listbox
        .getByRole("option", { name: /Terminal/ })
        .getAttribute("id"),
    );
    await page.keyboard.press("Space");
    await page.keyboard.press("Escape");
    await page.waitForFunction(
      () => !document.querySelector(".kt-multiselect-menu"),
    );
    assert.equal(await page.locator('input[name="capabilities"]').count(), 2);
    assert(
      (await trigger.innerText()).includes("Web browsing"),
      "selected summary shows chosen capabilities",
    );
    await page.getByRole("button", { name: "Remove Web browsing" }).click();
    assert.equal(await page.locator('input[name="capabilities"]').count(), 1);
    assert.equal(
      await page
        .locator(".kt-multiselect-trigger")
        .innerText()
        .then((t) => t.trim()),
      "Terminal",
    );
    assert(
      await trigger.evaluate((el) => el === document.activeElement),
      "removing a chip returns focus to the combobox trigger",
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("TagInput adds, suggests, validates, removes and clears tags", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "multi-select",
      prefs: DARK,
    });
    const input = page.getByLabel("Labels");
    const tags = () =>
      page.locator(".kt-taginput-chips .kt-chip-label").allTextContents();
    assert.deepEqual(await tags(), ["production", "eu-west"]);
    assert.equal(await page.locator('input[name="labels"]').count(), 2);

    await input.fill("canary");
    await input.press("Enter");
    assert.equal(await input.inputValue(), "");
    assert.deepEqual(await tags(), ["production", "eu-west", "canary"]);
    await page
      .getByRole("status")
      .filter({ hasText: "Tags: production, eu-west, canary." })
      .waitFor();

    await input.fill("canary");
    await input.press("Enter");
    await page.locator(".kt-taginput .kt-error").waitFor();
    assert.equal(
      await page.locator(".kt-taginput .kt-error").textContent(),
      '"canary" is already added.',
    );
    assert.equal(await input.inputValue(), "canary", "invalid tag keeps draft");
    assert.equal(await input.getAttribute("aria-invalid"), "true");
    assert.equal(await page.locator('input[name="labels"]').count(), 3);

    await input.fill("staging");
    await input.press(",");
    assert.equal(await input.inputValue(), "");
    assert.deepEqual(await tags(), [
      "production",
      "eu-west",
      "canary",
      "staging",
    ]);
    assert.equal(await page.locator(".kt-taginput .kt-error").count(), 0);

    // Custom themed suggestion menu.
    await input.fill("ni");
    const suggestions = page.getByRole("listbox", { name: "Tag suggestions" });
    await suggestions.waitFor();
    const option = suggestions.getByRole("option", { name: "nightly" });
    await option.waitFor();
    await input.press("ArrowDown");
    assert.equal(await option.getAttribute("aria-selected"), "true");
    await input.press("Enter");
    assert.equal(await input.inputValue(), "");
    assert.deepEqual(await tags(), [
      "production",
      "eu-west",
      "canary",
      "staging",
      "nightly",
    ]);
    assert.equal(
      await suggestions.getByRole("option", { name: "nightly" }).count(),
      0,
      "selected tags leave the suggestion list",
    );

    await input.fill("overflow");
    await input.press("Enter");
    await page.locator(".kt-taginput .kt-error").waitFor();
    assert.equal(
      await page.locator(".kt-taginput .kt-error").textContent(),
      "You can add up to 5 tags.",
    );
    assert.equal(await page.locator('input[name="labels"]').count(), 5);

    await input.fill("");
    await input.press("Backspace");
    assert.deepEqual(await tags(), [
      "production",
      "eu-west",
      "canary",
      "staging",
    ]);
    await page.getByRole("button", { name: "Remove eu-west" }).click();
    assert.deepEqual(await tags(), ["production", "canary", "staging"]);

    await input.fill("_draft");
    await input.press("Enter");
    await page.locator(".kt-taginput .kt-error").waitFor();
    assert.equal(
      await page.locator(".kt-taginput .kt-error").textContent(),
      "Labels cannot start with an underscore.",
    );
    await input.fill("ready");
    await input.press("Enter");
    assert.deepEqual(await tags(), [
      "production",
      "canary",
      "staging",
      "ready",
    ]);
    assert.equal(await page.locator(".kt-taginput .kt-error").count(), 0);

    await page.getByRole("button", { name: "Clear all tags" }).click();
    assert.deepEqual(await tags(), []);
    assert.equal(await page.locator('input[name="labels"]').count(), 0);
    await page
      .getByRole("status")
      .filter({ hasText: "No labels added." })
      .waitFor();
    assert(
      await input.evaluate((el) => el === document.activeElement),
      "clearing tags keeps focus in the input",
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("NumberInput steps, clamps, validates drafts and Slider follows keyboard", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "numeric-fields",
      prefs: DARK,
    });
    const number = page.getByRole("spinbutton", { name: "Max concurrency" });
    assert.equal(await number.inputValue(), "4");
    assert.equal(await number.getAttribute("aria-valuenow"), "4");
    assert.equal(await number.getAttribute("aria-valuemin"), "1");
    assert.equal(await number.getAttribute("aria-valuemax"), "16");
    assert.equal(
      await page.locator('input[name="concurrency"]').inputValue(),
      "4",
    );

    await page
      .getByRole("button", { name: "Increase max concurrency" })
      .click();
    assert.equal(await number.inputValue(), "5");
    assert.equal(
      await page.locator('input[name="concurrency"]').inputValue(),
      "5",
    );
    await page
      .getByRole("button", { name: "Decrease max concurrency" })
      .click();
    assert.equal(await number.inputValue(), "4");

    await number.focus();
    await page.keyboard.press("ArrowUp");
    assert.equal(await number.inputValue(), "5");
    await page.keyboard.press("Enter");
    await number.fill("8");
    assert.equal(
      await page.locator('input[name="concurrency"]').inputValue(),
      "8",
    );
    await number.press("ArrowUp");
    assert.equal(await number.inputValue(), "9");
    await number.press("Shift+ArrowDown");
    assert.equal(await number.inputValue(), "1");
    assert(
      await page
        .getByRole("button", { name: "Decrease max concurrency" })
        .isDisabled(),
    );
    await number.press("End");
    assert.equal(await number.inputValue(), "16");
    assert(
      await page
        .getByRole("button", { name: "Increase max concurrency" })
        .isDisabled(),
    );
    await number.press("Home");
    assert.equal(await number.inputValue(), "1");

    await number.fill("99");
    await number.blur();
    assert.equal(await number.inputValue(), "16", "blur clamps to max");
    await number.fill("abc");
    await number.blur();
    const numberField = page.locator(".kt-card").filter({
      has: page.getByRole("heading", { name: "Concurrency limit" }),
    });
    await numberField.locator(".kt-error").waitFor();
    assert.equal(
      await numberField.locator(".kt-error").textContent(),
      "Enter a number.",
    );
    assert.equal(await number.getAttribute("aria-invalid"), "true");
    assert.equal(
      await number.inputValue(),
      "abc",
      "invalid draft is preserved",
    );
    await number.press("Escape");
    assert.equal(await number.inputValue(), "16");
    assert.equal(await numberField.locator(".kt-error").count(), 0);

    await number.fill("");
    await number.blur();
    assert.equal(await number.inputValue(), "");
    assert.equal(await number.getAttribute("aria-valuenow"), null);
    assert.equal(
      await page.locator('input[name="concurrency"]').inputValue(),
      "",
    );
    await number.fill("6");
    await number.press("Enter");
    assert.equal(
      await page.locator('input[name="concurrency"]').inputValue(),
      "6",
    );
    await page
      .getByRole("status")
      .filter({ hasText: "Max concurrency 6 · reasoning budget 35%." })
      .first()
      .waitFor();

    const slider = page.getByRole("slider", { name: "Reasoning budget" });
    assert.equal(await slider.inputValue(), "35");
    const budgetCard = page
      .locator(".kt-card")
      .filter({ has: page.getByRole("heading", { name: "Reasoning budget" }) });
    assert.equal(
      (await budgetCard.locator(".kt-slider-value").textContent()).trim(),
      "35%",
    );
    assert.equal(await slider.getAttribute("aria-valuetext"), "35%");
    for (const label of ["Quick", "Balanced", "Deep"]) {
      await budgetCard
        .locator(".kt-slider-marks .kt-slider-mark")
        .filter({ hasText: label })
        .waitFor();
    }
    await slider.focus();
    await page.keyboard.press("ArrowRight");
    assert.equal(await slider.inputValue(), "40");
    assert.equal(await slider.getAttribute("aria-valuetext"), "40%");
    assert.equal(
      (await budgetCard.locator(".kt-slider-value").textContent()).trim(),
      "40%",
    );
    await page.keyboard.press("Home");
    assert.equal(await slider.inputValue(), "0");
    assert.equal(
      (await budgetCard.locator(".kt-slider-value").textContent()).trim(),
      "0%",
    );
    await page.keyboard.press("End");
    assert.equal(await slider.inputValue(), "100");
    assert.equal(
      (await budgetCard.locator(".kt-slider-value").textContent()).trim(),
      "100%",
    );
    await page
      .getByRole("status")
      .filter({ hasText: "Max concurrency 6 · reasoning budget 100%." })
      .first()
      .waitFor();
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("ColorPicker selects swatches, validates custom hex and clears with focus return", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "pickers",
      prefs: DARK,
    });
    const trigger = page.getByRole("button", { name: "Run accent" });
    const hidden = page.locator('input[name="run-accent"]');
    assert.equal(await trigger.getAttribute("aria-expanded"), "false");
    assert.equal(await hidden.inputValue(), "#6b3fd1");
    assert((await trigger.innerText()).includes("#6b3fd1"));

    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Choose colour" });
    await dialog.waitFor();
    assert.equal(await trigger.getAttribute("aria-expanded"), "true");
    assert.equal(
      await page
        .locator(".kt-colorpicker-popover")
        .evaluate((el) => el.matches(":popover-open")),
      true,
    );
    const iris = dialog.getByRole("radio", { name: "Iris" });
    assert.equal(await iris.getAttribute("aria-checked"), "true");
    await iris.waitFor();
    assert.equal(
      await page.evaluate(() =>
        document.activeElement?.getAttribute("aria-label"),
      ),
      "Iris",
      "opening focuses the selected swatch",
    );
    await page.keyboard.press("ArrowRight");
    assert.equal(
      await page.evaluate(() =>
        document.activeElement?.getAttribute("aria-label"),
      ),
      "Cobalt",
    );
    await page.keyboard.press("Home");
    assert.equal(
      await page.evaluate(() =>
        document.activeElement?.getAttribute("aria-label"),
      ),
      "Iris",
    );
    await dialog.getByRole("radio", { name: "Teal" }).click();
    await dialog.waitFor({ state: "detached" });
    assert.equal(await hidden.inputValue(), "#2c7a7b");
    assert((await trigger.innerText()).includes("#2c7a7b"));
    assert(await trigger.evaluate((el) => el === document.activeElement));
    await page
      .getByRole("status")
      .filter({ hasText: "Run accent set to #2c7a7b." })
      .waitFor();

    await trigger.click();
    await dialog.waitFor();
    const custom = dialog.getByLabel("Custom colour");
    await custom.fill("#123456");
    await dialog.getByRole("button", { name: "Apply" }).click();
    await dialog.waitFor({ state: "detached" });
    assert.equal(await hidden.inputValue(), "#123456");
    assert((await trigger.innerText()).includes("#123456"));

    await trigger.click();
    await dialog.waitFor();
    await custom.fill("oops");
    await dialog.getByRole("button", { name: "Apply" }).click();
    await dialog.waitFor();
    const error = dialog.getByRole("alert");
    await error.waitFor();
    assert.equal(
      await error.textContent(),
      "Enter a 6-digit hex colour, like #6b3fd1.",
    );
    assert.equal(await custom.getAttribute("aria-invalid"), "true");
    assert.equal(await hidden.inputValue(), "#123456");
    await custom.fill("#ABCDEF");
    await custom.press("Enter");
    await dialog.waitFor({ state: "detached" });
    assert.equal(await hidden.inputValue(), "#abcdef");
    assert((await trigger.innerText()).includes("#abcdef"));

    await trigger.click();
    await dialog.waitFor();
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    assert(await trigger.evaluate((el) => el === document.activeElement));

    await trigger.click();
    await dialog.waitFor();
    await dialog.getByRole("button", { name: "Clear colour" }).click();
    await dialog.waitFor({ state: "detached" });
    assert.equal(await hidden.inputValue(), "");
    assert((await trigger.innerText()).trim() === "Choose colour");
    assert.equal(
      await page
        .getByRole("button", { name: "Run accent" })
        .getAttribute("aria-expanded"),
      "false",
    );
    assert(await trigger.evaluate((el) => el === document.activeElement));
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("TimePicker picks with custom menus, parses typed values, enforces bounds and clears", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "pickers",
      prefs: DARK,
    });
    const input = page.getByLabel("Start time");
    const hidden = page.locator('input[name="start-time"]');
    const timeCard = page
      .locator(".kt-card")
      .filter({ has: page.getByRole("heading", { name: "Start time" }) });
    assert.equal(await input.inputValue(), "09:30");
    assert.equal(await hidden.inputValue(), "09:30");
    const toggle = timeCard.locator(
      '.kt-timepicker-actions button[aria-haspopup="dialog"]',
    );
    assert.equal(await toggle.getAttribute("aria-label"), "Choose time");
    await toggle.click();
    const dialog = page.getByRole("dialog", { name: "Choose time" });
    await dialog.waitFor();
    assert.equal(await toggle.getAttribute("aria-expanded"), "true");
    assert.equal(
      await page
        .locator(".kt-timepicker-popover")
        .evaluate((el) => el.matches(":popover-open")),
      true,
    );
    const hour = dialog.getByRole("combobox", { name: "Hour" });
    const minute = dialog.getByRole("combobox", { name: "Minute" });
    await hour.click();
    const hourList = page.getByRole("listbox", { name: "Hour" });
    await hourList.waitFor();
    assert.equal(
      await hourList.getByRole("option").count(),
      24,
      "24-hour options",
    );
    await hourList.getByRole("option", { name: "10", exact: true }).click();
    assert.equal(await hidden.inputValue(), "10:30");
    assert.equal(await input.inputValue(), "10:30");
    await minute.click();
    const minuteList = page.getByRole("listbox", { name: "Minute" });
    await minuteList.waitFor();
    assert.equal(
      await minuteList.getByRole("option").count(),
      12,
      "five-minute steps",
    );
    await minuteList.getByRole("option", { name: "45", exact: true }).click();
    assert.equal(await hidden.inputValue(), "10:45");
    await dialog.getByRole("button", { name: "Done" }).click();
    await dialog.waitFor({ state: "detached" });
    assert(await toggle.evaluate((el) => el === document.activeElement));
    await page
      .getByRole("status")
      .filter({ hasText: "Start time set to 10:45." })
      .waitFor();

    // Typed entry supports 24-hour and AM/PM forms.
    await input.fill("2:15 PM");
    await input.press("Enter");
    assert.equal(await input.inputValue(), "14:15");
    assert.equal(await hidden.inputValue(), "14:15");
    await page
      .getByRole("status")
      .filter({ hasText: "Start time set to 14:15." })
      .waitFor();

    await input.fill("25:99");
    await input.press("Enter");
    await timeCard.locator(".kt-error").waitFor();
    assert.equal(
      await timeCard.locator(".kt-error").textContent(),
      "Enter a time like 09:30.",
    );
    assert.equal(await input.getAttribute("aria-invalid"), "true");
    assert.equal(await hidden.inputValue(), "14:15");
    await input.fill("19:00");
    await input.press("Enter");
    assert.equal(
      await timeCard.locator(".kt-error").textContent(),
      "Choose a time on or before 18:00.",
    );
    await input.fill("07:00");
    await input.press("Enter");
    assert.equal(
      await timeCard.locator(".kt-error").textContent(),
      "Choose a time between 08:00 and 18:00.",
    );
    await input.fill("12:00");
    await input.press("Enter");
    assert.equal(await timeCard.locator(".kt-error").count(), 0);
    assert.equal(await input.inputValue(), "12:00");
    assert.equal(await hidden.inputValue(), "12:00");

    // Required empty drafts report an error on blur without losing the value.
    await input.fill("");
    await input.blur();
    await timeCard.locator(".kt-error").waitFor();
    assert.equal(
      await timeCard.locator(".kt-error").textContent(),
      "Enter a time.",
    );
    assert.equal(await input.getAttribute("aria-invalid"), "true");
    assert.equal(await hidden.inputValue(), "12:00");
    await input.fill("12:00");
    await input.press("Enter");
    assert.equal(await timeCard.locator(".kt-error").count(), 0);

    // Popup picks enforce the same min/max bounds as typed entry.
    await toggle.click();
    await dialog.waitFor();
    await dialog.getByRole("combobox", { name: "Hour" }).click();
    await page
      .getByRole("listbox", { name: "Hour" })
      .getByRole("option", { name: "20", exact: true })
      .click();
    await timeCard.locator(".kt-error").waitFor();
    assert.equal(
      await timeCard.locator(".kt-error").textContent(),
      "Choose a time on or before 18:00.",
    );
    assert.equal(await input.inputValue(), "12:00");
    assert.equal(await hidden.inputValue(), "12:00");
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });

    await input.focus();
    await input.press("ArrowDown");
    await dialog.waitFor();
    await page.waitForFunction(
      () =>
        document.activeElement?.textContent?.trim() === "12" &&
        document.activeElement?.classList.contains("kt-select-trigger"),
    );
    assert.equal(
      await page.evaluate(() => document.activeElement?.textContent?.trim()),
      "12",
      "opening focuses the hour select trigger",
    );
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    assert(await toggle.evaluate((el) => el === document.activeElement));

    // Now button and clear button.
    await toggle.click();
    await dialog.waitFor();
    await dialog.getByRole("button", { name: "Now" }).click();
    assert.match(await hidden.inputValue(), /^\d{2}:\d{2}$/);
    assert.equal(await hidden.inputValue(), await input.inputValue());
    await dialog.getByRole("button", { name: "Clear", exact: true }).click();
    await dialog.waitFor({ state: "detached" });
    assert.equal(await input.inputValue(), "");
    assert.equal(await hidden.inputValue(), "");
    await page
      .getByRole("status")
      .filter({ hasText: "Start time cleared." })
      .waitFor();
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("DateTimePicker combines DatePicker and TimePicker and recovers when cleared", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "pickers",
      prefs: DARK,
    });
    const group = page.getByRole("group", { name: "Schedule run" });
    await group.waitFor();
    const hidden = page.locator('input[name="scheduled"]');
    const dateInput = group.getByLabel("Date", { exact: true });
    const timeInput = group.getByLabel("Time", { exact: true });
    assert.match(await hidden.inputValue(), /T10:00$/);
    assert.equal(await timeInput.inputValue(), "10:00");
    assert.match(await dateInput.inputValue(), /\d{4}/);

    await timeInput.fill("11:30");
    await timeInput.press("Enter");
    assert.match(await hidden.inputValue(), /T11:30$/);
    assert.equal(await timeInput.inputValue(), "11:30");
    await page
      .getByRole("status")
      .filter({ hasText: "Schedule set to" })
      .first()
      .waitFor();

    // Reuse the existing DatePicker popup to pick today.
    await group.getByRole("button", { name: "Choose date" }).click();
    const calendar = page.locator(".kt-datepicker-popover");
    await calendar.waitFor();
    await calendar.getByRole("button", { name: "Today" }).click();
    await calendar.waitFor({ state: "detached" });
    assert.equal(
      await hidden.inputValue(),
      `${localDate()}T11:30`,
      "picked date keeps the current time",
    );

    // Clear the date, which clears the combined value and time.
    await group.getByRole("button", { name: "Clear date" }).click();
    assert.equal(await hidden.inputValue(), "");
    assert.equal(await timeInput.inputValue(), "");
    assert.equal(await dateInput.inputValue(), "");
    await page
      .getByRole("status")
      .filter({ hasText: "No schedule set." })
      .last()
      .waitFor();

    // Typing a time without a date defaults to today.
    await timeInput.fill("08:15");
    await timeInput.press("Enter");
    assert.equal(await hidden.inputValue(), `${localDate()}T08:15`);
    assert.equal(await timeInput.inputValue(), "08:15");
    await page
      .getByRole("status")
      .filter({ hasText: "Schedule set to" })
      .first()
      .waitFor();
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Stepper multi-step demo validates, preserves drafts, navigates back and completes", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "stepper",
      prefs: DARK,
    });
    const nav = page.getByRole("navigation", { name: "Progress" });
    await nav.waitFor();
    assert.equal(await nav.locator("ol.kt-steps-list > li").count(), 3);
    const stepStatuses = () =>
      nav
        .locator(".kt-step")
        .evaluateAll((items) => items.map((item) => item.dataset.status));
    assert.deepEqual(await stepStatuses(), ["current", "upcoming", "upcoming"]);
    assert.equal(
      await nav
        .locator(".kt-step[data-status='current']")
        .getAttribute("aria-current"),
      null,
      "aria-current lives on the step action",
    );
    assert.equal(
      await nav
        .locator(".kt-step[data-status='current'] .kt-step-action")
        .getAttribute("aria-current"),
      "step",
    );
    assert.equal(
      await nav.locator("button.kt-step-action").count(),
      1,
      "only the reachable current step is a button",
    );

    const name = page.getByLabel("Run name");
    const workspace = page.getByRole("combobox", {
      name: "Workspace",
      exact: true,
    });
    assert.equal(await name.inputValue(), "Nightly regression");
    assert.equal((await workspace.innerText()).trim(), "Nexus");
    await name.fill("test");
    const runNameError = page.locator(".kt-validated .kt-error");
    await runNameError.waitFor();
    assert.equal(await runNameError.textContent(), "Choose a real run name.");
    await page.getByRole("button", { name: "Continue" }).click();
    assert.deepEqual(await stepStatuses(), ["current", "upcoming", "upcoming"]);
    await page
      .getByRole("status")
      .filter({
        hasText: "Fix the run name before continuing: Choose a real run name.",
      })
      .waitFor();
    await name.fill("Nightly regression");
    await page.locator(".kt-validated .kt-field-valid").waitFor();
    await page.getByRole("button", { name: "Continue" }).click();
    await nav.waitFor();
    assert.deepEqual(await stepStatuses(), ["complete", "current", "upcoming"]);
    await page
      .getByRole("status")
      .filter({ hasText: "Step 2 of 3: Limits." })
      .waitFor();
    assert.equal(
      await page
        .getByRole("spinbutton", { name: "Max concurrency" })
        .inputValue(),
      "3",
    );
    assert.equal(await page.getByLabel("Start time").inputValue(), "02:30");

    // Clear concurrency and try to continue: blocked, then recovered.
    const concurrency = page.getByRole("spinbutton", {
      name: "Max concurrency",
    });
    await concurrency.fill("");
    await concurrency.blur();
    await page.getByRole("button", { name: "Continue" }).click();
    assert.deepEqual(await stepStatuses(), ["complete", "current", "upcoming"]);
    await page
      .getByRole("status")
      .filter({ hasText: "Set max concurrency before continuing." })
      .waitFor();
    await concurrency.fill("5");
    await concurrency.press("Enter");

    // Clear time and try to continue: blocked, then recovered.
    const startTime = page.getByLabel("Start time");
    await startTime.fill("");
    await startTime.blur();
    await page.getByRole("button", { name: "Continue" }).click();
    await page
      .getByRole("status")
      .filter({ hasText: "Choose a start time before continuing." })
      .waitFor();
    await startTime.fill("04:45");
    await startTime.press("Enter");

    // Back preserves both steps' drafts.
    await page.getByRole("button", { name: "Back" }).click();
    await nav.waitFor();
    assert.deepEqual(await stepStatuses(), ["current", "upcoming", "upcoming"]);
    assert.equal(
      await page.getByLabel("Run name").inputValue(),
      "Nightly regression",
    );
    await page.getByLabel("Run name").fill("Weekly regression");
    await workspace.click();
    await page.getByRole("option", { name: "Spectra" }).click();
    assert.equal((await workspace.innerText()).trim(), "Spectra");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("spinbutton", { name: "Max concurrency" }).waitFor();
    assert.equal(
      await page
        .getByRole("spinbutton", { name: "Max concurrency" })
        .inputValue(),
      "5",
    );
    assert.equal(await page.getByLabel("Start time").inputValue(), "04:45");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.waitForFunction(() =>
      document
        .querySelector(".kt-step[data-status='current'] .kt-step-label")
        ?.textContent?.includes("Review"),
    );
    assert.deepEqual(await stepStatuses(), ["complete", "complete", "current"]);
    const review = page.locator(".kt-fieldgroup").filter({ hasText: "Review" });
    const reviewText = (await review.innerText()).replace(/\s+/g, " ");
    for (const expected of [
      "Weekly regression",
      "Spectra",
      "5 slots",
      "04:45",
    ]) {
      assert(
        reviewText.includes(expected),
        `review should include "${expected}": ${reviewText}`,
      );
    }

    // Completed steps are buttons and navigate back without losing values.
    const scopeStep = nav.locator(".kt-step").first();
    assert.equal(await scopeStep.locator("button.kt-step-action").count(), 1);
    await scopeStep.locator("button.kt-step-action").click();
    await page.getByLabel("Run name").waitFor();
    assert.equal(
      await page.getByLabel("Run name").inputValue(),
      "Weekly regression",
    );
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("spinbutton", { name: "Max concurrency" }).waitFor();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Start run" }).click();
    await page
      .getByRole("status")
      .filter({
        hasText: "Weekly regression queued in Spectra with 5 slots at 04:45.",
      })
      .waitFor();
    assert.equal(
      await page.getByRole("button", { name: "Start another run" }).count(),
      1,
    );
    await page.getByRole("button", { name: "Start another run" }).click();
    await page.getByLabel("Run name").waitFor();
    assert.equal(
      await page.getByLabel("Run name").inputValue(),
      "Nightly regression",
    );
    assert.equal(
      await page.getByRole("spinbutton", { name: "Max concurrency" }).count(),
      0,
    );
    assert.deepEqual(await stepStatuses(), ["current", "upcoming", "upcoming"]);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("enlarged text and open pickers stay inside 320px with no overflow", async () => {
    const failures = [];
    const big = {
      ...DARK,
      density: "compact",
      uiSize: 20,
      contentSize: 22,
      codeSize: 18,
    };
    const { context, page, problems } = await openPage(browser, {
      width: 320,
      height: 800,
      hash: "field-layout",
      prefs: { ...big, mode: "dark" },
    });
    for (const item of pages) {
      await goto(page, item.id, item.title);
      const m = await pageMetrics(page);
      const min = await minimumFontSize(page);
      if (m.overflow > 0)
        failures.push(`${item.id}: overflows by ${m.overflow}px`);
      if (!m.headingFits) failures.push(`${item.id}: heading cut off`);
      if (m.unreachable.length)
        failures.push(`${item.id}: unreachable ${m.unreachable.join(", ")}`);
      if (m.unnamed.length)
        failures.push(`${item.id}: unnamed ${m.unnamed.join(" | ")}`);
      if (min.min < 11 - TINY)
        failures.push(`${item.id}: ${min.min}px text ("${min.sample}")`);
    }

    function checkBox(box, label) {
      if (!box) {
        failures.push(`${label}: no bounding box`);
        return;
      }
      if (
        box.x < -0.5 ||
        box.y < -0.5 ||
        box.x + box.width > 320 + 0.5 ||
        box.y + box.height > 800 + 0.5
      ) {
        failures.push(
          `${label}: ${Math.round(box.x)},${Math.round(box.y)} ${Math.round(box.width)}x${Math.round(box.height)} leaves 320x800`,
        );
      }
    }
    async function checkPopup(selector, label) {
      const popup = page.locator(selector);
      await popup.waitFor();
      await popup.scrollIntoViewIfNeeded();
      checkBox(await popup.boundingBox(), label);
      const overflow = await popup.evaluate(
        (el) => el.scrollWidth - el.clientWidth,
      );
      if (overflow > 1)
        failures.push(`${label}: scrolls horizontally by ${overflow}px`);
    }

    await goto(page, "pickers", "Colour & time pickers");
    await page.getByRole("button", { name: "Run accent" }).click();
    await checkPopup(".kt-colorpicker-popover", "320/color-picker");
    await page.keyboard.press("Escape");

    const timeCard = page
      .locator(".kt-card")
      .filter({ has: page.getByRole("heading", { name: "Start time" }) });
    await timeCard.getByRole("button", { name: "Choose time" }).click();
    await checkPopup(".kt-timepicker-popover", "320/time-picker");
    await page.keyboard.press("Escape");

    const schedule = page.getByRole("group", { name: "Schedule run" });
    await schedule.getByRole("button", { name: "Choose date" }).click();
    await checkPopup(".kt-datepicker-popover", "320/date-time-picker");
    await page.keyboard.press("Escape");

    await goto(page, "multi-select", "MultiSelect & TagInput");
    await page
      .getByRole("combobox", { name: "Capabilities", exact: true })
      .click();
    await checkPopup(".kt-multiselect-menu", "320/multi-select");
    await page.keyboard.press("Escape");
    await page.getByLabel("Labels").fill("st");
    await checkPopup(".kt-taginput-suggestions", "320/tag-suggestions");
    await page.getByLabel("Labels").press("Escape");

    await goto(page, "numeric-fields", "NumberInput & Slider");
    const pageOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    if (pageOverflow > 0)
      failures.push(`320/numeric-fields: page overflows by ${pageOverflow}px`);

    await goto(page, "validated-field", "ValidatedField");
    await page.getByLabel("Nexus handle").fill("taken");
    await page.locator(".kt-validated-spinner").waitFor();
    const validatedFit = await page.evaluate(() => {
      const input = document.querySelector(".kt-validated-input");
      const actions = document.querySelector(".kt-validated-actions");
      if (!input || !actions) return null;
      return (
        input.getBoundingClientRect().right -
        parseFloat(getComputedStyle(input).paddingRight) -
        actions.getBoundingClientRect().left
      );
    });
    if (validatedFit === null || validatedFit > 0.5)
      failures.push(
        `320/validated-field: text area overlaps actions by ${validatedFit}px`,
      );

    await context.close();
    failures.push(...problems);
    assert.deepEqual(failures, []);
  });
} finally {
  await browser.close();
}

const passed = results.filter(Boolean).length;
console.log(`\n[fields] ${passed}/${results.length} checks passed`);
if (passed !== results.length) process.exit(1);

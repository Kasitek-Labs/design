// Exercises layout, typography and action primitives on the built hub:
// Page, PageHeader, Stack, Grid, Panel, Heading, Divider, Container,
// ButtonGroup, SplitButton, Accordion, SegmentedControl and KeyboardShortcut.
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
  { id: "page", title: "Page" },
  { id: "page-header", title: "PageHeader" },
  { id: "stack", title: "Stack" },
  { id: "grid", title: "Grid" },
  { id: "panel", title: "Panel" },
  { id: "heading", title: "Heading" },
  { id: "divider", title: "Divider" },
  { id: "container", title: "Container" },
  { id: "button-group", title: "ButtonGroup" },
  { id: "split-button", title: "SplitButton" },
  { id: "accordion", title: "Accordion" },
  { id: "segmented-control", title: "SegmentedControl" },
  { id: "keyboard-shortcut-keycaps", title: "KeyboardShortcut" },
];
const previews = [
  { name: "Page", hash: "#/components/page" },
  { name: "Page header", hash: "#/components/page-header" },
  { name: "Stack", hash: "#/components/stack" },
  { name: "Grid", hash: "#/components/grid" },
  { name: "Panel", hash: "#/components/panel" },
  { name: "Heading", hash: "#/components/heading" },
  { name: "Divider", hash: "#/components/divider" },
  { name: "Container", hash: "#/components/container" },
  { name: "Button group", hash: "#/components/button-group" },
  { name: "Split button", hash: "#/components/split-button" },
  { name: "Accordion", hash: "#/components/accordion" },
  { name: "Segmented control", hash: "#/components/segmented-control" },
  { name: "Shortcut keycaps", hash: "#/components/keyboard-shortcut-keycaps" },
];
const widths = [1320, 640, 320];

/* ------------------------------ page helpers ------------------------------ */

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
  { width = 1320, height = 900, hash = "components/page", prefs } = {},
) {
  const context = await browser.newContext({
    viewport: { width, height },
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
  await page.goto(`${url}#/${hash}`);
  await page.waitForSelector(".kt-design h1");
  await page.evaluate(() => document.fonts.ready);
  return { context, page, problems };
}

async function gotoDemo(page, id, title) {
  await page.goto(`${url}#/components/${id}`);
  await page.waitForFunction(
    (expected) => document.querySelector("h1")?.textContent === expected,
    title,
  );
  await page.waitForSelector(`[data-demo="${id}"]`);
  await page.evaluate(() => document.fonts.ready);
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
        el.closest(".kt-select-list") ||
        !el.getClientRects().length
      ) {
        continue;
      }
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
          .slice(0, 48),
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

async function demoOverflow(page, id) {
  return page.locator(`[data-demo="${id}"]`).evaluate((el) => ({
    overflow: el.scrollWidth - el.clientWidth,
    rect: el.getBoundingClientRect().right,
    width: document.documentElement.clientWidth,
  }));
}

function trackCount(locator) {
  return locator.evaluate(
    (el) =>
      getComputedStyle(el).gridTemplateColumns.split(" ").filter(Boolean)
        .length,
  );
}

async function pickOption(page, trigger, option) {
  await trigger.click();
  await page.getByRole("option").filter({ hasText: option }).first().click();
  await page.waitForFunction(() => !document.querySelector('[role="listbox"]'));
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
    const lines = String(error.message ?? error).split("\n");
    const frames = String(error.stack ?? "")
      .split("\n")
      .filter((line) => line.trim().startsWith("at "))
      .slice(0, 3);
    console.log(
      [...lines, ...frames].map((line) => "       " + line).join("\n"),
    );
  }
}

const browser = await chromium.launch();
try {
  await test("all thirteen layout pages render cleanly at 1320, 640 and 320 px in both themes", async () => {
    const failures = [];
    for (const width of widths) {
      for (const mode of ["dark", "light"]) {
        const { context, page, problems } = await openPage(browser, {
          width,
          hash: "components/page",
          prefs: { ...DARK, mode },
        });
        for (const item of pages) {
          await gotoDemo(page, item.id, item.title);
          const m = await pageMetrics(page);
          const min = await minimumFontSize(page);
          const demo = await demoOverflow(page, item.id);
          const label = `${width}/${mode}/${item.id}`;
          if (m.overflow > 0)
            failures.push(`${label}: page overflows by ${m.overflow}px`);
          if (demo.overflow > 1)
            failures.push(`${label}: demo overflows by ${demo.overflow}px`);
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

  await test("gallery lists and finds every layout preview without overflowing", async () => {
    const failures = [];
    for (const width of [1320, 320]) {
      const { context, page, problems } = await openPage(browser, {
        width,
        hash: "components",
        prefs: DARK,
      });
      await page.waitForSelector(".gallery a");
      const links = await page
        .locator(".gallery a")
        .evaluateAll((items) =>
          items.map((a) => ({ text: a.textContent.trim(), hash: a.hash })),
        );
      for (const preview of previews) {
        const matches = links.filter((link) => link.text === preview.name);
        if (matches.length !== 1) {
          failures.push(
            `${width}: expected one preview "${preview.name}", found ${matches.length}`,
          );
          continue;
        }
        if (matches[0].hash !== preview.hash)
          failures.push(
            `${width}: "${preview.name}" links to ${matches[0].hash}`,
          );
      }
      const overflow = await page.locator(".specimen").evaluateAll(
        (tiles, names) =>
          tiles
            .filter((tile) => {
              const name = tile.querySelector("a")?.textContent.trim();
              return (
                names.includes(name) &&
                tile.querySelector(".specimen-stage").scrollWidth >
                  tile.querySelector(".specimen-stage").clientWidth + 1
              );
            })
            .map((tile) => tile.querySelector("a").textContent.trim()),
        previews.map((preview) => preview.name),
      );
      for (const name of overflow)
        failures.push(`${width}: preview stage overflows for "${name}"`);
      if (width === 1320) {
        const search = page.getByLabel("Search components");
        const checks = [
          ["PageHeader", "Page header"],
          ["ButtonGroup", "Button group"],
          ["SplitButton", "Split button"],
          ["SegmentedControl", "Segmented control"],
          ["KeyboardShortcut", "Shortcut keycaps"],
          ["disclosure", "Accordion"],
          ["hotkey", "Shortcut keycaps"],
          ["separator", "Divider"],
          ["responsive grid", "Grid"],
          ["measure", "Container"],
        ];
        for (const [query, expected] of checks) {
          await search.fill(query);
          await page.waitForFunction(
            (name) =>
              [...document.querySelectorAll(".gallery a")].some(
                (a) => a.textContent.trim() === name,
              ),
            expected,
          );
          const found = (
            await page.locator(".gallery a").allTextContents()
          ).map((text) => text.trim());
          if (!found.includes(expected))
            failures.push(
              `search "${query}" did not find "${expected}" (${found.join(", ")})`,
            );
        }
        await search.fill("");
        const filter = page.getByRole("group", { name: "Filter components" });
        await filter
          .getByRole("button", { name: "Layout", exact: true })
          .click();
        await page.waitForFunction(
          () => document.querySelectorAll(".gallery a").length === 7,
        );
        const layoutNames = (
          await page.locator(".gallery a").allTextContents()
        ).map((text) => text.trim());
        for (const name of [
          "Page",
          "Page header",
          "Stack",
          "Grid",
          "Panel",
          "Divider",
          "Container",
        ]) {
          if (!layoutNames.includes(name))
            failures.push(`Layout filter is missing "${name}"`);
        }
        if (layoutNames.includes("Accordion"))
          failures.push("Layout filter includes Accordion");
      }
      failures.push(...problems);
      await context.close();
    }
    assert.deepEqual(failures, []);
  });

  await test("Page and PageHeader compose a directory header and wrap actions", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/page",
      prefs: DARK,
    });
    await gotoDemo(page, "page", "Page");
    const layout = page.locator('[data-demo="page"] .kt-page');
    assert.equal(await layout.getAttribute("data-size"), "full");
    assert.equal(await layout.getAttribute("data-gutter"), "md");
    await page
      .getByRole("heading", { name: "Nexus directory", level: 2 })
      .waitFor();
    await page.getByRole("region", { name: "Members" }).waitFor();
    await page.getByRole("region", { name: "Service accounts" }).waitFor();
    const directoryActions = page
      .locator('[data-demo="page"]')
      .getByRole("group", { name: "Directory actions" });
    await directoryActions
      .getByRole("button", { name: "Invite member", exact: true })
      .waitFor();
    await directoryActions
      .getByRole("button", { name: "Export", exact: true })
      .waitFor();

    await gotoDemo(page, "page-header", "PageHeader");
    await page.getByText("Workspace directory", { exact: true }).waitFor();
    await page
      .getByRole("heading", { name: "People and access", level: 2 })
      .waitFor();
    await page.getByText("8 active", { exact: true }).waitFor();
    await page.getByText("2 pending", { exact: true }).waitFor();
    await page
      .getByRole("button", { name: "Invite member", exact: true })
      .click();
    await page.getByText("3 pending", { exact: true }).waitFor();
    await page
      .getByRole("status")
      .filter({ hasText: "Invitation prepared for review." })
      .waitFor();
    await page
      .getByRole("button", { name: "Sync directory", exact: true })
      .click();
    await page.getByText("0 pending", { exact: true }).waitFor();
    await page
      .getByRole("status")
      .filter({ hasText: "Directory synced." })
      .waitFor();
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Stack switches direction and gap, wrapping at 320px", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/stack",
      prefs: DARK,
    });
    await gotoDemo(page, "stack", "Stack");
    const preview = page.locator('[data-preview="stack"]');
    assert.equal(
      await preview.evaluate((el) => getComputedStyle(el).flexDirection),
      "column",
    );
    assert.equal(
      await preview.evaluate((el) => getComputedStyle(el).gap),
      "12px",
    );
    await page
      .getByRole("radiogroup", { name: "Stack direction" })
      .getByRole("radio", { name: "Horizontal" })
      .click();
    assert.equal(
      await preview.evaluate((el) => getComputedStyle(el).flexDirection),
      "row",
    );
    const centers = await preview.locator(".kt-badge").evaluateAll((badges) =>
      badges.map((badge) => {
        const rect = badge.getBoundingClientRect();
        return rect.top + rect.height / 2;
      }),
    );
    assert(
      Math.abs(centers[0] - centers[1]) < 1 &&
        Math.abs(centers[1] - centers[2]) < 1,
      "horizontal Stack should centre badges on one row",
    );
    await page
      .getByRole("radiogroup", { name: "Stack gap" })
      .getByRole("radio", { name: "lg" })
      .click();
    assert.equal(
      await preview.evaluate((el) => getComputedStyle(el).gap),
      "16px",
    );
    await page.getByText("Direction horizontal, gap lg.").waitFor();
    await page
      .getByRole("radiogroup", { name: "Stack gap" })
      .getByRole("radio", { name: "sm" })
      .click();
    assert.equal(
      await preview.evaluate((el) => getComputedStyle(el).gap),
      "8px",
    );
    assert.deepEqual(problems, []);
    await context.close();

    const narrow = await openPage(browser, {
      width: 320,
      hash: "components/stack",
      prefs: DARK,
    });
    await gotoDemo(narrow.page, "stack", "Stack");
    await narrow.page
      .getByRole("radiogroup", { name: "Stack direction" })
      .getByRole("radio", { name: "Horizontal" })
      .click();
    const metrics = await pageMetrics(narrow.page);
    assert.equal(metrics.overflow, 0);
    assert.equal((await demoOverflow(narrow.page, "stack")).overflow, 0);
    assert.deepEqual(narrow.problems, []);
    await narrow.context.close();
  });

  await test("Grid caps columns responsively and collapses cleanly", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/grid",
      prefs: DARK,
    });
    await gotoDemo(page, "grid", "Grid");
    const grid = page.locator('[data-preview="grid"]');
    assert.equal(await trackCount(grid), 3);
    await page
      .getByRole("radiogroup", { name: "Grid columns" })
      .getByRole("radio", { name: "2 columns" })
      .click();
    assert.equal(await trackCount(grid), 2);
    await page
      .getByRole("radiogroup", { name: "Grid columns" })
      .getByRole("radio", { name: "Auto" })
      .click();
    assert.equal(await trackCount(grid), 4);
    assert.equal(await grid.getAttribute("data-columns"), "auto");
    assert.deepEqual(problems, []);
    await context.close();

    const narrow = await openPage(browser, {
      width: 320,
      hash: "components/grid",
      prefs: DARK,
    });
    await gotoDemo(narrow.page, "grid", "Grid");
    const narrowGrid = narrow.page.locator('[data-preview="grid"]');
    assert.equal(await trackCount(narrowGrid), 1);
    await narrow.page
      .getByRole("radiogroup", { name: "Grid columns" })
      .getByRole("radio", { name: "2 columns" })
      .click();
    assert.equal(await trackCount(narrowGrid), 1);
    await narrow.page
      .getByRole("radiogroup", { name: "Grid columns" })
      .getByRole("radio", { name: "Auto" })
      .click();
    assert.equal(await trackCount(narrowGrid), 2);
    assert.equal((await demoOverflow(narrow.page, "grid")).overflow, 0);
    assert.deepEqual(narrow.problems, []);
    await narrow.context.close();
  });

  await test("Panel exposes a named region with wrapping settings footer", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/panel",
      prefs: DARK,
    });
    await gotoDemo(page, "panel", "Panel");
    const panel = page.getByRole("region", { name: "Deployment settings" });
    await panel.waitFor();
    await panel
      .getByRole("heading", { name: "Deployment settings", level: 2 })
      .waitFor();
    const approval = panel.getByRole("switch", {
      name: "Require approval before production",
    });
    const previews = panel.getByRole("switch", {
      name: "Create a preview for every branch",
    });
    const save = panel.getByRole("button", { name: "Save changes" });
    const discard = panel.getByRole("button", { name: "Discard" });
    assert(await approval.isChecked());
    assert(!(await previews.isChecked()));
    assert(await save.isDisabled());
    assert(await discard.isDisabled());
    await panel
      .getByRole("status")
      .filter({ hasText: "All changes saved" })
      .waitFor();
    await previews.click();
    await panel
      .getByRole("status")
      .filter({ hasText: "Unsaved changes" })
      .waitFor();
    await panel.getByText("Unsaved", { exact: true }).waitFor();
    assert(await save.isEnabled());
    await save.click();
    await panel
      .getByRole("status")
      .filter({ hasText: "All changes saved" })
      .waitFor();
    assert(await save.isDisabled());
    assert(await previews.isChecked());
    await approval.click();
    await discard.click();
    await panel
      .getByRole("status")
      .filter({ hasText: "Changes discarded" })
      .waitFor();
    await panel.getByText("Discarded", { exact: true }).waitFor();
    assert(await approval.isChecked());
    assert(!(await previews.isChecked()));
    assert(await save.isDisabled());
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Heading keeps semantic levels and a descending size scale", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/heading",
      prefs: DARK,
    });
    await gotoDemo(page, "heading", "Heading");
    const expected = [
      ["Deploy with confidence", "H2", "display"],
      ["Workspace overview", "H2", "xl"],
      ["Recent deployments", "H3", "lg"],
      ["Environment variables", "H4", "md"],
      ["Advanced options", "H5", "sm"],
      ["Secrets and tokens", "H6", "xs"],
    ];
    const info = await page
      .locator('[data-demo="heading"] .kt-heading')
      .evaluateAll((headings) =>
        headings.map((heading) => {
          const style = getComputedStyle(heading);
          return {
            text: heading.textContent.trim(),
            tag: heading.tagName,
            size: heading.dataset.size,
            font: parseFloat(style.fontSize),
            marginTop: style.marginTop,
            wrap: style.overflowWrap,
          };
        }),
      );
    assert.deepEqual(
      info.map((item) => [item.text, item.tag, item.size]),
      expected,
    );
    for (let i = 1; i < info.length; i += 1) {
      assert(
        info[i - 1].font > info[i].font,
        `expected ${info[i - 1].text} (${info[i - 1].font}px) > ${info[i].text} (${info[i].font}px)`,
      );
    }
    for (const item of info) {
      assert.equal(item.marginTop, "0px");
      assert.equal(item.wrap, "anywhere");
    }
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Divider separators and Container measures behave accessibly", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/divider",
      prefs: DARK,
    });
    await gotoDemo(page, "divider", "Divider");
    const separators = page
      .locator('[data-demo="divider"]')
      .getByRole("separator");
    assert.equal(await separators.count(), 5);
    const plain = separators.nth(0);
    assert.equal(await plain.getAttribute("aria-orientation"), "horizontal");
    assert.equal(
      await plain.evaluate((el) => getComputedStyle(el).marginTop),
      "12px",
    );
    assert.equal(
      await plain.evaluate((el) => getComputedStyle(el).height),
      "1px",
    );
    const labelled = page.getByRole("separator", { name: "Release checklist" });
    await labelled.waitFor();
    assert.equal(await labelled.getAttribute("aria-orientation"), "horizontal");
    assert.equal(
      await labelled.evaluate((el) => getComputedStyle(el).marginTop),
      "6px",
    );
    assert.notEqual(
      await labelled.evaluate((el) => getComputedStyle(el).height),
      "1px",
    );
    const verticals = page.locator(
      '[data-demo="divider"] [role="separator"][data-orientation="vertical"]',
    );
    assert.equal(await verticals.count(), 2);
    for (const index of [0, 1]) {
      const vertical = verticals.nth(index);
      assert.equal(await vertical.getAttribute("aria-orientation"), "vertical");
      assert.equal(
        await vertical.evaluate((el) => getComputedStyle(el).width),
        "1px",
      );
      const height = await vertical.evaluate(
        (el) => el.getBoundingClientRect().height,
      );
      assert(height > 10, `vertical divider height ${height}`);
    }
    assert.equal(
      await verticals
        .nth(0)
        .evaluate((el) => getComputedStyle(el).marginInlineStart),
      "0px",
    );
    assert.equal(
      await verticals
        .nth(1)
        .evaluate((el) => getComputedStyle(el).marginInlineStart),
      "6px",
    );
    assert.deepEqual(problems, []);
    await context.close();

    const containerRun = await openPage(browser, {
      hash: "components/divider",
      prefs: DARK,
    });
    await gotoDemo(containerRun.page, "container", "Container");
    const container = containerRun.page.locator('[data-preview="container"]');
    assert.equal(await container.getAttribute("data-size"), "sm");
    assert.equal(
      await container.evaluate((el) => getComputedStyle(el).maxWidth),
      "512px",
    );
    assert.equal(
      await container.evaluate((el) => getComputedStyle(el).paddingLeft),
      "12px",
    );
    const sm = await container.boundingBox();
    await containerRun.page
      .getByRole("radiogroup", { name: "Container width" })
      .getByRole("radio", { name: "xl" })
      .click();
    assert.equal(await container.getAttribute("data-size"), "xl");
    assert.equal(
      await container.evaluate((el) => getComputedStyle(el).maxWidth),
      "1216px",
    );
    const xl = await container.boundingBox();
    assert(
      xl.width > sm.width + 10,
      `expected xl width ${xl.width} to exceed sm width ${sm.width}`,
    );
    await containerRun.page
      .getByRole("radiogroup", { name: "Container width" })
      .getByRole("radio", { name: "Full" })
      .click();
    assert.equal(
      await container.evaluate((el) => getComputedStyle(el).maxWidth),
      "none",
    );
    assert.deepEqual(containerRun.problems, []);
    await containerRun.context.close();
  });

  await test("ButtonGroup attaches on wide screens and separates at 320px", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/button-group",
      prefs: DARK,
    });
    await gotoDemo(page, "button-group", "ButtonGroup");
    const draft = page.getByRole("group", { name: "Draft actions" });
    assert.equal(
      await draft.evaluate((el) => getComputedStyle(el).columnGap),
      "0px",
    );
    const buttons = draft.getByRole("button");
    assert.equal(await buttons.count(), 3);
    assert.equal(
      await buttons
        .nth(0)
        .evaluate((el) => getComputedStyle(el).borderTopLeftRadius),
      "7px",
    );
    assert.equal(
      await buttons
        .nth(1)
        .evaluate((el) => getComputedStyle(el).borderTopLeftRadius),
      "0px",
    );
    assert.equal(
      await buttons
        .nth(2)
        .evaluate((el) => getComputedStyle(el).borderTopRightRadius),
      "7px",
    );
    await buttons.nth(1).click();
    await page
      .getByRole("status")
      .filter({ hasText: "Preview opened." })
      .waitFor();
    await buttons.nth(2).click();
    await page
      .getByRole("status")
      .filter({ hasText: "Draft discarded." })
      .waitFor();
    const share = page.getByRole("group", { name: "Share actions" });
    assert.equal(
      await share.evaluate((el) => getComputedStyle(el).columnGap),
      "6px",
    );
    await share.getByRole("button", { name: "Copy link", exact: true }).click();
    await page
      .getByRole("status")
      .filter({ hasText: "Link copied." })
      .waitFor();
    assert.deepEqual(problems, []);
    await context.close();

    const narrow = await openPage(browser, {
      width: 320,
      hash: "components/button-group",
      prefs: DARK,
    });
    await gotoDemo(narrow.page, "button-group", "ButtonGroup");
    const narrowDraft = narrow.page.getByRole("group", {
      name: "Draft actions",
    });
    assert.equal(
      await narrowDraft.evaluate((el) => getComputedStyle(el).columnGap),
      "6px",
    );
    const narrowButtons = narrowDraft.getByRole("button");
    for (const index of [0, 1, 2]) {
      const button = narrowButtons.nth(index);
      const style = await button.evaluate((el) => ({
        radius: getComputedStyle(el).borderTopLeftRadius,
        margin: getComputedStyle(el).marginInlineStart,
      }));
      assert.equal(style.radius, "7px");
      assert.equal(style.margin, "0px");
    }
    assert.equal((await demoOverflow(narrow.page, "button-group")).overflow, 0);
    assert.deepEqual(narrow.problems, []);
    await narrow.context.close();
  });

  await test("SplitButton menu keyboard support, focus return and loading lockout", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/split-button",
      prefs: DARK,
    });
    await gotoDemo(page, "split-button", "SplitButton");
    const primary = page.getByRole("button", { name: "Deploy production" });
    const toggle = page.getByRole("button", { name: "More deploy actions" });
    assert.equal(await toggle.getAttribute("aria-haspopup"), "menu");
    assert.equal(await toggle.getAttribute("aria-expanded"), "false");
    assert.equal(await toggle.getAttribute("aria-controls"), null);
    await toggle.click();
    const menu = page.getByRole("menu");
    await menu.waitFor();
    assert.equal(await toggle.getAttribute("aria-expanded"), "true");
    assert.equal(
      await toggle.getAttribute("aria-controls"),
      await menu.getAttribute("id"),
    );
    assert.equal(
      await page.evaluate(() => document.activeElement?.textContent?.trim()),
      "Deploy to staging",
    );
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "detached" });
    assert.equal(await toggle.getAttribute("aria-expanded"), "false");
    assert.equal(
      await page.evaluate(() =>
        document.activeElement?.getAttribute("aria-label"),
      ),
      "More deploy actions",
    );
    await toggle.focus();
    await page.keyboard.press("ArrowDown");
    await page.getByRole("menu").waitFor();
    await page.keyboard.press("ArrowDown");
    assert.equal(
      await page.evaluate(() => document.activeElement?.textContent?.trim()),
      "Run migrations first",
    );
    await page.keyboard.press("Enter");
    await page.getByRole("menu").waitFor({ state: "detached" });
    await page
      .getByRole("status")
      .filter({ hasText: "Migrations will run before deploy." })
      .waitFor();
    assert.equal(
      await page.evaluate(() =>
        document.activeElement?.getAttribute("aria-label"),
      ),
      "More deploy actions",
    );
    await toggle.click();
    await page.getByRole("menuitem", { name: "Roll back release" }).click();
    await page.getByRole("menu").waitFor({ state: "detached" });
    await page
      .getByRole("status")
      .filter({ hasText: "Rollback queued." })
      .waitFor();

    await primary.click();
    assert(await primary.isDisabled(), "primary should disable while loading");
    assert.equal(await primary.getAttribute("aria-busy"), "true");
    assert(
      await toggle.isDisabled(),
      "menu toggle should disable while loading",
    );
    await page.evaluate(() => {
      document
        .querySelectorAll(
          '[data-demo="split-button"] .kt-split-button > .kt-btn',
        )
        .forEach((button) => {
          button.click();
          button.click();
        });
    });
    assert.equal(await page.getByRole("menu").count(), 0);
    await page
      .getByRole("status")
      .filter({ hasText: "Deploy production completed." })
      .waitFor({ timeout: 4000 });
    assert.equal(await primary.isDisabled(), false);
    assert.equal(await primary.getAttribute("aria-busy"), null);
    assert.equal(await toggle.isDisabled(), false);
    await page.getByText("1 deployment completed.", { exact: true }).waitFor();
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Accordion handles single, multiple, disabled, keyboard and ARIA wiring", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/accordion",
      prefs: DARK,
    });
    await gotoDemo(page, "accordion", "Accordion");
    const single = page.getByRole("group", { name: "Deployment policy" });
    const access = single.getByRole("button", {
      name: /Who can deploy to production\?/,
    });
    const approval = single.getByRole("button", {
      name: "Do previews need approval?",
    });
    const billing = single.getByRole("button", { name: /Billing controls/ });
    const rollback = single.getByRole("button", {
      name: "How do rollbacks work?",
    });
    assert.equal(await access.getAttribute("aria-expanded"), "true");
    assert.equal(await approval.getAttribute("aria-expanded"), "false");
    assert(await billing.isDisabled());
    assert.equal(await rollback.getAttribute("aria-expanded"), "false");
    assert(
      await access.evaluate((el) => el.closest("h2")?.tagName === "H2"),
      "accordion trigger should sit inside a level-2 heading",
    );
    const accessPanelId = await access.getAttribute("aria-controls");
    const accessPanel = page.locator(`[id="${accessPanelId}"]`);
    assert.equal(await accessPanel.getAttribute("role"), "region");
    assert.equal(
      await accessPanel.getAttribute("aria-labelledby"),
      await access.getAttribute("id"),
    );
    assert(await accessPanel.isVisible());
    const approvalPanelId = await approval.getAttribute("aria-controls");
    const approvalPanel = page.locator(`[id="${approvalPanelId}"]`);
    assert.equal(await approvalPanel.isVisible(), false);

    await approval.click();
    assert.equal(await approval.getAttribute("aria-expanded"), "true");
    assert.equal(await access.getAttribute("aria-expanded"), "false");
    assert(await approvalPanel.isVisible());
    assert.equal(await accessPanel.isVisible(), false);
    await approval.click();
    assert.equal(await approval.getAttribute("aria-expanded"), "false");
    assert.equal(await approvalPanel.isVisible(), false);

    await access.focus();
    await page.keyboard.press("ArrowDown");
    assert.equal(
      await page.evaluate(() => document.activeElement?.textContent?.trim()),
      "Do previews need approval?",
    );
    const accordionRing = await page.evaluate(() => {
      const style = getComputedStyle(document.activeElement);
      return {
        style: style.outlineStyle,
        width: parseFloat(style.outlineWidth),
      };
    });
    assert.equal(accordionRing.style, "solid");
    assert(accordionRing.width >= 2, `outline width ${accordionRing.width}`);
    await page.keyboard.press("ArrowDown");
    assert.equal(
      await page.evaluate(() => document.activeElement?.textContent?.trim()),
      "How do rollbacks work?",
    );
    await page.keyboard.press("ArrowUp");
    assert.equal(
      await page.evaluate(() => document.activeElement?.textContent?.trim()),
      "Do previews need approval?",
    );
    await page.keyboard.press("End");
    assert.equal(
      await page.evaluate(() => document.activeElement?.textContent?.trim()),
      "How do rollbacks work?",
    );
    await page.keyboard.press("Home");
    assert(
      /Who can deploy to production\?/.test(
        await page.evaluate(() => document.activeElement?.textContent?.trim()),
      ),
      "Home should focus the first accordion trigger",
    );
    await page.keyboard.press("Enter");
    assert.equal(await access.getAttribute("aria-expanded"), "true");
    assert(await accessPanel.isVisible());
    assert.equal(
      await page.evaluate(
        () =>
          document.activeElement?.id ===
          document.querySelector(
            '[aria-label="Deployment policy"] .kt-accordion-trigger',
          )?.id,
      ),
      true,
    );
    await page.keyboard.press("Space");
    assert.equal(await access.getAttribute("aria-expanded"), "false");

    const multi = page.getByRole("group", { name: "Notification settings" });
    const retention = multi.getByRole("button", {
      name: "Audit log retention",
    });
    const notifications = multi.getByRole("button", {
      name: "Deployment notifications",
    });
    const archived = multi.getByRole("button", { name: "Archived workspaces" });
    assert.equal(await retention.getAttribute("aria-expanded"), "true");
    assert.equal(await notifications.getAttribute("aria-expanded"), "true");
    assert.equal(await archived.getAttribute("aria-expanded"), "false");
    await archived.click();
    assert.equal(await retention.getAttribute("aria-expanded"), "true");
    assert.equal(await notifications.getAttribute("aria-expanded"), "true");
    assert.equal(await archived.getAttribute("aria-expanded"), "true");
    await retention.click();
    assert.equal(await retention.getAttribute("aria-expanded"), "false");
    assert.equal(await notifications.getAttribute("aria-expanded"), "true");
    assert.equal(await archived.getAttribute("aria-expanded"), "true");
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("SegmentedControl selects by click and keyboard with roving focus", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/segmented-control",
      prefs: DARK,
    });
    await gotoDemo(page, "segmented-control", "SegmentedControl");
    const view = page.getByRole("radiogroup", { name: "Workspace view" });
    const overview = view.getByRole("radio", { name: "Overview" });
    const activity = view.getByRole("radio", { name: "Activity" });
    const settings = view.getByRole("radio", { name: "Settings" });
    assert.equal(await overview.getAttribute("aria-checked"), "true");
    assert.equal(await overview.getAttribute("tabindex"), "0");
    assert.equal(await activity.getAttribute("aria-checked"), "false");
    assert.equal(await activity.getAttribute("tabindex"), "-1");
    await activity.click();
    assert.equal(await overview.getAttribute("aria-checked"), "false");
    assert.equal(await activity.getAttribute("aria-checked"), "true");
    assert.equal(await activity.getAttribute("tabindex"), "0");
    assert.equal(await overview.getAttribute("tabindex"), "-1");
    await page.getByRole("heading", { name: "Activity", level: 3 }).waitFor();
    await page.getByText("Thandi deployed preview-142").waitFor();

    await activity.focus();
    await page.keyboard.press("ArrowRight");
    assert.equal(await settings.getAttribute("aria-checked"), "true");
    assert.equal(
      await page.evaluate(() => document.activeElement?.textContent?.trim()),
      "Settings",
    );
    const radioRing = await page.evaluate(() => {
      const style = getComputedStyle(document.activeElement);
      return {
        style: style.outlineStyle,
        width: parseFloat(style.outlineWidth),
      };
    });
    assert.equal(radioRing.style, "solid");
    assert(radioRing.width >= 2, `outline width ${radioRing.width}`);
    await page.getByRole("heading", { name: "Settings", level: 3 }).waitFor();
    await page.keyboard.press("ArrowRight");
    assert.equal(await overview.getAttribute("aria-checked"), "true");
    assert.equal(
      await page.evaluate(() => document.activeElement?.textContent?.trim()),
      "Overview",
    );
    await page.keyboard.press("ArrowLeft");
    assert.equal(await settings.getAttribute("aria-checked"), "true");
    await page.keyboard.press("Home");
    assert.equal(await overview.getAttribute("aria-checked"), "true");
    await page.keyboard.press("End");
    assert.equal(await settings.getAttribute("aria-checked"), "true");
    assert.equal(await settings.getAttribute("tabindex"), "0");

    const time = page.getByRole("radiogroup", { name: "Time window" });
    const day = time.getByRole("radio", { name: "7 days" });
    const month = time.getByRole("radio", { name: "30 days" });
    const ninety = time.getByRole("radio", { name: "90 days" });
    const dayStart = time.getByRole("radio", { name: "24 h" });
    assert.equal(await day.getAttribute("aria-checked"), "true");
    assert(await ninety.isDisabled());
    await month.click();
    assert.equal(await month.getAttribute("aria-checked"), "true");
    await month.focus();
    await page.keyboard.press("ArrowRight");
    assert.equal(await dayStart.getAttribute("aria-checked"), "true");
    assert.equal(
      await page.evaluate(() => document.activeElement?.textContent?.trim()),
      "24 h",
    );
    await page.keyboard.press("ArrowLeft");
    assert.equal(await month.getAttribute("aria-checked"), "true");
    assert.equal(
      await page.evaluate(() => document.activeElement?.textContent?.trim()),
      "30 days",
    );
    const hiddenIcons = await view
      .locator(".kt-segment-icon")
      .evaluateAll((icons) =>
        icons.map((icon) => icon.getAttribute("aria-hidden")),
      );
    assert(hiddenIcons.every((value) => value === "true"));
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("KeyboardShortcut renders labelled keycaps in both sizes", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/keyboard-shortcut-keycaps",
      prefs: DARK,
    });
    await gotoDemo(page, "keyboard-shortcut-keycaps", "KeyboardShortcut");
    const panel = page.locator('[data-demo="keyboard-shortcut-keycaps"]');
    assert.equal(await panel.locator(".kt-shortcut-key").count(), 9);
    const cases = [
      ["Quick find: Ctrl + K", ["Ctrl", "K"]],
      ["Command palette: Ctrl + Shift + P", ["Ctrl", "Shift", "P"]],
      ["Save draft: Ctrl + S", ["Ctrl", "S"]],
      ["Send message: Enter", ["Enter"]],
      ["Close dialog: Esc", ["Esc"]],
    ];
    for (const [name, keys] of cases) {
      const shortcut = panel.getByRole("img", { name });
      await shortcut.waitFor();
      const rendered = await shortcut
        .locator(".kt-shortcut-key")
        .evaluateAll((items) =>
          items.map((item) => ({ tag: item.tagName, text: item.textContent })),
        );
      assert.deepEqual(
        rendered.map((item) => item.text),
        keys,
        `keys for ${name}`,
      );
      assert(rendered.every((item) => item.tag === "KBD"));
      const sep = shortcut.locator(".kt-shortcut-sep");
      assert.equal(await sep.count(), keys.length - 1);
      if (keys.length > 1) {
        assert.equal(await sep.first().getAttribute("aria-hidden"), "true");
      }
    }
    const keyStyle = await panel
      .locator(".kt-shortcut-key")
      .first()
      .evaluate((el) => {
        const style = getComputedStyle(el);
        return { font: style.fontFamily, size: parseFloat(style.fontSize) };
      });
    assert(keyStyle.font.includes("KTMono"), `mono font ${keyStyle.font}`);
    assert(keyStyle.size >= 11 - TINY);
    const mdHeight = await panel
      .getByRole("img", { name: "Quick find: Ctrl + K" })
      .locator(".kt-shortcut-key")
      .first()
      .evaluate((el) => el.getBoundingClientRect().height);
    const smHeight = await panel
      .getByRole("img", { name: "Save draft: Ctrl + S" })
      .locator(".kt-shortcut-key")
      .first()
      .evaluate((el) => el.getBoundingClientRect().height);
    assert(
      mdHeight > smHeight,
      `expected md key ${mdHeight} > sm key ${smHeight}`,
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Forms expose labels, error focus and accessible password reveal", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/forms",
      prefs: DARK,
    });
    await gotoDemo(page, "forms", "Forms & PasswordField");
    const fieldLabels = await page
      .locator('[data-demo="forms"] .kt-field > label')
      .evaluateAll((labels) =>
        labels.map((label) => ({
          text: label.textContent.trim(),
          weight: getComputedStyle(label).fontWeight,
        })),
      );
    for (const name of [
      "Email",
      "Message",
      "Project name",
      "Demo password",
      "Workspace ID",
    ]) {
      const match = fieldLabels.find((label) => label.text === name);
      assert(match, `missing field label "${name}"`);
      assert.equal(
        match.weight,
        "520",
        `"${name}" should use the shared field label weight`,
      );
    }
    assert.equal(
      await page
        .getByLabel("Message", { exact: true })
        .evaluate((el) => el.tagName),
      "TEXTAREA",
    );
    await page.getByRole("button", { name: /Preview invite/ }).click();
    const email = page.getByLabel("Email", { exact: true });
    assert.equal(await email.getAttribute("aria-invalid"), "true");
    assert(await email.evaluate((el) => el === document.activeElement));
    const describedBy = await email.getAttribute("aria-describedby");
    const note = page.locator(`[id="${describedBy}"]`);
    assert.equal(await note.getAttribute("role"), "alert");
    assert.equal(
      (await note.textContent()).trim(),
      "Enter a valid email address.",
    );
    const invalid = await email.evaluate((el) => {
      const style = getComputedStyle(el);
      return {
        outline: style.outlineStyle,
        border: style.borderColor,
        shadow: style.boxShadow,
      };
    });
    assert.equal(invalid.outline, "none");
    assert.equal(invalid.border, "rgb(243, 152, 145)");
    assert.notEqual(invalid.shadow, "none");
    assert(
      invalid.shadow.includes("rgb(71, 213, 178)"),
      `invalid focus ring should use the accent: ${invalid.shadow}`,
    );
    await email.fill("ops@example.com");
    const valid = await email.evaluate((el) => {
      const style = getComputedStyle(el);
      return {
        outline: style.outlineStyle,
        border: style.borderColor,
        shadow: style.boxShadow,
      };
    });
    assert.equal(valid.outline, "none");
    assert.equal(valid.border, "rgb(71, 213, 178)");
    assert.equal(valid.shadow, "none");

    const password = page.getByLabel("Demo password", { exact: true });
    const show = page.getByRole("button", { name: "Show password" });
    assert.equal(await password.getAttribute("type"), "password");
    assert.equal(
      await show.getAttribute("aria-controls"),
      await password.getAttribute("id"),
    );
    await show.click();
    assert.equal(await password.getAttribute("type"), "text");
    const hide = page.getByRole("button", { name: "Hide password" });
    assert.equal(
      await hide.getAttribute("aria-controls"),
      await password.getAttribute("id"),
    );
    await hide.click();
    assert.equal(await password.getAttribute("type"), "password");

    const toggle = page.getByRole("switch", {
      name: "Send a welcome message",
    });
    const toggleSize = await toggle.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    });
    assert(
      toggleSize.width >= 24 && toggleSize.height >= 24,
      `switch target ${JSON.stringify(toggleSize)}`,
    );
    await toggle.focus();
    await page.keyboard.press("Space");
    assert.equal(await toggle.isChecked(), false);
    const disabledSwitch = await toggle.evaluate((el) => {
      el.disabled = true;
      const style = getComputedStyle(el.closest("label"));
      return { cursor: style.cursor, color: style.color };
    });
    assert.equal(disabledSwitch.cursor, "not-allowed");
    assert.equal(disabledSwitch.color, "rgb(170, 170, 180)");
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Modal focuses, validates, dismisses and restores focus", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/modal",
      prefs: DARK,
    });
    await gotoDemo(page, "modal", "Modal");
    const trigger = page.getByRole("button", { name: /New project/ });
    await trigger.click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    const input = page.getByLabel("Project name", { exact: true });
    assert(await input.evaluate((el) => el === document.activeElement));
    assert.equal(
      await dialog.getAttribute("aria-labelledby"),
      await dialog.locator("h2").getAttribute("id"),
    );
    await dialog.getByRole("button", { name: "Create project" }).click();
    assert.equal(await page.locator("dialog[open]").count(), 1);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    assert(await trigger.evaluate((el) => el === document.activeElement));

    await trigger.click();
    await page.getByRole("dialog").waitFor();
    await page.mouse.click(8, 8);
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    assert(await trigger.evaluate((el) => el === document.activeElement));

    await trigger.click();
    await page.getByRole("dialog").waitFor();
    await page.getByLabel("Project name", { exact: true }).fill("Atlas");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Create project" })
      .click();
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    await page
      .getByRole("status")
      .filter({ hasText: "Project created in preview." })
      .waitFor();
    assert(await trigger.evaluate((el) => el === document.activeElement));
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("AppearanceSettings keeps labels, bounds and persisted defaults coherent", async () => {
    const legacy = {
      mode: "dark",
      accent: "nexus",
      density: "compact",
      uiSize: 14,
      contentSize: 15,
      codeSize: 13,
    };
    const { context, page, problems } = await openPage(browser, {
      hash: "foundations/appearance",
      prefs: legacy,
    });
    const group = page.getByRole("group", { name: "Interface", exact: true });
    await group.waitFor();
    const output = group.locator("output");
    assert.equal((await output.textContent()).trim(), "14 px");
    assert.equal(
      await output.getAttribute("aria-labelledby"),
      await group.locator("span").first().getAttribute("id"),
    );
    const decrease = group.getByRole("button", {
      name: "Decrease interface size",
    });
    const increase = group.getByRole("button", {
      name: "Increase interface size",
    });
    for (let index = 0; index < 3; index += 1) await decrease.click();
    assert.equal((await output.textContent()).trim(), "11 px");
    assert(await decrease.isDisabled());
    await increase.click();
    assert.equal((await output.textContent()).trim(), "12 px");
    await page
      .getByRole("group", { name: "Density" })
      .getByRole("button", { name: "Comfortable", exact: true })
      .click();
    await page.waitForFunction((key) => {
      const stored = JSON.parse(localStorage.getItem(key) ?? "null");
      return (
        stored?.density === "comfortable" &&
        stored?.contrast === "system" &&
        stored?.motion === "system"
      );
    }, KEY);
    await page.getByRole("button", { name: "Reset to defaults" }).click();
    await page.waitForFunction(
      () =>
        document
          .querySelector(".kt-preferences .kt-stepper output")
          ?.textContent.trim() === "14 px",
    );
    assert.equal(
      await page.evaluate(
        () => document.querySelector(".kt-design")?.dataset.accent,
      ),
      "teal",
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Appearance settings keep values legible at 320px and 24px text", async () => {
    const { context, page, problems } = await openPage(browser, {
      width: 320,
      hash: "components/preferences",
      prefs: {
        ...DARK,
        mode: "light",
        accent: "teal",
        uiSize: 24,
        contentSize: 24,
        codeSize: 24,
      },
    });
    await gotoDemo(page, "preferences", "Appearance settings");
    const values = await page
      .locator(
        '[data-demo="preferences"] .kt-preferences button.kt-mode-card, [data-demo="preferences"] .kt-preferences button.kt-accent-swatch, [data-demo="preferences"] .kt-preferences button.kt-segmented-btn',
      )
      .evaluateAll((nodes) =>
        nodes.map((node) => ({
          text: node.textContent.trim(),
          clipped: node.scrollWidth > node.clientWidth + 1,
        })),
      );
    assert(values.length >= 15, `expected preference buttons, got ${values.length}`);
    for (const value of values) {
      assert.equal(value.clipped, false, `${value.text} is clipped`);
    }
    const demo = await demoOverflow(page, "preferences");
    assert(
      demo.overflow <= 1,
      `preferences demo overflows by ${demo.overflow}px`,
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Compact and minimum text sizes keep 24px control targets", async () => {
    const scenarios = [
      {
        label: "compact",
        prefs: { ...DARK, density: "compact" },
      },
      {
        label: "compact-11-light",
        prefs: {
          ...DARK,
          mode: "light",
          accent: "nexus",
          density: "compact",
          uiSize: 11,
          contentSize: 11,
          codeSize: 11,
        },
      },
    ];
    const checks = [
      { id: "button", title: "Button & IconButton" },
      { id: "forms", title: "Forms & PasswordField" },
      { id: "preferences", title: "Appearance settings" },
      ...pages.filter((item) =>
        [
          "stack",
          "grid",
          "container",
          "button-group",
          "split-button",
          "panel",
          "accordion",
          "segmented-control",
        ].includes(item.id),
      ),
    ];
    const failures = [];
    for (const scenario of scenarios) {
      const { context, page, problems } = await openPage(browser, {
        hash: "components/button",
        prefs: scenario.prefs,
      });
      for (const item of checks) {
        await gotoDemo(page, item.id, item.title);
        const small = await page
          .locator(`[data-demo="${item.id}"]`)
          .evaluate((root) =>
            [
              ...root.querySelectorAll(
                'button, input:not([type="hidden"]), select, textarea, a[href], [role="radio"], [role="switch"]',
              ),
            ]
              .filter((el) => el.getClientRects().length)
              .map((el) => {
                const rect = el.getBoundingClientRect();
                return {
                  label: (
                    el.getAttribute("aria-label") ||
                    el.textContent ||
                    el.tagName
                  )
                    .trim()
                    .slice(0, 32),
                  width: rect.width,
                  height: rect.height,
                };
              })
              .filter(
                ({ width, height }) => width < 24 - 0.1 || height < 24 - 0.1,
              ),
          );
        for (const entry of small)
          failures.push(
            `${scenario.label}/${item.id}: ${entry.label} ${entry.width.toFixed(1)}x${entry.height.toFixed(1)}`,
          );
      }
      failures.push(
        ...problems.map((problem) => `${scenario.label}: ${problem}`),
      );
      await context.close();
    }
    assert.deepEqual(failures, []);
  });

  await test("Integration and brand previews expose names and surface-aware marks", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/integrations",
      prefs: DARK,
    });
    await gotoDemo(page, "integrations", "Providers & tools");
    const tiles = page.locator('[data-demo="integrations"] .icon-tile');
    assert.equal(await tiles.count(), 51);
    assert(
      await tiles
        .locator("img")
        .evaluateAll((images) => images.every((image) => image.alt === "")),
    );
    await page.getByLabel("Search providers and tools").fill("deepseek");
    assert.deepEqual(await tiles.allTextContents(), ["deepseek"]);
    await page.getByLabel("Search providers and tools").fill("zzzz");
    await page.getByRole("status").filter({ hasText: "No matches" }).waitFor();
    assert.deepEqual(problems, []);

    await page.goto(`${url}#/components`);
    await page.waitForSelector(".gallery a");
    const search = page.getByLabel("Search components");
    const specimenAlts = async (query, name) => {
      await search.fill(query);
      await page.waitForFunction(
        (expected) =>
          [...document.querySelectorAll(".gallery a")].some(
            (link) => link.textContent.trim() === expected,
          ),
        name,
      );
      return page
        .locator(".specimen")
        .filter({ has: page.locator("a", { hasText: name }) })
        .first()
        .locator(".specimen-stage img")
        .evaluateAll((images) => images.map((image) => image.alt));
    };
    assert.deepEqual(await specimenAlts("Provider icon", "Provider icon"), [
      "Google",
      "DeepSeek",
      "Mistral",
      "Anthropic",
    ]);
    assert.deepEqual(await specimenAlts("Tool icon", "Tool icon"), [
      "Slack",
      "Linear",
      "Gmail",
      "Stripe",
    ]);

    await page.goto(`${url}#/components/brand`);
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "ProductMark",
    );
    await page.waitForSelector('[data-demo="brand"] .kt-mark');
    const stage = page.locator('[data-demo="brand"] .brand-stage');
    assert.equal(await stage.locator(".kt-mark").count(), 4);
    assert.equal(
      await stage.locator(".kt-mark svg").first().getAttribute("aria-label"),
      "Nexus",
    );
    assert(
      await stage
        .locator(".kt-text")
        .evaluateAll((labels) =>
          labels.every((label) => label.getAttribute("aria-hidden") === "true"),
        ),
      "visible brand captions should not repeat the mark names",
    );
    const markColor = () =>
      stage
        .locator(".kt-mark")
        .first()
        .evaluate((el) => getComputedStyle(el).color);
    assert.equal(await markColor(), "rgb(174, 104, 250)");
    await pickOption(
      page,
      page.getByRole("combobox", { name: "Mark surface" }),
      "On light",
    );
    assert.equal(await markColor(), "rgb(112, 50, 188)");
    await pickOption(
      page,
      page.getByRole("combobox", { name: "Mark surface" }),
      "Monochrome",
    );
    assert.equal(await markColor(), "rgb(242, 242, 244)");
    await pickOption(
      page,
      page.getByRole("combobox", { name: "Mark size" }),
      "48 px",
    );
    const markWidth = await stage
      .locator(".kt-mark")
      .first()
      .evaluate((el) => el.getBoundingClientRect().width);
    assert.equal(Math.round(markWidth), 48);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("enlarged text, compact Nexus density and 640/320 widths keep every demo contained", async () => {
    const failures = [];
    const scenarios = [
      {
        label: "320/compact/nexus/enlarged",
        width: 320,
        prefs: {
          mode: "dark",
          accent: "nexus",
          density: "compact",
          uiSize: 20,
          contentSize: 22,
          codeSize: 16,
        },
      },
      {
        label: "640/comfortable/nexus/enlarged",
        width: 640,
        prefs: {
          mode: "light",
          accent: "nexus",
          density: "comfortable",
          uiSize: 18,
          contentSize: 20,
          codeSize: 16,
        },
      },
    ];
    for (const scenario of scenarios) {
      const { context, page, problems } = await openPage(browser, {
        width: scenario.width,
        hash: "components/page",
        prefs: scenario.prefs,
      });
      for (const item of pages) {
        await gotoDemo(page, item.id, item.title);
        const m = await pageMetrics(page);
        const min = await minimumFontSize(page);
        const demo = await demoOverflow(page, item.id);
        const label = `${scenario.label}/${item.id}`;
        if (m.overflow > 0)
          failures.push(`${label}: page overflows by ${m.overflow}px`);
        if (demo.overflow > 1)
          failures.push(`${label}: demo overflows by ${demo.overflow}px`);
        if (!m.headingFits) failures.push(`${label}: heading is cut off`);
        if (m.unreachable.length)
          failures.push(
            `${label}: controls outside viewport ${m.unreachable.join(", ")}`,
          );
        if (m.unnamed.length)
          failures.push(`${label}: unnamed controls ${m.unnamed.join(" | ")}`);
        if (min.min < 11 - TINY)
          failures.push(`${label}: ${min.min}px text ("${min.sample}")`);
      }
      failures.push(...problems);
      await context.close();
    }
    assert.deepEqual(failures, []);
  });
} finally {
  await browser.close();
}

const passed = results.filter(Boolean).length;
console.log(`\n[layout] ${passed}/${results.length} checks passed`);
if (passed !== results.length) process.exit(1);

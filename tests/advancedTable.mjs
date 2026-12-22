// Exercises the advanced DataTable catalogue in the built KasiTek Design Hub:
// client operations, selection and bulk actions, column visibility, density,
// keyboard access, mobile overflow, server pagination, rich states and gallery search.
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
const LIGHT_BG = "rgb(244, 245, 246)";
const DARK_BG = "rgb(20, 20, 22)";
const LIGHT_CANVAS = "rgb(255, 255, 255)";
const DARK_CANVAS = "rgb(28, 28, 31)";
const LIGHT_INK = "rgb(32, 34, 40)";
const DARK_INK = "rgb(242, 242, 244)";
const TINY = 0.05;

const pages = [
  { id: "components/data-grid", title: "Advanced data grid" },
  { id: "components/table-states", title: "Table states" },
  { id: "components/server-table", title: "Server data table" },
];
const previewNames = [
  "Advanced data grid",
  "Table states",
  "Server data table",
];
const widths = [1320, 768, 640, 390, 320];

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
    hash = "components/data-grid",
    prefs = DARK,
  } = {},
) {
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  const problems = [];
  track(page, `${width}/${hash}`, problems);
  await page.addInitScript(
    ([key, value]) => {
      if (sessionStorage.getItem("kt-seeded")) return;
      localStorage.setItem(key, JSON.stringify(value));
      sessionStorage.setItem("kt-seeded", "1");
    },
    [KEY, prefs],
  );
  await page.goto(`${url}#/${hash}`);
  await page.waitForSelector(".kt-design h1");
  await page.evaluate(() => document.fonts.ready);
  return { context, page, problems };
}

async function go(page, id, title) {
  await page.goto(`${url}#/${id}`);
  await page.waitForFunction(
    (expected) => document.querySelector("h1")?.textContent === expected,
    title,
  );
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
        el.classList.contains("visually-hidden") ||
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

async function waitForSummary(page, text) {
  await page.waitForFunction(
    (expected) =>
      document.querySelector(".kt-table-summary")?.textContent === expected,
    text,
  );
}

async function waitForServerIdle(page) {
  await page.waitForFunction(
    () => !document.querySelector(".kt-table-shell[data-loading]"),
  );
}

async function waitForServerRequest(page, action) {
  await action();
  await page.waitForFunction(
    () =>
      Boolean(
        document.querySelector(".kt-table-refresh, .kt-table-skeleton-row"),
      ),
    null,
    { timeout: 2500 },
  );
  await page.waitForFunction(
    () => !document.querySelector(".kt-table-refresh, .kt-table-skeleton-row"),
    null,
    { timeout: 4000 },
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

const browser = await chromium.launch();
try {
  await test("advanced table pages render cleanly at 1320, 768, 640, 390 and 320 px in both themes", async () => {
    const failures = [];
    for (const width of widths) {
      for (const mode of ["dark", "light"]) {
        const { context, page, problems } = await openPage(browser, {
          width,
          hash: "components/data-grid",
          prefs: { ...DARK, mode },
        });
        for (const item of pages) {
          await go(page, item.id, item.title);
          await waitForServerIdle(page);
          const metrics = await pageMetrics(page);
          const min = await minimumFontSize(page);
          const theme = await page.evaluate(() => {
            const design = document.querySelector(".kt-design");
            const cs = getComputedStyle(design);
            const shell = document.querySelector(".kt-table-shell");
            const scroll = document.querySelector(".kt-table-scroll");
            return {
              mode: design.dataset.mode,
              color: cs.color,
              hub: getComputedStyle(document.querySelector(".hub"))
                .backgroundColor,
              scrollOverflow: scroll
                ? scroll.scrollWidth - scroll.clientWidth
                : 0,
              hasShell: Boolean(shell),
            };
          });
          const label = `${width}/${mode}/${item.id}`;
          if (metrics.overflow > 0)
            failures.push(`${label}: page overflows by ${metrics.overflow}px`);
          if (!metrics.headingFits)
            failures.push(`${label}: heading is cut off`);
          if (metrics.unreachable.length)
            failures.push(
              `${label}: controls outside viewport ${metrics.unreachable.join(", ")}`,
            );
          if (metrics.unnamed.length)
            failures.push(
              `${label}: unnamed controls ${metrics.unnamed.join(" | ")}`,
            );
          if (min.min < 11 - TINY)
            failures.push(`${label}: ${min.min}px text ("${min.sample}")`);
          if (theme.mode !== mode)
            failures.push(`${label}: wrong mode ${theme.mode}`);
          if (!theme.hasShell)
            failures.push(`${label}: missing DataTable shell`);
          if (width === 320 && item.id === "components/data-grid") {
            if (theme.scrollOverflow <= 0)
              failures.push(
                `${label}: wide table should scroll inside its region, not the page`,
              );
          }
          const expectedHub =
            width <= 800
              ? mode === "dark"
                ? DARK_CANVAS
                : LIGHT_CANVAS
              : mode === "dark"
                ? DARK_BG
                : LIGHT_BG;
          if (theme.hub !== expectedHub)
            failures.push(`${label}: wrong hub background ${theme.hub}`);
          if (theme.color !== (mode === "dark" ? DARK_INK : LIGHT_INK))
            failures.push(`${label}: wrong ink colour ${theme.color}`);
        }
        await context.close();
        failures.push(...problems);
      }
    }
    assert.deepEqual(failures, []);
  });

  await test("table.css stays token-based and scoped to .kt-* selectors", async () => {
    const { readFileSync } = await import("node:fs");
    const css = readFileSync(
      resolve(root, "packages/design/src/table.css"),
      "utf8",
    );
    assert(
      !/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i.test(css),
      "table.css should use design tokens rather than raw colour literals",
    );
    const clean = css
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/@(?:media|supports|container)[^{]*\{/g, "");
    const selectors = [...clean.matchAll(/([^{}]+)\{/g)]
      .flatMap((match) => {
        const parts = [];
        let depth = 0;
        let start = 0;
        for (let index = 0; index < match[1].length; index += 1) {
          const char = match[1][index];
          if (char === "(") depth += 1;
          else if (char === ")") depth -= 1;
          else if (char === "," && depth === 0) {
            parts.push(match[1].slice(start, index));
            start = index + 1;
          }
        }
        parts.push(match[1].slice(start));
        return parts;
      })
      .map((selector) => selector.trim())
      .filter(Boolean);
    const leaks = selectors.filter(
      (selector) => !selector.split(/\s+/)[0].includes(".kt-"),
    );
    assert.deepEqual(leaks, [], "every table selector must start with .kt-*");
  });

  await test("table footer, toolbar and targets hold up at 11px compact and 24px enlarged text", async () => {
    const compact = await openPage(browser, {
      width: 320,
      hash: "components/data-grid",
      prefs: {
        ...DARK,
        mode: "light",
        density: "compact",
        uiSize: 11,
        contentSize: 11,
        codeSize: 11,
      },
    });
    await compact.page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "Advanced data grid",
    );
    await waitForSummary(compact.page, "Showing 1–6 of 42");
    const compactIssues = await compact.page.evaluate(() => {
      const issues = [];
      const check = (el, label) => {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return;
        if (rect.width < 23.5 || rect.height < 23.5) {
          issues.push(
            `${label} ${(el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 24)} ${rect.width.toFixed(1)}x${rect.height.toFixed(1)}`,
          );
        }
      };
      for (const el of document.querySelectorAll(
        ".kt-table-shell button, .kt-table-shell select, .kt-table-shell input",
      )) {
        if (el.type === "checkbox") continue;
        check(el, "control");
      }
      for (const el of document.querySelectorAll(".kt-table-check")) {
        check(el, "checkbox target");
      }
      return issues;
    });
    assert.deepEqual(compactIssues, []);
    const pagesizeLabel = await compact.page
      .locator(".kt-table-pagesize > span")
      .evaluate((el) => ({
        height: el.getBoundingClientRect().height,
        lineHeight: parseFloat(getComputedStyle(el).lineHeight),
        whiteSpace: getComputedStyle(el).whiteSpace,
      }));
    assert(
      pagesizeLabel.height <= pagesizeLabel.lineHeight * 1.5,
      "Rows per page label should stay on one line",
    );
    assert.equal(pagesizeLabel.whiteSpace, "nowrap");

    await compact.page.getByLabel("Search evaluation runs").fill("checkout");
    const clear = await compact.page
      .getByRole("button", { name: "Clear search" })
      .boundingBox();
    assert(clear.width >= 23.5 && clear.height >= 23.5, "clear search target");
    await compact.page.getByRole("button", { name: "Columns" }).click();
    const fullColumns = compact.page.getByRole("dialog", {
      name: "Visible columns",
    });
    await fullColumns.waitFor();
    await compact.page.waitForTimeout(180);
    const popoverReport = await fullColumns.evaluate((dialog) => {
      const rect = dialog.getBoundingClientRect();
      const small = [];
      for (const button of dialog.querySelectorAll("button")) {
        const box = button.getBoundingClientRect();
        if (box.height < 23.5 || box.width < 23.5) {
          small.push(`${button.textContent.trim()} ${box.height}`);
        }
      }
      for (const label of dialog.querySelectorAll(".kt-checkbox")) {
        const box = label.getBoundingClientRect();
        if (box.height < 23.5 || box.width < 23.5) {
          small.push(`label ${label.textContent.trim()} ${box.height}`);
        }
      }
      return { small, fits: rect.left >= 0 && rect.right <= innerWidth + 0.5 };
    });
    assert.deepEqual(popoverReport.small, []);
    assert(popoverReport.fits, "columns popover should stay inside 320px");
    assert.deepEqual(compact.problems, []);
    await compact.context.close();

    const enlarged = await openPage(browser, {
      width: 320,
      hash: "components/data-grid",
      prefs: {
        ...DARK,
        mode: "light",
        density: "compact",
        uiSize: 24,
        contentSize: 24,
        codeSize: 20,
      },
    });
    await enlarged.page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "Advanced data grid",
    );
    await waitForSummary(enlarged.page, "Showing 1–6 of 42");
    const enlargedReport = await enlarged.page.evaluate(() => {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      const clipped = [];
      for (const select of document.querySelectorAll(
        ".kt-table-shell select",
      )) {
        const style = getComputedStyle(select);
        context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const text = select.selectedOptions[0]?.textContent ?? "";
        const needed = context.measureText(text).width;
        const width = select.getBoundingClientRect().width;
        if (width < needed + 12) {
          clipped.push(
            `${text}: ${width.toFixed(1)} < ${(needed + 12).toFixed(1)}`,
          );
        }
      }
      const pagesize = document.querySelector(".kt-table-pagesize > span");
      const labelHeight = pagesize.getBoundingClientRect().height;
      const lineHeight = parseFloat(getComputedStyle(pagesize).lineHeight);
      return {
        clipped,
        labelWraps: labelHeight > lineHeight * 1.5,
        overflow:
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      };
    });
    assert.deepEqual(enlargedReport.clipped, []);
    assert.equal(enlargedReport.labelWraps, false);
    assert.equal(enlargedReport.overflow, 0);
    assert.deepEqual(enlarged.problems, []);
    await enlarged.context.close();
  });

  await test("client table supports search, filters, sort and empty state", async () => {
    const { context, page, problems } = await openPage(browser);
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "Advanced data grid",
    );
    const table = page.getByRole("table", { name: "Evaluation runs" });
    await waitForSummary(page, "Showing 1–6 of 42");
    assert.equal(await table.locator("tbody tr").count(), 6);

    const search = page.getByLabel("Search evaluation runs");
    await search.fill("checkout");
    await waitForSummary(page, "Showing 1–6 of 6");
    assert.equal(await table.locator("tbody tr").count(), 6);
    for (const text of await table.locator("tbody tr").allInnerTexts()) {
      assert(
        text.includes("Checkout"),
        "search should filter to Checkout runs",
      );
    }
    await page.getByRole("button", { name: "Clear search" }).click();
    assert.equal(await search.inputValue(), "");
    await waitForSummary(page, "Showing 1–6 of 42");

    await search.fill("no-such-run-xyz");
    await waitForSummary(page, "No rows");
    assert(
      (await table.locator(".kt-empty").innerText()).includes(
        "No matching runs",
      ),
    );
    assert(
      await page
        .getByRole("checkbox", { name: "Select all visible runs" })
        .isDisabled(),
    );
    assert(await page.getByRole("button", { name: "Next page" }).isDisabled());
    await page.getByRole("button", { name: "Clear search" }).click();
    await waitForSummary(page, "Showing 1–6 of 42");

    const status = page.getByLabel("Status", { exact: true });
    const environment = page.getByLabel("Environment", { exact: true });
    await status.selectOption("Failed");
    await waitForSummary(page, "Showing 1–6 of 7");
    for (const text of await table.locator("tbody tr").allInnerTexts()) {
      assert(
        text.includes("Failed"),
        "status filter should keep only Failed runs",
      );
    }
    await environment.selectOption("Production");
    await waitForSummary(page, "Showing 1–3 of 3");
    assert.equal(await table.locator("tbody tr").count(), 3);
    for (const text of await table.locator("tbody tr").allInnerTexts()) {
      assert(text.includes("Failed") && text.includes("Production"));
    }
    await status.selectOption("");
    await environment.selectOption("");
    await waitForSummary(page, "Showing 1–6 of 42");

    const scoreHeader = page.getByRole("columnheader", { name: "Score" });
    await page.getByRole("button", { name: "Score" }).click();
    assert.equal(await scoreHeader.getAttribute("aria-sort"), "ascending");
    const ascending = await table
      .locator("tbody tr td:nth-child(6)")
      .allInnerTexts();
    const ascValues = ascending.map((value) => parseInt(value, 10));
    assert.deepEqual(
      ascValues,
      [...ascValues].sort((a, b) => a - b),
    );
    await page.getByRole("button", { name: "Score" }).click();
    assert.equal(await scoreHeader.getAttribute("aria-sort"), "descending");
    const descending = await table
      .locator("tbody tr td:nth-child(6)")
      .allInnerTexts();
    const descValues = descending.map((value) => parseInt(value, 10));
    assert.deepEqual(
      descValues,
      [...descValues].sort((a, b) => b - a),
    );

    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("client table supports controlled columns, density and keyboard shortcuts", async () => {
    const { context, page, problems } = await openPage(browser);
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "Advanced data grid",
    );
    const table = page.getByRole("table", { name: "Evaluation runs" });
    await waitForSummary(page, "Showing 1–6 of 42");
    assert.equal(
      await table.getByRole("columnheader", { name: "Owner" }).count(),
      0,
    );
    assert.equal(
      await table.getByRole("columnheader", { name: "Duration" }).count(),
      0,
    );

    const columnsButton = page.getByRole("button", { name: "Columns" });
    await columnsButton.click();
    let dialog = page.getByRole("dialog", { name: "Visible columns" });
    await dialog.waitFor();
    assert((await dialog.innerText()).includes("6 of 8 shown"));
    assert(
      await dialog.getByRole("checkbox", { name: /Run/ }).isDisabled(),
      "Run column should be fixed",
    );
    const ownerToggle = dialog.getByRole("checkbox", { name: "Owner" });
    assert.equal(await ownerToggle.isChecked(), false);
    await ownerToggle.click();
    assert.equal(await ownerToggle.isChecked(), true);
    assert((await dialog.innerText()).includes("7 of 8 shown"));
    await dialog.getByRole("button", { name: "Done" }).click();
    assert.equal(await dialog.count(), 0);
    assert.equal(
      await table.getByRole("columnheader", { name: "Owner" }).count(),
      1,
    );

    await columnsButton.click();
    dialog = page.getByRole("dialog", { name: "Visible columns" });
    await dialog.waitFor();
    await dialog.getByRole("button", { name: "Show all" }).click();
    assert((await dialog.innerText()).includes("8 of 8 shown"));
    await dialog.getByRole("button", { name: "Done" }).click();
    assert.equal(
      await table.getByRole("columnheader", { name: "Duration" }).count(),
      1,
    );

    await columnsButton.click();
    dialog = page.getByRole("dialog", { name: "Visible columns" });
    await dialog.waitFor();
    await dialog.getByRole("checkbox", { name: "Owner" }).click();
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    assert.equal(
      await columnsButton.evaluate((el) => el === document.activeElement),
      true,
      "closing the columns popover should restore trigger focus",
    );
    assert.equal(
      await table.getByRole("columnheader", { name: "Owner" }).count(),
      0,
    );

    const cellBefore = await table
      .locator("tbody tr td")
      .nth(2)
      .evaluate((el) => parseFloat(getComputedStyle(el).paddingTop));
    const density = page.getByLabel("Density", { exact: true });
    await density.selectOption("compact");
    assert.equal(
      await page
        .locator(".kt-table-shell")
        .first()
        .getAttribute("data-density"),
      "compact",
    );
    const cellAfter = await table
      .locator("tbody tr td")
      .nth(2)
      .evaluate((el) => parseFloat(getComputedStyle(el).paddingTop));
    assert(cellAfter < cellBefore, "compact density should reduce row padding");
    await density.selectOption("comfortable");
    assert.equal(
      await page
        .locator(".kt-table-shell")
        .first()
        .getAttribute("data-density"),
      "comfortable",
    );

    const region = page.getByRole("region", { name: "Evaluation runs" });
    await region.focus();
    await page.keyboard.press("/");
    const search = page.getByLabel("Search evaluation runs");
    assert.equal(
      await search.evaluate((el) => el === document.activeElement),
      true,
      "/ should focus the search field",
    );
    await page.keyboard.type("checkout");
    await waitForSummary(page, "Showing 1–6 of 6");
    await page.keyboard.press("Escape");
    assert.equal(await search.inputValue(), "");
    await waitForSummary(page, "Showing 1–6 of 42");

    const suiteButton = page.getByRole("button", { name: "Suite" });
    await suiteButton.focus();
    await page.keyboard.press("Enter");
    assert.equal(
      await page
        .getByRole("columnheader", { name: "Suite" })
        .getAttribute("aria-sort"),
      "ascending",
    );
    await page.keyboard.press("Enter");
    assert.equal(
      await page
        .getByRole("columnheader", { name: "Suite" })
        .getAttribute("aria-sort"),
      "descending",
    );

    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("client table supports selection, range, bulk actions and client pagination", async () => {
    const { context, page, problems } = await openPage(browser);
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "Advanced data grid",
    );
    const table = page.getByRole("table", { name: "Evaluation runs" });
    await waitForSummary(page, "Showing 1–6 of 42");
    assert.equal(
      (await table.locator("tbody tr").first().innerText()).includes("EV-1042"),
      true,
    );

    await page.getByRole("button", { name: "Next page" }).click();
    await waitForSummary(page, "Showing 7–12 of 42");
    assert(
      (await table.locator("tbody tr").first().innerText()).includes("EV-1048"),
    );
    await page.getByRole("button", { name: "Page 3" }).click();
    await waitForSummary(page, "Showing 13–18 of 42");
    assert(
      (await table.locator("tbody tr").first().innerText()).includes("EV-1054"),
    );
    await page.getByLabel("Rows per page").selectOption("10");
    await waitForSummary(page, "Showing 1–10 of 42");
    assert.equal(await table.locator("tbody tr").count(), 10);
    assert(
      await page.getByRole("button", { name: "Previous page" }).isDisabled(),
    );
    await page.getByRole("button", { name: "Next page" }).click();
    await waitForSummary(page, "Showing 11–20 of 42");
    await page.getByLabel("Rows per page").selectOption("6");
    await waitForSummary(page, "Showing 1–6 of 42");

    const selectAll = page.getByRole("checkbox", {
      name: "Select all visible runs",
    });
    const first = page.getByRole("checkbox", { name: "Select EV-1042" });
    const third = page.getByRole("checkbox", { name: "Select EV-1044" });
    await first.click();
    await page
      .getByRole("region", { name: "Evaluation run bulk actions" })
      .waitFor();
    assert(
      (await page.locator(".kt-table-bulk-count").innerText()) === "1 selected",
    );
    assert(
      await selectAll.evaluate((el) => el.indeterminate === true),
      "select all should be indeterminate after one row is selected",
    );
    await third.click({ modifiers: ["Shift"] });
    assert(
      (await page.locator(".kt-table-bulk-count").innerText()) === "3 selected",
    );
    await page.getByRole("button", { name: "Clear selection" }).click();
    assert.equal(
      await page
        .getByRole("region", { name: "Evaluation run bulk actions" })
        .count(),
      0,
    );
    assert.equal(await first.isChecked(), false);

    const checkTargets = page.locator(".kt-table-check");
    await checkTargets.nth(1).click({ position: { x: 2, y: 2 } });
    assert(
      (await page.locator(".kt-table-bulk-count").innerText()) === "1 selected",
      "clicking the checkbox padding should select the row",
    );
    await checkTargets.nth(3).click({
      position: { x: 2, y: 2 },
      modifiers: ["Shift"],
    });
    assert(
      (await page.locator(".kt-table-bulk-count").innerText()) === "3 selected",
      "Shift-clicking the checkbox padding should select a range",
    );
    await page.getByRole("button", { name: "Clear selection" }).click();

    await selectAll.click();
    assert(
      (await page.locator(".kt-table-bulk-count").innerText()) === "6 selected",
    );
    await page.getByRole("button", { name: "Mark reviewed" }).click();
    await page
      .getByRole("status")
      .filter({ hasText: "Marked 6 runs reviewed." })
      .waitFor();
    assert.equal(
      await page
        .getByRole("region", { name: "Evaluation run bulk actions" })
        .count(),
      0,
    );
    assert.equal(await table.getByText("Reviewed").count(), 6);

    await page.getByRole("checkbox", { name: "Select EV-1042" }).click();
    await page.getByRole("button", { name: "Archive" }).click();
    await page
      .getByRole("status")
      .filter({ hasText: "Archived 1 run." })
      .waitFor();
    await waitForSummary(page, "Showing 1–6 of 41");
    assert.equal(
      await table.getByRole("checkbox", { name: "Select EV-1042" }).count(),
      0,
    );
    assert((await table.locator("tbody").innerText()).includes("EV-1043"));
    assert((await page.locator("article").innerText()).includes("41 total"));

    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("table states show skeleton, refresh progress, empty, error, partial failure and retry", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/table-states",
    });
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "Table states",
    );
    const table = page.getByRole("table", {
      name: "Sample evaluation runs",
    });
    assert.equal(await table.locator("tbody tr").count(), 5);

    await page.getByRole("button", { name: "Loading" }).click();
    assert.equal(await page.locator(".kt-table-skeleton-row").count(), 4);
    assert.equal(
      await page
        .getByRole("region", { name: "Sample evaluation runs" })
        .getAttribute("aria-busy"),
      "true",
    );
    assert.equal(
      await page
        .getByRole("button", { name: "Loading" })
        .getAttribute("aria-pressed"),
      "true",
    );

    await page.getByRole("button", { name: "Refreshing" }).click();
    assert.equal(await table.locator("tbody tr").count(), 5);
    assert.equal(
      await page
        .getByRole("progressbar", { name: "Refreshing table data" })
        .count(),
      1,
    );

    await page.getByRole("button", { name: "Empty" }).click();
    assert(
      (await table.locator(".kt-empty").innerText()).includes(
        "No runs in this view",
      ),
    );
    assert.equal(await table.locator("tbody tr").count(), 1);

    await page.getByRole("button", { name: "Error" }).click();
    const alert = page.getByRole("alert");
    await alert.waitFor();
    assert((await alert.innerText()).includes("Could not load runs"));
    assert((await alert.innerText()).includes("RUNS_500"));
    assert.equal(
      await page.getByRole("table", { name: "Sample evaluation runs" }).count(),
      0,
    );
    await alert.getByRole("button", { name: "Retry" }).click();
    await page.getByRole("table", { name: "Sample evaluation runs" }).waitFor();
    assert.equal(await table.locator("tbody tr").count(), 5);
    assert.equal(await page.getByRole("alert").count(), 0);

    await page.getByRole("button", { name: "Partial failure" }).click();
    const partial = page.locator(".kt-table-partial");
    await partial.waitFor();
    assert((await partial.innerText()).includes("2 runs were omitted"));
    assert((await partial.innerText()).includes("RUN-4A19"));
    assert.equal(await table.locator("tbody tr").count(), 5);
    await partial.getByRole("button", { name: "Retry" }).click();
    await partial.waitFor({ state: "detached" });
    assert.equal(await table.locator("tbody tr").count(), 5);

    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("server table paginates, searches, filters, sorts and recovers from failures", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/server-table",
    });
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "Server data table",
    );
    await waitForServerIdle(page);
    await waitForSummary(page, "Showing 1–6 of 72");
    let table = page.getByRole("table", { name: "Audit events" });
    assert.equal(await table.locator("tbody tr").count(), 6);
    const firstPage = await table.locator("tbody tr").first().innerText();
    assert(firstPage.includes("AUD-"));

    await waitForServerRequest(page, async () => {
      await page.getByRole("button", { name: "Next page" }).click();
    });
    await waitForSummary(page, "Showing 7–12 of 72");
    const secondPage = await table.locator("tbody tr").first().innerText();
    assert.notEqual(firstPage, secondPage);

    const search = page.getByLabel("Search audit events");
    await search.fill("security");
    await waitForServerRequest(page, async () => {});
    await page.waitForFunction(() => {
      const summary =
        document.querySelector(".kt-table-summary")?.textContent ?? "";
      return (
        /^Showing 1–6 of \d+$/.test(summary) && !summary.endsWith(" of 72")
      );
    });
    const securityTotal = Number(
      (await page.locator(".kt-table-summary").innerText()).split(" of ")[1],
    );
    assert(securityTotal > 0 && securityTotal < 72);
    for (const text of await table.locator("tbody tr").allInnerTexts()) {
      assert(/security/i.test(text), "server search should filter by team");
    }
    await waitForServerRequest(page, async () => {
      await page.getByRole("button", { name: "Clear search" }).click();
    });
    await page.waitForFunction(() =>
      (document.querySelector(".kt-table-summary")?.textContent ?? "").endsWith(
        " of 72",
      ),
    );
    await waitForSummary(page, "Showing 1–6 of 72");

    const severity = page.getByLabel("Severity", { exact: true });
    await waitForServerRequest(page, async () => {
      await severity.selectOption("Critical");
    });
    await waitForSummary(page, "Showing 1–6 of 9");
    for (const text of await table.locator("tbody tr").allInnerTexts()) {
      assert(text.includes("Critical"));
    }
    await waitForServerRequest(page, async () => {
      await severity.selectOption("");
    });
    await waitForSummary(page, "Showing 1–6 of 72");

    await page.getByRole("button", { name: "Latency" }).click();
    await page.locator(".kt-table-refresh").waitFor({ timeout: 2500 });
    await page.locator(".kt-table-refresh").waitFor({
      state: "detached",
      timeout: 4000,
    });
    assert.equal(
      await page
        .getByRole("columnheader", { name: "Latency" })
        .getAttribute("aria-sort"),
      "ascending",
    );
    const latencyCells = await table
      .locator("tbody tr td:nth-child(5)")
      .allInnerTexts();
    const latencies = latencyCells.map((value) => parseInt(value, 10));
    assert.deepEqual(
      latencies,
      [...latencies].sort((a, b) => a - b),
    );

    await page.getByLabel("Rows per page").selectOption("12");
    await waitForServerRequest(page, async () => {});
    await waitForSummary(page, "Showing 1–12 of 72");
    assert.equal(await table.locator("tbody tr").count(), 12);
    await waitForServerRequest(page, async () => {
      await page.getByLabel("Rows per page").selectOption("6");
    });
    await waitForSummary(page, "Showing 1–6 of 72");

    await waitForServerRequest(page, async () => {
      await page
        .getByRole("button", { name: "Simulate partial failure" })
        .click();
    });
    const partial = page.locator(".kt-table-partial");
    await partial.waitFor();
    assert((await partial.innerText()).includes("could not be loaded"));
    assert((await partial.innerText()).includes("AUD-7F3A"));
    assert((await partial.innerText()).includes("omitted"));
    assert.equal(await table.locator("tbody tr").count(), 4);
    await waitForSummary(page, "Showing 1–4 of 72");
    await waitForServerRequest(page, async () => {
      await partial.getByRole("button", { name: "Retry" }).click();
    });
    await partial.waitFor({ state: "detached" });
    await waitForSummary(page, "Showing 1–6 of 72");
    assert.equal(await table.locator("tbody tr").count(), 6);

    await page.getByRole("button", { name: "Simulate full error" }).click();
    const alert = page.getByRole("alert");
    await alert.waitFor();
    assert((await alert.innerText()).includes("Audit log request failed"));
    assert((await alert.innerText()).includes("AUDIT_503"));
    assert.equal(
      await page.getByRole("table", { name: "Audit events" }).count(),
      0,
    );
    await alert.getByRole("button", { name: "Retry" }).click();
    await page.getByRole("table", { name: "Audit events" }).waitFor();
    await waitForServerIdle(page);
    table = page.getByRole("table", { name: "Audit events" });
    await waitForSummary(page, "Showing 1–6 of 72");
    assert.equal(await table.locator("tbody tr").count(), 6);
    assert.equal(await page.getByRole("alert").count(), 0);

    await search.fill("no-such-audit-event");
    await waitForServerRequest(page, async () => {});
    await page.waitForFunction(
      () =>
        document.querySelector(".kt-table-summary")?.textContent === "No rows",
    );
    assert(
      (await table.locator(".kt-empty").innerText()).includes(
        "No audit events match",
      ),
    );
    await waitForServerRequest(page, async () => {
      await page.getByRole("button", { name: "Reset filters" }).click();
    });
    await waitForSummary(page, "Showing 1–6 of 72");
    assert.equal(await search.inputValue(), "");
    assert.equal(await table.locator("tbody tr").count(), 6);

    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("gallery lists and searches the distinct advanced table previews", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components",
    });
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "All components",
    );
    const links = page.locator(".gallery a");
    const targets = await links.evaluateAll((items) =>
      items.map((a) => a.hash),
    );
    for (const item of pages) {
      assert(
        targets.includes(`#/${item.id}`),
        `missing gallery link for ${item.id}`,
      );
    }
    const names = (await links.allInnerTexts()).map((text) => text.trim());
    for (const name of previewNames) {
      assert.equal(
        names.filter((value) => value === name).length,
        1,
        `expected one preview named ${name}`,
      );
    }
    const search = page.getByLabel("Search components");
    await search.fill("bulk actions");
    assert(
      (await links.allInnerTexts())
        .map((text) => text.trim())
        .includes("Advanced data grid"),
    );
    await search.fill("Table states");
    assert.deepEqual(
      (await links.allInnerTexts()).map((text) => text.trim()),
      ["Table states"],
    );
    await search.fill("Server data table");
    assert.deepEqual(
      (await links.allInnerTexts()).map((text) => text.trim()),
      ["Server data table"],
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("legacy DataTable page keeps its API, sort and empty state", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/table",
    });
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "DataTable",
    );
    await page.getByRole("button", { name: "Runs" }).click();
    assert.deepEqual(
      await page
        .getByRole("table", { name: "Products" })
        .locator("tbody tr td:first-child")
        .allInnerTexts(),
      ["Ripple", "Vessel", "Spectra", "Nexus"],
    );
    await page.getByLabel("Search products").fill("zzz");
    assert.equal(await page.locator(".kt-empty").innerText(), "No results");
    assert.deepEqual(problems, []);
    await context.close();
  });
} finally {
  await browser.close();
}

const passed = results.filter(Boolean).length;
console.log(`\n[advancedTable] ${passed}/${results.length} checks passed`);
if (passed !== results.length) process.exit(1);

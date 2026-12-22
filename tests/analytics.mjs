// Exercises the analytics and execution views in the built design hub:
// multi-series charts, equivalent tables, execution trace/log and streamed chat.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const siteFile = process.env.KT_ANALYTICS_SITE
  ? resolve(process.env.KT_ANALYTICS_SITE)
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

const pages = [
  {
    id: "multi-series-chart",
    title: "MultiSeriesChart",
    exportPath: "@kasitek-labs/design/charts",
    tile: "Multi-series chart",
  },
  {
    id: "chart-data-table",
    title: "ChartDataTable",
    exportPath: "@kasitek-labs/design/charts",
    tile: "Chart data table",
  },
  {
    id: "execution-trace",
    title: "ExecutionTrace",
    exportPath: "@kasitek-labs/design/chat",
    tile: "Execution trace",
  },
  {
    id: "execution-log",
    title: "ExecutionLog",
    exportPath: "@kasitek-labs/design/chat",
    tile: "Execution log",
  },
  {
    id: "streamed-response",
    title: "Streamed response",
    exportPath: "@kasitek-labs/design/chat",
    tile: "Streamed response",
  },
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
  {
    width = 1320,
    height = 900,
    hash = "multi-series-chart",
    prefs = DARK,
    permissions,
    hasTouch = false,
  } = {},
) {
  const context = await browser.newContext({
    viewport: { width, height },
    permissions,
    hasTouch,
  });
  const page = await context.newPage();
  const problems = [];
  track(page, `${width}/${hash}`, problems);
  await page.addInitScript(
    ([key, value]) => {
      if (sessionStorage.getItem("kt-analytics-seeded")) return;
      localStorage.setItem(key, JSON.stringify(value));
      sessionStorage.setItem("kt-analytics-seeded", "1");
    },
    [KEY, prefs],
  );
  await page.goto(`${url}#/${hash}`);
  await page.waitForSelector(".kt-design h1");
  await page.evaluate(() => document.fonts.ready);
  return { context, page, problems };
}

async function openComponent(page, id, title) {
  await page.goto(`${url}#/components/${id}`);
  await page.waitForFunction(
    (expected) =>
      document.querySelector(".kt-design h1")?.textContent === expected,
    title,
  );
  await page.evaluate(() => document.fonts.ready);
}

async function pickOption(page, trigger, option) {
  await trigger.click();
  await page.getByRole("option", { name: option, exact: true }).click();
  await page.waitForFunction(() => !document.querySelector('[role="listbox"]'));
}

async function waitStatus(rootLocator, text) {
  await rootLocator
    .locator('.kt-visually-hidden[role="status"]')
    .filter({ hasText: text })
    .first()
    .waitFor();
}

function activeInfo(page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    return {
      tag: el?.tagName ?? "",
      cls: String(el?.className ?? ""),
      label: el?.getAttribute("aria-label") ?? "",
      text: (el?.textContent ?? "").trim().slice(0, 80),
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
    const exportPath = document.querySelector(".export-pill")?.textContent;
    const svgs = [...document.querySelectorAll(".kt-chart-svg")].map((svg) => {
      const rect = svg.getBoundingClientRect();
      const frame = svg.closest(".kt-chart");
      const bounds = frame?.getBoundingClientRect();
      return {
        width: Math.round(rect.width * 10) / 10,
        height: Math.round(rect.height * 10) / 10,
        viewBox: svg.getAttribute("viewBox"),
        within:
          !!bounds &&
          rect.left >= bounds.left - 0.5 &&
          rect.right <= bounds.right + 0.5 &&
          rect.top >= bounds.top - 0.5 &&
          rect.bottom <= bounds.bottom + 0.5,
      };
    });
    return {
      overflow: document.documentElement.scrollWidth - width,
      unreachable,
      unnamed,
      headingFits: !heading || heading.right <= width + 0.5,
      exportPath: exportPath?.trim(),
      svgs,
    };
  });
}

function scopedSelectors(css) {
  const clean = css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/@font-face\s*\{[^}]*\}/g, "")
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
      String(error.stack || error.message)
        .split("\n")
        .slice(0, 10)
        .map((line) => "       " + line)
        .join("\n"),
    );
  }
}

const browser = await chromium.launch();
try {
  await test("analytics sources keep CSS scoped and import public package entries", async () => {
    for (const file of ["charts.css", "conversation.css"]) {
      const css = readFileSync(
        resolve(root, "packages/design/src", file),
        "utf8",
      );
      assert(!/@import\b/.test(css), `${file} should not use @import`);
      assert(!/:root\b/.test(css), `${file} should not declare :root rules`);
      const selectors = scopedSelectors(css);
      const leaks = selectors.filter(
        (selector) => !selector.split(/\s+/)[0].includes(".kt-"),
      );
      assert.deepEqual(leaks, [], `${file}: selectors leak outside .kt-*`);
    }
    const analytics = readFileSync(
      resolve(root, "apps/site/src/analytics.tsx"),
      "utf8",
    );
    assert.match(analytics, /from "@kasitek-labs\/design\/charts"/);
    assert.match(analytics, /from "@kasitek-labs\/design\/chat"/);
    assert.match(analytics, /export const analyticsSpecs: ComponentSpec\[\]/);
    assert(
      !/packages\/design\/src|\.\.\/\.\.\//.test(analytics),
      "analytics examples must use public exports, not source imports",
    );
    const charts = readFileSync(
      resolve(root, "packages/design/src/charts.tsx"),
      "utf8",
    );
    const imports = [...charts.matchAll(/from\s+["']([^"']+)["']/g)].map(
      (match) => match[1],
    );
    assert.deepEqual(imports, ["react"], "charts.tsx imports only react");
  });

  await test("gallery tiles are searchable for every new analytics component", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components",
    });
    await page.waitForFunction(
      () =>
        document.querySelector(".kt-design h1")?.textContent ===
        "All components",
    );
    const search = page.getByLabel("Search components");
    for (const item of pages) {
      for (const query of [item.title, item.tile]) {
        await search.fill(query);
        const link = page.locator(`.gallery a[href="#/components/${item.id}"]`);
        assert.equal(
          await link.count(),
          1,
          `${query} should find the ${item.id} tile`,
        );
        assert.equal((await link.textContent())?.trim(), item.tile);
      }
    }
    await search.fill("missing values");
    assert(
      (await page.locator(".gallery a").count()) >= 1,
      "search should match fixture keywords",
    );
    await search.fill("");
    await page.getByRole("button", { name: "Analytics", exact: true }).click();
    const tiles = await page
      .locator(".gallery a")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
    for (const item of pages) {
      assert(
        tiles.includes(`#/components/${item.id}`),
        `Analytics filter should include ${item.id}`,
      );
    }
    await search.fill("chat");
    assert.equal(
      await page
        .locator('.gallery a[href="#/components/streamed-response"]')
        .count(),
      1,
    );
    await search.fill("scroll anchor");
    assert.equal(
      await page
        .locator('.gallery a[href="#/components/streamed-response"]')
        .count(),
      1,
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("all analytics pages render at 1320, 390 and 320 px in both themes", async () => {
    const failures = [];
    for (const width of [1320, 390, 320]) {
      for (const mode of ["dark", "light"]) {
        const { context, page, problems } = await openPage(browser, {
          width,
          hash: "components",
          prefs: { ...DARK, mode },
        });
        for (const item of pages) {
          await openComponent(page, item.id, item.title);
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
          if (m.exportPath !== item.exportPath)
            failures.push(`${label}: export pill is ${m.exportPath}`);
          for (const svg of m.svgs) {
            if (!svg.viewBox) failures.push(`${label}: SVG missing viewBox`);
            if (svg.width <= 0 || svg.height <= 0)
              failures.push(`${label}: SVG collapsed`);
            if (!svg.within)
              failures.push(
                `${label}: SVG ${svg.width}x${svg.height} escapes frame`,
              );
          }
        }
        await context.close();
        failures.push(...problems);
      }
    }
    assert.deepEqual(failures, []);
  });

  await test("enlarged compact text keeps analytics pages inside 320px", async () => {
    const failures = [];
    const { context, page, problems } = await openPage(browser, {
      width: 320,
      hash: "components",
      prefs: {
        ...DARK,
        mode: "light",
        density: "compact",
        uiSize: 18,
        contentSize: 20,
        codeSize: 16,
      },
    });
    for (const item of pages) {
      await openComponent(page, item.id, item.title);
      const m = await pageMetrics(page);
      const min = await minimumFontSize(page);
      const label = `enlarged/${item.id}`;
      if (m.overflow > 0)
        failures.push(`${label}: page overflows by ${m.overflow}px`);
      if (m.unreachable.length)
        failures.push(
          `${label}: controls outside viewport ${m.unreachable.join(", ")}`,
        );
      if (m.unnamed.length)
        failures.push(`${label}: unnamed controls ${m.unnamed.join(" | ")}`);
      if (min.min < 11 - TINY)
        failures.push(`${label}: ${min.min}px text ("${min.sample}")`);
      if (m.svgs.some((svg) => svg.width < 40 || !svg.within))
        failures.push(`${label}: chart collapsed or escaped`);
    }
    await context.close();
    failures.push(...problems);
    assert.deepEqual(failures, []);
  });

  await test("MultiSeriesChart handles negatives, missing values, units, deltas, keyboard and tables", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/multi-series-chart",
    });
    await openComponent(page, "multi-series-chart", "MultiSeriesChart");
    const demo = page.locator('[data-demo="multi-series"]');
    const chart = demo.locator('.kt-chart[data-kt-chart="multi"]').first();
    const plot = chart.locator(".kt-chart-plot");
    const live = chart.locator('[role="status"]').last();
    assert.equal(await chart.getAttribute("data-chart-type"), "bar");
    assert.equal(await chart.getAttribute("data-series"), "3");
    assert.equal(await chart.getAttribute("data-points"), "6");
    assert.equal(
      await plot.getAttribute("aria-label"),
      "Campaign conversion by week",
    );
    assert.equal(await plot.getAttribute("tabindex"), "0");
    assert((await plot.getAttribute("aria-describedby"))?.length > 0);

    const ticks = await chart.locator(".kt-chart-y span").allTextContents();
    assert(
      ticks.some((tick) => tick.startsWith("-")),
      "negative y tick expected",
    );
    assert(ticks.includes("0"), "zero tick expected");
    const bars = chart.locator(".kt-chart-bar");
    assert.equal(
      await bars.count(),
      17,
      "three series across six labels minus one missing",
    );
    const negative = chart.locator('.kt-chart-bar[data-negative="true"]');
    assert.equal(await negative.count(), 1);
    assert.equal(await negative.getAttribute("data-series"), "net");
    assert.equal(await negative.getAttribute("data-point"), "2");
    assert(Number(await negative.getAttribute("y")) > 0);

    const legend = chart.locator(".kt-chart-legend-item");
    assert.equal(await legend.count(), 3);
    assert.match(await legend.nth(0).textContent(), /Control/);
    assert.match(await legend.nth(0).textContent(), /5 %/);
    assert.match(await legend.nth(1).textContent(), /Treatment/);
    assert.match(await legend.nth(1).textContent(), /6\.1 %/);
    assert.match(await legend.nth(2).textContent(), /Net lift/);
    assert.match(await legend.nth(2).textContent(), /1\.1 pp/);
    const firstDelta = legend.nth(0).locator(".kt-chart-legend-delta");
    assert.match(await firstDelta.textContent(), /\+0\.9 pp/);
    assert.match(await firstDelta.textContent(), /Up/);
    assert.equal(
      (await firstDelta.locator(".kt-visually-hidden").textContent()).trim(),
      "Up",
    );

    const table = demo.locator("table.kt-chart-table").first();
    assert.equal(await table.locator("tbody tr").count(), 6);
    assert.match(
      await table.locator("thead").textContent(),
      /Control[\s\S]*%[\s\S]*Treatment[\s\S]*Net lift[\s\S]*pp/,
    );
    const missingCell = table.locator('tbody td[data-missing="true"]');
    assert.equal(await missingCell.count(), 1);
    assert.equal((await missingCell.textContent()).trim(), "No data");
    assert.equal(
      (
        await table
          .locator("tbody tr")
          .nth(2)
          .locator("td")
          .nth(2)
          .textContent()
      ).trim(),
      "-0.3",
    );
    assert.match(await table.locator("tfoot").textContent(), /\+0\.9 pp/);
    assert.match(await table.locator("tfoot").textContent(), /Up/);
    const scrollRegion = demo.locator(".kt-chart-table-scroll").first();
    assert.equal(await scrollRegion.getAttribute("role"), "region");
    assert.equal(await scrollRegion.getAttribute("tabindex"), "0");

    await plot.focus();
    assert.equal(await chart.getAttribute("data-active"), "true");
    assert.match(
      await live.textContent(),
      /^W6: Control 5 %; Treatment 6\.1 %; Net lift 1\.1 pp$/,
    );
    await page.keyboard.press("Home");
    assert.match(
      await live.textContent(),
      /^W1: Control 4\.1 %; Treatment 4\.2 %; Net lift 0\.1 pp$/,
    );
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    assert.match(
      await live.textContent(),
      /^W3: Control 4 %; Treatment No data; Net lift -0\.3 pp$/,
    );
    assert.equal(await chart.locator(".kt-chart-multi-marker").count(), 2);
    const tip = chart.locator(".kt-chart-tooltip-multi");
    assert.equal(await tip.locator(".kt-chart-tip-row").count(), 3);
    assert.match(await tip.textContent(), /Treatment\s*No data/);
    assert.match(await tip.textContent(), /Net lift\s*-0\.3 pp/);
    assert.match(await tip.textContent(), /Control\s*4 %/);
    await page.keyboard.press("Escape");
    assert.equal(await chart.getAttribute("data-active"), "false");
    assert.equal((await live.textContent()).trim(), "");

    await pickOption(
      page,
      chart.getByRole("combobox", { name: "Chart type" }),
      "Line",
    );
    assert.equal(await chart.getAttribute("data-chart-type"), "line");
    const lineTicks = await chart.locator(".kt-chart-y span").allTextContents();
    assert(lineTicks.some((tick) => tick.startsWith("-")));
    assert.equal(
      await chart
        .locator('.kt-chart-series-line[data-series="treatment"]')
        .count(),
      2,
      "the line must break across the missing W3 point",
    );
    assert.equal(await chart.locator(".kt-chart-series-line").count(), 4);
    assert.equal(await chart.locator(".kt-chart-series-end").count(), 3);

    await pickOption(
      page,
      chart.getByRole("combobox", { name: "Chart fixture" }),
      "Evaluation",
    );
    assert.equal(await chart.getAttribute("data-points"), "5");
    assert.match(
      await chart.locator(".kt-panel-title").first().textContent(),
      /Evaluation scores by build/,
    );
    const evalTable = demo.locator("table.kt-chart-table").first();
    assert.match(await evalTable.locator("tbody").textContent(), /No data/);
    assert.match(await evalTable.locator("tfoot").textContent(), /-1\.4 pp/);
    assert.match(await evalTable.locator("tfoot").textContent(), /Down/);

    const showTable = demo.getByRole("switch", { name: "Show data table" });
    await showTable.click();
    assert.equal(await demo.locator("table.kt-chart-table").count(), 0);
    await showTable.click();
    assert.equal(await demo.locator("table.kt-chart-table").count(), 1);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("ChartDataTable exposes campaign and evaluation fixtures with deltas and missing cells", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/chart-data-table",
    });
    await openComponent(page, "chart-data-table", "ChartDataTable");
    const demo = page.locator('[data-demo="chart-data-table"]');
    const table = demo.locator("table.kt-chart-table");
    assert.equal(await table.count(), 1);
    assert.match(
      await table.locator("caption").textContent(),
      /Campaign conversion fixture values/,
    );
    assert.equal(await table.locator("tbody th[scope='row']").count(), 6);
    assert.deepEqual(await table.locator("tbody th").allTextContents(), [
      "W1",
      "W2",
      "W3",
      "W4",
      "W5",
      "W6",
    ]);
    const missing = table.locator('td[data-missing="true"]');
    assert.equal(await missing.count(), 1);
    assert.equal((await missing.textContent()).trim(), "No data");
    const negative = table.locator('td[data-negative="true"]');
    assert.equal(await negative.count(), 1);
    assert.equal((await negative.textContent()).trim(), "-0.3");
    const footer = table.locator("tfoot");
    assert.equal(await footer.count(), 1);
    assert.match(await footer.textContent(), /\+0\.9 pp\s*vs W1/);
    assert.match(await footer.textContent(), /Up/);
    assert.match(await footer.textContent(), /Down|Up|No change/);
    assert.equal(
      await footer.locator(".kt-visually-hidden").first().textContent(),
      "Up ",
    );

    const deltasSwitch = demo.getByRole("switch", { name: "Show deltas" });
    await deltasSwitch.click();
    assert.equal(await table.locator("tfoot").count(), 0);
    await deltasSwitch.click();
    assert.equal(await table.locator("tfoot").count(), 1);

    await pickOption(
      page,
      demo.getByRole("combobox", { name: "Table fixture" }),
      "Evaluation",
    );
    assert.match(
      await table.locator("caption").textContent(),
      /Evaluation fixture values/,
    );
    assert.deepEqual(await table.locator("tbody th").allTextContents(), [
      "Baseline",
      "v1.2",
      "v1.3",
      "v2.0",
      "v2.1",
    ]);
    const evalMissing = table.locator('td[data-missing="true"]');
    assert.equal(await evalMissing.count(), 1);
    assert.equal((await evalMissing.textContent()).trim(), "No data");
    assert.equal(
      (
        await table
          .locator("tbody tr")
          .nth(4)
          .locator("td")
          .nth(2)
          .textContent()
      ).trim(),
      "-1.4",
    );
    assert.match(await table.locator("tfoot").textContent(), /-1\.4 pp/);
    assert.match(await table.locator("tfoot").textContent(), /Down/);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("taps keep multi-series tooltips inside a 320px viewport", async () => {
    const { context, page, problems } = await openPage(browser, {
      width: 320,
      hash: "components/multi-series-chart",
      prefs: { ...DARK, mode: "light" },
      hasTouch: true,
    });
    await openComponent(page, "multi-series-chart", "MultiSeriesChart");
    const demo = page.locator('[data-demo="multi-series"]');
    const chart = demo.locator('.kt-chart[data-kt-chart="multi"]').first();
    const plot = chart.locator(".kt-chart-plot");
    const box = await plot.boundingBox();
    for (const fraction of [0.02, 0.5, 0.98]) {
      await page.touchscreen.tap(
        box.x + box.width * fraction,
        box.y + box.height * 0.5,
      );
      const tooltip = chart.locator(".kt-chart-tooltip");
      await tooltip.waitFor();
      const tip = await tooltip.boundingBox();
      assert(tip.x >= -0.5, `tooltip starts outside 320px at ${tip.x}`);
      assert(
        tip.x + tip.width <= 320.5,
        `tooltip ends at ${tip.x + tip.width}`,
      );
      const live = await chart.locator('[role="status"]').last().textContent();
      assert(live.length > 0, "tap should announce values");
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      assert.equal(overflow, 0);
    }
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("ExecutionTrace replays, retries once, preserves focus and keeps approval host-controlled", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/execution-trace",
    });
    await openComponent(page, "execution-trace", "ExecutionTrace");
    const demo = page.locator('[data-demo="execution-trace"]');
    const trace = demo.locator(".kt-exec-trace");
    assert.equal(await trace.getAttribute("data-steps"), "3");
    assert.equal(await trace.getAttribute("data-live"), "false");
    assert.equal(await trace.getAttribute("data-sandboxed"), "true");
    assert.equal(await trace.locator(".kt-exec-step").count(), 3);
    const list = trace.locator(".kt-exec-steps");
    assert.equal(await list.evaluate((el) => el.tagName), "OL");
    assert.match(await list.getAttribute("aria-label"), /steps$/);

    const judge = trace.locator('.kt-exec-step[data-step-id="judge"]');
    assert.equal(await judge.getAttribute("data-status"), "error");
    assert.match(
      await judge.locator(".kt-exec-step-status").textContent(),
      /Failed/,
    );
    assert.match(await judge.textContent(), /Rate limited by local mock/);
    assert.match(await judge.locator("pre").first().textContent(), /fixture/);
    const toggle = judge.locator(".kt-exec-step-toggle");
    assert.equal(await toggle.getAttribute("aria-expanded"), "true");

    const retry = judge.getByRole("button", { name: "Retry Call judge model" });
    await retry.waitFor({ state: "visible" });
    assert.match(await retry.textContent(), /Retry/);
    await retry.evaluate((button) => {
      button.click();
      button.click();
    });
    await page.waitForFunction(
      () =>
        document
          .querySelector('.kt-exec-step[data-step-id="judge"]')
          ?.getAttribute("data-status") === "running",
    );
    const runningButton = judge.getByRole("button", {
      name: "Retry Call judge model",
    });
    assert(await runningButton.isDisabled());
    assert.match(await runningButton.textContent(), /Retrying…/);
    await page.waitForFunction(
      () =>
        document
          .querySelector('.kt-exec-step[data-step-id="judge"]')
          ?.getAttribute("data-status") === "success",
      undefined,
      { timeout: 4000 },
    );
    assert.match(
      await judge.locator(".kt-exec-step-status").textContent(),
      /Completed/,
    );
    assert.match(
      await judge.locator(".kt-exec-step-body").textContent(),
      /"score":0\.87/,
    );
    assert.match(
      await judge.locator(".kt-exec-step-body").textContent(),
      /"attempts":2/,
    );
    assert.equal(
      await judge
        .getByRole("button", { name: "Retry Call judge model" })
        .count(),
      0,
    );
    const focus = await activeInfo(page);
    assert.match(focus.cls, /kt-exec-step-toggle/);
    assert.match(focus.text, /Call judge model/);
    const logRows = trace.locator(".kt-exec-log-row");
    assert.equal(await logRows.count(), 5);
    assert.equal(
      await logRows
        .filter({ hasText: "Retry requested for judge call (attempt 2)" })
        .count(),
      1,
      "double click must not duplicate a retry request",
    );
    assert.equal(
      await logRows.filter({ hasText: "Attempt 2 completed" }).count(),
      1,
    );

    // Replay the failure, then retry again and verify a new attempt number.
    await demo.getByRole("button", { name: "Replay failed call" }).click();
    assert.equal(await judge.getAttribute("data-status"), "error");
    assert.match(
      await logRows.last().textContent(),
      /Replayed the failed judge call/,
    );
    const replayRetry = judge.getByRole("button", {
      name: "Retry Call judge model",
    });
    await replayRetry.click();
    await page.waitForFunction(
      () =>
        document
          .querySelector('.kt-exec-step[data-step-id="judge"]')
          ?.getAttribute("data-status") === "success",
      undefined,
      { timeout: 4000 },
    );
    assert.match(
      await judge.locator(".kt-exec-step-body").textContent(),
      /"attempts":3/,
    );
    assert.match((await activeInfo(page)).cls, /kt-exec-step-toggle/);

    // Live and sandbox are host switches, not internal timers.
    const liveSwitch = demo.getByRole("switch", { name: "Live updates" });
    await liveSwitch.click();
    assert.equal(await trace.getAttribute("data-live"), "true");
    assert.match(await trace.locator(".kt-exec-live").textContent(), /Live/);
    const logRegion = trace.locator(".kt-exec-log-scroll");
    assert.equal(await logRegion.getAttribute("role"), "log");
    assert.equal(await logRegion.getAttribute("aria-live"), "polite");
    await liveSwitch.click();
    assert.equal(await trace.getAttribute("data-live"), "false");
    assert.equal(await logRegion.getAttribute("aria-live"), "off");

    const sandboxSwitch = demo.getByRole("switch", { name: "Sandboxed" });
    await sandboxSwitch.click();
    assert.equal(await trace.getAttribute("data-sandboxed"), "false");
    assert.equal(
      await trace
        .locator(".kt-exec-head")
        .getByText("Sandboxed", { exact: true })
        .count(),
      0,
    );
    await sandboxSwitch.click();
    assert.equal(await trace.getAttribute("data-sandboxed"), "true");

    // Host approval stays pending until the host decides.
    const approval = trace.locator(".kt-approval");
    assert.equal(await approval.getAttribute("data-status"), "pending");
    await approval.getByRole("button", { name: "Deny" }).click();
    assert.equal(await approval.getAttribute("data-status"), "denied");
    const deniedResult = approval.locator(".kt-approval-result");
    assert.equal(
      (await deniedResult.textContent()).trim(),
      "Denied · step skipped",
    );
    assert((await activeInfo(page)).cls.includes("kt-approval-result"));
    assert.match(await logRows.last().textContent(), /Approval denied by host/);
    await demo.getByRole("button", { name: "Reset approval" }).click();
    assert.equal(await approval.getAttribute("data-status"), "pending");
    assert.equal(
      await approval.getByRole("button", { name: "Deny" }).count(),
      1,
    );
    await approval.getByRole("button", { name: "Approve" }).click();
    assert.equal(await approval.getAttribute("data-status"), "approved");
    assert.equal(
      (await approval.locator(".kt-approval-result").textContent()).trim(),
      "Approved · run queued in host",
    );
    assert.match(
      await logRows.last().textContent(),
      /Approval granted by host/,
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("ExecutionLog filters levels and appends live warnings without losing focus", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/execution-log",
    });
    await openComponent(page, "execution-log", "ExecutionLog");
    const demo = page.locator('[data-demo="execution-log"]');
    const log = demo.locator(".kt-exec-log");
    const region = log.locator(".kt-exec-log-scroll");
    assert.equal(await region.getAttribute("role"), "log");
    assert.equal(await region.getAttribute("aria-label"), "Worker log");
    assert.equal(await region.getAttribute("tabindex"), "0");
    assert.equal(await region.getAttribute("aria-live"), "off");
    const rows = log.locator(".kt-exec-log-row");
    assert.equal(await rows.count(), 4);
    assert.deepEqual(
      await rows.evaluateAll((items) =>
        items.map((item) => item.dataset.level),
      ),
      ["debug", "info", "warning", "error"],
    );
    for (const row of await rows.all()) {
      assert((await row.textContent()).length > 0);
    }
    const filters = log.getByRole("group", { name: "Filter Worker log" });
    const warnings = filters.getByRole("button", { name: /^Warnings/ });
    await warnings.click();
    assert.equal(await warnings.getAttribute("aria-pressed"), "true");
    assert.equal(await rows.count(), 1);
    assert.match(await rows.first().textContent(), /Warning/);
    assert.match(await rows.first().textContent(), /Retention policy mismatch/);
    await filters.getByRole("button", { name: /^Errors/ }).click();
    assert.equal(await rows.count(), 1);
    assert.equal(await rows.first().getAttribute("data-level"), "error");
    assert.match(await rows.first().textContent(), /Error/);
    await filters.getByRole("button", { name: /^Debug/ }).click();
    assert.equal(await rows.count(), 1);
    assert.equal(await rows.first().getAttribute("data-level"), "debug");
    await filters.getByRole("button", { name: /^All/ }).click();
    assert.equal(await rows.count(), 4);

    const liveSwitch = demo.getByRole("switch", { name: "Live updates" });
    await liveSwitch.click();
    assert.equal(await log.getAttribute("data-live"), "true");
    assert.equal(await region.getAttribute("aria-live"), "polite");
    assert(
      (
        await log.locator(".kt-visually-hidden[role='status']").textContent()
      ).includes("4 log entries. Live updates on."),
    );
    await demo.getByRole("button", { name: "Append warning" }).click();
    assert.equal(await rows.count(), 5);
    assert.equal(await rows.last().getAttribute("data-level"), "warning");
    assert.match(await rows.last().textContent(), /Warning/);
    assert.match(await rows.last().textContent(), /output preview truncated/);
    assert(
      (
        await log.locator(".kt-visually-hidden[role='status']").textContent()
      ).includes("5 log entries. Live updates on."),
    );
    await demo.getByRole("button", { name: "Append error" }).click();
    assert.equal(await rows.count(), 6);
    assert.equal(await rows.last().getAttribute("data-level"), "error");
    assert.match(await rows.last().textContent(), /batch 43 failed/);
    const active = await activeInfo(page);
    assert.match(active.text, /Append error/);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("streamed response anchors opt-in, pauses on manual scroll, stops, retries and recovers errors", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/streamed-response",
      permissions: ["clipboard-read", "clipboard-write"],
    });
    await openComponent(page, "streamed-response", "Streamed response");
    const demo = page.locator('[data-demo="streamed-response"]');
    const conv = demo.locator(".kt-conv");
    const body = conv.locator(".kt-conv-body");
    const input = demo.getByLabel("Streamed message");
    assert.equal(await conv.getAttribute("data-scroll-anchor"), "true");
    assert.equal(await conv.getAttribute("data-following"), "true");
    assert.equal(await body.getAttribute("tabindex"), "0");
    assert.equal(await conv.locator(".kt-msg").count(), 6);
    const initialMetrics = await body.evaluate((el) => ({
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      scrollTop: el.scrollTop,
    }));
    assert(
      initialMetrics.scrollHeight > initialMetrics.clientHeight + 20,
      "seeded thread should overflow the anchored viewport",
    );
    assert(
      initialMetrics.scrollHeight -
        initialMetrics.scrollTop -
        initialMetrics.clientHeight <=
        4,
      "anchored thread should start at the latest message",
    );
    assert.equal(
      await demo.getByRole("button", { name: "Jump to latest" }).count(),
      0,
    );

    // Manual scroll up pauses follow and reveals the jump control.
    await body.evaluate((el) => {
      el.scrollTop = 0;
      el.dispatchEvent(new Event("scroll"));
    });
    await page.waitForFunction(
      () =>
        document
          .querySelector('[data-demo="streamed-response"] .kt-conv')
          ?.getAttribute("data-following") === "false",
    );
    const jump = demo.getByRole("button", { name: "Jump to latest" });
    await jump.waitFor({ state: "visible" });

    // Send while paused: new streamed content must not move the reader.
    await input.fill("Check the latest evaluation run");
    await input.press("Enter");
    assert.equal(await conv.locator(".kt-msg").count(), 8);
    await waitStatus(demo, "Reply streaming");
    await page.waitForFunction(() => {
      const messages = document.querySelectorAll(
        '[data-demo="streamed-response"] .kt-msg.assistant .kt-msg-content',
      );
      const last = messages[messages.length - 1];
      return (last?.textContent ?? "").trim().length > 0;
    });
    await page.waitForTimeout(120);
    const pausedScroll = await body.evaluate((el) => el.scrollTop);
    assert(pausedScroll <= 4, `manual scroll moved to ${pausedScroll}`);
    assert.equal(await conv.getAttribute("data-following"), "false");
    await jump.waitFor({ state: "visible" });
    assert(
      await demo.getByRole("button", { name: "Stop generating" }).isVisible(),
    );

    // Jumping to latest resumes follow while tokens are still streaming.
    await jump.click();
    await page.waitForFunction(
      () =>
        document
          .querySelector('[data-demo="streamed-response"] .kt-conv')
          ?.getAttribute("data-following") === "true",
    );
    assert.equal(await jump.count(), 0);
    await page.waitForTimeout(80);
    const followed = await body.evaluate(
      (el) => el.scrollHeight - el.scrollTop - el.clientHeight,
    );
    assert(followed <= 4, `followed stream drifted ${followed}px`);

    // Stop mid-stream: partial content remains and no duplicate message appears.
    await demo.getByRole("button", { name: "Stop generating" }).click();
    await waitStatus(demo, "Reply stopped");
    assert.equal(await conv.locator(".kt-msg").count(), 8);
    const lastAssistant = conv.locator(".kt-msg.assistant").last();
    const stoppedText = await lastAssistant
      .locator(".kt-msg-content")
      .textContent();
    assert.match(stoppedText, /Stopped by host\./);
    assert(
      !stoppedText.includes("Still local only."),
      "stream should stop early",
    );
    assert.equal(await lastAssistant.locator(".kt-msg-stream-note").count(), 0);
    assert(
      await demo.getByRole("button", { name: "Send message" }).isVisible(),
    );

    // Retry replaces the same assistant reply without adding another user turn.
    const userCount = await conv.locator(".kt-msg.user").count();
    assert.equal(userCount, 4);
    await lastAssistant
      .getByRole("button", { name: "Regenerate reply" })
      .click();
    await waitStatus(demo, "Reply streaming");
    assert.equal(
      (await activeInfo(page)).label,
      "Regenerate reply",
      "retry keeps focus on the regenerate action",
    );
    assert.equal(await conv.locator(".kt-msg").count(), 8);
    assert.equal(await conv.locator(".kt-msg.user").count(), 4);
    await lastAssistant.getByText("Responding…").waitFor();
    await page.waitForFunction(
      () =>
        document
          .querySelector('.kt-visually-hidden[role="status"]')
          ?.textContent?.includes("Reply complete") ||
        Array.from(
          document.querySelectorAll(".kt-visually-hidden[role=status]"),
        ).some((node) => node.textContent?.includes("Reply complete")),
      undefined,
      { timeout: 12000 },
    );
    await lastAssistant.getByText("Regenerated", { exact: true }).waitFor({
      timeout: 5000,
    });
    assert.equal(await conv.locator(".kt-msg").count(), 8);
    assert.equal(await conv.locator(".kt-msg.user").count(), 4);
    assert.equal(
      await conv
        .locator(".kt-msg.user")
        .filter({ hasText: "Check the latest evaluation run" })
        .count(),
      1,
    );
    assert.match(
      await lastAssistant.textContent(),
      /Local mock reply · attempt 2/,
    );
    assert.match(await lastAssistant.textContent(), /Still local only\./);

    // Streamed Markdown keeps unsafe links and raw HTML out of the DOM.
    assert.equal(
      await lastAssistant.locator('a[href^="javascript"]').count(),
      0,
    );
    assert.equal(
      await lastAssistant.locator(".kt-md-link-blocked").first().textContent(),
      "unsafe link",
    );
    const safeLink = lastAssistant.locator('a[href="https://kasitek.co.za"]');
    assert.equal(await safeLink.getAttribute("target"), "_blank");
    assert.match(await safeLink.getAttribute("rel"), /noopener/);
    assert.equal(await lastAssistant.locator(".kt-markdown img").count(), 0);
    assert.equal(await lastAssistant.locator(".kt-codeblock-pre").count(), 1);
    assert.match(
      await lastAssistant.locator(".kt-codeblock-pre").textContent(),
      /export function evaluate/,
    );
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    assert.equal(overflow, 0);

    // Toggling anchor off removes the bounded follower; toggling on snaps back.
    const anchorSwitch = demo.getByRole("switch", { name: "Anchor to latest" });
    await anchorSwitch.click();
    assert.equal(await conv.getAttribute("data-scroll-anchor"), null);
    assert.equal(await conv.getAttribute("data-following"), null);
    await anchorSwitch.click();
    assert.equal(await conv.getAttribute("data-scroll-anchor"), "true");
    assert.equal(await conv.getAttribute("data-following"), "true");

    // Error path: draft is kept, retry sends once and clears the alert.
    const failSwitch = demo.getByRole("switch", { name: "Fail next send" });
    await failSwitch.click();
    await input.fill("Retry me after a failure");
    await input.press("Enter");
    const alert = demo.getByRole("alert");
    await alert.waitFor({ state: "visible" });
    assert.match(await alert.textContent(), /Message not sent/);
    assert.match(await alert.textContent(), /Model request failed in preview/);
    assert.equal(await input.inputValue(), "Retry me after a failure");
    assert.equal(await conv.locator(".kt-msg").count(), 8);
    await waitStatus(demo, "Message not sent. Retry available.");
    await alert.getByRole("button", { name: "Retry" }).click();
    assert.equal(await demo.getByRole("alert").count(), 0);
    assert.equal(await input.inputValue(), "");
    assert.equal(
      (await activeInfo(page)).tag,
      "TEXTAREA",
      "retry returns focus to the composer",
    );
    await page.waitForFunction(
      () =>
        document.querySelectorAll(
          '[data-demo="streamed-response"] .kt-msg.user',
        ).length === 5,
    );
    assert.equal(
      await conv
        .locator(".kt-msg.user")
        .filter({ hasText: "Retry me after a failure" })
        .count(),
      1,
    );
    assert.equal(await conv.locator(".kt-msg").count(), 10);
    assert(!(await failSwitch.isChecked()));
    // Enter while streaming stops rather than sending a duplicate message.
    await demo.getByRole("button", { name: "Stop generating" }).waitFor();
    await input.focus();
    await input.press("Enter");
    await waitStatus(demo, "Reply stopped");
    assert.equal(await conv.locator(".kt-msg").count(), 10);
    assert.equal(await conv.locator(".kt-msg.user").count(), 5);
    assert.deepEqual(problems, []);
    await context.close();
  });
} finally {
  await browser.close();
}

const passed = results.filter(Boolean).length;
console.log(`\n[analytics] ${passed}/${results.length} checks passed`);
if (passed !== results.length) process.exit(1);

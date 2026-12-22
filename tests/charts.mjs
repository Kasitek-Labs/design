// Exercises the chart, metric, timeline and activity feed pages in the built
// design hub: routes, themes, 320px layout, pointer/keyboard values and states.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const siteFile = process.env.KT_CHARTS_SITE
  ? resolve(process.env.KT_CHARTS_SITE)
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
const LIGHT = { ...DARK, mode: "light" };
const TINY = 0.05;
const DARK_SURFACE = "rgb(33, 33, 36)";
const LIGHT_SURFACE = "rgb(255, 255, 255)";
const DARK_INK = "rgb(242, 242, 244)";
const LIGHT_INK = "rgb(32, 34, 40)";
const DARK_ACCENT = "rgb(71, 213, 178)";
const LIGHT_ACCENT = "rgb(0, 111, 91)";

const pages = [
  {
    id: "line-chart",
    title: "LineChart",
    preview: "Line chart",
    accent: true,
    svg: true,
  },
  {
    id: "bar-chart",
    title: "BarChart",
    preview: "Bar chart",
    accent: true,
    svg: true,
  },
  { id: "sparkline", title: "Sparkline", preview: "Sparkline", svg: true },
  { id: "metric", title: "Metric", preview: "Metric", svg: true },
  { id: "timeline", title: "Timeline", preview: "Timeline" },
  {
    id: "activity-feed",
    title: "ActivityFeed",
    preview: "Activity feed",
  },
];
const widths = [1320, 320];

async function pickOption(page, name, option) {
  await page.getByRole("combobox", { name }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
  await page.waitForFunction(() => !document.querySelector('[role="listbox"]'));
}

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
    hash = "line-chart",
    prefs = DARK,
    colorScheme,
    permissions,
    hasTouch = false,
  } = {},
) {
  const context = await browser.newContext({
    viewport: { width, height },
    colorScheme,
    permissions,
    hasTouch,
  });
  const page = await context.newPage();
  const problems = [];
  track(page, `${width}/${hash}`, problems);
  await page.addInitScript(
    ([key, value]) => {
      if (sessionStorage.getItem("kt-charts-seeded")) return;
      localStorage.setItem(key, JSON.stringify(value));
      sessionStorage.setItem("kt-charts-seeded", "1");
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
    const panel = document.querySelector(
      ".kt-chart, .kt-metric, .kt-timeline, .kt-activity, .kt-card",
    );
    const chartSvg = document.querySelector(
      ".kt-chart:not(.kt-chart-compact) .kt-chart-svg",
    );
    const geometry = [
      ...document.querySelectorAll(".kt-chart-svg, .kt-sparkline-svg"),
    ].map((svg) => {
      const rect = svg.getBoundingClientRect();
      const frame = svg.closest(
        ".kt-chart, .kt-metric, .kt-timeline, .kt-activity, .kt-sparkline",
      );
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
      mode: document.querySelector(".kt-design")?.dataset.mode,
      panel: panel
        ? {
            background: getComputedStyle(panel).backgroundColor,
            color: getComputedStyle(panel).color,
          }
        : null,
      chartColor: chartSvg ? getComputedStyle(chartSvg).color : null,
      geometry,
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

function scopedSelectors(css) {
  const clean = css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/@font-face\s*\{[^}]*\}/g, "")
    .replace(/@keyframes\s+[\w-]+\s*\{(?:[^{}]*\{[^}]*\})*[^{}]*\}/g, "")
    .replace(/@(?:media|supports)[^{]*\{/g, "");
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

const browser = await chromium.launch();
try {
  await test("charts.css is scoped to .kt-* and charts.tsx has no runtime dependencies", async () => {
    const css = readFileSync(
      resolve(root, "packages/design/src/charts.css"),
      "utf8",
    );
    const tsx = readFileSync(
      resolve(root, "packages/design/src/charts.tsx"),
      "utf8",
    );
    assert(!/@import\b/.test(css), "charts.css should not use @import");
    assert(!/:root\b/.test(css), "charts.css should not declare :root rules");
    assert(
      !/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i.test(css),
      "charts.css should use design tokens rather than raw colour literals",
    );
    const selectors = scopedSelectors(css);
    assert(
      selectors.length > 100,
      `expected chart rules, found ${selectors.length}`,
    );
    const leaks = selectors.filter(
      (selector) => !selector.split(/\s+/)[0].includes(".kt-"),
    );
    assert.deepEqual(leaks, [], "every chart selector must start with .kt-*");
    assert(
      selectors.some((selector) => selector.includes(".kt-chart-svg")) &&
        selectors.some((selector) => selector.includes(".kt-metric")) &&
        selectors.some((selector) => selector.includes(".kt-timeline")) &&
        selectors.some((selector) => selector.includes(".kt-activity")),
      "chart component rules should be present",
    );
    const imports = [...tsx.matchAll(/from\s+["']([^"']+)["']/g)].map(
      (match) => match[1],
    );
    assert.deepEqual(imports, ["react"], "charts.tsx imports only react");
  });

  await test("registry previews are unique, grouped under Data and link to each page", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components",
    });
    await page.waitForFunction(
      () =>
        document.querySelector(".kt-design h1")?.textContent ===
        "All components",
    );
    const links = await page.locator(".gallery a").evaluateAll((items) =>
      items.map((a) => ({
        name: a.textContent.trim(),
        href: a.getAttribute("href"),
      })),
    );
    const names = [];
    for (const item of pages) {
      const matches = links.filter(
        (link) => link.href === `#/components/${item.id}`,
      );
      assert.equal(
        matches.length,
        1,
        `expected one preview for ${item.id}, got ${matches.length}`,
      );
      assert.equal(matches[0].name, item.preview);
      names.push(matches[0].name);
    }
    assert.equal(
      new Set(names).size,
      pages.length,
      "preview names must be distinct",
    );
    await page.getByRole("button", { name: "Data", exact: true }).click();
    const filtered = await page
      .locator(".gallery a")
      .evaluateAll((items) => items.map((a) => a.textContent.trim()));
    for (const name of names) {
      assert(
        filtered.includes(name),
        `expected the Data category to include "${name}"`,
      );
    }
    await page.getByLabel("Search components").fill("Line chart");
    assert.deepEqual(await page.locator(".gallery a").allTextContents(), [
      "Line chart",
    ]);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("all six pages render at 1320 and 320 px in dark and light with valid SVG geometry", async () => {
    const failures = [];
    for (const width of widths) {
      for (const mode of ["dark", "light"]) {
        const { context, page, problems } = await openPage(browser, {
          width,
          hash: "line-chart",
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
          if (m.mode !== mode) failures.push(`${label}: wrong mode ${m.mode}`);
          if (!m.panel) failures.push(`${label}: missing panel`);
          else {
            const surface = mode === "dark" ? DARK_SURFACE : LIGHT_SURFACE;
            const ink = mode === "dark" ? DARK_INK : LIGHT_INK;
            if (m.panel.background !== surface)
              failures.push(`${label}: panel background ${m.panel.background}`);
            if (m.panel.color !== ink)
              failures.push(`${label}: panel ink ${m.panel.color}`);
          }
          if (item.accent) {
            const accent = mode === "dark" ? DARK_ACCENT : LIGHT_ACCENT;
            if (m.chartColor !== accent)
              failures.push(`${label}: chart colour ${m.chartColor}`);
          }
          if (item.svg) {
            if (!m.geometry.length)
              failures.push(`${label}: no chart SVG rendered`);
            for (const svg of m.geometry) {
              if (!svg.viewBox) failures.push(`${label}: SVG missing viewBox`);
              if (svg.width <= 0 || svg.height <= 0)
                failures.push(
                  `${label}: SVG collapsed to ${svg.width}x${svg.height}`,
                );
              if (!svg.within)
                failures.push(
                  `${label}: SVG ${svg.width}x${svg.height} escapes its frame`,
                );
            }
          }
        }
        await context.close();
        failures.push(...problems);
      }
    }
    assert.deepEqual(failures, []);
  });

  await test("compact density and 11px type settings keep all six pages inside 320px", async () => {
    const failures = [];
    const prefs = {
      mode: "light",
      accent: "teal",
      density: "compact",
      uiSize: 11,
      contentSize: 11,
      codeSize: 11,
    };
    const { context, page, problems } = await openPage(browser, {
      width: 320,
      hash: "line-chart",
      prefs,
    });
    for (const item of pages) {
      await openComponent(page, item.id, item.title);
      const m = await pageMetrics(page);
      const min = await minimumFontSize(page);
      const label = `11px/${item.id}`;
      if (m.overflow > 0)
        failures.push(`${label}: page overflows by ${m.overflow}px`);
      if (m.unreachable.length)
        failures.push(`${label}: controls outside ${m.unreachable.join(", ")}`);
      if (min.min < 11 - TINY)
        failures.push(`${label}: ${min.min}px text ("${min.sample}")`);
      if (m.geometry.some((svg) => svg.width < 40 || !svg.within))
        failures.push(`${label}: SVG collapsed or escaped at 11px`);
    }
    await context.close();
    failures.push(...problems);
    assert.deepEqual(failures, []);
  });

  await test("LineChart exposes hover and keyboard values, area toggle, range and empty state", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "line-chart",
    });
    await openComponent(page, "line-chart", "LineChart");
    const main = page
      .locator('.kt-chart[data-kt-chart="line"]:not(.kt-chart-compact)')
      .first();
    const plot = main.locator(".kt-chart-plot");
    const live = main.locator('[role="status"]').last();
    assert.equal(await main.getAttribute("data-points"), "30");
    assert.equal(
      await main.locator(".kt-chart-svg").getAttribute("viewBox"),
      "0 0 1000 200",
    );
    assert(await main.locator(".kt-chart-line").getAttribute("d"));
    assert.equal(await main.locator(".kt-chart-area").count(), 1);
    assert.equal(await plot.getAttribute("tabindex"), "0");
    assert.equal(await plot.getAttribute("aria-label"), "Daily events");
    assert(
      (await plot.getAttribute("aria-describedby")).length > 0,
      "plot should point to keyboard instructions",
    );

    const box = await plot.boundingBox();
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    assert.equal(await main.getAttribute("data-active"), "true");
    assert.equal(await main.locator(".kt-chart-marker").count(), 1);
    assert.equal(await main.locator(".kt-chart-probe").count(), 1);
    const hoverLive = await live.textContent();
    assert.match(hoverLive, /^(Nov|Dec) \d+: \d+ events$/);
    assert.equal(
      await main.locator(".kt-chart-tip-label").textContent(),
      hoverLive.split(": ")[0],
    );
    assert.equal(
      await main.locator(".kt-chart-tip-value").textContent(),
      hoverLive.split(": ")[1],
    );
    await page.mouse.move(1, 1);
    assert.equal(await main.getAttribute("data-active"), "false");
    assert.equal(await main.locator(".kt-chart-tooltip").count(), 0);
    assert.equal(await live.textContent(), "");

    await plot.focus();
    assert.equal(await live.textContent(), "Dec 21: 104 events");
    await page.keyboard.press("Home");
    assert.equal(await live.textContent(), "Nov 22: 32 events");
    await page.keyboard.press("ArrowRight");
    assert.equal(await live.textContent(), "Nov 23: 49 events");
    await page.keyboard.press("ArrowLeft");
    assert.equal(await live.textContent(), "Nov 22: 32 events");
    await page.keyboard.press("End");
    assert.equal(await live.textContent(), "Dec 21: 104 events");
    await page.keyboard.press("Escape");
    assert.equal(await main.getAttribute("data-active"), "false");
    assert.equal(await live.textContent(), "");

    const areaSwitch = page.getByLabel("Area", { exact: true });
    await areaSwitch.click();
    assert.equal(await main.locator(".kt-chart-area").count(), 0);
    await areaSwitch.click();
    assert.equal(await main.locator(".kt-chart-area").count(), 1);

    await pickOption(page, "Date range", "Last 7 days");
    assert.equal(await main.getAttribute("data-points"), "7");
    assert.match(
      await main.locator(".kt-panel-title").first().textContent(),
      /Daily events/,
    );
    assert.match(
      await main.locator(".kt-panel-desc").textContent(),
      /Last 7 days/,
    );
    const ticks = await main.locator(".kt-chart-x span").allTextContents();
    assert(ticks.length >= 2 && ticks.length <= 5);
    assert.equal(ticks[0], "Dec 15");
    assert.equal(ticks.at(-1), "Dec 21");
    const yTicks = await main.locator(".kt-chart-y span").allTextContents();
    assert.equal(yTicks[0], "0", "zero should sit at the bottom of the y axis");
    assert(Number(yTicks.at(-1)) >= 100);

    assert.equal(await page.locator(".kt-chart-compact").count(), 2);
    assert.deepEqual(await page.locator(".kt-chart-empty").allTextContents(), [
      "No data yet",
    ]);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("BarChart exposes bars, hover and keyboard values, dataset switch, baseline and empty state", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "bar-chart",
    });
    await openComponent(page, "bar-chart", "BarChart");
    const main = page
      .locator('.kt-chart[data-kt-chart="bar"]:not(.kt-chart-compact)')
      .first();
    const plot = main.locator(".kt-chart-plot");
    const live = main.locator('[role="status"]').last();
    const bars = main.locator(".kt-chart-bar");
    assert.equal(await main.getAttribute("data-points"), "7");
    assert.equal(await bars.count(), 7);
    const geometry = await bars.evaluateAll((items) =>
      items.map((bar) => ({
        y: Number(bar.getAttribute("y")),
        height: Number(bar.getAttribute("height")),
      })),
    );
    for (const bar of geometry) {
      assert(bar.height > 0, "bars should have height");
      assert(
        Math.abs(bar.y + bar.height - 200) < 0.01,
        "positive bars should share the zero baseline",
      );
    }
    assert.equal(await plot.getAttribute("aria-label"), "Events by weekday");

    const box = await plot.boundingBox();
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    assert.equal(await main.getAttribute("data-active"), "true");
    assert.equal(await main.locator(".kt-chart-bar.is-active").count(), 1);
    assert.equal(await live.textContent(), "Thu: 265 events");
    assert.equal(
      await main.locator(".kt-chart-tip-label").textContent(),
      "Thu",
    );
    assert.equal(
      await main.locator(".kt-chart-tip-value").textContent(),
      "265 events",
    );
    await page.mouse.move(1, 1);
    assert.equal(await main.getAttribute("data-active"), "false");
    assert.equal(await main.locator(".kt-chart-tooltip").count(), 0);

    await plot.focus();
    assert.equal(await live.textContent(), "Sun: 401 events");
    await page.keyboard.press("Home");
    assert.equal(await live.textContent(), "Mon: 365 events");
    await page.keyboard.press("ArrowRight");
    assert.equal(await live.textContent(), "Tue: 255 events");
    await page.keyboard.press("End");
    assert.equal(await live.textContent(), "Sun: 401 events");
    await page.keyboard.press("Escape");
    assert.equal(await main.getAttribute("data-active"), "false");

    const yTicks = await main.locator(".kt-chart-y span").allTextContents();
    assert.equal(yTicks[0], "0");
    assert.equal(yTicks.at(-1), "500");

    await pickOption(page, "Bar data", "Last 7 days");
    assert.equal(await main.getAttribute("data-points"), "7");
    assert.equal(await bars.count(), 7);
    assert.equal(
      await main.locator(".kt-chart-x span").first().textContent(),
      "Dec 15",
    );
    assert.equal(
      await main.locator(".kt-panel-title").textContent(),
      "Daily events",
    );
    assert.match(
      await main.locator(".kt-panel-desc").textContent(),
      /Last 7 days/,
    );
    await pickOption(page, "Bar data", "Last 14 days");
    assert.equal(await main.getAttribute("data-points"), "14");
    assert.equal(await bars.count(), 14);

    assert.equal(await page.locator(".kt-chart-compact").count(), 2);
    assert.deepEqual(await page.locator(".kt-chart-empty").allTextContents(), [
      "No data yet",
    ]);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Sparkline supports interactive values, tone tokens, area toggle and static/empty states", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "sparkline",
    });
    await openComponent(page, "sparkline", "Sparkline");
    const interactive = page.locator(".kt-sparkline-interactive").first();
    const live = interactive.locator('[role="status"]');
    assert.equal(await interactive.getAttribute("role"), "group");
    assert.equal(await interactive.getAttribute("aria-label"), "Daily events");
    assert.equal(await interactive.getAttribute("tabindex"), "0");
    assert.equal(await interactive.getAttribute("data-points"), "30");

    const initialColor = await interactive.evaluate(
      (el) => getComputedStyle(el).color,
    );
    assert.equal(initialColor, DARK_ACCENT);
    const box = await interactive.boundingBox();
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    assert.equal(await interactive.getAttribute("data-active"), "true");
    assert.equal(await interactive.locator(".kt-sparkline-marker").count(), 1);
    assert.equal(await live.textContent(), "Dec 7: 66 events");
    assert.equal(
      await interactive.locator(".kt-chart-tip-label").textContent(),
      "Dec 7",
    );
    assert.equal(
      await interactive.locator(".kt-chart-tip-value").textContent(),
      "66 events",
    );
    await page.mouse.move(1, 1);
    assert.equal(await interactive.getAttribute("data-active"), "false");

    await interactive.focus();
    assert.equal(await live.textContent(), "Dec 21: 104 events");
    await page.keyboard.press("Home");
    assert.equal(await live.textContent(), "Nov 22: 32 events");
    await page.keyboard.press("ArrowRight");
    assert.equal(await live.textContent(), "Nov 23: 49 events");
    await page.keyboard.press("Escape");
    assert.equal(await interactive.getAttribute("data-active"), "false");

    await pickOption(page, "Sparkline tone", "Danger");
    assert.equal(await interactive.getAttribute("data-tone"), "danger");
    const dangerColor = await interactive.evaluate(
      (el) => getComputedStyle(el).color,
    );
    assert.notEqual(dangerColor, initialColor);
    assert.equal(dangerColor, "rgb(243, 152, 145)");
    await pickOption(page, "Sparkline tone", "Success");
    assert.equal(
      await interactive.evaluate((el) => getComputedStyle(el).color),
      DARK_ACCENT,
    );

    const areaSwitch = page.getByLabel("Area", { exact: true });
    await areaSwitch.click();
    assert.equal(await interactive.locator(".kt-sparkline-area").count(), 0);
    await areaSwitch.click();
    assert.equal(await interactive.locator(".kt-sparkline-area").count(), 1);

    const staticSpark = page.locator('.kt-sparkline[data-points="7"] svg');
    assert.equal(await staticSpark.getAttribute("role"), "img");
    const staticLabel = await staticSpark.getAttribute("aria-label");
    assert.match(
      staticLabel,
      /^Last 7 days\. 7 values\. Latest 104, low 71, high 115\.$/,
    );

    const empty = page.locator(".kt-sparkline-empty");
    assert.equal(await empty.getAttribute("role"), "img");
    assert.equal(
      await empty.getAttribute("aria-label"),
      "No samples: No data yet",
    );
    assert.equal((await empty.textContent()).trim(), "—");
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Metric renders values, deltas, sparklines, compact and empty states", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "metric",
    });
    await openComponent(page, "metric", "Metric");
    const metrics = page.locator(".kt-metric");
    assert.equal(await metrics.count(), 5);
    assert.deepEqual(await page.locator(".kt-metric-label").allTextContents(), [
      "Active projects",
      "Total events",
      "Team members",
      "Open incidents",
      "Error rate",
    ]);
    const first = metrics.first();
    assert.equal(
      await first.locator(".kt-metric-label").textContent(),
      "Active projects",
    );
    assert.equal(await first.locator(".kt-metric-value").textContent(), "5/ 6");
    assert.equal(await first.locator(".kt-metric-unit").textContent(), "/ 6");
    const delta = first.locator(".kt-metric-delta");
    assert.equal(await delta.getAttribute("data-tone"), "success");
    assert.equal(
      await delta.evaluate((el) => getComputedStyle(el).color),
      DARK_ACCENT,
    );
    assert.equal(
      (await delta.locator(".kt-visually-hidden").textContent()).trim(),
      "Up",
    );
    assert.equal(
      await first.locator(".kt-metric-delta-arrow").textContent(),
      "↑",
    );
    assert.match((await delta.textContent()).replace(/\s+/g, " "), /\+2/);
    assert.equal(
      await delta.locator(".kt-metric-delta-label").textContent(),
      "this week",
    );

    const second = metrics.nth(1);
    assert.equal(
      await second.locator(".kt-metric-label").textContent(),
      "Total events",
    );
    assert.equal(
      await second.locator(".kt-metric-value").textContent(),
      "2,117",
    );
    assert.equal(
      await second.locator(".kt-metric-spark svg").getAttribute("role"),
      "img",
    );
    assert.match(
      await second.locator(".kt-metric-spark svg").getAttribute("aria-label"),
      /^Total events trend\. 30 values\. Latest 104, low 32, high 115\.$/,
    );
    assert.equal(
      await second
        .locator(".kt-metric-spark .kt-sparkline-interactive")
        .count(),
      0,
    );

    assert.equal(await page.locator(".kt-metric-compact").count(), 2);
    const compact = metrics.nth(3);
    assert.match(await compact.getAttribute("class"), /kt-metric-compact/);
    assert.equal(
      await compact.locator(".kt-metric-label").textContent(),
      "Open incidents",
    );
    assert.equal(await compact.locator(".kt-metric-value").textContent(), "0");
    assert.equal(
      await compact.locator(".kt-metric-delta-arrow").textContent(),
      "→",
    );
    assert.equal(
      (
        await compact
          .locator(".kt-metric-delta .kt-visually-hidden")
          .textContent()
      ).trim(),
      "No change",
    );
    assert.equal(
      await compact.locator(".kt-metric-delta-label").textContent(),
      "last 7 days",
    );

    const empty = page.locator('.kt-metric[data-empty="true"]');
    assert.equal(await empty.count(), 1);
    assert.equal(
      await empty.locator(".kt-metric-label").textContent(),
      "Error rate",
    );
    assert.equal(await empty.locator(".kt-metric-value").textContent(), "—");
    assert.equal(
      await empty.locator(".kt-metric-footer").textContent(),
      "No samples yet",
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Timeline logs events, keeps ordered-list semantics and shows compact/empty states", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "timeline",
    });
    await openComponent(page, "timeline", "Timeline");
    const main = page.locator(".kt-timeline:not(.kt-timeline-compact)").first();
    const list = main.locator("ol");
    assert.equal(await list.getAttribute("aria-label"), "Recent activity");
    assert.equal(await main.locator(".kt-timeline-item").count(), 4);
    assert.equal(await main.locator("time").count(), 4);
    assert.equal(
      await main.locator(".kt-timeline-item-title").first().textContent(),
      "Updated settings",
    );
    assert.match(
      (await main.textContent()).replace(/\s+/g, " "),
      /Deployments pause until checks pass\./,
    );
    assert.equal(
      await main.locator(".kt-timeline-item").first().getAttribute("data-tone"),
      "info",
    );

    await page.getByRole("button", { name: "Log event" }).click();
    assert.equal(await main.locator(".kt-timeline-item").count(), 5);
    assert.equal(
      await main.locator(".kt-timeline-item-title").first().textContent(),
      "Deployed Nexus · Preview 1",
    );
    assert.equal(
      await main.locator(".kt-timeline-item").first().getAttribute("data-tone"),
      "success",
    );
    await page.getByRole("button", { name: "Log event" }).click();
    assert.equal(await main.locator(".kt-timeline-item").count(), 6);
    assert.equal(
      await main.locator(".kt-timeline-item-title").first().textContent(),
      "Deployed Nexus · Preview 2",
    );

    assert.equal(await page.locator(".kt-timeline-compact").count(), 2);
    const compact = page.locator(".kt-timeline-compact").first();
    assert.equal(await compact.locator(".kt-timeline-item").count(), 2);
    const compactPadding = await compact
      .locator(".kt-timeline-item")
      .evaluateAll((items) =>
        items.map((item) => ({
          top: parseFloat(getComputedStyle(item).paddingTop),
          bottom: parseFloat(getComputedStyle(item).paddingBottom),
        })),
      );
    assert.equal(compactPadding[0].top, 0, "compact first item starts flush");
    assert.equal(
      compactPadding.at(-1).bottom,
      0,
      "compact last item ends flush",
    );
    const empty = page.locator(".kt-timeline-empty");
    assert.equal(await empty.getAttribute("role"), "status");
    assert.equal(await empty.textContent(), "No events yet");
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("ActivityFeed adds events with icons, actor text, compact and empty states", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "activity-feed",
    });
    await openComponent(page, "activity-feed", "ActivityFeed");
    const main = page.locator(".kt-activity:not(.kt-activity-compact)").first();
    const list = main.locator("ol");
    assert.equal(await list.getAttribute("aria-label"), "Workspace activity");
    assert.equal(await main.locator(".kt-activity-item").count(), 4);
    assert.equal(await main.locator(".kt-activity-marker svg").count(), 4);
    assert.equal(await main.locator("time").count(), 4);
    const first = (
      await main.locator(".kt-activity-item").first().textContent()
    )
      .replace(/\s+/g, " ")
      .trim();
    assert.match(first, /Enoch Chirima/);
    assert.match(first, /updated settings for/);
    assert.match(first, /Nexus/);
    assert.match(first, /2 min ago/);
    assert.equal(
      await main.locator(".kt-activity-item").first().getAttribute("data-tone"),
      "info",
    );

    await page.getByRole("button", { name: "Add event" }).click();
    assert.equal(await main.locator(".kt-activity-item").count(), 5);
    const added = (
      await main.locator(".kt-activity-item").first().textContent()
    )
      .replace(/\s+/g, " ")
      .trim();
    assert.match(added, /Lerato Ndlovu/);
    assert.match(added, /added a note to/);
    assert.match(added, /Nexus/);
    assert.match(added, /Just now/);
    assert.equal(
      await main
        .locator(".kt-activity-item")
        .first()
        .locator(".kt-activity-marker svg")
        .count(),
      1,
    );

    assert.equal(await page.locator(".kt-activity-compact").count(), 2);
    const compactActivity = page.locator(".kt-activity-compact").first();
    assert.equal(await compactActivity.locator(".kt-activity-item").count(), 2);
    const compactActivityPadding = await compactActivity
      .locator(".kt-activity-item")
      .evaluateAll((items) =>
        items.map((item) => ({
          top: parseFloat(getComputedStyle(item).paddingTop),
          bottom: parseFloat(getComputedStyle(item).paddingBottom),
        })),
      );
    assert.equal(compactActivityPadding[0].top, 0);
    assert.equal(compactActivityPadding.at(-1).bottom, 0);
    const empty = page.locator(".kt-activity-empty");
    assert.equal(await empty.getAttribute("role"), "status");
    assert.equal(await empty.textContent(), "No activity yet");
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("first pointer click on a chart keeps the clicked point instead of jumping to latest", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "line-chart",
    });
    await openComponent(page, "line-chart", "LineChart");
    const line = page
      .locator('.kt-chart[data-kt-chart="line"]:not(.kt-chart-compact)')
      .first();
    const linePlot = line.locator(".kt-chart-plot");
    const lineBox = await linePlot.boundingBox();
    await page.mouse.click(
      lineBox.x + lineBox.width * 0.1,
      lineBox.y + lineBox.height * 0.5,
    );
    assert.equal(
      await line.locator('[role="status"]').last().textContent(),
      "Nov 25: 38 events",
      "line chart first click should select the clicked point",
    );
    assert(
      await linePlot.evaluate((el) => el === document.activeElement),
      "clicked plot should receive focus",
    );

    await openComponent(page, "bar-chart", "BarChart");
    const bar = page
      .locator('.kt-chart[data-kt-chart="bar"]:not(.kt-chart-compact)')
      .first();
    const barPlot = bar.locator(".kt-chart-plot");
    const barBox = await barPlot.boundingBox();
    await page.mouse.click(
      barBox.x + barBox.width * 0.1,
      barBox.y + barBox.height * 0.5,
    );
    assert.equal(
      await bar.locator('[role="status"]').last().textContent(),
      "Mon: 365 events",
      "bar chart first click should select the first bar",
    );

    await openComponent(page, "multi-series-chart", "MultiSeriesChart");
    const multi = page.locator('[data-demo="multi-series"] .kt-chart').first();
    const multiPlot = multi.locator(".kt-chart-plot");
    const multiBox = await multiPlot.boundingBox();
    await page.mouse.click(
      multiBox.x + multiBox.width * 0.1,
      multiBox.y + multiBox.height * 0.5,
    );
    assert.equal(
      await multi.locator('[role="status"]').last().textContent(),
      "W1: Control 4.1 %; Treatment 4.2 %; Net lift 0.1 pp",
      "multi-series first click should select the clicked label",
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("multi-series bar legend swatches mirror the plot hatch patterns", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "multi-series-chart",
    });
    await openComponent(page, "multi-series-chart", "MultiSeriesChart");
    const swatches = page.locator(
      '[data-demo="multi-series"] .kt-chart-legend-swatch',
    );
    assert.deepEqual(
      await swatches.evaluateAll((items) =>
        items.map((item) => item.getAttribute("data-pattern")),
      ),
      ["0", "1", "2"],
    );
    const shapes = await swatches.evaluateAll((items) =>
      items.map((item) => ({
        paths: item.querySelectorAll("path").length,
        circles: item.querySelectorAll("circle").length,
        opacity: getComputedStyle(item.querySelector("rect")).opacity,
      })),
    );
    assert.equal(shapes[0].paths + shapes[0].circles, 0, "solid swatch");
    assert.equal(shapes[0].opacity, "0.72");
    assert(shapes[1].paths >= 1, "hatched swatch should draw diagonal lines");
    assert.equal(shapes[1].opacity, "0.2");
    assert(shapes[2].circles >= 3, "dotted swatch should draw dots");
    assert.equal(shapes[2].opacity, "0.2");
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("enlarged compact text keeps chart axes unclipped and captions inside the scroll region", async () => {
    const prefs = {
      mode: "light",
      accent: "nexus",
      density: "compact",
      uiSize: 24,
      contentSize: 24,
      codeSize: 20,
    };
    const { context, page, problems } = await openPage(browser, {
      width: 320,
      hash: "line-chart",
      prefs,
    });
    const checks = [
      ["line-chart", "LineChart"],
      ["bar-chart", "BarChart"],
      ["multi-series-chart", "MultiSeriesChart"],
    ];
    for (const [id, title] of checks) {
      await openComponent(page, id, title);
      const report = await page.evaluate(() => {
        const overlaps = [];
        for (const axis of document.querySelectorAll(".kt-chart-y")) {
          const rects = [...axis.querySelectorAll("span")]
            .map((span) => span.getBoundingClientRect())
            .sort((a, b) => a.top - b.top);
          for (let index = 1; index < rects.length; index += 1) {
            if (rects[index].top < rects[index - 1].bottom - 0.5) {
              overlaps.push(`${rects[index - 1].bottom - rects[index].top}px`);
            }
          }
        }
        return {
          overlaps,
          overflow:
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        };
      });
      assert.deepEqual(
        report.overlaps,
        [],
        `${id} y-axis labels should not overlap at 24px type`,
      );
      assert.equal(report.overflow, 0, `${id} should not overflow at 320px`);
    }

    await openComponent(page, "chart-data-table", "ChartDataTable");
    const caption = await page.evaluate(() => {
      const scroll = document.querySelector(".kt-chart-table-scroll");
      const captionNode = document.querySelector(".kt-chart-table caption");
      const scrollRect = scroll.getBoundingClientRect();
      const captionRect = captionNode.getBoundingClientRect();
      return {
        overflow:
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
        withinRight: captionRect.right <= scrollRect.right + 0.5,
        noCaptionOverflow:
          captionNode.scrollWidth <= captionNode.clientWidth + 1,
        scrolls: scroll.scrollWidth > scroll.clientWidth,
        deltasNowrap: [...document.querySelectorAll(".kt-delta-value")].every(
          (el) => getComputedStyle(el).whiteSpace === "nowrap",
        ),
      };
    });
    assert.equal(caption.overflow, 0);
    assert(caption.withinRight, "caption should stay inside the scroll region");
    assert(caption.noCaptionOverflow, "caption text should wrap, not clip");
    assert(caption.scrolls, "wide table should still scroll locally");
    assert(caption.deltasNowrap, "delta arrow and value should stay together");
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("taps keep chart tooltips inside a 320px viewport", async () => {
    const { context, page, problems } = await openPage(browser, {
      width: 320,
      hash: "line-chart",
      prefs: LIGHT,
      hasTouch: true,
    });
    for (const item of [
      { id: "line-chart", title: "LineChart" },
      { id: "bar-chart", title: "BarChart" },
    ]) {
      await openComponent(page, item.id, item.title);
      const plot = page
        .locator(".kt-chart:not(.kt-chart-compact) .kt-chart-plot")
        .first();
      const box = await plot.boundingBox();
      for (const fraction of [0.02, 0.5, 0.98]) {
        await page.touchscreen.tap(
          box.x + box.width * fraction,
          box.y + box.height * 0.5,
        );
        const tooltip = page.locator(".kt-chart-tooltip").first();
        await tooltip.waitFor();
        const tip = await tooltip.boundingBox();
        const live = await page
          .locator(".kt-chart:not(.kt-chart-compact)")
          .first()
          .locator('[role="status"]')
          .last()
          .textContent();
        assert(live.length > 0, `${item.id} tap should announce a value`);
        assert(
          tip.x >= -0.5,
          `${item.id} tooltip starts outside 320px at ${tip.x}`,
        );
        assert(
          tip.x + tip.width <= 320.5,
          `${item.id} tooltip ends at ${tip.x + tip.width}px`,
        );
        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        );
        assert.equal(overflow, 0, `${item.id} overflowed after tooltip`);
      }
    }
    assert.deepEqual(problems, []);
    await context.close();
  });
} finally {
  await browser.close();
}

const passed = results.filter(Boolean).length;
console.log(`\n[charts] ${passed}/${results.length} checks passed`);
if (passed !== results.length) process.exit(1);

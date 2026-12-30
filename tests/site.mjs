// Exercises the built KasiTek Brand & Design Hub in Chromium: every route,
// themes, preferences, brand pages, search, modals and interactive components.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
const TEAL_DARK = "rgb(71, 213, 178)";
const TEAL_LIGHT = "rgb(0, 111, 91)";
const NEXUS_DARK = "rgb(190, 160, 255)";
const NEXUS_LIGHT = "rgb(107, 63, 209)";
const TINY = 0.05;

const pages = [
  { id: "overview", title: "Hub overview" },
  { id: "brand/identity", title: "Identity & marks" },
  { id: "brand/assets", title: "Assets & downloads" },
  { id: "brand/writing", title: "Voice & writing" },
  { id: "brand/templates", title: "Templates" },
  { id: "standards/principles", title: "Principles & rubric" },
  { id: "standards/customisation", title: "Customisation policy" },
  { id: "standards/responsive", title: "Responsive & motion" },
  { id: "standards/governance", title: "AI rules & governance" },
  { id: "foundations/appearance", title: "Appearance" },
  { id: "foundations/colours", title: "Colours & accents" },
  { id: "foundations/typography", title: "Typography & density" },
  { id: "foundations/icons", title: "Icons" },
  { id: "components", title: "All components" },
  { id: "components/button", title: "Button & IconButton" },
  { id: "components/feedback", title: "Badge & Callout" },
  { id: "components/surface", title: "Card & Text" },
  { id: "components/forms", title: "Forms & PasswordField" },
  { id: "components/modal", title: "Modal" },
  { id: "components/table", title: "DataTable" },
  { id: "components/chat", title: "ChatComposer" },
  { id: "components/brand", title: "ProductMark" },
  { id: "patterns/playground", title: "Product playground" },
  { id: "guide/getting-started", title: "Getting started" },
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
    hash = "foundations/appearance",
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
        document.querySelector('.hub > aside nav [aria-current="page"]'),
      ).color,
      background: getComputedStyle(document.querySelector(".hub"))
        .backgroundColor,
      draft: document.querySelector(".kt-composer textarea").value,
      model: document
        .querySelector(".kt-tools .kt-select-value")
        ?.textContent.trim(),
      focus: active?.getAttribute("aria-label") || active?.tagName,
      outputs: [...document.querySelectorAll(".kt-stepper output")].map(
        (output) => output.textContent,
      ),
      selected: [
        ...document.querySelectorAll('.kt-preferences button[aria-pressed="true"]'),
      ].map((value) => value.textContent.trim()),
    };
  });
}

function titleCase(value) {
  return value[0].toUpperCase() + value.slice(1);
}

async function pickOption(page, trigger, option) {
  await trigger.click();
  await page.getByRole("option").filter({ hasText: option }).first().click();
  await page.waitForFunction(() => !document.querySelector('[role="listbox"]'));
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
  const discovery = await openPage(browser, {
    hash: "components",
    width: 1320,
  });
  const routes = await discovery.page
    .locator('.hub > aside nav a[href^="#/components/"]')
    .evaluateAll((links) =>
      links.map((a) => ({ id: a.hash.slice(2), title: a.textContent.trim() })),
    );
  assert.equal(new Set(routes.map((r) => r.id)).size, routes.length);
  for (const route of routes)
    if (!pages.some((p) => p.id === route.id)) pages.push(route);
  await discovery.context.close();
  await test("appearance preview follows the hub and button labels stay readable on hover", async () => {
    async function checkHover(button) {
      const before = await button.evaluate(
        (el) => getComputedStyle(el).backgroundColor,
      );
      await button.hover();
      const { fill, contrast } = await button.evaluate((el) => {
        const style = getComputedStyle(el);
        const ctx = document.createElement("canvas").getContext("2d");
        function luminance(color) {
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, 1, 1);
          const [r, g, b] = Array.from(
            ctx.getImageData(0, 0, 1, 1).data,
            (x) => {
              const s = x / 255;
              return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
            },
          );
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        }
        const a = luminance(style.backgroundColor),
          b = luminance(style.color);
        return {
          fill: style.backgroundColor,
          contrast: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
        };
      });
      assert.notEqual(fill, before);
      assert(
        contrast >= 4.5,
        `${await button.innerText()} hover contrast ${contrast}`,
      );
    }
    for (const mode of ["light", "dark"]) {
      const other = mode === "light" ? "dark" : "light";
      const { context, page, problems } = await openPage(browser, {
        hash: "components/preferences",
        prefs: { ...DARK, mode },
        colorScheme: other,
      });
      try {
        const preview = page.locator("article .kt-design");
        const modeGroup = page.getByRole("group", { name: "Colour mode" });
        const modeButton = (name) =>
          modeGroup.getByRole("button", { name: titleCase(name), exact: true });
        assert.equal(await preview.getAttribute("data-mode"), mode);
        await checkHover(
          preview.getByRole("button", { name: "Create project" }),
        );
        await checkHover(preview.getByRole("button", { name: "Cancel" }));
        assert.equal(await modeButton(mode).getAttribute("aria-pressed"), "true");
        await modeButton(other).click();
        assert.equal(await preview.getAttribute("data-mode"), other);
        assert.equal(await modeButton(other).getAttribute("aria-pressed"), "true");
        assert.equal(
          await page.locator(".hub").getAttribute("data-mode"),
          mode,
        );
        await page.getByRole("button", { name: "Reset to defaults" }).click();
        assert.equal(await modeButton(mode).getAttribute("aria-pressed"), "true");
        await page.getByRole("button", { name: "Switch theme" }).click();
        assert.equal(await modeButton(other).getAttribute("aria-pressed"), "true");
        await page.goto(url + "#/components/button");
        await checkHover(
          page.getByRole("button", { name: "Delete", exact: true }),
        );
        assert.deepEqual(problems, []);
      } finally {
        await context.close();
      }
    }
  });
  await test("all hub pages render cleanly at 1320, 768, 640, 390 and 320 px in both themes", async () => {
    const failures = [];
    for (const width of widths) {
      for (const mode of ["dark", "light"]) {
        const { context, page, problems } = await openPage(browser, {
          width,
          hash: "overview",
          prefs: { ...DARK, mode },
        });
        for (const item of pages) {
          await page.goto(`${url}#/${item.id}`);
          await page.waitForFunction(
            (title) => document.querySelector("h1")?.textContent === title,
            item.title,
          );
          const m = await pageMetrics(page);
          const min = await minimumFontSize(page);
          const chrome = await page.evaluate(() => ({
            aside: getComputedStyle(document.querySelector("aside")).display,
            menu: document.querySelector("header .menu").getBoundingClientRect()
              .width,
            current: document
              .querySelector('.hub > aside nav [aria-current="page"]')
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
          if (min.min < 11 - TINY)
            failures.push(`${label}: ${min.min}px text ("${min.sample}")`);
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

  await test("component gallery search, filters and keyboard navigation", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components",
    });
    const links = page.locator(".gallery a");
    const targets = await links.evaluateAll((items) =>
      items.map((a) => a.hash),
    );
    assert.deepEqual(
      [...new Set(targets)].sort(),
      pages
        .filter((p) => p.id.startsWith("components/"))
        .map((p) => "#/" + p.id)
        .sort(),
    );
    const names = await links.allTextContents();
    assert.equal(
      new Set(names).size,
      names.length,
      "Every gallery preview needs a distinct name",
    );
    await page.getByRole("button", { name: "Forms", exact: true }).click();
    const search = page.getByLabel("Search components");
    await search.fill("PasswordField");
    assert.deepEqual(await links.allTextContents(), ["Password field"]);
    await search.fill("missing example");
    await page.getByRole("button", { name: "Clear filters" }).click();
    assert.equal(await links.count(), targets.length);
    await search.fill("chat");
    await links.first().press("Enter");
    await page.waitForSelector("article .kt-composer");
    assert.equal(new URL(page.url()).hash, "#/components/chat");
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("the gallery finds every public React component by export name", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components",
    });
    try {
      const { exports } = JSON.parse(
        readFileSync(resolve(root, "packages/design/package.json"), "utf8"),
      );
      const search = page.getByLabel("Search components");
      const missing = [];
      for (const [entry, target] of Object.entries(exports)) {
        if (!target.import || entry === "./icons") continue;
        const library = await import("@kasitek/design" + entry.slice(1));
        for (const key of Object.keys(library).filter((name) =>
          /^[A-Z][a-z]/.test(name),
        )) {
          await search.fill(key);
          if (!(await page.locator(".gallery a").count()))
            missing.push(entry + " " + key);
        }
      }
      assert.deepEqual(missing, []);
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("provider and tool marks load offline and filter by name", async () => {
    const { page, context, problems } = await openPage(browser, {
      hash: "components/integrations",
    });
    const images = page.locator("article .icon-tile img");
    assert.equal(await images.count(), 51);
    await images.evaluateAll((items) =>
      Promise.all(items.map((img) => img.decode())),
    );
    assert(
      await images.evaluateAll((items) =>
        items.every(
          (img) => img.src.startsWith("data:image/") && img.naturalWidth > 0,
        ),
      ),
    );
    await page.getByLabel("Search providers and tools").fill("google drive");
    assert.deepEqual(
      await page.locator("article .icon-tile").allTextContents(),
      ["google-drive"],
    );
    assert.deepEqual(problems, []);
    await context.close();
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
    assert.equal(m.accent, TEAL_DARK);
    assert.equal(m.background, DARK_BG);

    await page.locator(".kt-composer textarea").fill("Keep this draft");
    await pickOption(
      page,
      page.getByRole("combobox", { name: "Assistant" }),
      "Spectra",
    );

    await page.getByRole("button", { name: "Increase interface size" }).click();
    m = await readAppearance(page);
    assert.deepEqual(m.outputs, ["15 px", "15 px", "13 px"]);
    assert(Math.abs(m.sizes.ui - 15 * 0.92857) < TINY);
    assert(Math.abs(m.sizes.content - 15) < TINY);
    assert.equal(m.focus, "Increase interface size");
    assert.equal(m.draft, "Keep this draft");

    await page.getByRole("button", { name: "Increase content size" }).click();
    await page.keyboard.press("Enter");
    m = await readAppearance(page);
    assert.deepEqual(m.outputs, ["15 px", "17 px", "13 px"]);
    assert(Math.abs(m.sizes.content - 17) < TINY);
    assert.equal(m.model, "Spectra");

    await page.getByRole("button", { name: "Increase code size" }).click();
    m = await readAppearance(page);
    assert.deepEqual(m.outputs, ["15 px", "17 px", "14 px"]);
    assert(Math.abs(m.sizes.code - 14) < TINY);

    await page
      .getByRole("group", { name: "Density" })
      .getByRole("button", { name: "Compact", exact: true })
      .click();
    m = await readAppearance(page);
    assert.equal(m.data.density, "compact");
    assert.equal(m.vars.pad, "12px");

    await page
      .getByRole("group", { name: "Accent" })
      .getByRole("button", { name: "Nexus", exact: true })
      .click();
    m = await readAppearance(page);
    assert.equal(m.accent, NEXUS_DARK);

    await page
      .getByRole("group", { name: "Colour mode" })
      .getByRole("button", { name: "Light", exact: true })
      .click();
    m = await readAppearance(page);
    assert.equal(m.background, LIGHT_BG);
    assert.equal(m.accent, NEXUS_LIGHT);

    await page.getByRole("button", { name: "Switch theme" }).click();
    m = await readAppearance(page);
    assert.equal(m.data.mode, "dark");
    assert.equal(m.draft, "Keep this draft");

    await page.reload();
    await page.waitForSelector(".kt-design h1");
    m = await readAppearance(page);
    assert.deepEqual(m.data, {
      mode: "dark",
      accent: "nexus",
      density: "compact",
    });
    assert.deepEqual(m.outputs, ["15 px", "17 px", "14 px"]);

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
    }
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("global Appearance modal and Quick Find (Ctrl+K) work across routes", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "brand/identity",
      prefs: DARK,
    });
    await page.getByRole("button", { name: "Appearance settings" }).click();
    await page.waitForSelector("dialog[open]");
    await page
      .locator("dialog[open]")
      .getByRole("group", { name: "Accent" })
      .getByRole("button", { name: "Nexus", exact: true })
      .click();
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    assert.equal(
      await page.evaluate(
        () => document.querySelector(".kt-design").dataset.accent,
      ),
      "nexus",
    );
    assert.equal(await page.locator("h1").textContent(), "Identity & marks");

    await page.keyboard.press("Control+k");
    await page.waitForSelector("dialog[open]");
    await page.getByLabel("Search pages and components").fill("Templates");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "Templates",
    );

    // Legacy hash redirect still works.
    await page.goto(`${url}#actions`);
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "Button & IconButton",
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("brand, standards, icons and playground interactive flows", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "brand/identity",
      prefs: DARK,
      permissions: ["clipboard-read", "clipboard-write"],
    });
    // 4 products × (3 surfaces × 3 sizes = 9 marks) = 36 SVG marks.
    assert.equal(await page.locator(".size-matrix .kt-mark svg").count(), 36);

    await page.goto(`${url}#/brand/assets`);
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "Assets & downloads",
    );
    await page.getByRole("button", { name: "Monochrome" }).click();
    assert.equal(await page.locator(".kt-table tbody tr").count(), 8);
    await page.getByRole("button", { name: "Copy SVG" }).first().click();
    await page.getByRole("button", { name: "Copied" }).waitFor();

    await page.goto(`${url}#/brand/templates`);
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "Templates",
    );
    await page.getByRole("button", { name: "GitHub Light" }).click();
    assert(
      await page
        .locator(".social-frame")
        .evaluate((el) => el.classList.contains("is-light")),
    );
    await page.getByRole("button", { name: "Memory" }).click();
    assert(
      (await page.locator(".social-pkg").textContent()).includes("memory"),
    );

    for (const name of ["Email", "Presentation"]) {
      await page
        .getByRole("group", { name: "Template category" })
        .getByRole("button", { name, exact: true })
        .click();
      const pending = page.waitForEvent("download");
      await page.getByRole("button", { name: "Download template" }).click();
      const download = await pending;
      const html = readFileSync(await download.path(), "utf8");
      assert.match(html, /data:image\/png;base64,/);
      assert(!html.includes("{{MARK_DATA_URI}}"));
    }

    await page.goto(`${url}#/standards/principles`);
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "Principles & rubric",
    );
    const before = await page.locator(".kt-badge").first().textContent();
    await page.locator('.rubric-list input[role="switch"]').last().click();
    const after = await page.locator(".kt-badge").first().textContent();
    assert.notEqual(before, after);

    await page.goto(`${url}#/standards/customisation`);
    await page.waitForFunction(
      () =>
        document.querySelector("h1")?.textContent === "Customisation policy",
    );
    await page.getByRole("button", { name: "Required" }).click();
    assert.equal(await page.locator(".kt-table tbody tr").count(), 4);

    await page.goto(`${url}#/foundations/icons`);
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "Icons",
    );
    const totalIcons = await page.locator(".icon-tile").count();
    assert(totalIcons >= 35, `expected >=35 icons, got ${totalIcons}`);
    await page.getByLabel("Search icons").fill("shield");
    assert.equal(await page.locator(".icon-tile").count(), 1);

    await page.goto(`${url}#/patterns/playground`);
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "Product playground",
    );
    await page.getByRole("button", { name: "Ripple" }).click();
    assert.equal(
      await page.evaluate(
        () => document.querySelector(".kt-design").dataset.accent,
      ),
      "ripple",
    );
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
    assert(Math.abs(m.sizes.ui - 11) < TINY);
    assert(Math.abs(m.sizes.badge - 11) < TINY);
    const smallest = await minimumFontSize(page);
    assert(smallest.min >= 11 - TINY);

    await page.getByRole("button", { name: "Reset to defaults" }).click();
    m = await readAppearance(page);
    assert.deepEqual(m.outputs, ["14 px", "15 px", "13 px"]);
    await context.close();
  });

  await test("system mode follows the operating system theme", async () => {
    const { context, page } = await openPage(browser, {
      prefs: { ...DARK, mode: "system" },
      colorScheme: "light",
    });
    assert.equal(
      await page.evaluate(
        () => getComputedStyle(document.querySelector(".hub")).backgroundColor,
      ),
      LIGHT_BG,
    );
    await page.emulateMedia({ colorScheme: "dark" });
    await page.waitForFunction(
      (value) =>
        getComputedStyle(document.querySelector(".hub")).backgroundColor ===
        value,
      DARK_BG,
    );
    assert.equal(
      await page.evaluate(
        () =>
          getComputedStyle(
            document.querySelector('.hub > aside nav [aria-current="page"]'),
          ).color,
      ),
      TEAL_DARK,
    );
    await page.emulateMedia({ colorScheme: "light" });
    await page.waitForFunction(
      (value) =>
        getComputedStyle(document.querySelector(".hub")).backgroundColor ===
        value,
      LIGHT_BG,
    );
    assert.equal(
      await page.evaluate(
        () =>
          getComputedStyle(
            document.querySelector('.hub > aside nav [aria-current="page"]'),
          ).color,
      ),
      TEAL_LIGHT,
    );
    await context.close();
  });

  await test("components: button loading, modal focus, forms, table sort and chat", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/button",
      prefs: DARK,
      permissions: ["clipboard-read", "clipboard-write"],
    });
    assert(await page.getByRole("button", { name: "Deploy" }).isDisabled());
    await page.getByRole("button", { name: "Save", exact: true }).click();
    const saving = page.getByRole("button", { name: "Saving…" });
    await saving.waitFor();
    assert.equal(await saving.getAttribute("aria-busy"), "true");
    await page
      .getByRole("button", { name: "Saved" })
      .waitFor({ timeout: 4000 });

    const code = await page.locator("pre .kt-code").first().textContent();
    await page.getByRole("button", { name: "Copy code" }).click();
    await page.getByRole("button", { name: "Copied" }).waitFor();
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      code,
    );

    // Modal focus & validation.
    await page.goto(`${url}#/components/modal`);
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "Modal",
    );
    const trigger = page.getByRole("button", { name: "New project" });
    await trigger.click();
    await page.waitForSelector("dialog[open]");
    const name = page.getByLabel("Project name");
    assert(await name.evaluate((el) => el === document.activeElement));
    await page.getByRole("button", { name: "Create project" }).click();
    assert.equal(await page.locator("dialog[open]").count(), 1);
    await name.fill("Atlas");
    await page.getByRole("button", { name: "Create project" }).click();
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    assert(await trigger.evaluate((el) => el === document.activeElement));

    // Forms validation, password reveal, switch.
    await page.goto(`${url}#/components/forms`);
    await page.waitForFunction(
      () =>
        document.querySelector("h1")?.textContent === "Forms & PasswordField",
    );
    await page.getByRole("button", { name: "Preview invite" }).click();
    const email = page.getByLabel("Email");
    assert.equal(await email.getAttribute("aria-invalid"), "true");
    await email.click();
    const fieldOutline = (el) =>
      el.evaluate((node) => getComputedStyle(node).outlineStyle);
    assert.equal(
      await fieldOutline(email),
      "none",
      "focused text fields rely on one border, not a second outline",
    );
    await email.fill("ops@example.com");
    assert.equal(await fieldOutline(email), "none");
    assert.equal(
      await email.evaluate((el) => getComputedStyle(el).borderColor),
      TEAL_DARK,
    );
    await page.getByRole("button", { name: "Preview invite" }).click();
    await page
      .getByRole("status")
      .filter({ hasText: "Invitation ready for ops@example.com." })
      .waitFor();
    await page.getByRole("button", { name: "Show password" }).click();
    assert.equal(
      await page.getByLabel("Demo password").getAttribute("type"),
      "text",
    );

    // Table sorting & empty state.
    await page.goto(`${url}#/components/table`);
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
    assert.equal(await page.locator(".kt-empty").textContent(), "No results");

    // Chat send, stream, stop, Enter newline while streaming.
    await page.goto(`${url}#/components/chat`);
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "ChatComposer",
    );
    const composer = page.locator(".kt-composer textarea");
    await composer.click();
    const composerFocus = await composer.evaluate((el) => {
      const textarea = getComputedStyle(el);
      const box = getComputedStyle(el.closest(".kt-composer"));
      return {
        outline: textarea.outlineStyle,
        border: box.borderColor,
        shadow: box.boxShadow,
      };
    });
    assert.equal(
      composerFocus.outline,
      "none",
      "the composer textarea never draws an outline inside the composer",
    );
    assert.equal(composerFocus.shadow, "none");
    assert.equal(composerFocus.border, TEAL_DARK);
    await composer.fill("Check status");
    await page.locator(".kt-composer .kt-icon").click();
    assert.equal(
      await page.locator(".kt-composer .kt-icon").getAttribute("aria-label"),
      "Stop",
    );
    await composer.fill("Queued");
    await composer.press("Enter");
    assert.equal(await composer.inputValue(), "Queued\n");
    await page.locator(".kt-composer .kt-icon").click();
    assert.equal(
      await page.locator(".kt-composer .kt-icon").getAttribute("aria-label"),
      "Send",
    );

    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("mobile drawer and enlarged text layout at 320px", async () => {
    const { context, page, problems } = await openPage(browser, {
      width: 320,
      hash: "overview",
      prefs: { ...DARK, uiSize: 18, contentSize: 20, codeSize: 16 },
    });
    const m = await pageMetrics(page);
    assert.equal(m.overflow, 0, `320px enlarged overflow: ${m.overflow}`);
    await page.getByRole("button", { name: "Menu" }).click();
    await page.waitForSelector("dialog[open]");
    await page.locator('dialog nav a[href="#/brand/identity"]').click();
    await page.waitForFunction(
      () =>
        !document.querySelector("dialog[open]") &&
        document.querySelector("h1")?.textContent === "Identity & marks",
    );
    assert.deepEqual(problems, []);
    await context.close();
  });
} finally {
  await browser.close();
}

const passed = results.filter(Boolean).length;
console.log(`\n[site] ${passed}/${results.length} checks passed`);
if (passed !== results.length) process.exit(1);

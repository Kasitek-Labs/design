// Exercises the editor components in the built KasiTek Brand & Design Hub:
// Markdown safety, CodeBlock copy, Editor live preview/JSON, SplitPane
// pointer/keyboard resizing and FileUpload choose, drag, remove and validation.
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
  { id: "components/markdown", title: "Markdown" },
  { id: "components/code-block", title: "CodeBlock" },
  { id: "components/editor", title: "Editor" },
  { id: "components/split-pane", title: "SplitPane" },
  { id: "components/file-upload", title: "FileUpload" },
];
const previewNames = [
  "Markdown",
  "Code block",
  "Editor",
  "Split pane",
  "File upload",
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
    hash = "components/markdown",
    prefs = DARK,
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
  await test("all five editor pages render cleanly at 1320, 768, 640, 390 and 320 px in both themes", async () => {
    const failures = [];
    for (const width of widths) {
      for (const mode of ["dark", "light"]) {
        const { context, page, problems } = await openPage(browser, {
          width,
          hash: "components/markdown",
          prefs: { ...DARK, mode },
        });
        for (const item of pages) {
          await go(page, item.id, item.title);
          const metrics = await pageMetrics(page);
          const min = await minimumFontSize(page);
          const theme = await page.evaluate(() => {
            const design = document.querySelector(".kt-design");
            const cs = getComputedStyle(design);
            return {
              mode: design.dataset.mode,
              color: cs.color,
              hub: getComputedStyle(document.querySelector(".hub"))
                .backgroundColor,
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

  await test("gallery lists distinct previews and links for every editor component", async () => {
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
    const texts = (await links.allInnerTexts()).map((text) => text.trim());
    for (const name of previewNames) {
      assert.equal(
        texts.filter((text) => text === name).length,
        1,
        `expected one preview named ${name}`,
      );
    }
    const search = page.getByLabel("Search components");
    await search.fill("File upload");
    assert.deepEqual(
      (await links.allInnerTexts()).map((text) => text.trim()),
      ["File upload"],
    );
    await search.fill("Split pane");
    assert.deepEqual(
      (await links.allInnerTexts()).map((text) => text.trim()),
      ["Split pane"],
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Markdown renders safely, skips raw HTML, blocks external images and copies code", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/markdown",
      permissions: ["clipboard-read", "clipboard-write"],
    });
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "Markdown",
    );
    const md = page.locator(".kt-markdown");
    assert.equal(await md.count(), 1);
    assert.equal(await md.locator("h1").textContent(), "Release notes");
    assert.equal(
      await md.locator("h2").textContent(),
      "Workspace improvements",
    );
    assert.equal(
      await md.locator("strong").first().textContent(),
      "project search",
    );
    assert.equal(
      await md.locator("em").first().textContent(),
      "draft indicators",
    );
    assert.equal(await md.locator("li").count(), 3);
    assert.equal(
      await md.locator("code.kt-md-code").first().textContent(),
      "⌘K",
    );
    assert.equal(await md.locator("img").count(), 0);
    assert.equal(await md.locator("script").count(), 0);
    assert.equal(await md.locator("[data-raw-html]").count(), 0);
    assert.equal(await md.locator(".kt-md-image").count(), 1);
    assert(
      (await md.locator(".kt-md-image").innerText()).includes(
        "Architecture diagram",
      ),
    );
    const text = await md.innerText();
    assert(!text.includes("Raw image"), "raw HTML image should be skipped");
    assert.equal(await md.locator("span[data-raw-html]").count(), 0);
    assert.equal(
      await md.locator(".kt-md-link-blocked").textContent(),
      "blocked",
    );
    assert.equal(await md.locator('a[href^="javascript"]').count(), 0);
    const external = md.locator('a[href="https://kasitek.co.za"]');
    assert.equal(await external.getAttribute("target"), "_blank");
    assert((await external.getAttribute("rel")).includes("noopener"));
    assert((await external.getAttribute("rel")).includes("noreferrer"));
    assert.equal(
      await md.locator('a[href="#/components/markdown"]').count(),
      1,
    );

    const block = md.locator(".kt-codeblock");
    assert.equal(await block.count(), 1);
    assert.equal(
      await block.locator(".kt-codeblock-title").textContent(),
      "bash",
    );
    assert.equal(
      await block.locator("pre code").textContent(),
      "npm run preview",
    );
    await block.getByRole("button", { name: "Copy code" }).click();
    await block.getByRole("button", { name: "Copied" }).waitFor();
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      "npm run preview",
    );
    assert.equal(
      await block.locator('[role="status"]').textContent(),
      "Copied to clipboard",
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("CodeBlock copies exact text, announces state and resets its label", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/code-block",
      permissions: ["clipboard-read", "clipboard-write"],
    });
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "CodeBlock",
    );
    const block = page.locator(".kt-codeblock");
    assert.equal(await block.count(), 1);
    const pre = block.locator("pre");
    assert.equal(await pre.getAttribute("role"), "region");
    assert.equal(await pre.getAttribute("tabindex"), "0");
    assert.equal(await pre.getAttribute("aria-label"), "src/greet.ts code");
    const code = await pre.locator("code").textContent();
    assert(code.includes("export function greet(name: string)"));
    assert.equal(
      await block.locator(".kt-codeblock-title").textContent(),
      "src/greet.ts",
    );
    await block.getByRole("button", { name: "Copy code" }).click();
    await block.getByRole("button", { name: "Copied" }).waitFor();
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      code,
    );
    assert.equal(
      await block.locator('[role="status"]').textContent(),
      "Copied to clipboard",
    );
    await block
      .getByRole("button", { name: "Copy code" })
      .waitFor({ timeout: 3500 });
    assert.equal(await block.locator('[role="status"]').textContent(), "");
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Editor tabs, live Markdown preview, JSON validation and split controls", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/editor",
    });
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "Editor",
    );
    const editor = page.locator(".kt-editor");
    assert.equal(await editor.count(), 1);
    const split = editor.locator(".kt-split");
    assert.equal(await split.getAttribute("data-stacked"), null);

    const markdownTab = editor.getByRole("tab", { name: "Markdown" });
    const jsonTab = editor.getByRole("tab", { name: "JSON" });
    assert.equal(await markdownTab.getAttribute("aria-selected"), "true");
    assert.equal(await jsonTab.getAttribute("aria-selected"), "false");
    assert.equal(await markdownTab.getAttribute("tabindex"), "0");
    assert.equal(await jsonTab.getAttribute("tabindex"), "-1");

    const preview = editor.locator(".kt-preview");
    const words = editor.locator(".kt-editor-words");
    assert.equal(await preview.locator("h1").textContent(), "Release notes");
    assert.equal(await preview.locator("li").count(), 7);
    assert(/^\d+ words$/.test(await words.textContent()));

    let textarea = editor.getByRole("textbox", { name: "Markdown source" });
    assert((await textarea.inputValue()).startsWith("# Release notes"));
    await textarea.fill("One two three");
    assert.equal(await preview.locator("p").textContent(), "One two three");
    assert.equal(await words.textContent(), "3 words");
    await textarea.fill("# Draft\n\nLive **preview** works.");
    assert.equal(await preview.locator("h1").textContent(), "Draft");
    assert.equal(await preview.locator("strong").textContent(), "preview");
    assert.equal(await words.textContent(), "5 words");

    await jsonTab.click();
    assert.equal(await jsonTab.getAttribute("aria-selected"), "true");
    assert.equal(await markdownTab.getAttribute("aria-selected"), "false");
    textarea = editor.getByRole("textbox", { name: "JSON source" });
    assert((await textarea.inputValue()).includes('"release": "1.4.0"'));
    assert.equal(await words.textContent(), "Valid JSON");
    assert(
      (await preview.locator("pre code").textContent()).includes(
        '"channel": "preview"',
      ),
    );

    await markdownTab.click();
    textarea = editor.getByRole("textbox", { name: "Markdown source" });
    assert((await textarea.inputValue()).includes("# Draft"));
    assert.equal(await preview.locator("h1").textContent(), "Draft");

    await markdownTab.focus();
    await page.keyboard.press("ArrowRight");
    assert.equal(await jsonTab.getAttribute("aria-selected"), "true");
    assert(
      await jsonTab.evaluate((el) => el === document.activeElement),
      "ArrowRight should focus the JSON tab",
    );
    assert.equal(
      await editor.getByRole("tabpanel").getAttribute("aria-labelledby"),
      await jsonTab.getAttribute("id"),
    );
    await page.keyboard.press("ArrowLeft");
    assert.equal(await markdownTab.getAttribute("aria-selected"), "true");
    assert(
      await markdownTab.evaluate((el) => el === document.activeElement),
      "ArrowLeft should focus the Markdown tab",
    );
    await page.keyboard.press("End");
    assert.equal(await jsonTab.getAttribute("aria-selected"), "true");
    await page.keyboard.press("Home");
    assert.equal(await markdownTab.getAttribute("aria-selected"), "true");

    await jsonTab.click();
    textarea = editor.getByRole("textbox", { name: "JSON source" });
    await textarea.fill("{");
    assert.equal(await words.textContent(), "Invalid JSON");
    assert(
      (await preview.locator(".kt-editor-error").innerText()).includes(
        "Invalid JSON",
      ),
    );
    await textarea.fill('{"ok": true}');
    assert.equal(await words.textContent(), "Valid JSON");
    assert.equal(await preview.locator(".kt-editor-error").count(), 0);
    assert(
      (await preview.locator("pre code").textContent()).includes('"ok": true'),
    );

    await markdownTab.click();
    const separator = editor.getByRole("separator", {
      name: "Resize editor and preview",
    });
    assert.equal(await separator.getAttribute("aria-valuemin"), "30");
    assert.equal(await separator.getAttribute("aria-valuemax"), "70");
    assert.equal(await separator.getAttribute("aria-valuenow"), "50");
    assert.equal(
      await separator.getAttribute("aria-valuetext"),
      "50% Markdown source, 50% Rendered preview",
    );
    const controls = (await separator.getAttribute("aria-controls")).split(
      /\s+/,
    );
    assert.equal(controls.length, 2);
    const controlLabels = await page.evaluate(
      (ids) =>
        ids.map((id) =>
          document.getElementById(id)?.getAttribute("aria-label"),
        ),
      controls,
    );
    assert.deepEqual(controlLabels, ["Markdown source", "Rendered preview"]);
    const readout = editor.locator(".kt-editor-readout");
    assert.equal(await readout.textContent(), "50% / 50%");

    await separator.focus();
    await page.keyboard.press("ArrowLeft");
    assert.equal(await separator.getAttribute("aria-valuenow"), "48");
    assert.equal(await readout.textContent(), "48% / 52%");
    await page.keyboard.press("Shift+ArrowRight");
    assert.equal(await separator.getAttribute("aria-valuenow"), "56");
    await page.keyboard.press("Home");
    assert.equal(await separator.getAttribute("aria-valuenow"), "30");
    await page.keyboard.press("End");
    assert.equal(await separator.getAttribute("aria-valuenow"), "70");
    await page.keyboard.press("Enter");
    assert.equal(await separator.getAttribute("aria-valuenow"), "50");
    await page.keyboard.press("ArrowLeft");
    assert.equal(await separator.getAttribute("aria-valuenow"), "48");
    await page.keyboard.press(" ");
    assert.equal(await separator.getAttribute("aria-valuenow"), "50");

    await page.keyboard.press("End");
    assert.equal(await separator.getAttribute("aria-valuenow"), "70");
    await separator.dblclick();
    assert.equal(await separator.getAttribute("aria-valuenow"), "50");

    const reset = editor.getByRole("button", { name: "Reset 50 / 50" });
    await separator.focus();
    await page.keyboard.press("ArrowLeft");
    assert.equal(await separator.getAttribute("aria-valuenow"), "48");
    await reset.click();
    assert.equal(await separator.getAttribute("aria-valuenow"), "50");
    assert.equal(await readout.textContent(), "50% / 50%");

    await separator.scrollIntoViewIfNeeded();
    const splitBox = await split.boundingBox();
    const sepBox = await separator.boundingBox();
    const leftBefore = await split.locator(".kt-split-left").boundingBox();
    const y = sepBox.y + sepBox.height / 2;
    await page.mouse.move(sepBox.x + sepBox.width / 2, y);
    await page.mouse.down();
    assert.equal(await separator.getAttribute("data-dragging"), "true");
    assert(
      await page.evaluate(() =>
        document.body.classList.contains("kt-split-resizing"),
      ),
    );
    await page.mouse.move(splitBox.x + splitBox.width * 0.65, y, { steps: 5 });
    const dragged = Number(await separator.getAttribute("aria-valuenow"));
    assert(
      Math.abs(dragged - 65) <= 2,
      `expected pointer drag near 65, got ${dragged}`,
    );
    await page.mouse.up();
    assert.equal(await separator.getAttribute("data-dragging"), null);
    assert(
      !(await page.evaluate(() =>
        document.body.classList.contains("kt-split-resizing"),
      )),
    );
    const leftAfter = await split.locator(".kt-split-left").boundingBox();
    assert(
      leftAfter.width > leftBefore.width + 40,
      `left pane should grow after drag (${leftBefore.width} -> ${leftAfter.width})`,
    );
    assert.equal(
      await readout.textContent(),
      `${dragged}% / ${100 - dragged}%`,
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("SplitPane has a wide handle, keyboard, pointer drag and reset", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/split-pane",
    });
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "SplitPane",
    );
    const split = page.locator(".kt-split");
    assert.equal(await split.count(), 1);
    const separator = split.getByRole("separator", {
      name: "Resize source and preview",
    });
    assert.equal(await separator.getAttribute("aria-orientation"), "vertical");
    assert.equal(await separator.getAttribute("aria-valuemin"), "30");
    assert.equal(await separator.getAttribute("aria-valuemax"), "70");
    assert.equal(await separator.getAttribute("aria-valuenow"), "50");
    assert.equal(
      await separator.getAttribute("aria-valuetext"),
      "50% Source, 50% Preview",
    );
    const controls = (await separator.getAttribute("aria-controls")).split(
      /\s+/,
    );
    const controlLabels = await page.evaluate(
      (ids) =>
        ids.map((id) =>
          document.getElementById(id)?.getAttribute("aria-label"),
        ),
      controls,
    );
    assert.deepEqual(controlLabels, ["Source", "Preview"]);
    assert.equal(await split.locator(".kt-pane").count(), 2);

    await separator.scrollIntoViewIfNeeded();
    const sepBox = await separator.boundingBox();
    assert(
      sepBox.width >= 22,
      `expected a wide 24px handle, got ${sepBox.width}px`,
    );

    await separator.focus();
    await page.keyboard.press("ArrowRight");
    assert.equal(await separator.getAttribute("aria-valuenow"), "52");
    await page.keyboard.press("Shift+ArrowRight");
    assert.equal(await separator.getAttribute("aria-valuenow"), "60");
    await page.keyboard.press("Home");
    assert.equal(await separator.getAttribute("aria-valuenow"), "30");
    await page.keyboard.press("End");
    assert.equal(await separator.getAttribute("aria-valuenow"), "70");
    await page.keyboard.press("Enter");
    assert.equal(await separator.getAttribute("aria-valuenow"), "50");
    assert(
      (await page.getByText("Current split: 50% / 50%").count()) === 1,
      "demo readout should follow the separator value",
    );

    const splitBox = await split.boundingBox();
    const box = await separator.boundingBox();
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width / 2, y);
    await page.mouse.down();
    assert.equal(await separator.getAttribute("data-dragging"), "true");
    assert(
      await page.evaluate(() =>
        document.body.classList.contains("kt-split-resizing"),
      ),
    );
    await page.mouse.move(splitBox.x + splitBox.width * 0.4, y, { steps: 4 });
    const dragged = Number(await separator.getAttribute("aria-valuenow"));
    assert(
      Math.abs(dragged - 40) <= 2,
      `expected pointer drag near 40, got ${dragged}`,
    );
    await page.mouse.up();
    assert.equal(await separator.getAttribute("data-dragging"), null);
    assert(
      !(await page.evaluate(() =>
        document.body.classList.contains("kt-split-resizing"),
      )),
    );

    await separator.dblclick();
    assert.equal(await separator.getAttribute("aria-valuenow"), "50");
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("FileUpload chooses, removes with focus return and validates files", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/file-upload",
    });
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "FileUpload",
    );
    const upload = page.locator(".kt-upload");
    const input = upload.locator('input[type="file"]');
    const files = upload.locator(".kt-upload-file");
    const status = upload.locator(".kt-upload-status");
    const alert = upload.getByRole("alert");
    const choose = upload.getByRole("button", { name: "Choose files" });
    assert.equal(await choose.count(), 1);
    assert(
      (await upload.locator(".kt-upload-hint").innerText()).includes(
        "max 3 files",
      ),
    );

    await input.setInputFiles({
      name: "release-notes.md",
      mimeType: "text/markdown",
      buffer: Buffer.from("# Notes"),
    });
    await page.waitForFunction(
      () => document.querySelectorAll(".kt-upload-file").length === 1,
    );
    assert.equal(
      await files.first().locator(".kt-upload-file-name").textContent(),
      "release-notes.md",
    );
    assert.equal(
      await files.first().locator(".kt-upload-file-size").textContent(),
      "7 B",
    );
    assert.equal(await status.textContent(), "1 file added.");
    assert.equal(await page.getByText("1 of 3 files selected").count(), 1);
    assert.equal(await alert.count(), 0);

    await input.setInputFiles({
      name: "config.json",
      mimeType: "application/json",
      buffer: Buffer.from("{}"),
    });
    await page.waitForFunction(
      () => document.querySelectorAll(".kt-upload-file").length === 2,
    );
    assert.equal(await page.getByText("2 of 3 files selected").count(), 1);

    await upload
      .getByRole("button", { name: "Remove release-notes.md" })
      .click();
    await page.waitForFunction(
      () => document.querySelectorAll(".kt-upload-file").length === 1,
    );
    assert.equal(
      await files.first().locator(".kt-upload-file-name").textContent(),
      "config.json",
    );
    assert.equal(await status.textContent(), "release-notes.md removed.");
    assert.equal(await page.getByText("1 of 3 files selected").count(), 1);
    const focused = await page.evaluate(() => ({
      tag: document.activeElement?.tagName,
      text: document.activeElement?.textContent?.trim(),
    }));
    assert.equal(focused.tag, "BUTTON");
    assert.equal(focused.text, "Choose files");

    await input.setInputFiles({
      name: "malware.exe",
      mimeType: "application/octet-stream",
      buffer: Buffer.from("MZ"),
    });
    await alert.waitFor();
    assert(
      (await alert.innerText()).includes("not an accepted file type"),
      "expected type rejection message",
    );
    assert.equal(await files.count(), 1);
    assert.equal(await status.textContent(), "1 file rejected.");
    assert.equal(await page.getByText("1 of 3 files selected").count(), 1);

    await input.setInputFiles({
      name: "notes.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("hello"),
    });
    await page.waitForFunction(
      () => document.querySelectorAll(".kt-upload-file").length === 2,
    );
    assert.equal(await alert.count(), 0);
    assert.equal(await status.textContent(), "1 file added.");

    await input.setInputFiles({
      name: "huge.md",
      mimeType: "text/markdown",
      buffer: Buffer.alloc(1024 * 1024 + 1, 97),
    });
    await alert.waitFor();
    assert(
      (await alert.innerText()).includes("larger than 1 MB"),
      "expected size rejection message",
    );
    assert.equal(await files.count(), 2);

    await input.setInputFiles([
      {
        name: "a.md",
        mimeType: "text/markdown",
        buffer: Buffer.from("# A"),
      },
      {
        name: "b.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("B"),
      },
    ]);
    await page.waitForFunction(
      () => document.querySelectorAll(".kt-upload-file").length === 3,
    );
    assert(
      (await alert.innerText()).includes("You can add up to 3 files."),
      "expected count rejection message",
    );
    assert.equal(await status.textContent(), "1 file added.");
    assert.equal(await page.getByText("3 of 3 files selected").count(), 1);
    const names = await upload.locator(".kt-upload-file-name").allInnerTexts();
    assert.deepEqual(names, ["config.json", "notes.txt", "a.md"]);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("FileUpload drag and drop highlights the zone, adds files and clears drag state", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/file-upload",
    });
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "FileUpload",
    );
    const upload = page.locator(".kt-upload");
    const zone = upload.locator(".kt-upload-zone");
    const transfer = await page.evaluateHandle(() => {
      const data = new DataTransfer();
      data.items.add(
        new File(["# Dropped notes"], "dropped.md", {
          type: "text/markdown",
        }),
      );
      return data;
    });

    await zone.dispatchEvent("dragenter", { dataTransfer: transfer });
    assert.equal(await zone.getAttribute("data-dragging"), "true");
    await zone.dispatchEvent("dragleave", { dataTransfer: transfer });
    assert.equal(await zone.getAttribute("data-dragging"), null);

    await zone.dispatchEvent("dragenter", { dataTransfer: transfer });
    await zone.dispatchEvent("dragover", { dataTransfer: transfer });
    assert.equal(await zone.getAttribute("data-dragging"), "true");
    await zone.dispatchEvent("drop", { dataTransfer: transfer });
    await page.waitForFunction(
      () => document.querySelectorAll(".kt-upload-file").length === 1,
    );
    assert.equal(await zone.getAttribute("data-dragging"), null);
    assert.equal(
      await upload.locator(".kt-upload-file-name").textContent(),
      "dropped.md",
    );
    assert.equal(
      await upload.locator(".kt-upload-file-size").textContent(),
      "15 B",
    );
    assert.equal(
      await upload.locator(".kt-upload-status").textContent(),
      "1 file added.",
    );
    assert.equal(await page.getByText("1 of 3 files selected").count(), 1);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("SplitPane and Editor stack at 320 px with hidden handles and no overflow", async () => {
    const { context, page, problems } = await openPage(browser, {
      width: 320,
      hash: "components/editor",
    });
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "Editor",
    );
    let editor = page.locator(".kt-editor");
    let split = editor.locator(".kt-split");
    await page.waitForFunction(
      () =>
        document.querySelector(".kt-editor .kt-split")?.dataset.stacked ===
        "true",
    );
    assert.equal(await split.locator(".kt-split-handle").isVisible(), false);
    assert.equal(
      await split.locator(".kt-split-handle").getAttribute("tabindex"),
      "-1",
    );
    assert.equal(
      await split.locator(".kt-split-handle").getAttribute("hidden"),
      "",
    );
    assert.equal(await editor.locator(".kt-editor-hint").count(), 0);
    const editorPanes = await split.locator(".kt-pane").evaluateAll((panes) =>
      panes.map((pane) => {
        const rect = pane.getBoundingClientRect();
        return { top: rect.top, bottom: rect.bottom, width: rect.width };
      }),
    );
    assert(
      editorPanes[1].top >= editorPanes[0].bottom - 1,
      "editor panes should stack vertically",
    );
    assert(editorPanes.every((pane) => pane.width <= 320));
    assert.equal(
      await editor.locator(".kt-preview h1").textContent(),
      "Release notes",
    );

    await go(page, "components/split-pane", "SplitPane");
    split = page.locator(".kt-split");
    await page.waitForFunction(
      () => document.querySelector(".kt-split")?.dataset.stacked === "true",
    );
    assert.equal(await split.locator(".kt-split-handle").isVisible(), false);
    const panes = await split.locator(".kt-pane").evaluateAll((items) =>
      items.map((pane) => {
        const rect = pane.getBoundingClientRect();
        return { top: rect.top, bottom: rect.bottom, width: rect.width };
      }),
    );
    assert(panes.length === 2);
    assert(
      panes[1].top >= panes[0].bottom - 1,
      "split panes should stack vertically",
    );
    assert(panes.every((pane) => pane.width <= 320));
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    assert.equal(overflow, 0);
    assert.deepEqual(problems, []);
    await context.close();
  });
  await test("enlarged compact text stays inside 320px on every editor page", async () => {
    const failures = [];
    const editorPages = [
      { id: "components/markdown", title: "Markdown" },
      { id: "components/code-block", title: "CodeBlock" },
      { id: "components/editor", title: "Editor" },
      { id: "components/split-pane", title: "SplitPane" },
      { id: "components/file-upload", title: "FileUpload" },
      { id: "components/tree-view", title: "TreeView" },
      { id: "components/resource-picker", title: "ResourcePicker" },
      { id: "components/code-diff", title: "CodeDiff" },
      { id: "components/syntax-highlighting", title: "Syntax highlighting" },
      { id: "components/markdown-toolbar", title: "Markdown toolbar" },
      { id: "components/upload-progress", title: "Upload progress" },
    ];
    const { context, page, problems } = await openPage(browser, {
      width: 320,
      height: 900,
      hash: "components/markdown",
      prefs: {
        ...DARK,
        mode: "light",
        density: "compact",
        uiSize: 18,
        contentSize: 20,
        codeSize: 16,
      },
    });
    for (const item of editorPages) {
      await go(page, item.id, item.title);
      const metrics = await pageMetrics(page);
      const min = await minimumFontSize(page);
      if (metrics.overflow > 0)
        failures.push(`${item.id}: page overflows by ${metrics.overflow}px`);
      if (!metrics.headingFits) failures.push(`${item.id}: heading is cut off`);
      if (metrics.unreachable.length)
        failures.push(
          `${item.id}: controls outside viewport ${metrics.unreachable.join(", ")}`,
        );
      if (metrics.unnamed.length)
        failures.push(
          `${item.id}: unnamed controls ${metrics.unnamed.join(" | ")}`,
        );
      if (min.min < 11 - TINY)
        failures.push(`${item.id}: ${min.min}px text ("${min.sample}")`);
    }
    await context.close();
    failures.push(...problems);
    assert.deepEqual(failures, []);
  });

  await test("ResourcePicker reflows at narrow enlarged text and clears stale refresh timers", async () => {
    const { context, page, problems } = await openPage(browser, {
      width: 320,
      height: 900,
      hash: "components/resource-picker",
      prefs: {
        ...DARK,
        mode: "light",
        density: "compact",
        uiSize: 18,
        contentSize: 20,
        codeSize: 16,
      },
    });
    const demo = page.locator('[data-demo="resource-picker"]');
    const picker = demo.locator(".kt-resource-picker");
    await picker.waitFor();
    const layout = await picker
      .locator(".kt-resource-option")
      .evaluateAll((options) =>
        options.map((option) => {
          const copy = option.querySelector(".kt-resource-copy");
          const meta = option.querySelector(".kt-resource-meta");
          const copyBox = copy.getBoundingClientRect();
          const metaBox = meta.getBoundingClientRect();
          return {
            copyWidth: copyBox.width,
            copyBottom: copyBox.bottom,
            metaTop: metaBox.top,
            scrollWidth: option.scrollWidth,
            clientWidth: option.clientWidth,
          };
        }),
      );
    for (const item of layout) {
      assert(
        item.copyWidth >= 170,
        `option copy should stay readable, got ${item.copyWidth}px`,
      );
      assert(
        item.metaTop >= item.copyBottom - 1,
        "option meta wraps below the copy at narrow widths",
      );
      assert(
        item.scrollWidth <= item.clientWidth + 1,
        `option overflows horizontally: ${item.scrollWidth} > ${item.clientWidth}`,
      );
    }
    const search = picker.getByLabel("Search Report resources");
    assert.equal(
      await search.getAttribute("aria-controls"),
      await picker.getByRole("listbox").getAttribute("id"),
    );

    await demo.getByRole("button", { name: "Simulate loading" }).click();
    await picker.getByText("Refreshing resources…").waitFor();
    await demo.getByRole("button", { name: "Simulate error" }).click();
    await picker.getByRole("alert").waitFor();
    await page.waitForTimeout(1100);
    assert.equal(
      await picker.getByRole("alert").count(),
      1,
      "the error stays visible after the cancelled refresh timer would fire",
    );
    assert.equal(await demo.getByText("Resources refreshed").count(), 0);
    assert.equal(await picker.getAttribute("aria-busy"), null);
    await picker.getByRole("button", { name: "Retry" }).click();
    await demo.getByText("Refresh requested").waitFor();
    assert.equal(await picker.getByRole("alert").count(), 0);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("FileUpload cancel uses a cancel glyph and moves focus to Remove", async () => {
    const { context, page, problems } = await openPage(browser, {
      width: 320,
      height: 900,
      hash: "components/upload-progress",
      prefs: {
        ...DARK,
        mode: "light",
        density: "compact",
        uiSize: 18,
        contentSize: 20,
        codeSize: 16,
      },
    });
    const demo = page.locator('[data-demo="upload-progress"]');
    const upload = demo.locator(".kt-upload");
    const cancel = upload.getByRole("button", {
      name: "Cancel upload of design-tokens.json",
    });
    assert(
      (await cancel.locator("svg").getAttribute("class")).includes(
        "lucide-circle-x",
      ),
      "cancel upload uses a distinct circle-x glyph",
    );
    assert.equal(
      await upload
        .locator(".kt-upload-file-name")
        .first()
        .getAttribute("title"),
      "design-tokens.json",
    );
    await cancel.focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() =>
      document
        .querySelector('[data-demo="upload-progress"]')
        ?.textContent.includes("Upload cancelled."),
    );
    await page.waitForFunction(
      () =>
        document.activeElement?.getAttribute("aria-label") ===
        "Remove design-tokens.json",
    );
    const focused = await page.evaluate(() => ({
      label: document.activeElement?.getAttribute("aria-label"),
    }));
    assert.equal(focused.label, "Remove design-tokens.json");
    assert.deepEqual(problems, []);
    await context.close();
  });
} finally {
  await browser.close();
}

const passed = results.filter(Boolean).length;
console.log(`\n[editor] ${passed}/${results.length} checks passed`);
if (passed !== results.length) process.exit(1);

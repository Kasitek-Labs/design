// Exercises the optional editor and shell resources components in the built
// KasiTek Brand & Design Hub: TreeView, ResourcePicker, CodeDiff, syntax
// highlighting, Markdown toolbar, upload progress, ContextMenu,
// NotificationCentre, ApiKeyField, OfflineState, useKeyboardShortcut and the
// AppShell skip link.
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
  { id: "tree-view", title: "TreeView", selector: '[data-demo="tree-view"]' },
  {
    id: "resource-picker",
    title: "ResourcePicker",
    selector: '[data-demo="resource-picker"]',
  },
  { id: "code-diff", title: "CodeDiff", selector: '[data-demo="code-diff"]' },
  {
    id: "syntax-highlighting",
    title: "Syntax highlighting",
    selector: '[data-demo="syntax-highlighting"]',
  },
  {
    id: "markdown-toolbar",
    title: "Markdown toolbar",
    selector: '[data-demo="markdown-toolbar"]',
  },
  {
    id: "upload-progress",
    title: "Upload progress",
    selector: '[data-demo="upload-progress"]',
  },
  {
    id: "context-menu",
    title: "ContextMenu",
    selector: '[data-demo="context-menu"]',
  },
  {
    id: "notification-centre",
    title: "NotificationCentre",
    selector: '[data-demo="notification-centre"]',
  },
  {
    id: "api-key-field",
    title: "ApiKeyField",
    selector: '[data-demo="api-key-field"]',
  },
  {
    id: "offline-state",
    title: "OfflineState",
    selector: '[data-demo="offline-state"]',
  },
  {
    id: "keyboard-shortcut",
    title: "useKeyboardShortcut",
    selector: '[data-demo="keyboard-shortcut"]',
  },
  { id: "skip-link", title: "Skip link", selector: '[data-demo="skip-link"]' },
];

const previewIds = {
  Editor: [
    "tree-view",
    "resource-picker",
    "code-diff",
    "syntax-highlighting",
    "markdown-toolbar",
    "upload-progress",
  ],
  Shell: [
    "context-menu",
    "notification-centre",
    "api-key-field",
    "offline-state",
    "keyboard-shortcut",
    "skip-link",
  ],
};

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
    hash = "components/tree-view",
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
      if (sessionStorage.getItem("kt-resources-seeded")) return;
      localStorage.setItem(key, JSON.stringify(value));
      sessionStorage.setItem("kt-resources-seeded", "1");
    },
    [KEY, prefs],
  );
  await page.goto(`${url}#/${hash}`);
  await page.waitForSelector(".kt-design h1");
  await page.evaluate(() => document.fonts.ready);
  return { context, page, problems };
}

async function go(page, id, title) {
  await page.goto(`${url}#/components/${id}`);
  await page.waitForFunction(
    (expected) => document.querySelector("h1")?.textContent === expected,
    title,
  );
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
      .filter(visible)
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
  await test("all twelve resource pages render cleanly from 320–1320px in both themes", async () => {
    const failures = [];
    for (const width of widths) {
      for (const mode of ["dark", "light"]) {
        const { context, page, problems } = await openPage(browser, {
          width,
          hash: "components/tree-view",
          prefs: { ...DARK, mode },
        });
        for (const item of pages) {
          await go(page, item.id, item.title);
          await page.locator(item.selector).first().waitFor();
          const m = await pageMetrics(page);
          const min = await minimumFontSize(page);
          const design = await page.evaluate(() => ({
            mode: document.querySelector(".kt-design")?.dataset.mode,
            color: getComputedStyle(document.querySelector(".kt-design")).color,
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
          if (design.mode !== mode)
            failures.push(`${label}: wrong mode ${design.mode}`);
        }
        await context.close();
        failures.push(...problems);
      }
    }
    assert.deepEqual(failures, []);
  });

  await test("gallery has distinct previews for every new component and fits staging cells", async () => {
    for (const width of [1320, 320]) {
      for (const mode of ["dark", "light"]) {
        const { context, page, problems } = await openPage(browser, {
          width,
          hash: "components",
          prefs: { ...DARK, mode },
        });
        await page.waitForSelector(".gallery .specimen");
        for (const [group, ids] of Object.entries(previewIds)) {
          await page.getByRole("button", { name: group, exact: true }).click();
          await page.waitForFunction((expected) => {
            const links = [
              ...document.querySelectorAll(
                ".gallery .specimen a[href^='#/components/']",
              ),
            ];
            const found = new Set(
              links
                .map((a) => a.getAttribute("href").split("/").pop())
                .filter((id) => expected.includes(id)),
            );
            return found.size === expected.length;
          }, ids);
          const previews = await page.evaluate((expected) => {
            const known = new Set(expected);
            return [...document.querySelectorAll(".gallery .specimen")]
              .map((card) => {
                const link = card.querySelector("a[href^='#/components/']");
                const id = link?.getAttribute("href")?.split("/").pop() ?? "";
                if (!known.has(id)) return null;
                const stage = card.querySelector(".specimen-stage");
                const stageRect = stage.getBoundingClientRect();
                const wrap = stage.querySelector(":scope > div");
                const wrapRect = wrap?.getBoundingClientRect();
                const preview = wrap?.firstElementChild;
                const previewRect = preview?.getBoundingClientRect();
                return {
                  id,
                  name: link?.textContent?.trim() ?? "",
                  stageOverflow: stage.scrollWidth - stage.clientWidth,
                  previewOverflow:
                    previewRect && wrapRect
                      ? Math.max(
                          0,
                          wrapRect.left - previewRect.left,
                          previewRect.right - wrapRect.right,
                        )
                      : 0,
                  fitsViewport:
                    stageRect.left >= -0.5 &&
                    stageRect.right <=
                      document.documentElement.clientWidth + 0.5,
                };
              })
              .filter(Boolean);
          }, ids);
          assert.deepEqual(
            previews.map((preview) => preview.id).sort(),
            [...ids].sort(),
          );
          assert.equal(
            new Set(previews.map((preview) => preview.name)).size,
            ids.length,
          );
          for (const preview of previews) {
            assert(
              preview.stageOverflow <= 1,
              `${width}/${mode}/${preview.id}: preview overflows stage by ${preview.stageOverflow}px`,
            );
            assert(
              preview.previewOverflow <= 1,
              `${width}/${mode}/${preview.id}: preview overflows stage padding by ${preview.previewOverflow}px`,
            );
            assert(
              preview.fitsViewport,
              `${width}/${mode}/${preview.id}: preview card is outside viewport`,
            );
          }
        }
        await page.getByRole("button", { name: "All", exact: true }).click();
        const search = page.getByLabel("Search components");
        await search.fill("Upload progress");
        assert.deepEqual(await page.locator(".gallery a").allTextContents(), [
          "Upload progress",
        ]);
        await search.fill("Context menu");
        assert.deepEqual(await page.locator(".gallery a").allTextContents(), [
          "Context menu",
        ]);
        const m = await pageMetrics(page);
        assert.equal(m.overflow, 0, `${width}/${mode}: gallery overflow`);
        assert.deepEqual(problems, []);
        await context.close();
      }
    }
  });

  await test("TreeView selects, expands, supports keyboard paths and drives SplitPane preview", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/tree-view",
    });
    const demo = page.locator('[data-demo="tree-view"]');
    const tree = demo.getByRole("tree", { name: "Workspace files" });
    await tree.waitFor();
    const treeitems = tree.getByRole("treeitem");
    assert.equal(await treeitems.count(), 7);

    const app = tree.getByRole("treeitem", { name: /App\.tsx/ });
    assert.equal(await app.getAttribute("aria-selected"), "true");
    assert.equal(await app.getAttribute("aria-level"), "2");
    await demo
      .locator(".kt-codeblock-title")
      .filter({ hasText: "src/app.tsx" })
      .waitFor();

    const docs = tree.getByRole("treeitem", { name: /^docs/ });
    assert.equal(await docs.getAttribute("aria-expanded"), "true");
    await docs.focus();
    await page.keyboard.press("ArrowLeft");
    assert.equal(await docs.getAttribute("aria-expanded"), "false");
    assert.equal(
      await tree.getByRole("treeitem", { name: /notes\.md/ }).count(),
      0,
    );
    await page.keyboard.press("ArrowRight");
    assert.equal(await docs.getAttribute("aria-expanded"), "true");
    await page.keyboard.press("ArrowRight");
    assert(
      await tree
        .getByRole("treeitem", { name: /notes\.md/ })
        .evaluate((el) => el === document.activeElement),
      "ArrowRight should focus the first child",
    );
    await page.keyboard.press("ArrowLeft");
    assert(
      await docs.evaluate((el) => el === document.activeElement),
      "ArrowLeft should move to the parent",
    );

    await tree.getByRole("treeitem", { name: /preview\.ts/ }).click();
    assert.equal(
      await tree
        .getByRole("treeitem", { name: /preview\.ts/ })
        .getAttribute("aria-selected"),
      "true",
    );
    await demo.getByText("Selected: src/preview.ts").waitFor();
    await demo
      .locator(".kt-codeblock-title")
      .filter({ hasText: "src/preview.ts" })
      .waitFor();
    await tree.getByRole("treeitem", { name: /preview\.ts/ }).focus();
    await page.keyboard.press("Enter");
    await demo.getByText("Opened preview.ts").waitFor();

    const separator = demo.getByRole("separator", {
      name: "Resize explorer and preview",
    });
    assert.equal(await separator.getAttribute("aria-valuenow"), "42");
    await separator.focus();
    await page.keyboard.press("ArrowRight");
    assert.equal(await separator.getAttribute("aria-valuenow"), "44");

    await demo.getByRole("treeitem", { name: /^docs/ }).dblclick();
    assert.equal(
      await tree
        .getByRole("treeitem", { name: /^docs/ })
        .getAttribute("aria-expanded"),
      "false",
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("ResourcePicker searches, multi-selects with limits, handles loading, errors and retry", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/resource-picker",
    });
    const demo = page.locator('[data-demo="resource-picker"]');
    const picker = demo.locator(".kt-resource-picker");
    await picker.waitFor();
    const search = picker.getByLabel("Search Report resources");
    const listbox = picker.getByRole("listbox", { name: "Report resources" });
    const options = listbox.getByRole("option");
    assert.equal(await options.count(), 5);
    assert.equal(
      await options
        .filter({ hasText: "run-142.json" })
        .getAttribute("aria-selected"),
      "true",
    );
    assert.equal(await picker.getByText("1 selected").count(), 1);
    assert.equal(
      await options
        .filter({ hasText: "legacy-export.zip" })
        .getAttribute("aria-disabled"),
      "true",
    );
    assert.equal(await listbox.getAttribute("aria-multiselectable"), "true");

    await options.filter({ hasText: "report-q3.md" }).click();
    assert.equal(
      await options
        .filter({ hasText: "report-q3.md" })
        .getAttribute("aria-selected"),
      "true",
    );
    await demo.getByText("2 resources selected").waitFor();
    await options.filter({ hasText: "design-tokens.json" }).click();
    await demo.getByText("3 resources selected").waitFor();
    await options.filter({ hasText: "campaign-brief.txt" }).click();
    await picker.getByText("You can select up to 3 resources.").waitFor();
    assert.equal(
      await options
        .filter({ hasText: "campaign-brief.txt" })
        .getAttribute("aria-selected"),
      "false",
    );
    await options
      .filter({ hasText: "legacy-export.zip" })
      .dispatchEvent("click");
    assert.equal(
      await options
        .filter({ hasText: "legacy-export.zip" })
        .getAttribute("aria-selected"),
      "false",
    );

    await search.fill("tokens");
    await page.waitForFunction(
      () =>
        document.querySelectorAll(
          '[data-demo="resource-picker"] [role="option"]',
        ).length === 1,
    );
    assert((await listbox.innerText()).includes("design-tokens.json"));
    await search.fill("missing");
    await picker.getByText("No matching resources.").waitFor();
    await search.fill("");
    await page.waitForFunction(
      () =>
        document.querySelectorAll(
          '[data-demo="resource-picker"] [role="option"]',
        ).length === 5,
    );

    const firstOption = options.filter({ hasText: "run-142.json" });
    await firstOption.focus();
    await page.keyboard.press("ArrowDown");
    assert(
      await options
        .filter({ hasText: "report-q3.md" })
        .evaluate((el) => el === document.activeElement),
    );
    await page.keyboard.press(" ");
    assert.equal(
      await options
        .filter({ hasText: "report-q3.md" })
        .getAttribute("aria-selected"),
      "false",
    );
    await page.keyboard.press(" ");
    assert.equal(
      await options
        .filter({ hasText: "report-q3.md" })
        .getAttribute("aria-selected"),
      "true",
    );

    await demo.getByRole("button", { name: "Simulate loading" }).click();
    await picker.getByText("Refreshing resources…").waitFor();
    assert.equal(await picker.getAttribute("aria-busy"), "true");
    assert.equal(await options.count(), 5);
    await demo.getByText("Resources refreshed").waitFor({ timeout: 3000 });
    assert.equal(await picker.getAttribute("aria-busy"), null);

    await demo.getByRole("button", { name: "Simulate error" }).click();
    await picker.getByRole("alert").waitFor();
    assert(
      (await picker.getByRole("alert").innerText()).includes(
        "could not be refreshed",
      ),
    );
    assert.equal(await options.count(), 5);
    await picker.getByRole("button", { name: "Retry" }).click();
    await demo.getByText("Refresh requested").waitFor();
    assert.equal(await picker.getByRole("alert").count(), 0);

    await picker.getByRole("button", { name: "Clear selection" }).click();
    await page.waitForFunction(
      () =>
        document.querySelectorAll(
          '[data-demo="resource-picker"] [role="option"][aria-selected="true"]',
        ).length === 0,
    );
    assert.equal(await picker.getByText("0 selected").count(), 1);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("CodeDiff renders added and removed lines, stats and copies a unified patch", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/code-diff",
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const demo = page.locator('[data-demo="code-diff"]');
    const diff = demo.locator(".kt-code-diff");
    await diff.waitFor();
    assert.equal(
      await diff.locator(".kt-code-diff-title").textContent(),
      "src/greet.ts",
    );
    const stats = await diff.locator(".kt-code-diff-stats").textContent();
    assert(stats.includes("+2"));
    assert(stats.includes("-1"));
    assert.equal(await diff.locator('tr[data-kind="add"]').count(), 2);
    assert.equal(await diff.locator('tr[data-kind="remove"]').count(), 1);
    const firstAdd = await diff
      .locator('tr[data-kind="add"]')
      .first()
      .textContent();
    assert(firstAdd.includes('if (!name) return "Hello, world";'));
    assert(firstAdd.includes("Added:"));
    assert(
      (
        await diff.locator('tr[data-kind="remove"]').first().textContent()
      ).includes("Removed:"),
    );
    const body = diff.locator(".kt-code-diff-body");
    assert.equal(await body.getAttribute("role"), "region");
    await diff.getByRole("button", { name: "Copy diff" }).click();
    await diff.getByRole("button", { name: "Copied" }).waitFor();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    assert(copied.startsWith("--- Previous\n+++ Current\n"));
    assert(copied.includes('+  if (!name) return "Hello, world";'));
    assert(copied.includes('-export const version = "1.0.0";'));
    assert(copied.includes('+export const version = "1.1.0";'));
    assert.equal(
      await diff.locator('[role="status"]').textContent(),
      "Copied to clipboard",
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("CodeBlock highlights syntax tokens and can disable highlighting without changing copy text", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/syntax-highlighting",
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const demo = page.locator('[data-demo="syntax-highlighting"]');
    const block = demo.locator(".kt-codeblock");
    await block.waitFor();
    assert((await block.locator(".kt-tok-keyword").count()) > 0);
    assert((await block.locator(".kt-tok-string").count()) > 0);
    assert((await block.locator(".kt-tok-comment").count()) > 0);
    const original = await block.locator("pre code").textContent();
    assert(original.includes("export async function loadReport(id: string)"));
    const kd = await block
      .locator(".kt-tok-keyword")
      .first()
      .evaluate((el) => {
        const style = getComputedStyle(el);
        return {
          color: style.color,
          background: getComputedStyle(el.closest(".kt-design"))
            .backgroundColor,
        };
      });
    assert(kd.color && kd.color !== kd.background);

    await demo.getByLabel("Highlight syntax").click();
    assert.equal(await block.locator(".kt-tok").count(), 0);
    assert.equal(await block.locator("pre code").textContent(), original);
    await block.getByRole("button", { name: "Copy code" }).click();
    await block.getByRole("button", { name: "Copied" }).waitFor();
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      original,
    );
    await demo.getByLabel("Highlight syntax").click();
    assert((await block.locator(".kt-tok").count()) > 0);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Editor Markdown toolbar applies formatting, links, lists, keyboard shortcuts and hides in JSON", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/markdown-toolbar",
    });
    const demo = page.locator('[data-demo="markdown-toolbar"]');
    const editor = demo.locator(".kt-editor");
    await editor.waitFor();
    const toolbar = editor.getByRole("toolbar", {
      name: "Markdown formatting",
    });
    await toolbar.waitFor();
    assert.equal(await toolbar.getByRole("button").count(), 9);
    const textarea = editor.getByRole("textbox", { name: "Markdown source" });
    const preview = editor.locator(".kt-preview");
    assert((await textarea.inputValue()).includes("## Release notes"));

    await textarea.fill("Hello world");
    await preview.getByText("Hello world").waitFor();
    await textarea.evaluate((el) => el.setSelectionRange(6, 11));
    await toolbar.getByRole("button", { name: "Bold", exact: true }).click();
    assert.equal(await textarea.inputValue(), "Hello **world**");
    await preview.locator("strong").filter({ hasText: "world" }).waitFor();
    const selection = await textarea.evaluate((el) => ({
      start: el.selectionStart,
      end: el.selectionEnd,
      focused: document.activeElement === el,
    }));
    assert.equal(selection.start, 8);
    assert.equal(selection.end, 13);
    assert.equal(selection.focused, true);

    await textarea.fill("Visit docs");
    await textarea.evaluate((el) => el.setSelectionRange(6, 10));
    await toolbar.getByRole("button", { name: "Link", exact: true }).click();
    assert.equal(await textarea.inputValue(), "Visit [docs](https://)");
    assert.equal(
      await textarea.evaluate((el) =>
        el.value.slice(el.selectionStart, el.selectionEnd),
      ),
      "https://",
    );
    await preview.locator('a[href="https://"]').waitFor();

    await textarea.fill("alpha\nbeta");
    await textarea.evaluate((el) => el.setSelectionRange(0, 10));
    await toolbar.getByRole("button", { name: "Bullet list" }).click();
    assert.equal(await textarea.inputValue(), "- alpha\n- beta");
    await toolbar.getByRole("button", { name: "Bullet list" }).click();
    assert.equal(await textarea.inputValue(), "alpha\nbeta");
    await toolbar.getByRole("button", { name: "Numbered list" }).click();
    assert.equal(await textarea.inputValue(), "1. alpha\n2. beta");
    await toolbar.getByRole("button", { name: "Blockquote" }).click();
    assert.equal(await textarea.inputValue(), "> 1. alpha\n> 2. beta");

    await textarea.fill("Shortcut text");
    await textarea.evaluate((el) => el.setSelectionRange(9, 13));
    await textarea.focus();
    await page.keyboard.press("Control+b");
    assert.equal(await textarea.inputValue(), "Shortcut **text**");
    assert.equal(
      await editor
        .getByRole("tab", { name: "JSON" })
        .getAttribute("aria-selected"),
      "false",
    );

    await toolbar.getByRole("button", { name: "Bold", exact: true }).focus();
    await page.keyboard.press("ArrowRight");
    assert(
      await toolbar
        .getByRole("button", { name: "Italic", exact: true })
        .evaluate((el) => el === document.activeElement),
    );

    await editor.getByRole("tab", { name: "JSON" }).click();
    assert.equal(await editor.getByRole("toolbar").count(), 0);
    await editor.getByRole("tab", { name: "Markdown" }).click();
    assert.equal(await editor.getByRole("toolbar").count(), 1);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("FileUpload shows queued, progress, complete, error and cancellation states", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/upload-progress",
    });
    const demo = page.locator('[data-demo="upload-progress"]');
    const upload = demo.locator(".kt-upload");
    await upload.waitFor();
    const file = (name) =>
      upload.locator(".kt-upload-file").filter({ hasText: name });
    assert.equal(await upload.locator(".kt-upload-file").count(), 4);

    const uploading = file("design-tokens.json");
    assert.equal(
      await uploading.locator(".kt-upload-file-state").textContent(),
      "Uploading 42%",
    );
    const bar = uploading.getByRole("progressbar", {
      name: "design-tokens.json upload progress",
    });
    assert.equal(await bar.getAttribute("aria-valuenow"), "42");
    assert.equal(await bar.getAttribute("aria-valuetext"), "42%");
    assert.equal(
      await file("release-notes.md")
        .locator(".kt-upload-file-state")
        .textContent(),
      "Queued",
    );
    assert.equal(
      await file("preview.png").locator(".kt-upload-file-state").textContent(),
      "Uploaded",
    );
    assert.equal(await file("preview.png").getByRole("progressbar").count(), 0);
    assert(
      (await file("archive.zip").innerText()).includes(
        "Network dropped before the upload finished.",
      ),
    );

    await upload
      .getByRole("button", { name: "Cancel upload of design-tokens.json" })
      .click();
    assert(
      (await file("design-tokens.json").innerText()).includes(
        "Upload cancelled.",
      ),
    );
    assert.equal(
      await file("design-tokens.json").getByRole("progressbar").count(),
      0,
    );

    await demo.getByRole("button", { name: "Reset demo" }).click();
    await page.waitForFunction(
      () =>
        document
          .querySelector(
            '[data-demo="upload-progress"] [aria-label="design-tokens.json upload progress"]',
          )
          ?.getAttribute("aria-valuenow") === "42",
    );
    await demo.getByRole("button", { name: "Advance uploads" }).click();
    assert.equal(
      await file("design-tokens.json")
        .locator(".kt-upload-file-state")
        .textContent(),
      "Uploading 72%",
    );
    assert.equal(
      await file("release-notes.md")
        .locator(".kt-upload-file-state")
        .textContent(),
      "Uploading 10%",
    );
    await demo.getByRole("button", { name: "Advance uploads" }).click();
    assert.equal(
      await file("design-tokens.json")
        .locator(".kt-upload-file-state")
        .textContent(),
      "Uploaded",
    );
    await demo.getByRole("button", { name: "Advance uploads" }).click();
    await demo.getByRole("button", { name: "Advance uploads" }).click();
    assert.equal(
      await file("release-notes.md")
        .locator(".kt-upload-file-state")
        .textContent(),
      "Uploaded",
    );

    const input = upload.locator('input[type="file"]');
    await input.setInputFiles({
      name: "new-notes.md",
      mimeType: "text/markdown",
      buffer: Buffer.from("# New"),
    });
    await page.waitForFunction(
      () =>
        document.querySelectorAll(
          '[data-demo="upload-progress"] .kt-upload-file',
        ).length === 5,
    );
    assert.equal(
      await upload.locator(".kt-upload-status").textContent(),
      "1 file added.",
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("ContextMenu opens on right-click and Shift+F10 with keyboard navigation and focus return", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/context-menu",
    });
    const demo = page.locator('[data-demo="context-menu"]');
    const target = demo.locator(".kt-card");
    await target.waitFor();

    await target.click({ button: "right" });
    const menu = page.getByRole("menu", { name: "File actions" });
    await menu.waitFor();
    assert.equal(await menu.getByRole("menuitem").count(), 4);
    assert.equal(
      await menu.getByRole("menuitem", { name: /Rename/ }).isDisabled(),
      true,
    );
    assert(
      await menu
        .getByRole("menuitem", { name: /Open file/ })
        .evaluate((el) => el === document.activeElement),
    );
    await page.keyboard.press("ArrowDown");
    assert(
      await menu
        .getByRole("menuitem", { name: /Duplicate/ })
        .evaluate((el) => el === document.activeElement),
    );
    await page.keyboard.press("End");
    assert(
      await menu
        .getByRole("menuitem", { name: /Delete permanently/ })
        .evaluate((el) => el === document.activeElement),
    );
    await page.keyboard.press("ArrowDown");
    assert(
      await menu
        .getByRole("menuitem", { name: /Open file/ })
        .evaluate((el) => el === document.activeElement),
    );
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector('[role="menu"]'));
    assert(
      await target.evaluate((el) => el === document.activeElement),
      "Escape should return focus to the context target",
    );

    await target.focus();
    await page.keyboard.press("Shift+F10");
    await menu.waitFor();
    await menu.getByRole("menuitem", { name: /Open file/ }).click();
    await page.waitForFunction(() => !document.querySelector('[role="menu"]'));
    await demo.getByText("Action: open").waitFor();
    assert(
      await target.evaluate((el) => el === document.activeElement),
      "Selection should return focus to the context target",
    );

    await target.click({ button: "right" });
    await menu.waitFor();
    await menu.getByRole("menuitem", { name: /Delete permanently/ }).click();
    await demo.getByText("Action: delete").waitFor();
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("NotificationCentre marks read/all, dismisses, traps focus and restores on Escape", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/notification-centre",
    });
    const demo = page.locator('[data-demo="notification-centre"]');
    const trigger = demo.locator(".kt-notif-trigger");
    await trigger.waitFor();
    assert.equal(
      await demo
        .getByRole("button", { name: "Notifications, 2 unread" })
        .count(),
      1,
    );
    assert.equal(await trigger.getAttribute("aria-expanded"), "false");
    await trigger.click();
    const panel = page.getByRole("dialog", { name: "Notifications" });
    await panel.waitFor();
    assert.equal(await trigger.getAttribute("aria-expanded"), "true");
    assert.equal(
      await trigger.getAttribute("aria-controls"),
      await panel.getAttribute("id"),
    );
    assert.equal(
      await panel.locator(".kt-notif-state").textContent(),
      "2 unread",
    );
    assert.equal(await panel.locator(".kt-notif-item").count(), 3);
    assert(
      await panel.evaluate((el) => el.contains(document.activeElement)),
      "focus should move inside the notification panel",
    );

    for (let index = 0; index < 8; index++) {
      await page.keyboard.press("Tab");
      assert(
        await panel.evaluate((el) => el.contains(document.activeElement)),
        "Tab escaped the notification panel",
      );
    }

    await panel
      .getByRole("button", { name: "Preview deployed", exact: true })
      .click();
    await panel
      .locator(".kt-notif-state")
      .filter({ hasText: "1 unread" })
      .waitFor();
    await demo.getByText("1 unread · 3 total · Opened: deploy").waitFor();

    await panel.getByRole("button", { name: "Mark all read" }).click();
    await panel
      .locator(".kt-notif-state")
      .filter({ hasText: "All caught up" })
      .waitFor();
    assert.equal(
      await panel.getByRole("button", { name: "Mark all read" }).isDisabled(),
      true,
    );
    await demo.getByText("0 unread · 3 total").waitFor();

    await panel
      .getByRole("button", { name: "Dismiss Evaluation finished" })
      .click();
    assert.equal(await panel.locator(".kt-notif-item").count(), 2);
    await demo.getByText("0 unread · 2 total").waitFor();

    await page.keyboard.press("Escape");
    await page.waitForFunction(
      () => !document.querySelector('[role="dialog"]'),
    );
    assert.equal(await trigger.getAttribute("aria-expanded"), "false");
    assert(
      await trigger.evaluate((el) => el === document.activeElement),
      "Escape should return focus to the notification trigger",
    );

    await demo.locator(".kt-notif-trigger").click();
    await panel.waitFor();
    await page.locator("h1").click();
    await page.waitForFunction(
      () => !document.querySelector('[role="dialog"]'),
    );
    assert.equal(await trigger.getAttribute("aria-expanded"), "false");
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("ApiKeyField masks by default, reveals, copies unmasked key and rotates state", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/api-key-field",
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const demo = page.locator('[data-demo="api-key-field"]');
    const input = demo.getByLabel("Production API key");
    await input.waitFor();
    const key = "kt_preview_51f4c0d9b7e2a864";
    const masked = await input.inputValue();
    assert(masked.endsWith("a864"));
    assert(!masked.includes("51f4c0d9"));
    assert(masked.includes("•"));
    assert.equal(await input.getAttribute("readonly"), "");
    assert((await demo.innerText()).includes("Synthetic preview key"));

    const reveal = demo.locator(".kt-apikey-control button").first();
    assert.equal(await reveal.getAttribute("aria-label"), "Reveal API key");
    assert.equal(await reveal.getAttribute("aria-pressed"), "false");
    await demo.getByRole("button", { name: "Copy API key" }).click();
    await demo.getByRole("button", { name: "Copied", exact: true }).waitFor();
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      key,
    );
    await demo.getByText("Key copied to clipboard.").waitFor();
    assert.equal(
      await demo.locator(".kt-apikey [role='status']").textContent(),
      "Copied to clipboard",
    );

    await reveal.click();
    assert.equal(await input.inputValue(), key);
    assert.equal(await reveal.getAttribute("aria-label"), "Hide API key");
    assert.equal(await reveal.getAttribute("aria-pressed"), "true");
    await reveal.click();
    assert.equal(await input.inputValue(), masked);
    assert.equal(await reveal.getAttribute("aria-label"), "Reveal API key");

    await demo.getByRole("button", { name: "Rotate key" }).click();
    await demo.getByText("Key rotated in local state.").waitFor();
    const rotated = await input.inputValue();
    assert(rotated.endsWith("0001"));
    assert(!rotated.includes("51f4c0d9"));
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("OfflineState switches offline/disconnected copy, retries and announces recovery", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/offline-state",
    });
    const demo = page.locator('[data-demo="offline-state"]');
    const state = demo.locator(".kt-offline");
    await state.waitFor();
    assert.equal(await state.getAttribute("data-status"), "offline");
    assert.equal(
      await state.locator(".kt-offline-title").textContent(),
      "You're offline",
    );
    assert(
      (await state.innerText()).includes("Changes are kept on this device"),
    );

    await demo
      .getByRole("button", { name: "Disconnected", exact: true })
      .click();
    assert.equal(await state.getAttribute("data-status"), "disconnected");
    assert.equal(
      await state.locator(".kt-offline-title").textContent(),
      "Disconnected from the server",
    );
    await demo.getByRole("button", { name: "Offline", exact: true }).click();
    assert.equal(await state.getAttribute("data-status"), "offline");

    await state.getByRole("button", { name: "Try again" }).click();
    assert.equal(
      await state
        .getByRole("button", { name: "Try again" })
        .getAttribute("aria-busy"),
      "true",
    );
    await demo
      .getByText("Connection restored. Preview data stays local.")
      .waitFor({ timeout: 3000 });
    assert.equal(await demo.locator(".kt-offline").count(), 0);
    await demo
      .getByRole("button", { name: "Disconnected", exact: true })
      .click();
    assert.equal(
      await demo.locator(".kt-offline").getAttribute("data-status"),
      "disconnected",
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("useKeyboardShortcut fires outside editables, respects enablement and ignores inputs", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/keyboard-shortcut",
    });
    const demo = page.locator('[data-demo="keyboard-shortcut"]');
    await demo.waitFor();
    await demo.getByText("No activations yet · 0 activations").waitFor();
    await page.locator("h1").click();
    await page.keyboard.press("Control+j");
    await demo.getByText("Shortcut fired: mod+j · 1 activation").waitFor();
    await page.keyboard.press("Control+j");
    await demo.getByText("Shortcut fired: mod+j · 2 activations").waitFor();

    const notes = demo.getByLabel("Notes (shortcut ignored)");
    await notes.focus();
    await page.keyboard.press("Control+j");
    assert.equal(await notes.inputValue(), "");
    await demo.getByText("Shortcut fired: mod+j · 2 activations").waitFor();

    const toggle = demo.getByLabel("Enable shortcut");
    await toggle.click();
    await page.locator("h1").click();
    await page.keyboard.press("Control+j");
    await demo.getByText("Shortcut fired: mod+j · 2 activations").waitFor();
    await toggle.click();
    await page.locator("h1").click();
    await page.keyboard.press("Control+j");
    await demo.getByText("Shortcut fired: mod+j · 3 activations").waitFor();
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("AppShell skip link is first, targets main and returns no hash change", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/skip-link",
    });
    const demo = page.locator('[data-demo="skip-link"]');
    const app = demo.locator(".kt-app");
    await app.waitFor();
    const skip = app.locator("a.kt-skip-link");
    assert.equal(await skip.textContent(), "Skip to main content");
    const href = await skip.getAttribute("href");
    assert(href.startsWith("#kt-main-"));
    const main = app.locator("main.kt-app-content");
    assert.equal(await main.getAttribute("id"), href.slice(1));
    assert.equal(await main.getAttribute("tabindex"), "-1");
    assert.equal(
      await app.evaluate((el) =>
        el.firstElementChild?.classList.contains("kt-skip-link"),
      ),
      true,
    );
    const beforeHash = new URL(page.url()).hash;
    await skip.focus();
    await skip.click();
    assert(
      await main.evaluate((el) => el === document.activeElement),
      "skip link should move focus to main",
    );
    await demo.getByText("Main content focused").waitFor();
    assert.equal(new URL(page.url()).hash, beforeHash);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("new components inherit provider themes and enlarged type", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/context-menu",
      prefs: {
        mode: "light",
        accent: "nexus",
        density: "compact",
        uiSize: 18,
        contentSize: 20,
        codeSize: 16,
      },
    });
    const demo = page.locator('[data-demo="context-menu"]');
    const target = demo.locator(".kt-card");
    await target.click({ button: "right" });
    const menu = page.getByRole("menu", { name: "File actions" });
    await menu.waitFor();
    const tokens = await menu.evaluate((el) => {
      const style = getComputedStyle(el);
      return {
        mode: el.dataset.mode,
        accent: el.dataset.accent,
        density: el.dataset.density,
        ui: style.getPropertyValue("--kt-ui").trim(),
        color: style.color,
      };
    });
    assert.equal(tokens.mode, "light");
    assert.equal(tokens.accent, "nexus");
    assert.equal(tokens.density, "compact");
    assert.equal(tokens.ui, "1.125rem");
    assert.equal(tokens.color, "rgb(32, 34, 40)");
    await page.keyboard.press("Escape");

    await go(page, "resource-picker", "ResourcePicker");
    const searchSize = await page
      .locator('[data-demo="resource-picker"] input[type="search"]')
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    assert(searchSize > 15, `expected enlarged picker UI, got ${searchSize}px`);

    await go(page, "api-key-field", "ApiKeyField");
    const input = page.getByLabel("Production API key");
    const inputSize = await input.evaluate((el) =>
      parseFloat(getComputedStyle(el).fontSize),
    );
    assert(
      inputSize > 15,
      `expected enlarged code-size field, got ${inputSize}px`,
    );
    assert.deepEqual(problems, []);
    await context.close();
  });
} finally {
  await browser.close();
}

const passed = results.filter(Boolean).length;
console.log(`\n[resources] ${passed}/${results.length} checks passed`);
if (passed !== results.length) process.exit(1);

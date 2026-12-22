// Exercises Tabs, Breadcrumbs, Pagination, Popover, DropdownMenu, Tooltip,
// Drawer, ConfirmationDialog and CommandPalette on the built hub.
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
const TINY = 0.05;

const componentPages = [
  { id: "tabs", title: "Tabs" },
  { id: "breadcrumbs", title: "Breadcrumbs" },
  { id: "pagination", title: "Pagination" },
  { id: "popover", title: "Popover" },
  { id: "dropdown-menu", title: "DropdownMenu" },
  { id: "tooltip", title: "Tooltip" },
  { id: "drawer", title: "Drawer" },
  { id: "confirmation-dialog", title: "ConfirmationDialog" },
  { id: "command-palette", title: "CommandPalette" },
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
    hash = "components/tabs",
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
  await page.goto(`${url}#/${hash}`);
  await page.waitForSelector(".kt-design h1");
  await page.evaluate(() => document.fonts.ready);
  return { context, page, problems };
}

async function gotoDemo(page, id) {
  await page.goto(`${url}#/components/${id}`);
  await page.waitForSelector(`[data-demo="${id}"]`);
  await page.evaluate(() => document.fonts.ready);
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
    return {
      overflow: document.documentElement.scrollWidth - width,
      unreachable,
      unnamed,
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

function boxInsideViewport(box, width, height, padding = 0.5) {
  assert(box, "expected an element box");
  assert(box.x >= -padding, `left edge ${box.x} is outside the viewport`);
  assert(
    box.x + box.width <= width + padding,
    `right edge ${box.x + box.width} exceeds ${width}`,
  );
  assert(box.y >= -padding, `top edge ${box.y} is outside the viewport`);
  assert(
    box.y + box.height <= height + padding,
    `bottom edge ${box.y + box.height} exceeds ${height}`,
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
      String(error.stack || error.message)
        .split("\n")
        .slice(0, 6)
        .map((line) => "       " + line)
        .join("\n"),
    );
  }
}

const browser = await chromium.launch();
try {
  await test("all nine navigation pages render cleanly at 320px and 1320px in dark and light", async () => {
    const failures = [];
    for (const width of [1320, 320]) {
      for (const mode of ["dark", "light"]) {
        const { context, page, problems } = await openPage(browser, {
          width,
          hash: "overview",
          prefs: { ...DARK, mode },
        });
        const expectedBg =
          width <= 800
            ? mode === "dark"
              ? DARK_CANVAS
              : LIGHT_CANVAS
            : mode === "dark"
              ? DARK_BG
              : LIGHT_BG;
        for (const item of componentPages) {
          await page.goto(`${url}#/components/${item.id}`);
          await page.waitForSelector(`[data-demo="${item.id}"]`);
          await page.waitForFunction(
            (title) => document.querySelector("h1")?.textContent === title,
            item.title,
          );
          const label = `${width}/${mode}/${item.id}`;
          if (
            (await page.evaluate(
              () => document.querySelector("h1")?.textContent,
            )) !== item.title
          ) {
            failures.push(`${label}: wrong heading`);
          }
          if (
            (await page.evaluate(
              () => document.querySelector(".kt-design")?.dataset.mode,
            )) !== mode
          ) {
            failures.push(`${label}: wrong mode`);
          }
          if (
            (await page.evaluate(
              () =>
                getComputedStyle(document.querySelector(".hub"))
                  .backgroundColor,
            )) !== expectedBg
          ) {
            failures.push(`${label}: wrong background for ${mode}`);
          }
          const metrics = await pageMetrics(page);
          const fonts = await minimumFontSize(page);
          if (metrics.overflow > 0)
            failures.push(`${label}: overflows by ${metrics.overflow}px`);
          if (metrics.unreachable.length)
            failures.push(
              `${label}: controls outside viewport ${metrics.unreachable.join(", ")}`,
            );
          if (metrics.unnamed.length)
            failures.push(
              `${label}: unnamed controls ${metrics.unnamed.join(" | ")}`,
            );
          if (fonts.min < 11 - TINY)
            failures.push(`${label}: ${fonts.min}px text ("${fonts.sample}")`);
        }
        const headingLocator = page.locator("h1");
        assert((await headingLocator.count()) >= 1);
        await context.close();
        failures.push(...problems);
      }
    }
    assert.deepEqual(failures, []);
  });

  await test("Tabs supports click, roving focus, arrow wrapping, Home/End and disabled tabs", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/tabs",
      prefs: DARK,
    });
    const tablist = page.getByRole("tablist", {
      name: "Nexus project sections",
    });
    const overview = tablist.getByRole("tab", { name: "Overview" });
    const activity = tablist.getByRole("tab", { name: "Activity" });
    const members = tablist.getByRole("tab", { name: "Members" });
    const billing = tablist.getByRole("tab", { name: "Billing" });
    assert.equal(await tablist.getByRole("tab").count(), 4);
    assert.equal(await overview.getAttribute("aria-selected"), "true");
    assert.equal(await overview.getAttribute("tabindex"), "0");
    assert.equal(await activity.getAttribute("tabindex"), "-1");
    assert(await billing.isDisabled());

    const overviewPanel = page.getByRole("tabpanel", { name: "Overview" });
    assert.match(await overviewPanel.innerText(), /Nexus is active/);
    assert.equal(
      await overviewPanel.getAttribute("aria-labelledby"),
      await overview.getAttribute("id"),
    );

    await activity.click();
    assert.equal(await activity.getAttribute("aria-selected"), "true");
    assert.equal(await overview.getAttribute("aria-selected"), "false");
    assert.match(
      await page.getByRole("tabpanel", { name: "Activity" }).innerText(),
      /Thandi deployed preview-142/,
    );
    assert.equal(await overviewPanel.isVisible(), false);
    assert.equal(await activity.getAttribute("tabindex"), "0");

    await overview.click();
    await overview.press("ArrowRight");
    assert.equal(await activity.getAttribute("aria-selected"), "true");
    assert(await activity.evaluate((el) => el === document.activeElement));
    await page.keyboard.press("ArrowRight");
    assert.equal(await members.getAttribute("aria-selected"), "true");
    await page.keyboard.press("ArrowRight");
    assert.equal(await overview.getAttribute("aria-selected"), "true");
    assert.equal(await billing.getAttribute("aria-selected"), "false");
    await page.keyboard.press("End");
    assert.equal(await members.getAttribute("aria-selected"), "true");
    assert(await members.evaluate((el) => el === document.activeElement));
    await page.keyboard.press("ArrowLeft");
    assert.equal(await activity.getAttribute("aria-selected"), "true");
    await page.keyboard.press("Home");
    assert.equal(await overview.getAttribute("aria-selected"), "true");
    assert(await overview.evaluate((el) => el === document.activeElement));
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Breadcrumbs collapses long trails, expands with keyboard and marks the current page", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/breadcrumbs",
      prefs: DARK,
    });
    const nav = page.getByRole("navigation", { name: "Example breadcrumb" });
    assert.equal(await nav.locator("li").count(), 4);
    assert.equal(await nav.locator("a").count(), 2);
    const more = nav.getByRole("button", { name: "Show all breadcrumbs" });
    assert.equal(await more.getAttribute("aria-expanded"), "false");
    await more.focus();
    await page.keyboard.press("Enter");
    assert.equal(await nav.locator("li").count(), 6);
    assert.equal(await nav.locator("a").count(), 5);
    assert.equal(
      await nav.getByRole("button", { name: "Show all breadcrumbs" }).count(),
      0,
    );
    const current = nav.locator('[aria-current="page"]');
    assert.equal(await current.count(), 1);
    assert.equal((await current.innerText()).trim(), "Deployment");
    assert.equal(
      (await nav.evaluate((el) =>
        getComputedStyle(el).getPropertyValue("--kt-line").trim(),
      )) !== "",
      true,
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Pagination updates the page, clamps at edges and windows the page list", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/pagination",
      prefs: DARK,
    });
    const nav = page.getByRole("navigation", { name: "Deployments pages" });
    const status = page.getByRole("status");
    assert.equal((await status.innerText()).trim(), "Page 1 of 12");
    const previous = nav.getByRole("button", { name: "Previous page" });
    const next = nav.getByRole("button", { name: "Next page" });
    assert(await previous.isDisabled());
    assert(await next.isEnabled());
    const currentPage = nav.getByRole("button", {
      name: "Page 1",
      exact: true,
    });
    assert.equal(await currentPage.getAttribute("aria-current"), "page");
    const currentBackground = await currentPage.evaluate(
      (el) => getComputedStyle(el).backgroundColor,
    );
    await currentPage.hover();
    assert.equal(
      await currentPage.evaluate((el) => getComputedStyle(el).backgroundColor),
      currentBackground,
      "current page keeps its selected style while hovered",
    );

    await next.click();
    assert.equal((await status.innerText()).trim(), "Page 2 of 12");
    assert.equal(
      await nav
        .getByRole("button", { name: "Page 2" })
        .getAttribute("aria-current"),
      "page",
    );
    assert.equal(
      await nav
        .getByRole("button", { name: "Page 1", exact: true })
        .getAttribute("aria-current"),
      null,
    );

    for (const target of [3, 4, 5, 6]) {
      await nav
        .getByRole("button", { name: `Page ${target}`, exact: true })
        .click();
    }
    assert.equal((await status.innerText()).trim(), "Page 6 of 12");
    assert.equal(await nav.locator(".kt-pagination-ellipsis").count(), 2);
    assert.equal(await nav.locator('[aria-current="page"]').innerText(), "6");

    await nav.getByRole("button", { name: "Page 12", exact: true }).click();
    assert.equal((await status.innerText()).trim(), "Page 12 of 12");
    assert(await next.isDisabled());
    assert(await previous.isEnabled());

    await previous.focus();
    await page.keyboard.press("Enter");
    assert.equal((await status.innerText()).trim(), "Page 11 of 12");

    await nav.getByRole("button", { name: "Page 1", exact: true }).click();
    assert.equal((await status.innerText()).trim(), "Page 1 of 12");
    assert(await previous.isDisabled());
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Popover anchors to its trigger, traps nothing, closes on apply, Escape and outside pointer", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/popover",
      prefs: DARK,
    });
    const trigger = page.getByRole("button", { name: /Alert filters/ });
    assert.equal(await trigger.getAttribute("aria-expanded"), "false");
    assert.equal(await trigger.getAttribute("aria-haspopup"), "dialog");
    assert.equal(await trigger.getAttribute("aria-controls"), null);

    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Alert filters" });
    await dialog.waitFor();
    assert.equal(await trigger.getAttribute("aria-expanded"), "true");
    assert.equal(
      await trigger.getAttribute("aria-controls"),
      await dialog.getAttribute("id"),
    );
    await page.waitForTimeout(160);
    const triggerBox = await trigger.boundingBox();
    const dialogBox = await dialog.boundingBox();
    assert(
      dialogBox.y >= triggerBox.y + triggerBox.height,
      "popover should sit below trigger",
    );
    assert(
      Math.abs(dialogBox.x - triggerBox.x) <= 3,
      "popover should start-align",
    );
    boxInsideViewport(dialogBox, 1320, 900);
    assert(
      await dialog.evaluate((el) => el.contains(document.activeElement)),
      "focus should move into popover",
    );

    await dialog.getByRole("switch", { name: "Assigned to me" }).click();
    assert(
      await dialog.getByRole("switch", { name: "Assigned to me" }).isChecked(),
    );
    await dialog.getByRole("button", { name: "Apply filters" }).click();
    await dialog.waitFor({ state: "detached" });
    assert.equal(await trigger.getAttribute("aria-expanded"), "false");
    assert(await trigger.evaluate((el) => el === document.activeElement));
    assert.match(
      await page.getByRole("status").innerText(),
      /Showing mentions \+ assigned to me/,
    );

    await trigger.click();
    await dialog.waitFor();
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    assert(await trigger.evaluate((el) => el === document.activeElement));

    await trigger.click();
    await dialog.waitFor();
    await page.locator("h1").click();
    await dialog.waitFor({ state: "detached" });
    assert.equal(
      await trigger.evaluate((el) => el === document.activeElement),
      false,
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("DropdownMenu opens from keyboard, wraps, type-ahead jumps, skips disabled and restores focus", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/dropdown-menu",
      prefs: DARK,
    });
    const trigger = page.getByRole("button", { name: /Project actions/ });
    await trigger.focus();
    await page.keyboard.press("ArrowUp");
    const menu = page.getByRole("menu", { name: "Project actions" });
    await menu.waitFor();
    assert.equal(await trigger.getAttribute("aria-expanded"), "true");
    assert.equal(
      await trigger.getAttribute("aria-controls"),
      await menu.getAttribute("id"),
    );
    const deleteItem = menu.getByRole("menuitem", { name: "Delete project…" });
    assert(await deleteItem.evaluate((el) => el === document.activeElement));
    await page.waitForTimeout(160);
    const triggerBox = await trigger.boundingBox();
    const menuBox = await menu.boundingBox();
    assert(menuBox.y >= triggerBox.y + triggerBox.height);
    assert(Math.abs(menuBox.x - triggerBox.x) <= 3);

    const open = menu.getByRole("menuitem", { name: "Open project" });
    const duplicate = menu.getByRole("menuitem", { name: "Duplicate" });
    const pin = menu.getByRole("menuitemcheckbox", { name: "Pin to sidebar" });
    const archive = menu.getByRole("menuitem", { name: "Archive project" });
    assert(await archive.isDisabled());
    assert.equal(await pin.getAttribute("aria-checked"), "false");

    await page.keyboard.press("ArrowDown");
    assert(await open.evaluate((el) => el === document.activeElement));
    await page.keyboard.press("ArrowDown");
    assert(await duplicate.evaluate((el) => el === document.activeElement));
    await page.keyboard.press("ArrowDown");
    assert(await pin.evaluate((el) => el === document.activeElement));
    await page.keyboard.press("ArrowDown");
    assert(await deleteItem.evaluate((el) => el === document.activeElement));
    await page.keyboard.press("ArrowUp");
    assert(await pin.evaluate((el) => el === document.activeElement));
    await page.keyboard.press("Home");
    assert(await open.evaluate((el) => el === document.activeElement));
    await page.keyboard.press("d");
    assert(await duplicate.evaluate((el) => el === document.activeElement));

    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "detached" });
    assert(await trigger.evaluate((el) => el === document.activeElement));

    await trigger.click();
    await menu.waitFor();
    assert(await open.evaluate((el) => el === document.activeElement));
    await pin.click();
    await menu.waitFor({ state: "detached" });
    assert(await trigger.evaluate((el) => el === document.activeElement));
    assert.match(
      await page.getByRole("status").innerText(),
      /Pinned to sidebar/,
    );
    assert.equal(
      await page.locator('[data-demo="dropdown-menu"] .kt-badge').innerText(),
      "Pinned",
    );

    await trigger.click();
    await menu.waitFor();
    assert.equal(await pin.getAttribute("aria-checked"), "true");
    await open.click();
    await menu.waitFor({ state: "detached" });
    assert(await trigger.evaluate((el) => el === document.activeElement));
    assert.match(await page.getByRole("status").innerText(), /Opened project/);

    await trigger.click();
    await menu.waitFor();
    await page.locator("h1").click();
    await menu.waitFor({ state: "detached" });
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Tooltip shows on hover and focus, positions correctly, describes the trigger and hides on Escape", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/tooltip",
      prefs: DARK,
    });
    const copy = page.getByRole("button", { name: /Copy link/ });
    const docs = page.getByRole("button", { name: "Docs" });
    const tooltip = page.getByRole("tooltip");
    assert.equal(await copy.getAttribute("aria-describedby"), null);

    await copy.hover();
    await tooltip.waitFor();
    assert.match(await tooltip.innerText(), /Copy the preview deployment link/);
    const tipId = await tooltip.getAttribute("id");
    assert.equal(await copy.getAttribute("aria-describedby"), tipId);
    await page.waitForTimeout(160);
    const copyBox = await copy.boundingBox();
    const tipBox = await tooltip.boundingBox();
    assert(
      tipBox.y + tipBox.height <= copyBox.y + 2,
      "tooltip should sit above trigger",
    );
    boxInsideViewport(tipBox, 1320, 900);
    assert.equal(
      await tooltip.evaluate((el) => getComputedStyle(el).pointerEvents),
      "none",
    );

    await page.locator("h1").hover();
    await tooltip.waitFor({ state: "detached" });
    assert.equal(await copy.getAttribute("aria-describedby"), null);

    await docs.focus();
    await tooltip.waitFor();
    assert.match(
      await tooltip.innerText(),
      /Open the deployment documentation/,
    );
    const bottomBox = await tooltip.boundingBox();
    const docsBox = await docs.boundingBox();
    assert(
      bottomBox.y >= docsBox.y + docsBox.height - 1,
      "bottom tooltip should sit below trigger",
    );
    await page.keyboard.press("Escape");
    await tooltip.waitFor({ state: "detached" });
    assert(await docs.evaluate((el) => el === document.activeElement));
    assert.equal(await docs.getAttribute("aria-describedby"), null);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Drawer is an anchored modal sheet with focus trap, scroll lock, Escape, backdrop and focus return", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/drawer",
      prefs: DARK,
    });
    const trigger = page.getByRole("button", { name: "Open project settings" });
    await trigger.click();
    const drawer = page.getByRole("dialog", { name: "Project settings" });
    await drawer.waitFor();
    assert.match(await drawer.getAttribute("aria-describedby"), /description/);
    const name = page.getByLabel("Workspace name");
    assert(await name.evaluate((el) => el === document.activeElement));
    assert.equal(
      await page.evaluate(() => document.documentElement.style.overflow),
      "hidden",
    );
    await page.waitForTimeout(250);
    const dialogBox = await drawer.boundingBox();
    assert.equal(Math.round(dialogBox.width), 1320);
    const panelBox = await drawer.locator(".kt-drawer-panel").boundingBox();
    assert(
      Math.abs(panelBox.x + panelBox.width - 1320) <= 1,
      "panel should align to right edge",
    );
    assert(panelBox.x > 0 && Math.abs(panelBox.height - 900) <= 1);
    boxInsideViewport(panelBox, 1320, 900);

    // Explicit tab trap: Shift+Tab from the first control wraps to the last.
    await drawer.getByRole("button", { name: "Close" }).focus();
    await page.keyboard.press("Shift+Tab");
    assert(
      await page
        .getByRole("button", { name: "Save changes" })
        .evaluate((el) => el === document.activeElement),
    );
    await page.keyboard.press("Tab");
    assert(
      await drawer
        .getByRole("button", { name: "Close" })
        .evaluate((el) => el === document.activeElement),
    );

    await page.keyboard.press("Escape");
    await drawer.waitFor({ state: "detached" });
    assert(await trigger.evaluate((el) => el === document.activeElement));
    assert.notEqual(
      await page.evaluate(() => document.documentElement.style.overflow),
      "hidden",
    );

    await trigger.click();
    await drawer.waitFor();
    await drawer.getByRole("button", { name: "Cancel" }).click();
    await drawer.waitFor({ state: "detached" });
    assert(await trigger.evaluate((el) => el === document.activeElement));

    await trigger.click();
    await drawer.waitFor();
    await drawer.getByRole("button", { name: "Save changes" }).click();
    await drawer.waitFor({ state: "detached" });
    assert(await trigger.evaluate((el) => el === document.activeElement));
    assert.match(await page.getByRole("status").innerText(), /Settings saved/);

    await trigger.click();
    await drawer.waitFor();
    await page.mouse.click(20, 200);
    await drawer.waitFor({ state: "detached" });
    assert(await trigger.evaluate((el) => el === document.activeElement));
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("ConfirmationDialog focuses Cancel, handles pending work, Escape, backdrop and async completion", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/confirmation-dialog",
      prefs: DARK,
    });
    const trigger = page.getByRole("button", { name: "Delete project" });
    await trigger.click();
    const dialog = page.getByRole("alertdialog", {
      name: "Delete Nexus project?",
    });
    await dialog.waitFor();
    const cancel = dialog.getByRole("button", { name: "Cancel" });
    const confirm = dialog.getByRole("button", { name: "Delete project" });
    assert(await cancel.evaluate((el) => el === document.activeElement));
    assert.match(await dialog.getAttribute("aria-describedby"), /description/);
    assert.match(await dialog.innerText(), /cannot be undone/);
    boxInsideViewport(await dialog.boundingBox(), 1320, 900);

    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    assert(await trigger.evaluate((el) => el === document.activeElement));

    await trigger.click();
    await dialog.waitFor();
    await cancel.click();
    await dialog.waitFor({ state: "detached" });
    assert(await trigger.evaluate((el) => el === document.activeElement));

    await trigger.click();
    await dialog.waitFor();
    await confirm.click();
    assert.equal(
      await dialog
        .getByRole("button", { name: "Delete project" })
        .getAttribute("aria-busy"),
      "true",
    );
    assert(
      await dialog.getByRole("button", { name: "Delete project" }).isDisabled(),
    );
    assert(await dialog.getByRole("button", { name: "Cancel" }).isDisabled());
    assert(await dialog.locator(".kt-spinner").isVisible());
    await page.keyboard.press("Escape");
    assert(await dialog.isVisible(), "pending dialog should ignore Escape");
    await dialog.waitFor({ state: "detached", timeout: 3000 });
    assert(await trigger.evaluate((el) => el === document.activeElement));
    assert.match(
      await page.getByRole("status").innerText(),
      /Project deleted in preview/,
    );
    assert.match(
      await page
        .locator('[data-demo="confirmation-dialog"] .kt-badge')
        .innerText(),
      /Deleted/,
    );

    await trigger.click();
    await dialog.waitFor();
    await page.mouse.click(5, 5);
    await dialog.waitFor({ state: "detached" });
    assert(await trigger.evaluate((el) => el === document.activeElement));
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("CommandPalette filters, highlights, navigates with keyboard, skips disabled, shows empty state and returns focus", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/command-palette",
      prefs: DARK,
    });
    const trigger = page.getByRole("button", { name: "Open command palette" });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Project commands" });
    await dialog.waitFor();
    const input = page.getByRole("combobox", { name: "Search commands" });
    assert(await input.evaluate((el) => el === document.activeElement));
    assert.equal(await input.getAttribute("aria-expanded"), "true");
    const listbox = dialog.getByRole("listbox", { name: "Project commands" });
    assert.equal(
      await input.getAttribute("aria-controls"),
      await listbox.getAttribute("id"),
    );
    const options = dialog.getByRole("option");
    assert.equal(await options.count(), 8);
    await page.waitForTimeout(160);
    boxInsideViewport(await dialog.boundingBox(), 1320, 900);
    assert.equal(
      await input.getAttribute("aria-activedescendant"),
      await options.first().getAttribute("id"),
    );
    assert.equal(await options.first().getAttribute("aria-selected"), "true");
    assert.equal(
      await dialog
        .getByRole("option", { name: /Reset workspace/ })
        .getAttribute("aria-disabled"),
      "true",
    );

    await input.fill("table");
    assert.equal(await options.count(), 1);
    const tableOption = dialog.getByRole("option", { name: /DataTable/ });
    assert.equal(
      (await tableOption.locator("mark").innerText()).toLowerCase(),
      "table",
    );
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Enter");
    await dialog.waitFor({ state: "detached" });
    assert(await trigger.evaluate((el) => el === document.activeElement));
    assert.match(
      await page.getByRole("status").innerText(),
      /Opened DataTable/,
    );

    await trigger.click();
    await dialog.waitFor();
    assert.equal(await input.inputValue(), "", "query resets on open");
    assert.equal(await options.count(), 8);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    assert.equal(await options.nth(2).getAttribute("aria-selected"), "true");
    await page.keyboard.press("End");
    assert.equal(await options.nth(6).getAttribute("aria-selected"), "true");
    await page.keyboard.press("ArrowDown");
    assert.equal(await options.first().getAttribute("aria-selected"), "true");
    await page.keyboard.press("Home");
    assert.equal(await options.first().getAttribute("aria-selected"), "true");

    await input.fill("reset");
    const disabledOption = dialog.getByRole("option", {
      name: /Reset workspace/,
    });
    assert.equal(await options.count(), 1);
    assert.equal(await disabledOption.getAttribute("aria-disabled"), "true");
    assert.equal(await disabledOption.getAttribute("aria-selected"), "false");
    assert.equal(await input.getAttribute("aria-activedescendant"), null);
    await page.keyboard.press("Enter");
    assert(
      await dialog.isVisible(),
      "disabled command must not close the palette",
    );

    await input.fill("zzzz");
    assert.equal(await options.count(), 0);
    assert.match(
      await dialog.getByRole("status").innerText(),
      /No commands found/,
    );
    assert.match(
      await dialog.getByRole("status").innerText(),
      /Nothing matches “zzzz”/,
    );
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    assert(await dialog.isVisible());
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    assert(await trigger.evaluate((el) => el === document.activeElement));

    // Mouse selection uses a real option click and returns focus.
    await trigger.click();
    await dialog.waitFor();
    await dialog.getByRole("option", { name: /Open appearance/ }).click();
    await dialog.waitFor({ state: "detached" });
    assert(await trigger.evaluate((el) => el === document.activeElement));
    assert.match(
      await page.getByRole("status").innerText(),
      /Opened appearance/,
    );

    // The preview must not steal the hub's Ctrl+K Quick Find shortcut.
    await page.keyboard.press("Control+k");
    await page.waitForSelector("dialog[open]");
    assert.equal(await page.locator(".kt-cmd[open]").count(), 0);
    assert.equal(
      await page.evaluate(
        () => document.querySelector("dialog[open] h2")?.textContent,
      ),
      "Quick find",
    );
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("overlays clamp inside a 320px viewport in compact density", async () => {
    const { context, page, problems } = await openPage(browser, {
      width: 320,
      height: 640,
      hash: "components/popover",
      prefs: { ...DARK, density: "compact", uiSize: 18 },
    });
    await page.waitForTimeout(100);
    const trigger = page.getByRole("button", { name: /Alert filters/ });
    await trigger.click();
    const popover = page.getByRole("dialog", { name: "Alert filters" });
    await popover.waitFor();
    await page.waitForTimeout(160);
    boxInsideViewport(await popover.boundingBox(), 320, 640);
    assert(
      parseFloat(
        await popover.evaluate((el) => getComputedStyle(el).fontSize),
      ) > 15,
      "popover text should follow the UI size",
    );
    await page.keyboard.press("Escape");
    await popover.waitFor({ state: "detached" });
    let metrics = await pageMetrics(page);
    assert.equal(metrics.overflow, 0);
    assert.deepEqual(metrics.unreachable, []);

    await gotoDemo(page, "dropdown-menu");
    const menuTrigger = page.getByRole("button", { name: /Project actions/ });
    await menuTrigger.click();
    const menu = page.getByRole("menu", { name: "Project actions" });
    await menu.waitFor();
    await page.waitForTimeout(160);
    boxInsideViewport(await menu.boundingBox(), 320, 640, 1);
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "detached" });

    await gotoDemo(page, "drawer");
    await page.getByRole("button", { name: "Open project settings" }).click();
    const drawer = page.getByRole("dialog", { name: "Project settings" });
    await drawer.waitFor();
    await page.waitForTimeout(260);
    boxInsideViewport(
      await drawer.locator(".kt-drawer-panel").boundingBox(),
      320,
      640,
    );
    assert(Math.round((await drawer.boundingBox()).width) === 320);
    await page.keyboard.press("Escape");
    await drawer.waitFor({ state: "detached" });

    await gotoDemo(page, "confirmation-dialog");
    await page.getByRole("button", { name: "Delete project" }).click();
    const confirm = page.getByRole("alertdialog", {
      name: "Delete Nexus project?",
    });
    await confirm.waitFor();
    await page.waitForTimeout(180);
    boxInsideViewport(await confirm.boundingBox(), 320, 640);
    await page.keyboard.press("Escape");
    await confirm.waitFor({ state: "detached" });

    await gotoDemo(page, "command-palette");
    await page.getByRole("button", { name: "Open command palette" }).click();
    const palette = page.getByRole("dialog", { name: "Project commands" });
    await palette.waitFor();
    await page.waitForTimeout(180);
    boxInsideViewport(await palette.boundingBox(), 320, 640);
    await page.keyboard.press("Escape");
    await palette.waitFor({ state: "detached" });
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Tabs with sixteen tabs scroll horizontally and keep the active tab visible", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/tabs",
      prefs: DARK,
    });
    const tablist = page.getByRole("tablist", {
      name: "Nexus release channels",
    });
    await tablist.waitFor();
    assert.equal(await tablist.getByRole("tab").count(), 16);
    const activeTab = tablist.locator('[role="tab"][aria-selected="true"]');
    assert.equal((await activeTab.innerText()).trim(), "Channel 16");

    const activeVisible = () =>
      tablist.evaluate((el) => {
        const active = el.querySelector('[role="tab"][aria-selected="true"]');
        if (!active) return false;
        const listRect = el.getBoundingClientRect();
        const tabRect = active.getBoundingClientRect();
        return (
          tabRect.left >= listRect.left - 1 &&
          tabRect.right <= listRect.right + 1 &&
          tabRect.left >= -1 &&
          tabRect.right <= window.innerWidth + 1
        );
      });

    const initial = await tablist.evaluate((el) => ({
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
      scrollLeft: el.scrollLeft,
    }));
    assert(
      initial.scrollWidth > initial.clientWidth + 20,
      "sixteen tabs should overflow the tab list",
    );
    assert(
      initial.scrollLeft > 0,
      "the last active tab should scroll into view",
    );
    assert(await activeVisible(), "the initial active tab should be visible");

    await activeTab.focus();
    await page.keyboard.press("Home");
    await page.waitForTimeout(50);
    assert.equal(
      (
        await tablist.locator('[role="tab"][aria-selected="true"]').innerText()
      ).trim(),
      "Channel 01",
    );
    assert(await activeVisible(), "Home should reveal the first tab");
    assert(
      (await tablist.evaluate((el) => el.scrollLeft)) <= 1,
      "Home should scroll back to the start",
    );

    await page.keyboard.press("End");
    await page.waitForTimeout(50);
    assert.equal(
      (
        await tablist.locator('[role="tab"][aria-selected="true"]').innerText()
      ).trim(),
      "Channel 16",
    );
    assert(await activeVisible(), "End should reveal the last tab");
    assert.deepEqual(problems, []);

    const mobile = await openPage(browser, {
      width: 320,
      height: 640,
      hash: "components/tabs",
      prefs: { ...DARK, density: "compact", uiSize: 18 },
    });
    const mobileList = mobile.page.getByRole("tablist", {
      name: "Nexus release channels",
    });
    await mobileList.waitFor();
    await mobile.page.waitForTimeout(100);
    assert(
      await mobileList.evaluate((el) => {
        const active = el.querySelector('[role="tab"][aria-selected="true"]');
        if (!active) return false;
        const listRect = el.getBoundingClientRect();
        const tabRect = active.getBoundingClientRect();
        return (
          tabRect.left >= listRect.left - 1 &&
          tabRect.right <= listRect.right + 1 &&
          listRect.left >= -1 &&
          listRect.right <= window.innerWidth + 1
        );
      }),
      "active tab should stay visible in the 320px enlarged view",
    );
    const mobileMetrics = await pageMetrics(mobile.page);
    assert.equal(mobileMetrics.overflow, 0);
    assert.deepEqual(mobileMetrics.unreachable, []);
    assert.deepEqual(mobile.problems, []);
    assert.deepEqual(problems, []);
    await context.close();
    await mobile.context.close();
  });

  await test("Breadcrumbs moves focus to the first revealed level after keyboard expansion", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/breadcrumbs",
      prefs: DARK,
    });
    const nav = page.getByRole("navigation", { name: "Example breadcrumb" });
    const more = nav.getByRole("button", { name: "Show all breadcrumbs" });
    await more.focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(
      () => document.activeElement?.textContent?.trim() === "Projects",
    );
    assert(
      await nav.evaluate((el) => el.contains(document.activeElement)),
      "focus should move into the expanded trail",
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Tooltip dismisses on Escape while hovered without focus", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/tooltip",
      prefs: DARK,
    });
    const copy = page.getByRole("button", { name: /Copy link/ });
    const tooltip = page.getByRole("tooltip");
    await copy.hover();
    await tooltip.waitFor();
    assert.equal(
      await copy.evaluate((el) => el === document.activeElement),
      false,
    );
    await page.keyboard.press("Escape");
    await tooltip.waitFor({ state: "detached" });
    assert.equal(await copy.getAttribute("aria-describedby"), null);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("CommandPalette wraps option descriptions at 320px and keeps the active option visible", async () => {
    const { context, page, problems } = await openPage(browser, {
      width: 320,
      height: 640,
      hash: "components/command-palette",
      prefs: { ...DARK, density: "compact", uiSize: 18 },
    });
    await page.getByRole("button", { name: "Open command palette" }).click();
    const dialog = page.getByRole("dialog", { name: "Project commands" });
    await dialog.waitFor();
    const overview = dialog.getByRole("option", { name: /Overview/ });
    const labelBox = await overview
      .locator(".kt-cmd-option-label")
      .boundingBox();
    const metaBox = await overview
      .locator(".kt-cmd-option-meta")
      .first()
      .boundingBox();
    assert(labelBox && metaBox);
    assert(
      labelBox.width > 60,
      `option label should keep readable width, got ${labelBox.width}`,
    );
    assert(
      metaBox.y >= labelBox.y + labelBox.height - 1,
      "option description should wrap below the label",
    );
    boxInsideViewport(await dialog.boundingBox(), 320, 640);
    await page.keyboard.press("End");
    await page.waitForTimeout(80);
    const active = dialog.locator('.kt-cmd-option[aria-selected="true"]');
    assert.equal(await active.count(), 1);
    assert(
      await active.evaluate((el) => {
        const list = el.closest(".kt-cmd-results");
        if (!list) return false;
        const listRect = list.getBoundingClientRect();
        const optionRect = el.getBoundingClientRect();
        return (
          optionRect.top >= listRect.top - 1 &&
          optionRect.bottom <= listRect.bottom + 1
        );
      }),
      "the active command should scroll into view",
    );
    const metrics = await pageMetrics(page);
    assert.equal(metrics.overflow, 0);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Tabs and Pagination follow enlarged interface size and compact density at 320px", async () => {
    const { context, page, problems } = await openPage(browser, {
      width: 320,
      hash: "components/tabs",
      prefs: { ...DARK, density: "compact", uiSize: 18 },
    });
    assert.equal(
      await page.evaluate(
        () => document.querySelector(".kt-design").dataset.density,
      ),
      "compact",
    );
    const tabSize = parseFloat(
      await page
        .locator(".kt-tab")
        .first()
        .evaluate((el) => getComputedStyle(el).fontSize),
    );
    assert(Math.abs(tabSize - 18 * 0.92857) < TINY, `tab font size ${tabSize}`);
    const m = await pageMetrics(page);
    assert.equal(m.overflow, 0);
    assert.deepEqual(m.unreachable, []);

    await gotoDemo(page, "pagination");
    const status = page.getByRole("status");
    assert.equal((await status.innerText()).trim(), "Page 1 of 12");
    const pageButton = page.locator(".kt-page-btn").first();
    const height = parseFloat(
      await page
        .locator(".kt-page-number")
        .first()
        .evaluate((el) => getComputedStyle(el).minHeight),
    );
    assert(
      Math.abs(height - 18 * 2.23) < TINY,
      `compact control height ${height}`,
    );
    assert(await pageButton.isVisible());
    const m2 = await pageMetrics(page);
    assert.equal(m2.overflow, 0);
    assert.deepEqual(m2.unreachable, []);
    await page
      .getByRole("navigation", { name: "Deployments pages" })
      .getByRole("button", { name: "Next page" })
      .click();
    assert.equal((await status.innerText()).trim(), "Page 2 of 12");
    await page.getByRole("button", { name: "Page 3", exact: true }).click();
    assert.equal((await status.innerText()).trim(), "Page 3 of 12");
    assert.deepEqual(problems, []);
    await context.close();
  });
} finally {
  await browser.close();
}

const passed = results.filter(Boolean).length;
console.log(`\n[navigation] ${passed}/${results.length} checks passed`);
if (passed !== results.length) process.exit(1);

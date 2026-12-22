// Exercises the built hub's control component pages in Chromium:
// avatars, status, selection, combobox, toast, loading and state panels.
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
  { id: "avatar", title: "Avatar, Group & Presence" },
  { id: "status", title: "Status & Count" },
  { id: "selection", title: "Checkbox & Radio" },
  { id: "combobox", title: "Combobox" },
  { id: "select", title: "Select" },
  { id: "toast", title: "Toast" },
  { id: "loading", title: "Skeleton, Spinner & Progress" },
  { id: "states", title: "Empty, Error & Permission states" },
];
const previewNames = [
  "Avatar",
  "Avatar group",
  "Presence",
  "Status",
  "Count",
  "Checkbox",
  "Radio",
  "Radio group",
  "Combobox",
  "Select",
  "Toast",
  "Skeleton",
  "Spinner",
  "Progress",
  "Empty state",
  "Error state",
  "Permission denied",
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
  { width = 1320, height = 900, hash = "avatar", prefs, colorScheme } = {},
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
  await test("all control pages render cleanly at 1320, 640 and 320 px in both themes", async () => {
    const failures = [];
    for (const width of widths) {
      for (const mode of ["dark", "light"]) {
        const { context, page, problems } = await openPage(browser, {
          width,
          hash: "avatar",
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

  await test("gallery lists one named preview per control with unique links", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components",
      prefs: DARK,
    });
    const links = await page
      .locator(".gallery a")
      .evaluateAll((items) =>
        items.map((a) => ({ text: a.textContent.trim(), hash: a.hash })),
      );
    for (const name of previewNames) {
      const matches = links.filter((link) => link.text === name);
      assert.equal(matches.length, 1, `expected one gallery preview "${name}"`);
      assert(
        pages.some((item) => matches[0].hash === `#/components/${item.id}`),
        `unexpected page link for "${name}": ${matches[0].hash}`,
      );
    }
    const linkFor = (name) => links.find((link) => link.text === name).hash;
    assert.equal(linkFor("Avatar group"), "#/components/avatar");
    assert.equal(linkFor("Radio group"), "#/components/selection");
    assert.equal(linkFor("Combobox"), "#/components/combobox");
    assert.equal(linkFor("Select"), "#/components/select");
    assert.equal(linkFor("Permission denied"), "#/components/states");

    await page.getByRole("button", { name: "Forms", exact: true }).click();
    const selectionNames = (
      await page.locator(".gallery a").allTextContents()
    ).map((text) => text.trim());
    for (const name of ["Checkbox", "Radio", "Radio group"]) {
      assert(
        selectionNames.includes(name),
        `missing "${name}" in Forms filter`,
      );
    }
    assert(selectionNames.includes("Combobox"));
    assert(selectionNames.includes("Select"));
    assert(!selectionNames.includes("Toast"));
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("avatar, group, presence, status and count expose labels and overflow", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "avatar",
      prefs: DARK,
    });
    await page
      .getByRole("img", { name: "Enoch Chirima", exact: true })
      .first()
      .waitFor();
    const groups = await page
      .getByRole("group")
      .evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute("aria-label")),
      );
    assert(
      groups.includes(
        "Enoch Chirima, Thandi Moyo, Alex Kim, Jamie Chen and 2 more",
      ),
      `missing group label: ${groups.join(" | ")}`,
    );
    assert(
      groups.includes("Enoch Chirima, Thandi Moyo and 4 more"),
      `missing compact group label: ${groups.join(" | ")}`,
    );
    const overflow = page.getByRole("img", { name: "2 more", exact: true });
    assert.equal((await overflow.textContent()).trim(), "+2");
    const more4 = page.getByRole("img", { name: "4 more", exact: true });
    assert.equal((await more4.textContent()).trim(), "+4");
    await page.getByRole("img", { name: "Online" }).waitFor();
    await page.getByRole("img", { name: "Away" }).waitFor();
    await page.getByRole("img", { name: "Offline" }).waitFor();

    await goto(page, "status", "Status & Count");
    assert((await page.locator(".kt-status.kt-status-pill").count()) >= 5);
    const clamped = page.locator('.kt-count[aria-label="99+ failed runs"]');
    assert.equal((await clamped.textContent()).trim(), "99+");
    const unread = page.locator(
      '.kt-count[aria-label="12 unread notifications"]',
    );
    assert.equal((await unread.textContent()).trim(), "12");
    assert((await page.locator(".kt-count[data-tone='accent']").count()) >= 2);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("checkbox supports mixed state and select all; radio group follows keyboard", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "selection",
      prefs: DARK,
    });
    const master = page.getByRole("checkbox", {
      name: "Select all",
      exact: true,
    });
    const activity = page.getByRole("checkbox", { name: /Project activity/ });
    const deploys = page.getByRole("checkbox", { name: /Deployment events/ });
    const billing = page.getByRole("checkbox", { name: /Billing summaries/ });
    const security = page.getByRole("checkbox", { name: /Security alerts/ });

    const state = () =>
      master.evaluate((el) => ({
        checked: el.checked,
        indeterminate: el.indeterminate,
        aria: el.getAttribute("aria-checked"),
      }));
    let m = await state();
    assert.deepEqual(m, { checked: false, indeterminate: true, aria: "mixed" });
    assert.equal(await activity.isChecked(), true);
    assert.equal(await deploys.isChecked(), true);
    assert.equal(await billing.isChecked(), false);

    await master.click();
    m = await state();
    assert.deepEqual(m, { checked: true, indeterminate: false, aria: null });
    assert.equal(await activity.isChecked(), true);
    assert.equal(await deploys.isChecked(), true);
    assert.equal(await billing.isChecked(), true);

    await billing.click();
    m = await state();
    assert.deepEqual(m, { checked: false, indeterminate: true, aria: "mixed" });
    assert.equal(await billing.isChecked(), false);

    await master.focus();
    await page.keyboard.press("Space");
    m = await state();
    assert.deepEqual(m, { checked: true, indeterminate: false, aria: null });
    assert.equal(await billing.isChecked(), true);

    assert.equal(await security.isDisabled(), true);
    assert.equal(await security.isChecked(), true);

    const privateRadio = page.getByRole("radio", { name: /^Private/ });
    const workspaceRadio = page.getByRole("radio", { name: /^Workspace/ });
    const publicRadio = page.getByRole("radio", { name: /^Public link/ });
    assert.equal(await privateRadio.isChecked(), true);
    assert.equal(await workspaceRadio.isChecked(), false);
    await page
      .getByRole("status")
      .filter({ hasText: "Private projects stay limited to invited members." })
      .waitFor();

    await privateRadio.focus();
    await page.keyboard.press("ArrowDown");
    assert.equal(await workspaceRadio.isChecked(), true);
    assert.equal(await privateRadio.isChecked(), false);
    await page
      .getByRole("status")
      .filter({
        hasText:
          "Workspace projects are visible to everyone in KasiTek Design.",
      })
      .waitFor();

    await page.keyboard.press("ArrowDown");
    assert.equal(await publicRadio.isChecked(), true);
    await page
      .getByRole("status")
      .filter({
        hasText: "Anyone with the link can view this project read-only.",
      })
      .waitFor();
    assert((await page.locator(".kt-choice").count()) >= 3);

    const weekly = page.getByRole("radio", { name: "Weekly summary" });
    await weekly.click();
    assert.equal(await weekly.isChecked(), true);
    assert.equal(
      await page.getByRole("radio", { name: "Daily digest" }).isChecked(),
      false,
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("combobox filters, navigates by keyboard and selects with pointer", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "combobox",
      prefs: DARK,
    });
    const input = page.getByRole("combobox", { name: "Model" });
    assert.equal(await input.inputValue(), "Nexus");
    assert.equal(await input.getAttribute("aria-expanded"), "false");

    await input.click();
    const listbox = page.getByRole("listbox", { name: "Model" });
    await listbox.waitFor();
    assert.equal(await input.getAttribute("aria-expanded"), "true");
    const options = listbox.getByRole("option");
    assert.equal(await options.count(), 5);
    assert.equal(await options.nth(0).getAttribute("aria-selected"), "true");
    assert((await options.nth(0).textContent()).includes("Nexus"));
    const activeId = await input.getAttribute("aria-activedescendant");
    assert.equal(activeId, await options.nth(0).getAttribute("id"));
    assert.equal(
      await input.getAttribute("aria-controls"),
      await listbox.getAttribute("id"),
    );
    assert.equal(
      await listbox
        .getByRole("option", { name: /Legacy console/ })
        .getAttribute("aria-disabled"),
      "true",
    );

    await input.fill("rip");
    assert.equal(await options.count(), 1);
    assert((await options.nth(0).textContent()).includes("Ripple"));
    await input.press("Enter");
    assert.equal(await input.inputValue(), "Ripple");
    assert.equal(await input.getAttribute("aria-expanded"), "false");
    assert.equal(await page.getByRole("listbox").count(), 0);
    assert.equal(
      await page.locator('input[name="model"]').inputValue(),
      "ripple",
    );
    await page
      .getByRole("status")
      .filter({ hasText: "Selected Ripple · Campaign drafts." })
      .waitFor();

    await input.press("ArrowDown");
    await page.getByRole("listbox", { name: "Model" }).waitFor();
    let activeText = await page
      .locator('.kt-combo-option[aria-selected="true"]')
      .textContent();
    assert(
      activeText.includes("Ripple") && activeText.includes("Campaign drafts"),
      `expected Ripple to be active, got ${activeText}`,
    );
    await input.press("ArrowDown");
    assert(
      (
        await page
          .locator('.kt-combo-option[aria-selected="true"]')
          .textContent()
      ).includes("Vessel"),
    );
    await input.press("ArrowDown");
    assert(
      (
        await page
          .locator('.kt-combo-option[aria-selected="true"]')
          .textContent()
      ).includes("Nexus"),
    );
    await input.press("ArrowUp");
    assert(
      (
        await page
          .locator('.kt-combo-option[aria-selected="true"]')
          .textContent()
      ).includes("Vessel"),
    );
    await input.press("Home");
    assert(
      (
        await page
          .locator('.kt-combo-option[aria-selected="true"]')
          .textContent()
      ).includes("Nexus"),
    );
    await input.press("End");
    assert(
      (
        await page
          .locator('.kt-combo-option[aria-selected="true"]')
          .textContent()
      ).includes("Vessel"),
    );
    await input.press("Escape");
    assert.equal(await page.getByRole("listbox").count(), 0);
    assert.equal(await input.inputValue(), "Ripple");

    await input.click();
    await input.fill("zzz");
    await page.getByText("No models match.").waitFor();
    assert.equal(await page.getByRole("option").count(), 0);
    assert.equal(await input.getAttribute("aria-activedescendant"), null);
    await input.press("Escape");

    await input.click();
    await input.fill("spec");
    await page.getByRole("option", { name: /Spectra/ }).click();
    assert.equal(await input.inputValue(), "Spectra");
    await page
      .getByRole("status")
      .filter({ hasText: "Selected Spectra · Regression analysis." })
      .waitFor();
    assert.equal(
      await page.locator('input[name="model"]').inputValue(),
      "spectra",
    );

    await input.click();
    await page.getByRole("heading", { name: "Search models" }).click();
    assert.equal(await page.getByRole("listbox").count(), 0);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("select is a custom top-layer listbox with full keyboard, type-ahead and pointer control", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "select",
      prefs: DARK,
    });
    assert.equal(
      await page.locator("select").count(),
      0,
      "no native selects remain",
    );
    const role = page.getByRole("combobox", { name: "Role", exact: true });
    const listbox = page.getByRole("listbox", { name: "Role" });
    const activeText = () =>
      page.locator(".kt-select-option[data-active]").innerText();
    assert.equal((await role.innerText()).trim(), "Editor");
    assert.equal(await role.getAttribute("aria-expanded"), "false");
    assert.equal(await role.getAttribute("aria-haspopup"), "listbox");

    // Pointer: opens in the top layer as real DOM, selects and returns focus.
    await role.click();
    await listbox.waitFor();
    assert.equal(await role.getAttribute("aria-expanded"), "true");
    assert.equal(
      await page
        .locator(".kt-select-list")
        .evaluate((el) => el.matches(":popover-open")),
      true,
      "the listbox uses the native top layer so it is never clipped or hidden from screenshots",
    );
    assert.equal(
      await page
        .locator(".kt-select-list")
        .evaluate((el) => getComputedStyle(el).position),
      "fixed",
    );
    assert.deepEqual(
      (await listbox.getByRole("option").allInnerTexts()).map((text) =>
        text.replace(/\s+/g, " "),
      ),
      [
        "Viewer Read-only access",
        "Editor Create and edit projects",
        "Admin Billing and members",
      ],
    );
    assert.equal(
      await page.locator('[role="option"][aria-selected="true"]').count(),
      1,
    );
    assert.equal(
      (
        await page.locator('[role="option"][aria-selected="true"]').innerText()
      ).split("\n")[0],
      "Editor",
    );
    assert.equal(
      await role.getAttribute("aria-activedescendant"),
      await page
        .locator('[role="option"][aria-selected="true"]')
        .getAttribute("id"),
    );
    assert.equal(
      await role.getAttribute("aria-controls"),
      await listbox.getAttribute("id"),
    );
    await listbox.getByRole("option", { name: /Admin/ }).hover();
    assert.equal((await activeText()).split("\n")[0], "Admin");
    await listbox.getByRole("option", { name: /Admin/ }).click();
    await page.waitForFunction(
      () => !document.querySelector('[role="listbox"]'),
    );
    assert.equal((await role.innerText()).trim(), "Admin");
    assert.equal(await role.getAttribute("aria-expanded"), "false");
    assert(
      await role.evaluate((el) => el === document.activeElement),
      "focus returns to the trigger after choosing",
    );
    assert.equal(
      await page.locator('input[name="role"]').inputValue(),
      "admin",
    );
    await page
      .getByRole("status")
      .filter({ hasText: "Selected Admin · Billing and members." })
      .waitFor();

    // Keyboard: open on the selected option, wrap, jump, Escape keeps the value.
    await role.focus();
    await page.keyboard.press("ArrowDown");
    await listbox.waitFor();
    assert.equal((await activeText()).split("\n")[0], "Admin");
    await page.keyboard.press("ArrowDown");
    assert.equal((await activeText()).split("\n")[0], "Viewer");
    await page.keyboard.press("ArrowUp");
    assert.equal((await activeText()).split("\n")[0], "Admin");
    await page.keyboard.press("Home");
    assert.equal((await activeText()).split("\n")[0], "Viewer");
    await page.keyboard.press("End");
    assert.equal((await activeText()).split("\n")[0], "Admin");
    await page.keyboard.press("Escape");
    assert.equal(await page.getByRole("listbox").count(), 0);
    assert.equal((await role.innerText()).trim(), "Admin");
    assert(await role.evaluate((el) => el === document.activeElement));

    // Type-ahead opens the list without selecting, then Enter confirms.
    await page.keyboard.press("v");
    await listbox.waitFor();
    assert.equal((await activeText()).split("\n")[0], "Viewer");
    assert.equal(
      await page.locator('input[name="role"]').inputValue(),
      "admin",
    );
    await page.keyboard.press("Escape");

    await page.keyboard.press("e");
    await listbox.waitFor();
    await page.keyboard.press("d");
    assert.equal((await activeText()).split("\n")[0], "Editor");
    await page.keyboard.press("Enter");
    await page.waitForFunction(
      () => !document.querySelector('[role="listbox"]'),
    );
    assert.equal((await role.innerText()).trim(), "Editor");

    // Space opens the trigger button and confirms the highlighted option.
    await page.keyboard.press("Space");
    await listbox.waitFor();
    assert.equal((await activeText()).split("\n")[0], "Editor");
    await page.keyboard.press("ArrowDown");
    assert.equal((await activeText()).split("\n")[0], "Admin");
    await page.keyboard.press("Space");
    await page.waitForFunction(
      () => !document.querySelector('[role="listbox"]'),
    );
    assert.equal((await role.innerText()).trim(), "Admin");
    assert.equal(
      await page.locator('input[name="role"]').inputValue(),
      "admin",
    );

    // Tab and outside clicks close without selecting.
    await page.keyboard.press("Space");
    await listbox.waitFor();
    await page.keyboard.press("Tab");
    assert.equal(await page.getByRole("listbox").count(), 0);
    assert.equal((await role.innerText()).trim(), "Admin");
    await role.click();
    await listbox.waitFor();
    await page.getByRole("heading", { name: "Workspace role" }).click();
    assert.equal(await page.getByRole("listbox").count(), 0);
    assert.equal((await role.innerText()).trim(), "Admin");

    // Compact trigger, disabled options and disabled trigger.
    const visibility = page.getByRole("combobox", { name: "Visibility" });
    assert.equal(
      await visibility.evaluate((el) =>
        el.closest(".kt-select")?.getAttribute("data-size"),
      ),
      "sm",
    );
    await visibility.click();
    const options = page
      .getByRole("listbox", { name: "Visibility" })
      .getByRole("option");
    assert.equal(await options.count(), 3);
    assert.equal(
      await page
        .getByRole("option", { name: "Public link" })
        .getAttribute("aria-disabled"),
      "true",
    );
    await page.keyboard.press("End");
    assert.equal(
      (await page.locator(".kt-select-option[data-active]").innerText()).trim(),
      "Workspace",
      "End stops on the last enabled option",
    );
    await page.keyboard.press("Home");
    assert.equal(
      (await page.locator(".kt-select-option[data-active]").innerText()).trim(),
      "Private",
    );
    await page
      .getByRole("option", { name: "Public link" })
      .click({ force: true });
    assert.equal(
      await page.getByRole("listbox").count(),
      1,
      "disabled option does not select",
    );
    await page.keyboard.press("Escape");
    assert.equal((await visibility.innerText()).trim(), "Workspace");
    assert(
      await page
        .getByRole("combobox", { name: "Disabled select" })
        .isDisabled(),
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("toasts trigger, stack, act, close, time out and pause on hover", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "toast",
      prefs: DARK,
    });
    const region = page.getByRole("region", { name: "Notifications" });
    await region.waitFor({ state: "attached" });
    assert.equal(await region.getAttribute("aria-live"), "polite");
    assert.equal(await region.getAttribute("aria-atomic"), "false");
    assert.equal(await page.locator(".kt-toast.kt-inline").count(), 5);
    assert.equal(await region.locator(".kt-toast").count(), 0);

    await page.getByRole("button", { name: "Success", exact: true }).click();
    const success = page
      .getByRole("status")
      .filter({ hasText: "Changes saved to Nexus." });
    await success.waitFor();
    assert.equal(await success.getAttribute("data-tone"), "success");
    await success.getByRole("button", { name: "Dismiss notification" }).click();
    await success.waitFor({ state: "detached" });

    await page.getByRole("button", { name: "Error", exact: true }).click();
    const danger = page
      .getByRole("alert")
      .filter({ hasText: "Deploy failed in production." });
    await danger.waitFor();
    assert.equal(await danger.getAttribute("data-tone"), "danger");
    await danger.getByRole("button", { name: "Dismiss notification" }).click();
    await danger.waitFor({ state: "detached" });

    await page
      .getByRole("button", { name: "With action", exact: true })
      .click();
    const archived = region.locator(".kt-toast", {
      hasText: "Project archived.",
    });
    await archived.waitFor();
    await archived.getByRole("button", { name: "Undo" }).click();
    await archived.waitFor({ state: "detached" });
    const restored = page
      .getByRole("status")
      .filter({ hasText: "Project restored." });
    await restored.waitFor();
    await restored
      .getByRole("button", { name: "Dismiss notification" })
      .click();
    await restored.waitFor({ state: "detached" });

    await page.getByRole("button", { name: "Neutral", exact: true }).click();
    await page.getByRole("button", { name: "Success", exact: true }).click();
    assert.equal(await region.locator(".kt-toast").count(), 2);
    while ((await region.locator(".kt-toast").count()) > 0) {
      await region
        .getByRole("button", { name: "Dismiss notification" })
        .first()
        .click();
    }
    assert.equal(await region.locator(".kt-toast").count(), 0);

    await page.getByRole("button", { name: "Loading", exact: true }).click();
    const loading = region.locator(".kt-toast", {
      hasText: "Publishing changes…",
    });
    await loading.waitFor();
    assert.equal(await loading.getAttribute("data-tone"), "loading");
    assert.equal(
      await loading.locator(".kt-toast-icon .kt-spinner").count(),
      1,
    );
    await loading.waitFor({ state: "detached", timeout: 4000 });

    await page.getByRole("button", { name: "Timed", exact: true }).click();
    const timed = region.locator(".kt-toast", {
      hasText: "Auto-dismiss in one second.",
    });
    await timed.waitFor();
    await timed.hover();
    await page.waitForTimeout(1300);
    assert.equal(await timed.count(), 1, "hover should pause the toast timer");
    await page.mouse.move(0, 0);
    await timed.waitFor({ state: "detached", timeout: 2500 });

    // Focus keeps the timer paused even after the pointer leaves.
    await page.getByRole("button", { name: "Timed", exact: true }).click();
    const focusedTimer = region.locator(".kt-toast", {
      hasText: "Auto-dismiss in one second.",
    });
    await focusedTimer.waitFor();
    await focusedTimer.hover();
    const dismissFocused = focusedTimer.getByRole("button", {
      name: "Dismiss notification",
    });
    await dismissFocused.focus();
    await page.mouse.move(0, 0);
    await page.waitForTimeout(1300);
    assert.equal(
      await focusedTimer.count(),
      1,
      "focus should pause the toast after the pointer leaves",
    );
    await page.evaluate(() => {
      const active = document.activeElement;
      if (active instanceof HTMLElement) active.blur();
    });
    await focusedTimer.waitFor({ state: "detached", timeout: 2500 });
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("toast icons and surfaces adapt to light and dark themes", async () => {
    const expected = {
      light: {
        success: "rgb(0, 111, 91)",
        danger: "rgb(176, 42, 34)",
        background: "rgb(255, 255, 255)",
      },
      dark: {
        success: "rgb(71, 213, 178)",
        danger: "rgb(243, 152, 145)",
        background: "rgb(44, 44, 48)",
      },
    };
    for (const mode of ["light", "dark"]) {
      const { context, page, problems } = await openPage(browser, {
        hash: "toast",
        prefs: { ...DARK, mode },
      });
      const colors = await page.evaluate(() => {
        const color = (selector) =>
          getComputedStyle(document.querySelector(selector)).color;
        return {
          success: color(
            '.kt-toast.kt-inline[data-tone="success"] .kt-toast-icon',
          ),
          danger: color(
            '.kt-toast.kt-inline[data-tone="danger"] .kt-toast-icon',
          ),
          background: getComputedStyle(
            document.querySelector(".kt-toast.kt-inline"),
          ).backgroundColor,
        };
      });
      assert.deepEqual(colors, expected[mode]);
      assert.deepEqual(problems, []);
      await context.close();
    }
  });

  await test("loading page reloads skeletons, exposes progress values and spinner labels", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "loading",
      prefs: DARK,
    });
    assert.equal(
      await page.locator(".kt-spinner-wrap[role='status']").count(),
      4,
    );
    assert.equal(
      await page.locator(".kt-spinner-wrap[aria-label='Loading']").count(),
      3,
    );
    assert((await page.locator(".kt-spinner[data-size='lg']").count()) >= 1);

    const progress = page.getByRole("progressbar", {
      name: "Indexing projects",
    });
    assert.equal(await progress.getAttribute("aria-valuenow"), "40");
    assert.equal(await progress.getAttribute("aria-valuemax"), "100");
    assert.equal(await progress.getAttribute("aria-valuemin"), "0");
    assert.equal(await progress.getAttribute("aria-valuetext"), "40%");
    assert.equal(
      await progress
        .locator(".kt-progress-bar")
        .evaluate((el) => el.style.width),
      "40%",
    );
    await page.getByRole("button", { name: "Advance", exact: true }).click();
    assert.equal(await progress.getAttribute("aria-valuenow"), "65");
    assert.equal(await progress.getAttribute("aria-valuetext"), "65%");
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    assert.equal(await progress.getAttribute("aria-valuenow"), "0");
    for (let i = 0; i < 4; i++) {
      await page.getByRole("button", { name: "Advance", exact: true }).click();
    }
    assert.equal(await progress.getAttribute("aria-valuenow"), "100");
    assert.equal(await progress.getAttribute("data-tone"), "success");

    const indeterminate = page.getByRole("progressbar", {
      name: "Syncing workspace",
    });
    assert.equal(await indeterminate.getAttribute("aria-valuenow"), null);
    assert.equal(
      await indeterminate.getAttribute("data-indeterminate"),
      "true",
    );

    const previewCard = page.locator(".kt-card").filter({
      has: page.getByRole("heading", { name: "Preview load" }),
    });
    await previewCard.getByText("Deploy preview ready").waitFor();
    assert.equal(await previewCard.locator(".kt-skeleton").count(), 0);
    await page.getByRole("button", { name: "Reload preview" }).click();
    const busy = page.getByRole("button", { name: "Loading…" });
    await busy.waitFor();
    assert.equal(await busy.isDisabled(), true);
    assert.equal(await busy.getAttribute("aria-busy"), "true");
    assert((await previewCard.locator(".kt-skeleton").count()) >= 6);
    assert.equal(
      await previewCard.getByText("Deploy preview ready").count(),
      0,
    );
    await previewCard
      .getByText("Deploy preview ready")
      .waitFor({ timeout: 3500 });
    await page.getByRole("button", { name: "Reload preview" }).waitFor();
    assert.equal(await previewCard.locator(".kt-skeleton").count(), 0);

    const skeleton = page.locator(".kt-skeleton").first();
    assert.equal(await skeleton.getAttribute("aria-hidden"), "true");
    assert(
      (await page.locator(".kt-skeleton[data-variant='circle']").count()) >= 2,
    );
    assert(
      (await page.locator(".kt-skeleton[data-variant='rect']").count()) >= 6,
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("empty, error and permission panels run their recovery actions", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "states",
      prefs: DARK,
    });
    await page
      .getByRole("heading", { name: "No projects yet", level: 3 })
      .waitFor();
    await page
      .getByRole("heading", { name: 'No projects match "billing"', level: 3 })
      .waitFor();
    await page
      .getByRole("heading", { name: "Couldn't load analytics", level: 3 })
      .waitFor();
    assert.equal(await page.locator(".kt-error-code").count(), 0);
    await page.getByText("The request timed out.", { exact: true }).waitFor();
    await page.getByText("Import failed").waitFor();

    const denied = page.locator(".kt-denied");
    assert.doesNotMatch(await denied.innerText(), /Request ID|Error 403/);
    const labelledBy = await denied.getAttribute("aria-labelledby");
    assert(labelledBy);
    const deniedHeading = page.locator(`#${labelledBy}`);
    assert.equal((await deniedHeading.textContent()).trim(), "Access required");
    assert.equal(await deniedHeading.evaluate((el) => el.tagName), "H3");

    const status = page.getByRole("status");
    const expectStatus = async (text) => {
      await page.getByRole("status").filter({ hasText: text }).waitFor();
    };

    await page.getByRole("button", { name: "Create project" }).click();
    await expectStatus("Project creation opened in preview.");
    await page.getByRole("button", { name: "Import project" }).click();
    await expectStatus("Import started in preview.");
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expectStatus("Filters cleared.");
    await page.getByRole("button", { name: "View status" }).click();
    await expectStatus("Status page opened in preview.");
    await page.getByRole("button", { name: "Choose file" }).click();
    await expectStatus("Choose a CSV to import in preview.");
    assert.equal((await status.count()) >= 1, true);

    await page.getByRole("button", { name: "Try again" }).click();
    const retrying = page.getByRole("button", { name: "Retrying…" });
    await retrying.waitFor();
    assert.equal(await retrying.isDisabled(), true);
    assert.equal(await retrying.getAttribute("aria-busy"), "true");
    await expectStatus("Retrying analytics…");
    await expectStatus("Analytics reloaded in preview.");
    await page
      .getByRole("button", { name: "Try again" })
      .waitFor({ state: "visible", timeout: 3000 });

    await page.getByRole("button", { name: "Request access" }).click();
    await expectStatus("Access request sent to workspace admins.");
    const sent = page.getByRole("button", { name: "Request sent" });
    assert.equal(await sent.isDisabled(), true);
    await page.getByRole("button", { name: "Back to projects" }).click();
    await expectStatus("Returned to projects in preview.");
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("enlarged text and compact density at 320px scale and stay reachable", async () => {
    const failures = [];
    const { context, page, problems } = await openPage(browser, {
      width: 320,
      hash: "avatar",
      prefs: {
        ...DARK,
        density: "compact",
        uiSize: 18,
        contentSize: 20,
        codeSize: 16,
      },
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
    await goto(page, "avatar", "Avatar, Group & Presence");
    const xl = await page
      .locator('.kt-avatar[data-size="xl"]')
      .first()
      .evaluate((el) => el.getBoundingClientRect().width);
    assert(xl > 50, `expected enlarged avatar to scale, got ${xl}px`);
    await context.close();
    failures.push(...problems);
    assert.deepEqual(failures, []);
  });
} finally {
  await browser.close();
}

const passed = results.filter(Boolean).length;
console.log(`\n[controls] ${passed}/${results.length} checks passed`);
if (passed !== results.length) process.exit(1);

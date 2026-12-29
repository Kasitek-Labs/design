// Exercises the AppShell / Sidebar / switchers / SettingsLayout pages in the
// built KasiTek Brand & Design Hub: responsive layout, gallery previews,
// menus, focus return, keyboard tabs and provider-driven sizing/themes.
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

const shellPages = [
  { id: "app-shell", title: "AppShell", selector: ".kt-app" },
  {
    id: "sidebar",
    title: "Sidebar",
    selector: ".kt-sidebar",
  },
  {
    id: "workspace-switcher",
    title: "WorkspaceSwitcher",
    selector: ".kt-workspace-trigger",
  },
  {
    id: "product-switcher",
    title: "ProductSwitcher",
    selector: ".kt-product-trigger",
  },
  {
    id: "account-menu",
    title: "AccountMenu",
    selector: ".kt-account-trigger",
  },
  {
    id: "server-switcher",
    title: "ServerSwitcher",
    selector: ".kt-server-trigger",
  },
  {
    id: "settings-layout",
    title: "SettingsLayout",
    selector: ".kt-settings-tabs",
  },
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
    hash = "components/app-shell",
    prefs = DARK,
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
        if (sessionStorage.getItem("kt-shell-seeded")) return;
        localStorage.setItem(key, JSON.stringify(value));
        sessionStorage.setItem("kt-shell-seeded", "1");
      },
      [KEY, prefs],
    );
  }
  await page.goto(`${url}#/${hash}`);
  await page.waitForSelector(".kt-design h1");
  await page.evaluate(() => document.fonts.ready);
  return { context, page, problems };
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
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        return (
          rect.width > 0 &&
          rect.height > 0 &&
          el.type !== "hidden" &&
          getComputedStyle(el).visibility !== "hidden"
        );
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
      .map((el) => el.outerHTML.slice(0, 120));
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
        el.closest("[hidden]") ||
        !el.getClientRects().length
      )
        continue;
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.display === "none") continue;
      const size = parseFloat(style.fontSize);
      if (size < min) {
        min = size;
        sample = text.slice(0, 40);
      }
    }
    return { min, sample };
  });
}

function activeElement(page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    return {
      tag: el?.tagName ?? null,
      label: el?.getAttribute?.("aria-label") ?? null,
      text: el?.textContent?.trim().slice(0, 80) ?? "",
      inMenu: Boolean(el?.closest?.('[role="menu"]')),
      inSidebar: Boolean(el?.closest?.(".kt-app-sidebar")),
      inApp: Boolean(el?.closest?.(".kt-app")),
    };
  });
}

async function waitForMenuClosed(page) {
  await page.waitForFunction(() => !document.querySelector('[role="menu"]'));
}

function demoOf(page) {
  return page.locator(".layout.examples > .stack").first();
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
  await test("all seven shell pages render cleanly across 320–1320px in both themes", async () => {
    const failures = [];
    for (const width of widths) {
      for (const mode of ["dark", "light"]) {
        const { context, page, problems } = await openPage(browser, {
          width,
          hash: "components/app-shell",
          prefs: { ...DARK, mode },
        });
        for (const item of shellPages) {
          await page.goto(`${url}#/components/${item.id}`);
          await page.waitForFunction(
            (title) => document.querySelector("h1")?.textContent === title,
            item.title,
          );
          await page.locator(item.selector).first().waitFor();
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
          if (
            (await page.evaluate(
              () => document.querySelector(".kt-design")?.dataset.mode,
            )) !== mode
          )
            failures.push(`${label}: wrong mode`);
        }
        await context.close();
        failures.push(...problems);
      }
    }
    assert.deepEqual(failures, []);
  });

  await test("gallery previews are distinct, grouped and fit within their staging cells", async () => {
    for (const width of [1320, 320]) {
      for (const mode of ["dark", "light"]) {
        const { context, page, problems } = await openPage(browser, {
          width,
          hash: "components",
          prefs: { ...DARK, mode },
        });
        await page.waitForSelector(".gallery .specimen");
        await page.getByRole("button", { name: "Shell", exact: true }).click();
        const shellIds = [
          "app-shell",
          "sidebar",
          "workspace-switcher",
          "product-switcher",
          "account-menu",
          "server-switcher",
          "settings-layout",
        ];
        await page.waitForFunction((ids) => {
          const links = [
            ...document.querySelectorAll(
              ".gallery .specimen a[href^='#/components/']",
            ),
          ];
          const found = new Set(
            links
              .map((a) => a.getAttribute("href").split("/").pop())
              .filter((id) => ids.includes(id)),
          );
          return found.size === ids.length && links.length >= ids.length;
        }, shellIds);
        const previews = await page.evaluate((ids) => {
          const known = new Set(ids);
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
                known: true,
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
                  stageRect.right <= document.documentElement.clientWidth + 0.5,
              };
            })
            .filter(Boolean);
        }, shellIds);
        assert.equal(previews.length, 7);
        assert.deepEqual(previews.map((p) => p.id).sort(), [
          "account-menu",
          "app-shell",
          "product-switcher",
          "server-switcher",
          "settings-layout",
          "sidebar",
          "workspace-switcher",
        ]);
        assert(previews.every((p) => p.known));
        assert.equal(new Set(previews.map((p) => p.name)).size, 7);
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
        const m = await pageMetrics(page);
        assert.equal(m.overflow, 0, `${width}/${mode}: gallery overflow`);
        assert.deepEqual(problems, []);
        await context.close();
      }
    }
  });

  await test("AppShell: sidebar navigation, workspace composition and collapse are controlled", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/app-shell",
    });
    const demo = demoOf(page);
    const app = demo.locator(".kt-app");
    await app.waitFor();
    assert.equal(await app.getAttribute("data-kt-layout"), "wide");
    assert.equal(
      await app.locator(".kt-nav-item[aria-current='page']").innerText(),
      "Overview",
    );

    await app.getByRole("button", { name: "Projects", exact: true }).click();
    assert.equal(
      await app.locator(".kt-app-content h2").innerText(),
      "Projects",
    );
    assert.equal(
      await app.locator(".kt-nav-item[aria-current='page']").innerText(),
      "Projects",
    );

    const workspaceTrigger = app.getByRole("button", {
      name: "Switch workspace: Nexus",
    });
    await workspaceTrigger.click();
    await page.getByRole("menu").waitFor();
    await page
      .getByRole("menuitemradio")
      .filter({ hasText: "Spectra" })
      .click();
    await waitForMenuClosed(page);
    await app
      .getByRole("button", { name: "Switch workspace: Spectra" })
      .waitFor();
    assert.equal(
      await app.locator(".kt-app-content .kt-card strong").innerText(),
      "Spectra",
    );
    assert.equal(
      (await activeElement(page)).label,
      "Switch workspace: Spectra",
    );

    await app.getByRole("button", { name: "Collapse sidebar" }).click();
    await app.locator(".kt-sidebar[data-collapsed='true']").waitFor();
    await app.getByRole("button", { name: "Expand sidebar" }).click();
    await app.locator(".kt-sidebar[data-collapsed='false']").waitFor();

    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("AppShell mobile drawer: focus enters, tabs stay inside, Escape/selection restore focus", async () => {
    const { context, page, problems } = await openPage(browser, {
      width: 320,
      hash: "components/app-shell",
    });
    const demo = demoOf(page);
    const app = demo.locator(".kt-app");
    await app.waitFor();
    assert.equal(await app.getAttribute("data-kt-layout"), "narrow");
    assert.equal(await app.locator(".kt-sidebar").isVisible(), false);

    const openButton = app.getByRole("button", { name: "Open navigation" });
    await openButton.click();
    await page.waitForFunction(
      () =>
        document.querySelector(".kt-app")?.getAttribute("data-kt-drawer") ===
        "open",
    );
    await demo.getByText("Drawer open", { exact: true }).waitFor();
    assert.equal(await app.locator(".kt-sidebar").isVisible(), true);
    assert.equal((await activeElement(page)).inSidebar, true);

    for (let index = 0; index < 8; index++) {
      await page.keyboard.press("Tab");
      assert.equal(
        (await activeElement(page)).inSidebar,
        true,
        "Tab escaped the open mobile drawer",
      );
    }

    await page.keyboard.press("Escape");
    await page.waitForFunction(
      () =>
        document.querySelector(".kt-app")?.getAttribute("data-kt-drawer") ===
        "closed",
    );
    assert.equal(await app.locator(".kt-sidebar").isVisible(), false);
    await demo.getByText("Drawer closed", { exact: true }).waitFor();
    assert.equal((await activeElement(page)).label, "Open navigation");

    await app.getByRole("button", { name: "Open navigation" }).click();
    await page.waitForFunction(
      () =>
        document.querySelector(".kt-app")?.getAttribute("data-kt-drawer") ===
        "open",
    );
    await app
      .locator(".kt-app-sidebar")
      .getByRole("button", { name: "Projects", exact: true })
      .click();
    await page.waitForFunction(
      () =>
        document.querySelector(".kt-app")?.getAttribute("data-kt-drawer") ===
        "closed",
    );
    assert.equal(
      await app.locator(".kt-app-content h2").innerText(),
      "Projects",
    );
    assert.equal((await activeElement(page)).label, "Open navigation");

    await app.getByRole("button", { name: "Open navigation" }).click();
    await page.waitForFunction(
      () =>
        document.querySelector(".kt-app")?.getAttribute("data-kt-drawer") ===
        "open",
    );
    await app
      .locator(".kt-app-sidebar")
      .getByRole("button", { name: "Close sidebar" })
      .click();
    await page.waitForFunction(
      () =>
        document.querySelector(".kt-app")?.getAttribute("data-kt-drawer") ===
        "closed",
    );
    assert.equal((await activeElement(page)).label, "Open navigation");

    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Sidebar: active navigation, collapse and header workspace are controlled", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/sidebar",
    });
    const demo = demoOf(page);
    const sidebar = demo.locator(".kt-sidebar");
    await sidebar.waitFor();
    assert.equal(
      await sidebar.locator(".kt-nav-item[aria-current='page']").innerText(),
      "Overview",
    );
    await sidebar
      .getByRole("button", { name: "Activity", exact: true })
      .click();
    assert.equal(
      await sidebar.locator(".kt-nav-item[aria-current='page']").innerText(),
      "Activity",
    );
    await demo.getByText("activity", { exact: true }).waitFor();

    await sidebar.getByRole("button", { name: "Collapse sidebar" }).click();
    assert.equal(await sidebar.getAttribute("data-collapsed"), "true");
    assert.equal(
      await sidebar
        .getByRole("button", { name: "Activity", exact: true })
        .getAttribute("title"),
      "Activity",
    );
    await sidebar.getByRole("button", { name: "Expand sidebar" }).click();
    assert.equal(await sidebar.getAttribute("data-collapsed"), "false");

    const trigger = sidebar.getByRole("button", {
      name: "Switch workspace: Nexus",
    });
    await trigger.click();
    await page.getByRole("menu").waitFor();
    await page.getByRole("menuitemradio").filter({ hasText: "Ripple" }).click();
    await waitForMenuClosed(page);
    await sidebar
      .getByRole("button", { name: "Switch workspace: Ripple" })
      .waitFor();
    assert.equal((await activeElement(page)).label, "Switch workspace: Ripple");

    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("WorkspaceSwitcher: keyboard menu navigation, Escape focus return and controlled selection", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/workspace-switcher",
    });
    const demo = demoOf(page);
    const trigger = demo.getByRole("button", {
      name: "Switch workspace: Nexus",
    });
    await trigger.click();
    const menu = page.getByRole("menu");
    await menu.waitFor();
    assert.equal(await trigger.getAttribute("aria-expanded"), "true");
    assert.equal(
      await trigger.getAttribute("aria-controls"),
      await menu.getAttribute("id"),
    );
    let active = await activeElement(page);
    assert.equal(active.inMenu, true);
    assert.equal(active.text.includes("Nexus"), true);
    assert.equal(
      await menu
        .getByRole("menuitemradio")
        .filter({ hasText: "Nexus" })
        .getAttribute("aria-checked"),
      "true",
    );

    await page.keyboard.press("ArrowDown");
    active = await activeElement(page);
    assert.equal(active.text.includes("Spectra"), true);
    await page.keyboard.press("ArrowDown");
    active = await activeElement(page);
    assert.equal(active.text.includes("Ripple"), true);
    await page.keyboard.press("ArrowUp");
    active = await activeElement(page);
    assert.equal(active.text.includes("Spectra"), true);
    await page.keyboard.press("Escape");
    await waitForMenuClosed(page);
    assert.equal(await trigger.getAttribute("aria-expanded"), "false");
    assert.equal((await activeElement(page)).label, "Switch workspace: Nexus");

    await trigger.click();
    await page.getByRole("menu").waitFor();
    await page
      .getByRole("menuitemradio")
      .filter({ hasText: "Spectra" })
      .click();
    await waitForMenuClosed(page);
    await demo
      .getByRole("button", { name: "Switch workspace: Spectra" })
      .waitFor();
    await demo.getByText("Switched to Spectra").waitFor();
    assert.equal(
      (await activeElement(page)).label,
      "Switch workspace: Spectra",
    );

    await demo
      .getByRole("button", { name: "Switch workspace: Spectra" })
      .click();
    await page.getByRole("menu").waitFor();
    assert.equal(
      await page
        .getByRole("menuitemradio")
        .filter({ hasText: "Spectra" })
        .getAttribute("aria-checked"),
      "true",
    );
    await page.getByRole("menuitem", { name: "New workspace" }).click();
    await waitForMenuClosed(page);
    await demo.getByText("New workspace requested").waitFor();
    assert.equal(
      (await activeElement(page)).label,
      "Switch workspace: Spectra",
    );

    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("ProductSwitcher: labeled and icon-only triggers share controlled selection", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/product-switcher",
    });
    const demo = demoOf(page);
    const trigger = demo.getByRole("button", {
      name: "Switch product: Nexus",
    });
    await trigger.click();
    await page.getByRole("menu").waitFor();
    assert.equal((await activeElement(page)).inMenu, true);
    await page.keyboard.press("ArrowDown");
    assert.equal((await activeElement(page)).text.includes("Spectra"), true);
    await page.keyboard.press("Enter");
    await waitForMenuClosed(page);
    await demo
      .getByRole("button", { name: "Switch product: Spectra" })
      .waitFor();
    await demo.getByText("Active product id: spectra").waitFor();
    assert.equal((await activeElement(page)).label, "Switch product: Spectra");

    const iconTrigger = demo.getByRole("button", { name: "Product shortcuts" });
    await iconTrigger.click();
    await page.getByRole("menu").waitFor();
    assert.equal((await activeElement(page)).inMenu, true);
    await page.getByRole("menuitemradio").filter({ hasText: "Ripple" }).click();
    await waitForMenuClosed(page);
    await demo
      .getByRole("button", { name: "Switch product: Ripple" })
      .waitFor();
    await demo.getByText("Active product id: ripple").waitFor();
    assert.equal((await activeElement(page)).label, "Product shortcuts");

    await iconTrigger.click();
    await page.getByRole("menu").waitFor();
    assert.equal((await activeElement(page)).text.includes("Nexus"), true);
    await page.keyboard.press("ArrowDown");
    assert.equal((await activeElement(page)).text.includes("Spectra"), true);
    await page.keyboard.press("Escape");
    await waitForMenuClosed(page);
    assert.equal((await activeElement(page)).label, "Product shortcuts");

    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("AccountMenu: profile summary, actions, arrow keys and focus return", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/account-menu",
    });
    const demo = demoOf(page);
    const trigger = demo.getByRole("button", {
      name: "Account menu: Enoch Chirima",
    });
    await trigger.click();
    const menu = page.getByRole("menu");
    await menu.waitFor();
    assert.equal((await menu.innerText()).includes("enoch@example.com"), true);
    let active = await activeElement(page);
    assert.equal(active.inMenu, true);
    assert.equal(active.text.includes("Profile"), true);

    await page.keyboard.press("ArrowDown");
    assert.equal((await activeElement(page)).text.includes("Settings"), true);
    await page.keyboard.press("ArrowDown");
    assert.equal((await activeElement(page)).text.includes("Sign out"), true);
    await page.keyboard.press("ArrowUp");
    assert.equal((await activeElement(page)).text.includes("Settings"), true);
    await page.keyboard.press("Escape");
    await waitForMenuClosed(page);
    assert.equal(
      (await activeElement(page)).label,
      "Account menu: Enoch Chirima",
    );

    await trigger.click();
    await page.getByRole("menu").waitFor();
    await page.getByRole("menuitem", { name: "Settings", exact: true }).click();
    await waitForMenuClosed(page);
    await demo.getByText("Action: settings").first().waitFor();
    assert.equal(
      (await activeElement(page)).label,
      "Account menu: Enoch Chirima",
    );
    assert.equal(
      await page
        .getByRole("menuitem", { name: "Sign out", exact: true })
        .count(),
      0,
    );

    await trigger.click();
    await page.getByRole("menu").waitFor();
    await page.getByRole("menuitem").filter({ hasText: "Sign out" }).click();
    await waitForMenuClosed(page);
    await demo.getByText("Action: sign-out").first().waitFor();
    assert.equal(
      (await activeElement(page)).label,
      "Account menu: Enoch Chirima",
    );

    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("AccountMenu: detailed and avatar triggers, avatar image and narrow placement", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/account-menu",
      width: 390,
      height: 844,
    });
    const demo = demoOf(page);
    const detailed = demo.getByRole("button", { name: "Workspace account" });
    await detailed.waitFor();
    assert.equal(await detailed.getAttribute("data-variant"), "detailed");
    assert.equal((await detailed.innerText()).includes("lerato@example.com"), true);
    assert.equal(await detailed.locator("img.kt-account-avatar-img").count(), 1);

    await detailed.click();
    const menu = page.getByRole("menu");
    await menu.waitFor();
    const box = await menu.boundingBox();
    assert.ok(box && box.x >= 0 && box.x + box.width <= 390, `menu fits viewport: ${JSON.stringify(box)}`);
    assert.equal(await menu.locator("img.kt-account-avatar-img").count(), 1);
    await page.keyboard.press("Escape");
    await waitForMenuClosed(page);

    const avatarTrigger = demo.getByRole("button", { name: "Account", exact: true });
    assert.equal(await avatarTrigger.getAttribute("data-variant"), "avatar");
    // Simulate broken avatar image load and verify initials fallback.
    await avatarTrigger.locator("img.kt-account-avatar-img").evaluate((img) => {
      img.dispatchEvent(new Event("error"));
    });
    await page.waitForFunction(
      () =>
        document
          .querySelector('button[aria-label="Account"] .kt-account-avatar')
          ?.textContent?.trim() === "AS",
    );
    await avatarTrigger.click();
    await page.getByRole("menu").waitFor();
    await page.keyboard.press("Escape");
    await waitForMenuClosed(page);

    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("ServerSwitcher: status labels, keyboard selection, manage action and focus return", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/server-switcher",
    });
    const demo = demoOf(page);
    const trigger = demo.getByRole("button", {
      name: "Switch server: Local Nexus (online)",
    });
    await trigger.click();
    await page.getByRole("menu").waitFor();
    assert.equal((await activeElement(page)).inMenu, true);
    assert.equal(
      await page
        .getByRole("menuitemradio")
        .filter({ hasText: "Local Nexus" })
        .getAttribute("aria-checked"),
      "true",
    );
    await page.keyboard.press("ArrowDown");
    assert.equal((await activeElement(page)).text.includes("Staging"), true);
    await page.keyboard.press("Enter");
    await waitForMenuClosed(page);
    await demo
      .getByRole("button", { name: "Switch server: Staging (connecting)" })
      .waitFor();
    await demo.getByText("Switched server to staging").waitFor();
    assert.equal(
      (await activeElement(page)).label,
      "Switch server: Staging (connecting)",
    );

    await demo
      .getByRole("button", { name: "Switch server: Staging (connecting)" })
      .click();
    await page.getByRole("menu").waitFor();
    await page
      .getByRole("menuitem", { name: "Manage servers", exact: true })
      .click();
    await waitForMenuClosed(page);
    await demo.getByText("Manage servers requested").waitFor();
    assert.equal(
      (await activeElement(page)).label,
      "Switch server: Staging (connecting)",
    );

    await demo
      .getByRole("button", { name: "Switch server: Staging (connecting)" })
      .click();
    await page.getByRole("menu").waitFor();
    await page.keyboard.press("Escape");
    await waitForMenuClosed(page);
    assert.equal(
      (await activeElement(page)).label,
      "Switch server: Staging (connecting)",
    );

    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("SettingsLayout: controlled tabs, roving arrow/Home/End focus and preserved drafts", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/settings-layout",
    });
    const demo = demoOf(page);
    const tablist = demo.getByRole("tablist", {
      name: "Workspace settings sections",
    });
    await tablist.waitFor();
    const workspaceTab = tablist.getByRole("tab", {
      name: "Workspace",
      exact: true,
    });
    const membersTab = tablist.getByRole("tab", {
      name: "Members",
      exact: true,
    });
    const appearanceTab = tablist.getByRole("tab", {
      name: "Appearance",
      exact: true,
    });
    const billingTab = tablist.getByRole("tab", {
      name: "Billing",
      exact: true,
    });
    const keysTab = tablist.getByRole("tab", {
      name: "API keys",
      exact: true,
    });

    assert.equal(await workspaceTab.getAttribute("aria-selected"), "true");
    assert.equal(await billingTab.isDisabled(), true);
    const panel = demo.getByRole("tabpanel");
    assert.equal(
      await panel.getAttribute("aria-labelledby"),
      await workspaceTab.getAttribute("id"),
    );
    await panel.getByLabel("Workspace name").waitFor();

    await workspaceTab.focus();
    await page.keyboard.press("ArrowRight");
    assert.equal(await membersTab.getAttribute("aria-selected"), "true");
    assert.equal(
      await membersTab.evaluate((el) => el === document.activeElement),
      true,
    );
    assert.equal(
      await panel.getAttribute("aria-labelledby"),
      await membersTab.getAttribute("id"),
    );
    await panel.getByRole("button", { name: "Invite member" }).waitFor();
    await demo.getByText("Active section: members").waitFor();

    await page.keyboard.press("ArrowRight");
    assert.equal(await appearanceTab.getAttribute("aria-selected"), "true");
    await panel.getByLabel("Density").waitFor();
    await page.keyboard.press("ArrowRight");
    assert.equal(await keysTab.getAttribute("aria-selected"), "true");
    assert.equal(await billingTab.getAttribute("aria-selected"), "false");
    assert.equal(
      await keysTab.evaluate((el) => el === document.activeElement),
      true,
    );
    await panel.getByRole("button", { name: "Create demo key" }).waitFor();

    await page.keyboard.press("ArrowRight");
    assert.equal(await workspaceTab.getAttribute("aria-selected"), "true");
    await page.keyboard.press("ArrowLeft");
    assert.equal(await keysTab.getAttribute("aria-selected"), "true");
    await page.keyboard.press("Home");
    assert.equal(await workspaceTab.getAttribute("aria-selected"), "true");
    await page.keyboard.press("End");
    assert.equal(await keysTab.getAttribute("aria-selected"), "true");
    await page.keyboard.press("ArrowLeft");
    assert.equal(await appearanceTab.getAttribute("aria-selected"), "true");

    await workspaceTab.click();
    await panel.getByLabel("Workspace name").fill("Atlas");
    await membersTab.click();
    await workspaceTab.click();
    assert.equal(
      await panel.getByLabel("Workspace name").inputValue(),
      "Atlas",
    );

    await demo.getByRole("button", { name: "Save", exact: true }).click();
    await demo.getByRole("button", { name: "Saved", exact: true }).waitFor();

    await keysTab.click();
    await panel.getByRole("button", { name: "Create demo key" }).click();
    await panel
      .getByRole("status")
      .filter({ hasText: "Demo key created in local state." })
      .waitFor();

    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("AppShell mobile drawer keeps open when closing a menu with Escape", async () => {
    const { context, page, problems } = await openPage(browser, {
      width: 320,
      hash: "components/app-shell",
    });
    const demo = demoOf(page);
    const app = demo.locator(".kt-app");
    await app.waitFor();
    await app.getByRole("button", { name: "Open navigation" }).click();
    await page.waitForFunction(
      () =>
        document.querySelector(".kt-app")?.getAttribute("data-kt-drawer") ===
        "open",
    );
    const trigger = app
      .locator(".kt-app-sidebar")
      .getByRole("button", { name: "Switch workspace: Nexus" });
    await trigger.click();
    await page.getByRole("menu").waitFor();
    await page.keyboard.press("Escape");
    await waitForMenuClosed(page);
    assert.equal(
      await app.getAttribute("data-kt-drawer"),
      "open",
      "Escape should close the menu before the drawer",
    );
    assert.equal(await app.locator(".kt-sidebar").isVisible(), true);
    assert(await trigger.evaluate((el) => el === document.activeElement));

    await page.keyboard.press("Escape");
    await page.waitForFunction(
      () =>
        document.querySelector(".kt-app")?.getAttribute("data-kt-drawer") ===
        "closed",
    );
    assert.equal((await activeElement(page)).label, "Open navigation");
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("shell switchers open on the last item with ArrowUp and reset on click", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/workspace-switcher",
    });
    const trigger = demoOf(page).getByRole("button", {
      name: "Switch workspace: Nexus",
    });
    await trigger.focus();
    await page.keyboard.press("ArrowUp");
    const menu = page.getByRole("menu");
    await menu.waitFor();
    assert.equal(
      (await activeElement(page)).text.includes("New workspace"),
      true,
    );
    await page.keyboard.press("Escape");
    await waitForMenuClosed(page);
    await trigger.click();
    await menu.waitFor();
    assert.equal((await activeElement(page)).text.includes("Nexus"), true);
    await page.keyboard.press("Escape");
    await waitForMenuClosed(page);
    assert.deepEqual(problems, []);
    await context.close();

    const account = await openPage(browser, {
      hash: "components/account-menu",
    });
    const accountTrigger = demoOf(account.page).getByRole("button", {
      name: "Account menu: Enoch Chirima",
    });
    await accountTrigger.focus();
    await account.page.keyboard.press("ArrowUp");
    await account.page.getByRole("menu").waitFor();
    assert.equal(
      (await activeElement(account.page)).text.includes("Sign out"),
      true,
    );
    await account.page.keyboard.press("Escape");
    await waitForMenuClosed(account.page);
    assert.deepEqual(account.problems, []);
    await account.context.close();
  });

  await test("ContextMenu stays open while its own list scrolls", async () => {
    const { context, page, problems } = await openPage(browser, {
      width: 1320,
      height: 220,
      hash: "components/context-menu",
    });
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "ContextMenu",
    );
    const target = page.locator('[data-demo="context-menu"] .kt-card');
    await target.scrollIntoViewIfNeeded();
    await page.waitForTimeout(100);
    await target.focus();
    await page.keyboard.press("Shift+F10");
    const menu = page.getByRole("menu", { name: "File actions" });
    await menu.waitFor();
    const scrollable = await menu.evaluate((el) => ({
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
    }));
    assert(
      scrollable.scrollHeight > scrollable.clientHeight + 1,
      "menu should overflow at this viewport height",
    );
    await page.keyboard.press("End");
    await page.waitForTimeout(80);
    assert(await menu.isVisible(), "scrolling the menu must not close it");
    assert(
      await menu
        .getByRole("menuitem", { name: /Delete permanently/ })
        .evaluate((el) => el === document.activeElement),
    );
    await page.keyboard.press("Escape");
    await waitForMenuClosed(page);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("NotificationCentre keeps focus inside after mark all read and dismiss", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/notification-centre",
    });
    const demo = page.locator('[data-demo="notification-centre"]');
    const trigger = demo.locator(".kt-notif-trigger");
    await trigger.click();
    const panel = page.getByRole("dialog", { name: "Notifications" });
    await panel.waitFor();
    await panel.getByRole("button", { name: "Mark all read" }).click();
    await panel
      .locator(".kt-notif-state")
      .filter({ hasText: "All caught up" })
      .waitFor();
    assert(
      await panel.evaluate((el) => el.contains(document.activeElement)),
      "focus should stay inside the panel after mark all read",
    );
    await panel
      .getByRole("button", { name: "Dismiss Evaluation finished" })
      .click();
    await page.waitForFunction(
      () => document.querySelectorAll(".kt-notif-item").length === 2,
    );
    assert(
      await panel.evaluate((el) => el.contains(document.activeElement)),
      "focus should stay inside the panel after dismiss",
    );
    await page.keyboard.press("Escape");
    await page.waitForFunction(
      () => !document.querySelector(".kt-notif-panel"),
    );
    assert(
      await trigger.evaluate((el) => el === document.activeElement),
      "focus should return to the trigger",
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("shell menus inherit provider type, density, accent and theme tokens", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/workspace-switcher",
      prefs: {
        mode: "light",
        accent: "nexus",
        density: "compact",
        uiSize: 18,
        contentSize: 20,
        codeSize: 16,
      },
    });
    const demo = demoOf(page);
    const trigger = demo.getByRole("button", {
      name: "Switch workspace: Nexus",
    });
    const triggerSize = await trigger.evaluate((el) =>
      parseFloat(getComputedStyle(el).fontSize),
    );
    assert(triggerSize > 15, `expected enlarged trigger, got ${triggerSize}px`);
    await trigger.click();
    const menu = page.getByRole("menu");
    await menu.waitFor();
    const tokens = await menu.evaluate((el) => {
      const style = getComputedStyle(el);
      return {
        mode: el.dataset.mode,
        accent: el.dataset.accent,
        density: el.dataset.density,
        background: style.backgroundColor,
        color: style.color,
        ui: style.getPropertyValue("--kt-ui").trim(),
        itemSize: parseFloat(
          getComputedStyle(el.querySelector("[data-kt-menu-item]")).fontSize,
        ),
      };
    });
    assert.equal(tokens.mode, "light");
    assert.equal(tokens.accent, "nexus");
    assert.equal(tokens.density, "compact");
    assert.equal(tokens.background, "rgb(255, 255, 255)");
    assert.equal(tokens.ui, "1.125rem");
    assert(
      tokens.itemSize > 15,
      `expected enlarged item, got ${tokens.itemSize}px`,
    );

    await page.keyboard.press("Escape");
    await waitForMenuClosed(page);
    assert.deepEqual(problems, []);
    await context.close();
  });
  await test("shell menus copy high contrast and reduced motion from the provider", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/workspace-switcher",
      prefs: {
        mode: "light",
        accent: "nexus",
        density: "compact",
        uiSize: 14,
        contentSize: 15,
        codeSize: 13,
        contrast: "high",
        motion: "reduce",
      },
    });
    const hub = page.locator(".hub");
    assert.equal(await hub.getAttribute("data-contrast"), "high");
    assert.equal(await hub.getAttribute("data-motion"), "reduce");
    const trigger = demoOf(page).getByRole("button", {
      name: "Switch workspace: Nexus",
    });
    await trigger.click();
    const menu = page.getByRole("menu");
    await menu.waitFor();
    const tokens = await menu.evaluate((el) => {
      const style = getComputedStyle(el);
      const item = el.querySelector("[data-kt-menu-item]");
      return {
        contrast: el.dataset.contrast,
        motion: el.dataset.motion,
        strong: style.getPropertyValue("--kt-strong").trim(),
        itemTransition: item ? getComputedStyle(item).transitionDuration : "",
      };
    });
    assert.equal(tokens.contrast, "high");
    assert.equal(tokens.motion, "reduce");
    assert.match(
      tokens.strong,
      /#2f343d/i,
      "high-contrast tokens apply inside the portaled menu",
    );
    assert.equal(tokens.itemTransition, "0s");
    await page.keyboard.press("Escape");
    await waitForMenuClosed(page);

    // Context menus share the same provider layer copy.
    await page.goto(`${url}#/components/context-menu`);
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "ContextMenu",
    );
    const target = page.locator('[data-demo="context-menu"] .kt-card');
    await target.scrollIntoViewIfNeeded();
    await page.waitForTimeout(100);
    await target.focus();
    await page.keyboard.press("Shift+F10");
    const contextMenu = page.getByRole("menu", { name: "File actions" });
    await contextMenu.waitFor();
    const contextTokens = await contextMenu.evaluate((el) => ({
      contrast: el.dataset.contrast,
      motion: el.dataset.motion,
      strong: getComputedStyle(el).getPropertyValue("--kt-strong").trim(),
    }));
    assert.equal(contextTokens.contrast, "high");
    assert.equal(contextTokens.motion, "reduce");
    assert.match(contextTokens.strong, /#2f343d/i);
    await page.keyboard.press("Escape");
    await waitForMenuClosed(page);
    assert.deepEqual(problems, []);
    await context.close();
  });
} finally {
  await browser.close();
}

const passed = results.filter(Boolean).length;
console.log(`\n[shell] ${passed}/${results.length} checks passed`);
if (passed !== results.length) process.exit(1);

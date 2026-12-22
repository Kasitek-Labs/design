// Exercises the Full-screen chat and System pages templates in the built hub:
// conversation history and search, context rail, model picker, attachments,
// streaming with stop, approval, copy/edit, system recovery actions, responsive
// 320 px reflow, product/mode/motion preview controls and mobile viewports.
//
// Point KT_EXPERIENCE_SITE at an isolated build (for example a temporary copy
// with only the tab wiring added) to verify without touching the shared dist.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const siteFile = process.env.KT_EXPERIENCE_SITE
  ? resolve(process.env.KT_EXPERIENCE_SITE)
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
const CHAT_TAB = "Full-screen chat";
const SYSTEM_TAB = "System pages";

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
  { width = 1320, height = 960, prefs = DARK } = {},
) {
  const context = await browser.newContext({
    viewport: { width, height },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  const problems = [];
  track(page, `${width}/templates`, problems);
  if (prefs !== undefined) {
    await page.addInitScript(
      ([key, value]) => {
        if (sessionStorage.getItem("kt-experience-seeded")) return;
        localStorage.setItem(key, JSON.stringify(value));
        sessionStorage.setItem("kt-experience-seeded", "1");
      },
      [KEY, prefs],
    );
  }
  await page.goto(`${url}#/patterns/templates`);
  await page.waitForFunction(
    () =>
      document.querySelector(".kt-design h1")?.textContent === "Page templates",
  );
  await page.evaluate(() => document.fonts.ready);
  return { context, page, problems };
}

async function openTab(page, name, key) {
  const tab = page
    .locator(".tpl-tabs > .kt-tablist > .kt-tab")
    .filter({ hasText: name });
  assert.equal(await tab.count(), 1, `expected one "${name}" tab`);
  await tab.click();
  await page.waitForFunction((marker) => {
    const panel = document.querySelector(
      ".tpl-tabs > .kt-tabpanel:not([hidden])",
    );
    if (!panel) return false;
    return (
      panel.querySelector(`.xpt[data-template="${marker}"]`) !== null ||
      panel.querySelector(`.tpl-panel[data-template="${marker}"]`) !== null
    );
  }, key);
  await page.waitForTimeout(180);
  return page.locator(".tpl-tabs > .kt-tabpanel:not([hidden])");
}

async function openChat(page) {
  const view = await openTab(page, CHAT_TAB, "full-chat");
  await view.locator(".xpt-chat").waitFor({ state: "visible" });
  return view;
}

async function openSystem(page) {
  const view = await openTab(page, SYSTEM_TAB, "system");
  await view.locator(".xpt-sys").waitFor({ state: "visible" });
  return view;
}

async function waitForIdle(page) {
  await page.waitForFunction(
    () => {
      const panel = document.querySelector(
        ".tpl-tabs > .kt-tabpanel:not([hidden])",
      );
      return (
        !!panel && !panel.querySelector('button[aria-label="Stop generating"]')
      );
    },
    null,
    { timeout: 8000 },
  );
}

async function sendAndWait(page, view, text) {
  const composer = view.getByLabel("Message", { exact: true });
  await composer.fill(text);
  await view.getByRole("button", { name: "Send message" }).click();
  await view
    .getByRole("button", { name: "Stop generating" })
    .waitFor({ state: "visible" });
  await waitForIdle(page);
}

function pageMetrics(page, selector) {
  return page.evaluate((rootSelector) => {
    const width = document.documentElement.clientWidth;
    const panel = document.querySelector(
      ".tpl-tabs > .kt-tabpanel:not([hidden])",
    );
    const rootEl = panel?.querySelector(rootSelector);
    if (!rootEl) return { missing: true };
    const visible = (el) => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 && rect.height <= 0) return false;
      const style = getComputedStyle(el);
      return style.visibility !== "hidden" && style.display !== "none";
    };
    const scope = [
      ...rootEl.querySelectorAll("button, input, select, textarea, a[href]"),
    ];
    const unreachable = scope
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
    const unnamed = scope
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return (
          rect.width > 0 &&
          rect.height > 0 &&
          el.type !== "hidden" &&
          style.visibility !== "hidden" &&
          style.display !== "none"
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
    let minFont = Infinity;
    let sample = "";
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = walker.currentNode.textContent.trim();
      const el = walker.currentNode.parentElement;
      if (!text || !el || el.closest("svg")) continue;
      if (el.closest(".kt-visually-hidden, .xpt-sr, [hidden]")) continue;
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.display === "none") continue;
      if (!el.getClientRects().length) continue;
      const size = parseFloat(style.fontSize);
      if (size < minFont) {
        minFont = size;
        sample = text.slice(0, 40);
      }
    }
    const headings = [...rootEl.querySelectorAll("h1, h2, h3")].filter(visible);
    return {
      overflow: document.documentElement.scrollWidth - width,
      rootOverflow: rootEl.scrollWidth - rootEl.clientWidth,
      unreachable,
      unnamed,
      minFont: { min: minFont, sample },
      headingsFit: headings.every(
        (heading) => heading.getBoundingClientRect().right <= width + 0.5,
      ),
      rootWidth: Math.round(rootEl.getBoundingClientRect().width),
    };
  }, selector);
}

function assertMetrics(metrics, label) {
  assert(!metrics.missing, `${label}: template root missing`);
  assert(
    metrics.overflow <= 0,
    `${label}: page overflows horizontally by ${metrics.overflow}px`,
  );
  assert(
    metrics.rootOverflow <= 0,
    `${label}: template overflows horizontally by ${metrics.rootOverflow}px`,
  );
  assert.deepEqual(metrics.unreachable, [], `${label}: unreachable controls`);
  assert.deepEqual(metrics.unnamed, [], `${label}: unnamed controls`);
  assert(
    metrics.minFont.min >= 11,
    `${label}: text below 11px (${metrics.minFont.min}px "${metrics.minFont.sample}")`,
  );
  assert(metrics.headingsFit, `${label}: heading overflows viewport`);
}

function scopedSelectors(css) {
  const clean = css
    .replace(/\/\*[\s\S]*?\*\//g, "")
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
      String(error.message)
        .split("\n")
        .map((line) => "       " + line)
        .join("\n"),
    );
  }
}

const browser = await chromium.launch();
try {
  await test("experience templates use public imports and scoped token-only CSS", async () => {
    const cssPath = resolve(root, "apps/site/src/experience-templates.css");
    const css = readFileSync(cssPath, "utf8");
    assert(!/@import\b/.test(css), "CSS must not use @import");
    assert(!/:root\b/.test(css), "CSS must not declare :root rules");
    assert(
      !/--kt-[a-z0-9-]+\s*:/i.test(css),
      "CSS must not define --kt tokens",
    );
    const stripped = css.replace(/\/\*[\s\S]*?\*\//g, "");
    assert(!/\.kt-[A-Za-z0-9_-]+/.test(stripped), "CSS must not target .kt-*");
    assert(
      !/#(?:[0-9a-fA-F]{3,8})\b/.test(stripped) &&
        !/\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\s*\(/i.test(stripped),
      "CSS must not use raw colour literals",
    );
    const selectors = scopedSelectors(css);
    assert(selectors.length > 60, `expected rules, found ${selectors.length}`);
    const leaks = selectors.filter(
      (selector) => !selector.trim().startsWith(".xpt-"),
    );
    assert.deepEqual(leaks, [], "every selector must start with .xpt-");
    assert(
      selectors.some((selector) => selector.includes(".xpt-chat")) &&
        selectors.some((selector) => selector.includes(".xpt-sidebar")) &&
        selectors.some((selector) => selector.includes(".xpt-context")) &&
        selectors.some((selector) => selector.includes(".xpt-sys")),
      "core rules should be present",
    );
    assert(
      /@container\s+xpt\s/.test(css),
      "chat container queries should exist",
    );
    assert(
      /@container\s+xptsys\s/.test(css),
      "system container queries should exist",
    );
    assert(
      /prefers-reduced-motion/.test(css),
      "reduced motion rules should exist",
    );

    const source = readFileSync(
      resolve(root, "apps/site/src/pages/ExperienceTemplates.tsx"),
      "utf8",
    );
    const specifiers = [...source.matchAll(/from\s+["']([^"']+)["']/g)].map(
      (match) => match[1],
    );
    const designImports = specifiers.filter((specifier) =>
      specifier.startsWith("@kasitek-labs/design"),
    );
    const allowed = new Set([
      "@kasitek-labs/design",
      "@kasitek-labs/design/chat",
      "@kasitek-labs/design/editor",
      "@kasitek-labs/design/brand",
      "@kasitek-labs/design/icons",
    ]);
    assert(designImports.length >= 4, "expected library imports");
    for (const specifier of designImports) {
      assert(allowed.has(specifier), `unexpected import ${specifier}`);
    }
    assert(
      /import\s+["']\.\.\/experience-templates\.css["']/.test(source),
      "component should import its stylesheet",
    );
    assert(
      /export function FullChatTemplate/.test(source) &&
        /export function SystemTemplate/.test(source),
      "both templates should be exported",
    );
  });

  await test("hub exposes Full-screen chat and System pages in the templates route", async () => {
    const { context, page, problems } = await openPage(browser);
    try {
      const tabs = await page
        .locator(".tpl-tabs > .kt-tablist > .kt-tab")
        .allInnerTexts();
      const labels = tabs.map((label) => label.trim());
      assert(labels.includes(CHAT_TAB), "missing Full-screen chat tab");
      assert(labels.includes(SYSTEM_TAB), "missing System pages tab");

      const view = await openChat(page);
      const provider = view.locator(".tpl-provider");
      assert.deepEqual(await provider.evaluate((el) => ({ ...el.dataset })), {
        mode: "dark",
        accent: "nexus",
        density: "compact",
      });
      assert.equal(
        await view.locator(".xpt-chat").getAttribute("data-template"),
        "full-chat",
      );
      assert.equal(
        await view
          .locator(".xpt-chat")
          .evaluate((el) => Math.round(el.getBoundingClientRect().height)),
        640,
      );
      assert.equal(
        await view
          .locator(".xpt-chat")
          .evaluate((el) => getComputedStyle(el).backgroundColor),
        "rgb(28, 28, 31)",
      );

      const system = await openSystem(page);
      assert.equal(
        await system.locator(".xpt-sys").getAttribute("data-template"),
        "system",
      );
      assert.equal(
        await system.locator(".xpt-sys").getByRole("radio").count(),
        4,
      );
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("full-screen chat works through history, search, context, model and new chat", async () => {
    const { context, page, problems } = await openPage(browser);
    try {
      const view = await openChat(page);
      const chat = view.locator(".xpt-chat");
      const sidebar = chat.locator(".xpt-sidebar");

      assert.equal(
        await sidebar.locator(".xpt-history-item").count(),
        5,
        "seeded synthetic history",
      );
      const activeItem = sidebar.locator(
        '.xpt-history-item[aria-current="true"]',
      );
      assert.match(await activeItem.innerText(), /Runner timeout fix/);
      assert.equal(
        (await chat.locator(".xpt-head-title h2").innerText()).trim(),
        "Runner timeout fix",
      );
      assert.equal(await chat.locator(".xpt-thread .kt-msg").count(), 2);
      assert.equal(
        await chat.locator(".xpt-composer .kt-file-chip").count(),
        1,
        "initial synthetic attachment",
      );
      assert.match(
        await chat.locator(".xpt-thread .kt-msg.user").first().innerText(),
        /run-4812\.log/,
      );
      const initialScroll = await chat
        .locator(".xpt-thread")
        .evaluate((el) => ({
          top: el.scrollTop,
          max: el.scrollHeight - el.clientHeight,
        }));
      assert(
        initialScroll.max <= 0 || initialScroll.top >= initialScroll.max - 2,
        "initial conversation should open at the latest reply",
      );

      // Context rail is visible on the wide layout and inserts mentions.
      assert.equal(
        await chat.locator(".xpt-context").evaluate((el) => {
          const style = getComputedStyle(el);
          return style.visibility === "visible" && style.display !== "none";
        }),
        true,
      );
      const contextBtn = chat.getByRole("button", {
        name: "Context",
        exact: true,
      });
      assert.equal(await contextBtn.getAttribute("aria-pressed"), "true");
      await contextBtn.click();
      assert.equal(await contextBtn.getAttribute("aria-pressed"), "false");
      assert.equal(
        await chat
          .locator(".xpt-context")
          .evaluate((el) => getComputedStyle(el).display),
        "none",
      );
      await contextBtn.click();
      await chat
        .locator(".xpt-context-item")
        .filter({ hasText: "config/runner.yaml" })
        .click();
      assert.match(
        await chat.getByLabel("Message", { exact: true }).inputValue(),
        /@config\/runner\.yaml/,
      );
      await chat.getByLabel("Message", { exact: true }).fill("");

      // Model picker updates the header meta.
      const modelButton = chat.locator('button[aria-label^="Model:"]');
      assert.equal(
        await modelButton.getAttribute("aria-label"),
        "Model: Nexus Local, On device",
      );
      await modelButton.click();
      await page
        .getByRole("option")
        .filter({ hasText: "Nexus Workspace" })
        .click();
      await page.waitForFunction(
        () => !document.querySelector('[role="listbox"]'),
      );
      assert.equal(
        await modelButton.getAttribute("aria-label"),
        "Model: Nexus Workspace, Shared",
      );
      assert.match(
        await chat.locator(".xpt-head-meta").innerText(),
        /Nexus Workspace · Synthetic preview/,
      );

      // History switching and search.
      await sidebar
        .locator(".xpt-history-item")
        .filter({ hasText: "Release notes draft" })
        .click();
      assert.equal(
        (await chat.locator(".xpt-head-title h2").innerText()).trim(),
        "Release notes draft",
      );
      assert.match(
        await chat.locator(".xpt-thread").innerText(),
        /Faster retries/,
      );
      assert.match(
        await sidebar
          .locator('.xpt-history-item[aria-current="true"]')
          .innerText(),
        /Release notes draft/,
      );

      const search = sidebar.getByLabel("Search chats");
      await search.fill("regression");
      assert.equal(await sidebar.locator(".xpt-history-item").count(), 1);
      assert.match(
        await sidebar.locator(".xpt-history-item").innerText(),
        /Regression triage/,
      );
      await sidebar.locator(".xpt-history-item").click();
      assert.equal(
        (await chat.locator(".xpt-head-title h2").innerText()).trim(),
        "Regression triage",
      );
      await search.fill("no such chat");
      assert.match(
        await sidebar.locator(".xpt-history-empty").innerText(),
        /No chats match/,
      );
      await search.fill("");
      assert.equal(await sidebar.locator(".xpt-history-item").count(), 5);

      // New chat creates an empty conversation with suggestions.
      await sidebar.getByRole("button", { name: "New chat" }).click();
      assert.equal(
        (await chat.locator(".xpt-head-title h2").innerText()).trim(),
        "New chat",
      );
      assert.match(
        await chat.locator(".xpt-welcome").innerText(),
        /What should we look at\?/,
      );
      assert.equal(await chat.locator(".xpt-suggest-btn").count(), 3);
      assert.equal(await sidebar.locator(".xpt-history-item").count(), 6);

      await chat
        .locator(".xpt-suggest-btn")
        .filter({ hasText: "Summarize the latest checks" })
        .click();
      await chat
        .getByRole("button", { name: "Stop generating" })
        .waitFor({ state: "visible" });
      await waitForIdle(page);
      const thread = chat.locator(".xpt-thread");
      assert.match(await thread.innerText(), /Summarize the latest checks/);
      assert.match(await thread.innerText(), /18 preview checks/);
      assert.equal(
        (await chat.locator(".xpt-head-title h2").innerText()).trim(),
        "Summarize the latest checks",
      );
      assert.equal(await chat.locator(".xpt-welcome").count(), 0);

      // Edit the user message inline.
      const userMessage = chat.locator(".xpt-thread .kt-msg.user").last();
      await userMessage.getByRole("button", { name: "Edit message" }).click();
      const edit = userMessage.locator(".kt-msg-edit textarea");
      await edit.fill("Summarize the latest checks for Northstar");
      await userMessage.getByRole("button", { name: "Save" }).click();
      assert.match(
        await chat.locator(".xpt-thread .kt-msg.user").last().innerText(),
        /Summarize the latest checks for Northstar/,
      );
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("full-screen chat streams and stops, attaches files, copies, gives feedback and approves tools", async () => {
    const { context, page, problems } = await openPage(browser);
    try {
      const view = await openChat(page);
      const chat = view.locator(".xpt-chat");
      const thread = chat.locator(".xpt-thread");

      // Approve the pending tool action and stream the follow-up.
      const approval = thread.locator(".kt-approval");
      assert.equal(await approval.getAttribute("data-status"), "pending");
      await approval
        .getByRole("button", { name: "Approve", exact: true })
        .click();
      await thread.locator('.kt-approval[data-status="approved"]').waitFor();
      await chat
        .getByRole("button", { name: "Stop generating" })
        .waitFor({ state: "visible" });
      await waitForIdle(page);
      assert.match(
        await thread.innerText(),
        /Raise runner timeout to 4000 ms\?/,
      );
      assert.match(await thread.innerText(), /Approved in preview/);
      assert.match(await thread.innerText(), /Run 4813 is queued to confirm/);
      assert.equal(
        await thread
          .getByRole("button", { name: "Approve", exact: true })
          .count(),
        0,
      );

      // File chooser attaches locally, chip removal works, and sent files stay on the message.
      const fileInput = chat.locator('input[type="file"]');
      await fileInput.setInputFiles({
        name: "release-plan.md",
        mimeType: "text/markdown",
        buffer: Buffer.from("# Synthetic release plan\n"),
      });
      const chips = chat.locator(".xpt-composer .kt-file-chip");
      assert.equal(await chips.count(), 2);
      assert.match(
        await chat.locator(".xpt-composer").innerText(),
        /release-plan\.md/,
      );
      await chat
        .getByRole("button", { name: "Remove release-plan.md" })
        .click();
      assert.equal(await chips.count(), 1);
      await fileInput.setInputFiles({
        name: "notes.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("synthetic notes"),
      });
      await sendAndWait(page, view, "Summarize the checks with notes");
      assert.equal(await chips.count(), 0);
      const sentUser = chat.locator(".xpt-thread .kt-msg.user").last();
      assert.match(await sentUser.innerText(), /notes\.txt/);
      assert.match(
        await chat.locator(".xpt-thread .kt-msg.assistant").last().innerText(),
        /18 preview checks/,
      );

      // Streaming can be stopped and keeps the partial reply.
      const composer = chat.getByLabel("Message", { exact: true });
      await composer.fill("Why did run 4812 fail?");
      await chat.getByRole("button", { name: "Send message" }).click();
      const stop = chat.getByRole("button", { name: "Stop generating" });
      await stop.waitFor({ state: "visible" });
      await page.waitForTimeout(200);
      assert.match(
        await chat.locator(".xpt-head-meta").innerText(),
        /is replying/,
      );
      const lastAssistant = chat
        .locator(".xpt-thread .kt-msg.assistant")
        .last();
      const beforeStop = (
        await lastAssistant.locator(".kt-msg-content").innerText()
      ).trim();
      assert(beforeStop.length > 0, "expected text while streaming");
      await stop.click();
      await waitForIdle(page);
      const partial = (
        await lastAssistant.locator(".kt-msg-content").innerText()
      ).trim();
      assert(
        partial.length > 0 && !/stay unchanged/.test(partial),
        `expected a partial reply stopped mid-stream, got ${partial.length} characters`,
      );
      await page.waitForTimeout(350);
      assert.equal(
        (await lastAssistant.locator(".kt-msg-content").innerText()).trim(),
        partial,
        "stopped reply must not keep streaming",
      );
      assert.equal(
        await lastAssistant.locator(".kt-msg-stream-note").count(),
        0,
      );
      assert.equal(
        await lastAssistant
          .locator(".kt-msg-top .kt-badge")
          .filter({ hasText: "Stopped" })
          .count(),
        1,
      );
      assert.equal(
        (await chat.locator(".xpt-composer-dock .xpt-sr").textContent()).trim(),
        "Reply stopped.",
      );
      assert.match(await lastAssistant.innerText(), /fetch_invoices/);

      // Feedback, copy and regenerate on the assistant reply.
      const helpful = lastAssistant.getByRole("button", {
        name: "Helpful reply",
        exact: true,
      });
      await helpful.click();
      assert.equal(await helpful.getAttribute("aria-pressed"), "true");
      await helpful.click();
      assert.equal(await helpful.getAttribute("aria-pressed"), "false");
      await lastAssistant.getByRole("button", { name: "Copy message" }).click();
      await lastAssistant.getByRole("button", { name: "Copied" }).waitFor();
      assert.equal(
        (await chat.locator(".xpt-composer-dock .xpt-sr").textContent()).trim(),
        "Message copied.",
      );
      await lastAssistant
        .getByRole("button", { name: "Regenerate reply" })
        .click();
      await chat
        .getByRole("button", { name: "Stop generating" })
        .waitFor({ state: "visible" });
      await waitForIdle(page);
      assert.match(
        await lastAssistant.locator(".kt-msg-content").innerText(),
        /timeout_ms/,
      );
      assert.equal(
        await lastAssistant.locator(".kt-msg-stream-note").count(),
        0,
      );

      // Denying keeps the conversation state honest.
      await sendAndWait(page, view, "Any other ideas?");
      assert.match(
        await chat.locator(".xpt-head-meta").innerText(),
        /Synthetic preview/,
      );
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("system pages switch with keyboard and offer working recovery actions", async () => {
    const { context, page, problems } = await openPage(browser);
    try {
      const view = await openSystem(page);
      const sys = view.locator(".xpt-sys");
      const radios = sys.getByRole("radio");
      assert.equal(await radios.count(), 4);
      assert.equal(await radios.nth(0).getAttribute("aria-checked"), "true");
      assert.equal(
        (await sys.locator(".xpt-sys-title").innerText()).trim(),
        "Page not found",
      );
      assert.equal(
        (await sys.locator(".xpt-sys-code").innerText()).trim(),
        "404",
      );
      assert.match(await sys.locator(".xpt-sys-bar").innerText(), /Nexus/);
      assert.match(
        await sys.locator(".xpt-sys-bar").innerText(),
        /Northstar Labs/,
      );

      await sys.getByRole("button", { name: "Back to workspace" }).click();
      await sys
        .locator(".xpt-sys-callout")
        .filter({
          hasText: "Opened the Northstar Labs overview in this preview.",
        })
        .waitFor();
      await sys.getByRole("button", { name: "Report broken link" }).click();
      await sys
        .locator(".xpt-sys-callout")
        .filter({ hasText: "Reported to workspace admins." })
        .waitFor();

      // 403 recovery.
      await sys.getByRole("radio", { name: "403" }).click();
      assert.equal(
        (await sys.locator(".xpt-sys-title").innerText()).trim(),
        "You need access",
      );
      assert.match(
        await sys.locator(".xpt-sys-copy").innerText(),
        /Viewer role for Northstar Labs/,
      );
      assert.equal(await sys.locator(".xpt-sys-callout").count(), 0);
      await sys.getByRole("button", { name: "Request access" }).click();
      await sys
        .locator(".xpt-sys-callout")
        .filter({ hasText: "Access request sent to workspace admins." })
        .waitFor();
      const sent = sys.getByRole("button", { name: "Request sent" });
      assert.equal(await sent.isDisabled(), true);
      await sys.getByRole("button", { name: "Use another account" }).click();
      await sys
        .locator(".xpt-sys-callout")
        .filter({ hasText: "Account switcher opened in this preview." })
        .waitFor();

      // Maintenance has an async status check and a notification toggle.
      await sys.getByRole("radio", { name: "Maintenance" }).click();
      assert.equal(
        (await sys.locator(".xpt-sys-title").innerText()).trim(),
        "Back after a short update",
      );
      assert.match(
        await sys.locator(".xpt-sys-copy").innerText(),
        /Nexus is applying an update/,
      );
      await sys.getByRole("button", { name: "Check status" }).click();
      assert.equal(
        await sys
          .locator(".xpt-sys-actions .kt-btn")
          .first()
          .getAttribute("aria-busy"),
        "true",
      );
      await sys
        .locator(".xpt-sys-callout")
        .filter({ hasText: "Update on track. Expected back at 10:30 SAST." })
        .waitFor({ timeout: 3000 });
      await sys.getByRole("button", { name: "Notify me when ready" }).click();
      await sys
        .locator(".xpt-sys-callout")
        .filter({ hasText: "We'll send one email when it's back." })
        .waitFor();
      assert.equal(
        await sys.getByRole("button", { name: "Notification on" }).isDisabled(),
        true,
      );

      // Offline keeps data local and recovers a saved draft.
      await sys.getByRole("radio", { name: "Offline" }).click();
      assert.equal(
        (await sys.locator(".xpt-sys-title").innerText()).trim(),
        "You're offline",
      );
      assert.match(
        await sys.locator(".xpt-sys-copy").innerText(),
        /saved on this device/,
      );
      assert.equal(
        (await sys.locator(".xpt-sys-code").innerText()).trim().toLowerCase(),
        "offline",
      );
      await sys.getByRole("button", { name: "Try again" }).click();
      await sys
        .locator(".xpt-sys-callout")
        .filter({
          hasText: "Still offline in this preview. Your draft is saved.",
        })
        .waitFor({ timeout: 3000 });
      await sys.getByRole("button", { name: "Open saved draft" }).click();
      await sys
        .locator(".xpt-sys-callout")
        .filter({ hasText: "Opened “Offline launch notes” from this device." })
        .waitFor();
      assert.match(
        await sys.locator(".xpt-sys-actions").innerText(),
        /Try again[\s\S]*Open saved draft/,
      );

      // Switching pages resets feedback; roving keyboard selection works.
      await sys.getByRole("radio", { name: "404" }).click();
      assert.equal(await sys.locator(".xpt-sys-callout").count(), 0);
      await sys.getByRole("radio", { name: "404" }).focus();
      await page.keyboard.press("ArrowRight");
      await sys.getByRole("heading", { name: "You need access" }).waitFor();
      assert.equal(
        await sys
          .getByRole("radio", { name: "403" })
          .getAttribute("aria-checked"),
        "true",
      );
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  for (const width of [1320, 768, 390, 320]) {
    await test(`full-screen chat and system pages reflow at ${width}px`, async () => {
      const { context, page, problems } = await openPage(browser, {
        width,
        height: 900,
      });
      try {
        const view = await openChat(page);
        const chat = view.locator(".xpt-chat");
        const before = await pageMetrics(page, ".xpt-chat");
        assertMetrics(before, `${width}px chat`);
        const narrow = before.rootWidth < 960;
        const sidebar = chat.locator(".xpt-sidebar");
        const contextPanel = chat.locator(".xpt-context");
        if (narrow) {
          assert.equal(
            await sidebar.evaluate((el) => getComputedStyle(el).visibility),
            "hidden",
            `${width}px: history should start closed`,
          );
          await chat.getByRole("button", { name: "Open chat history" }).click();
          await page.waitForFunction(() => {
            const el = document.querySelector(
              ".tpl-tabs > .kt-tabpanel:not([hidden]) .xpt-sidebar",
            );
            return el && getComputedStyle(el).visibility === "visible";
          });
          await page.waitForTimeout(220);
          const sidebarBox = await sidebar.boundingBox();
          const chatBox = await chat.boundingBox();
          assert(
            sidebarBox.x >= chatBox.x - 0.5 &&
              sidebarBox.x + sidebarBox.width <=
                chatBox.x + chatBox.width + 0.5,
            `${width}px: history drawer should stay inside the frame`,
          );
          await sidebar
            .locator(".xpt-history-item")
            .filter({ hasText: "Regression triage" })
            .click();
          assert.equal(
            (await chat.locator(".xpt-head-title h2").innerText()).trim(),
            "Regression triage",
          );
          assert.equal(
            await sidebar.evaluate((el) => getComputedStyle(el).visibility),
            "hidden",
            `${width}px: history should close after selection`,
          );

          const contextBtn = chat.getByRole("button", {
            name: "Context",
            exact: true,
          });
          await contextBtn.click();
          await page.waitForFunction(() => {
            const el = document.querySelector(
              ".tpl-tabs > .kt-tabpanel:not([hidden]) .xpt-context",
            );
            return el && getComputedStyle(el).visibility === "visible";
          });
          await page.waitForTimeout(220);
          const contextBox = await contextPanel.boundingBox();
          assert(
            contextBox.x >= chatBox.x - 0.5 &&
              contextBox.x + contextBox.width <=
                chatBox.x + chatBox.width + 0.5,
            `${width}px: context drawer should stay inside the frame`,
          );
          await page.keyboard.press("Escape");
          await page.waitForFunction(() => {
            const el = document.querySelector(
              ".tpl-tabs > .kt-tabpanel:not([hidden]) .xpt-context",
            );
            return el && getComputedStyle(el).visibility === "hidden";
          });
          assert.equal(
            await contextBtn.evaluate((el) => document.activeElement === el),
            true,
            `${width}px: Escape should restore focus to Context`,
          );
        } else {
          assert.equal(await sidebar.isVisible(), true);
          assert.equal(
            await sidebar.evaluate((el) => getComputedStyle(el).visibility),
            "visible",
          );
          await chat.getByRole("button", { name: "Close context" }).click();
          await page.waitForFunction(() => {
            const el = document.querySelector(
              ".tpl-tabs > .kt-tabpanel:not([hidden]) .xpt-context",
            );
            return el && getComputedStyle(el).display === "none";
          });
          await chat
            .getByRole("button", { name: "Context", exact: true })
            .click();
          await page.waitForFunction(() => {
            const el = document.querySelector(
              ".tpl-tabs > .kt-tabpanel:not([hidden]) .xpt-context",
            );
            return el && getComputedStyle(el).display !== "none";
          });
        }

        // Sending still works at the narrowest width.
        if (width === 320) {
          await sendAndWait(page, view, "Summarize the latest checks");
          assert.match(
            await chat.locator(".xpt-thread").innerText(),
            /18 preview checks/,
          );
        }
        assertMetrics(
          await pageMetrics(page, ".xpt-chat"),
          `${width}px chat after interaction`,
        );

        const systemView = await openSystem(page);
        const sys = systemView.locator(".xpt-sys");
        assertMetrics(await pageMetrics(page, ".xpt-sys"), `${width}px system`);
        for (const [name, title] of [
          ["403", "You need access"],
          ["Maintenance", "Back after a short update"],
          ["Offline", "You're offline"],
          ["404", "Page not found"],
        ]) {
          await sys.getByRole("radio", { name }).click();
          assert.equal(
            (await sys.locator(".xpt-sys-title").innerText()).trim(),
            title,
          );
        }
        const sysWidth = await sys.evaluate(
          (el) => el.getBoundingClientRect().width,
        );
        if (sysWidth <= 480) {
          assert.equal(
            await sys
              .locator(".xpt-sys-actions")
              .evaluate((el) => getComputedStyle(el).flexDirection),
            "column",
            `${width}px: recovery actions should stack`,
          );
        }
        await sys.getByRole("button", { name: "Report broken link" }).click();
        await sys
          .locator(".xpt-sys-callout")
          .filter({ hasText: "Reported to workspace admins." })
          .waitFor();
        assertMetrics(
          await pageMetrics(page, ".xpt-sys"),
          `${width}px system after action`,
        );
        assert.deepEqual(problems, []);
      } finally {
        await context.close();
      }
    });
  }

  await test("preview controls update product, theme, motion and viewport layout", async () => {
    const { context, page, problems } = await openPage(browser);
    try {
      const view = await openChat(page);
      const chat = view.locator(".xpt-chat");
      const provider = view.locator(".tpl-provider");
      const frame = view.locator(".tpl-frame");
      const toolbar = page.locator(".tpl-toolbar");
      const sidebar = chat.locator(".xpt-sidebar");
      const contextPanel = chat.locator(".xpt-context");

      // Mobile preview switches the container layout and closes overlays.
      await toolbar
        .getByRole("button", { name: "Mobile", exact: true })
        .click();
      await page.waitForFunction(() => {
        const frame = document.querySelector(
          ".tpl-tabs > .kt-tabpanel:not([hidden]) .tpl-frame",
        );
        return frame && Math.round(frame.getBoundingClientRect().width) <= 391;
      });
      await page.waitForFunction(
        () => {
          const panel = document.querySelector(
            ".tpl-tabs > .kt-tabpanel:not([hidden])",
          );
          if (!panel) return false;
          const side = panel.querySelector(".xpt-sidebar");
          const context = panel.querySelector(".xpt-context");
          return (
            side &&
            context &&
            getComputedStyle(side).visibility === "hidden" &&
            getComputedStyle(context).visibility === "hidden" &&
            getComputedStyle(side).position === "absolute"
          );
        },
        null,
        { timeout: 3000 },
      );
      await chat.getByRole("button", { name: "Open chat history" }).click();
      await page.waitForFunction(() => {
        const el = document.querySelector(
          ".tpl-tabs > .kt-tabpanel:not([hidden]) .xpt-sidebar",
        );
        return el && getComputedStyle(el).visibility === "visible";
      });

      // Returning to desktop restores the three-column layout.
      await toolbar
        .getByRole("button", { name: "Desktop", exact: true })
        .click();
      await page.waitForFunction(
        () => {
          const panel = document.querySelector(
            ".tpl-tabs > .kt-tabpanel:not([hidden])",
          );
          if (!panel) return false;
          const side = panel.querySelector(".xpt-sidebar");
          const sideStyle = side ? getComputedStyle(side) : null;
          return (
            panel.querySelector(".xpt-context") &&
            sideStyle &&
            sideStyle.position === "static" &&
            sideStyle.visibility === "visible" &&
            getComputedStyle(panel.querySelector(".xpt-context")).visibility ===
              "visible" &&
            getComputedStyle(panel.querySelector(".xpt-scrim")).display ===
              "none"
          );
        },
        null,
        { timeout: 3000 },
      );
      assert.equal(await sidebar.isVisible(), true);
      assert.equal(await contextPanel.isVisible(), true);
      assert.equal(
        await chat
          .getByRole("button", { name: "Open chat history" })
          .isVisible(),
        false,
      );
      assert.equal(
        await chat.getByRole("button", { name: "Close context" }).isVisible(),
        true,
      );

      // Product and appearance controls feed the templates through tokens.
      await toolbar
        .getByRole("button", { name: "Spectra", exact: true })
        .click();
      await toolbar.getByRole("button", { name: "Light", exact: true }).click();
      assert.deepEqual(await provider.evaluate((el) => ({ ...el.dataset })), {
        mode: "light",
        accent: "spectra",
        density: "compact",
      });
      assert.equal(
        await chat.evaluate((el) => getComputedStyle(el).backgroundColor),
        "rgb(255, 255, 255)",
      );
      assert.equal(
        await chat.locator(".xpt-brand svg").getAttribute("aria-label"),
        "Spectra",
      );
      await toolbar
        .getByRole("button", { name: "Reduced", exact: true })
        .click();
      assert.equal(await frame.getAttribute("data-motion"), "reduced");
      assert.equal(
        await sidebar.evaluate((el) => getComputedStyle(el).transitionDuration),
        "0s",
      );

      const system = await openSystem(page);
      const sys = system.locator(".xpt-sys");
      assert.equal(
        await sys.evaluate((el) => getComputedStyle(el).color),
        "rgb(32, 34, 40)",
      );
      assert.equal(
        await sys.locator(".xpt-sys-brand svg").getAttribute("aria-label"),
        "Spectra",
      );
      await toolbar.getByRole("button", { name: "Reset preview" }).click();
      assert.deepEqual(await provider.evaluate((el) => ({ ...el.dataset })), {
        mode: "dark",
        accent: "nexus",
        density: "compact",
      });
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });
} finally {
  await browser.close();
}

const failed = results.filter((passed) => !passed).length;
console.log(
  `\n${results.length - failed}/${results.length} experience template checks passed`,
);
if (failed) process.exit(1);

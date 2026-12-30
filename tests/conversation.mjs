// Exercises the built chat / conversation family in Chromium: every spec page
// at responsive widths and themes, plus the interactive composer, picker,
// voice, message, tool-approval and branching flows.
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
const PNG =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

const pages = [
  { id: "conversation-composer", title: "Conversation composer" },
  { id: "model-picker", title: "ModelPicker" },
  { id: "context-picker", title: "ContextPicker" },
  { id: "voice-input", title: "VoiceInput" },
  { id: "message-bubble", title: "MessageBubble" },
  { id: "tool-call", title: "ToolCall & approval" },
  { id: "conversation", title: "Conversation" },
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
    hasTouch = false,
    width = 1320,
    height = 900,
    hash = "components/conversation-composer",
    prefs,
    colorScheme,
    permissions,
  } = {},
) {
  const context = await browser.newContext({
    hasTouch,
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

async function pickOption(page, trigger, option) {
  await trigger.click();
  await page.getByRole("option").filter({ hasText: option }).first().click();
  await page.waitForFunction(() => !document.querySelector('[role="listbox"]'));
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

async function minimumFontSize(page) {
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
        el.closest(".visually-hidden") ||
        el.closest(".kt-visually-hidden") ||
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
      String(error.stack || error.message)
        .split("\n")
        .slice(0, 8)
        .map((line) => "       " + line)
        .join("\n"),
    );
  }
}

const demo = (page, name) => page.locator(`[data-demo="${name}"]`);

async function activeInfo(page) {
  return page.evaluate(() => {
    const el = document.activeElement;
    return {
      tag: el?.tagName ?? "",
      cls: el?.className ?? "",
      label: el?.getAttribute("aria-label") ?? "",
      text: (el?.textContent ?? "").trim().slice(0, 40),
    };
  });
}

async function waitStatus(root, text) {
  await root
    .locator('.kt-visually-hidden[role="status"]')
    .filter({ hasText: text })
    .waitFor();
}

const browser = await chromium.launch();
try {
  await test("conversation pages render cleanly at 1320, 390 and 320 px in both themes", async () => {
    const failures = [];
    for (const width of [1320, 390, 320]) {
      for (const mode of ["dark", "light"]) {
        const { context, page, problems } = await openPage(browser, {
          width,
          hash: "components/conversation-composer",
          prefs: { ...DARK, mode },
        });
        for (const item of pages) {
          await page.goto(`${url}#/components/${item.id}`);
          await page.waitForFunction(
            (title) => document.querySelector("h1")?.textContent === title,
            item.title,
          );
          const m = await pageMetrics(page);
          const min = await minimumFontSize(page);
          const exportPath = await page.locator(".export-pill").textContent();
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
          if (exportPath !== "@kasitek/design/chat")
            failures.push(`${label}: export pill is ${exportPath}`);
        }
        await context.close();
        failures.push(...problems);
      }
    }
    assert.deepEqual(failures, []);
  });

  await test("enlarged compact text stays inside 320px on every conversation page", async () => {
    const failures = [];
    const { context, page, problems } = await openPage(browser, {
      width: 320,
      hash: "components/conversation-composer",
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
      await page.goto(`${url}#/components/${item.id}`);
      await page.waitForFunction(
        (title) => document.querySelector("h1")?.textContent === title,
        item.title,
      );
      const m = await pageMetrics(page);
      const min = await minimumFontSize(page);
      if (m.overflow > 0)
        failures.push(`${item.id}: page overflows by ${m.overflow}px`);
      if (!m.headingFits) failures.push(`${item.id}: heading is cut off`);
      if (m.unreachable.length)
        failures.push(
          `${item.id}: controls outside viewport ${m.unreachable.join(", ")}`,
        );
      if (m.unnamed.length)
        failures.push(`${item.id}: unnamed controls ${m.unnamed.join(" | ")}`);
      if (min.min < 11 - TINY)
        failures.push(`${item.id}: ${min.min}px text ("${min.sample}")`);
    }
    await context.close();
    failures.push(...problems);
    assert.deepEqual(failures, []);
  });

  await test("composer suite: variants, attachments, pickers, voice, states and permissions", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/conversation-composer",
      prefs: DARK,
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const standard = demo(page, "standard");
    const agent = demo(page, "agent");
    const minimal = demo(page, "minimal");
    const inline = demo(page, "inline");
    const standardInput = standard.getByLabel("Standard message");

    // Preloaded attachments: image preview + file chip, removal and focus.
    assert.equal(await standard.locator(".kt-file-chip").count(), 2);
    assert.equal(
      await standard.locator('img[alt="Preview of preview.png"]').count(),
      1,
    );
    assert(
      (await standard.locator(".kt-chat-files").textContent()).includes(
        "release-notes.md",
      ),
    );
    await standard.getByRole("button", { name: "Remove preview.png" }).click();
    assert.equal(await standard.locator(".kt-file-chip").count(), 1);
    assert.equal(
      (await activeInfo(page)).label,
      "Attach files",
      "focus moves to Attach files after removing a chip",
    );

    // Attaching an image renders a preview after FileReader completes.
    await standard.locator('input[type="file"]').setInputFiles({
      name: "diagram.png",
      mimeType: "image/png",
      buffer: Buffer.from(PNG, "base64"),
    });
    await standard
      .locator('img[alt="Preview of diagram.png"]')
      .waitFor({ state: "visible" });
    assert.equal(await standard.locator(".kt-file-chip").count(), 2);
    assert(await standard.getByText("diagram.png").isVisible());
    await standard.getByRole("button", { name: "Remove diagram.png" }).click();
    assert.equal(await standard.locator(".kt-file-chip").count(), 1);

    // Searchable model picker inside the composer.
    await standard
      .getByRole("button", { name: "Model: Claude Sonnet 4, Anthropic" })
      .click();
    const modelSearch = standard.getByRole("combobox", {
      name: "Search models",
    });
    await modelSearch.waitFor({ state: "visible" });
    assert(
      (await activeInfo(page)).cls.includes("kt-chat-pop-input"),
      "search input receives focus when the picker opens",
    );
    await page.keyboard.type("gemini");
    assert.equal(await standard.getByRole("option").count(), 1);
    assert(
      (await standard.getByRole("option").textContent()).includes(
        "Gemini 2.5 Pro",
      ),
    );
    await page.keyboard.press("Enter");
    const geminiTrigger = standard.getByRole("button", {
      name: "Model: Gemini 2.5 Pro, Google",
    });
    await geminiTrigger.waitFor();
    assert.equal(
      (await activeInfo(page)).label,
      "Model: Gemini 2.5 Pro, Google",
    );
    await waitStatus(standard, "Gemini 2.5 Pro selected");

    // Trigger button + Escape closes the context picker and restores focus.
    const addContext = standard.getByRole("button", { name: "Add context" });
    await addContext.click();
    await standard
      .getByRole("combobox", { name: "Search context and knowledge" })
      .waitFor({ state: "visible" });
    await page.keyboard.press("Escape");
    assert.equal(
      await standard
        .getByRole("combobox", { name: "Search context and knowledge" })
        .count(),
      0,
    );
    assert.equal((await activeInfo(page)).label, "Add context");

    // Typing @ opens the context picker inline and inserts a token.
    await standardInput.fill("Check @");
    const contextSearch = standard.getByRole("combobox", {
      name: "Search context and knowledge",
    });
    await contextSearch.waitFor({ state: "visible" });
    await page.waitForFunction(() =>
      document.activeElement?.classList.contains("kt-chat-pop-input"),
    );
    await page.keyboard.type("tokens");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() =>
      Array.from(document.querySelectorAll("textarea")).some(
        (area) =>
          area.labels?.[0]?.textContent === "Standard message" &&
          area.value === "Check @Design tokens ",
      ),
    );
    assert.equal(await standardInput.inputValue(), "Check @Design tokens ");
    assert.equal((await activeInfo(page)).tag, "TEXTAREA");
    await waitStatus(standard, "Design tokens added as context");

    // Voice recording is simulated: insert transcript, then cancel.
    const record = standard.getByRole("button", {
      name: "Record simulated voice message",
    });
    await record.click();
    const voiceGroup = standard.getByRole("group", {
      name: "Simulated voice recording",
    });
    await voiceGroup.waitFor({ state: "visible" });
    assert(
      await standard
        .getByRole("button", { name: "Record simulated voice message" })
        .isDisabled(),
    );
    await standard.getByRole("button", { name: "Insert transcript" }).click();
    assert.equal(await voiceGroup.count(), 0);
    assert(
      (await standardInput.inputValue()).includes(
        "Summarize the open blockers for the Ripple release.",
      ),
    );
    await waitStatus(standard, "Transcript inserted");
    assert(
      !(await standard
        .getByRole("button", { name: "Record simulated voice message" })
        .isDisabled()),
    );
    await standard
      .getByRole("button", { name: "Record simulated voice message" })
      .click();
    await voiceGroup.waitFor({ state: "visible" });
    await standard.getByRole("button", { name: "Cancel recording" }).click();
    assert.equal(await voiceGroup.count(), 0);
    await waitStatus(standard, "Recording cancelled");

    // Fail next → alert → retry → stream → stop.
    await standardInput.fill("Ping");
    const failSwitch = standard.getByRole("switch", { name: "Fail next" });
    await failSwitch.click();
    assert(await failSwitch.isChecked());
    await standardInput.press("Enter");
    const alert = standard.getByRole("alert");
    await alert.waitFor({ state: "visible" });
    assert((await alert.textContent()).includes("Message not sent"));
    assert(
      (await alert.textContent()).includes("Model request failed in preview."),
    );
    assert.equal(await standardInput.inputValue(), "Ping");
    assert.equal(await standard.locator(".kt-chat-log-row").count(), 0);
    await standard.getByRole("button", { name: "Retry" }).click();
    assert.equal(await standard.getByRole("alert").count(), 0);
    assert.equal(await standardInput.inputValue(), "");
    assert(!(await failSwitch.isChecked()));
    const stopButton = standard.getByRole("button", {
      name: "Stop generating",
    });
    await stopButton.waitFor({ state: "visible" });
    await stopButton.click();
    await standard.getByText("Stopped", { exact: true }).waitFor();
    assert.equal(await standard.locator(".kt-chat-log-row").count(), 2);
    assert(
      (
        await standard.locator(".kt-chat-log-row").first().textContent()
      ).includes("Ping"),
    );
    await standard.getByRole("button", { name: "Send message" }).waitFor();
    await waitStatus(standard, "Reply stopped");

    // Dismissing an error clears the alert.
    await failSwitch.click();
    await standardInput.fill("Oops");
    await standardInput.press("Enter");
    await standard.getByRole("alert").waitFor({ state: "visible" });
    await standard.getByRole("button", { name: "Dismiss error" }).click();
    assert.equal(await standard.getByRole("alert").count(), 0);
    await waitStatus(standard, "Error dismissed");
    await failSwitch.click();

    // Disabled disables the whole composer.
    const disabledSwitch = standard.getByRole("switch", { name: "Disabled" });
    await disabledSwitch.click();
    assert(await standardInput.isDisabled());
    assert(
      await standard.getByRole("button", { name: "Attach files" }).isDisabled(),
    );
    assert(
      await standard
        .getByRole("button", { name: "Model: Gemini 2.5 Pro, Google" })
        .isDisabled(),
    );
    assert(
      await standard.getByRole("button", { name: "Send message" }).isDisabled(),
    );
    await disabledSwitch.click();
    assert(!(await standardInput.isDisabled()));

    // Agent tools, count badge and permission note.
    assert.equal(
      await agent.getByRole("button", { name: "Attach files" }).count(),
      1,
    );
    const toolsButton = agent.getByRole("button", {
      name: "Tools and integrations, 2 enabled",
    });
    await toolsButton.click();
    const toolsPanel = agent.getByRole("group", {
      name: "Tools and integrations",
    });
    await toolsPanel.waitFor({ state: "visible" });
    assert((await toolsPanel.textContent()).includes("Tools & integrations"));
    assert(
      (await toolsPanel.textContent()).includes(
        "Local mock · no integrations connect",
      ),
    );
    const web = toolsPanel.getByRole("checkbox", { name: "Web search" });
    const github = toolsPanel.getByRole("checkbox", { name: "GitHub" });
    assert(await web.isChecked());
    assert(!(await github.isChecked()));
    await toolsPanel.getByText("GitHub").click();
    assert(await github.isChecked());
    assert.equal(
      await agent
        .getByRole("button", { name: "Tools and integrations, 3 enabled" })
        .count(),
      1,
    );
    await waitStatus(agent, "GitHub enabled");
    await page.keyboard.press("Escape");
    assert.equal(await toolsPanel.count(), 0);
    assert.equal(
      (await activeInfo(page)).label,
      "Tools and integrations, 3 enabled",
      "Escape closes the tools panel and returns focus to its trigger",
    );
    const permission = agent.getByRole("combobox", {
      name: "Tool permissions",
    });
    await pickOption(page, permission, "Read-only");
    assert.equal(
      (await agent.locator(".kt-chat-perm-note").textContent()).trim(),
      "Read-only: no files or actions change.",
    );
    await waitStatus(agent, "Permissions: Read-only");
    await pickOption(page, permission, "Auto-run safe");
    assert.equal(
      (await agent.locator(".kt-chat-perm-note").textContent()).trim(),
      "Safe tools run automatically.",
    );

    // Minimal and inline variants stay single-row.
    assert.equal(
      await minimal.getByRole("button", { name: "Attach files" }).count(),
      0,
    );
    assert.equal(
      await minimal
        .getByRole("button", { name: "Record simulated voice message" })
        .count(),
      0,
    );
    const minimalInput = minimal.getByLabel("Minimal message");
    await minimalInput.fill("Hi");
    await minimalInput.press("Enter");
    await minimal
      .locator('.kt-chat-log-row[data-role="user"]')
      .filter({ hasText: "Hi" })
      .waitFor();
    const inlineInput = inline.getByLabel("Compact inline message");
    await inlineInput.fill("Reply ok");
    await inline.getByRole("button", { name: "Send message" }).click();
    await inline
      .locator('.kt-chat-log-row[data-role="user"]')
      .filter({ hasText: "Reply ok" })
      .waitFor();

    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("ModelPicker search, keyboard navigation, empty state and outside click", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/model-picker",
      prefs: DARK,
    });
    const picker = demo(page, "model-picker");
    const trigger = picker.getByRole("button", {
      name: "Model: Claude Sonnet 4, Anthropic",
    });
    await trigger.click();
    const search = picker.getByRole("combobox", { name: "Search models" });
    await search.waitFor({ state: "visible" });
    assert((await activeInfo(page)).cls.includes("kt-chat-pop-input"));
    await page.keyboard.type("reasoning");
    assert.equal(await picker.getByRole("option").count(), 1);
    assert(
      (await picker.getByRole("option").textContent()).includes("GPT-5.1"),
    );
    await page.keyboard.press("Enter");
    await picker
      .getByRole("button", { name: "Model: GPT-5.1, OpenAI" })
      .waitFor();
    assert.equal(
      (await picker.locator("[data-selected-model]").textContent()).trim(),
      "GPT-5.1 · OpenAI",
    );
    assert.equal((await activeInfo(page)).label, "Model: GPT-5.1, OpenAI");
    await waitStatus(picker, "GPT-5.1 selected");

    await picker
      .getByRole("button", { name: "Model: GPT-5.1, OpenAI" })
      .click();
    await search.fill("zzz");
    await picker.getByText("No models match “zzz”.").waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await search.count(), 0);
    assert.equal((await activeInfo(page)).label, "Model: GPT-5.1, OpenAI");

    await picker
      .getByRole("button", { name: "Model: GPT-5.1, OpenAI" })
      .click();
    await search.waitFor({ state: "visible" });
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await picker
      .getByRole("button", { name: "Model: Nexus Local 8B, Local" })
      .waitFor();
    await picker
      .getByRole("button", { name: "Model: Nexus Local 8B, Local" })
      .click();
    await page.keyboard.press("Home");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await picker
      .getByRole("button", { name: "Model: Claude Opus 4.1, Anthropic" })
      .waitFor();

    // Outside click closes without stealing focus.
    await picker
      .getByRole("button", { name: "Model: Claude Opus 4.1, Anthropic" })
      .click();
    await search.waitFor({ state: "visible" });
    await page.locator("h1").click();
    assert.equal(await search.count(), 0);
    assert.equal(
      await picker
        .locator('.kt-chat-demo-row[aria-hidden="true"] .kt-provider-ic')
        .count(),
      8,
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("ContextPicker opens, filters, selects by mouse and keyboard and closes with Escape", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/context-picker",
      prefs: DARK,
    });
    const picker = demo(page, "context-picker");
    const trigger = picker.getByRole("button", { name: "Add context" });
    await trigger.click();
    const search = picker.getByRole("combobox", {
      name: "Search context and knowledge",
    });
    await search.waitFor({ state: "visible" });
    assert((await activeInfo(page)).cls.includes("kt-chat-pop-input"));
    await page.keyboard.type("tokens");
    assert.equal(await picker.getByRole("option").count(), 1);
    await picker.getByRole("option", { name: /Design tokens/ }).click();
    assert.equal(await search.count(), 0);
    assert.equal((await activeInfo(page)).label, "Add context");
    await waitStatus(picker, "Design tokens added as context");
    assert(
      await picker.getByText("@Design tokens", { exact: true }).isVisible(),
    );

    await trigger.click();
    await search.waitFor({ state: "visible" });
    await page.keyboard.type("zzz");
    await picker.getByText("No context matches “zzz”.").waitFor();
    await page.keyboard.press("Escape");
    assert.equal(await search.count(), 0);
    assert.equal((await activeInfo(page)).label, "Add context");

    await trigger.click();
    await search.waitFor({ state: "visible" });
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Enter");
    assert.equal(await search.count(), 0);
    await picker.getByText("@Design tokens", { exact: true }).waitFor();

    // Outside click closes the panel.
    await trigger.click();
    await search.waitFor({ state: "visible" });
    await page.locator("h1").click();
    assert.equal(await search.count(), 0);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("VoiceInput demo simulates recording, timer, cancel and transcript insertion", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/voice-input",
      prefs: DARK,
    });
    const voice = demo(page, "voice-input");
    const input = voice.getByLabel("Voice demo message");
    assert(
      (await voice.textContent()).includes(
        "Simulated only — no microphone is used and nothing is recorded.",
      ),
    );
    const record = voice.getByRole("button", {
      name: "Record simulated voice message",
    });
    await record.click();
    const group = voice.getByRole("group", {
      name: "Simulated voice recording",
    });
    await group.waitFor({ state: "visible" });
    assert(await record.isDisabled());
    const time = group.locator(".kt-voice-time");
    assert.equal((await time.textContent()).trim(), "0:00");
    await page.waitForFunction(
      () => document.querySelector(".kt-voice-time")?.textContent !== "0:00",
      undefined,
      { timeout: 3000 },
    );
    assert(
      /^0:0[1-9]$/.test((await time.textContent()).trim()),
      `unexpected timer ${(await time.textContent()).trim()}`,
    );
    await voice.getByRole("button", { name: "Cancel recording" }).click();
    assert.equal(await group.count(), 0);
    assert(!(await record.isDisabled()));
    await waitStatus(voice, "Recording cancelled");

    await record.click();
    await group.waitFor({ state: "visible" });
    await voice.getByRole("button", { name: "Insert transcript" }).click();
    assert.equal(await group.count(), 0);
    assert(
      (await input.inputValue()).includes(
        "Summarize the open blockers for the Ripple release.",
      ),
    );
    await waitStatus(voice, "Transcript inserted");
    await record.click();
    await group.waitFor({ state: "visible" });
    await voice.getByRole("button", { name: "Insert transcript" }).click();
    assert(
      (await input.inputValue()).match(/Ripple release\./g)?.length === 2,
      "inserting appends a second transcript",
    );
    await input.press("Enter");
    assert.equal(await input.inputValue(), "");
    await waitStatus(voice, "Message sent");
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("MessageBubble markdown, copy, edit validation, retry, feedback and branch actions", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/message-bubble",
      prefs: DARK,
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const bubble = demo(page, "message-bubble");
    const user = bubble.locator(".kt-msg.user");
    const assistant = bubble.locator(".kt-msg.assistant");

    assert.equal(
      await assistant.locator(".kt-markdown .kt-codeblock-pre").count(),
      1,
    );
    assert.equal(
      (await assistant.locator(".kt-msg-content strong").textContent()).trim(),
      "Nexus 1.4",
    );
    assert(
      (
        await assistant.locator(".kt-msg-content li code").first().textContent()
      ).includes("deploy/preview"),
    );
    assert(
      (
        await assistant.locator(".kt-msg-content pre code").textContent()
      ).includes("npm run preview -- --project nexus"),
    );
    assert.equal(
      await assistant.locator(".kt-msg-content a").getAttribute("href"),
      "#/components/table",
    );

    // Copy user message.
    await user.getByRole("button", { name: "Copy message" }).click();
    await user.getByRole("button", { name: "Copied" }).waitFor();
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      "Summarize the release blockers for Nexus 1.4.",
    );
    await waitStatus(bubble, "Message copied");

    // Edit: empty validation, save, focus return, Escape cancel.
    await user.getByRole("button", { name: "Edit message" }).click();
    const editArea = user.locator("textarea.kt-chat-textarea");
    await editArea.waitFor({ state: "visible" });
    assert.equal((await activeInfo(page)).tag, "TEXTAREA");
    await editArea.fill("");
    await user.getByRole("button", { name: "Save" }).click();
    const editAlert = user.getByRole("alert");
    assert.equal(
      (await editAlert.textContent()).trim(),
      "Message can’t be empty.",
    );
    assert.equal(await editArea.getAttribute("aria-invalid"), "true");
    await editArea.fill("Updated blockers question");
    await user.getByRole("button", { name: "Save" }).click();
    assert.equal(
      (await user.locator(".kt-msg-content").textContent()).trim(),
      "Updated blockers question",
    );
    await user.getByRole("button", { name: "Edit message" }).waitFor();
    assert(
      (await activeInfo(page)).label === "Edit message",
      "focus returns to Edit after saving",
    );
    await waitStatus(bubble, "Message updated");
    await user.getByRole("button", { name: "Edit message" }).click();
    await editArea.fill("Draft change");
    await editArea.press("Escape");
    await editArea.waitFor({ state: "hidden" });
    assert.equal(await editArea.count(), 0);
    assert.equal(
      (await user.locator(".kt-msg-content").textContent()).trim(),
      "Updated blockers question",
    );
    assert.equal((await activeInfo(page)).label, "Edit message");
    await waitStatus(bubble, "Edit cancelled");

    // Copy assistant message uses the raw plain text.
    await assistant.getByRole("button", { name: "Copy message" }).click();
    await assistant.getByRole("button", { name: "Copied" }).waitFor();
    assert(
      (await page.evaluate(() => navigator.clipboard.readText())).startsWith(
        "Two blockers remain before Nexus 1.4 ships",
      ),
    );

    // Retry shows busy note then Regenerated badge.
    await assistant.getByRole("button", { name: "Regenerate reply" }).click();
    await assistant.getByText("Regenerating…").waitFor({ state: "visible" });
    await waitStatus(bubble, "Regenerating reply");
    await assistant.getByText("Regenerated", { exact: true }).waitFor({
      timeout: 3000,
    });
    assert.equal(await assistant.getByText("Regenerating…").count(), 0);
    await waitStatus(bubble, "Reply regenerated");

    // Feedback toggle.
    const helpful = assistant.getByRole("button", {
      name: "Helpful reply",
      exact: true,
    });
    const notHelpful = assistant.getByRole("button", {
      name: "Not helpful reply",
      exact: true,
    });
    await helpful.click();
    assert.equal(await helpful.getAttribute("aria-pressed"), "true");
    await waitStatus(bubble, "Feedback saved");
    await notHelpful.click();
    assert.equal(await helpful.getAttribute("aria-pressed"), "false");
    assert.equal(await notHelpful.getAttribute("aria-pressed"), "true");
    await notHelpful.click();
    assert.equal(await notHelpful.getAttribute("aria-pressed"), "false");
    await waitStatus(bubble, "Feedback cleared");

    // Branch.
    await assistant
      .getByRole("button", { name: "Branch from this reply" })
      .click();
    assert.equal(
      (await bubble.locator("[data-branch-count]").textContent()).trim(),
      "Branches: 1",
    );
    await waitStatus(bubble, "Branched from this reply");
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("ToolCall disclosure and ToolApproval approve/deny with focus and reset", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/tool-call",
      prefs: DARK,
    });
    const tool = demo(page, "tool-call");
    const details = tool.locator("details.kt-tool-call");
    assert.equal(await details.count(), 2);
    assert(await details.nth(0).evaluate((el) => el.open));
    assert(!(await details.nth(1).evaluate((el) => el.open)));
    const secondSummary = details.nth(1).locator("summary");
    await secondSummary.click();
    assert(await details.nth(1).evaluate((el) => el.open));
    assert(
      await details.nth(1).getByText("Input", { exact: true }).isVisible(),
    );
    assert(
      (await details.nth(1).locator("pre").textContent()).includes(
        "docs/release-notes.md",
      ),
    );
    assert(
      (await details.nth(1).locator(".kt-tool-body p").textContent()).includes(
        "14 lines read",
      ),
    );
    await secondSummary.focus();
    await page.keyboard.press("Enter");
    assert(!(await details.nth(1).evaluate((el) => el.open)));

    const approve = tool.getByRole("button", { name: "Approve" });
    const deny = tool.getByRole("button", { name: "Deny" });
    await approve.click();
    const approvedResult = tool.locator(".kt-approval-result");
    await approvedResult.waitFor({ state: "visible" });
    assert.equal(
      (await approvedResult.textContent()).trim(),
      "Approved · deployment queued",
    );
    assert(
      await page.evaluate(() =>
        document.activeElement?.classList.contains("kt-approval-result"),
      ),
      "approval result receives focus",
    );
    await waitStatus(tool, "Tool approved");
    const reset = tool.getByRole("button", { name: "Reset approval" });
    assert(!(await reset.isDisabled()));
    await reset.click();
    await approve.waitFor({ state: "visible" });
    assert(await reset.isDisabled());
    await waitStatus(tool, "Approval reset");

    await deny.click();
    await approvedResult.waitFor({ state: "visible" });
    assert.equal(
      (await approvedResult.textContent()).trim(),
      "Denied · tool skipped",
    );
    assert(
      await page.evaluate(() =>
        document.activeElement?.classList.contains("kt-approval-result"),
      ),
    );
    await waitStatus(tool, "Tool denied");
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("chat composer preserves draft, file, selection and mounted editor while docking", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/conversation",
      width: 768,
      height: 650,
    });
    page.setDefaultTimeout(4500);
    const replay = demo(page, "chat-replay");
    const editor = replay.getByLabel("Message assistant", { exact: true });
    try {
      const model = replay.getByRole("button", { name: /Model: GPT-5.1/ });
      await model.focus();
      await model.press("Enter");
      const search = page.getByRole("combobox", { name: "Search models" });
      await search.fill("gpt-5.1");
      await search.press("ArrowDown");
      await search.press("Enter");
      const medium = page.getByRole("radio", { name: "Medium" });
      await medium.press("ArrowRight");
      await page.keyboard.press("Enter");
      await replay.getByRole("button", { name: /reasoning High/ }).waitFor();
      const original = await editor.elementHandle();
      const draft = "Prepare a handoff.\n".repeat(12);
      await editor.fill(draft);
      await editor.dispatchEvent("keydown", {
        key: "Enter",
        isComposing: true,
        bubbles: true,
        cancelable: true,
      });
      assert.equal(await editor.inputValue(), draft);
      await replay.locator("input[type=file]").setInputFiles({
        name: "sample.png",
        mimeType: "image/png",
        buffer: Buffer.from(PNG, "base64"),
      });
      await replay.getByRole("button", { name: /Remove sample.png/ }).waitFor();
      await editor.focus();
      await editor.evaluate((el) => el.setSelectionRange(3, 9));
      await replay
        .getByRole("button", { name: /Expand/i })
        .first()
        .click();
      await replay
        .getByRole("button", { name: /Collapse/i })
        .first()
        .waitFor();
      await page.keyboard.press("Escape");
      await replay
        .getByRole("button", { name: /Expand/i })
        .first()
        .waitFor();
      assert.equal(await editor.inputValue(), draft);
      assert.deepEqual(
        await editor.evaluate((el) => [el.selectionStart, el.selectionEnd]),
        [3, 9],
      );
      await editor.press("Enter");
      await replay.locator(".kt-msg.user").waitFor();
      assert(
        await original.evaluate((el) => el.isConnected),
        "editor remounted",
      );
      await replay
        .getByRole("button", { name: "Approve", exact: true })
        .click();
      await replay.getByText(/checklist for release day/).waitFor();
      assert.equal(await replay.locator(".kt-msg.user").count(), 1);
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("model picker inside a short dialog can reach its final option", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/conversation",
      width: 390,
      height: 540,
      prefs: DARK,
    });
    page.setDefaultTimeout(4500);
    try {
      await demo(page, "chat-replay")
        .getByRole("button", { name: "In dialog" })
        .click();
      const dialog = page.getByRole("dialog").first();
      await dialog.getByRole("button", { name: /Model: /i }).click();
      const search = page.getByRole("combobox", { name: "Search models" });
      await search.fill("local");
      const option = page
        .getByRole("option")
        .filter({ hasText: "Nexus Local 8B" })
        .last();
      await option.scrollIntoViewIfNeeded();
      assert(
        await option.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return (
            r.bottom <= innerHeight + 1 &&
            el.contains(
              document.elementFromPoint(r.x + r.width / 2, r.bottom - 3),
            )
          );
        }),
        "last option clipped or covered",
      );
      await option.click();
      await dialog
        .getByRole("button", { name: /Model: Nexus Local/ })
        .waitFor();
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("touch Enter adds a line and explicit Send starts one turn", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/conversation",
      width: 320,
      height: 560,
      hasTouch: true,
    });
    page.setDefaultTimeout(4000);
    try {
      const replay = demo(page, "chat-replay");
      const input = replay.getByLabel("Message assistant", { exact: true });
      await input.fill("Meeting notes");
      await input.press("Enter");
      assert.equal(await input.inputValue(), "Meeting notes\n");
      await replay.getByRole("button", { name: /^Send( message)?$/i }).click();
      await replay.locator(".kt-msg.user").waitFor();
      assert.equal(await replay.locator(".kt-msg.user").count(), 1);
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("reading older text pauses follow until Jump to latest", async () => {
    const { context, page } = await openPage(browser, {
      hash: "components/conversation",
      width: 768,
      height: 650,
    });
    page.setDefaultTimeout(4000);
    try {
      const replay = demo(page, "chat-replay");
      const editor = replay.getByLabel("Message assistant", { exact: true });
      await editor.fill("Prepare a handoff. ".repeat(220));
      await editor.press("Enter");
      const stage = replay.locator(".kt-conv-layout-stage");
      await replay
        .getByRole("button", { name: "Approve", exact: true })
        .waitFor();
      assert(await stage.evaluate((el) => el.scrollTop > 0));
      await replay
        .getByRole("button", { name: "Approve", exact: true })
        .click();
      await stage.evaluate((el) => (el.scrollTop = 0));
      const jump = replay.getByRole("button", { name: "Jump to latest" });
      await jump.waitFor();
      await replay.getByText(/checklist for release day/).waitFor();
      assert.equal(await stage.evaluate((el) => el.scrollTop), 0);
      await jump.click();
      assert(
        await stage.evaluate(
          (el) => el.scrollHeight - el.clientHeight - el.scrollTop < 2,
        ),
      );
    } finally {
      await context.close();
    }
  });

  await test("only the inspector renders tool payloads for the same step", async () => {
    const { createElement } = await import("react");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { ExecutionActivity, ExecutionTrace } =
      await import("@kasitek/design/chat");
    const props = {
      steps: [
        {
          id: "read",
          name: "Read report",
          status: "success",
          defaultOpen: true,
          input: "sample-argument",
          output: "sample-result",
        },
      ],
    };
    const markup = (component) =>
      renderToStaticMarkup(createElement(component, props));
    assert.doesNotMatch(
      markup(ExecutionActivity),
      /sample-argument|sample-result/,
    );
    assert.match(markup(ExecutionTrace), /sample-argument.*sample-result/s);
  });

  await test("automatic chat shows only the activity and approvals a turn needs", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/conversation",
    });
    const replay = demo(page, "chat-replay");
    const editor = replay.getByLabel("Message assistant", { exact: true });
    page.setDefaultTimeout(5500);
    try {
      await editor.fill("Hi");
      await editor.press("Enter");
      await replay.getByText(/review the reports\?/).waitFor();
      await replay.getByRole("button", { name: "Send message", exact: true }).waitFor();
      assert.equal(await replay.locator(".kt-exec-activity").count(), 0);
      await editor.fill("Summarize the reports");
      await editor.press("Enter");
      await replay.getByText(/remaining task is the handoff/).waitFor();
      await replay.getByRole("button", { name: "Send message", exact: true }).waitFor();
      assert.equal(await replay.locator(".kt-approval").count(), 0);
      const summary = replay.getByText("Reviewed 3 reports", { exact: true });
      await summary.click();
      const activity = replay.locator(".kt-exec-activity");
      assert.deepEqual(
        await activity.locator(".kt-exec-step-name").allTextContents(),
        ["Read engineering report", "Read QA report", "Read operations report"],
      );
      assert.equal(
        await activity.locator("pre,button,.kt-exec-step-label").count(),
        0,
      );
      await editor.fill("Prepare a handoff");
      await editor.press("Enter");
      await replay
        .getByRole("button", { name: "Approve", exact: true })
        .waitFor();
      assert.equal(await replay.locator(".kt-approval").count(), 1);
      assert.equal(
        await replay.locator('[data-status="awaiting-approval"]').count(),
        0,
      );
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("chat replay keeps one turn through approval, failure and interruption", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/conversation",
      prefs: DARK,
    });
    const replay = demo(page, "chat-replay");
    const editor = replay.getByRole("textbox", { name: "Message assistant" });
    const button = (name) => replay.getByRole("button", { name, exact: true });
    page.setDefaultTimeout(5500);
    try {
      await editor.fill("Prepare a handoff");
      await editor.press("Shift+Enter");
      await editor.press("End");
      await editor.press("Enter");
      await button("Deny").click();
      await replay.getByText(/No note was created/).waitFor();
      assert.equal(await replay.locator(".kt-msg.user").count(), 1);
      await replay.getByLabel("Scenario").selectOption("failure");
      await editor.fill("Second request");
      await editor.press("Enter");
      await button("Retry").click();
      await button("Approve").click();
      await replay.getByText(/checklist for release day/).waitFor();
      await replay.getByLabel("Scenario").selectOption("interrupted");
      await editor.fill("Third request");
      await editor.press("Enter");
      await button("Resume").click();
      await replay
        .getByText(/checklist for release day/)
        .nth(1)
        .waitFor();
      assert.equal(await replay.locator(".kt-msg.user").count(), 3);
      assert.equal(await replay.locator(".kt-msg.assistant").count(), 3);
      await button("Reset").click();
      await replay.getByText("What can I help with?").waitFor();
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("Conversation branches, approvals, feedback, copy, retry and edit stay controlled", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "components/conversation",
      prefs: DARK,
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const thread = demo(page, "conversation");
    const branchSelect = thread.getByLabel("Conversation branch");
    const user = thread.locator(".kt-msg.user");
    const assistant = thread.locator(".kt-msg.assistant");

    assert.equal(await branchSelect.innerText(), "main");
    assert.equal(await thread.locator(".kt-msg").count(), 2);
    assert.equal(await assistant.locator(".kt-activity-step").count(), 2);
    assert.equal(
      await assistant.getByRole("button", { name: "Approve" }).count(),
      1,
    );

    // Branch from the assistant reply first (approval pending in both).
    await assistant
      .getByRole("button", { name: "Branch from this reply" })
      .click();
    assert.equal(await branchSelect.innerText(), "Branch 1");
    await branchSelect.click();
    assert.deepEqual(
      await page.getByRole("listbox").getByRole("option").allInnerTexts(),
      ["main", "Branch 1"],
    );
    await page.keyboard.press("Escape");
    await waitStatus(thread, "Branched to Branch 1");
    assert.equal(await thread.locator(".kt-msg").count(), 2);

    // Approve only in main, then verify branch isolation.
    await pickOption(page, branchSelect, "main");
    await waitStatus(thread, "Switched to main");
    await thread.getByRole("button", { name: "Approve" }).click();
    const result = thread.locator(".kt-approval-result");
    await result.waitFor({ state: "visible" });
    assert.equal(
      (await result.textContent()).trim(),
      "Approved · deployment queued",
    );
    assert(
      await page.evaluate(() =>
        document.activeElement?.classList.contains("kt-approval-result"),
      ),
    );
    await waitStatus(thread, "Tool approved");
    await pickOption(page, branchSelect, "Branch 1");
    await waitStatus(thread, "Switched to Branch 1");
    assert.equal(
      await thread.getByRole("button", { name: "Approve" }).count(),
      1,
    );
    assert.equal(await thread.locator(".kt-approval-result").count(), 0);
    await pickOption(page, branchSelect, "main");
    await waitStatus(thread, "Switched to main");
    assert(
      (await thread.locator(".kt-approval-result").textContent()).trim() ===
        "Approved · deployment queued",
    );

    // Feedback toggle in main.
    const helpful = thread.locator(".kt-msg.assistant").getByRole("button", {
      name: "Helpful reply",
      exact: true,
    });
    await helpful.click();
    assert.equal(await helpful.getAttribute("aria-pressed"), "true");
    await waitStatus(thread, "Feedback saved");

    // Copy assistant message.
    await thread
      .locator(".kt-msg.assistant")
      .getByRole("button", { name: "Copy message" })
      .click();
    await thread
      .locator(".kt-msg.assistant")
      .getByRole("button", { name: "Copied" })
      .waitFor();
    assert(
      (await page.evaluate(() => navigator.clipboard.readText())).startsWith(
        "Two blockers remain before Nexus 1.4 ships",
      ),
    );
    await waitStatus(thread, "Message copied");

    // Retry / regenerate.
    await thread
      .locator(".kt-msg.assistant")
      .getByRole("button", { name: "Regenerate reply" })
      .click();
    await thread.getByText("Regenerating…").waitFor({ state: "visible" });
    await waitStatus(thread, "Regenerating reply");
    await thread
      .locator(".kt-msg.assistant")
      .getByText("Regenerated", { exact: true })
      .waitFor({ timeout: 3000 });
    await waitStatus(thread, "Reply regenerated");

    // Edit user message with validation and Escape cancel.
    await thread
      .locator(".kt-msg.user")
      .getByRole("button", { name: "Edit message" })
      .click();
    const editArea = thread.locator(".kt-msg.user textarea.kt-chat-textarea");
    await editArea.waitFor({ state: "visible" });
    assert((await activeInfo(page)).tag === "TEXTAREA");
    await editArea.fill("   ");
    await thread.getByRole("button", { name: "Save" }).click();
    assert.equal(
      (await thread.getByRole("alert").textContent()).trim(),
      "Message can’t be empty.",
    );
    await editArea.fill("Updated blockers question");
    await thread.getByRole("button", { name: "Save" }).click();
    assert.equal(
      (
        await thread.locator(".kt-msg.user .kt-msg-content").textContent()
      ).trim(),
      "Updated blockers question",
    );
    assert.equal((await activeInfo(page)).label, "Edit message");
    await waitStatus(thread, "Message updated");

    const activity = assistant.locator("details.kt-activity-group");
    assert(!(await activity.evaluate((el) => el.open)));
    await activity.locator("summary").click();
    await activity.getByText("Read docs/release-notes.md").waitFor();
    assert.equal(await activity.locator("pre").count(), 0);
    await activity.locator("summary").click();

    // Branch 1 keeps the original user text and no regenerated badge.
    await pickOption(page, branchSelect, "Branch 1");
    await waitStatus(thread, "Switched to Branch 1");
    assert.equal(
      (
        await thread.locator(".kt-msg.user .kt-msg-content").textContent()
      ).trim(),
      "Summarize the release blockers for Nexus 1.4.",
    );
    assert.equal(
      await thread
        .locator(".kt-msg.assistant .kt-badge")
        .filter({ hasText: "Regenerated" })
        .count(),
      0,
    );
    await pickOption(page, branchSelect, "main");
    await waitStatus(thread, "Switched to main");
    assert.equal(
      (
        await thread.locator(".kt-msg.user .kt-msg-content").textContent()
      ).trim(),
      "Updated blockers question",
    );
    assert.equal(
      await thread
        .locator(".kt-msg.assistant")
        .getByText("Regenerated", { exact: true })
        .count(),
      1,
    );
    assert.deepEqual(problems, []);
    await context.close();
  });
  await test("narrow enlarged composer labels, tools panel and voice focus stay usable", async () => {
    const { context, page, problems } = await openPage(browser, {
      width: 320,
      height: 900,
      hash: "components/conversation-composer",
      prefs: {
        ...DARK,
        mode: "light",
        density: "compact",
        uiSize: 18,
        contentSize: 20,
        codeSize: 16,
      },
    });
    const standard = demo(page, "standard");
    const agent = demo(page, "agent");

    const modelName = standard.locator(".kt-chat-model-name");
    assert(
      await modelName.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      "model name should not truncate at 320px enlarged text",
    );
    const attachmentNames = await standard
      .locator(".kt-file-copy b")
      .evaluateAll((items) =>
        items.map((el) => ({
          text: el.textContent,
          clipped: el.scrollWidth > el.clientWidth + 1,
        })),
      );
    assert.deepEqual(
      attachmentNames.filter((item) => item.clipped),
      [],
      "attachment names stay readable at 320px enlarged text",
    );

    const permission = agent.getByRole("combobox", {
      name: "Tool permissions",
    });
    const permValue = agent.locator(".kt-chat-perm-select .kt-select-value");
    assert.equal((await permValue.textContent()).trim(), "Ask first");
    assert(
      await permValue.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      "Ask first permission label is not clipped",
    );
    await pickOption(page, permission, "Auto-run safe");
    await page.waitForFunction(
      () =>
        document
          .querySelector(
            '[data-demo="agent"] .kt-chat-perm-select .kt-select-value',
          )
          ?.textContent?.trim() === "Auto-run safe",
    );
    assert(
      await permValue.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      "Auto-run safe permission label is not clipped",
    );

    const toolsButton = agent.getByRole("button", {
      name: /Tools and integrations/,
    });
    await toolsButton.click();
    const toolsPanel = agent.getByRole("group", {
      name: "Tools and integrations",
    });
    await toolsPanel.waitFor({ state: "visible" });
    const controls = await toolsButton.getAttribute("aria-controls");
    assert(controls, "tools trigger references its panel");
    assert.equal(await toolsPanel.getAttribute("id"), controls);
    await page.keyboard.press("Escape");
    assert.equal(await toolsPanel.count(), 0);

    const mic = standard.getByRole("button", {
      name: "Record simulated voice message",
    });
    await mic.focus();
    await page.keyboard.press("Enter");
    const voiceGroup = standard.getByRole("group", {
      name: "Simulated voice recording",
    });
    await voiceGroup.waitFor({ state: "visible" });
    assert(
      await page.evaluate(() =>
        document.activeElement?.classList.contains("kt-voice"),
      ),
      "starting a recording moves focus to the recording group",
    );
    assert.notEqual(
      await voiceGroup.evaluate((el) => getComputedStyle(el).outlineStyle),
      "none",
      "the focused recording group keeps a visible focus ring",
    );
    await page.keyboard.press("Tab");
    assert.equal((await activeInfo(page)).label, "Cancel recording");
    await page.keyboard.press("Tab");
    assert.equal((await activeInfo(page)).label, "Insert transcript");
    await page.keyboard.press("Enter");
    await page.waitForFunction(
      () => !document.querySelector('[data-demo="standard"] .kt-voice'),
    );
    assert.equal(
      (await activeInfo(page)).tag,
      "TEXTAREA",
      "inserting a transcript returns focus to the message input",
    );
    await mic.focus();
    await page.keyboard.press("Enter");
    await voiceGroup.waitFor({ state: "visible" });
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await page.waitForFunction(
      () => !document.querySelector('[data-demo="standard"] .kt-voice'),
    );
    assert.equal(
      (await activeInfo(page)).label,
      "Record simulated voice message",
      "cancelling a recording returns focus to the microphone button",
    );

    const failSwitch = standard.getByRole("switch", { name: "Fail next" });
    await failSwitch.click();
    const input = standard.getByLabel("Standard message");
    await input.fill("Oops");
    await input.press("Enter");
    await standard.getByRole("alert").waitFor({ state: "visible" });
    const dismiss = standard.getByRole("button", { name: "Dismiss error" });
    await dismiss.focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(
      () => !document.querySelector('[data-demo="standard"] [role="alert"]'),
    );
    assert.equal(
      (await activeInfo(page)).tag,
      "TEXTAREA",
      "dismissing an error returns focus to the message input",
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("conversation tool calls wrap by item at 320px enlarged text", async () => {
    const { context, page, problems } = await openPage(browser, {
      width: 320,
      height: 900,
      hash: "components/conversation",
      prefs: {
        ...DARK,
        mode: "light",
        density: "compact",
        uiSize: 18,
        contentSize: 20,
        codeSize: 16,
      },
    });
    const thread = demo(page, "conversation");
    await thread.locator(".kt-activity-group-summary").click();
    const names = thread.locator(".kt-activity-step .kt-exec-step-name");
    assert.equal(await names.count(), 2);
    for (const name of await names.all()) {
      assert(
        await name.evaluate(
          (el) => el.clientWidth > 0 && el.scrollWidth <= el.clientWidth + 1,
        ),
      );
    }
    const metrics = await pageMetrics(page);
    assert.equal(metrics.overflow, 0);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("ExecutionTrace narrow layout, token status colours and live error expansion", async () => {
    const { context, page, problems } = await openPage(browser, {
      width: 320,
      height: 900,
      hash: "components/execution-trace",
      prefs: {
        ...DARK,
        mode: "light",
        density: "compact",
        uiSize: 18,
        contentSize: 20,
        codeSize: 16,
      },
    });
    const demoRoot = demo(page, "execution-trace");
    const trace = demoRoot.locator(".kt-exec-trace");
    const firstStep = trace.locator(".kt-exec-step").first();
    const copy = firstStep.locator(".kt-exec-step-copy");
    const copyBox = await copy.boundingBox();
    assert(
      copyBox.width >= 180,
      `expected readable step copy width, got ${copyBox.width}`,
    );
    const description = firstStep.locator(".kt-exec-step-desc");
    const descriptionBox = await description.boundingBox();
    const descriptionLine = await description.evaluate((el) =>
      parseFloat(getComputedStyle(el).lineHeight),
    );
    assert(
      descriptionBox.height <= descriptionLine * 3.5,
      `step description collapsed into a narrow column: ${descriptionBox.height}px`,
    );
    const metaBox = await firstStep.locator(".kt-exec-step-meta").boundingBox();
    assert(
      metaBox.y >= copyBox.y + copyBox.height - 1,
      "step meta stacks under the copy at narrow widths",
    );

    await demoRoot.getByRole("switch", { name: "Live updates" }).click();
    const tokenColor = await trace.evaluate((el) => {
      const probe = document.createElement("span");
      probe.style.color = "var(--kt-info)";
      el.appendChild(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    });
    assert.equal(
      await trace
        .locator(".kt-exec-live")
        .evaluate((el) => getComputedStyle(el).color),
      tokenColor,
      "live badge uses the info token colour",
    );
    const warningColor = await trace.evaluate((el) => {
      const probe = document.createElement("span");
      probe.style.color = "var(--kt-warning)";
      el.appendChild(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    });
    assert.equal(
      await trace
        .locator('.kt-exec-log-row[data-level="warning"] .kt-exec-log-level')
        .first()
        .evaluate((el) => getComputedStyle(el).color),
      warningColor,
      "warning log level uses the warning token colour",
    );

    const judge = trace.locator('.kt-exec-step[data-step-id="judge"]');
    const toggle = judge.locator(".kt-exec-step-toggle");
    assert.equal(await toggle.getAttribute("aria-expanded"), "true");
    await toggle.click();
    assert.equal(await toggle.getAttribute("aria-expanded"), "false");
    await judge.getByRole("button", { name: "Retry Call judge model" }).click();
    await page.waitForFunction(
      () =>
        document
          .querySelector('.kt-exec-step[data-step-id="judge"]')
          ?.getAttribute("data-status") === "success",
      undefined,
      { timeout: 4000 },
    );
    assert.equal(await toggle.getAttribute("aria-expanded"), "false");
    await demoRoot.getByRole("button", { name: "Replay failed call" }).click();
    await page.waitForFunction(
      () =>
        document
          .querySelector('.kt-exec-step[data-step-id="judge"]')
          ?.getAttribute("data-status") === "error",
    );
    await page.waitForFunction(
      () =>
        document
          .querySelector(
            '.kt-exec-step[data-step-id="judge"] .kt-exec-step-toggle',
          )
          ?.getAttribute("aria-expanded") === "true",
      undefined,
      { timeout: 2000 },
    );
    assert.equal(
      await toggle.getAttribute("aria-expanded"),
      "true",
      "a newly failed step expands its error details",
    );
    assert(await judge.locator(".kt-exec-step-body").isVisible());
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("ChatComposer auto-grows and stays inside 320px enlarged text", async () => {
    const { context, page, problems } = await openPage(browser, {
      width: 320,
      height: 900,
      hash: "components/chat",
      prefs: {
        ...DARK,
        mode: "light",
        density: "compact",
        uiSize: 18,
        contentSize: 20,
        codeSize: 16,
      },
    });
    await page.waitForFunction(
      () => document.querySelector("h1")?.textContent === "ChatComposer",
    );
    const composer = page.locator(".kt-composer textarea");
    const before = await composer.evaluate(
      (el) => el.getBoundingClientRect().height,
    );
    await composer.fill("Line one\nLine two\nLine three\nLine four");
    const after = await composer.evaluate(
      (el) => el.getBoundingClientRect().height,
    );
    assert(after > before, "ChatComposer grows with multiple lines");
    const metrics = await pageMetrics(page);
    assert.equal(metrics.overflow, 0);
    assert.deepEqual(metrics.unreachable, []);
    assert.deepEqual(metrics.unnamed, []);
    assert.deepEqual(problems, []);
    await context.close();
  });
} finally {
  await browser.close();
}

const passed = results.filter(Boolean).length;
console.log(`\n[conversation] ${passed}/${results.length} checks passed`);
if (passed !== results.length) process.exit(1);

// Exercises the Onboarding and Team management page templates in the built
// hub: workspace setup, invite collection, member search and filtering, role
// changes, invite dialog, removal confirmation and responsive layouts down to
// 320 px in dark and light previews.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// Point KT_PEOPLE_TEMPLATES_SITE at an isolated build (with the Onboarding and
// Team management tabs wired) to verify these templates without touching a
// shared dist.
const siteFile = process.env.KT_PEOPLE_TEMPLATES_SITE
  ? resolve(process.env.KT_PEOPLE_TEMPLATES_SITE)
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
const DARK_CANVAS = "rgb(28, 28, 31)";
const LIGHT_CANVAS = "rgb(255, 255, 255)";

const templateTabs = [
  { id: "onboarding", name: "Onboarding" },
  { id: "team", name: "Team management" },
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
  { width = 1320, height = 960, prefs = DARK, colorScheme, permissions } = {},
) {
  const context = await browser.newContext({
    viewport: { width, height },
    colorScheme,
    permissions,
  });
  const page = await context.newPage();
  const problems = [];
  track(page, `${width}/people-templates`, problems);
  if (prefs !== undefined) {
    await page.addInitScript(
      ([key, value]) => {
        if (sessionStorage.getItem("kt-templates-seeded")) return;
        localStorage.setItem(key, JSON.stringify(value));
        sessionStorage.setItem("kt-templates-seeded", "1");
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

function panel(page) {
  return page.locator(".tpl-tabs > .kt-tabpanel:not([hidden])");
}

async function openTemplate(page, name) {
  const entry = templateTabs.find((item) => item.name === name);
  assert(entry, `unknown template ${name}`);
  await page
    .locator(".tpl-tabs > .kt-tablist > .kt-tab")
    .filter({ hasText: name })
    .click();
  await page.waitForFunction(
    (id) =>
      document.querySelector(
        `.tpl-tabs > .kt-tabpanel:not([hidden]) .tpl-panel[data-template="${id}"]`,
      ) !== null,
    entry.id,
  );
  await page.waitForTimeout(140);
  return panel(page);
}

async function pickOption(page, trigger, option) {
  await trigger.click();
  await page.getByRole("option", { name: option, exact: true }).first().click();
  await page.waitForFunction(() => !document.querySelector('[role="listbox"]'));
}

async function expectHeading(
  page,
  view,
  selector,
  text,
  { focus = true } = {},
) {
  await page.waitForFunction(
    ({ selector: query, expected, requireFocus }) => {
      const root = document.querySelector(
        ".tpl-tabs > .kt-tabpanel:not([hidden])",
      );
      if (!root) return false;
      const matches = root.querySelectorAll(query);
      if (matches.length !== 1) return false;
      const heading = matches[0];
      if (heading.textContent?.trim() !== expected) return false;
      return !requireFocus || document.activeElement === heading;
    },
    { selector, expected: text, requireFocus: focus },
  );
  const target = view.locator(selector);
  assert.equal(await target.count(), 1, `expected one heading for "${text}"`);
  assert.equal((await target.textContent()).trim(), text);
  if (focus) {
    assert.equal(
      await target.evaluate((el) => el === document.activeElement),
      true,
      `focus should move to "${text}"`,
    );
  }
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
    const visiblePanel = document.querySelector(
      ".tpl-tabs > .kt-tabpanel:not([hidden])",
    );
    const frame = visiblePanel?.querySelector(".tpl-frame");
    const provider = visiblePanel?.querySelector(".tpl-provider");
    return {
      overflow: document.documentElement.scrollWidth - width,
      unreachable,
      unnamed,
      headingFits: !heading || heading.right <= width + 0.5,
      frameOverflow: frame ? frame.scrollWidth - frame.clientWidth : 0,
      minFont: (() => {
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
            el.closest(".visually-hidden, .kt-visually-hidden, .kt-sr") ||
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
      })(),
      frame: frame
        ? {
            width: Math.round(frame.getBoundingClientRect().width * 10) / 10,
            data: { ...frame.dataset },
            providerData: provider ? { ...provider.dataset } : null,
            providerBg: provider
              ? getComputedStyle(provider).backgroundColor
              : null,
          }
        : null,
    };
  });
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
  await test("people-templates.css is scoped to .pt-* with no raw colours, token overrides or library selector overrides", async () => {
    const css = readFileSync(
      resolve(root, "apps/site/src/people-templates.css"),
      "utf8",
    );
    assert(!/@import\b/.test(css), "must not use @import");
    assert(!/:root\b/.test(css), "must not declare :root rules");
    assert(
      !/(^|[;{\s])--kt-[a-z0-9-]+\s*:/i.test(css),
      "must not redefine --kt-* tokens",
    );
    assert(
      !/#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|hwb|oklch|oklab|lab|lch)\s*\(/i.test(
        css,
      ),
      "must not contain raw colour literals",
    );
    const selectors = scopedSelectors(css);
    assert(selectors.length > 50, `expected rules, found ${selectors.length}`);
    const leaks = selectors.filter(
      (selector) =>
        !selector.trim().startsWith(".pt-") || selector.includes(".kt-"),
    );
    assert.deepEqual(
      leaks,
      [],
      "every selector must start with .pt- and avoid .kt-* internals",
    );
    assert(
      selectors.some((selector) => selector.includes(".pt-onboarding")) &&
        selectors.some((selector) => selector.includes(".pt-team")),
      "both template roots should be styled",
    );
    assert(/@container\s+tplvp/.test(css), "container queries should exist");
  });

  await test("onboarding validates workspace details, collects invites and finishes with a summary", async () => {
    const { context, page, problems } = await openPage(browser);
    try {
      const view = await openTemplate(page, "Onboarding");
      assert.equal(
        await view.locator(".tpl-panel").getAttribute("data-template"),
        "onboarding",
      );
      assert.equal(
        await view.locator(".tpl-frame").getAttribute("data-template"),
        "onboarding",
      );
      const app = view.locator(".pt-onboarding");
      assert.equal(await app.count(), 1);

      await expectHeading(
        page,
        view,
        ".pt-onboarding h2",
        "Set up your workspace",
        { focus: false },
      );
      assert.equal(await view.locator(".pt-onboarding h2").count(), 1);
      assert.match(await view.locator(".pt-brand-copy").innerText(), /Nexus/);
      assert.match(
        await view.locator(".pt-brand-copy").innerText(),
        /Workspace setup/,
      );
      assert.equal(
        (await view.locator(".pt-step-count").textContent()).trim(),
        "Step 1 of 2",
      );
      const steps = view.locator(".pt-steps .pt-step");
      assert.equal(await steps.count(), 2);
      assert.equal(
        (await view.locator('.pt-steps [aria-current="step"]').innerText())
          .replace(/\s+/g, " ")
          .trim(),
        "1 Workspace",
      );

      const name = view.getByLabel("Workspace name", { exact: true });
      const address = view.getByLabel("Workspace address", { exact: true });
      assert.equal(await name.inputValue(), "Northstar Labs");
      assert.equal(await address.inputValue(), "northstar-labs");
      assert.match(
        (await view.locator(".pt-url-preview").innerText()).replace(/\s+/g, ""),
        /nexus\.example\/northstar-labs/,
      );

      // Required fields and address rules.
      await name.fill("");
      await address.fill("");
      await view.getByRole("button", { name: "Continue to invites" }).click();
      let errors = await view
        .locator(".pt-onboarding .kt-error")
        .allInnerTexts();
      assert(errors.includes("Enter a workspace name."));
      assert(errors.includes("Enter a workspace address."));
      await expectHeading(
        page,
        view,
        ".pt-onboarding h2",
        "Set up your workspace",
        { focus: false },
      );

      // The address follows the name until edited directly.
      await name.fill("KasiTek Studio");
      assert.equal(await address.inputValue(), "kasitek-studio");
      assert.match(
        (await view.locator(".pt-url-preview").innerText()).replace(/\s+/g, ""),
        /nexus\.example\/kasitek-studio/,
      );

      await address.fill("Bad Slug!");
      await view.getByRole("button", { name: "Continue to invites" }).click();
      errors = await view.locator(".pt-onboarding .kt-error").allInnerTexts();
      assert.deepEqual(errors, [
        "Use 3 to 32 lowercase letters, numbers and hyphens.",
      ]);
      await address.fill("admin");
      await view.getByRole("button", { name: "Continue to invites" }).click();
      assert.deepEqual(
        await view.locator(".pt-onboarding .kt-error").allInnerTexts(),
        ["That address is reserved."],
      );

      await address.fill("studio");
      assert.match(
        (await view.locator(".pt-url-preview").innerText()).replace(/\s+/g, ""),
        /nexus\.example\/studio/,
      );
      await pickOption(
        page,
        view.getByRole("combobox", { name: "Data region" }),
        "Europe (Frankfurt)",
      );
      assert.match(
        await view.getByRole("combobox", { name: "Data region" }).innerText(),
        /Europe \(Frankfurt\)/,
      );

      await view.getByRole("button", { name: "Continue to invites" }).click();
      await expectHeading(page, view, ".pt-onboarding h2", "Invite your team");
      assert.equal(await view.locator(".pt-onboarding h2").count(), 1);
      assert.equal(
        (await view.locator(".pt-step-count").textContent()).trim(),
        "Step 2 of 2",
      );
      assert.equal(
        (await view.locator('.pt-steps [aria-current="step"]').innerText())
          .replace(/\s+/g, " ")
          .trim(),
        "2 Invites",
      );
      assert.equal(
        await view.locator('.pt-step[data-state="done"]').count(),
        1,
      );

      // Invite validation, singular/plural labels and removal.
      const inviteList = view.getByRole("list", { name: "Invites" });
      assert.equal(await inviteList.count(), 0);
      assert.match(
        await view.locator(".pt-invite-empty").innerText(),
        /No invites yet/,
      );
      assert.equal(
        await view.getByRole("button", { name: "Finish setup" }).count(),
        1,
      );
      await view.getByRole("button", { name: "Add invite" }).click();
      assert.deepEqual(
        await view.locator(".pt-onboarding .kt-error").allInnerTexts(),
        ["Enter a valid work email."],
      );
      const inviteEmail = view.getByLabel("Email address", { exact: true });
      await inviteEmail.fill("not-an-email");
      await view.getByRole("button", { name: "Add invite" }).click();
      assert.deepEqual(
        await view.locator(".pt-onboarding .kt-error").allInnerTexts(),
        ["Enter a valid work email."],
      );

      await inviteEmail.fill("naledi@northstar.example");
      await view.getByRole("button", { name: "Add invite" }).click();
      assert.equal(await inviteEmail.inputValue(), "");
      assert.equal(await inviteList.locator(".pt-invite-item").count(), 1);
      assert.match(
        await inviteList.locator(".pt-invite-item").innerText(),
        /naledi@northstar\.example[\s\S]*Member/,
      );
      assert.equal(
        (await view.locator(".pt-feedback").innerText()).trim(),
        "Added naledi@northstar.example as Member.",
      );
      assert.equal(
        await view.getByRole("button", { name: "Send 1 invite" }).count(),
        1,
      );

      await inviteEmail.fill("tomas@northstar.example");
      await pickOption(
        page,
        view.getByRole("combobox", { name: "Role", exact: true }),
        "Admin",
      );
      await view.getByRole("button", { name: "Add invite" }).click();
      assert.equal(await inviteList.locator(".pt-invite-item").count(), 2);
      assert.match(
        await inviteList.locator(".pt-invite-item").nth(1).innerText(),
        /tomas@northstar\.example[\s\S]*Admin/,
      );
      assert.equal(
        await view.getByRole("button", { name: "Send 2 invites" }).count(),
        1,
      );

      await inviteEmail.fill("tomas@northstar.example");
      await view.getByRole("button", { name: "Add invite" }).click();
      assert.deepEqual(
        await view.locator(".pt-onboarding .kt-error").allInnerTexts(),
        ["This email is already on the invite list."],
      );
      assert.equal(await inviteList.locator(".pt-invite-item").count(), 2);

      await view
        .getByRole("button", {
          name: "Remove invite for naledi@northstar.example",
        })
        .click();
      assert.equal(await inviteList.locator(".pt-invite-item").count(), 1);
      assert.equal(
        await view
          .getByLabel("Email address", { exact: true })
          .evaluate((el) => el === document.activeElement),
        true,
        "removing an invite should return focus to the email field",
      );
      assert.equal(
        await view.getByRole("button", { name: "Send 1 invite" }).count(),
        1,
      );
      assert.match(
        await view.locator(".pt-feedback").innerText(),
        /Removed naledi/,
      );

      // Back keeps workspace details and queued invites.
      await view.getByRole("button", { name: "Back" }).click();
      await expectHeading(
        page,
        view,
        ".pt-onboarding h2",
        "Set up your workspace",
      );
      assert.equal(await name.inputValue(), "KasiTek Studio");
      assert.equal(await address.inputValue(), "studio");
      assert.match(
        await view.getByRole("combobox", { name: "Data region" }).innerText(),
        /Europe \(Frankfurt\)/,
      );
      await view.getByRole("button", { name: "Continue to invites" }).click();
      await expectHeading(page, view, ".pt-onboarding h2", "Invite your team");
      assert.equal(await inviteList.locator(".pt-invite-item").count(), 1);
      assert.match(
        await inviteList.locator(".pt-invite-item").innerText(),
        /tomas@northstar\.example[\s\S]*Admin/,
      );

      // Finish with a loading state and a focused summary.
      const finish = view.getByRole("button", { name: "Send 1 invite" });
      await finish.click();
      assert.equal(await finish.getAttribute("aria-busy"), "true");
      await expectHeading(
        page,
        view,
        ".pt-onboarding h2",
        "KasiTek Studio is ready",
      );
      assert.equal(await view.locator(".pt-onboarding h2").count(), 1);
      assert.equal(await view.locator(".pt-step-count").count(), 0);
      assert.match(await view.locator(".pt-onboard-bar").innerText(), /Ready/);
      const summary = await view
        .locator(".pt-summary > div")
        .evaluateAll((rows) =>
          rows.map((row) => [
            row.querySelector("dt")?.textContent?.trim(),
            row.querySelector("dd")?.textContent?.trim(),
          ]),
        );
      assert.deepEqual(summary, [
        ["Workspace", "KasiTek Studio"],
        ["Address", "nexus.example/studio"],
        ["Data region", "Europe (Frankfurt)"],
        ["Invites", "1 invite queued"],
      ]);

      await view.getByRole("button", { name: "Open workspace" }).click();
      await view
        .getByRole("status")
        .filter({ hasText: "Opened KasiTek Studio in preview." })
        .waitFor();

      // Start over.
      await view
        .getByRole("button", { name: "Set up another workspace" })
        .click();
      await expectHeading(
        page,
        view,
        ".pt-onboarding h2",
        "Set up your workspace",
      );
      assert.equal(await name.inputValue(), "Northstar Labs");
      assert.equal(await address.inputValue(), "northstar-labs");
      assert.equal(
        (await view.locator(".pt-step-count").textContent()).trim(),
        "Step 1 of 2",
      );
      await view.getByRole("button", { name: "Continue to invites" }).click();
      await expectHeading(page, view, ".pt-onboarding h2", "Invite your team");
      assert.match(
        await view.locator(".pt-invite-empty").innerText(),
        /No invites yet/,
      );
      assert.equal(
        await view.getByRole("button", { name: "Finish setup" }).count(),
        1,
      );
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("team management searches, filters, changes roles, invites and confirms removals", async () => {
    const { context, page, problems } = await openPage(browser);
    try {
      const view = await openTemplate(page, "Team management");
      assert.equal(
        await view.locator(".tpl-panel").getAttribute("data-template"),
        "team",
      );
      assert.equal(
        await view.locator(".tpl-frame").getAttribute("data-template"),
        "team",
      );
      const app = view.locator(".pt-team");
      assert.equal(await app.count(), 1);

      await expectHeading(page, view, ".pt-team-intro h2", "Team", {
        focus: false,
      });
      assert.equal(await view.locator(".pt-team-intro h2").count(), 1);
      assert.match(
        (await view.locator(".pt-team-brand").innerText()).replace(/\s+/g, " "),
        /Northstar Labs \/ Team/,
      );
      assert.equal(await view.locator(".pt-team-brand svg").count(), 1);
      assert.equal(
        (await view.locator(".pt-team-intro .pt-muted").textContent()).trim(),
        "Northstar Labs · 7 members · 1 pending invite",
      );

      const memberRows = view.locator(".pt-member-list .pt-member");
      assert.equal(await memberRows.count(), 7);
      assert.match(
        (await memberRows.first().innerText()).replace(/\s+/g, " "),
        /Alex Mokoena Owner alex@northstar\.example Admin/,
      );
      assert.equal(
        await view.locator(".pt-member-actions .pt-role-select").count(),
        6,
      );
      assert.equal(
        await view.getByRole("button", { name: "Remove Alex Mokoena" }).count(),
        0,
      );
      const invitesCard = view.locator(".pt-invites-card");
      assert.equal(await invitesCard.locator(".pt-invite-item").count(), 1);
      assert.match(
        (await invitesCard.locator(".pt-invite-item").innerText()).replace(
          /\s+/g,
          " ",
        ),
        /thabo@northstar\.example Member Invited/,
      );
      assert.equal(
        (
          await invitesCard.locator(".pt-list-head .kt-count").textContent()
        ).trim(),
        "1",
      );

      // Search by name, email and role, then recover from no results.
      const search = view.getByLabel("Search members", { exact: true });
      const countText = view.locator(".pt-team-list-card .pt-count-text");
      await search.fill("naledi");
      assert.equal(await memberRows.count(), 1);
      assert.match(await memberRows.first().innerText(), /Naledi Dlamini/);
      assert.equal((await countText.textContent()).trim(), "1 of 7");

      await search.fill("tomas@northstar.example");
      assert.equal(await memberRows.count(), 1);
      assert.match(await memberRows.first().innerText(), /Tomas Ferreira/);

      await search.fill("viewer");
      assert.equal(await memberRows.count(), 2);
      assert.match(
        await memberRows.allInnerTexts().then((t) => t.join(" ")),
        /Lerato Khumalo/,
      );
      assert.match(
        await memberRows.allInnerTexts().then((t) => t.join(" ")),
        /Sofia Almeida/,
      );

      await search.fill("no-such-person");
      assert.equal(await memberRows.count(), 0);
      const empty = view.locator(".kt-empty-state");
      assert.match(await empty.innerText(), /No members found/);
      await view.getByRole("button", { name: "Clear filters" }).click();
      assert.equal(await search.inputValue(), "");
      assert.match(
        await view
          .getByRole("combobox", { name: "Filter by role" })
          .innerText(),
        /All roles/,
      );
      assert.equal(await memberRows.count(), 7);
      assert.equal((await countText.textContent()).trim(), "7 of 7");

      // Role filter.
      const roleFilter = view.getByRole("combobox", { name: "Filter by role" });
      await pickOption(page, roleFilter, "Admin");
      assert.equal(await memberRows.count(), 2);
      assert.equal((await countText.textContent()).trim(), "2 of 7");
      await pickOption(page, roleFilter, "Viewer");
      assert.equal(await memberRows.count(), 2);
      await pickOption(page, roleFilter, "All roles");
      assert.equal(await memberRows.count(), 7);

      // Role change.
      await pickOption(
        page,
        view.getByRole("combobox", { name: "Role for Tomas Ferreira" }),
        "Admin",
      );
      await view
        .getByRole("status")
        .filter({ hasText: "Changed Tomas Ferreira's role to Admin." })
        .waitFor();
      assert.match(
        await view
          .getByRole("combobox", { name: "Role for Tomas Ferreira" })
          .innerText(),
        /Admin/,
      );

      // Invite dialog: focus, validation, duplicate guards and success.
      const inviteTrigger = view.getByRole("button", { name: "Invite member" });
      await inviteTrigger.click();
      const dialog = page.getByRole("dialog", { name: "Invite member" });
      await dialog.waitFor();
      const workEmail = dialog.getByLabel("Work email", { exact: true });
      assert.equal(
        await workEmail.evaluate((el) => el === document.activeElement),
        true,
        "invite dialog should focus the work email",
      );
      assert.match(
        await dialog.innerText(),
        /Send an invite to join Northstar Labs\./,
      );

      const sendInvite = dialog.getByRole("button", { name: "Send invite" });
      await sendInvite.click();
      assert.deepEqual(await dialog.locator(".kt-error").allInnerTexts(), [
        "Enter a valid work email.",
      ]);
      await workEmail.fill("bad");
      await sendInvite.click();
      assert.deepEqual(await dialog.locator(".kt-error").allInnerTexts(), [
        "Enter a valid work email.",
      ]);
      await workEmail.fill("naledi@northstar.example");
      await sendInvite.click();
      assert.deepEqual(await dialog.locator(".kt-error").allInnerTexts(), [
        "This person is already in the workspace.",
      ]);
      await workEmail.fill("thabo@northstar.example");
      await sendInvite.click();
      assert.deepEqual(await dialog.locator(".kt-error").allInnerTexts(), [
        "This email already has a pending invite.",
      ]);

      await workEmail.fill("zanele@northstar.example");
      await pickOption(
        page,
        dialog.getByRole("combobox", { name: "Role", exact: true }),
        "Viewer",
      );
      await sendInvite.click();
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));
      await page.waitForFunction(
        () => document.activeElement?.textContent?.trim() === "Invite member",
      );
      await view
        .getByRole("status")
        .filter({ hasText: "Invited zanele@northstar.example as Viewer." })
        .waitFor();
      assert.equal(await invitesCard.locator(".pt-invite-item").count(), 2);
      assert.match(
        (
          await invitesCard.locator(".pt-invite-item").nth(1).innerText()
        ).replace(/\s+/g, " "),
        /zanele@northstar\.example Viewer Invited/,
      );
      assert.match(
        (await view.locator(".pt-team-intro .pt-muted").textContent()).trim(),
        /Northstar Labs · 7 members · 2 pending invites/,
      );

      // Escape closes the invite dialog and restores focus.
      await inviteTrigger.click();
      await dialog.waitFor();
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));
      assert.equal(
        await inviteTrigger.evaluate((el) => el === document.activeElement),
        true,
      );
      assert.equal(await invitesCard.locator(".pt-invite-item").count(), 2);

      // Revoke invite: cancel via Escape, then confirm.
      const revokeTrigger = view.getByRole("button", {
        name: "Revoke invite for zanele@northstar.example",
      });
      await revokeTrigger.click();
      const revokeDialog = page.getByRole("alertdialog", {
        name: "Revoke invite for zanele@northstar.example?",
      });
      await revokeDialog.waitFor();
      assert.match(
        await revokeDialog.innerText(),
        /zanele@northstar\.example will no longer be able to join Northstar Labs\./,
      );
      assert.equal(
        await revokeDialog
          .getByRole("button", { name: "Cancel" })
          .evaluate((el) => el === document.activeElement),
        true,
        "confirmation should focus Cancel first",
      );
      assert.equal(
        await revokeDialog
          .getByRole("button", { name: "Revoke invite" })
          .evaluate((el) => el.classList.contains("kt-danger")),
        true,
      );
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));
      assert.equal(await invitesCard.locator(".pt-invite-item").count(), 2);
      assert.equal(
        await revokeTrigger.evaluate((el) => el === document.activeElement),
        true,
        "cancelled confirmation should restore focus",
      );

      await revokeTrigger.click();
      await revokeDialog.waitFor();
      await revokeDialog.getByRole("button", { name: "Revoke invite" }).click();
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));
      await view
        .getByRole("status")
        .filter({ hasText: "Revoked invite for zanele@northstar.example." })
        .waitFor();
      assert.equal(await invitesCard.locator(".pt-invite-item").count(), 1);
      assert.match(
        (await view.locator(".pt-team-intro .pt-muted").textContent()).trim(),
        /Northstar Labs · 7 members · 1 pending invite/,
      );

      // Remove member: cancel restores focus without changing the list.
      const removeNaledi = view.getByRole("button", {
        name: "Remove Naledi Dlamini",
      });
      await removeNaledi.click();
      const nalediDialog = page.getByRole("alertdialog", {
        name: "Remove Naledi Dlamini?",
      });
      await nalediDialog.waitFor();
      assert.match(
        await nalediDialog.innerText(),
        /Naledi Dlamini will lose access to Northstar Labs immediately\./,
      );
      assert.equal(
        await nalediDialog
          .getByRole("button", { name: "Cancel" })
          .evaluate((el) => el === document.activeElement),
        true,
      );
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));
      assert.equal(await memberRows.count(), 7);
      assert.equal(
        await removeNaledi.evaluate((el) => el === document.activeElement),
        true,
      );

      // Remove member: confirm with the specific danger action.
      await view.getByRole("button", { name: "Remove Tomas Ferreira" }).click();
      const tomasDialog = page.getByRole("alertdialog", {
        name: "Remove Tomas Ferreira?",
      });
      await tomasDialog.waitFor();
      assert.match(
        await tomasDialog.innerText(),
        /Tomas Ferreira will lose access to Northstar Labs immediately\./,
      );
      const confirmRemove = tomasDialog.getByRole("button", {
        name: "Remove member",
      });
      assert.equal(
        await confirmRemove.evaluate((el) =>
          el.classList.contains("kt-danger"),
        ),
        true,
      );
      await confirmRemove.click();
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));
      await view
        .getByRole("status")
        .filter({ hasText: "Removed Tomas Ferreira." })
        .waitFor();
      assert.equal(await memberRows.count(), 6);
      assert.equal(
        await view
          .getByRole("button", { name: "Remove Tomas Ferreira" })
          .count(),
        0,
      );
      assert.match(
        (await view.locator(".pt-team-intro .pt-muted").textContent()).trim(),
        /Northstar Labs · 6 members · 1 pending invite/,
      );
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("preview controls re-theme both templates without losing drafts", async () => {
    const { context, page, problems } = await openPage(browser);
    try {
      const onboarding = await openTemplate(page, "Onboarding");
      const name = onboarding.getByLabel("Workspace name", { exact: true });
      const address = onboarding.getByLabel("Workspace address", {
        exact: true,
      });
      await name.fill("Draft Studio");
      assert.equal(await address.inputValue(), "draft-studio");
      assert.match(
        (await onboarding.locator(".pt-url-preview").innerText()).replace(
          /\s+/g,
          "",
        ),
        /nexus\.example\/draft-studio/,
      );

      const toolbar = page.locator(".tpl-toolbar");
      for (const controlName of [
        "Spectra",
        "Comfortable",
        "Light",
        "Reduced",
        "Mobile",
      ]) {
        const control = toolbar.getByRole("button", {
          name: controlName,
          exact: true,
        });
        assert(await control.isVisible(), controlName);
        await control.click();
        assert.equal(await control.getAttribute("aria-pressed"), "true");
      }
      assert.match(
        await onboarding.locator(".pt-brand-copy").innerText(),
        /Spectra/,
      );
      assert.match(
        (await onboarding.locator(".pt-url-preview").innerText()).replace(
          /\s+/g,
          "",
        ),
        /spectra\.example\/draft-studio/,
      );
      assert.equal(
        await onboarding.locator(".tpl-provider").getAttribute("data-accent"),
        "spectra",
      );
      assert.equal(
        await onboarding.locator(".tpl-provider").getAttribute("data-density"),
        "comfortable",
      );
      assert.equal(
        await onboarding.locator(".tpl-provider").getAttribute("data-mode"),
        "light",
      );
      assert.equal(
        await onboarding.locator(".tpl-frame").getAttribute("data-motion"),
        "reduced",
      );
      assert.equal(
        await onboarding.locator(".tpl-frame").getAttribute("data-viewport"),
        "mobile",
      );
      assert.equal(
        await onboarding
          .locator(".tpl-provider")
          .evaluate((el) => getComputedStyle(el).backgroundColor),
        LIGHT_CANVAS,
      );
      assert.equal(await name.inputValue(), "Draft Studio");
      assert.equal(await address.inputValue(), "draft-studio");

      await toolbar.getByRole("button", { name: "Reset preview" }).click();
      assert.equal(await name.inputValue(), "Draft Studio");
      assert.equal(await address.inputValue(), "draft-studio");
      assert.match(
        await onboarding.locator(".pt-brand-copy").innerText(),
        /Nexus/,
      );
      assert.equal(
        await onboarding.locator(".tpl-provider").getAttribute("data-accent"),
        "nexus",
      );
      assert.equal(
        await onboarding.locator(".tpl-frame").getAttribute("data-viewport"),
        "desktop",
      );
      assert.equal(
        await onboarding
          .locator(".tpl-provider")
          .evaluate((el) => getComputedStyle(el).backgroundColor),
        DARK_CANVAS,
      );

      const team = await openTemplate(page, "Team management");
      const search = team.getByLabel("Search members", { exact: true });
      await search.fill("naledi");
      assert.equal(await team.locator(".pt-member").count(), 1);
      await toolbar
        .getByRole("button", { name: "Ripple", exact: true })
        .click();
      assert.equal(
        await team.locator(".tpl-provider").getAttribute("data-accent"),
        "ripple",
      );
      assert.equal(await search.inputValue(), "naledi");
      assert.equal(await team.locator(".pt-member").count(), 1);
      await toolbar.getByRole("button", { name: "Reset preview" }).click();
      assert.equal(await search.inputValue(), "naledi");
      assert.equal(
        await team.locator(".tpl-provider").getAttribute("data-accent"),
        "nexus",
      );
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });

  await test("both templates reflow cleanly from 1320 to 320 px in dark and light with desktop and mobile previews", async () => {
    const failures = [];
    for (const width of [1320, 640, 390, 320]) {
      for (const mode of ["dark", "light"]) {
        const { context, page, problems } = await openPage(browser, {
          width,
          height: 900,
        });
        try {
          if (mode === "light")
            await page
              .getByRole("button", { name: "Light", exact: true })
              .click();
          for (const template of templateTabs) {
            const view = await openTemplate(page, template.name);
            const m = await pageMetrics(page);
            const label = `${width}/${mode}/${template.id}`;
            if (m.overflow > 0)
              failures.push(`${label}: page overflows by ${m.overflow}px`);
            if (m.frameOverflow > 1)
              failures.push(
                `${label}: frame content overflows by ${m.frameOverflow}px`,
              );
            if (!m.headingFits) failures.push(`${label}: heading is cut off`);
            if (m.unreachable.length)
              failures.push(
                `${label}: controls outside viewport ${m.unreachable.join(", ")}`,
              );
            if (m.unnamed.length)
              failures.push(
                `${label}: unnamed controls ${m.unnamed.join(" | ")}`,
              );
            if (m.minFont.min < 11 - TINY)
              failures.push(
                `${label}: ${m.minFont.min}px text ("${m.minFont.sample}")`,
              );
            if (m.frame) {
              if (m.frame.width > width + 0.5)
                failures.push(
                  `${label}: frame ${m.frame.width}px exceeds viewport ${width}px`,
                );
            } else {
              failures.push(`${label}: missing preview frame`);
            }
            if (template.id === "onboarding") {
              assert.equal(await view.locator(".pt-onboarding").count(), 1);
            } else {
              assert.equal(await view.locator(".pt-team").count(), 1);
            }
          }
          // Mobile preview frame, including dialog fit at narrow hub widths.
          await page
            .getByRole("button", { name: "Mobile", exact: true })
            .click();
          for (const template of templateTabs) {
            const view = await openTemplate(page, template.name);
            const m = await pageMetrics(page);
            const label = `${width}/${mode}/mobile/${template.id}`;
            if (m.overflow > 0)
              failures.push(`${label}: page overflows by ${m.overflow}px`);
            if (m.frameOverflow > 1)
              failures.push(
                `${label}: frame content overflows by ${m.frameOverflow}px`,
              );
            if (m.unreachable.length)
              failures.push(
                `${label}: controls outside viewport ${m.unreachable.join(", ")}`,
              );
            if (m.minFont.min < 11 - TINY)
              failures.push(
                `${label}: ${m.minFont.min}px text ("${m.minFont.sample}")`,
              );
            if (!m.frame) failures.push(`${label}: missing preview frame`);
            else if (m.frame.width > Math.min(390, width) + 0.5)
              failures.push(
                `${label}: mobile frame ${m.frame.width}px exceeds ${Math.min(390, width)}px`,
              );
            if (template.id === "team" && width <= 390) {
              await view.getByRole("button", { name: "Invite member" }).click();
              await page
                .getByRole("dialog", { name: "Invite member" })
                .waitFor();
              const box = await page
                .getByRole("dialog", { name: "Invite member" })
                .boundingBox();
              if (box.x < -0.5 || box.x + box.width > width + 0.5)
                failures.push(
                  `${label}: invite dialog does not fit the viewport`,
                );
              await page.keyboard.press("Escape");
              await page.waitForFunction(
                () => !document.querySelector("dialog[open]"),
              );
              await view
                .getByRole("button", { name: "Remove Sofia Almeida" })
                .click();
              const confirm = page.getByRole("alertdialog", {
                name: "Remove Sofia Almeida?",
              });
              await confirm.waitFor();
              const confirmBox = await confirm.boundingBox();
              if (
                confirmBox.x < -0.5 ||
                confirmBox.x + confirmBox.width > width + 0.5
              )
                failures.push(
                  `${label}: confirmation dialog does not fit the viewport`,
                );
              await confirm.getByRole("button", { name: "Cancel" }).click();
              await page.waitForFunction(
                () => !document.querySelector("dialog[open]"),
              );
            }
          }
          failures.push(...problems.map((item) => `${width}/${mode}: ${item}`));
        } finally {
          await context.close();
        }
      }
    }
    assert.deepEqual(failures, []);
  });

  await test("onboarding and team stay contained at 320 px on tall interactive states", async () => {
    const { context, page, problems } = await openPage(browser, {
      width: 320,
      height: 800,
    });
    try {
      const onboarding = await openTemplate(page, "Onboarding");
      await onboarding
        .getByLabel("Workspace address", { exact: true })
        .fill("studio");
      await onboarding
        .getByRole("button", { name: "Continue to invites" })
        .click();
      await onboarding
        .getByRole("heading", { name: "Invite your team" })
        .waitFor();
      await onboarding
        .getByLabel("Email address", { exact: true })
        .fill("naledi@northstar.example");
      await onboarding.getByRole("button", { name: "Add invite" }).click();
      await onboarding
        .getByLabel("Email address", { exact: true })
        .fill("tomas@northstar.example");
      await onboarding.getByRole("button", { name: "Add invite" }).click();
      let metrics = await pageMetrics(page);
      assert(metrics.overflow <= 0, `page overflows by ${metrics.overflow}px`);
      assert(
        metrics.frameOverflow <= 1,
        `frame overflows by ${metrics.frameOverflow}px`,
      );
      assert.deepEqual(metrics.unreachable, []);
      assert.deepEqual(metrics.unnamed, []);
      assert(metrics.minFont.min >= 11 - TINY, `${metrics.minFont.min}px text`);

      await onboarding.getByRole("button", { name: "Send 2 invites" }).click();
      await onboarding.getByRole("heading", { name: /is ready/ }).waitFor();
      metrics = await pageMetrics(page);
      assert(
        metrics.overflow <= 0,
        `done page overflows by ${metrics.overflow}px`,
      );
      assert(
        metrics.frameOverflow <= 1,
        `done frame overflows by ${metrics.frameOverflow}px`,
      );
      assert.deepEqual(metrics.unreachable, []);
      assert.deepEqual(metrics.unnamed, []);

      const team = await openTemplate(page, "Team management");
      await team
        .getByLabel("Search members", { exact: true })
        .fill("no-such-person");
      metrics = await pageMetrics(page);
      assert(
        metrics.overflow <= 0,
        `team empty state overflows by ${metrics.overflow}px`,
      );
      assert(
        metrics.frameOverflow <= 1,
        `team empty frame overflows by ${metrics.frameOverflow}px`,
      );
      assert.deepEqual(metrics.unreachable, []);
      assert.deepEqual(metrics.unnamed, []);
      await team.getByRole("button", { name: "Clear filters" }).click();
      metrics = await pageMetrics(page);
      assert(
        metrics.frameOverflow <= 1,
        `team frame overflows by ${metrics.frameOverflow}px`,
      );
      assert.deepEqual(metrics.unreachable, []);
      assert.deepEqual(metrics.unnamed, []);
      assert(metrics.minFont.min >= 11 - TINY, `${metrics.minFont.min}px text`);
      assert.deepEqual(problems, []);
    } finally {
      await context.close();
    }
  });
} finally {
  await browser.close();
}

const passed = results.filter(Boolean).length;
console.log(`\n[people-templates] ${passed}/${results.length} checks passed`);
if (passed !== results.length) process.exit(1);

// Exercises the Calendar, DatePicker and DateRangePicker pages in the built hub:
// rendering, gallery previews, top-layer dialogs, keyboard grids, typed entry,
// validation, presets, clearing and small-screen layouts.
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
  { id: "calendar", title: "Calendar" },
  { id: "date-picker", title: "DatePicker" },
  { id: "date-range-picker", title: "DateRangePicker" },
];
const previewNames = ["Calendar", "Date picker", "Date range picker"];
const widths = [1320, 640, 320];

/* ------------------------------ date helpers ------------------------------ */

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}
function addDays(date, amount) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount);
}
function addMonths(date, amount) {
  const first = new Date(date.getFullYear(), date.getMonth() + amount, 1);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return new Date(
    first.getFullYear(),
    first.getMonth(),
    Math.min(date.getDate(), last),
  );
}
function startOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}
function iso(date) {
  return (
    date.getFullYear() +
    "-" +
    String(date.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(date.getDate()).padStart(2, "0")
  );
}
function dayDate(month, day) {
  return new Date(month.getFullYear(), month.getMonth(), day);
}
function shortLabel(date) {
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}
function fullLabel(date) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}
function monthYearLabel(date) {
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
  }).format(date);
}
function monthName(date) {
  return new Intl.DateTimeFormat("en-US", { month: "long" }).format(date);
}

/* ------------------------------ page helpers ------------------------------ */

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
  { width = 1320, height = 900, hash = "calendar", prefs, colorScheme } = {},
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
  await page.goto(`${url}#/components/${hash}`);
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

async function pickOption(page, trigger, option) {
  await trigger.click();
  await page.getByRole("option", { name: option, exact: true }).first().click();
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
        el.closest(".visually-hidden") ||
        el.closest(".kt-select-list") ||
        !el.getClientRects().length
      ) {
        continue;
      }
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
    const lines = String(error.message ?? error).split("\n");
    const frames = String(error.stack ?? "")
      .split("\n")
      .filter((line) => line.trim().startsWith("at "))
      .slice(0, 3);
    console.log(
      [...lines, ...frames].map((line) => "       " + line).join("\n"),
    );
  }
}

const browser = await chromium.launch();
try {
  await test("all date pages render cleanly at 1320, 640 and 320 px in both themes", async () => {
    const failures = [];
    for (const width of widths) {
      for (const mode of ["dark", "light"]) {
        const { context, page, problems } = await openPage(browser, {
          width,
          hash: "calendar",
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

  await test("gallery lists Calendar, Date picker and Date range picker previews", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "overview",
      prefs: DARK,
    });
    await page.goto(`${url}#/components`);
    await page.waitForSelector(".gallery a");
    const links = await page
      .locator(".gallery a")
      .evaluateAll((items) =>
        items.map((a) => ({ text: a.textContent.trim(), hash: a.hash })),
      );
    for (const name of previewNames) {
      const matches = links.filter((link) => link.text === name);
      assert.equal(matches.length, 1, `expected one preview "${name}"`);
      const target =
        name === "Calendar"
          ? "#/components/calendar"
          : name === "Date picker"
            ? "#/components/date-picker"
            : "#/components/date-range-picker";
      assert.equal(matches[0].hash, target);
    }
    // Preview stages stay inside their tiles.
    const overflow = await page.locator(".specimen").evaluateAll(
      (tiles, names) =>
        tiles
          .filter((tile) => {
            const name = tile.querySelector("a")?.textContent.trim();
            return (
              names.includes(name) &&
              tile.querySelector(".specimen-stage").scrollWidth >
                tile.querySelector(".specimen-stage").clientWidth + 1
            );
          })
          .map((tile) => tile.querySelector("a").textContent.trim()),
      previewNames,
    );
    assert.deepEqual(overflow, []);
    await page.getByLabel("Search components").fill("Date");
    const found = (await page.locator(".gallery a").allTextContents()).map(
      (text) => text.trim(),
    );
    for (const name of previewNames) assert(found.includes(name));
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("Calendar navigates months, selects days and exposes full keyboard grid navigation", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "calendar",
      prefs: DARK,
    });
    const now = startOfDay(new Date());
    const calendar = page.locator(".kt-calendar").first();
    const monthSelect = calendar.getByRole("combobox", { name: "Month" });
    const yearSelect = calendar.getByRole("combobox", { name: "Year" });
    const grid = calendar.getByRole("grid");

    // Initial state: current month, today selected and roving tab stop.
    assert.equal(await monthSelect.innerText(), monthName(now));
    assert.equal(await yearSelect.innerText(), String(now.getFullYear()));
    assert.equal(await grid.getAttribute("aria-label"), monthYearLabel(now));
    assert.equal(
      await page.locator(".kt-calendar-day[tabindex='0']").count(),
      1,
    );
    const todayButton = calendar.locator(`[data-date="${iso(now)}"]`);
    assert(
      await todayButton.evaluate((el) => el.hasAttribute("data-selected")),
    );
    assert.equal(await todayButton.getAttribute("aria-current"), "date");
    assert.equal(await todayButton.getAttribute("aria-label"), fullLabel(now));

    // Click a day in the current month.
    const picked = dayDate(now, 15);
    await calendar.locator(`[data-date="${iso(picked)}"]`).click();
    assert.equal(
      await calendar
        .locator(".kt-calendar-day[data-selected]")
        .getAttribute("data-date"),
      iso(picked),
    );
    await page
      .getByRole("status")
      .filter({ hasText: "Selected " + shortLabel(picked) + "." })
      .waitFor();

    // Month and year selects jump the view (nested top-layer listbox inside the calendar).
    await pickOption(page, monthSelect, "March");
    assert.equal(
      await grid.getAttribute("aria-label"),
      "March " + now.getFullYear(),
    );
    const nextYear = now.getFullYear() + 1;
    await monthSelect.click();
    await page.waitForSelector('[role="listbox"]:popover-open');
    assert.equal(
      await page
        .locator('[role="listbox"]')
        .evaluate((el) => el.matches(":popover-open")),
      true,
      "the month listbox renders in the top layer",
    );
    await page.keyboard.press("Escape");
    assert.equal(await page.getByRole("listbox").count(), 0);
    await pickOption(page, yearSelect, String(nextYear));
    assert.equal(await grid.getAttribute("aria-label"), "March " + nextYear);

    // Previous and next month buttons.
    await calendar.getByRole("button", { name: "Next month" }).click();
    assert.equal(await grid.getAttribute("aria-label"), "April " + nextYear);
    await calendar.getByRole("button", { name: "Previous month" }).click();
    assert.equal(await grid.getAttribute("aria-label"), "March " + nextYear);

    // Selection works in the new month too.
    const marchDay = new Date(nextYear, 2, 15);
    await calendar.locator(`[data-date="${iso(marchDay)}"]`).click();
    assert.equal(
      await calendar
        .locator(".kt-calendar-day[data-selected]")
        .getAttribute("data-date"),
      iso(marchDay),
    );
    await page
      .getByRole("status")
      .filter({ hasText: "Selected " + shortLabel(marchDay) + "." })
      .waitFor();

    // Return to today's month and exercise the keyboard grid.
    await pickOption(page, monthSelect, monthName(now));
    await pickOption(page, yearSelect, String(now.getFullYear()));
    const activeDate = () =>
      page.evaluate(() => document.activeElement?.getAttribute("data-date"));
    await calendar.locator(`[data-date="${iso(now)}"]`).focus();
    assert.equal(
      await page.locator(".kt-calendar-day[tabindex='0']").count(),
      1,
    );

    await page.keyboard.press("ArrowRight");
    assert.equal(await activeDate(), iso(addDays(now, 1)));
    await page.keyboard.press("ArrowDown");
    assert.equal(await activeDate(), iso(addDays(now, 8)));
    await page.keyboard.press("ArrowUp");
    assert.equal(await activeDate(), iso(addDays(now, 1)));
    await page.keyboard.press("ArrowLeft");
    assert.equal(await activeDate(), iso(now));

    const weekStart = addDays(now, -((now.getDay() - 1 + 7) % 7));
    await page.keyboard.press("Home");
    assert.equal(await activeDate(), iso(weekStart));
    await page.keyboard.press("End");
    assert.equal(await activeDate(), iso(addDays(weekStart, 6)));

    const nextMonthDay = addMonths(addDays(weekStart, 6), 1);
    await page.keyboard.press("PageDown");
    assert.equal(await activeDate(), iso(nextMonthDay));
    assert.equal(
      await grid.getAttribute("aria-label"),
      monthYearLabel(nextMonthDay),
    );
    const nextYearDay = addMonths(nextMonthDay, 12);
    await page.keyboard.press("Shift+PageDown");
    assert.equal(await activeDate(), iso(nextYearDay));
    const previousMonthDay = addMonths(nextYearDay, -1);
    await page.keyboard.press("PageUp");
    assert.equal(await activeDate(), iso(previousMonthDay));

    const previousYearDay = addMonths(previousMonthDay, -12);
    await page.keyboard.press("Shift+PageUp");
    assert.equal(await activeDate(), iso(previousYearDay));

    // Enter selects the focused day.
    await page.keyboard.press("Enter");
    assert.equal(
      await calendar
        .locator(".kt-calendar-day[data-selected]")
        .getAttribute("data-date"),
      iso(previousYearDay),
    );
    await page
      .getByRole("status")
      .filter({ hasText: "Selected " + shortLabel(previousYearDay) + "." })
      .waitFor();

    // Keyboard focus remains inside the grid after selection.
    assert.equal(await activeDate(), iso(previousYearDay));

    // Week start selector reshapes the weekday headers.
    const weekStartSelect = page.getByRole("combobox", {
      name: "Week starts on",
    });
    await pickOption(page, weekStartSelect, "Sunday");
    const headers = calendar.locator("thead th abbr");
    assert.equal(await headers.first().getAttribute("title"), "Sunday");
    assert.equal(await headers.last().getAttribute("title"), "Saturday");
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("DatePicker opens a top-layer calendar, commits typed dates, validates bounds and clears", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "date-picker",
      prefs: DARK,
    });
    const now = startOfDay(new Date());
    const deadline = page.getByLabel("Deadline");
    const deadlineField = page.locator(".kt-field.kt-datepicker").filter({
      hasText: "Deadline",
    });
    const toggle = deadlineField.locator('button[aria-haspopup="dialog"]');
    const hidden = page.locator('input[name="deadline"]');
    assert.equal(await deadline.inputValue(), "");
    assert.equal(await hidden.inputValue(), "");
    assert.equal(await toggle.getAttribute("aria-expanded"), "false");

    // Open with the toggle: top layer dialog, focus lands on today's day.
    await toggle.click();
    const popover = page.locator(".kt-datepicker-popover");
    await popover.waitFor();
    assert.equal(
      await popover.evaluate((el) => el.matches(":popover-open")),
      true,
      "the date picker uses the native top layer",
    );
    assert.equal(await toggle.getAttribute("aria-expanded"), "true");
    assert.equal(
      await page.evaluate(() =>
        document.activeElement?.getAttribute("aria-label"),
      ),
      fullLabel(now),
      "opening the calendar focuses today's or the selected day",
    );
    const grid = popover.getByRole("grid");
    assert.equal(await grid.getAttribute("aria-label"), monthYearLabel(now));

    // Nested month select: Escape closes only the listbox, not the calendar.
    const monthSelect = popover.getByRole("combobox", { name: "Month" });
    await monthSelect.click();
    await page.waitForSelector('[role="listbox"]');
    await page.keyboard.press("Escape");
    assert.equal(await page.getByRole("listbox").count(), 0);
    assert.equal(await popover.count(), 1, "Escape closed the listbox only");
    assert.equal(
      await page.evaluate(() => document.activeElement?.textContent?.trim()),
      await monthSelect.innerText(),
    );

    // Jump to March next year through the caption selects and pick the 15th.
    await pickOption(page, monthSelect, "March");
    const targetYear = now.getFullYear() + 1;
    await pickOption(
      page,
      popover.getByRole("combobox", { name: "Year" }),
      String(targetYear),
    );
    assert.equal(await grid.getAttribute("aria-label"), "March " + targetYear);
    const target = new Date(targetYear, 2, 15);
    await popover.locator(`[data-date="${iso(target)}"]`).click();
    await page.waitForFunction(
      () => !document.querySelector(".kt-datepicker-popover"),
    );
    assert.equal(await deadline.inputValue(), shortLabel(target));
    assert.equal(await hidden.inputValue(), iso(target));
    assert.equal(await toggle.getAttribute("aria-expanded"), "false");
    assert(
      await toggle.evaluate((el) => el === document.activeElement),
      "focus returns to the calendar toggle after choosing a day",
    );
    await page
      .getByRole("status")
      .filter({ hasText: "Deadline set to " + shortLabel(target) + "." })
      .waitFor();

    // Typed entry: ISO, month name and day-first numeric dates.
    const typedIso = new Date(targetYear, 11, 24);
    await deadline.fill(iso(typedIso));
    await deadline.press("Enter");
    assert.equal(await deadline.inputValue(), shortLabel(typedIso));
    assert.equal(await hidden.inputValue(), iso(typedIso));
    await page
      .getByRole("status")
      .filter({ hasText: "Deadline set to " + shortLabel(typedIso) + "." })
      .waitFor();

    const typedName = new Date(targetYear, 11, 25);
    await deadline.fill("Dec 25, " + targetYear);
    await deadline.press("Enter");
    assert.equal(await deadline.inputValue(), shortLabel(typedName));
    assert.equal(await hidden.inputValue(), iso(typedName));

    const typedDayFirst = new Date(targetYear, 11, 31);
    await deadline.fill("31/12/" + targetYear);
    await deadline.press("Enter");
    assert.equal(await deadline.inputValue(), shortLabel(typedDayFirst));
    assert.equal(await hidden.inputValue(), iso(typedDayFirst));

    // Invalid typing is announced and does not change the committed value.
    await deadline.fill("not a date");
    await deadline.press("Enter");
    const error = deadlineField.locator(".kt-error");
    assert.equal(
      await error.textContent(),
      "Enter a valid date, like " + iso(now) + ".",
    );
    assert.equal(await deadline.getAttribute("aria-invalid"), "true");
    assert.equal(await hidden.inputValue(), iso(typedDayFirst));
    const noteId = await deadline.getAttribute("aria-describedby");
    assert(noteId);
    assert.equal(
      await page.evaluate(
        (id) => document.getElementById(id)?.getAttribute("role"),
        noteId,
      ),
      "alert",
    );
    await deadline.fill(iso(typedName));
    assert.equal(await deadlineField.locator(".kt-error").count(), 0);
    assert.equal(await deadline.getAttribute("aria-invalid"), null);
    await deadline.press("Enter");
    assert.equal(await deadline.inputValue(), shortLabel(typedName));
    assert.equal(await hidden.inputValue(), iso(typedName));

    // ArrowDown opens the calendar from the input; Escape closes and returns focus.
    await deadline.focus();
    await deadline.press("ArrowDown");
    await popover.waitFor();
    assert.equal(
      await page.evaluate(() =>
        document.activeElement?.getAttribute("data-date"),
      ),
      iso(typedName),
      "the selected day is focused when the calendar opens",
    );
    await page.keyboard.press("Escape");
    await page.waitForFunction(
      () => !document.querySelector(".kt-datepicker-popover"),
    );
    assert(
      await toggle.evaluate((el) => el === document.activeElement),
      "Escape returns focus to the toggle",
    );
    assert.equal(await popover.count(), 0);

    // Outside click closes without selecting.
    await toggle.click();
    await popover.waitFor();
    await page.getByRole("heading", { name: "Deadline", exact: true }).click();
    await page.waitForFunction(
      () => !document.querySelector(".kt-datepicker-popover"),
    );
    assert.equal(await deadline.inputValue(), shortLabel(typedName));

    // Deleting the draft and blurring clears the optional committed value.
    await deadline.fill("");
    await deadline.blur();
    assert.equal(await deadline.inputValue(), "");
    assert.equal(await hidden.inputValue(), "");
    assert.equal(await deadline.getAttribute("aria-invalid"), null);
    assert.equal(await deadlineField.locator(".kt-error").count(), 0);

    // ArrowDown commits a typed date in another month before opening.
    const otherMonthDay = new Date(targetYear, 2, 14);
    await deadline.fill(iso(otherMonthDay));
    await deadline.press("ArrowDown");
    await popover.waitFor();
    assert.equal(
      await grid.getAttribute("aria-label"),
      monthYearLabel(otherMonthDay),
    );
    assert.equal(
      await page.evaluate(() =>
        document.activeElement?.getAttribute("data-date"),
      ),
      iso(otherMonthDay),
      "typed dates open the calendar on their own month",
    );
    await page.keyboard.press("Escape");
    await page.waitForFunction(
      () => !document.querySelector(".kt-datepicker-popover"),
    );
    assert.equal(await hidden.inputValue(), iso(otherMonthDay));
    assert.equal(await deadline.inputValue(), shortLabel(otherMonthDay));

    // Today commits the current date.
    await toggle.click();
    await popover.waitFor();
    await popover.getByRole("button", { name: "Today" }).click();
    await page.waitForFunction(
      () => !document.querySelector(".kt-datepicker-popover"),
    );
    assert.equal(await deadline.inputValue(), shortLabel(now));
    assert.equal(await hidden.inputValue(), iso(now));
    await page
      .getByRole("status")
      .filter({ hasText: "Deadline set to " + shortLabel(now) + "." })
      .waitFor();

    // Clear empties the value and hides its button.
    await deadlineField.getByRole("button", { name: "Clear date" }).click();
    assert.equal(await deadline.inputValue(), "");
    assert.equal(await hidden.inputValue(), "");
    assert.equal(
      await deadlineField.getByRole("button", { name: "Clear date" }).count(),
      0,
    );
    await page
      .getByRole("status")
      .filter({ hasText: "No deadline set." })
      .waitFor();

    // Constrained picker: bounds and disabled weekdays.
    const reviewField = page.locator(".kt-field.kt-datepicker").filter({
      hasText: "Review date",
    });
    const review = page.getByLabel("Review date");
    const reviewToggle = reviewField.locator('button[aria-haspopup="dialog"]');
    await reviewToggle.click();
    await popover.waitFor();
    const windowEnd = addDays(now, 45);
    const daysInMonth = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0,
    ).getDate();
    let expectedDisabled = 0;
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(now.getFullYear(), now.getMonth(), day);
      if (
        date < now ||
        date > windowEnd ||
        date.getDay() === 0 ||
        date.getDay() === 6
      ) {
        expectedDisabled++;
      }
    }
    assert.equal(
      await popover.locator(".kt-calendar-day:disabled").count(),
      expectedDisabled,
      "days outside bounds and on weekends are disabled",
    );
    assert(
      !(await popover.locator(`[data-date="${iso(now)}"]`).isDisabled()),
      "today remains selectable inside the window",
    );
    assert(
      !(await popover.getByRole("button", { name: "Today" }).isDisabled()),
    );
    // Arrow keys skip disabled weekend days.
    let nextEnabled = addDays(now, 1);
    while (nextEnabled.getDay() === 0 || nextEnabled.getDay() === 6) {
      nextEnabled = addDays(nextEnabled, 1);
    }
    await page.keyboard.press("ArrowRight");
    assert.equal(
      await page.evaluate(() =>
        document.activeElement?.getAttribute("data-date"),
      ),
      iso(nextEnabled),
      "arrow keys skip disabled weekend days",
    );
    await page.keyboard.press("Escape");
    await page.waitForFunction(
      () => !document.querySelector(".kt-datepicker-popover"),
    );

    // Month jumps that fall outside min/max clamp to the nearest allowed month.
    await reviewToggle.click();
    await popover.waitFor();
    const constrainedMonth = popover.getByRole("combobox", { name: "Month" });
    const outMonthName = now.getMonth() > 0 ? "January" : "December";
    const clampedDay = now.getMonth() > 0 ? now : addDays(now, 45);
    await constrainedMonth.click();
    await page
      .getByRole("listbox", { name: "Month" })
      .getByRole("option", { name: outMonthName, exact: true })
      .click();
    assert.equal(
      await grid.getAttribute("aria-label"),
      monthYearLabel(clampedDay),
      "out-of-bounds month selections stay within the date bounds",
    );
    assert.equal(
      (await constrainedMonth.innerText()).trim(),
      monthName(clampedDay),
    );
    await page.keyboard.press("Escape");
    await page.waitForFunction(
      () => !document.querySelector(".kt-datepicker-popover"),
    );

    // Typed dates respect the same bounds and disabled-day rules.
    let saturday = addDays(now, 1);
    while (saturday.getDay() !== 6) saturday = addDays(saturday, 1);
    await review.fill(iso(saturday));
    await review.press("Enter");
    assert.equal(
      await reviewField.locator(".kt-error").textContent(),
      "This date is unavailable.",
    );

    const betweenMessage =
      "Choose a date between " +
      shortLabel(now) +
      " and " +
      shortLabel(windowEnd) +
      ".";
    await review.fill(iso(addDays(now, -1)));
    await review.press("Enter");
    assert.equal(
      await reviewField.locator(".kt-error").textContent(),
      betweenMessage,
    );

    await review.fill(iso(addDays(now, 46)));
    await review.press("Enter");
    assert.equal(
      await reviewField.locator(".kt-error").textContent(),
      "Choose a date on or before " + shortLabel(windowEnd) + ".",
    );

    let weekday = addDays(now, 1);
    while (weekday.getDay() === 0 || weekday.getDay() === 6) {
      weekday = addDays(weekday, 1);
    }
    await review.fill(iso(weekday));
    await review.press("Enter");
    assert.equal(await review.inputValue(), shortLabel(weekday));
    assert.equal(await review.getAttribute("aria-invalid"), null);
    await page
      .getByRole("status")
      .filter({ hasText: "Review booked for " + shortLabel(weekday) + "." })
      .waitFor();

    // Disabled picker cannot be edited or opened.
    const locked = page.getByLabel("Locked");
    assert(await locked.isDisabled());
    assert.equal(await locked.inputValue(), shortLabel(now));
    const lockedField = page.locator(".kt-field.kt-datepicker").filter({
      hasText: "Locked",
    });
    assert(
      await lockedField.locator('button[aria-haspopup="dialog"]').isDisabled(),
    );
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("DateRangePicker previews, sorts, uses the keyboard, presets, clears and resets", async () => {
    const { context, page, problems } = await openPage(browser, {
      hash: "date-range-picker",
      prefs: DARK,
    });
    const now = startOfDay(new Date());
    const month = startOfMonth(now);
    const d = (day) => dayDate(month, day);
    const trigger = page.getByRole("button", { name: "Date range" });
    const popover = page.locator(".kt-daterange-popover");
    const startInput = page.locator('input[name="period-start"]');
    const endInput = page.locator('input[name="period-end"]');
    const within = (day) =>
      popover
        .locator(`.kt-calendar`)
        .first()
        .locator(`[data-date="${iso(day)}"]`);
    const status = () => page.getByRole("status").first().innerText();

    assert.equal((await trigger.innerText()).trim(), "Select dates");
    assert.equal(await trigger.getAttribute("aria-expanded"), "false");
    assert.equal(await startInput.inputValue(), "");
    assert.equal(await endInput.inputValue(), "");

    // Open: dialog in the top layer, two months, focus on today.
    await trigger.click();
    await popover.waitFor();
    assert.equal(
      await popover.evaluate((el) => el.matches(":popover-open")),
      true,
      "the range dialog uses the native top layer",
    );
    assert.equal(await trigger.getAttribute("aria-expanded"), "true");
    assert.equal(await popover.locator(".kt-calendar").count(), 2);
    assert.equal(
      await popover.locator(".kt-calendar-caption-static").nth(0).innerText(),
      monthYearLabel(month),
    );
    assert.equal(
      await popover.locator(".kt-calendar-caption-static").nth(1).innerText(),
      monthYearLabel(addMonths(month, 1)),
    );
    assert.equal(
      await page.evaluate(() =>
        document.activeElement?.getAttribute("data-date"),
      ),
      iso(now),
    );
    assert.equal(
      await popover
        .getByRole("group", { name: "Date range presets" })
        .getByRole("button")
        .count(),
      3,
    );
    assert(
      await popover
        .getByRole("button", { name: "Clear", exact: true })
        .isDisabled(),
    );

    // PageDown/PageUp move the two-month window and keep keyboard focus.
    await page.keyboard.press("PageDown");
    await page.waitForTimeout(50);
    assert.equal(
      await popover.locator(".kt-calendar-caption-static").nth(0).innerText(),
      monthYearLabel(addMonths(month, 1)),
    );
    assert.equal(
      await popover.locator(".kt-calendar-caption-static").nth(1).innerText(),
      monthYearLabel(addMonths(month, 2)),
    );
    assert.equal(
      await page.evaluate(() =>
        document.activeElement?.getAttribute("data-date"),
      ),
      iso(addMonths(now, 1)),
      "PageDown keeps focus on the matching day in the next month",
    );
    await page.keyboard.press("PageUp");
    await page.waitForTimeout(50);
    assert.equal(
      await popover.locator(".kt-calendar-caption-static").nth(0).innerText(),
      monthYearLabel(month),
    );
    assert.equal(
      await page.evaluate(() =>
        document.activeElement?.getAttribute("data-date"),
      ),
      iso(now),
      "PageUp returns focus to the original day",
    );

    // First click sets the start; hover previews the range; trigger stays unchanged.
    await within(d(5)).click();
    assert.equal(
      await popover.locator(".kt-daterange-summary").innerText(),
      shortLabel(d(5)) + " – select end date",
    );
    assert(
      await within(d(5)).evaluate((el) => el.hasAttribute("data-range-start")),
    );
    await within(d(8)).hover();
    assert.equal(await popover.locator("[data-in-range]").count(), 2);
    assert(
      await within(d(8)).evaluate((el) => el.hasAttribute("data-range-end")),
    );
    assert.equal((await trigger.innerText()).trim(), "Select dates");
    assert.equal(await startInput.inputValue(), "");

    // Second click commits, closes, posts hidden inputs and returns focus.
    await within(d(10)).click();
    await page.waitForFunction(
      () => !document.querySelector(".kt-daterange-popover"),
    );
    assert.equal(
      (await trigger.innerText()).trim(),
      shortLabel(d(5)) + " – " + shortLabel(d(10)),
    );
    assert.equal(await startInput.inputValue(), iso(d(5)));
    assert.equal(await endInput.inputValue(), iso(d(10)));
    assert.equal(
      await page.evaluate(() =>
        document.activeElement?.getAttribute("aria-expanded"),
      ),
      "false",
    );
    assert(
      await trigger.evaluate((el) => el === document.activeElement),
      "focus returns to the trigger after choosing a range",
    );
    assert.equal(
      await status(),
      shortLabel(d(5)) + " – " + shortLabel(d(10)) + " · 6 days.",
    );

    // Reopen shows the committed range.
    await trigger.click();
    await popover.waitFor();
    assert.equal(
      await popover.locator(".kt-daterange-summary").innerText(),
      shortLabel(d(5)) + " – " + shortLabel(d(10)),
    );
    assert.equal(await popover.locator("[data-in-range]").count(), 4);
    assert(
      await within(d(5)).evaluate((el) => el.hasAttribute("data-range-start")),
    );
    assert(
      await within(d(10)).evaluate((el) => el.hasAttribute("data-range-end")),
    );
    assert(
      await popover
        .getByRole("button", { name: "Clear", exact: true })
        .isEnabled(),
    );

    // A later pick replaces the range; reversed picks are sorted automatically.
    await within(d(20)).click();
    assert.equal(
      await popover.locator(".kt-daterange-summary").innerText(),
      shortLabel(d(20)) + " – select end date",
    );
    await within(d(15)).click();
    await page.waitForFunction(
      () => !document.querySelector(".kt-daterange-popover"),
    );
    assert.equal(
      (await trigger.innerText()).trim(),
      shortLabel(d(15)) + " – " + shortLabel(d(20)),
    );
    assert.equal(await startInput.inputValue(), iso(d(15)));
    assert.equal(await endInput.inputValue(), iso(d(20)));

    // Keyboard: Enter starts a new range, arrows move by day, Enter completes.
    await trigger.click();
    await popover.waitFor();
    assert.equal(
      await page.evaluate(() =>
        document.activeElement?.getAttribute("data-date"),
      ),
      iso(d(15)),
      "opening focuses the start of the current range",
    );
    await page.keyboard.press("Enter");
    assert.equal(
      await popover.locator(".kt-daterange-summary").innerText(),
      shortLabel(d(15)) + " – select end date",
    );
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    assert.equal(
      await page.evaluate(() =>
        document.activeElement?.getAttribute("data-date"),
      ),
      iso(d(17)),
    );
    await page.keyboard.press("Enter");
    await page.waitForFunction(
      () => !document.querySelector(".kt-daterange-popover"),
    );
    assert.equal(
      (await trigger.innerText()).trim(),
      shortLabel(d(15)) + " – " + shortLabel(d(17)),
    );
    assert.equal(
      await status(),
      shortLabel(d(15)) + " – " + shortLabel(d(17)) + " · 3 days.",
    );
    assert(await trigger.evaluate((el) => el === document.activeElement));

    // Escape closes without committing.
    await trigger.click();
    await popover.waitFor();
    await page.keyboard.press("Escape");
    await page.waitForFunction(
      () => !document.querySelector(".kt-daterange-popover"),
    );
    assert(
      await trigger.evaluate((el) => el === document.activeElement),
      "Escape returns focus to the trigger",
    );
    assert.equal(
      (await trigger.innerText()).trim(),
      shortLabel(d(15)) + " – " + shortLabel(d(17)),
    );

    // Navigating months shifts both calendars; outside click closes.
    await trigger.click();
    await popover.waitFor();
    await popover.getByRole("button", { name: "Next month" }).click();
    assert.equal(
      await popover.locator(".kt-calendar-caption-static").nth(0).innerText(),
      monthYearLabel(addMonths(month, 1)),
    );
    assert.equal(
      await popover.locator(".kt-calendar-caption-static").nth(1).innerText(),
      monthYearLabel(addMonths(month, 2)),
    );
    await popover.getByRole("button", { name: "Previous month" }).click();
    assert.equal(
      await popover.locator(".kt-calendar-caption-static").nth(0).innerText(),
      monthYearLabel(month),
    );
    await page
      .getByRole("heading", { name: "Reporting period", exact: true })
      .click();
    await page.waitForFunction(
      () => !document.querySelector(".kt-daterange-popover"),
    );
    assert.equal(
      (await trigger.innerText()).trim(),
      shortLabel(d(15)) + " – " + shortLabel(d(17)),
    );

    // Presets commit a range and close the dialog.
    await trigger.click();
    await popover.waitFor();
    await popover.getByRole("button", { name: "Last 7 days" }).click();
    await page.waitForFunction(
      () => !document.querySelector(".kt-daterange-popover"),
    );
    const presetStart = addDays(now, -6);
    assert.equal(
      (await trigger.innerText()).trim(),
      shortLabel(presetStart) + " – " + shortLabel(now),
    );
    assert.equal(await startInput.inputValue(), iso(presetStart));
    assert.equal(await endInput.inputValue(), iso(now));
    assert.equal(
      await status(),
      shortLabel(presetStart) + " – " + shortLabel(now) + " · 7 days.",
    );
    assert(await trigger.evaluate((el) => el === document.activeElement));

    // Clear resets the picker.
    await trigger.click();
    await popover.waitFor();
    await popover.getByRole("button", { name: "Clear", exact: true }).click();
    await page.waitForFunction(
      () => !document.querySelector(".kt-daterange-popover"),
    );
    assert.equal((await trigger.innerText()).trim(), "Select dates");
    assert.equal(await startInput.inputValue(), "");
    assert.equal(await endInput.inputValue(), "");
    assert.equal(await status(), "No range selected.");
    assert(await trigger.evaluate((el) => el === document.activeElement));

    // Single-month picker and its reset control.
    const sprint = page.getByRole("button", { name: "Sprint window" });
    const initialSprint =
      shortLabel(addDays(now, 1)) + " – " + shortLabel(addDays(now, 10));
    assert.equal((await sprint.innerText()).trim(), initialSprint);
    await sprint.click();
    await popover.waitFor();
    assert.equal(await popover.locator(".kt-calendar").count(), 1);
    assert.equal(
      await popover.locator(".kt-daterange-months").getAttribute("data-months"),
      "1",
    );
    assert.equal(
      await popover.getByRole("group", { name: "Date range presets" }).count(),
      0,
    );
    await popover.locator(`[data-date="${iso(d(3))}"]`).click();
    await popover.locator(`[data-date="${iso(d(7))}"]`).click();
    await page.waitForFunction(
      () => !document.querySelector(".kt-daterange-popover"),
    );
    assert.equal(
      (await sprint.innerText()).trim(),
      shortLabel(d(3)) + " – " + shortLabel(d(7)),
    );
    await page.getByRole("button", { name: "Reset sprint" }).click();
    assert.equal((await sprint.innerText()).trim(), initialSprint);
    assert.deepEqual(problems, []);
    await context.close();
  });

  await test("date dialogs stay inside 320px and enlarged text with no overflow", async () => {
    const failures = [];
    const big = {
      ...DARK,
      density: "compact",
      uiSize: 20,
      contentSize: 22,
      codeSize: 18,
    };
    const scenarios = [
      { width: 320, height: 800, prefs: { ...big, mode: "dark" } },
      { width: 320, height: 800, prefs: { ...big, mode: "light" } },
      { width: 640, height: 800, prefs: { ...DARK, mode: "light" } },
    ];
    function checkBox(box, width, height, label) {
      if (!box) {
        failures.push(`${label}: popover has no bounding box`);
        return;
      }
      if (
        box.x < -0.5 ||
        box.y < -0.5 ||
        box.x + box.width > width + 0.5 ||
        box.y + box.height > height + 0.5
      ) {
        failures.push(
          `${label}: popover ${Math.round(box.x)},${Math.round(box.y)} ${Math.round(box.width)}x${Math.round(box.height)} leaves ${width}x${height}`,
        );
      }
    }
    for (const scenario of scenarios) {
      const tag = `${scenario.width}/${scenario.prefs.mode}`;
      const { context, page, problems } = await openPage(browser, {
        width: scenario.width,
        height: scenario.height,
        hash: "date-picker",
        prefs: scenario.prefs,
      });
      // DatePicker dialog.
      await page
        .locator(".kt-field.kt-datepicker")
        .filter({ hasText: "Deadline" })
        .getByRole("button", { name: "Choose date" })
        .click();
      const datePopover = page.locator(".kt-datepicker-popover");
      await datePopover.waitFor();
      checkBox(
        await datePopover.boundingBox(),
        scenario.width,
        scenario.height,
        `${tag}/date-picker`,
      );
      const dateOverflow = await datePopover.evaluate(
        (el) => el.scrollWidth - el.clientWidth,
      );
      if (dateOverflow > 1)
        failures.push(
          `${tag}/date-picker: dialog scrolls horizontally by ${dateOverflow}px`,
        );
      const dateMin = await minimumFontSize(page);
      if (dateMin.min < 11 - TINY)
        failures.push(
          `${tag}/date-picker: ${dateMin.min}px text "${dateMin.sample}"`,
        );
      const monthFits = await datePopover
        .locator(".kt-select-value")
        .first()
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
      if (!monthFits)
        failures.push(`${tag}/date-picker: month label is truncated`);
      await page.keyboard.press("Escape");

      // DateRangePicker dialog.
      await goto(page, "date-range-picker", "DateRangePicker");
      await page.getByRole("button", { name: "Date range" }).click();
      const rangePopover = page.locator(".kt-daterange-popover");
      await rangePopover.waitFor();
      checkBox(
        await rangePopover.boundingBox(),
        scenario.width,
        scenario.height,
        `${tag}/date-range-picker`,
      );
      const rangeOverflow = await rangePopover.evaluate(
        (el) => el.scrollWidth - el.clientWidth,
      );
      if (rangeOverflow > 1)
        failures.push(
          `${tag}/date-range-picker: dialog scrolls horizontally by ${rangeOverflow}px`,
        );
      const rangeMin = await minimumFontSize(page);
      if (rangeMin.min < 11 - TINY)
        failures.push(
          `${tag}/date-range-picker: ${rangeMin.min}px text "${rangeMin.sample}"`,
        );
      const pageOverflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      if (pageOverflow > 0)
        failures.push(
          `${tag}/date-range-picker: page overflows by ${pageOverflow}px`,
        );
      await page.keyboard.press("Escape");
      await context.close();
      failures.push(...problems);
    }
    assert.deepEqual(failures, []);
  });
} finally {
  await browser.close();
}

const passed = results.filter(Boolean).length;
console.log(`\n[datetime] ${passed}/${results.length} checks passed`);
if (passed !== results.length) process.exit(1);

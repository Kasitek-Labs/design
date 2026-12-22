import { useState } from "react";
import {
  Button,
  Calendar,
  Card,
  DatePicker,
  DateRangePicker,
  Select,
  Text,
  type DateRange,
  type DateRangePreset,
  type WeekStart,
} from "@kasitek-labs/design";
import type { ComponentSpec } from "./components/DocParts";

const GALLERY_TODAY = new Date(2026, 11, 21);

function addDays(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function formatDay(date: Date) {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function Status({ children }: { children: string }) {
  return (
    <Text
      variant="muted"
      role="status"
      style={{ display: "block", minHeight: "1.5em" }}
    >
      {children}
    </Text>
  );
}

/* -------------------------------------------------------------------------- */
/* Calendar                                                                   */
/* -------------------------------------------------------------------------- */

function CalendarDemo() {
  const [selected, setSelected] = useState<Date | null>(() => new Date());
  const [weekStart, setWeekStart] = useState<"1" | "0">("1");

  return (
    <Card className="stack-tight">
      <div className="row">
        <h2>Choose a date</h2>
        <div style={{ width: "9.5em", minWidth: 0 }}>
          <Select
            aria-label="Week starts on"
            size="sm"
            value={weekStart}
            options={[
              { value: "1", label: "Monday" },
              { value: "0", label: "Sunday" },
            ]}
            onChange={(next) => setWeekStart(next as "1" | "0")}
          />
        </div>
      </div>
      <Calendar
        selected={selected}
        onSelect={setSelected}
        weekStartsOn={Number(weekStart) as WeekStart}
      />
      <Status>
        {selected
          ? "Selected " + formatDay(selected) + "."
          : "No date selected."}
      </Status>
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* DatePicker                                                                 */
/* -------------------------------------------------------------------------- */

function isWeekend(date: Date) {
  const day = date.getDay();
  return day === 0 || day === 6;
}

function DatePickerDemo() {
  const [deadline, setDeadline] = useState<Date | null>(null);
  const [review, setReview] = useState<Date | null>(null);
  const [today] = useState(() => new Date());
  const windowStart = today;
  const windowEnd = addDays(today, 45);

  return (
    <div className="stack">
      <Card className="stack-tight">
        <h2>Deadline</h2>
        <div style={{ maxWidth: "22em", minWidth: 0 }}>
          <DatePicker
            label="Deadline"
            name="deadline"
            value={deadline}
            onChange={setDeadline}
            placeholder="Select date"
          />
        </div>
        <Status>
          {deadline
            ? "Deadline set to " + formatDay(deadline) + "."
            : "No deadline set."}
        </Status>
      </Card>
      <Card className="stack-tight">
        <h2>Working days only</h2>
        <div style={{ maxWidth: "22em", minWidth: 0 }}>
          <DatePicker
            label="Review date"
            value={review}
            onChange={setReview}
            min={windowStart}
            max={windowEnd}
            isDateDisabled={isWeekend}
            hint="Next 45 days, weekdays only."
          />
        </div>
        <div style={{ maxWidth: "22em", minWidth: 0 }}>
          <DatePicker label="Locked" defaultValue={today} disabled />
        </div>
        <Status>
          {review
            ? "Review booked for " + formatDay(review) + "."
            : "No review booked."}
        </Status>
      </Card>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* DateRangePicker                                                            */
/* -------------------------------------------------------------------------- */

const RANGE_PRESETS: DateRangePreset[] = [
  {
    label: "Last 7 days",
    getRange: (today) => ({ start: addDays(today, -6), end: today }),
  },
  {
    label: "Last 30 days",
    getRange: (today) => ({ start: addDays(today, -29), end: today }),
  },
  {
    label: "This month",
    getRange: (today) => ({
      start: new Date(today.getFullYear(), today.getMonth(), 1),
      end: today,
    }),
  },
];

function inclusiveDays(range: DateRange) {
  if (!range.start || !range.end) return 0;
  const start = new Date(
    range.start.getFullYear(),
    range.start.getMonth(),
    range.start.getDate(),
  ).getTime();
  const end = new Date(
    range.end.getFullYear(),
    range.end.getMonth(),
    range.end.getDate(),
  ).getTime();
  return Math.round((end - start) / 86_400_000) + 1;
}

function DateRangePickerDemo() {
  const [range, setRange] = useState<DateRange>({ start: null, end: null });
  const [sprint, setSprint] = useState<DateRange>(() => ({
    start: addDays(new Date(), 1),
    end: addDays(new Date(), 10),
  }));

  return (
    <div className="stack">
      <Card className="stack-tight">
        <h2>Reporting period</h2>
        <div style={{ maxWidth: "24em", minWidth: 0 }}>
          <DateRangePicker
            label="Date range"
            name="period"
            value={range}
            onChange={setRange}
            presets={RANGE_PRESETS}
          />
        </div>
        <Status>
          {range.start && range.end
            ? formatDay(range.start) +
              " – " +
              formatDay(range.end) +
              " · " +
              inclusiveDays(range) +
              " days."
            : "No range selected."}
        </Status>
      </Card>
      <Card className="stack-tight">
        <h2>Single month</h2>
        <div style={{ maxWidth: "24em", minWidth: 0 }}>
          <DateRangePicker
            aria-label="Sprint window"
            numberOfMonths={1}
            value={sprint}
            onChange={setSprint}
          />
        </div>
        <div className="row start">
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              setSprint({
                start: addDays(new Date(), 1),
                end: addDays(new Date(), 10),
              })
            }
          >
            Reset sprint
          </Button>
          <Text variant="muted">
            {formatDay(sprint.start ?? new Date())} –{" "}
            {formatDay(sprint.end ?? new Date())}
          </Text>
        </div>
      </Card>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Gallery previews                                                           */
/* -------------------------------------------------------------------------- */

const previews = {
  calendar: [
    {
      name: "Calendar",
      group: "Forms",
      keywords: "month grid days date weekday",
      example: (
        <Calendar
          defaultMonth={GALLERY_TODAY}
          selected={new Date(2026, 11, 16)}
          today={GALLERY_TODAY}
        />
      ),
    },
  ],
  datePicker: [
    {
      name: "Date picker",
      group: "Forms",
      keywords: "input calendar datepicker popup",
      example: (
        <div style={{ width: "100%" }}>
          <DatePicker
            label="Start date"
            defaultValue={new Date(2026, 11, 21)}
            today={GALLERY_TODAY}
          />
        </div>
      ),
    },
  ],
  dateRangePicker: [
    {
      name: "Date range picker",
      group: "Forms",
      keywords: "range period start end daterangepicker",
      example: (
        <div style={{ width: "100%" }}>
          <DateRangePicker
            label="Billing period"
            defaultValue={{
              start: new Date(2026, 11, 8),
              end: new Date(2026, 11, 21),
            }}
            today={GALLERY_TODAY}
          />
        </div>
      ),
    },
  ],
} satisfies Record<string, ComponentSpec["previews"]>;

/* -------------------------------------------------------------------------- */
/* Documentation specs                                                        */
/* -------------------------------------------------------------------------- */

export const datetimeSpecs: ComponentSpec[] = [
  {
    id: "calendar",
    previews: previews.calendar,
    title: "Calendar",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Month grid with single or range highlighting, month and year jumps, and full keyboard navigation.",
    demo: CalendarDemo,
    props: [
      {
        name: "selected / onSelect",
        type: "Date | null / (date: Date) => void",
        defaultValue: "—",
        notes: "Single-date selection",
      },
      {
        name: "rangeStart / rangeEnd",
        type: "Date | null",
        defaultValue: "—",
        notes: "Inclusive range highlight; the range is sorted automatically",
      },
      {
        name: "month / defaultMonth / onMonthChange",
        type: "Date",
        defaultValue: "today",
        notes: "Controlled or uncontrolled visible month",
      },
      {
        name: "min / max / isDateDisabled",
        type: "Date / (date: Date) => boolean",
        defaultValue: "—",
        notes: "Bounds and unavailable days; the keyboard skips disabled dates",
      },
      {
        name: "weekStartsOn",
        type: "0–6",
        defaultValue: "1",
        notes: "0 is Sunday, 1 is Monday",
      },
      {
        name: "locale / today",
        type: "string / Date",
        defaultValue: "'en-US' / now",
        notes: "Formatting locale and a fixed current date for snapshots",
      },
      {
        name: "navigation / autoFocus / label",
        type: "boolean / boolean / string",
        defaultValue: "true / false / month name",
        notes: "Caption controls, initial focus and the grid's accessible name",
      },
    ],
    accessibility: [
      "The month is a role='grid' with weekday headers; each day button carries its full date as an accessible name and aria-current='date' for today.",
      "Roving tabindex keeps one day in the tab order: arrow keys move by day or week, Home and End reach the week edges, PageUp and PageDown change month, and Shift+PageDown jumps a year.",
      "Range days expose aria-selected on their gridcells; disabled days are skipped by arrow keys and cannot be selected.",
      "Month and year selects plus the previous and next buttons stay in the normal tab order and disable themselves at min/max bounds.",
    ],
    code: `import { Calendar } from '@kasitek-labs/design'

const [date, setDate] = useState<Date | null>(null)

<Calendar
  selected={date}
  onSelect={setDate}
  min={new Date()}
  weekStartsOn={1}
/>`,
  },
  {
    id: "date-picker",
    previews: previews.datePicker,
    title: "DatePicker",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Editable date field with a top-layer calendar dialog, typed entry, validation and clear.",
    demo: DatePickerDemo,
    props: [
      {
        name: "value / defaultValue / onChange",
        type: "Date | null / (date: Date | null) => void",
        defaultValue: "null",
        notes: "Controlled or uncontrolled selection",
      },
      {
        name: "label / placeholder",
        type: "ReactNode / string",
        defaultValue: "'Select date'",
        notes: "Visible label above the field",
      },
      {
        name: "min / max / isDateDisabled",
        type: "Date / (date: Date) => boolean",
        defaultValue: "—",
        notes: "Validated for typed dates, the calendar and Today",
      },
      {
        name: "error / hint / invalid / required",
        type: "string / string / boolean / boolean",
        defaultValue: "—",
        notes:
          "External error plus internal messages for invalid or unavailable dates",
      },
      {
        name: "clearable",
        type: "boolean",
        defaultValue: "true",
        notes: "Shows a clear button when a date is set",
      },
      {
        name: "formatDate / parseDate",
        type: "(date: Date) => string / (text: string) => Date | null",
        defaultValue: "short locale format / ISO, numeric, month names",
        notes: "Override display formatting and typed parsing",
      },
      {
        name: "name",
        type: "string",
        defaultValue: "—",
        notes: "Adds a hidden input carrying the ISO date (YYYY-MM-DD)",
      },
    ],
    accessibility: [
      "The calendar toggle is a button with aria-haspopup='dialog', aria-expanded and aria-controls; opening moves focus to the selected or today's day in the calendar grid.",
      "Escape, the toggle and choosing a day close the dialog and return focus to the toggle; clicking or tabbing outside closes it without stealing focus.",
      "Typed entry accepts ISO, numeric and month-name dates; errors are announced through role='alert' and linked with aria-describedby.",
      "Enter commits typed text, ArrowDown opens the calendar, and the calendar keeps the same keyboard grid support as Calendar.",
    ],
    code: `import { DatePicker } from '@kasitek-labs/design'

const [date, setDate] = useState<Date | null>(null)

<DatePicker
  label="Deadline"
  name="deadline"
  value={date}
  onChange={setDate}
  min={new Date()}
  isDateDisabled={(day) => day.getDay() === 0 || day.getDay() === 6}
/>`,
  },
  {
    id: "date-range-picker",
    previews: previews.dateRangePicker,
    title: "DateRangePicker",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Two-month range dialog with hover preview, presets, clear and keyboard selection.",
    demo: DateRangePickerDemo,
    props: [
      {
        name: "value / defaultValue / onChange",
        type: "{ start: Date | null; end: Date | null }",
        defaultValue: "{ start: null, end: null }",
        notes: "Controlled or uncontrolled range; reversed picks are sorted",
      },
      {
        name: "label / placeholder",
        type: "ReactNode / string",
        defaultValue: "'Select dates'",
        notes: "Visible label above the trigger",
      },
      {
        name: "numberOfMonths",
        type: "1 | 2",
        defaultValue: "2",
        notes:
          "Two months share one navigation row and stack on narrow screens",
      },
      {
        name: "presets",
        type: "{ label, getRange: (today: Date) => DateRange }[]",
        defaultValue: "—",
        notes: "Shortcut buttons such as Last 7 days or This month",
      },
      {
        name: "min / max / isDateDisabled",
        type: "Date / (date: Date) => boolean",
        defaultValue: "—",
        notes: "Applied to both calendars and preset ranges",
      },
      {
        name: "clearable",
        type: "boolean",
        defaultValue: "true",
        notes: "Adds a Clear action in the footer",
      },
      {
        name: "name",
        type: "string",
        defaultValue: "—",
        notes: "Adds hidden inputs named `${name}-start` and `${name}-end`",
      },
    ],
    accessibility: [
      "The trigger is a button with aria-haspopup='dialog', aria-expanded and aria-controls; opening moves focus into the first calendar and Escape closes and returns focus to the trigger.",
      "The first day click sets the start; hovering previews the range and the second click commits it, sorting picks made in reverse.",
      "Both months keep Calendar's grid keyboard support; Previous and Next month buttons share one navigation row.",
      "A polite live region announces the pending range while a Clear action and presets appear as regular buttons.",
    ],
    code: `import { DateRangePicker } from '@kasitek-labs/design'

const [range, setRange] = useState({ start: null, end: null })

<DateRangePicker
  label="Date range"
  value={range}
  onChange={setRange}
  presets={[
    { label: 'Last 7 days', getRange: (today) => ({ start: addDays(today, -6), end: today }) },
  ]}
/>`,
  },
];

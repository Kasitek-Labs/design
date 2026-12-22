import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { Button, IconButton } from "./primitives.js";
import { Select } from "./controls.js";
import {
  useDismiss,
  useFloatingLayer,
  usePortalContainer,
  type PopoverPlacement,
} from "./floating.js";

/* -------------------------------------------------------------------------- */
/* Date helpers                                                               */
/* -------------------------------------------------------------------------- */

export type WeekStart = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface DateRange {
  start: Date | null;
  end: Date | null;
}

export interface DateRangePreset {
  label: string;
  getRange: (today: Date) => DateRange;
}

function cx(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function sameDay(a: Date | null | undefined, b: Date | null | undefined) {
  return (
    !!a &&
    !!b &&
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function sameMonth(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

function compareDays(a: Date, b: Date) {
  const left = startOfDay(a).getTime();
  const right = startOfDay(b).getTime();
  return left < right ? -1 : left > right ? 1 : 0;
}

function addDays(date: Date, amount: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount);
}

function addMonths(date: Date, amount: number) {
  const first = new Date(date.getFullYear(), date.getMonth() + amount, 1);
  return new Date(
    first.getFullYear(),
    first.getMonth(),
    Math.min(
      date.getDate(),
      daysInMonth(first.getFullYear(), first.getMonth()),
    ),
  );
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function addMonthsToFirst(date: Date, amount: number) {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

function startOfWeek(date: Date, weekStartsOn: WeekStart) {
  const offset = (date.getDay() - weekStartsOn + 7) % 7;
  return addDays(date, -offset);
}

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

/** Local calendar date as YYYY-MM-DD (no timezone shift). */
export function toISODate(date: Date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function validDate(year: number, month: number, day: number) {
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  const date = new Date(year, month, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

const MONTH_NAMES = [
  ["jan", "january"],
  ["feb", "february"],
  ["mar", "march"],
  ["apr", "april"],
  ["may", "may"],
  ["jun", "june"],
  ["jul", "july"],
  ["aug", "august"],
  ["sep", "september"],
  ["oct", "october"],
  ["nov", "november"],
  ["dec", "december"],
] as const;

function monthFromName(token: string) {
  const lower = token.toLowerCase().replace(/\.$/, "");
  if (lower.length < 3) return -1;
  return MONTH_NAMES.findIndex(
    ([short, long]) =>
      lower === short || lower === long || long.startsWith(lower),
  );
}

/**
 * Parses ISO dates (2026-12-21), numeric dates (12/21/2026, 21/12/2026) and
 * month-name dates (Dec 21, 2026 / 21 Dec 2026). Returns null when invalid.
 */
export function parseDateInput(text: string, today: Date = new Date()) {
  const raw = text.trim();
  if (!raw) return null;
  let match = raw.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (match) return validDate(+match[1], +match[2] - 1, +match[3]);
  match = raw.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (match) {
    const first = +match[1];
    const second = +match[2];
    let year = +match[3];
    if (year < 100) year += year < 50 ? 2000 : 1900;
    let month = first;
    let day = second;
    if (first > 12 && second <= 12) {
      month = second;
      day = first;
    }
    return validDate(year, month - 1, day);
  }
  const cleaned = raw
    .replace(/(\d)(st|nd|rd|th)\b/gi, "$1")
    .replace(/,/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const tokens = cleaned.split(" ");
  let month = -1;
  let day = -1;
  let year = -1;
  const numbers: number[] = [];
  for (const token of tokens) {
    if (/^\d+$/.test(token)) {
      numbers.push(+token);
      continue;
    }
    if (!/^[a-z]+\.?$/i.test(token)) return null;
    const found = monthFromName(token);
    if (found < 0 || month >= 0) return null;
    month = found;
  }
  if (month < 0) return null;
  for (const number of numbers) {
    if (year < 0 && (number >= 1000 || (numbers.length === 2 && number > 31))) {
      year = number;
    } else if (day < 0) {
      day = number;
    } else if (year < 0) {
      year = number;
    } else {
      return null;
    }
  }
  if (year < 0) year = today.getFullYear();
  if (year < 100) year += year < 50 ? 2000 : 1900;
  if (day < 0) return null;
  return validDate(year, month, day);
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function dateFormatter(locale: string, options: Intl.DateTimeFormatOptions) {
  const key = locale + "|" + JSON.stringify(options);
  let formatter = formatterCache.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options);
    formatterCache.set(key, formatter);
  }
  return formatter;
}

function formatShortDate(date: Date, locale: string) {
  return dateFormatter(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

function formatFullDate(date: Date, locale: string) {
  return dateFormatter(locale, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

function formatMonthYear(date: Date, locale: string) {
  return dateFormatter(locale, { year: "numeric", month: "long" }).format(date);
}

function monthNames(locale: string) {
  return MONTH_NAMES.map((_, index) =>
    dateFormatter(locale, { month: "long" }).format(new Date(2021, index, 1)),
  );
}

function weekdayNames(locale: string, weekStartsOn: WeekStart) {
  // 2023-01-01 is a Sunday, so this yields every weekday in display order.
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(2023, 0, 1 + ((weekStartsOn + index) % 7));
    return {
      short: dateFormatter(locale, { weekday: "short" }).format(date),
      long: dateFormatter(locale, { weekday: "long" }).format(date),
    };
  });
}

interface DayBounds {
  min?: Date;
  max?: Date;
  isDateDisabled?: (date: Date) => boolean;
}

function dayAllowed(date: Date, bounds: DayBounds) {
  const day = startOfDay(date);
  if (bounds.min && compareDays(day, bounds.min) < 0) return false;
  if (bounds.max && compareDays(day, bounds.max) > 0) return false;
  return !bounds.isDateDisabled?.(day);
}

function firstAllowedInMonth(month: Date, bounds: DayBounds) {
  const total = daysInMonth(month.getFullYear(), month.getMonth());
  for (let day = 1; day <= total; day++) {
    const date = new Date(month.getFullYear(), month.getMonth(), day);
    if (dayAllowed(date, bounds)) return date;
  }
  return null;
}

function resolveFocusDay(
  candidates: Array<Date | null | undefined>,
  month: Date,
  bounds: DayBounds,
  today: Date,
) {
  for (const candidate of candidates) {
    if (
      candidate &&
      sameMonth(candidate, month) &&
      dayAllowed(candidate, bounds)
    ) {
      return startOfDay(candidate);
    }
  }
  if (sameMonth(today, month) && dayAllowed(today, bounds)) return today;
  return firstAllowedInMonth(month, bounds);
}

function rangeBounds(start?: Date | null, end?: Date | null) {
  if (!start && !end) return null;
  let low = startOfDay((start ?? end)!);
  let high = startOfDay((end ?? start)!);
  if (compareDays(low, high) > 0) [low, high] = [high, low];
  return { low, high };
}

function monthWithinBounds(month: Date, bounds: DayBounds) {
  let target = startOfMonth(month);
  if (bounds.min) {
    const minMonth = startOfMonth(bounds.min);
    if (compareDays(target, minMonth) < 0) target = minMonth;
  }
  if (bounds.max) {
    const maxMonth = startOfMonth(bounds.max);
    if (compareDays(target, maxMonth) > 0) target = maxMonth;
  }
  return target;
}

/* -------------------------------------------------------------------------- */
/* Calendar                                                                   */
/* -------------------------------------------------------------------------- */

export interface CalendarProps {
  /** Displayed month (any date in it). Controlled when provided with onMonthChange. */
  month?: Date;
  defaultMonth?: Date;
  onMonthChange?: (month: Date) => void;
  /** Selected date for single-date selection. */
  selected?: Date | null;
  onSelect?: (date: Date) => void;
  /** Inclusive range highlight; range is sorted automatically. */
  rangeStart?: Date | null;
  rangeEnd?: Date | null;
  onDayHover?: (date: Date | null) => void;
  min?: Date;
  max?: Date;
  isDateDisabled?: (date: Date) => boolean;
  /** 0 = Sunday, 1 = Monday (default). */
  weekStartsOn?: WeekStart;
  locale?: string;
  /** Overrides the current date; useful for tests and snapshots. */
  today?: Date;
  /** Month/year controls and previous/next buttons. Set false for embedded calendars. */
  navigation?: boolean;
  /** Focus the active day when the calendar mounts. */
  autoFocus?: boolean;
  /** Accessible name for the day grid; defaults to the visible month and year. */
  label?: string;
  className?: string;
}

export function Calendar({
  month: monthProp,
  defaultMonth,
  onMonthChange,
  selected = null,
  onSelect,
  rangeStart = null,
  rangeEnd = null,
  onDayHover,
  min,
  max,
  isDateDisabled,
  weekStartsOn = 1,
  locale = "en-US",
  today,
  navigation = true,
  autoFocus = false,
  label,
  className,
}: CalendarProps) {
  const todayDay = useMemo(() => startOfDay(today ?? new Date()), [today]);
  const bounds = useMemo<DayBounds>(
    () => ({
      min: min ? startOfDay(min) : undefined,
      max: max ? startOfDay(max) : undefined,
      isDateDisabled,
    }),
    [min, max, isDateDisabled],
  );
  const [internalMonth, setInternalMonth] = useState(() =>
    monthWithinBounds(defaultMonth ?? selected ?? todayDay, bounds),
  );
  const viewMonth = startOfMonth(monthProp ?? internalMonth);
  const [focusedDay, setFocusedDay] = useState<Date | null>(() =>
    resolveFocusDay([selected, rangeStart], viewMonth, bounds, todayDay),
  );
  const gridRef = useRef<HTMLTableElement>(null);
  const pendingFocus = useRef<Date | null>(null);
  const tabStopRef = useRef<Date | null>(null);

  const firstEnabled = firstAllowedInMonth(viewMonth, bounds);
  const tabStop =
    focusedDay &&
    sameMonth(focusedDay, viewMonth) &&
    dayAllowed(focusedDay, bounds)
      ? focusedDay
      : firstEnabled;
  tabStopRef.current = tabStop;
  const range = rangeBounds(rangeStart, rangeEnd);
  const months = monthNames(locale);
  const weekdays = weekdayNames(locale, weekStartsOn);
  const year = viewMonth.getFullYear();
  const monthIndex = viewMonth.getMonth();

  const yearOptions = useMemo(() => {
    const current = todayDay.getFullYear();
    const lowYear = bounds.min ? bounds.min.getFullYear() : current - 100;
    const highYear = bounds.max ? bounds.max.getFullYear() : current + 25;
    const first = Math.min(lowYear, year);
    const last = Math.max(highYear, year);
    const options: Array<{ value: string; label: string }> = [];
    for (let y = first; y <= last; y++) {
      options.push({ value: String(y), label: String(y) });
    }
    return options;
  }, [bounds.min, bounds.max, todayDay, year]);

  const monthOptions = useMemo(
    () => months.map((name, index) => ({ value: String(index), label: name })),
    [months],
  );

  // Rendered weeks for the visible month (leading/trailing blanks stay empty).
  const weeks = useMemo(() => {
    const firstOfMonth = new Date(year, monthIndex, 1);
    const lead = (firstOfMonth.getDay() - weekStartsOn + 7) % 7;
    const total = daysInMonth(year, monthIndex);
    const cells: Array<Date | null> = [];
    for (let i = 0; i < lead; i++) cells.push(null);
    for (let day = 1; day <= total; day++) {
      cells.push(new Date(year, monthIndex, day));
    }
    while (cells.length % 7 !== 0) cells.push(null);
    const rows: Array<Array<Date | null>> = [];
    for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
    return rows;
  }, [year, monthIndex, weekStartsOn]);

  const canGoPrevious =
    navigation &&
    (!bounds.min || compareDays(viewMonth, startOfMonth(bounds.min)) > 0);
  const canGoNext =
    navigation &&
    (!bounds.max || compareDays(viewMonth, startOfMonth(bounds.max)) < 0);

  function setViewMonth(next: Date) {
    const normalized = monthWithinBounds(next, bounds);
    if (monthProp === undefined) setInternalMonth(normalized);
    onMonthChange?.(normalized);
  }

  function goToMonth(next: Date, preferred?: Date | null) {
    const target = monthWithinBounds(next, bounds);
    if (!navigation) return;
    setViewMonth(target);
    setFocusedDay(
      resolveFocusDay(
        [preferred, selected, rangeStart],
        target,
        bounds,
        todayDay,
      ),
    );
  }

  function changeMonth(nextMonth: number) {
    const target = new Date(year, nextMonth, 1);
    const preferred = new Date(
      target.getFullYear(),
      target.getMonth(),
      Math.min(
        focusedDay?.getDate() ?? 1,
        daysInMonth(target.getFullYear(), target.getMonth()),
      ),
    );
    goToMonth(target, preferred);
  }

  function changeYear(nextYear: number) {
    const target = new Date(nextYear, monthIndex, 1);
    const preferred = new Date(
      nextYear,
      monthIndex,
      Math.min(focusedDay?.getDate() ?? 1, daysInMonth(nextYear, monthIndex)),
    );
    goToMonth(target, preferred);
  }

  function focusDayButton(date: Date | null) {
    if (!date) return;
    const node = gridRef.current?.querySelector<HTMLButtonElement>(
      `[data-date="${toISODate(date)}"]`,
    );
    node?.focus({ preventScroll: false });
  }

  useLayoutEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    if (sameMonth(target, viewMonth)) {
      const node = gridRef.current?.querySelector<HTMLButtonElement>(
        `[data-date="${toISODate(target)}"]`,
      );
      if (node) {
        node.focus({ preventScroll: false });
        return;
      }
    }
    focusDayButton(tabStopRef.current);
  }, [focusedDay, viewMonth]);

  useEffect(() => {
    if (!autoFocus) return;
    const target = tabStopRef.current;
    if (!target) return;
    const node = gridRef.current?.querySelector<HTMLButtonElement>(
      `[data-date="${toISODate(target)}"]`,
    );
    node?.focus({ preventScroll: true });
    // Only on mount: opening the popover should land on the active day.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function moveFocus(next: Date | null) {
    if (!next) return;
    pendingFocus.current = next;
    setFocusedDay(next);
    const nextMonth = startOfMonth(next);
    if (!sameMonth(nextMonth, viewMonth)) setViewMonth(nextMonth);
  }

  function stepEnabled(from: Date, direction: 1 | -1, stepDays: number) {
    let cursor = addDays(from, direction * stepDays);
    for (let i = 0; i < 400; i++) {
      if (bounds.min && compareDays(cursor, bounds.min) < 0) return null;
      if (bounds.max && compareDays(cursor, bounds.max) > 0) return null;
      if (dayAllowed(cursor, bounds)) return cursor;
      cursor = addDays(cursor, direction);
    }
    return null;
  }

  function allowedInRange(start: Date, end: Date, direction: 1 | -1) {
    let cursor = direction > 0 ? start : end;
    while (compareDays(cursor, direction > 0 ? end : start) * direction <= 0) {
      if (dayAllowed(cursor, bounds)) return cursor;
      cursor = addDays(cursor, direction);
    }
    return null;
  }

  function jumpMonth(from: Date, monthsToAdd: number) {
    const target = addMonths(from, monthsToAdd);
    if (dayAllowed(target, bounds)) return target;
    const direction = monthsToAdd > 0 ? 1 : -1;
    let cursor = target;
    while (sameMonth(cursor, target)) {
      if (dayAllowed(cursor, bounds)) return cursor;
      cursor = addDays(cursor, direction);
    }
    return null;
  }

  function handleGridKeyDown(event: ReactKeyboardEvent<HTMLTableElement>) {
    const active = document.activeElement as HTMLElement | null;
    const iso = active?.getAttribute?.("data-date");
    if (!iso) return;
    const current = focusedDay ?? parseDateInput(iso, todayDay);
    if (!current) return;
    const key = event.key;
    let next: Date | null = null;
    if (key === "ArrowLeft") next = stepEnabled(current, -1, 1);
    else if (key === "ArrowRight") next = stepEnabled(current, 1, 1);
    else if (key === "ArrowUp") next = stepEnabled(current, -1, 7);
    else if (key === "ArrowDown") next = stepEnabled(current, 1, 7);
    else if (key === "Home") {
      const start = startOfWeek(current, weekStartsOn);
      next = allowedInRange(start, addDays(start, 6), 1);
    } else if (key === "End") {
      const start = startOfWeek(current, weekStartsOn);
      next = allowedInRange(start, addDays(start, 6), -1);
    } else if (key === "PageUp") {
      next = jumpMonth(current, event.shiftKey ? -12 : -1);
    } else if (key === "PageDown") {
      next = jumpMonth(current, event.shiftKey ? 12 : 1);
    } else {
      return;
    }
    if (!next) return;
    event.preventDefault();
    moveFocus(next);
  }

  function choose(day: Date) {
    if (!dayAllowed(day, bounds)) return;
    setFocusedDay(day);
    onSelect?.(day);
  }

  return (
    <div
      className={cx("kt-calendar", className)}
      onMouseLeave={onDayHover ? () => onDayHover(null) : undefined}
    >
      {navigation ? (
        <div className="kt-calendar-caption">
          <IconButton
            label="Previous month"
            size="sm"
            disabled={!canGoPrevious}
            onClick={() => goToMonth(addMonthsToFirst(viewMonth, -1))}
          >
            <ChevronLeft />
          </IconButton>
          <Select
            aria-label="Month"
            size="sm"
            value={String(monthIndex)}
            options={monthOptions}
            onChange={(next) => changeMonth(Number(next))}
          />
          <Select
            aria-label="Year"
            size="sm"
            value={String(year)}
            options={yearOptions}
            onChange={(next) => changeYear(Number(next))}
          />
          <IconButton
            label="Next month"
            size="sm"
            disabled={!canGoNext}
            onClick={() => goToMonth(addMonthsToFirst(viewMonth, 1))}
          >
            <ChevronRight />
          </IconButton>
        </div>
      ) : (
        <div className="kt-calendar-caption kt-calendar-caption-static">
          {formatMonthYear(viewMonth, locale)}
        </div>
      )}
      <table
        ref={gridRef}
        role="grid"
        className="kt-calendar-grid"
        aria-label={label ?? formatMonthYear(viewMonth, locale)}
        onKeyDown={handleGridKeyDown}
      >
        <thead>
          <tr>
            {weekdays.map((weekday) => (
              <th key={weekday.long} scope="col">
                <abbr title={weekday.long}>{weekday.short}</abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, weekIndex) => (
            <tr key={weekIndex}>
              {week.map((day, dayIndex) => {
                if (!day) {
                  return (
                    <td
                      key={"empty-" + dayIndex}
                      role="gridcell"
                      className="kt-calendar-empty"
                    />
                  );
                }
                const disabled = !dayAllowed(day, bounds);
                const isSelected = sameDay(selected, day);
                const isToday = sameDay(todayDay, day);
                const isStart = !!range && sameDay(range.low, day);
                const isEnd = !!range && sameDay(range.high, day);
                const inRange =
                  !!range &&
                  compareDays(day, range.low) >= 0 &&
                  compareDays(day, range.high) <= 0;
                const strictlyInside = !!range && inRange && !isStart && !isEnd;
                const isTabStop = !disabled && sameDay(tabStop, day);
                return (
                  <td
                    key={toISODate(day)}
                    role="gridcell"
                    aria-selected={isSelected || inRange}
                  >
                    <button
                      type="button"
                      className="kt-calendar-day"
                      data-date={toISODate(day)}
                      tabIndex={isTabStop ? 0 : -1}
                      disabled={disabled}
                      aria-label={formatFullDate(day, locale)}
                      aria-current={isToday ? "date" : undefined}
                      data-today={isToday || undefined}
                      data-selected={isSelected || undefined}
                      data-range-start={isStart || undefined}
                      data-range-end={isEnd || undefined}
                      data-in-range={strictlyInside || undefined}
                      onClick={() => choose(day)}
                      onFocus={() => setFocusedDay(day)}
                      onMouseEnter={() => {
                        if (!disabled) onDayHover?.(day);
                      }}
                    >
                      {day.getDate()}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* DatePicker                                                                 */
/* -------------------------------------------------------------------------- */

export interface DatePickerProps {
  value?: Date | null;
  defaultValue?: Date | null;
  onChange?: (date: Date | null) => void;
  /** Visible label above the field. */
  label?: ReactNode;
  placeholder?: string;
  /** Adds a hidden input carrying the ISO date (YYYY-MM-DD). */
  name?: string;
  id?: string;
  min?: Date;
  max?: Date;
  isDateDisabled?: (date: Date) => boolean;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
  /** External error message; internal typed-entry errors are shown as well. */
  error?: string;
  hint?: string;
  clearable?: boolean;
  /** 0 = Sunday, 1 = Monday (default). */
  weekStartsOn?: WeekStart;
  locale?: string;
  formatDate?: (date: Date) => string;
  parseDate?: (text: string) => Date | null;
  today?: Date;
  placement?: PopoverPlacement;
  /** Accessible name for the calendar dialog. */
  dialogLabel?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  className?: string;
}

function constraintMessage(
  day: Date,
  bounds: DayBounds,
  locale: string,
  format: (date: Date) => string,
) {
  if (bounds.min && compareDays(day, bounds.min) < 0) {
    if (bounds.max) {
      return `Choose a date between ${format(bounds.min)} and ${format(bounds.max)}.`;
    }
    return `Choose a date on or after ${format(bounds.min)}.`;
  }
  if (bounds.max && compareDays(day, bounds.max) > 0) {
    return `Choose a date on or before ${format(bounds.max)}.`;
  }
  if (bounds.isDateDisabled?.(day)) return "This date is unavailable.";
  return null;
}

export function DatePicker({
  value,
  defaultValue = null,
  onChange,
  label,
  placeholder = "Select date",
  name,
  id,
  min,
  max,
  isDateDisabled,
  disabled = false,
  required = false,
  invalid = false,
  error,
  hint,
  clearable = true,
  weekStartsOn = 1,
  locale = "en-US",
  formatDate,
  parseDate,
  today,
  placement = "bottom-start",
  dialogLabel = "Choose date",
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  className,
}: DatePickerProps) {
  const uid = useId();
  const baseId = "kt-datepicker-" + uid.replace(/[^a-zA-Z0-9_-]/g, "");
  const inputId = id ?? baseId + "-input";
  const noteId = baseId + "-note";
  const dialogId = baseId + "-dialog";
  const controlRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [uncontrolled, setUncontrolled] = useState<Date | null>(
    defaultValue ? startOfDay(defaultValue) : null,
  );
  const current =
    value !== undefined ? (value ? startOfDay(value) : null) : uncontrolled;
  const todayDay = useMemo(() => startOfDay(today ?? new Date()), [today]);
  const bounds = useMemo<DayBounds>(
    () => ({
      min: min ? startOfDay(min) : undefined,
      max: max ? startOfDay(max) : undefined,
      isDateDisabled,
    }),
    [min, max, isDateDisabled],
  );
  const format = useCallback(
    (date: Date) =>
      formatDate ? formatDate(date) : formatShortDate(date, locale),
    [formatDate, locale],
  );
  const [text, setText] = useState(() => (current ? format(current) : ""));
  const [localError, setLocalError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const container = usePortalContainer(open, controlRef);
  const currentKey = current ? toISODate(current) : "";

  useFloatingLayer({
    open,
    container,
    anchorRef: controlRef,
    layerRef,
    placement,
    offset: 6,
  });

  useDismiss({
    open,
    anchorRef: controlRef,
    layerRef,
    onDismiss: (reason) => {
      setOpen(false);
      if (reason === "escape")
        toggleRef.current?.focus({ preventScroll: true });
    },
  });

  // Typing stays in sync with value changes without clobbering drafts.
  useEffect(() => {
    setText(current ? format(current) : "");
    setLocalError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentKey]);

  useEffect(() => {
    if (disabled && open) setOpen(false);
  }, [disabled, open]);

  useEffect(() => {
    if (!open) return;
    function onFocusIn(event: FocusEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      if (
        controlRef.current?.contains(target) ||
        layerRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    }
    document.addEventListener("focusin", onFocusIn);
    return () => document.removeEventListener("focusin", onFocusIn);
  }, [open]);

  const message = error ?? localError;
  const describedBy =
    cx(ariaDescribedBy, message || hint ? noteId : undefined) || undefined;

  function commit(date: Date | null) {
    setLocalError(null);
    setText(date ? format(date) : "");
    if (value === undefined) setUncontrolled(date ? startOfDay(date) : null);
    onChange?.(date ? startOfDay(date) : null);
  }

  function commitText() {
    const trimmed = text.trim();
    if (!trimmed) {
      if (required) {
        setLocalError("Enter a date.");
        return false;
      }
      commit(null);
      return true;
    }
    const parsed = parseDate
      ? parseDate(trimmed)
      : parseDateInput(trimmed, todayDay);
    if (!parsed || Number.isNaN(parsed.getTime())) {
      setLocalError("Enter a valid date, like " + toISODate(todayDay) + ".");
      return false;
    }
    const day = startOfDay(parsed);
    const problem = constraintMessage(day, bounds, locale, format);
    if (problem) {
      setLocalError(problem);
      return false;
    }
    commit(day);
    return true;
  }

  function openCalendar() {
    if (disabled) return;
    setOpen(true);
  }

  function closeToToggle() {
    setOpen(false);
    toggleRef.current?.focus({ preventScroll: true });
  }

  function pick(day: Date) {
    if (!dayAllowed(day, bounds)) return;
    commit(day);
    closeToToggle();
  }

  const todayProblem = constraintMessage(todayDay, bounds, locale, format);

  return (
    <div
      className={cx("kt-field", "kt-datepicker", className)}
      data-open={open || undefined}
    >
      {label ? <label htmlFor={inputId}>{label}</label> : null}
      <div ref={controlRef} className="kt-datepicker-control">
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          className="kt-input kt-datepicker-input"
          value={text}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          autoComplete="off"
          spellCheck={false}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          aria-invalid={invalid || !!message || undefined}
          aria-describedby={describedBy}
          onChange={(event) => {
            setText(event.target.value);
            if (localError) setLocalError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              if (commitText() && open) closeToToggle();
            } else if (
              !open &&
              (event.key === "ArrowDown" ||
                (event.altKey && event.key === "ArrowDown"))
            ) {
              event.preventDefault();
              if (text.trim() !== (current ? format(current) : "")) {
                commitText();
              }
              openCalendar();
            } else if (open && event.key === "Escape") {
              event.preventDefault();
              closeToToggle();
            }
          }}
          onBlur={() => {
            const formatted = current ? format(current) : "";
            if (text === formatted) return;
            const trimmed = text.trim();
            if (!trimmed) {
              if (required) {
                setLocalError("Enter a date.");
                return;
              }
              setLocalError(null);
              commit(null);
              return;
            }
            const parsed = parseDate
              ? parseDate(trimmed)
              : parseDateInput(trimmed, todayDay);
            if (parsed) {
              const day = startOfDay(parsed);
              const problem = constraintMessage(day, bounds, locale, format);
              if (problem) setLocalError(problem);
              else {
                setLocalError(null);
                setText(format(day));
                if (!sameDay(day, current)) {
                  if (value === undefined) setUncontrolled(day);
                  onChange?.(day);
                }
              }
            } else {
              setLocalError(
                "Enter a valid date, like " + toISODate(todayDay) + ".",
              );
            }
          }}
        />
        <div className="kt-datepicker-actions">
          {clearable && current && !disabled ? (
            <IconButton
              label="Clear date"
              onClick={() => {
                commit(null);
                if (open) closeToToggle();
                else inputRef.current?.focus({ preventScroll: true });
              }}
            >
              <X />
            </IconButton>
          ) : null}
          <IconButton
            ref={toggleRef}
            label={open ? "Close calendar" : "Choose date"}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls={open ? dialogId : undefined}
            disabled={disabled}
            onClick={() => {
              if (open) closeToToggle();
              else openCalendar();
            }}
          >
            <CalendarDays />
          </IconButton>
        </div>
        {name ? (
          <input
            type="hidden"
            name={name}
            value={current ? toISODate(current) : ""}
          />
        ) : null}
      </div>
      {open && container
        ? createPortal(
            <div
              ref={layerRef}
              id={dialogId}
              role="dialog"
              aria-label={dialogLabel}
              className="kt-datepicker-popover kt-floating"
              data-kt-floating=""
              tabIndex={-1}
            >
              <Calendar
                defaultMonth={current ?? todayDay}
                selected={current}
                onSelect={pick}
                min={bounds.min}
                max={bounds.max}
                isDateDisabled={isDateDisabled}
                weekStartsOn={weekStartsOn}
                locale={locale}
                today={todayDay}
                autoFocus
              />
              <div className="kt-datepicker-footer">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={!!todayProblem}
                  onClick={() => {
                    if (!dayAllowed(todayDay, bounds)) return;
                    commit(todayDay);
                    closeToToggle();
                  }}
                >
                  Today
                </Button>
              </div>
            </div>,
            container,
          )
        : null}
      {message || hint ? (
        <span
          id={noteId}
          role={message ? "alert" : undefined}
          className={message ? "kt-error" : "kt-muted"}
        >
          {message ?? hint}
        </span>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* DateRangePicker                                                            */
/* -------------------------------------------------------------------------- */

export interface DateRangePickerProps {
  value?: DateRange;
  defaultValue?: DateRange;
  onChange?: (range: DateRange) => void;
  label?: ReactNode;
  placeholder?: string;
  /** Adds hidden inputs named `${name}-start` and `${name}-end` (ISO dates). */
  name?: string;
  id?: string;
  min?: Date;
  max?: Date;
  isDateDisabled?: (date: Date) => boolean;
  disabled?: boolean;
  clearable?: boolean;
  /** 1 or 2 months side by side (default 2; stacks on narrow screens). */
  numberOfMonths?: 1 | 2;
  presets?: readonly DateRangePreset[];
  /** 0 = Sunday, 1 = Monday (default). */
  weekStartsOn?: WeekStart;
  locale?: string;
  formatDate?: (date: Date) => string;
  today?: Date;
  placement?: PopoverPlacement;
  /** Accessible name for the dialog. */
  dialogLabel?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  className?: string;
}

function normalizeRange(range: DateRange | undefined | null): DateRange {
  let start = range?.start ? startOfDay(range.start) : null;
  let end = range?.end ? startOfDay(range.end) : null;
  if (start && end && compareDays(start, end) > 0) [start, end] = [end, start];
  return { start, end };
}

export function DateRangePicker({
  value,
  defaultValue,
  onChange,
  label,
  placeholder = "Select dates",
  name,
  id,
  min,
  max,
  isDateDisabled,
  disabled = false,
  clearable = true,
  numberOfMonths = 2,
  presets,
  weekStartsOn = 1,
  locale = "en-US",
  formatDate,
  today,
  placement = "bottom-start",
  dialogLabel = "Choose date range",
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  className,
}: DateRangePickerProps) {
  const uid = useId();
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, "");
  const triggerId = id ?? "kt-daterange-" + safeUid + "-trigger";
  const labelId = "kt-daterange-" + safeUid + "-label";
  const dialogId = "kt-daterange-" + safeUid + "-dialog";
  const anchorRef = useRef<HTMLButtonElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const todayDay = useMemo(() => startOfDay(today ?? new Date()), [today]);
  const bounds = useMemo<DayBounds>(
    () => ({
      min: min ? startOfDay(min) : undefined,
      max: max ? startOfDay(max) : undefined,
      isDateDisabled,
    }),
    [min, max, isDateDisabled],
  );
  const format = useCallback(
    (date: Date) =>
      formatDate ? formatDate(date) : formatShortDate(date, locale),
    [formatDate, locale],
  );
  const [uncontrolled, setUncontrolled] = useState<DateRange>(() =>
    normalizeRange(defaultValue),
  );
  const current = normalizeRange(value !== undefined ? value : uncontrolled);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<DateRange>({ start: null, end: null });
  const [hover, setHover] = useState<Date | null>(null);
  const [viewMonth, setViewMonth] = useState<Date>(() =>
    monthWithinBounds(todayDay, bounds),
  );
  const months = numberOfMonths === 1 ? 1 : 2;
  const container = usePortalContainer(open, anchorRef);

  useFloatingLayer({
    open,
    container,
    anchorRef,
    layerRef,
    placement,
    offset: 6,
  });

  function close(restoreFocus: boolean) {
    setOpen(false);
    setHover(null);
    if (restoreFocus) anchorRef.current?.focus({ preventScroll: true });
  }

  useDismiss({
    open,
    anchorRef,
    layerRef,
    onDismiss: (reason) => close(reason === "escape"),
  });

  useEffect(() => {
    if (disabled && open) setOpen(false);
  }, [disabled, open]);

  useEffect(() => {
    if (!open) return;
    function onFocusIn(event: FocusEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      if (
        anchorRef.current?.contains(target) ||
        layerRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    }
    document.addEventListener("focusin", onFocusIn);
    return () => document.removeEventListener("focusin", onFocusIn);
  }, [open]);

  function openDialog() {
    if (disabled) return;
    const start = current.start;
    setPending({ start, end: start ? current.end : null });
    setHover(null);
    setViewMonth(monthWithinBounds(start ?? todayDay, bounds));
    setOpen(true);
  }

  function commitRange(next: DateRange, restoreFocus = true) {
    const normalized = normalizeRange(next);
    if (value === undefined) setUncontrolled(normalized);
    onChange?.(normalized);
    if (restoreFocus) close(true);
  }

  function handleSelect(day: Date) {
    setHover(null);
    if (!pending.start || (pending.start && pending.end)) {
      setPending({ start: day, end: null });
      return;
    }
    if (compareDays(day, pending.start) < 0) {
      commitRange({ start: day, end: pending.start });
    } else {
      commitRange({ start: pending.start, end: day });
    }
  }

  function applyPreset(preset: DateRangePreset) {
    commitRange(preset.getRange(todayDay));
  }

  function clearRange() {
    setPending({ start: null, end: null });
    commitRange({ start: null, end: null });
  }

  // While picking, preview the range between the pending start and hover.
  let previewStart: Date | null = null;
  let previewEnd: Date | null = null;
  if (pending.start && !pending.end) {
    const other = hover ?? pending.start;
    if (compareDays(other, pending.start) < 0) {
      previewStart = other;
      previewEnd = pending.start;
    } else {
      previewStart = pending.start;
      previewEnd = other;
    }
  } else {
    previewStart = pending.start;
    previewEnd = pending.end ?? pending.start;
  }

  let displayText = placeholder;
  const hasCommitted = !!(current.start || current.end);
  if (current.start && current.end) {
    displayText = sameDay(current.start, current.end)
      ? format(current.start)
      : `${format(current.start)} – ${format(current.end)}`;
  } else if (current.start) {
    displayText = `${format(current.start)} – …`;
  }

  let summary = "Select start date";
  if (pending.start && !pending.end) {
    summary = `${format(pending.start)} – select end date`;
  } else if (pending.start && pending.end) {
    summary = sameDay(pending.start, pending.end)
      ? format(pending.start)
      : `${format(pending.start)} – ${format(pending.end)}`;
  }

  const monthCount = months;
  const lastVisibleMonth = addMonthsToFirst(viewMonth, monthCount - 1);
  const canGoPrevious =
    !bounds.min || compareDays(viewMonth, startOfMonth(bounds.min)) > 0;
  const canGoNext =
    !bounds.max || compareDays(lastVisibleMonth, startOfMonth(bounds.max)) < 0;
  const hasPending = !!(pending.start || pending.end);
  const canClear = hasPending || hasCommitted;
  const describedLabelledBy = ariaLabelledBy ?? (label ? labelId : undefined);

  return (
    <div
      className={cx("kt-field", "kt-daterange", className)}
      data-open={open || undefined}
    >
      {label ? (
        <label id={labelId} htmlFor={triggerId}>
          {label}
        </label>
      ) : null}
      <button
        ref={anchorRef}
        id={triggerId}
        type="button"
        className="kt-input kt-datepicker-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        aria-labelledby={describedLabelledBy}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => {
          if (open) close(false);
          else openDialog();
        }}
      >
        <span
          className="kt-datepicker-value"
          data-placeholder={!hasCommitted || undefined}
        >
          {displayText}
        </span>
        <CalendarDays
          className="kt-datepicker-calendar-ic"
          aria-hidden="true"
        />
      </button>
      {name ? (
        <>
          <input
            type="hidden"
            name={name + "-start"}
            value={current.start ? toISODate(current.start) : ""}
          />
          <input
            type="hidden"
            name={name + "-end"}
            value={current.end ? toISODate(current.end) : ""}
          />
        </>
      ) : null}
      {open && container
        ? createPortal(
            <div
              ref={layerRef}
              id={dialogId}
              role="dialog"
              aria-label={dialogLabel}
              className="kt-datepicker-popover kt-daterange-popover kt-floating"
              data-kt-floating=""
              tabIndex={-1}
            >
              <div className="kt-daterange-layout">
                {presets && presets.length ? (
                  <div
                    className="kt-daterange-presets"
                    role="group"
                    aria-label="Date range presets"
                  >
                    {presets.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        className="kt-daterange-preset"
                        onClick={() => applyPreset(preset)}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                ) : null}
                <div className="kt-daterange-main">
                  <div className="kt-daterange-nav">
                    <IconButton
                      label="Previous month"
                      size="sm"
                      disabled={!canGoPrevious}
                      onClick={() =>
                        setViewMonth(
                          monthWithinBounds(
                            addMonthsToFirst(viewMonth, -1),
                            bounds,
                          ),
                        )
                      }
                    >
                      <ChevronLeft />
                    </IconButton>
                    <IconButton
                      label="Next month"
                      size="sm"
                      disabled={!canGoNext}
                      onClick={() =>
                        setViewMonth(
                          monthWithinBounds(
                            addMonthsToFirst(viewMonth, 1),
                            bounds,
                          ),
                        )
                      }
                    >
                      <ChevronRight />
                    </IconButton>
                  </div>
                  <div className="kt-daterange-months" data-months={monthCount}>
                    {Array.from({ length: monthCount }, (_, index) => {
                      const month = addMonthsToFirst(viewMonth, index);
                      return (
                        <Calendar
                          key={index}
                          month={month}
                          onMonthChange={(next) =>
                            setViewMonth(
                              monthWithinBounds(
                                addMonthsToFirst(next, -index),
                                bounds,
                              ),
                            )
                          }
                          navigation={false}
                          rangeStart={previewStart}
                          rangeEnd={previewEnd}
                          onSelect={handleSelect}
                          onDayHover={setHover}
                          min={bounds.min}
                          max={bounds.max}
                          isDateDisabled={isDateDisabled}
                          weekStartsOn={weekStartsOn}
                          locale={locale}
                          today={todayDay}
                          autoFocus={index === 0}
                        />
                      );
                    })}
                  </div>
                  <div className="kt-daterange-footer">
                    <span className="kt-daterange-summary" aria-live="polite">
                      {summary}
                    </span>
                    {clearable ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={!canClear}
                        onClick={clearRange}
                      >
                        Clear
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>,
            container,
          )
        : null}
    </div>
  );
}

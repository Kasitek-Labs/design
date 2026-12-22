import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  Check,
  ChevronDown,
  Clock3,
  Minus,
  Plus,
  Search,
  X,
} from "lucide-react";
import { Button, IconButton, Input } from "./primitives.js";
import { Select, type SelectOption } from "./controls.js";
import { DatePicker, type WeekStart } from "./datetime.js";
import {
  useDismiss,
  useFloatingLayer,
  usePortalContainer,
  type PopoverPlacement,
} from "./floating.js";

/* -------------------------------------------------------------------------- */
/* Shared helpers                                                             */
/* -------------------------------------------------------------------------- */

function cx(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

function safeId(prefix: string, uid: string) {
  return prefix + "-" + uid.replace(/[^a-zA-Z0-9_-]/g, "");
}

function textOf(value: ReactNode, fallback: string) {
  return typeof value === "string" || typeof value === "number"
    ? String(value)
    : fallback;
}

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function clampNumber(value: number, min?: number, max?: number) {
  let next = value;
  if (min !== undefined && next < min) next = min;
  if (max !== undefined && next > max) next = max;
  return next;
}

function decimalsOf(step: number) {
  const text = String(step);
  if (text.includes("e-")) return Number(text.split("e-")[1]) || 0;
  const dot = text.indexOf(".");
  return dot >= 0 ? Math.min(8, text.length - dot - 1) : 0;
}

function roundNumber(value: number, decimals: number) {
  const factor = 10 ** Math.max(0, Math.min(8, decimals));
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function optionLabelText<T extends string>(option: SelectOption<T>) {
  return textOf(option.label, option.value);
}

function optionSearchText<T extends string>(option: SelectOption<T>) {
  const label =
    typeof option.label === "string" || typeof option.label === "number"
      ? String(option.label)
      : "";
  return (label + " " + (option.keywords ?? "")).toLowerCase();
}

interface FieldNoteProps {
  id?: string;
  hint?: ReactNode;
  error?: ReactNode;
  valid?: ReactNode;
  className?: string;
}

function FieldNote({ id, hint, error, valid, className }: FieldNoteProps) {
  if (!error && !hint && !valid) return null;
  if (error) {
    return (
      <span
        id={id}
        role="alert"
        className={cx("kt-field-note", "kt-error", className)}
      >
        {error}
      </span>
    );
  }
  if (valid) {
    return (
      <span
        id={id}
        className={cx("kt-field-note", "kt-field-valid", className)}
      >
        {valid}
      </span>
    );
  }
  return (
    <span id={id} className={cx("kt-field-note", "kt-muted", className)}>
      {hint}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* FieldGroup                                                                 */
/* -------------------------------------------------------------------------- */

export interface FieldGroupProps extends Omit<
  ComponentPropsWithoutRef<"fieldset">,
  "title"
> {
  /** Visible legend for the group. */
  label?: ReactNode;
  /** Supporting copy shown below the legend. */
  description?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  /** Responsive field grid; collapses to one column in narrow containers. */
  columns?: 1 | 2 | 3;
  children?: ReactNode;
}

export function FieldGroup({
  label,
  description,
  hint,
  error,
  columns = 1,
  className,
  children,
  "aria-describedby": ariaDescribedBy,
  ...props
}: FieldGroupProps) {
  const uid = useId();
  const baseId = safeId("kt-fieldgroup", uid);
  const descId = description ? baseId + "-desc" : undefined;
  const noteId = hint || error ? baseId + "-note" : undefined;
  return (
    <fieldset
      {...props}
      className={cx("kt-fieldgroup", className)}
      data-columns={columns}
      aria-describedby={cx(ariaDescribedBy, descId, noteId) || undefined}
    >
      {label ? <legend className="kt-fieldgroup-legend">{label}</legend> : null}
      {description ? (
        <p id={descId} className="kt-fieldgroup-desc">
          {description}
        </p>
      ) : null}
      <div className="kt-fieldgroup-fields">{children}</div>
      <FieldNote id={noteId} hint={hint} error={error} />
    </fieldset>
  );
}

/* -------------------------------------------------------------------------- */
/* SearchField                                                                */
/* -------------------------------------------------------------------------- */

export interface SearchFieldProps extends Omit<
  ComponentPropsWithoutRef<"input">,
  "type" | "value" | "defaultValue" | "onChange" | "size"
> {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Fired on Enter with the current query. */
  onSearch?: (value: string) => void;
  onClear?: () => void;
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  loading?: boolean;
  clearable?: boolean;
  size?: "sm" | "md";
}

export const SearchField = forwardRef<HTMLInputElement, SearchFieldProps>(
  function SearchField(
    {
      value,
      defaultValue = "",
      onChange,
      onSearch,
      onClear,
      label,
      hint,
      error,
      loading = false,
      clearable = true,
      size = "md",
      id,
      className,
      disabled = false,
      readOnly = false,
      onKeyDown,
      "aria-describedby": ariaDescribedBy,
      ...props
    },
    ref,
  ) {
    const uid = useId();
    const baseId = safeId("kt-search", uid);
    const inputId = id ?? baseId + "-input";
    const noteId = hint || error ? baseId + "-note" : undefined;
    const [internal, setInternal] = useState(defaultValue);
    const current = value !== undefined ? value : internal;
    const inputRef = useRef<HTMLInputElement>(null);
    useImperativeHandle(ref, () => inputRef.current as HTMLInputElement);

    function update(next: string) {
      if (value === undefined) setInternal(next);
      onChange?.(next);
    }

    function clear() {
      if (disabled || readOnly) return;
      update("");
      onClear?.();
      inputRef.current?.focus({ preventScroll: true });
    }

    function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
      onKeyDown?.(event);
      if (event.defaultPrevented || disabled) return;
      if (event.key === "Escape" && current && clearable && !readOnly) {
        event.preventDefault();
        clear();
      } else if (event.key === "Enter" && onSearch) {
        event.preventDefault();
        onSearch(current);
      }
    }

    return (
      <div
        className="kt-field kt-searchfield"
        data-size={size}
        data-loading={loading || undefined}
      >
        {label ? <label htmlFor={inputId}>{label}</label> : null}
        <div className="kt-searchfield-control">
          <Search className="kt-searchfield-icon" aria-hidden="true" />
          <Input
            {...props}
            ref={inputRef}
            id={inputId}
            type="search"
            className={cx("kt-searchfield-input", className)}
            value={current}
            disabled={disabled}
            readOnly={readOnly}
            autoComplete="off"
            spellCheck={false}
            aria-busy={loading || undefined}
            aria-invalid={error ? true : undefined}
            aria-describedby={cx(ariaDescribedBy, noteId) || undefined}
            onChange={(event: ChangeEvent<HTMLInputElement>) =>
              update(event.target.value)
            }
            onKeyDown={handleKeyDown}
          />
          {loading ? (
            <span
              className="kt-spinner kt-searchfield-spinner"
              aria-hidden="true"
            />
          ) : null}
          {clearable && current && !disabled && !readOnly ? (
            <IconButton
              label="Clear search"
              size="sm"
              className="kt-searchfield-clear"
              onClick={clear}
            >
              <X />
            </IconButton>
          ) : null}
        </div>
        <FieldNote id={noteId} hint={hint} error={error} />
        {loading ? (
          <span className="kt-sr" role="status">
            Searching…
          </span>
        ) : null}
      </div>
    );
  },
);

/* -------------------------------------------------------------------------- */
/* ValidatedField                                                             */
/* -------------------------------------------------------------------------- */

export type ValidationStatus = "idle" | "validating" | "valid" | "invalid";
export type ValidationResult = string | null | undefined | void;

export interface ValidationContext {
  signal: AbortSignal;
  fieldId: string;
}

export interface ValidatedFieldProps extends Omit<
  ComponentPropsWithoutRef<"input">,
  "value" | "defaultValue" | "onChange" | "size"
> {
  label?: ReactNode;
  hint?: ReactNode;
  /** External error; takes precedence over local validation output. */
  error?: ReactNode;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /**
   * Sync or async validator. Return an error message, or null/undefined when
   * valid. Stale responses are discarded even if the signal is ignored.
   */
  validate?: (
    value: string,
    context: ValidationContext,
  ) => ValidationResult | Promise<ValidationResult>;
  validateOn?: "blur" | "change";
  /** Delay before change validation runs, in milliseconds. */
  debounce?: number;
  required?: boolean;
  clearable?: boolean;
  validMessage?: ReactNode;
  containerClassName?: string;
  onValidate?: (result: {
    status: ValidationStatus;
    error: string | null;
    value: string;
  }) => void;
}

export const ValidatedField = forwardRef<HTMLInputElement, ValidatedFieldProps>(
  function ValidatedField(
    {
      label,
      hint,
      error,
      value,
      defaultValue = "",
      onChange,
      validate,
      validateOn = "blur",
      debounce = 0,
      required = false,
      clearable = false,
      validMessage,
      containerClassName,
      onValidate,
      id,
      className,
      disabled = false,
      readOnly = false,
      onBlur,
      onKeyDown,
      "aria-describedby": ariaDescribedBy,
      ...props
    },
    ref,
  ) {
    const uid = useId();
    const baseId = safeId("kt-validated", uid);
    const inputId = id ?? baseId + "-input";
    const noteId = baseId + "-note";
    const [internal, setInternal] = useState(defaultValue);
    const current = value !== undefined ? value : internal;
    const [status, setStatus] = useState<ValidationStatus>("idle");
    const [localError, setLocalError] = useState<string | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    useImperativeHandle(ref, () => inputRef.current as HTMLInputElement);

    const currentRef = useRef(current);
    currentRef.current = current;
    const validateRef = useRef(validate);
    validateRef.current = validate;
    const onValidateRef = useRef(onValidate);
    onValidateRef.current = onValidate;
    const requiredRef = useRef(required);
    requiredRef.current = required;
    const runRef = useRef(0);
    const controllerRef = useRef<AbortController | null>(null);
    const timerRef = useRef<number | undefined>(undefined);
    const lastSettledValue = useRef<string | null>(null);
    const lastValueRef = useRef(current);

    const notify = useCallback(
      (nextStatus: ValidationStatus, nextError: string | null, val: string) => {
        onValidateRef.current?.({
          status: nextStatus,
          error: nextError,
          value: val,
        });
      },
      [],
    );

    const runValidation = useCallback(
      (val: string) => {
        if (timerRef.current !== undefined) {
          window.clearTimeout(timerRef.current);
          timerRef.current = undefined;
        }
        controllerRef.current?.abort();
        const run = ++runRef.current;
        const controller = new AbortController();
        controllerRef.current = controller;

        const empty = !val.trim();
        if (requiredRef.current && empty) {
          lastSettledValue.current = val;
          setStatus("invalid");
          setLocalError("This field is required.");
          notify("invalid", "This field is required.", val);
          return;
        }

        const validator = validateRef.current;
        if (!validator) {
          lastSettledValue.current = val;
          setStatus("idle");
          setLocalError(null);
          notify("idle", null, val);
          return;
        }

        lastSettledValue.current = null;
        setStatus("validating");
        setLocalError(null);
        notify("validating", null, val);

        Promise.resolve()
          .then(() =>
            validator(val, { signal: controller.signal, fieldId: baseId }),
          )
          .then((result) => {
            if (run !== runRef.current || controller.signal.aborted) return;
            const message =
              typeof result === "string" && result.trim()
                ? result.trim()
                : null;
            lastSettledValue.current = val;
            if (message) {
              setStatus("invalid");
              setLocalError(message);
              notify("invalid", message, val);
            } else {
              setStatus("valid");
              setLocalError(null);
              notify("valid", null, val);
            }
          })
          .catch((cause: unknown) => {
            if (run !== runRef.current || controller.signal.aborted) return;
            if ((cause as { name?: string } | null)?.name === "AbortError") {
              return;
            }
            const message =
              cause instanceof Error && cause.message
                ? cause.message
                : "Couldn't validate this value. Try again.";
            lastSettledValue.current = val;
            setStatus("invalid");
            setLocalError(message);
            notify("invalid", message, val);
          });
      },
      [baseId, notify],
    );

    useEffect(
      () => () => {
        if (timerRef.current !== undefined)
          window.clearTimeout(timerRef.current);
        controllerRef.current?.abort();
        runRef.current += 1;
      },
      [],
    );

    // Any value change invalidates in-flight work immediately, then optionally
    // starts a fresh debounced validation for the latest value.
    useEffect(() => {
      if (current === lastValueRef.current) return;
      lastValueRef.current = current;
      if (timerRef.current !== undefined) {
        window.clearTimeout(timerRef.current);
        timerRef.current = undefined;
      }
      controllerRef.current?.abort();
      controllerRef.current = null;
      runRef.current += 1;
      lastSettledValue.current = null;
      setLocalError(null);
      setStatus("idle");
      if (validateOn === "change") {
        if (debounce > 0) {
          timerRef.current = window.setTimeout(
            () => runValidation(current),
            debounce,
          );
        } else {
          runValidation(current);
        }
      }
    }, [current, validateOn, debounce, runValidation]);

    function update(next: string) {
      setLocalError(null);
      setStatus("idle");
      if (value === undefined) setInternal(next);
      onChange?.(next);
    }

    function clear() {
      if (disabled || readOnly) return;
      update("");
      inputRef.current?.focus({ preventScroll: true });
    }

    function handleBlur(event: ReactFocusEvent<HTMLInputElement>) {
      onBlur?.(event);
      if (event.defaultPrevented || disabled || readOnly) return;
      if (status === "validating") return;
      if (
        lastSettledValue.current === currentRef.current &&
        (status === "valid" || status === "invalid")
      ) {
        return;
      }
      runValidation(currentRef.current);
    }

    function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
      onKeyDown?.(event);
      if (event.defaultPrevented || disabled) return;
      if (event.key === "Enter") {
        if (status !== "validating") runValidation(currentRef.current);
      } else if (event.key === "Escape" && clearable && currentRef.current) {
        event.preventDefault();
        clear();
      }
    }

    const message = error ?? localError;
    const hasMessage =
      message !== null && message !== undefined && message !== "";
    const effectiveStatus: ValidationStatus = hasMessage ? "invalid" : status;
    const showValid = effectiveStatus === "valid" && Boolean(validMessage);
    const noteContent = hasMessage ? message : showValid ? validMessage : hint;
    const describedBy = cx(ariaDescribedBy, noteContent ? noteId : undefined);

    return (
      <div
        className={cx("kt-field kt-validated", containerClassName)}
        data-status={effectiveStatus}
        data-validating={status === "validating" || undefined}
      >
        {label ? <label htmlFor={inputId}>{label}</label> : null}
        <div className="kt-validated-control">
          <Input
            {...props}
            ref={inputRef}
            id={inputId}
            className={cx("kt-validated-input", className)}
            value={current}
            disabled={disabled}
            readOnly={readOnly}
            required={required}
            aria-required={required || undefined}
            aria-invalid={hasMessage || undefined}
            aria-busy={status === "validating" || undefined}
            aria-describedby={describedBy || undefined}
            onChange={(event: ChangeEvent<HTMLInputElement>) =>
              update(event.target.value)
            }
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
          />
          <span className="kt-validated-actions">
            {status === "validating" ? (
              <span className="kt-validated-spinner" aria-hidden="true">
                <span className="kt-spinner" />
              </span>
            ) : effectiveStatus === "valid" ? (
              <Check className="kt-validated-check" aria-hidden="true" />
            ) : null}
            {clearable && current && !disabled && !readOnly ? (
              <IconButton
                label="Clear field"
                size="sm"
                className="kt-validated-clear"
                onClick={clear}
              >
                <X />
              </IconButton>
            ) : null}
          </span>
        </div>
        {hasMessage ? (
          <span id={noteId} role="alert" className="kt-field-note kt-error">
            {message}
          </span>
        ) : showValid ? (
          <span id={noteId} className="kt-field-note kt-field-valid">
            {validMessage}
          </span>
        ) : hint ? (
          <span id={noteId} className="kt-field-note kt-muted">
            {hint}
          </span>
        ) : null}
        <span className="kt-sr" role="status" aria-live="polite">
          {status === "validating"
            ? "Checking…"
            : effectiveStatus === "valid"
              ? "Valid."
              : ""}
        </span>
      </div>
    );
  },
);

/* -------------------------------------------------------------------------- */
/* MultiSelect                                                                */
/* -------------------------------------------------------------------------- */

export interface MultiSelectProps<T extends string = string> extends Omit<
  ComponentPropsWithoutRef<"button">,
  "value" | "defaultValue" | "onChange" | "type" | "children" | "role"
> {
  options: readonly SelectOption<T>[];
  value?: readonly T[];
  defaultValue?: readonly T[];
  onChange?: (value: T[], options: SelectOption<T>[]) => void;
  label?: ReactNode;
  placeholder?: string;
  name?: string;
  disabled?: boolean;
  invalid?: boolean;
  required?: boolean;
  hint?: ReactNode;
  error?: ReactNode;
  max?: number;
  emptyMessage?: string;
  placement?: PopoverPlacement;
  matchWidth?: boolean;
  size?: "sm" | "md";
  clearable?: boolean;
  showChips?: boolean;
}

export function MultiSelect<T extends string = string>({
  options,
  value,
  defaultValue,
  onChange,
  label,
  placeholder = "Select options…",
  name,
  disabled = false,
  invalid = false,
  required = false,
  hint,
  error,
  max,
  emptyMessage = "No options",
  placement = "bottom-start",
  matchWidth = true,
  size = "md",
  clearable = true,
  showChips = true,
  id,
  className,
  onClick,
  onKeyDown,
  onBlur,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  ...props
}: MultiSelectProps<T>) {
  const uid = useId();
  const baseId = safeId("kt-multiselect", uid);
  const triggerId = id ?? baseId + "-trigger";
  const labelId = baseId + "-label";
  const listboxId = baseId + "-listbox";
  const noteId = hint || error ? baseId + "-note" : undefined;
  const rootRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLButtonElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const typeahead = useRef({ query: "", at: 0 });
  const [uncontrolled, setUncontrolled] = useState<T[]>(() =>
    Array.from(new Set(defaultValue ?? [])),
  );
  const current = useMemo<T[]>(
    () => Array.from(new Set(value !== undefined ? value : uncontrolled)),
    [value, uncontrolled],
  );
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const container = usePortalContainer(open, anchorRef);

  useFloatingLayer({
    open,
    container,
    anchorRef,
    layerRef,
    placement,
    offset: 4,
    matchWidth,
  });

  const selectedOptions = useMemo(
    () =>
      current
        .map((entry) => options.find((option) => option.value === entry))
        .filter((option): option is SelectOption<T> => Boolean(option)),
    [current, options],
  );

  function optionDisabled(option: SelectOption<T>) {
    if (option.disabled) return true;
    if (
      max !== undefined &&
      current.length >= max &&
      !current.includes(option.value)
    ) {
      return true;
    }
    return false;
  }

  const enabled = useMemo(
    () =>
      options.reduce<number[]>((list, option, index) => {
        if (!optionDisabled(option)) list.push(index);
        return list;
      }, []),
    // optionDisabled closes over current, max, options
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [options, current, max],
  );
  const activeIndex = enabled.includes(active) ? active : (enabled[0] ?? -1);

  const closeList = useCallback(() => {
    setOpen(false);
    setActive(-1);
    typeahead.current = { query: "", at: 0 };
  }, []);

  useDismiss({
    open,
    anchorRef,
    layerRef,
    onDismiss: (reason) => {
      closeList();
      if (reason === "escape") {
        anchorRef.current?.focus({ preventScroll: true });
      }
    },
  });

  useEffect(() => {
    if (disabled && open) closeList();
  }, [disabled, open, closeList]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    const node = document.getElementById(`${baseId}-opt-${activeIndex}`);
    node?.scrollIntoView?.({ block: "nearest" });
  }, [open, activeIndex, baseId]);

  function edgeEnabled(fromEnd: boolean) {
    return fromEnd ? (enabled[enabled.length - 1] ?? -1) : (enabled[0] ?? -1);
  }

  function openList(fromEnd = false) {
    const firstSelected = options.findIndex(
      (option) => current.includes(option.value) && !optionDisabled(option),
    );
    setActive(firstSelected >= 0 ? firstSelected : edgeEnabled(fromEnd));
    setOpen(true);
  }

  function stepActive(direction: 1 | -1) {
    if (!enabled.length) return;
    const position = enabled.indexOf(activeIndex);
    const next =
      position < 0
        ? enabled[0]
        : enabled[(position + direction + enabled.length) % enabled.length];
    setActive(next);
  }

  function matchTypeahead(char: string) {
    const now = Date.now();
    const state = typeahead.current;
    const fresh = now - state.at > 600;
    const repeated =
      !fresh && state.query === char.repeat(state.query.length + 1);
    state.query =
      fresh || repeated ? char.toLowerCase() : state.query + char.toLowerCase();
    state.at = now;
    const query = state.query;
    if (!query || !options.length) return -1;
    const start =
      activeIndex >= 0
        ? activeIndex + (query.length === 1 || repeated ? 1 : 0)
        : 0;
    for (let step = 0; step < options.length; step++) {
      const index = (start + step) % options.length;
      const option = options[index];
      if (
        !optionDisabled(option) &&
        optionSearchText(option).startsWith(query)
      ) {
        return index;
      }
    }
    return -1;
  }

  function toggleOption(option: SelectOption<T>) {
    if (optionDisabled(option)) return;
    const selected = current.includes(option.value);
    const next = selected
      ? current.filter((entry) => entry !== option.value)
      : [...current, option.value];
    const nextOptions = next
      .map((entry) => options.find((item) => item.value === entry))
      .filter((item): item is SelectOption<T> => Boolean(item));
    if (value === undefined) setUncontrolled(next);
    onChange?.(next, nextOptions);
  }

  function clearSelection() {
    if (value === undefined) setUncontrolled([]);
    onChange?.([], []);
    anchorRef.current?.focus({ preventScroll: true });
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    onKeyDown?.(event);
    if (event.defaultPrevented || disabled) return;
    const key = event.key;
    if (!open) {
      if (key === "ArrowDown" || key === "ArrowUp") {
        event.preventDefault();
        openList(key === "ArrowUp");
      } else if (key === " ") {
        event.preventDefault();
        openList(false);
      } else if (
        key.length === 1 &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey
      ) {
        const index = matchTypeahead(key);
        if (index >= 0) {
          event.preventDefault();
          setActive(index);
          setOpen(true);
        }
      }
      return;
    }
    if (key === "ArrowDown") {
      event.preventDefault();
      stepActive(1);
    } else if (key === "ArrowUp") {
      event.preventDefault();
      stepActive(-1);
    } else if (key === "Home") {
      event.preventDefault();
      const index = edgeEnabled(false);
      if (index >= 0) setActive(index);
    } else if (key === "End") {
      event.preventDefault();
      const index = edgeEnabled(true);
      if (index >= 0) setActive(index);
    } else if (key === "Enter" || key === " ") {
      event.preventDefault();
      event.stopPropagation();
      const option = activeIndex >= 0 ? options[activeIndex] : undefined;
      if (option) toggleOption(option);
    } else if (key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeList();
    } else if (key === "Tab") {
      closeList();
    } else if (
      key.length === 1 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      const index = matchTypeahead(key);
      if (index >= 0) {
        event.preventDefault();
        setActive(index);
      }
    }
  }

  let lastGroup: string | undefined;
  const items: ReactNode[] = [];
  options.forEach((option, index) => {
    if (option.group && option.group !== lastGroup) {
      items.push(
        <div
          key={`group-${option.group}-${index}`}
          className="kt-multiselect-group"
          role="presentation"
        >
          {option.group}
        </div>,
      );
      lastGroup = option.group;
    } else if (!option.group) {
      lastGroup = undefined;
    }
    const selected = current.includes(option.value);
    const isActive = index === activeIndex;
    const isDisabled = optionDisabled(option);
    items.push(
      <div
        key={option.value}
        id={`${baseId}-opt-${index}`}
        role="option"
        aria-selected={selected}
        aria-disabled={isDisabled || undefined}
        data-active={isActive || undefined}
        data-selected={selected || undefined}
        className="kt-multiselect-option"
        onMouseDown={(event) => event.preventDefault()}
        onMouseMove={() => {
          if (!isDisabled && activeIndex !== index) setActive(index);
        }}
        onClick={() => toggleOption(option)}
      >
        <span className="kt-multiselect-check" aria-hidden="true">
          {selected ? <Check /> : null}
        </span>
        {option.icon ? (
          <span className="kt-multiselect-icon" aria-hidden="true">
            {option.icon}
          </span>
        ) : null}
        <span className="kt-multiselect-option-label">{option.label}</span>
        {option.description ? (
          <span className="kt-multiselect-option-desc">
            {option.description}
          </span>
        ) : null}
      </div>,
    );
  });

  const summary = selectedOptions.length
    ? selectedOptions.map((option) => optionLabelText(option)).join(", ")
    : placeholder;
  const describedBy = cx(ariaDescribedBy, noteId) || undefined;
  const showFooter = max !== undefined || (clearable && current.length > 0);

  return (
    <div
      ref={rootRef}
      className={cx("kt-field kt-multiselect", className)}
      data-open={open || undefined}
      data-size={size}
      data-invalid={invalid || !!error || undefined}
    >
      {label ? (
        <label className="kt-field-label" htmlFor={triggerId} id={labelId}>
          {label}
        </label>
      ) : null}
      <button
        {...props}
        ref={anchorRef}
        id={triggerId}
        type="button"
        role="combobox"
        className="kt-input kt-multiselect-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-activedescendant={
          open && activeIndex >= 0 ? `${baseId}-opt-${activeIndex}` : undefined
        }
        aria-labelledby={ariaLabelledBy ?? (label ? labelId : undefined)}
        aria-label={ariaLabel}
        aria-invalid={invalid || !!error || undefined}
        aria-required={required || undefined}
        aria-describedby={describedBy}
        disabled={disabled}
        onClick={(event) => {
          onClick?.(event);
          if (event.defaultPrevented || disabled) return;
          if (open) closeList();
          else openList(false);
        }}
        onKeyDown={handleKeyDown}
        onBlur={(event) => {
          onBlur?.(event);
          const next = event.relatedTarget as Node | null;
          if (
            next &&
            (rootRef.current?.contains(next) ||
              layerRef.current?.contains(next))
          ) {
            return;
          }
          if (open) closeList();
        }}
      >
        <span
          className="kt-multiselect-value"
          data-placeholder={!selectedOptions.length || undefined}
        >
          {summary}
        </span>
        <ChevronDown className="kt-multiselect-chevron" aria-hidden="true" />
      </button>
      {showChips && selectedOptions.length > 0 ? (
        <ul
          className="kt-chip-list kt-multiselect-chips"
          aria-label="Selected options"
        >
          {selectedOptions.map((option) => (
            <li key={option.value} className="kt-chip">
              <span className="kt-chip-label">{option.label}</span>
              <button
                type="button"
                className="kt-chip-remove"
                aria-label={`Remove ${optionLabelText(option)}`}
                disabled={disabled}
                onClick={() => {
                  toggleOption(option);
                  anchorRef.current?.focus({ preventScroll: true });
                }}
              >
                <X aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {hint || error ? (
        <FieldNote id={noteId} hint={hint} error={error} />
      ) : null}
      {name
        ? current.map((entry) => (
            <input key={entry} type="hidden" name={name} value={entry} />
          ))
        : null}
      {open && container
        ? createPortal(
            <div
              ref={layerRef}
              className="kt-multiselect-menu kt-floating"
              data-kt-floating=""
              tabIndex={-1}
            >
              <div
                id={listboxId}
                role="listbox"
                aria-multiselectable="true"
                aria-labelledby={label ? labelId : ariaLabelledBy}
                aria-label={ariaLabel}
                className="kt-multiselect-list"
              >
                {items.length ? (
                  items
                ) : (
                  <div className="kt-multiselect-empty" role="status">
                    {emptyMessage}
                  </div>
                )}
              </div>
              {showFooter ? (
                <div className="kt-multiselect-footer">
                  {max !== undefined ? (
                    <span className="kt-multiselect-count">
                      {current.length} of {max} selected
                    </span>
                  ) : (
                    <span />
                  )}
                  {clearable && current.length > 0 ? (
                    <button
                      type="button"
                      className="kt-multiselect-clear"
                      onClick={clearSelection}
                    >
                      Clear
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>,
            container,
          )
        : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* TagInput                                                                   */
/* -------------------------------------------------------------------------- */

export interface TagInputProps extends Omit<
  ComponentPropsWithoutRef<"input">,
  "value" | "defaultValue" | "onChange" | "type" | "size"
> {
  value?: readonly string[];
  defaultValue?: readonly string[];
  onChange?: (tags: string[]) => void;
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  placeholder?: string;
  max?: number;
  minLength?: number;
  maxLength?: number;
  allowDuplicates?: boolean;
  validateTag?: (tag: string) => string | null | undefined;
  suggestions?: readonly string[];
  name?: string;
  clearable?: boolean;
  required?: boolean;
}

export const TagInput = forwardRef<HTMLInputElement, TagInputProps>(
  function TagInput(
    {
      value,
      defaultValue,
      onChange,
      label,
      hint,
      error,
      placeholder = "Add a tag…",
      max,
      minLength,
      maxLength,
      allowDuplicates = false,
      validateTag,
      suggestions,
      name,
      clearable = true,
      required = false,
      id,
      className,
      disabled = false,
      readOnly = false,
      onKeyDown,
      onBlur,
      onFocus,
      onPaste,
      "aria-describedby": ariaDescribedBy,
      ...props
    },
    ref,
  ) {
    const uid = useId();
    const baseId = safeId("kt-taginput", uid);
    const inputId = id ?? baseId + "-input";
    const listboxId = baseId + "-listbox";
    const noteId = baseId + "-note";
    const [uncontrolled, setUncontrolled] = useState<string[]>(() => [
      ...(defaultValue ?? []),
    ]);
    const current = value !== undefined ? Array.from(value) : uncontrolled;
    const [text, setText] = useState("");
    const [localError, setLocalError] = useState<string | null>(null);
    const [focused, setFocused] = useState(false);
    const [dismissed, setDismissed] = useState(false);
    const [activeSuggestion, setActiveSuggestion] = useState(-1);
    const inputRef = useRef<HTMLInputElement>(null);
    useImperativeHandle(ref, () => inputRef.current as HTMLInputElement);

    const hasSuggestions = Boolean(suggestions && suggestions.length > 0);
    const filteredSuggestions = useMemo(() => {
      if (!suggestions || !suggestions.length) return [];
      const query = text.trim().toLowerCase();
      return suggestions
        .filter((suggestion) => {
          const lower = suggestion.toLowerCase();
          if (
            !allowDuplicates &&
            current.some((tag) => tag.toLowerCase() === lower)
          ) {
            return false;
          }
          return !query || lower.includes(query);
        })
        .slice(0, 6);
    }, [suggestions, text, current, allowDuplicates]);
    const showSuggestions =
      hasSuggestions && focused && !dismissed && filteredSuggestions.length > 0;
    const activeSuggestionIndex = showSuggestions
      ? filteredSuggestions[activeSuggestion] !== undefined
        ? activeSuggestion
        : -1
      : -1;

    function updateTags(next: string[]) {
      if (value === undefined) setUncontrolled(next);
      onChange?.(next);
    }

    function commitCandidates(candidates: string[]): boolean {
      const next = [...current];
      let failure: string | null = null;
      let added = false;
      for (const candidate of candidates) {
        const tag = candidate.trim();
        if (!tag) continue;
        if (
          !allowDuplicates &&
          next.some((entry) => entry.toLowerCase() === tag.toLowerCase())
        ) {
          failure = `"${tag}" is already added.`;
          continue;
        }
        if (max !== undefined && next.length >= max) {
          failure = `You can add up to ${max} tags.`;
          break;
        }
        if (minLength !== undefined && tag.length < minLength) {
          failure = `Tags need at least ${minLength} characters.`;
          continue;
        }
        if (maxLength !== undefined && tag.length > maxLength) {
          failure = `Tags can be up to ${maxLength} characters.`;
          continue;
        }
        const custom = validateTag?.(tag);
        if (custom) {
          failure = custom;
          continue;
        }
        next.push(tag);
        added = true;
      }
      if (added) updateTags(next);
      setLocalError(failure);
      if (failure) return false;
      if (!added && candidates.some((candidate) => candidate.trim())) {
        return false;
      }
      return true;
    }

    function addSingle(raw: string) {
      const cleared = commitCandidates([raw]);
      if (cleared) {
        setText("");
        setActiveSuggestion(-1);
        setDismissed(false);
      }
      inputRef.current?.focus({ preventScroll: true });
    }

    function removeTag(index: number) {
      if (disabled || readOnly) return;
      const next = current.filter((_, position) => position !== index);
      updateTags(next);
      setLocalError(null);
      inputRef.current?.focus({ preventScroll: true });
    }

    function clearAll() {
      if (disabled || readOnly) return;
      updateTags([]);
      setText("");
      setLocalError(null);
      inputRef.current?.focus({ preventScroll: true });
    }

    function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
      onKeyDown?.(event);
      if (event.defaultPrevented || disabled) return;
      if (event.nativeEvent.isComposing || event.keyCode === 229) {
        return;
      }
      if (event.key === ",") {
        if (text.trim()) {
          event.preventDefault();
          addSingle(text);
        }
        return;
      }
      if (event.key === "Enter") {
        if (readOnly) return;
        event.preventDefault();
        if (activeSuggestionIndex >= 0) {
          addSingle(filteredSuggestions[activeSuggestionIndex]);
          return;
        }
        if (text.trim()) {
          addSingle(text);
        } else if (required && current.length === 0) {
          setLocalError("Add at least one tag.");
        }
        return;
      }
      if (
        event.key === "Backspace" &&
        text === "" &&
        current.length > 0 &&
        !disabled &&
        !readOnly
      ) {
        event.preventDefault();
        removeTag(current.length - 1);
        return;
      }
      if (showSuggestions) {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          setActiveSuggestion((index) =>
            index < filteredSuggestions.length - 1 ? index + 1 : 0,
          );
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          setActiveSuggestion((index) =>
            index <= 0 ? filteredSuggestions.length - 1 : index - 1,
          );
        } else if (event.key === "Escape") {
          event.preventDefault();
          setDismissed(true);
          setActiveSuggestion(-1);
        } else if (event.key === "Tab") {
          setDismissed(true);
          setActiveSuggestion(-1);
        }
      }
    }

    const message = error ?? localError;
    const hasMessage = Boolean(message);
    const describedBy = cx(
      ariaDescribedBy,
      hint || hasMessage ? noteId : undefined,
    );

    return (
      <div
        className="kt-field kt-taginput"
        data-disabled={disabled ? "true" : undefined}
      >
        {label ? <label htmlFor={inputId}>{label}</label> : null}
        <div className="kt-taginput-wrap">
          <div
            className="kt-taginput-box"
            data-invalid={hasMessage || undefined}
            onClick={() => {
              if (!disabled) inputRef.current?.focus({ preventScroll: true });
            }}
          >
            {current.length > 0 ? (
              <ul className="kt-chip-list kt-taginput-chips" aria-label="Tags">
                {current.map((tag, index) => (
                  <li key={tag + index} className="kt-chip">
                    <span className="kt-chip-label">{tag}</span>
                    <button
                      type="button"
                      className="kt-chip-remove"
                      aria-label={`Remove ${tag}`}
                      disabled={disabled || readOnly}
                      onClick={(event) => {
                        event.stopPropagation();
                        removeTag(index);
                      }}
                    >
                      <X aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="kt-taginput-entry">
              <Input
                {...props}
                ref={inputRef}
                id={inputId}
                type="text"
                className={cx("kt-taginput-input", className)}
                value={text}
                placeholder={current.length ? "" : placeholder}
                disabled={disabled}
                readOnly={readOnly}
                autoComplete="off"
                aria-invalid={hasMessage || undefined}
                aria-required={required || undefined}
                aria-describedby={describedBy || undefined}
                role={hasSuggestions ? "combobox" : undefined}
                aria-expanded={hasSuggestions ? showSuggestions : undefined}
                aria-controls={showSuggestions ? listboxId : undefined}
                aria-autocomplete={hasSuggestions ? "list" : undefined}
                aria-activedescendant={
                  activeSuggestionIndex >= 0
                    ? `${baseId}-sug-${activeSuggestionIndex}`
                    : undefined
                }
                onChange={(event: ChangeEvent<HTMLInputElement>) => {
                  setText(event.target.value);
                  setLocalError(null);
                  setActiveSuggestion(-1);
                  setDismissed(false);
                }}
                onFocus={(event: ReactFocusEvent<HTMLInputElement>) => {
                  onFocus?.(event);
                  setFocused(true);
                  setDismissed(false);
                }}
                onBlur={(event: ReactFocusEvent<HTMLInputElement>) => {
                  onBlur?.(event);
                  setFocused(false);
                  setDismissed(true);
                  setActiveSuggestion(-1);
                  if (event.currentTarget.value.trim()) {
                    const cleared = commitCandidates([
                      event.currentTarget.value,
                    ]);
                    if (cleared) setText("");
                  }
                  if (required && current.length === 0 && !text.trim()) {
                    setLocalError("Add at least one tag.");
                  }
                }}
                onKeyDown={handleKeyDown}
                onPaste={(event) => {
                  onPaste?.(event);
                  if (event.defaultPrevented || disabled || readOnly) return;
                  const clipboard = event.clipboardData.getData("text");
                  if (!/[\n,;]/.test(clipboard)) return;
                  event.preventDefault();
                  const parts = clipboard.split(/[\n,;]+/);
                  if (commitCandidates(parts)) setText("");
                }}
              />
              {clearable && current.length > 0 && !disabled && !readOnly ? (
                <IconButton
                  label="Clear all tags"
                  size="sm"
                  className="kt-taginput-clear"
                  onClick={(event) => {
                    event.stopPropagation();
                    clearAll();
                  }}
                >
                  <X />
                </IconButton>
              ) : null}
            </div>
          </div>
          {showSuggestions ? (
            <div
              id={listboxId}
              role="listbox"
              aria-label="Tag suggestions"
              className="kt-taginput-suggestions"
            >
              {filteredSuggestions.map((suggestion, index) => (
                <div
                  key={suggestion}
                  id={`${baseId}-sug-${index}`}
                  role="option"
                  aria-selected={index === activeSuggestionIndex}
                  data-active={index === activeSuggestionIndex || undefined}
                  className="kt-taginput-suggestion"
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseMove={() => {
                    if (activeSuggestionIndex !== index) {
                      setActiveSuggestion(index);
                    }
                  }}
                  onClick={() => addSingle(suggestion)}
                >
                  {suggestion}
                </div>
              ))}
            </div>
          ) : null}
        </div>
        <FieldNote id={noteId} hint={hint} error={message} />
        {name
          ? current.map((tag, index) => (
              <input key={tag + index} type="hidden" name={name} value={tag} />
            ))
          : null}
      </div>
    );
  },
);

/* -------------------------------------------------------------------------- */
/* NumberInput                                                                */
/* -------------------------------------------------------------------------- */

export interface NumberInputProps extends Omit<
  ComponentPropsWithoutRef<"input">,
  | "type"
  | "value"
  | "defaultValue"
  | "onChange"
  | "min"
  | "max"
  | "step"
  | "size"
  | "prefix"
  | "suffix"
> {
  value?: number | null;
  defaultValue?: number | null;
  onChange?: (value: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  precision?: number;
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  prefix?: ReactNode;
  suffix?: ReactNode;
  size?: "sm" | "md";
}

function parseNumberDraft(raw: string): number | null | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(trimmed)) return undefined;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : undefined;
}

export const NumberInput = forwardRef<HTMLInputElement, NumberInputProps>(
  function NumberInput(
    {
      value,
      defaultValue = null,
      onChange,
      min,
      max,
      step = 1,
      precision,
      label,
      hint,
      error,
      prefix,
      suffix,
      size = "md",
      id,
      name,
      className,
      disabled = false,
      readOnly = false,
      onBlur,
      onKeyDown,
      "aria-describedby": ariaDescribedBy,
      ...props
    },
    ref,
  ) {
    const uid = useId();
    const baseId = safeId("kt-number", uid);
    const inputId = id ?? baseId + "-input";
    const noteId = baseId + "-note";
    const safeStep = Number.isFinite(step) && step > 0 ? step : 1;
    const decimals =
      precision !== undefined && Number.isFinite(precision) && precision >= 0
        ? Math.floor(precision)
        : decimalsOf(safeStep);
    const [uncontrolled, setUncontrolled] = useState<number | null>(
      defaultValue,
    );
    const current = value !== undefined ? value : uncontrolled;
    const format = useCallback(
      (entry: number | null) => {
        if (entry === null || !Number.isFinite(entry)) return "";
        return String(roundNumber(entry, decimals));
      },
      [decimals],
    );
    const [text, setText] = useState(() => format(current));
    const [localError, setLocalError] = useState<string | null>(null);
    const committedRef = useRef<number | null>(current);
    const inputRef = useRef<HTMLInputElement>(null);
    useImperativeHandle(ref, () => inputRef.current as HTMLInputElement);

    useEffect(() => {
      if (current !== committedRef.current) {
        committedRef.current = current;
        setText(format(current));
        setLocalError(null);
      }
    }, [current, format]);

    function emit(next: number | null, nextText?: string) {
      const normalized = next === null ? null : roundNumber(next, decimals);
      committedRef.current = normalized;
      if (value === undefined) setUncontrolled(normalized);
      onChange?.(normalized);
      if (nextText !== undefined) setText(nextText);
      else setText(format(normalized));
    }

    function commitClamped(raw: number | null) {
      if (raw === null) {
        emit(null);
        return;
      }
      const bounded = roundNumber(clampNumber(raw, min, max), decimals);
      emit(bounded);
    }

    function stepBy(direction: 1 | -1, multiplier = 1) {
      if (disabled || readOnly) return;
      const draft = parseNumberDraft(text);
      const base =
        typeof draft === "number"
          ? draft
          : current !== null && Number.isFinite(current)
            ? current
            : (min ?? 0);
      const next = roundNumber(
        base + direction * safeStep * multiplier,
        decimals,
      );
      setLocalError(null);
      commitClamped(next);
      inputRef.current?.focus({ preventScroll: true });
    }

    function handleChange(event: ChangeEvent<HTMLInputElement>) {
      const raw = event.target.value;
      setText(raw);
      const parsed = parseNumberDraft(raw);
      if (parsed === undefined) {
        setLocalError(null);
        return;
      }
      setLocalError(null);
      if (parsed === null) {
        emit(null, raw);
      } else {
        const rounded = roundNumber(parsed, decimals);
        committedRef.current = rounded;
        if (value === undefined) setUncontrolled(rounded);
        onChange?.(rounded);
      }
    }

    function finalizeDraft() {
      const raw = text.trim();
      if (!raw) {
        setLocalError(null);
        commitClamped(null);
        return;
      }
      const parsed = parseNumberDraft(raw);
      if (parsed === undefined || parsed === null) {
        setLocalError("Enter a number.");
        return;
      }
      setLocalError(null);
      commitClamped(parsed);
    }

    function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
      onKeyDown?.(event);
      if (event.defaultPrevented || disabled) return;
      if (event.key === "ArrowUp") {
        event.preventDefault();
        stepBy(1, event.shiftKey ? 10 : 1);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        stepBy(-1, event.shiftKey ? 10 : 1);
      } else if (event.key === "PageUp") {
        event.preventDefault();
        stepBy(1, 10);
      } else if (event.key === "PageDown") {
        event.preventDefault();
        stepBy(-1, 10);
      } else if (event.key === "Home" && min !== undefined) {
        event.preventDefault();
        setLocalError(null);
        commitClamped(min);
      } else if (event.key === "End" && max !== undefined) {
        event.preventDefault();
        setLocalError(null);
        commitClamped(max);
      } else if (event.key === "Enter") {
        if (readOnly) return;
        event.preventDefault();
        finalizeDraft();
      } else if (event.key === "Escape") {
        if (readOnly) return;
        event.preventDefault();
        setText(format(current));
        setLocalError(null);
      }
    }

    const message = error ?? localError;
    const hasMessage = Boolean(message);
    const describedBy = cx(
      ariaDescribedBy,
      hint || hasMessage ? noteId : undefined,
    );
    const fieldName = textOf(label, "value").toLowerCase();
    const draftParsed = parseNumberDraft(text);
    const baseValue =
      typeof draftParsed === "number"
        ? draftParsed
        : current !== null && Number.isFinite(current)
          ? current
          : null;
    const decrementDisabled =
      disabled ||
      readOnly ||
      (min !== undefined && baseValue !== null && baseValue <= min);
    const incrementDisabled =
      disabled ||
      readOnly ||
      (max !== undefined && baseValue !== null && baseValue >= max);

    return (
      <div
        className={cx("kt-field kt-numberinput", className)}
        data-size={size}
        data-invalid={hasMessage || undefined}
      >
        {label ? <label htmlFor={inputId}>{label}</label> : null}
        <div className="kt-numberinput-control">
          {prefix ? (
            <span className="kt-numberinput-affix" aria-hidden="true">
              {prefix}
            </span>
          ) : null}
          <Input
            {...props}
            ref={inputRef}
            id={inputId}
            type="text"
            inputMode="decimal"
            role="spinbutton"
            className="kt-numberinput-input"
            value={text}
            disabled={disabled}
            readOnly={readOnly}
            autoComplete="off"
            aria-valuenow={
              current !== null && Number.isFinite(current) ? current : undefined
            }
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuetext={current !== null ? format(current) : undefined}
            aria-invalid={hasMessage || undefined}
            aria-describedby={describedBy || undefined}
            onChange={handleChange}
            onBlur={(event: ReactFocusEvent<HTMLInputElement>) => {
              onBlur?.(event);
              if (disabled || readOnly) return;
              finalizeDraft();
            }}
            onKeyDown={handleKeyDown}
          />
          {suffix ? (
            <span
              className="kt-numberinput-affix kt-numberinput-suffix"
              aria-hidden="true"
            >
              {suffix}
            </span>
          ) : null}
          <div className="kt-numberinput-steps">
            <IconButton
              label={`Decrease ${fieldName}`}
              size="sm"
              variant="ghost"
              className="kt-numberinput-step"
              disabled={decrementDisabled}
              onClick={() => stepBy(-1)}
            >
              <Minus />
            </IconButton>
            <IconButton
              label={`Increase ${fieldName}`}
              size="sm"
              variant="ghost"
              className="kt-numberinput-step"
              disabled={incrementDisabled}
              onClick={() => stepBy(1)}
            >
              <Plus />
            </IconButton>
          </div>
        </div>
        <FieldNote id={noteId} hint={hint} error={message} />
        {name ? (
          <input
            type="hidden"
            name={name}
            value={current !== null ? format(current) : ""}
          />
        ) : null}
      </div>
    );
  },
);

/* -------------------------------------------------------------------------- */
/* Slider                                                                     */
/* -------------------------------------------------------------------------- */

export interface SliderMark {
  value: number;
  label?: ReactNode;
}

export interface SliderProps extends Omit<
  ComponentPropsWithoutRef<"input">,
  "type" | "value" | "defaultValue" | "onChange" | "min" | "max" | "step"
> {
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  showValue?: boolean;
  formatValue?: (value: number) => string;
  marks?: readonly SliderMark[];
}

export function Slider({
  value,
  defaultValue,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  label,
  hint,
  error,
  showValue = true,
  formatValue,
  marks,
  id,
  disabled = false,
  className,
  "aria-describedby": ariaDescribedBy,
  ...props
}: SliderProps) {
  const uid = useId();
  const baseId = safeId("kt-slider", uid);
  const inputId = id ?? baseId + "-input";
  const noteId = baseId + "-note";
  const safeMin = Number.isFinite(min) ? min : 0;
  const safeMax = Number.isFinite(max) && max > safeMin ? max : safeMin + 100;
  const safeStep = Number.isFinite(step) && step > 0 ? step : 1;
  const [internal, setInternal] = useState<number>(() =>
    clampNumber(
      defaultValue !== undefined ? defaultValue : safeMin,
      safeMin,
      safeMax,
    ),
  );
  const raw = value !== undefined && Number.isFinite(value) ? value : internal;
  const current = clampNumber(raw, safeMin, safeMax);
  const percent =
    safeMax === safeMin ? 0 : ((current - safeMin) / (safeMax - safeMin)) * 100;
  const boundedPercent = clampNumber(percent, 0, 100);
  const display = formatValue ? formatValue(current) : String(current);
  const message = error;
  const describedBy = cx(ariaDescribedBy, hint || message ? noteId : undefined);
  const fillStyle = {
    "--kt-slider-fill": `${boundedPercent}%`,
  } as CSSProperties;

  return (
    <div
      className={cx("kt-field kt-slider", className)}
      data-disabled={disabled ? "true" : undefined}
    >
      {label || showValue ? (
        <div className="kt-slider-head">
          {label ? <label htmlFor={inputId}>{label}</label> : <span />}
          {showValue ? (
            <output
              htmlFor={inputId}
              className="kt-slider-value"
              aria-hidden="true"
            >
              {display}
            </output>
          ) : null}
        </div>
      ) : null}
      <input
        {...props}
        id={inputId}
        type="range"
        className="kt-slider-input"
        style={fillStyle}
        value={current}
        min={safeMin}
        max={safeMax}
        step={safeStep}
        disabled={disabled}
        aria-valuetext={formatValue ? display : undefined}
        aria-invalid={message ? true : undefined}
        aria-describedby={describedBy || undefined}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          const next = clampNumber(
            Number(event.target.value),
            safeMin,
            safeMax,
          );
          if (value === undefined) setInternal(next);
          onChange?.(next);
        }}
      />
      {marks && marks.length > 0 ? (
        <div className="kt-slider-marks" aria-hidden="true">
          {marks.map((mark, index) => {
            const position =
              safeMax === safeMin
                ? 0
                : clampNumber(
                    ((mark.value - safeMin) / (safeMax - safeMin)) * 100,
                    0,
                    100,
                  );
            return (
              <span
                key={`${mark.value}-${index}`}
                className="kt-slider-mark"
                data-edge={
                  position <= 0 ? "min" : position >= 100 ? "max" : undefined
                }
                style={{ insetInlineStart: `${position}%` }}
              >
                {mark.label ?? mark.value}
              </span>
            );
          })}
        </div>
      ) : null}
      <FieldNote id={noteId} hint={hint} error={message} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* ColorPicker                                                                */
/* -------------------------------------------------------------------------- */

export interface ColorOption {
  value: string;
  label?: string;
}

const DEFAULT_COLOR_SWATCHES: readonly ColorOption[] = [
  { value: "#6b3fd1", label: "Iris" },
  { value: "#3f5bd9", label: "Cobalt" },
  { value: "#2c7a7b", label: "Teal" },
  { value: "#1f7a5a", label: "Pine" },
  { value: "#875000", label: "Ochre" },
  { value: "#b4532a", label: "Clay" },
  { value: "#b02a22", label: "Brick" },
  { value: "#923559", label: "Rose" },
  { value: "#5c6370", label: "Slate" },
  { value: "#202228", label: "Ink" },
  { value: "#8b8f98", label: "Mist" },
  { value: "#ffffff", label: "Paper" },
];

function normalizeHex(value: string): string | null {
  const raw = value.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    return (
      "#" +
      raw
        .split("")
        .map((char) => char + char)
        .join("")
    ).toLowerCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(raw)) {
    return ("#" + raw).toLowerCase();
  }
  return null;
}

function readableInk(hex: string) {
  const normalized = normalizeHex(hex) ?? "#000000";
  const r = parseInt(normalized.slice(1, 3), 16);
  const g = parseInt(normalized.slice(3, 5), 16);
  const b = parseInt(normalized.slice(5, 7), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#141416" : "#ffffff";
}

export interface ColorPickerProps {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  colors?: readonly (string | ColorOption)[];
  disabled?: boolean;
  clearable?: boolean;
  allowCustom?: boolean;
  name?: string;
  id?: string;
  placement?: PopoverPlacement;
  dialogLabel?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  className?: string;
}

export function ColorPicker({
  value,
  defaultValue = "",
  onChange,
  label,
  hint,
  error,
  colors,
  disabled = false,
  clearable = true,
  allowCustom = true,
  name,
  id,
  placement = "bottom-start",
  dialogLabel = "Choose colour",
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  className,
}: ColorPickerProps) {
  const uid = useId();
  const baseId = safeId("kt-color", uid);
  const triggerId = id ?? baseId + "-trigger";
  const labelId = baseId + "-label";
  const dialogId = baseId + "-dialog";
  const noteId = hint || error ? baseId + "-note" : undefined;
  const customId = baseId + "-custom";
  const anchorRef = useRef<HTMLButtonElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const customRef = useRef<HTMLInputElement>(null);
  const swatchRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const openedRef = useRef(false);
  const [uncontrolled, setUncontrolled] = useState(defaultValue);
  const currentRaw = value !== undefined ? value : uncontrolled;
  const currentNormalized = normalizeHex(currentRaw);
  const swatches = useMemo<ColorOption[]>(() => {
    const source = colors ?? DEFAULT_COLOR_SWATCHES;
    const list: ColorOption[] = [];
    for (const item of source) {
      if (typeof item === "string") {
        const normalized = normalizeHex(item);
        if (normalized) list.push({ value: normalized, label: normalized });
      } else {
        const normalized = normalizeHex(item.value);
        if (normalized) {
          list.push({
            value: normalized,
            label: item.label ?? normalized,
          });
        }
      }
    }
    return list;
  }, [colors]);
  const [open, setOpen] = useState(false);
  const [activeSwatch, setActiveSwatch] = useState(0);
  const [draft, setDraft] = useState(currentNormalized ?? "");
  const [localError, setLocalError] = useState<string | null>(null);
  const container = usePortalContainer(open, anchorRef);

  useFloatingLayer({
    open,
    container,
    anchorRef,
    layerRef,
    placement,
    offset: 6,
  });

  const close = useCallback((restoreFocus: boolean) => {
    setOpen(false);
    setLocalError(null);
    if (restoreFocus) anchorRef.current?.focus({ preventScroll: true });
  }, []);

  useDismiss({
    open,
    anchorRef,
    layerRef,
    onDismiss: (reason) => close(reason === "escape"),
  });

  useEffect(() => {
    if (disabled && open) close(false);
  }, [disabled, open, close]);

  useEffect(() => {
    if (!open) {
      openedRef.current = false;
      setLocalError(null);
      return;
    }
    if (!container || openedRef.current) return;
    openedRef.current = true;
    setDraft(currentNormalized ?? "");
    const chosen = Math.max(
      0,
      swatches.findIndex((swatch) => swatch.value === currentNormalized),
    );
    setActiveSwatch(chosen);
    const frame = requestAnimationFrame(() => {
      if (swatches.length > 0) {
        swatchRefs.current[chosen]?.focus();
      } else if (allowCustom) {
        customRef.current?.focus();
      }
    });
    return () => cancelAnimationFrame(frame);
    // Only on open/container; subsequent value edits should not steal focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, container]);

  useEffect(() => {
    if (!open) return;
    function onFocusIn(event: Event) {
      const target = event.target as Node | null;
      if (!target) return;
      const layer = layerRef.current ?? document.getElementById(dialogId);
      if (anchorRef.current?.contains(target) || layer?.contains(target)) {
        return;
      }
      close(false);
    }
    document.addEventListener("focusin", onFocusIn);
    return () => document.removeEventListener("focusin", onFocusIn);
  }, [open, close]);

  function commit(next: string) {
    const normalized = next ? (normalizeHex(next) ?? next) : "";
    if (value === undefined) setUncontrolled(normalized);
    onChange?.(normalized);
    setDraft(normalized);
    setLocalError(null);
    setOpen(false);
    anchorRef.current?.focus({ preventScroll: true });
  }

  function applyCustom() {
    const normalized = normalizeHex(draft);
    if (!normalized) {
      setLocalError("Enter a 6-digit hex colour, like #6b3fd1.");
      customRef.current?.focus();
      return;
    }
    commit(normalized);
  }

  function handleSwatchKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    if (!swatches.length) return;
    let next = index;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      next = (index + 1) % swatches.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      next = (index - 1 + swatches.length) % swatches.length;
    } else if (event.key === "Home") {
      next = 0;
    } else if (event.key === "End") {
      next = swatches.length - 1;
    } else {
      return;
    }
    event.preventDefault();
    setActiveSwatch(next);
    swatchRefs.current[next]?.focus();
  }

  const message = error ?? localError;
  const hasExternalError = Boolean(error);
  const describedBy = cx(ariaDescribedBy, noteId) || undefined;
  const draftNormalized = normalizeHex(draft);

  return (
    <div
      className={cx("kt-field kt-colorpicker", className)}
      data-open={open || undefined}
      data-value={currentNormalized ?? ""}
    >
      {label ? (
        <label htmlFor={triggerId} id={labelId}>
          {label}
        </label>
      ) : null}
      <button
        ref={anchorRef}
        id={triggerId}
        type="button"
        className="kt-input kt-color-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        aria-labelledby={ariaLabelledBy ?? (label ? labelId : undefined)}
        aria-label={label ? undefined : ariaLabel}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          if (open) close(false);
          else setOpen(true);
        }}
        onKeyDown={(event) => {
          if (disabled) return;
          if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span
          className="kt-color-trigger-swatch"
          aria-hidden="true"
          data-empty={!currentNormalized || undefined}
          style={
            currentNormalized
              ? { backgroundColor: currentNormalized }
              : undefined
          }
        />
        <span
          className="kt-color-trigger-value"
          data-placeholder={!currentRaw || undefined}
        >
          {(currentNormalized ?? currentRaw) || "Choose colour"}
        </span>
        <ChevronDown className="kt-color-trigger-chevron" aria-hidden="true" />
      </button>
      {hasExternalError || hint ? (
        <FieldNote id={noteId} hint={hint} error={error} />
      ) : null}
      {name ? (
        <input type="hidden" name={name} value={currentNormalized ?? ""} />
      ) : null}
      {open && container
        ? createPortal(
            <div
              ref={layerRef}
              id={dialogId}
              role="dialog"
              aria-label={dialogLabel}
              className="kt-colorpicker-popover kt-floating"
              data-kt-floating=""
              tabIndex={-1}
            >
              <div className="kt-colorpicker-section">
                <span className="kt-colorpicker-heading">Presets</span>
                <div
                  className="kt-color-grid"
                  role="radiogroup"
                  aria-label="Preset colours"
                >
                  {swatches.map((swatch, index) => {
                    const selected = swatch.value === currentNormalized;
                    return (
                      <button
                        key={swatch.value}
                        ref={(node) => {
                          swatchRefs.current[index] = node;
                        }}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={swatch.label ?? swatch.value}
                        tabIndex={index === activeSwatch ? 0 : -1}
                        className="kt-color-swatch-button"
                        data-selected={selected || undefined}
                        style={{
                          backgroundColor: swatch.value,
                          color: readableInk(swatch.value),
                        }}
                        onFocus={() => setActiveSwatch(index)}
                        onKeyDown={(event) => handleSwatchKeyDown(event, index)}
                        onClick={() => commit(swatch.value)}
                      >
                        {selected ? <Check aria-hidden="true" /> : null}
                      </button>
                    );
                  })}
                </div>
              </div>
              {allowCustom ? (
                <div className="kt-colorpicker-section">
                  <label className="kt-colorpicker-heading" htmlFor={customId}>
                    Custom colour
                  </label>
                  <div className="kt-colorpicker-custom">
                    <span
                      className="kt-color-custom-preview"
                      aria-hidden="true"
                      data-empty={!draftNormalized || undefined}
                      style={
                        draftNormalized
                          ? { backgroundColor: draftNormalized }
                          : undefined
                      }
                    />
                    <Input
                      ref={customRef}
                      id={customId}
                      className="kt-colorpicker-input"
                      value={draft}
                      placeholder="#6b3fd1"
                      disabled={disabled}
                      autoComplete="off"
                      spellCheck={false}
                      aria-invalid={localError ? true : undefined}
                      aria-describedby={
                        localError ? baseId + "-custom-error" : undefined
                      }
                      onChange={(event) => {
                        setDraft(event.target.value);
                        if (localError) setLocalError(null);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          applyCustom();
                        }
                      }}
                    />
                    <Button size="sm" disabled={disabled} onClick={applyCustom}>
                      Apply
                    </Button>
                  </div>
                  {localError ? (
                    <span
                      id={baseId + "-custom-error"}
                      role="alert"
                      className="kt-field-note kt-error"
                    >
                      {localError}
                    </span>
                  ) : null}
                </div>
              ) : null}
              {clearable && currentRaw ? (
                <div className="kt-colorpicker-footer">
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={disabled}
                    onClick={() => commit("")}
                  >
                    Clear colour
                  </Button>
                </div>
              ) : null}
            </div>,
            container,
          )
        : null}
      {!hasExternalError && localError && !allowCustom ? (
        <FieldNote id={noteId} hint={hint} error={message} />
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* TimePicker helpers                                                         */
/* -------------------------------------------------------------------------- */

interface TimeParts {
  hour: number;
  minute: number;
  second: number;
}

function parseTimeParts(value: string | null | undefined): TimeParts | null {
  if (!value) return null;
  const match = value.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const second = match[3] !== undefined ? Number(match[3]) : 0;
  if (
    !Number.isFinite(hour) ||
    !Number.isFinite(minute) ||
    !Number.isFinite(second) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59 ||
    second < 0 ||
    second > 59
  ) {
    return null;
  }
  return { hour, minute, second };
}

function canonicalTime(parts: TimeParts, showSeconds: boolean) {
  return (
    `${pad2(parts.hour)}:${pad2(parts.minute)}` +
    (showSeconds ? `:${pad2(parts.second)}` : "")
  );
}

function normalizeTimeValue(
  value: string | null | undefined,
  showSeconds: boolean,
) {
  const parts = parseTimeParts(value);
  return parts ? canonicalTime(parts, showSeconds) : null;
}

function parseTimeInputValue(text: string, showSeconds: boolean) {
  const raw = text.trim();
  if (!raw) return null;
  const match = raw.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]\.?m\.?)?$/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const second = match[3] !== undefined ? Number(match[3]) : 0;
  if (
    !Number.isFinite(hour) ||
    !Number.isFinite(minute) ||
    !Number.isFinite(second) ||
    minute > 59 ||
    second > 59
  ) {
    return null;
  }
  const marker = match[4]?.toLowerCase().replace(/\./g, "");
  if (marker) {
    if (hour < 1 || hour > 12) return null;
    if (marker === "am") hour = hour === 12 ? 0 : hour;
    else if (marker === "pm") hour = hour === 12 ? 12 : hour + 12;
    else return null;
  } else if (hour > 23) {
    return null;
  }
  return canonicalTime({ hour, minute, second }, showSeconds);
}

function formatTimeDisplay(
  value: string,
  showSeconds: boolean,
  hour12: boolean,
) {
  const parts = parseTimeParts(value);
  if (!parts) return "";
  if (hour12) {
    const period = parts.hour >= 12 ? "PM" : "AM";
    const hour = parts.hour % 12 || 12;
    return (
      `${hour}:${pad2(parts.minute)}` +
      (showSeconds ? `:${pad2(parts.second)}` : "") +
      ` ${period}`
    );
  }
  return canonicalTime(parts, showSeconds);
}

function timeInSeconds(value: string) {
  const parts = parseTimeParts(value);
  if (!parts) return 0;
  return parts.hour * 3600 + parts.minute * 60 + parts.second;
}

function nowTimeParts(): TimeParts {
  const now = new Date();
  return { hour: now.getHours(), minute: now.getMinutes(), second: 0 };
}

/* -------------------------------------------------------------------------- */
/* TimePicker                                                                 */
/* -------------------------------------------------------------------------- */

export interface TimePickerProps {
  value?: string | null;
  defaultValue?: string | null;
  onChange?: (value: string | null) => void;
  label?: ReactNode;
  placeholder?: string;
  name?: string;
  id?: string;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
  error?: ReactNode;
  hint?: ReactNode;
  clearable?: boolean;
  showSeconds?: boolean;
  hour12?: boolean;
  minuteStep?: number;
  secondStep?: number;
  /** Lower bound in HH:mm or HH:mm:ss form. */
  min?: string;
  /** Upper bound in HH:mm or HH:mm:ss form. */
  max?: string;
  placement?: PopoverPlacement;
  dialogLabel?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  className?: string;
}

export const TimePicker = forwardRef<HTMLInputElement, TimePickerProps>(
  function TimePicker(
    {
      value,
      defaultValue = null,
      onChange,
      label,
      placeholder = "Select time",
      name,
      id,
      disabled = false,
      required = false,
      invalid = false,
      error,
      hint,
      clearable = true,
      showSeconds = false,
      hour12 = false,
      minuteStep = 1,
      secondStep = 1,
      min,
      max,
      placement = "bottom-start",
      dialogLabel = "Choose time",
      "aria-label": ariaLabel,
      "aria-labelledby": ariaLabelledBy,
      "aria-describedby": ariaDescribedBy,
      className,
    },
    ref,
  ) {
    const uid = useId();
    const baseId = safeId("kt-timepicker", uid);
    const inputId = id ?? baseId + "-input";
    const noteId = baseId + "-note";
    const dialogId = baseId + "-dialog";
    const controlRef = useRef<HTMLDivElement>(null);
    const layerRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const toggleRef = useRef<HTMLButtonElement>(null);
    useImperativeHandle(ref, () => inputRef.current as HTMLInputElement);
    const [uncontrolled, setUncontrolled] = useState<string | null>(() =>
      normalizeTimeValue(defaultValue, showSeconds),
    );
    const current =
      value !== undefined
        ? normalizeTimeValue(value, showSeconds)
        : normalizeTimeValue(uncontrolled, showSeconds);
    const [text, setText] = useState(() =>
      current ? formatTimeDisplay(current, showSeconds, hour12) : "",
    );
    const [localError, setLocalError] = useState<string | null>(null);
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState<string | null>(current);
    const container = usePortalContainer(open, controlRef);
    const currentKey = `${current ?? ""}|${showSeconds ? "1" : "0"}|${hour12 ? "1" : "0"}`;

    useFloatingLayer({
      open,
      container,
      anchorRef: controlRef,
      layerRef,
      placement,
      offset: 6,
    });

    const close = useCallback((restoreFocus: boolean) => {
      setOpen(false);
      if (restoreFocus) toggleRef.current?.focus({ preventScroll: true });
    }, []);

    useDismiss({
      open,
      anchorRef: controlRef,
      layerRef,
      onDismiss: (reason) => close(reason === "escape"),
    });

    useLayoutEffect(() => {
      setText(current ? formatTimeDisplay(current, showSeconds, hour12) : "");
      setLocalError(null);
      // Sync formatting when the committed value or format options change.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentKey]);

    useEffect(() => {
      if (disabled && open) close(false);
    }, [disabled, open, close]);

    useEffect(() => {
      if (!open) return;
      function onFocusIn(event: Event) {
        const target = event.target as Node | null;
        if (!target) return;
        const layer = layerRef.current ?? document.getElementById(dialogId);
        if (controlRef.current?.contains(target) || layer?.contains(target)) {
          return;
        }
        close(false);
      }
      document.addEventListener("focusin", onFocusIn);
      return () => document.removeEventListener("focusin", onFocusIn);
    }, [open, close, dialogId]);

    useLayoutEffect(() => {
      if (!open || !container) return;
      const frame = requestAnimationFrame(() => {
        layerRef.current
          ?.querySelector<HTMLButtonElement>(".kt-select-trigger")
          ?.focus({ preventScroll: true });
      });
      return () => cancelAnimationFrame(frame);
    }, [open, container]);

    const safeMinuteStep = Math.max(1, Math.min(59, Math.round(minuteStep)));
    const safeSecondStep = Math.max(1, Math.min(59, Math.round(secondStep)));
    const seed = current ?? canonicalTime(nowTimeParts(), showSeconds);
    const draftParts = parseTimeParts(draft ?? seed) ?? nowTimeParts();
    const minuteValues = useMemo(() => {
      const values = new Set<number>();
      for (let minute = 0; minute < 60; minute += safeMinuteStep) {
        values.add(minute);
      }
      values.add(draftParts.minute);
      return Array.from(values).sort((a, b) => a - b);
    }, [safeMinuteStep, draftParts.minute]);
    const secondValues = useMemo(() => {
      const values = new Set<number>();
      for (let second = 0; second < 60; second += safeSecondStep) {
        values.add(second);
      }
      values.add(draftParts.second);
      return Array.from(values).sort((a, b) => a - b);
    }, [safeSecondStep, draftParts.second]);
    const hourOptions = useMemo<SelectOption<string>[]>(
      () =>
        hour12
          ? Array.from({ length: 12 }, (_, index) => ({
              value: String(index + 1),
              label: String(index + 1),
            }))
          : Array.from({ length: 24 }, (_, hour) => ({
              value: String(hour),
              label: pad2(hour),
            })),
      [hour12],
    );
    const minuteOptions = useMemo<SelectOption<string>[]>(
      () =>
        minuteValues.map((minute) => ({
          value: String(minute),
          label: pad2(minute),
        })),
      [minuteValues],
    );
    const secondOptions = useMemo<SelectOption<string>[]>(
      () =>
        secondValues.map((second) => ({
          value: String(second),
          label: pad2(second),
        })),
      [secondValues],
    );
    const periodOptions: SelectOption<string>[] = [
      { value: "AM", label: "AM" },
      { value: "PM", label: "PM" },
    ];
    const normalizedMin = min ? normalizeTimeValue(min, showSeconds) : null;
    const normalizedMax = max ? normalizeTimeValue(max, showSeconds) : null;

    function constraintFor(canonical: string) {
      const seconds = timeInSeconds(canonical);
      if (normalizedMin && seconds < timeInSeconds(normalizedMin)) {
        if (normalizedMax) {
          return `Choose a time between ${formatTimeDisplay(normalizedMin, showSeconds, hour12)} and ${formatTimeDisplay(normalizedMax, showSeconds, hour12)}.`;
        }
        return `Choose a time on or after ${formatTimeDisplay(normalizedMin, showSeconds, hour12)}.`;
      }
      if (normalizedMax && seconds > timeInSeconds(normalizedMax)) {
        return `Choose a time on or before ${formatTimeDisplay(normalizedMax, showSeconds, hour12)}.`;
      }
      return null;
    }

    function commit(next: string | null) {
      setLocalError(null);
      setText(next ? formatTimeDisplay(next, showSeconds, hour12) : "");
      if (value === undefined) setUncontrolled(next);
      onChange?.(next);
    }

    function openPicker() {
      if (disabled) return;
      setDraft(current ?? canonicalTime(nowTimeParts(), showSeconds));
      setOpen(true);
    }

    function closeToToggle() {
      setOpen(false);
      toggleRef.current?.focus({ preventScroll: true });
    }

    function commitText() {
      const raw = text.trim();
      if (!raw) {
        if (required) {
          setLocalError("Enter a time.");
          return false;
        }
        commit(null);
        return true;
      }
      const parsed = parseTimeInputValue(raw, showSeconds);
      if (!parsed) {
        setLocalError(
          hour12
            ? "Enter a time like 9:30 AM."
            : `Enter a time like ${showSeconds ? "09:30:00" : "09:30"}.`,
        );
        return false;
      }
      const problem = constraintFor(parsed);
      if (problem) {
        setLocalError(problem);
        return false;
      }
      commit(parsed);
      return true;
    }

    function handleBlur() {
      const raw = text.trim();
      const formatted = current
        ? formatTimeDisplay(current, showSeconds, hour12)
        : "";
      if (raw === formatted) return;
      if (!raw) {
        if (required) {
          setLocalError("Enter a time.");
          return;
        }
        commit(null);
        return;
      }
      const parsed = parseTimeInputValue(raw, showSeconds);
      if (!parsed) {
        setLocalError(
          hour12
            ? "Enter a time like 9:30 AM."
            : `Enter a time like ${showSeconds ? "09:30:00" : "09:30"}.`,
        );
        return;
      }
      const problem = constraintFor(parsed);
      if (problem) {
        setLocalError(problem);
        return;
      }
      commit(parsed);
    }

    function updateDraft(nextParts: TimeParts) {
      const next = canonicalTime(nextParts, showSeconds);
      const problem = constraintFor(next);
      if (problem) {
        setLocalError(problem);
        return;
      }
      setLocalError(null);
      setDraft(next);
      commit(next);
    }

    function handleHourSelect(nextValue: string) {
      const parts = { ...draftParts };
      const raw = Number(nextValue);
      if (hour12) {
        const period = parts.hour >= 12 ? "PM" : "AM";
        parts.hour = (raw % 12) + (period === "PM" ? 12 : 0);
      } else {
        parts.hour = raw;
      }
      updateDraft(parts);
    }

    function handlePeriodSelect(nextValue: string) {
      const parts = { ...draftParts };
      const hour12Value = parts.hour % 12;
      parts.hour = hour12Value + (nextValue === "PM" ? 12 : 0);
      updateDraft(parts);
    }

    const message = error ?? localError;
    const hasMessage =
      message !== null && message !== undefined && message !== "";
    const describedBy =
      cx(ariaDescribedBy, hint || hasMessage ? noteId : undefined) || undefined;
    const displayHour = hour12 ? draftParts.hour % 12 || 12 : draftParts.hour;
    const displayPeriod = draftParts.hour >= 12 ? "PM" : "AM";

    return (
      <div
        className={cx("kt-field kt-timepicker", className)}
        data-open={open || undefined}
      >
        {label ? <label htmlFor={inputId}>{label}</label> : null}
        <div ref={controlRef} className="kt-timepicker-control">
          <Input
            ref={inputRef}
            id={inputId}
            type="text"
            className="kt-input kt-timepicker-input"
            value={text}
            placeholder={placeholder}
            disabled={disabled}
            required={required}
            autoComplete="off"
            spellCheck={false}
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            aria-invalid={invalid || hasMessage || undefined}
            aria-describedby={describedBy}
            onChange={(event: ChangeEvent<HTMLInputElement>) => {
              setText(event.target.value);
              if (localError) setLocalError(null);
            }}
            onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
              if (event.key === "Enter") {
                event.preventDefault();
                if (commitText() && open) closeToToggle();
              } else if (
                !open &&
                (event.key === "ArrowDown" ||
                  (event.altKey && event.key === "ArrowDown"))
              ) {
                event.preventDefault();
                openPicker();
              } else if (open && event.key === "Escape") {
                event.preventDefault();
                closeToToggle();
              }
            }}
            onBlur={handleBlur}
          />
          <div className="kt-timepicker-actions">
            {clearable && current && !disabled ? (
              <IconButton
                label="Clear time"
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
              label={open ? "Close time picker" : "Choose time"}
              aria-haspopup="dialog"
              aria-expanded={open}
              aria-controls={open ? dialogId : undefined}
              disabled={disabled}
              onClick={() => {
                if (open) closeToToggle();
                else openPicker();
              }}
            >
              <Clock3 />
            </IconButton>
          </div>
          {name ? (
            <input type="hidden" name={name} value={current ?? ""} />
          ) : null}
        </div>
        {open && container
          ? createPortal(
              <div
                ref={layerRef}
                id={dialogId}
                role="dialog"
                aria-label={dialogLabel}
                className="kt-timepicker-popover kt-floating"
                data-kt-floating=""
                tabIndex={-1}
              >
                <div className="kt-timepicker-fields">
                  <Select
                    label="Hour"
                    value={String(displayHour)}
                    options={hourOptions}
                    onChange={handleHourSelect}
                  />
                  <Select
                    label="Minute"
                    value={String(draftParts.minute)}
                    options={minuteOptions}
                    onChange={(nextValue) =>
                      updateDraft({ ...draftParts, minute: Number(nextValue) })
                    }
                  />
                  {hour12 ? (
                    <Select
                      label="Period"
                      value={displayPeriod}
                      options={periodOptions}
                      onChange={handlePeriodSelect}
                    />
                  ) : null}
                  {showSeconds ? (
                    <Select
                      label="Second"
                      value={String(draftParts.second)}
                      options={secondOptions}
                      onChange={(nextValue) =>
                        updateDraft({
                          ...draftParts,
                          second: Number(nextValue),
                        })
                      }
                    />
                  ) : null}
                </div>
                <div className="kt-timepicker-footer">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => updateDraft(nowTimeParts())}
                  >
                    Now
                  </Button>
                  {clearable && current ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        commit(null);
                        setDraft(null);
                        closeToToggle();
                      }}
                    >
                      Clear
                    </Button>
                  ) : null}
                  <Button size="sm" onClick={closeToToggle}>
                    Done
                  </Button>
                </div>
              </div>,
              container,
            )
          : null}
        {hasMessage || hint ? (
          <span
            id={noteId}
            role={hasMessage ? "alert" : undefined}
            className={cx(
              "kt-field-note",
              hasMessage ? "kt-error" : "kt-muted",
            )}
          >
            {message ?? hint}
          </span>
        ) : null}
      </div>
    );
  },
);

/* -------------------------------------------------------------------------- */
/* DateTimePicker                                                             */
/* -------------------------------------------------------------------------- */

export interface DateTimePickerProps {
  value?: Date | null;
  defaultValue?: Date | null;
  onChange?: (date: Date | null) => void;
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  name?: string;
  id?: string;
  min?: Date;
  max?: Date;
  isDateDisabled?: (date: Date) => boolean;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
  clearable?: boolean;
  weekStartsOn?: WeekStart;
  locale?: string;
  today?: Date;
  minuteStep?: number;
  secondStep?: number;
  showSeconds?: boolean;
  hour12?: boolean;
  /** Time used when a date is chosen before any time value exists. */
  defaultTime?: string;
  dateLabel?: string;
  timeLabel?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  className?: string;
}

function startOfLocalDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function localDateTimeValue(date: Date, showSeconds: boolean) {
  return (
    `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}` +
    `T${pad2(date.getHours())}:${pad2(date.getMinutes())}` +
    (showSeconds ? `:${pad2(date.getSeconds())}` : "")
  );
}

function combineDateAndTime(
  day: Date,
  time: string,
  showSeconds: boolean,
): Date | null {
  const parts = parseTimeParts(time);
  if (!parts) return null;
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    parts.hour,
    parts.minute,
    showSeconds ? parts.second : 0,
    0,
  );
}

export function DateTimePicker({
  value,
  defaultValue = null,
  onChange,
  label,
  hint,
  error,
  name,
  id,
  min,
  max,
  isDateDisabled,
  disabled = false,
  required = false,
  invalid = false,
  clearable = true,
  weekStartsOn,
  locale = "en-US",
  today,
  minuteStep = 1,
  secondStep = 1,
  showSeconds = false,
  hour12 = false,
  defaultTime,
  dateLabel = "Date",
  timeLabel = "Time",
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  className,
}: DateTimePickerProps) {
  const uid = useId();
  const baseId = safeId("kt-datetimepicker", uid);
  const labelId = baseId + "-label";
  const noteId = baseId + "-note";
  const initial = defaultValue ? new Date(defaultValue) : null;
  const [uncontrolled, setUncontrolled] = useState<Date | null>(initial);
  const current = value !== undefined ? value : uncontrolled;
  const currentDay = current ? startOfLocalDay(current) : null;
  const currentTime = current
    ? normalizeTimeValue(
        `${pad2(current.getHours())}:${pad2(current.getMinutes())}:${pad2(current.getSeconds())}`,
        showSeconds,
      )
    : null;
  const fallbackTime = useMemo(
    () =>
      normalizeTimeValue(defaultTime, showSeconds) ??
      (showSeconds ? "09:00:00" : "09:00"),
    [defaultTime, showSeconds],
  );
  const [time, setTime] = useState<string>(() => currentTime ?? "");
  const keyRef = useRef<string>(
    current ? localDateTimeValue(current, showSeconds) : "",
  );

  useLayoutEffect(() => {
    const key = current ? localDateTimeValue(current, showSeconds) : "";
    if (key === keyRef.current) return;
    keyRef.current = key;
    setTime(currentTime ?? "");
  }, [current, currentTime, showSeconds]);

  function commit(next: Date | null) {
    if (next) keyRef.current = localDateTimeValue(next, showSeconds);
    else keyRef.current = "";
    if (value === undefined) setUncontrolled(next);
    onChange?.(next);
  }

  function handleDateChange(day: Date | null) {
    if (!day) {
      setTime("");
      commit(null);
      return;
    }
    const chosenTime = time || fallbackTime;
    const combined = combineDateAndTime(day, chosenTime, showSeconds);
    if (!combined) return;
    setTime(chosenTime);
    commit(combined);
  }

  function handleTimeChange(nextTime: string | null) {
    if (nextTime === null) {
      if (!currentDay) return;
      const fallback = showSeconds ? "00:00:00" : "00:00";
      const combined = combineDateAndTime(currentDay, fallback, showSeconds);
      if (!combined) return;
      setTime(fallback);
      commit(combined);
      return;
    }
    const day =
      currentDay ?? startOfLocalDay(today ? new Date(today) : new Date());
    const combined = combineDateAndTime(day, nextTime, showSeconds);
    if (!combined) return;
    setTime(nextTime);
    commit(combined);
  }

  const message = error;
  const hasError = Boolean(message);
  const describedBy =
    cx(ariaDescribedBy, hint || hasError ? noteId : undefined) || undefined;
  const rootLabelId = label ? labelId : undefined;

  return (
    <div
      className={cx("kt-field kt-datetimepicker", className)}
      role="group"
      aria-labelledby={ariaLabelledBy ?? (label ? rootLabelId : undefined)}
      aria-label={label ? undefined : ariaLabel}
      data-invalid={invalid || hasError || undefined}
    >
      {label ? (
        <span id={labelId} className="kt-field-label">
          {label}
        </span>
      ) : null}
      <div className="kt-datetimepicker-row">
        <DatePicker
          id={id ? id + "-date" : undefined}
          value={currentDay}
          onChange={handleDateChange}
          aria-label={dateLabel}
          aria-describedby={describedBy}
          min={min}
          max={max}
          isDateDisabled={isDateDisabled}
          disabled={disabled}
          required={required}
          invalid={invalid || hasError}
          clearable={clearable}
          weekStartsOn={weekStartsOn}
          locale={locale}
          today={today}
          placeholder="Select date"
        />
        <TimePicker
          value={time || null}
          onChange={handleTimeChange}
          aria-label={timeLabel}
          aria-describedby={describedBy}
          disabled={disabled}
          required={required}
          invalid={invalid || hasError}
          clearable={false}
          showSeconds={showSeconds}
          hour12={hour12}
          minuteStep={minuteStep}
          secondStep={secondStep}
          placeholder="Select time"
        />
      </div>
      {message || hint ? (
        <span
          id={noteId}
          role={hasError ? "alert" : undefined}
          className={cx("kt-field-note", hasError ? "kt-error" : "kt-muted")}
        >
          {message ?? hint}
        </span>
      ) : null}
      {name ? (
        <input
          type="hidden"
          name={name}
          value={current ? localDateTimeValue(current, showSeconds) : ""}
        />
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Stepper                                                                    */
/* -------------------------------------------------------------------------- */

export interface StepperStep {
  id: string;
  label: ReactNode;
  description?: ReactNode;
  optional?: boolean;
}

export interface StepperProps {
  steps: readonly StepperStep[];
  /** Zero-based active step index. */
  current: number;
  onStepChange?: (index: number) => void;
  /** Explicit completed step indices; defaults to steps before current. */
  completed?: readonly number[];
  orientation?: "horizontal" | "vertical";
  label?: string;
  /** Allow jumping to upcoming steps when onStepChange is supplied. */
  allowFuture?: boolean;
  className?: string;
}

export function Stepper({
  steps,
  current,
  onStepChange,
  completed,
  orientation = "horizontal",
  label = "Progress",
  allowFuture = false,
  className,
}: StepperProps) {
  if (!steps.length) return null;
  const active = Math.min(
    Math.max(0, Math.floor(Number.isFinite(current) ? current : 0)),
    steps.length - 1,
  );
  return (
    <nav
      aria-label={label}
      className={cx("kt-steps", className)}
      data-orientation={orientation}
    >
      <ol className="kt-steps-list">
        {steps.map((step, index) => {
          const done = completed ? completed.includes(index) : index < active;
          const status =
            index === active ? "current" : done ? "complete" : "upcoming";
          const reachable = index <= active || done || allowFuture;
          const interactive = Boolean(onStepChange) && reachable;
          const content = (
            <>
              <span className="kt-step-head">
                <span className="kt-step-marker" aria-hidden="true">
                  {status === "complete" ? <Check /> : index + 1}
                </span>
                <span className="kt-step-text">
                  <span className="kt-step-label">
                    {step.label}
                    {step.optional ? (
                      <span className="kt-step-optional"> Optional</span>
                    ) : null}
                  </span>
                  {step.description ? (
                    <span className="kt-step-desc">{step.description}</span>
                  ) : null}
                </span>
              </span>
              <span className="kt-sr">
                {status === "complete"
                  ? "Completed"
                  : status === "current"
                    ? "Current step"
                    : "Upcoming"}
              </span>
            </>
          );
          return (
            <li key={step.id} className="kt-step" data-status={status}>
              {interactive ? (
                <button
                  type="button"
                  className="kt-step-action"
                  aria-current={status === "current" ? "step" : undefined}
                  onClick={() => onStepChange?.(index)}
                >
                  {content}
                </button>
              ) : (
                <div
                  className="kt-step-action"
                  aria-current={status === "current" ? "step" : undefined}
                >
                  {content}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

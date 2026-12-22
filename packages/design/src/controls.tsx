import {
  createContext,
  createElement,
  forwardRef,
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentPropsWithoutRef,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  Bell,
  Check,
  ChevronDown,
  CircleCheck,
  Lock,
  Search,
  TriangleAlert,
  X,
} from "lucide-react";

import {
  useDismiss,
  useFloatingLayer,
  usePortalContainer,
  type PopoverPlacement,
} from "./floating.js";

function cx(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

function sanitizeId(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, "");
}

/* -------------------------------------------------------------------------- */
/* Avatar, AvatarGroup, Presence                                              */
/* -------------------------------------------------------------------------- */

export type AvatarSize = "xs" | "sm" | "md" | "lg" | "xl";
export type AvatarTone = "accent" | "p1" | "p2" | "p3" | "p4" | "neutral";

export interface AvatarProps extends Omit<
  ComponentPropsWithoutRef<"span">,
  "children"
> {
  /** Full name used for the accessible label and generated initials. */
  name?: string;
  /** Explicit initials; overrides initials generated from name. */
  initials?: string;
  /** Optional image source. */
  src?: string;
  alt?: string;
  size?: AvatarSize;
  tone?: AvatarTone;
}

function initialsFromName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
  return (first + last).toUpperCase();
}

export const Avatar = forwardRef<HTMLSpanElement, AvatarProps>(function Avatar(
  {
    name,
    initials,
    src,
    alt,
    size = "md",
    tone = "accent",
    className,
    ...props
  },
  ref,
) {
  const {
    "aria-label": ariaLabel,
    "aria-hidden": ariaHidden,
    role,
    ...rest
  } = props;
  const hidden = ariaHidden === true || ariaHidden === "true";
  const label = ariaLabel ?? name;
  if (src) {
    return (
      <span
        {...rest}
        ref={ref}
        aria-hidden={ariaHidden}
        className={cx("kt-avatar", className)}
        data-size={size}
        data-tone={tone}
      >
        <img src={src} alt={alt ?? label ?? ""} />
      </span>
    );
  }
  const text = initials ?? (name ? initialsFromName(name) : "?");
  const describe = Boolean(label) && !hidden;
  return (
    <span
      {...rest}
      ref={ref}
      className={cx("kt-avatar", className)}
      data-size={size}
      data-tone={tone}
      role={role ?? (describe ? "img" : undefined)}
      aria-label={label}
    >
      <span aria-hidden={describe || undefined}>{text}</span>
    </span>
  );
});

export interface AvatarPerson {
  name: string;
  initials?: string;
  src?: string;
  alt?: string;
  tone?: AvatarTone;
}

export interface AvatarGroupProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "children"
> {
  people: readonly AvatarPerson[];
  /** Maximum avatars shown before collapsing into a +N chip. Defaults to 4. */
  max?: number;
  size?: AvatarSize;
  /** Accessible group label; generated from people when omitted. */
  label?: string;
}

export function AvatarGroup({
  people,
  max = 4,
  size = "md",
  label,
  className,
  ...props
}: AvatarGroupProps) {
  const limit = Math.max(1, Math.floor(max));
  const visible = people.slice(0, limit);
  const rest = people.length - visible.length;
  const generated = visible
    .map((person) => person.name)
    .join(", ")
    .concat(rest > 0 ? ` and ${rest} more` : "");
  const tones: AvatarTone[] = ["p1", "p2", "p3", "p4"];
  return (
    <div
      {...props}
      role={props.role ?? "group"}
      aria-label={props["aria-label"] ?? label ?? generated}
      className={cx("kt-avatar-group", className)}
    >
      {visible.map((person, index) => (
        <Avatar
          key={person.name + index}
          name={person.name}
          initials={person.initials}
          src={person.src}
          alt={person.alt}
          tone={person.tone ?? tones[index % tones.length]}
          size={size}
        />
      ))}
      {rest > 0 && (
        <Avatar
          initials={`+${rest}`}
          tone="neutral"
          size={size}
          aria-label={`${rest} more`}
        />
      )}
    </div>
  );
}

export type PresenceStatus = "online" | "away" | "offline";

export interface PresenceProps extends Omit<
  ComponentPropsWithoutRef<"span">,
  "children"
> {
  status?: PresenceStatus;
  /** Accessible label; pass false to mark the dot decorative. */
  label?: string | false;
  /** Optional avatar or content to anchor the dot to. */
  children?: ReactNode;
}

const presenceLabels: Record<PresenceStatus, string> = {
  online: "Online",
  away: "Away",
  offline: "Offline",
};

export function Presence({
  status = "online",
  label,
  children,
  className,
  ...props
}: PresenceProps) {
  const text = label === false ? undefined : (label ?? presenceLabels[status]);
  const hidden = label === false;
  const dot = (
    <span
      className={cx("kt-presence-dot", !children && "kt-presence-standalone")}
      data-status={status}
      role={hidden ? undefined : "img"}
      aria-label={hidden ? undefined : text}
      aria-hidden={hidden || undefined}
    />
  );
  if (!children) {
    return (
      <span
        {...props}
        className={cx("kt-presence", className)}
        data-status={status}
      >
        {dot}
      </span>
    );
  }
  return (
    <span
      {...props}
      className={cx("kt-presence-wrap", className)}
      data-status={status}
    >
      {children}
      {dot}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Status, Count                                                              */
/* -------------------------------------------------------------------------- */

export type StatusTone =
  "active" | "paused" | "draft" | "archived" | "danger" | "info" | "accent";

export interface StatusProps extends ComponentPropsWithoutRef<"span"> {
  tone?: StatusTone;
  pill?: boolean;
  pulse?: boolean;
}

export function Status({
  tone = "draft",
  pill = false,
  pulse = false,
  className,
  ...props
}: StatusProps) {
  return (
    <span
      {...props}
      className={cx(
        "kt-status",
        pill && "kt-status-pill",
        pulse && "kt-status-pulse",
        className,
      )}
      data-tone={tone}
    />
  );
}

export type CountTone =
  "neutral" | "accent" | "success" | "warning" | "danger" | "info";

export interface CountProps extends Omit<
  ComponentPropsWithoutRef<"span">,
  "children"
> {
  value?: number;
  /** Clamp the visible count to max+, e.g. 99+. */
  max?: number;
  tone?: CountTone;
  /** Accessible label, e.g. "12 unread notifications". */
  label?: string;
  children?: ReactNode;
}

export function Count({
  value,
  max,
  tone = "neutral",
  label,
  children,
  className,
  ...props
}: CountProps) {
  let content: ReactNode = children;
  if (content === undefined || content === null) {
    if (value !== undefined) {
      content = max !== undefined && value > max ? `${max}+` : String(value);
    }
  }
  return (
    <span
      {...props}
      className={cx("kt-count", className)}
      data-tone={tone}
      aria-label={label}
    >
      {content}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Checkbox, Radio, RadioGroup                                                */
/* -------------------------------------------------------------------------- */

export interface CheckboxProps extends Omit<
  ComponentPropsWithoutRef<"input">,
  "type"
> {
  label?: ReactNode;
  description?: ReactNode;
  /** Renders and exposes the native mixed state. */
  indeterminate?: boolean;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  function Checkbox(
    { label, description, indeterminate = false, className, id, ...props },
    ref,
  ) {
    const uid = useId();
    const controlId = id ?? uid;
    const descriptionId = description ? controlId + "-desc" : undefined;
    const innerRef = useRef<HTMLInputElement>(null);
    useImperativeHandle(ref, () => innerRef.current as HTMLInputElement);
    useEffect(() => {
      if (innerRef.current) innerRef.current.indeterminate = indeterminate;
    }, [indeterminate]);
    const {
      "aria-describedby": describedBy,
      "aria-checked": ariaChecked,
      ...rest
    } = props;
    const input = (
      <input
        {...rest}
        ref={innerRef}
        id={controlId}
        type="checkbox"
        className={cx("kt-checkbox-input", className)}
        aria-checked={indeterminate ? "mixed" : ariaChecked}
        aria-describedby={cx(describedBy, descriptionId) || undefined}
      />
    );
    if (!label && !description) return input;
    return (
      <label className="kt-checkbox" htmlFor={controlId}>
        {input}
        <span className="kt-checkbox-text">
          {label ? <span className="kt-checkbox-label">{label}</span> : null}
          {description ? (
            <span id={descriptionId} className="kt-checkbox-desc">
              {description}
            </span>
          ) : null}
        </span>
      </label>
    );
  },
);

export type RadioVariant = "plain" | "card";

interface RadioGroupContextValue {
  name: string;
  selected?: string;
  variant: RadioVariant;
  invalid: boolean;
  disabled?: boolean;
  onSelect: (value: string) => void;
}

const RadioGroupContext = createContext<RadioGroupContextValue | null>(null);

export interface RadioProps extends Omit<
  ComponentPropsWithoutRef<"input">,
  "type"
> {
  label?: ReactNode;
  description?: ReactNode;
  variant?: RadioVariant;
}

export const Radio = forwardRef<HTMLInputElement, RadioProps>(function Radio(
  {
    label,
    description,
    variant,
    className,
    id,
    name,
    value,
    checked,
    disabled,
    onChange,
    ...props
  },
  ref,
) {
  const uid = useId();
  const group = useContext(RadioGroupContext);
  const controlId = id ?? uid;
  const descriptionId = description ? controlId + "-desc" : undefined;
  const innerRef = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => innerRef.current as HTMLInputElement);
  const resolvedVariant = variant ?? group?.variant ?? "plain";
  const resolvedName = name ?? group?.name;
  const resolvedDisabled = disabled ?? group?.disabled;
  const isChecked =
    checked ??
    (group && value !== undefined && group.selected !== undefined
      ? String(value) === group.selected
      : undefined);
  const {
    "aria-describedby": describedBy,
    "aria-invalid": ariaInvalid,
    ...rest
  } = props;
  const input = (
    <input
      {...rest}
      ref={innerRef}
      id={controlId}
      type="radio"
      name={resolvedName}
      value={value}
      checked={isChecked}
      disabled={resolvedDisabled}
      className={cx("kt-radio-input", className)}
      aria-invalid={ariaInvalid ?? (group?.invalid ? true : undefined)}
      aria-describedby={cx(describedBy, descriptionId) || undefined}
      onChange={(event) => {
        onChange?.(event);
        if (event.target.checked && value !== undefined) {
          group?.onSelect(String(value));
        }
      }}
    />
  );
  if (!label && !description) return input;
  const card = resolvedVariant === "card";
  return (
    <label className={card ? "kt-choice" : "kt-radio"} htmlFor={controlId}>
      {input}
      <span className={card ? "kt-choice-text" : "kt-radio-text"}>
        {label ? (
          <span className={card ? "kt-choice-label" : "kt-radio-label"}>
            {label}
          </span>
        ) : null}
        {description ? (
          <span
            id={descriptionId}
            className={card ? "kt-choice-desc" : "kt-radio-desc"}
          >
            {description}
          </span>
        ) : null}
      </span>
    </label>
  );
});

export interface RadioGroupProps extends Omit<
  ComponentPropsWithoutRef<"fieldset">,
  "onChange"
> {
  /** Rendered as the fieldset legend. */
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  name?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  variant?: RadioVariant;
  children?: ReactNode;
}

export function RadioGroup({
  label,
  hint,
  error,
  name,
  value,
  defaultValue,
  onValueChange,
  variant = "plain",
  disabled,
  className,
  children,
  ...props
}: RadioGroupProps) {
  const uid = useId();
  const groupName = name ?? "kt-radio-" + sanitizeId(uid);
  const messageId = hint || error ? groupName + "-message" : undefined;
  const controlled = value !== undefined;
  const [internal, setInternal] = useState<string | undefined>(defaultValue);
  const selected = controlled ? value : internal;
  const handleSelect = useCallback(
    (next: string) => {
      if (!controlled) setInternal(next);
      onValueChange?.(next);
    },
    [controlled, onValueChange],
  );
  const context = useMemo<RadioGroupContextValue>(
    () => ({
      name: groupName,
      selected,
      variant,
      invalid: Boolean(error),
      disabled: Boolean(disabled),
      onSelect: handleSelect,
    }),
    [groupName, selected, variant, error, disabled, handleSelect],
  );
  const { "aria-describedby": describedBy, ...rest } = props;
  return (
    <fieldset
      {...rest}
      disabled={disabled}
      className={cx("kt-radio-group", className)}
      aria-describedby={cx(describedBy, messageId) || undefined}
    >
      {label ? <legend className="kt-radio-legend">{label}</legend> : null}
      <RadioGroupContext.Provider value={context}>
        <div className="kt-radio-options">{children}</div>
      </RadioGroupContext.Provider>
      {error ? (
        <p id={messageId} className="kt-radio-error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={messageId} className="kt-radio-hint">
          {hint}
        </p>
      ) : null}
    </fieldset>
  );
}

/* -------------------------------------------------------------------------- */
/* Combobox                                                                   */
/* -------------------------------------------------------------------------- */

export interface ComboboxOption {
  value: string;
  label: string;
  description?: string;
  group?: string;
  disabled?: boolean;
  keywords?: string;
}

export interface ComboboxProps extends Omit<
  ComponentPropsWithoutRef<"input">,
  "value" | "onChange" | "defaultValue" | "type" | "role"
> {
  options: readonly ComboboxOption[];
  value?: string | null;
  onChange?: (value: string, option: ComboboxOption) => void;
  /** Visible label; also names the listbox when a string. */
  label?: ReactNode;
  placeholder?: string;
  emptyMessage?: string;
  /** Renders a hidden input so the selected value posts with forms. */
  name?: string;
}

function filterCombobox(
  options: readonly ComboboxOption[],
  query: string,
): ComboboxOption[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return options.slice();
  return options.filter((option) => {
    const haystack = [
      option.label,
      option.description,
      option.group,
      option.keywords,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });
}

function edgeEnabled(
  options: readonly ComboboxOption[],
  fromEnd: boolean,
): number {
  if (fromEnd) {
    for (let i = options.length - 1; i >= 0; i--) {
      if (!options[i].disabled) return i;
    }
    return -1;
  }
  return options.findIndex((option) => !option.disabled);
}

function initialActive(
  options: readonly ComboboxOption[],
  selected: string | null | undefined,
  fromEnd: boolean,
): number {
  const chosen = options.findIndex(
    (option) => option.value === selected && !option.disabled,
  );
  return chosen >= 0 ? chosen : edgeEnabled(options, fromEnd);
}

export function Combobox({
  options,
  value,
  onChange,
  label,
  placeholder = "Search…",
  emptyMessage = "No matches",
  name,
  id,
  disabled = false,
  className,
  onFocus,
  onBlur,
  onKeyDown,
  onClick,
  ...props
}: ComboboxProps) {
  const uid = useId();
  const baseId = "kt-combo-" + sanitizeId(uid);
  const inputId = id ?? baseId + "-input";
  const listboxId = baseId + "-listbox";
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const selected = options.find((option) => option.value === value) ?? null;
  const filtered = useMemo(
    () => filterCombobox(options, query),
    [options, query],
  );
  const enabledIndexes = useMemo(
    () =>
      filtered.reduce<number[]>((list, option, index) => {
        if (!option.disabled) list.push(index);
        return list;
      }, []),
    [filtered],
  );
  const safeActive = enabledIndexes.includes(active)
    ? active
    : (enabledIndexes[0] ?? -1);
  const closeList = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActive(0);
  }, []);
  const {
    "aria-label": ariaLabel,
    "aria-describedby": ariaDescribedBy,
    ...rest
  } = props;

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) closeList();
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, closeList]);

  useEffect(() => {
    if (!open || safeActive < 0) return;
    const node = document.getElementById(`${baseId}-opt-${safeActive}`);
    node?.scrollIntoView?.({ block: "nearest" });
  }, [open, safeActive, baseId]);

  function openList(queryText = "", fromEnd = false) {
    const list = filterCombobox(options, queryText);
    setQuery(queryText);
    setActive(initialActive(list, value, fromEnd));
    setOpen(true);
  }

  function choose(option: ComboboxOption) {
    if (option.disabled) return;
    onChange?.(option.value, option);
    closeList();
    inputRef.current?.focus();
  }

  function moveActive(direction: 1 | -1) {
    if (!filtered.length) return;
    let index = safeActive;
    for (let step = 0; step < filtered.length; step++) {
      index = (index + direction + filtered.length) % filtered.length;
      if (!filtered[index].disabled) {
        setActive(index);
        return;
      }
    }
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    const nextQuery = event.target.value;
    const nextFiltered = filterCombobox(options, nextQuery);
    setOpen(true);
    setQuery(nextQuery);
    setActive(edgeEnabled(nextFiltered, false));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    onKeyDown?.(event);
    if (event.defaultPrevented || disabled) return;
    const key = event.key;
    if (key === "ArrowDown") {
      event.preventDefault();
      if (!open) openList("", false);
      else moveActive(1);
    } else if (key === "ArrowUp") {
      event.preventDefault();
      if (!open) openList("", true);
      else moveActive(-1);
    } else if (key === "Home" && open) {
      event.preventDefault();
      setActive(edgeEnabled(filtered, false));
    } else if (key === "End" && open) {
      event.preventDefault();
      setActive(edgeEnabled(filtered, true));
    } else if (key === "Enter" && open) {
      const option = safeActive >= 0 ? filtered[safeActive] : undefined;
      if (option && !option.disabled) {
        event.preventDefault();
        choose(option);
      }
    } else if (key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      closeList();
    } else if (key === "Tab" && open) {
      closeList();
    }
  }

  let lastGroup: string | undefined;
  const items: ReactNode[] = [];
  filtered.forEach((option, index) => {
    if (option.group && option.group !== lastGroup) {
      items.push(
        <div
          key={`group-${option.group}-${index}`}
          className="kt-combo-group"
          role="presentation"
        >
          {option.group}
        </div>,
      );
      lastGroup = option.group;
    } else if (!option.group) {
      lastGroup = undefined;
    }
    const isActive = index === safeActive;
    const isSelected = option.value === value;
    items.push(
      <div
        key={option.value}
        id={`${baseId}-opt-${index}`}
        role="option"
        aria-selected={isActive}
        aria-disabled={option.disabled || undefined}
        data-selected={isSelected || undefined}
        className="kt-combo-option"
        onMouseDown={(event: MouseEvent) => event.preventDefault()}
        onMouseEnter={() => {
          if (!option.disabled) setActive(index);
        }}
        onClick={() => choose(option)}
      >
        <span className="kt-combo-option-label">{option.label}</span>
        {option.description ? (
          <span className="kt-combo-option-desc">{option.description}</span>
        ) : null}
        {isSelected ? (
          <Check className="kt-combo-check" aria-hidden="true" />
        ) : null}
      </div>,
    );
  });

  return (
    <div
      ref={rootRef}
      className={cx("kt-combobox", className)}
      data-open={open || undefined}
    >
      {label ? (
        <label className="kt-combo-label" htmlFor={inputId}>
          {label}
        </label>
      ) : null}
      <div className="kt-combo-control">
        <Search className="kt-combo-search" aria-hidden="true" />
        <input
          {...rest}
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          className="kt-input kt-combo-input"
          value={open ? query : (selected?.label ?? "")}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete="off"
          spellCheck={false}
          aria-label={ariaLabel}
          aria-describedby={ariaDescribedBy}
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={
            open && safeActive >= 0 ? `${baseId}-opt-${safeActive}` : undefined
          }
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={(event) => {
            onFocus?.(event);
            if (!disabled && !open) openList("", false);
          }}
          onBlur={(event) => {
            onBlur?.(event);
            const next = event.relatedTarget as Node | null;
            if (next && !rootRef.current?.contains(next)) closeList();
          }}
          onClick={(event) => {
            onClick?.(event);
            if (!disabled && !open) openList("", false);
          }}
        />
        <ChevronDown
          className="kt-combo-chevron"
          aria-hidden="true"
          data-open={open || undefined}
        />
      </div>
      {name ? <input type="hidden" name={name} value={value ?? ""} /> : null}
      {open ? (
        <div
          className="kt-combo-list"
          id={listboxId}
          role="listbox"
          aria-label={
            typeof label === "string" ? label : (ariaLabel ?? "Options")
          }
        >
          {items.length ? (
            items
          ) : (
            <div className="kt-combo-empty" role="status">
              {emptyMessage}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Select                                                                     */
/* -------------------------------------------------------------------------- */

export interface SelectOption<T extends string = string> {
  value: T;
  label: ReactNode;
  description?: string;
  group?: string;
  icon?: ReactNode;
  disabled?: boolean;
  /** Extra text matched by type-ahead when the label is not a plain string. */
  keywords?: string;
}

export interface SelectProps<T extends string = string> extends Omit<
  ComponentPropsWithoutRef<"button">,
  "value" | "defaultValue" | "onChange" | "type" | "children" | "role"
> {
  options: readonly SelectOption<T>[];
  value?: T | null;
  defaultValue?: T | null;
  onChange?: (value: T, option: SelectOption<T>) => void;
  /** Visible label above the trigger. */
  label?: ReactNode;
  placeholder?: string;
  /** Renders a hidden input so the selected value posts with forms. */
  name?: string;
  /** Trigger size: md matches inputs, sm fits compact toolbars. */
  size?: "sm" | "md";
  placement?: PopoverPlacement;
  /** At least as wide as the trigger (default true). */
  matchWidth?: boolean;
  invalid?: boolean;
  required?: boolean;
}

function selectOptionText<T extends string>(option: SelectOption<T>) {
  const label =
    typeof option.label === "string" || typeof option.label === "number"
      ? String(option.label)
      : "";
  return (label + " " + (option.keywords ?? "")).toLowerCase();
}

export function Select<T extends string = string>({
  options,
  value,
  defaultValue,
  onChange,
  label,
  placeholder = "Select…",
  name,
  id,
  size = "md",
  placement = "bottom-start",
  matchWidth = true,
  invalid = false,
  required = false,
  disabled = false,
  className,
  onClick,
  onKeyDown,
  onBlur,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  ...props
}: SelectProps<T>) {
  const uid = useId();
  const baseId = "kt-select-" + sanitizeId(uid);
  const triggerId = id ?? baseId + "-trigger";
  const labelId = baseId + "-label";
  const listboxId = baseId + "-listbox";
  const rootRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLButtonElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const [uncontrolled, setUncontrolled] = useState<T | null>(
    defaultValue ?? null,
  );
  const currentValue = value !== undefined ? value : uncontrolled;
  const selected =
    options.find((option) => option.value === currentValue) ?? null;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const typeahead = useRef({ query: "", at: 0 });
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

  const enabled = options.reduce<number[]>((list, option, index) => {
    if (!option.disabled) list.push(index);
    return list;
  }, []);
  const activeIndex = enabled.includes(active) ? active : (enabled[0] ?? -1);

  function edgeEnabled(fromEnd: boolean) {
    return fromEnd ? (enabled[enabled.length - 1] ?? -1) : (enabled[0] ?? -1);
  }

  function initialIndex(fromEnd: boolean) {
    const chosen = options.findIndex(
      (option) => option.value === currentValue && !option.disabled,
    );
    return chosen >= 0 ? chosen : edgeEnabled(fromEnd);
  }

  function openList(fromEnd = false) {
    setActive(initialIndex(fromEnd));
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
      if (!option.disabled && selectOptionText(option).startsWith(query)) {
        return index;
      }
    }
    return -1;
  }

  function choose(option: SelectOption<T>) {
    if (option.disabled) return;
    if (value === undefined) setUncontrolled(option.value);
    onChange?.(option.value, option);
    closeList();
    anchorRef.current?.focus({ preventScroll: true });
  }

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    const node = document.getElementById(`${baseId}-opt-${activeIndex}`);
    node?.scrollIntoView?.({ block: "nearest" });
  }, [open, activeIndex, baseId]);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    onKeyDown?.(event);
    if (event.defaultPrevented || disabled) return;
    const key = event.key;
    if (!open) {
      if (key === "ArrowDown" || key === "ArrowUp") {
        event.preventDefault();
        openList(key === "ArrowUp");
      } else if (
        key.length === 1 &&
        key !== " " &&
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
      if (option) choose(option);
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
          className="kt-select-group"
          role="presentation"
        >
          {option.group}
        </div>,
      );
      lastGroup = option.group;
    } else if (!option.group) {
      lastGroup = undefined;
    }
    const isSelected = option.value === currentValue;
    const isActive = index === activeIndex;
    items.push(
      <div
        key={option.value}
        id={`${baseId}-opt-${index}`}
        role="option"
        aria-selected={isSelected}
        aria-disabled={option.disabled || undefined}
        data-active={isActive || undefined}
        data-selected={isSelected || undefined}
        className="kt-select-option"
        onMouseDown={(event: MouseEvent) => event.preventDefault()}
        onMouseMove={() => {
          if (!option.disabled && activeIndex !== index) setActive(index);
        }}
        onClick={() => choose(option)}
      >
        {option.icon ? (
          <span className="kt-select-icon" aria-hidden="true">
            {option.icon}
          </span>
        ) : null}
        <span className="kt-select-option-label">{option.label}</span>
        {option.description ? (
          <span className="kt-select-option-desc">{option.description}</span>
        ) : null}
        {isSelected ? (
          <Check className="kt-select-check" aria-hidden="true" />
        ) : null}
      </div>,
    );
  });

  return (
    <div
      ref={rootRef}
      className={cx("kt-select", className)}
      data-open={open || undefined}
      data-size={size}
    >
      {label ? (
        <label className="kt-select-label" htmlFor={triggerId} id={labelId}>
          {label}
        </label>
      ) : null}
      <button
        {...props}
        ref={anchorRef}
        id={triggerId}
        type="button"
        role="combobox"
        className="kt-input kt-select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-activedescendant={
          open && activeIndex >= 0 ? `${baseId}-opt-${activeIndex}` : undefined
        }
        aria-labelledby={ariaLabelledBy ?? (label ? labelId : undefined)}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        aria-required={required || undefined}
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
          className="kt-select-value"
          data-placeholder={!selected || undefined}
        >
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown className="kt-select-chevron" aria-hidden="true" />
      </button>
      {name ? (
        <input type="hidden" name={name} value={currentValue ?? ""} />
      ) : null}
      {open && container
        ? createPortal(
            <div
              ref={layerRef}
              id={listboxId}
              role="listbox"
              aria-labelledby={label ? labelId : ariaLabelledBy}
              aria-label={ariaLabel}
              className="kt-select-list kt-floating"
              data-kt-floating=""
              tabIndex={-1}
            >
              {items.length ? (
                items
              ) : (
                <div className="kt-select-empty" role="status">
                  No options
                </div>
              )}
            </div>,
            container,
          )
        : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Toast                                                                      */
/* -------------------------------------------------------------------------- */

export type ToastTone = "neutral" | "success" | "danger" | "loading";

export interface ToastAction {
  label: string;
  onClick?: () => void;
}

export interface ToastProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "title" | "children"
> {
  tone?: ToastTone;
  message?: ReactNode;
  children?: ReactNode;
  action?: ToastAction;
  /** Auto-dismiss delay in ms. 0 disables the timer. Defaults to 4000. */
  duration?: number;
  onDismiss?: () => void;
  onClose?: () => void;
  /** Static inline presentation without fixed positioning or entrance motion. */
  inline?: boolean;
  dismissible?: boolean;
  closeLabel?: string;
}

export function Toast({
  tone = "neutral",
  message,
  children,
  action,
  duration = 4000,
  onDismiss,
  onClose,
  inline = false,
  dismissible = true,
  closeLabel = "Dismiss notification",
  className,
  role,
  onMouseEnter,
  onMouseLeave,
  onFocus,
  onBlur,
  ...props
}: ToastProps) {
  const [hidden, setHidden] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;
  const remaining = useRef(duration);
  const dismissRef = useRef<() => void>(() => {});
  const hasHandler = Boolean(onDismiss || onClose);
  dismissRef.current = () => {
    setHidden(true);
    (onDismiss ?? onClose)?.();
  };

  useEffect(() => {
    remaining.current = duration;
  }, [duration]);

  useEffect(() => {
    if (!hasHandler || duration <= 0 || paused || hidden) return;
    const started = Date.now();
    const id = window.setTimeout(() => dismissRef.current(), remaining.current);
    return () => {
      window.clearTimeout(id);
      remaining.current = Math.max(
        0,
        remaining.current - (Date.now() - started),
      );
    };
  }, [hasHandler, duration, paused, hidden]);

  if (hidden) return null;

  const resolvedRole =
    role ?? (inline ? undefined : tone === "danger" ? "alert" : "status");
  return (
    <div
      {...props}
      role={resolvedRole}
      aria-atomic={resolvedRole ? true : undefined}
      className={cx("kt-toast", inline && "kt-inline", className)}
      data-tone={tone}
      onMouseEnter={(event) => {
        setHovered(true);
        onMouseEnter?.(event);
      }}
      onMouseLeave={(event) => {
        setHovered(false);
        onMouseLeave?.(event);
      }}
      onFocus={(event) => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setFocused(false);
        }
        onBlur?.(event);
      }}
    >
      <span className="kt-toast-icon" aria-hidden="true">
        {tone === "loading" ? (
          <span className="kt-spinner" />
        ) : tone === "success" ? (
          <CircleCheck />
        ) : tone === "danger" ? (
          <TriangleAlert />
        ) : (
          <Bell />
        )}
      </span>
      <span className="kt-toast-msg">{children ?? message}</span>
      {action ? (
        <button
          type="button"
          className="kt-toast-action"
          onClick={() => {
            dismissRef.current();
            action.onClick?.();
          }}
        >
          {action.label}
        </button>
      ) : null}
      {dismissible ? (
        <button
          type="button"
          className="kt-toast-close"
          aria-label={closeLabel}
          onClick={() => dismissRef.current()}
        >
          <X aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

export interface ToastItem {
  id: string;
  tone?: ToastTone;
  message: ReactNode;
  action?: ToastAction;
  duration?: number;
}

export interface ToastRegionProps {
  toasts: readonly ToastItem[];
  onDismiss: (id: string) => void;
  label?: string;
  className?: string;
}

// The region stays mounted so assistive technology observes new toast nodes.
export function ToastRegion({
  toasts,
  onDismiss,
  label = "Notifications",
  className,
}: ToastRegionProps) {
  return (
    <div
      className={cx("kt-toast-region", className)}
      role="region"
      aria-label={label}
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((item) => (
        <Toast
          key={item.id}
          tone={item.tone}
          message={item.message}
          action={item.action}
          duration={item.duration}
          onDismiss={() => onDismiss(item.id)}
        />
      ))}
    </div>
  );
}

export interface ToastInput {
  tone?: ToastTone;
  message: ReactNode;
  action?: ToastAction;
  duration?: number;
}

export function useToasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const counter = useRef(0);
  const notify = useCallback((input: ToastInput | string) => {
    const item: ToastInput =
      typeof input === "string" ? { message: input } : input;
    const id = "kt-toast-" + ++counter.current;
    setToasts((previous) => [...previous, { ...item, id }]);
    return id;
  }, []);
  const dismiss = useCallback((id: string) => {
    setToasts((previous) => previous.filter((item) => item.id !== id));
  }, []);
  return { toasts, notify, dismiss };
}

/* -------------------------------------------------------------------------- */
/* Skeleton, Spinner, Progress                                                */
/* -------------------------------------------------------------------------- */

export interface SkeletonProps extends Omit<
  ComponentPropsWithoutRef<"span">,
  "children"
> {
  variant?: "line" | "circle" | "rect";
  width?: string | number;
  height?: string | number;
}

export function Skeleton({
  variant = "line",
  width,
  height,
  className,
  style,
  ...props
}: SkeletonProps) {
  return (
    <span
      {...props}
      aria-hidden="true"
      className={cx("kt-skeleton", className)}
      data-variant={variant}
      style={{ width, height, ...style }}
    />
  );
}

export interface SpinnerProps extends ComponentPropsWithoutRef<"span"> {
  size?: "sm" | "md" | "lg";
  /** Accessible name when no visible children are supplied. */
  label?: string;
}

export function Spinner({
  size = "md",
  label,
  children,
  className,
  role,
  ...props
}: SpinnerProps) {
  const { "aria-label": ariaLabel, ...rest } = props;
  return (
    <span
      {...rest}
      role={role ?? "status"}
      aria-label={ariaLabel ?? label ?? (children ? undefined : "Loading")}
      className={cx("kt-spinner-wrap", className)}
    >
      <span className="kt-spinner" data-size={size} aria-hidden="true" />
      {children ? <span className="kt-spinner-text">{children}</span> : null}
    </span>
  );
}

export type ProgressTone = "accent" | "success" | "warning" | "danger" | "info";

export interface ProgressProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "children"
> {
  /** Accessible name and visible label. */
  label: string;
  /** Current value; omit for indeterminate progress. */
  value?: number;
  max?: number;
  showValue?: boolean;
  hideLabel?: boolean;
  tone?: ProgressTone;
  size?: "sm" | "md";
}

export function Progress({
  label,
  value,
  max = 100,
  showValue = false,
  hideLabel = false,
  tone = "accent",
  size = "md",
  className,
  ...props
}: ProgressProps) {
  const safeMax = Number.isFinite(max) && max > 0 ? max : 100;
  const indeterminate =
    value === undefined || !Number.isFinite(value) ? true : false;
  const clamped = indeterminate
    ? 0
    : Math.min(Math.max(value as number, 0), safeMax);
  const percent = indeterminate ? 0 : (clamped / safeMax) * 100;
  const rounded = Math.round(percent);
  return (
    <div {...props} className={cx("kt-progress-field", className)}>
      {!hideLabel ? (
        <div className="kt-progress-head">
          <span className="kt-progress-label">{label}</span>
          {showValue && !indeterminate ? (
            <span className="kt-progress-value">{rounded}%</span>
          ) : null}
        </div>
      ) : null}
      <div
        className="kt-progress"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={indeterminate ? undefined : Math.round(clamped)}
        aria-valuetext={indeterminate ? undefined : `${rounded}%`}
        data-tone={tone}
        data-size={size}
        data-indeterminate={indeterminate || undefined}
      >
        <span
          className="kt-progress-bar"
          style={indeterminate ? undefined : { width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* EmptyState, ErrorState, PermissionDenied                                   */
/* -------------------------------------------------------------------------- */

export type EmptyStateTone =
  "accent" | "neutral" | "danger" | "info" | "success" | "warning";

export interface EmptyStateProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "title"
> {
  icon?: ReactNode;
  tone?: EmptyStateTone;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  headingLevel?: 2 | 3 | 4;
}

export function EmptyState({
  icon,
  tone = "accent",
  title,
  description,
  actions,
  headingLevel = 3,
  className,
  ...props
}: EmptyStateProps) {
  return (
    <div {...props} className={cx("kt-empty-state", className)}>
      {icon !== null && icon !== undefined ? (
        <span className="kt-empty-icon" data-tone={tone} aria-hidden="true">
          {icon}
        </span>
      ) : null}
      {createElement(
        `h${headingLevel}` as "h2" | "h3" | "h4",
        { className: "kt-empty-title" },
        title,
      )}
      {description ? <p className="kt-empty-desc">{description}</p> : null}
      {actions ? <div className="kt-empty-actions">{actions}</div> : null}
    </div>
  );
}

export interface ErrorStateProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "title"
> {
  title: ReactNode;
  description?: ReactNode;
  /** Error or request identifier rendered in monospace. */
  code?: ReactNode;
  /** Custom icon; defaults to a warning triangle. Pass null to hide. */
  icon?: ReactNode;
  actions?: ReactNode;
  headingLevel?: 2 | 3 | 4;
}

export function ErrorState({
  title,
  description,
  code,
  icon,
  actions,
  headingLevel = 3,
  className,
  ...props
}: ErrorStateProps) {
  return (
    <div {...props} className={cx("kt-error-state", className)}>
      {icon !== null ? (
        <span className="kt-empty-icon" data-tone="danger" aria-hidden="true">
          {icon ?? <TriangleAlert />}
        </span>
      ) : null}
      <div className="kt-error-copy">
        {createElement(
          `h${headingLevel}` as "h2" | "h3" | "h4",
          { className: "kt-empty-title" },
          title,
        )}
        {description ? <p className="kt-empty-desc">{description}</p> : null}
        {code ? <code className="kt-error-code">{code}</code> : null}
      </div>
      {actions ? <div className="kt-error-actions">{actions}</div> : null}
    </div>
  );
}

export interface PermissionDeniedProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "title"
> {
  title?: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  meta?: readonly ReactNode[];
  headingLevel?: 2 | 3 | 4;
}

export function PermissionDenied({
  title = "Access required",
  description,
  icon,
  actions,
  meta,
  headingLevel = 3,
  className,
  ...props
}: PermissionDeniedProps) {
  const uid = useId();
  const headingId = "kt-denied-" + sanitizeId(uid);
  const { "aria-labelledby": labelledBy, ...rest } = props;
  return (
    <div
      {...rest}
      className={cx("kt-denied", className)}
      aria-labelledby={labelledBy ?? headingId}
    >
      {icon !== null ? (
        <span className="kt-empty-icon" data-tone="info" aria-hidden="true">
          {icon ?? <Lock />}
        </span>
      ) : null}
      {createElement(
        `h${headingLevel}` as "h2" | "h3" | "h4",
        { id: headingId, className: "kt-denied-title" },
        title,
      )}
      {description ? <p className="kt-denied-desc">{description}</p> : null}
      {actions ? <div className="kt-empty-actions">{actions}</div> : null}
      {meta && meta.length > 0 ? (
        <div className="kt-denied-meta">
          {meta.map((item, index) => (
            <Fragment key={index}>
              {index > 0 ? (
                <span className="kt-denied-sep" aria-hidden="true" />
              ) : null}
              <span>{item}</span>
            </Fragment>
          ))}
        </div>
      ) : null}
    </div>
  );
}

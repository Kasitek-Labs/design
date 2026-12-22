import {
  createElement,
  forwardRef,
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type ElementType,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { Button, IconButton, type ButtonProps } from "./primitives.js";
import {
  DropdownMenu,
  type DropdownMenuItem,
  type PopoverPlacement,
} from "./navigation.js";
import { ChevronDown } from "./icons.js";

function cx(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

export type LayoutWidth = "sm" | "md" | "lg" | "xl" | "full";
export type SpaceScale = "none" | "xs" | "sm" | "md" | "lg" | "xl";
export type StackAlign = "start" | "center" | "end" | "stretch";
export type StackJustify = "start" | "center" | "end" | "between";

/* -------------------------------------------------------------------------- */
/* Page, Container, PageHeader                                                */
/* -------------------------------------------------------------------------- */

export interface PageProps extends ComponentPropsWithoutRef<"div"> {
  size?: LayoutWidth;
  gutter?: "none" | "sm" | "md";
  as?: ElementType;
}

/** Top-level page region: centred width, responsive gutter and vertical flow. */
export const Page = forwardRef<HTMLElement, PageProps>(function Page(
  { size = "xl", gutter = "md", as: Tag = "div", className, ...props },
  ref,
) {
  return createElement(Tag, {
    ...props,
    ref,
    className: cx("kt-page", className),
    "data-size": size,
    "data-gutter": gutter,
  });
});

export interface ContainerProps extends ComponentPropsWithoutRef<"div"> {
  size?: LayoutWidth;
  gutter?: "none" | "sm" | "md";
  as?: ElementType;
}

/** Centred measure with token gutters; delegates vertical rhythm to Stack/Page. */
export const Container = forwardRef<HTMLElement, ContainerProps>(
  function Container(
    { size = "lg", gutter = "md", as: Tag = "div", className, ...props },
    ref,
  ) {
    return createElement(Tag, {
      ...props,
      ref,
      className: cx("kt-container", className),
      "data-size": size,
      "data-gutter": gutter,
    });
  },
);

export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;
export type HeadingSize = "display" | "xl" | "lg" | "md" | "sm" | "xs";

const headingSizes: Record<HeadingLevel, HeadingSize> = {
  1: "display",
  2: "xl",
  3: "lg",
  4: "md",
  5: "sm",
  6: "xs",
};

export interface HeadingProps extends ComponentPropsWithoutRef<"h2"> {
  level?: HeadingLevel;
  size?: HeadingSize;
}

/** Role-based heading with semantic level and an optional visual size override. */
export const Heading = forwardRef<HTMLHeadingElement, HeadingProps>(
  function Heading({ level = 2, size, className, ...props }, ref) {
    const Tag = `h${level}` as "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
    return (
      <Tag
        {...props}
        ref={ref}
        className={cx("kt-heading", className)}
        data-level={level}
        data-size={size ?? headingSizes[level]}
      />
    );
  },
);

export interface PageHeaderProps extends Omit<
  ComponentPropsWithoutRef<"header">,
  "title"
> {
  title: ReactNode;
  description?: ReactNode;
  eyebrow?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  level?: HeadingLevel;
  size?: HeadingSize;
}

/** Page title block with eyebrow, description, metadata and wrapping actions. */
export const PageHeader = forwardRef<HTMLElement, PageHeaderProps>(
  function PageHeader(
    {
      title,
      description,
      eyebrow,
      meta,
      actions,
      level = 1,
      size = "display",
      className,
      ...props
    },
    ref,
  ) {
    return (
      <header {...props} ref={ref} className={cx("kt-page-header", className)}>
        <div className="kt-page-header-main">
          {eyebrow != null && (
            <div className="kt-page-header-eyebrow">{eyebrow}</div>
          )}
          <Heading level={level} size={size} className="kt-page-header-title">
            {title}
          </Heading>
          {description != null && (
            <p className="kt-page-header-description">{description}</p>
          )}
          {meta != null && <div className="kt-page-header-meta">{meta}</div>}
        </div>
        {actions != null && (
          <div className="kt-page-header-actions">{actions}</div>
        )}
      </header>
    );
  },
);

/* -------------------------------------------------------------------------- */
/* Stack, Grid                                                                */
/* -------------------------------------------------------------------------- */

export interface StackProps extends ComponentPropsWithoutRef<"div"> {
  gap?: SpaceScale;
  direction?: "vertical" | "horizontal";
  align?: StackAlign;
  justify?: StackJustify;
  wrap?: boolean;
  as?: ElementType;
}

/** One-dimensional layout with token gaps and wrapping horizontal rows. */
export const Stack = forwardRef<HTMLElement, StackProps>(function Stack(
  {
    gap = "md",
    direction = "vertical",
    align = direction === "horizontal" ? "center" : "stretch",
    justify = "start",
    wrap = direction === "horizontal",
    as: Tag = "div",
    className,
    ...props
  },
  ref,
) {
  return createElement(Tag, {
    ...props,
    ref,
    className: cx("kt-stack", className),
    "data-gap": gap,
    "data-direction": direction,
    "data-align": align,
    "data-justify": justify,
    "data-wrap": wrap ? "true" : "false",
  });
});

export interface GridProps extends ComponentPropsWithoutRef<"div"> {
  columns?: number | "auto";
  minColumnWidth?: string;
  gap?: SpaceScale;
  align?: "start" | "center" | "stretch";
  as?: ElementType;
}

/**
 * Responsive grid. `columns` caps the track count while `minColumnWidth`
 * decides when tracks wrap; `"auto"` fits as many tracks as the width allows.
 */
export const Grid = forwardRef<HTMLElement, GridProps>(function Grid(
  {
    columns = "auto",
    minColumnWidth = "13rem",
    gap = "md",
    align = "stretch",
    as: Tag = "div",
    className,
    style,
    ...props
  },
  ref,
) {
  const count =
    typeof columns === "number" && Number.isFinite(columns)
      ? Math.max(1, Math.floor(columns))
      : undefined;
  const fixed = count !== undefined;
  const vars = {
    "--kt-grid-min": minColumnWidth,
    ...(count !== undefined ? { "--kt-grid-cols": count } : null),
    ...style,
  } as CSSProperties;
  return createElement(Tag, {
    ...props,
    ref,
    className: cx("kt-grid", className),
    style: vars,
    "data-gap": gap,
    "data-align": align,
    "data-columns": fixed ? "fixed" : "auto",
  });
});

/* -------------------------------------------------------------------------- */
/* Panel                                                                      */
/* -------------------------------------------------------------------------- */

export interface PanelProps extends Omit<
  ComponentPropsWithoutRef<"section">,
  "title"
> {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  headingLevel?: HeadingLevel;
  padded?: boolean;
}

/** Bounded section with an optional header, wrapping actions and footer. */
export const Panel = forwardRef<HTMLElement, PanelProps>(function Panel(
  {
    title,
    description,
    actions,
    footer,
    headingLevel = 2,
    padded = true,
    className,
    children,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledBy,
    ...props
  },
  ref,
) {
  const base = useId();
  const titleId = `${base}-title`;
  const hasHeader = title != null || description != null || actions != null;
  const hasBody = children != null;
  const labelledBy =
    ariaLabelledBy ??
    (ariaLabel == null && title != null ? titleId : undefined);
  return (
    <section
      {...props}
      ref={ref}
      className={cx("kt-card", "kt-panel", className)}
      aria-label={ariaLabel}
      aria-labelledby={labelledBy}
    >
      {hasHeader && (
        <div
          className="kt-panel-header"
          data-has-body={hasBody ? "true" : "false"}
        >
          <div className="kt-panel-heading">
            {title != null && (
              <Heading
                level={headingLevel}
                size="sm"
                id={titleId}
                className="kt-panel-title"
              >
                {title}
              </Heading>
            )}
            {description != null && (
              <p className="kt-panel-description">{description}</p>
            )}
          </div>
          {actions != null && <div className="kt-panel-actions">{actions}</div>}
        </div>
      )}
      {hasBody && (
        <div className="kt-panel-body" data-padded={padded ? "true" : "false"}>
          {children}
        </div>
      )}
      {footer != null && <div className="kt-panel-footer">{footer}</div>}
    </section>
  );
});

/* -------------------------------------------------------------------------- */
/* Divider                                                                    */
/* -------------------------------------------------------------------------- */

export interface DividerProps extends ComponentPropsWithoutRef<"div"> {
  orientation?: "horizontal" | "vertical";
  spacing?: "none" | "sm" | "md";
  label?: ReactNode;
  decorative?: boolean;
}

/** Horizontal or vertical separator; an optional label explains the break. */
export const Divider = forwardRef<HTMLDivElement, DividerProps>(
  function Divider(
    {
      orientation = "horizontal",
      spacing = "md",
      label,
      decorative = false,
      className,
      "aria-labelledby": ariaLabelledBy,
      ...props
    },
    ref,
  ) {
    const base = useId();
    const labelId = `${base}-label`;
    const labelled = label != null && orientation === "horizontal";
    const role = decorative ? "presentation" : "separator";
    return (
      <div
        {...props}
        ref={ref}
        role={props.role ?? role}
        aria-orientation={decorative ? undefined : orientation}
        aria-labelledby={
          decorative
            ? undefined
            : labelled
              ? (ariaLabelledBy ?? labelId)
              : ariaLabelledBy
        }
        className={cx(
          "kt-divider",
          labelled && "kt-divider-labelled",
          className,
        )}
        data-orientation={orientation}
        data-spacing={spacing}
      >
        {labelled && (
          <span className="kt-divider-label" id={labelId}>
            {label}
          </span>
        )}
      </div>
    );
  },
);

/* -------------------------------------------------------------------------- */
/* ButtonGroup, SplitButton                                                   */
/* -------------------------------------------------------------------------- */

export interface ButtonGroupProps extends ComponentPropsWithoutRef<"div"> {
  orientation?: "horizontal" | "vertical";
  attached?: boolean;
  label?: string;
}

/**
 * Groups related actions. Attached groups share borders on wide screens and
 * separate into token-spaced buttons on narrow screens or when `attached` is false.
 */
export const ButtonGroup = forwardRef<HTMLDivElement, ButtonGroupProps>(
  function ButtonGroup(
    {
      orientation = "horizontal",
      attached = true,
      label,
      className,
      role,
      "aria-label": ariaLabel,
      ...props
    },
    ref,
  ) {
    return (
      <div
        {...props}
        ref={ref}
        role={role ?? "group"}
        aria-label={ariaLabel ?? label}
        className={cx("kt-button-group", className)}
        data-orientation={orientation}
        data-attached={attached ? "true" : "false"}
      />
    );
  },
);

export interface SplitButtonProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "children" | "onClick"
> {
  label: ReactNode;
  items: readonly DropdownMenuItem[];
  onClick?: ButtonProps["onClick"];
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  icon?: ReactNode;
  disabled?: boolean;
  loading?: boolean;
  menuLabel?: string;
  menuPlacement?: PopoverPlacement;
}

/**
 * Primary action joined to a menu trigger. Loading disables both halves so a
 * slow request cannot be submitted twice.
 */
export const SplitButton = forwardRef<HTMLDivElement, SplitButtonProps>(
  function SplitButton(
    {
      label,
      items,
      onClick,
      variant = "secondary",
      size = "md",
      icon,
      disabled = false,
      loading = false,
      menuLabel = "More actions",
      menuPlacement = "bottom-end",
      className,
      role,
      "aria-label": ariaLabel,
      ...props
    },
    ref,
  ) {
    const [menuOpen, setMenuOpen] = useState(false);
    const blocked = disabled || loading;
    useEffect(() => {
      if (blocked) setMenuOpen(false);
    }, [blocked]);
    return (
      <div
        {...props}
        ref={ref}
        role={role ?? "group"}
        aria-label={
          ariaLabel ?? (typeof label === "string" ? label : menuLabel)
        }
        className={cx("kt-split-button", className)}
      >
        <Button
          variant={variant}
          size={size}
          onClick={onClick}
          disabled={disabled}
          loading={loading}
        >
          {!loading && icon}
          {label}
        </Button>
        <DropdownMenu
          trigger={
            <IconButton
              label={menuLabel}
              variant={variant}
              size={size}
              disabled={blocked}
            >
              <ChevronDown />
            </IconButton>
          }
          items={items}
          label={menuLabel}
          placement={menuPlacement}
          open={menuOpen && !blocked}
          onOpenChange={(next) => setMenuOpen(next && !blocked)}
        />
      </div>
    );
  },
);

/* -------------------------------------------------------------------------- */
/* Accordion                                                                  */
/* -------------------------------------------------------------------------- */

export interface AccordionItem {
  id: string;
  title: ReactNode;
  content: ReactNode;
  meta?: ReactNode;
  disabled?: boolean;
}

export interface AccordionProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "onChange"
> {
  items: readonly AccordionItem[];
  value?: readonly string[];
  defaultValue?: readonly string[];
  onValueChange?: (value: string[]) => void;
  multiple?: boolean;
  collapsible?: boolean;
  headingLevel?: HeadingLevel;
  variant?: "bordered" | "separated";
}

function initialAccordionValue(
  items: readonly AccordionItem[],
  defaultValue: readonly string[] | undefined,
  multiple: boolean,
) {
  const allowed = new Set(
    items.filter((item) => !item.disabled).map((item) => item.id),
  );
  const unique = [
    ...new Set((defaultValue ?? []).filter((id) => allowed.has(id))),
  ];
  return multiple ? unique : unique.slice(0, 1);
}

/** Disclosure list with single or multiple open sections and arrow-key headers. */
export const Accordion = forwardRef<HTMLDivElement, AccordionProps>(
  function Accordion(
    {
      items,
      value,
      defaultValue,
      onValueChange,
      multiple = false,
      collapsible = true,
      headingLevel = 2,
      variant = "bordered",
      className,
      onKeyDown,
      ...props
    },
    ref,
  ) {
    const base = useId();
    const controlled = value !== undefined;
    const [internal, setInternal] = useState<string[]>(() =>
      initialAccordionValue(items, defaultValue, multiple),
    );
    const current = controlled ? [...(value ?? [])] : internal;
    const allowed = new Set(
      items.filter((item) => !item.disabled).map((item) => item.id),
    );
    const active = multiple
      ? current.filter((id) => allowed.has(id))
      : current.filter((id) => allowed.has(id)).slice(0, 1);
    const triggers = useRef<Record<string, HTMLButtonElement | null>>({});

    function commit(next: string[]) {
      if (!controlled) setInternal(next);
      onValueChange?.(next);
    }

    function toggle(id: string, disabled?: boolean) {
      if (disabled) return;
      const open = active.includes(id);
      let next: string[];
      if (open) {
        if (!collapsible) return;
        next = active.filter((entry) => entry !== id);
      } else {
        next = multiple ? [...active, id] : [id];
      }
      commit(next);
    }

    function onTriggerKeyDown(
      event: ReactKeyboardEvent<HTMLButtonElement>,
      index: number,
    ) {
      const enabled = items
        .map((item, position) => ({ item, position }))
        .filter(({ item }) => !item.disabled);
      const at = enabled.findIndex(({ position }) => position === index);
      if (at < 0) return;
      let next: (typeof enabled)[number] | undefined;
      switch (event.key) {
        case "ArrowDown":
          next = enabled[(at + 1) % enabled.length];
          break;
        case "ArrowUp":
          next = enabled[(at - 1 + enabled.length) % enabled.length];
          break;
        case "Home":
          next = enabled[0];
          break;
        case "End":
          next = enabled[enabled.length - 1];
          break;
        default:
          return;
      }
      if (!next) return;
      event.preventDefault();
      triggers.current[next.item.id]?.focus({ preventScroll: true });
    }

    return (
      <div
        {...props}
        ref={ref}
        role={props.role ?? "group"}
        className={cx("kt-accordion", className)}
        data-variant={variant}
        onKeyDown={onKeyDown}
      >
        {items.map((item, index) => {
          const open = active.includes(item.id);
          const triggerId = `${base}-trigger-${index}`;
          const panelId = `${base}-panel-${index}`;
          return (
            <div
              key={item.id}
              className="kt-accordion-item"
              data-open={open ? "true" : "false"}
              data-disabled={item.disabled ? "true" : undefined}
            >
              <Heading
                level={headingLevel}
                size="sm"
                className="kt-accordion-heading"
              >
                <button
                  type="button"
                  ref={(node) => {
                    triggers.current[item.id] = node;
                  }}
                  id={triggerId}
                  className="kt-accordion-trigger"
                  aria-expanded={open}
                  aria-controls={panelId}
                  disabled={item.disabled}
                  onClick={() => toggle(item.id, item.disabled)}
                  onKeyDown={(event) => onTriggerKeyDown(event, index)}
                >
                  <span className="kt-accordion-label">{item.title}</span>
                  {item.meta != null && (
                    <span className="kt-accordion-meta">{item.meta}</span>
                  )}
                  <ChevronDown
                    className="kt-accordion-icon"
                    aria-hidden="true"
                  />
                </button>
              </Heading>
              <div
                id={panelId}
                role="region"
                aria-labelledby={triggerId}
                className="kt-accordion-panel"
                hidden={!open}
              >
                {item.content}
              </div>
            </div>
          );
        })}
      </div>
    );
  },
);

/* -------------------------------------------------------------------------- */
/* SegmentedControl                                                           */
/* -------------------------------------------------------------------------- */

export interface SegmentedOption<T extends string = string> {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
  ariaLabel?: string;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string = string> extends Omit<
  ComponentPropsWithoutRef<"div">,
  "onChange" | "defaultValue"
> {
  options: readonly SegmentedOption<T>[];
  label: string;
  value?: T;
  defaultValue?: T;
  onChange?: (value: T) => void;
  size?: "sm" | "md";
  fullWidth?: boolean;
  disabled?: boolean;
}

/** Single-choice view switcher with roving focus and automatic arrow selection. */
export function SegmentedControl<T extends string = string>({
  options,
  label,
  value,
  defaultValue,
  onChange,
  size = "md",
  fullWidth = false,
  disabled = false,
  className,
  ...props
}: SegmentedControlProps<T>) {
  const firstEnabled = options.find((option) => !option.disabled)?.value;
  const [internal, setInternal] = useState<T | undefined>(
    () => defaultValue ?? firstEnabled,
  );
  const current = value !== undefined ? value : internal;
  const selected =
    options.find((option) => option.value === current && !option.disabled)
      ?.value ?? firstEnabled;
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({});

  function select(next: T, optionDisabled?: boolean) {
    if (disabled || optionDisabled) return;
    if (next !== selected) {
      if (value === undefined) setInternal(next);
      onChange?.(next);
    }
  }

  function onOptionKeyDown(
    event: ReactKeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    if (disabled) return;
    const enabled = options
      .map((option, position) => ({ option, position }))
      .filter(({ option }) => !option.disabled);
    if (!enabled.length) return;
    const at = enabled.findIndex(({ position }) => position === index);
    if (at < 0) return;
    let next: (typeof enabled)[number] | undefined;
    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        next = enabled[(at + 1) % enabled.length];
        break;
      case "ArrowLeft":
      case "ArrowUp":
        next = enabled[(at - 1 + enabled.length) % enabled.length];
        break;
      case "Home":
        next = enabled[0];
        break;
      case "End":
        next = enabled[enabled.length - 1];
        break;
      default:
        return;
    }
    if (!next) return;
    event.preventDefault();
    select(next.option.value);
    buttons.current[next.option.value]?.focus({ preventScroll: true });
  }

  return (
    <div
      {...props}
      role="radiogroup"
      aria-label={label}
      aria-disabled={disabled || undefined}
      className={cx("kt-segmented-control", className)}
      data-size={size}
      data-full-width={fullWidth ? "true" : "false"}
    >
      {options.map((option, index) => {
        const checked = option.value === selected;
        return (
          <button
            key={option.value}
            ref={(node) => {
              buttons.current[option.value] = node;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={option.ariaLabel}
            tabIndex={checked ? 0 : -1}
            disabled={disabled || option.disabled}
            className="kt-segment"
            onClick={() => select(option.value, option.disabled)}
            onKeyDown={(event) => onOptionKeyDown(event, index)}
          >
            {option.icon != null && (
              <span className="kt-segment-icon" aria-hidden="true">
                {option.icon}
              </span>
            )}
            {option.label != null && (
              <span className="kt-segment-label">{option.label}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* KeyboardShortcut                                                           */
/* -------------------------------------------------------------------------- */

export interface KeyboardShortcutProps extends Omit<
  ComponentPropsWithoutRef<"span">,
  "children"
> {
  keys: string | readonly string[];
  label?: string;
  size?: "sm" | "md";
}

/** Styled keycaps; pass `label` for a concise screen-reader description. */
export const KeyboardShortcut = forwardRef<
  HTMLSpanElement,
  KeyboardShortcutProps
>(function KeyboardShortcut(
  {
    keys,
    label,
    size = "sm",
    className,
    role,
    "aria-label": ariaLabel,
    ...props
  },
  ref,
) {
  const list = (typeof keys === "string" ? keys.split("+") : Array.from(keys))
    .map((key) => key.trim())
    .filter(Boolean);
  if (!list.length) return null;
  const spoken = list.join(" + ");
  const name = ariaLabel ?? (label ? `${label}: ${spoken}` : undefined);
  return (
    <span
      {...props}
      ref={ref}
      role={name ? "img" : role}
      aria-label={name}
      className={cx("kt-shortcut", className)}
      data-size={size}
    >
      {list.map((key, index) => (
        <Fragment key={`${key}-${index}`}>
          {index > 0 && (
            <span className="kt-shortcut-sep" aria-hidden="true">
              +
            </span>
          )}
          <kbd
            className="kt-shortcut-key"
            aria-hidden={name ? "true" : undefined}
          >
            {key}
          </kbd>
        </Fragment>
      ))}
    </span>
  );
});

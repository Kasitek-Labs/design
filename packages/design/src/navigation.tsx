import {
  cloneElement,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, Ellipsis } from "lucide-react";
import { Button, IconButton } from "./primitives.js";
import { Check, ChevronRight, CircleAlert, Search, X } from "./icons.js";
import {
  classes,
  composeEventHandlers,
  focusAdjacent,
  focusElement,
  getFocusable,
  trapTabKey,
  useControllableOpen,
  useDismiss,
  useFloatingLayer,
  useMergedRef,
  useModalDialog,
  usePortalContainer,
  useUid,
  type PopoverPlacement,
  type TooltipPlacement,
} from "./floating.js";

export type {
  FloatingAlign,
  FloatingSide,
  PopoverPlacement,
  TooltipPlacement,
} from "./floating.js";

/* Tabs                                                                       */
/* -------------------------------------------------------------------------- */

export interface TabItem {
  id: string;
  label: ReactNode;
  content: ReactNode;
  disabled?: boolean;
}

export interface TabsProps {
  items: readonly TabItem[];
  label: string;
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  orientation?: "horizontal" | "vertical";
  activationMode?: "automatic" | "manual";
  className?: string;
  panelClassName?: string;
}

export function Tabs({
  items,
  label,
  value,
  defaultValue,
  onChange,
  orientation = "horizontal",
  activationMode = "automatic",
  className,
  panelClassName,
}: TabsProps) {
  const base = useUid("kt-tabs");
  const firstEnabled = items.find((item) => !item.disabled)?.id;
  const [internal, setInternal] = useState(
    () => defaultValue ?? firstEnabled ?? "",
  );
  const selectedId = value !== undefined ? value : internal;
  const selected =
    items.find((item) => item.id === selectedId && !item.disabled)?.id ??
    firstEnabled ??
    null;
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const tabListRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const scrollable = orientation === "horizontal" && items.length > 8;

  const ensureTabVisible = useCallback(
    (id: string) => {
      if (orientation !== "horizontal") return;
      const list = tabListRef.current;
      const tab = tabRefs.current[id];
      if (!list || !tab || list.scrollWidth <= list.clientWidth) return;
      const listRect = list.getBoundingClientRect();
      const tabRect = tab.getBoundingClientRect();
      const padding = 10;
      if (tabRect.left < listRect.left) {
        list.scrollLeft = Math.max(
          0,
          list.scrollLeft - (listRect.left - tabRect.left) - padding,
        );
      } else if (tabRect.right > listRect.right) {
        list.scrollLeft += tabRect.right - listRect.right + padding;
      }
    },
    [orientation],
  );

  useEffect(() => {
    setFocusedId(null);
  }, [selected]);

  useLayoutEffect(() => {
    if (selected) ensureTabVisible(selected);
  }, [selected, ensureTabVisible, items]);

  useLayoutEffect(() => {
    const list = tabListRef.current;
    if (
      !list ||
      orientation !== "horizontal" ||
      typeof ResizeObserver === "undefined"
    ) {
      return;
    }
    const observer = new ResizeObserver(() => {
      if (selected) ensureTabVisible(selected);
    });
    observer.observe(list);
    return () => observer.disconnect();
  }, [selected, orientation, ensureTabVisible]);

  const select = (id: string) => {
    if (value === undefined) setInternal(id);
    onChange?.(id);
  };

  function onKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const target = (event.target as HTMLElement).closest<HTMLButtonElement>(
      '[role="tab"]',
    );
    if (!target) return;
    const currentId = target.dataset.tabId;
    if (!currentId) return;
    const enabled = items.filter((item) => !item.disabled);
    if (!enabled.length) return;
    const index = enabled.findIndex((item) => item.id === currentId);
    if (index < 0) return;
    const vertical = orientation === "vertical";
    let next: TabItem | undefined;

    switch (event.key) {
      case vertical ? "ArrowDown" : "ArrowRight":
        next = enabled[(index + 1) % enabled.length];
        break;
      case vertical ? "ArrowUp" : "ArrowLeft":
        next = enabled[(index - 1 + enabled.length) % enabled.length];
        break;
      case "Home":
        next = enabled[0];
        break;
      case "End":
        next = enabled[enabled.length - 1];
        break;
      case "Enter":
      case " ":
        if (activationMode === "manual") {
          event.preventDefault();
          if (currentId !== selected) select(currentId);
        }
        return;
      default:
        return;
    }

    if (!next) return;
    event.preventDefault();
    setFocusedId(next.id);
    if (activationMode === "automatic" && next.id !== selected) {
      select(next.id);
    }
    ensureTabVisible(next.id);
    tabRefs.current[next.id]?.focus({ preventScroll: true });
  }

  const tabStop = focusedId ?? selected;

  return (
    <div
      className={classes("kt-tabs", className)}
      data-orientation={orientation}
      data-overflow={scrollable ? "true" : undefined}
    >
      <div
        ref={tabListRef}
        role="tablist"
        aria-label={label}
        aria-orientation={orientation}
        className={classes("kt-tablist", scrollable && "kt-scroll")}
        data-orientation={orientation}
        onKeyDown={onKeyDown}
      >
        {items.map((item, index) => {
          const isSelected = item.id === selected;
          const tabId = `${base}-tab-${index}`;
          const panelId = `${base}-panel-${index}`;
          return (
            <button
              key={item.id}
              ref={(node) => {
                tabRefs.current[item.id] = node;
              }}
              type="button"
              role="tab"
              id={tabId}
              data-tab-id={item.id}
              aria-selected={isSelected}
              aria-controls={panelId}
              tabIndex={item.id === tabStop ? 0 : -1}
              disabled={item.disabled}
              className="kt-tab"
              onClick={() => {
                if (item.disabled) return;
                setFocusedId(item.id);
                if (!isSelected) select(item.id);
              }}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      {items.map((item, index) => {
        const isSelected = item.id === selected;
        const tabId = `${base}-tab-${index}`;
        const panelId = `${base}-panel-${index}`;
        return (
          <div
            key={item.id}
            role="tabpanel"
            id={panelId}
            aria-labelledby={tabId}
            hidden={!isSelected}
            tabIndex={0}
            className={classes("kt-tabpanel", panelClassName)}
          >
            {item.content}
          </div>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Breadcrumbs                                                                */
/* -------------------------------------------------------------------------- */

export interface BreadcrumbItem {
  label: ReactNode;
  href?: string;
  onClick?: (event: ReactMouseEvent<HTMLElement>) => void;
  icon?: ReactNode;
  current?: boolean;
}

export interface BreadcrumbsProps {
  items: readonly BreadcrumbItem[];
  label?: string;
  maxItems?: number;
  className?: string;
}

type BreadcrumbEntry = { kind: "item"; index: number } | { kind: "ellipsis" };

export function Breadcrumbs({
  items,
  label = "Breadcrumb",
  maxItems = 5,
  className,
}: BreadcrumbsProps) {
  const [expanded, setExpanded] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);
  const restoreFocusRef = useRef(false);
  const limit = Math.max(3, Math.floor(maxItems) || 5);
  const collapsed = !expanded && items.length > limit;

  useEffect(() => {
    if (!expanded || !restoreFocusRef.current) return;
    restoreFocusRef.current = false;
    const nav = navRef.current;
    if (!nav) return;
    const focusables = Array.from(
      nav.querySelectorAll<HTMLElement>(
        ".kt-breadcrumb-link, .kt-breadcrumb-ellipsis",
      ),
    );
    const target =
      focusables.find(
        (element) => !element.closest("li")?.matches(":first-child"),
      ) ?? focusables[0];
    target?.focus({ preventScroll: true });
  }, [expanded]);

  const entries = useMemo<BreadcrumbEntry[]>(() => {
    if (!items.length) return [];
    if (!collapsed) return items.map((_, index) => ({ kind: "item", index }));
    const trailingStart = items.length - (limit - 2);
    const result: BreadcrumbEntry[] = [
      { kind: "item", index: 0 },
      { kind: "ellipsis" },
    ];
    for (let index = trailingStart; index < items.length; index += 1) {
      result.push({ kind: "item", index });
    }
    return result;
  }, [collapsed, items, limit]);

  return (
    <nav
      ref={navRef}
      aria-label={label}
      className={classes("kt-breadcrumbs", className)}
    >
      <ol className="kt-breadcrumb-list">
        {entries.map((entry, position) => {
          const last = position === entries.length - 1;
          if (entry.kind === "ellipsis") {
            return (
              <li key="ellipsis" className="kt-breadcrumb-item">
                <button
                  type="button"
                  className="kt-breadcrumb-ellipsis"
                  aria-label="Show all breadcrumbs"
                  title="Show all breadcrumbs"
                  aria-expanded={false}
                  onClick={() => {
                    restoreFocusRef.current = true;
                    setExpanded(true);
                  }}
                >
                  <Ellipsis aria-hidden />
                </button>
                {!last && (
                  <span className="kt-breadcrumb-sep" aria-hidden="true">
                    <ChevronRight />
                  </span>
                )}
              </li>
            );
          }
          const item = items[entry.index];
          const current = item.current ?? entry.index === items.length - 1;
          const inner = (
            <>
              {item.icon && (
                <span className="kt-breadcrumb-icon" aria-hidden="true">
                  {item.icon}
                </span>
              )}
              <span className="kt-breadcrumb-text">{item.label}</span>
            </>
          );
          let content: ReactNode;
          if (current) {
            content = (
              <span className="kt-breadcrumb-current" aria-current="page">
                {inner}
              </span>
            );
          } else if (item.href) {
            content = (
              <a
                className="kt-breadcrumb-link"
                href={item.href}
                onClick={item.onClick}
              >
                {inner}
              </a>
            );
          } else if (item.onClick) {
            content = (
              <button
                type="button"
                className="kt-breadcrumb-link"
                onClick={item.onClick}
              >
                {inner}
              </button>
            );
          } else {
            content = <span className="kt-breadcrumb-label">{inner}</span>;
          }
          return (
            <li key={entry.index} className="kt-breadcrumb-item">
              {content}
              {!last && (
                <span className="kt-breadcrumb-sep" aria-hidden="true">
                  <ChevronRight />
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/* -------------------------------------------------------------------------- */
/* Pagination                                                                 */
/* -------------------------------------------------------------------------- */

export interface PaginationProps {
  page: number;
  pageCount: number;
  onPageChange?: (page: number) => void;
  siblingCount?: number;
  label?: string;
  showStatus?: boolean;
  disabled?: boolean;
  className?: string;
}

type PageEntry = number | "ellipsis-start" | "ellipsis-end";

function paginationEntries(
  page: number,
  count: number,
  sibling: number,
): PageEntry[] {
  const totalSlots = sibling * 2 + 5;
  if (count <= totalSlots) {
    return Array.from({ length: count }, (_, index) => index + 1);
  }
  const left = Math.min(count - 1, Math.max(2, page - sibling));
  const right = Math.min(count - 1, Math.max(left, page + sibling));
  const entries: PageEntry[] = [1];
  if (left > 3) {
    entries.push("ellipsis-start");
  } else {
    for (let value = 2; value < left; value += 1) entries.push(value);
  }
  for (let value = left; value <= right; value += 1) entries.push(value);
  if (right < count - 2) {
    entries.push("ellipsis-end");
  } else {
    for (let value = right + 1; value < count; value += 1) entries.push(value);
  }
  entries.push(count);
  return entries;
}

export function Pagination({
  page,
  pageCount,
  onPageChange,
  siblingCount = 1,
  label = "Pagination",
  showStatus = true,
  disabled = false,
  className,
}: PaginationProps) {
  const count = Math.max(1, Math.floor(pageCount) || 1);
  const current = Math.min(Math.max(1, Math.floor(page) || 1), count);
  const sibling = Math.max(0, Math.floor(siblingCount) || 0);
  const entries = useMemo(
    () => paginationEntries(current, count, sibling),
    [current, count, sibling],
  );

  function change(next: number) {
    if (disabled || next < 1 || next > count || next === current) return;
    onPageChange?.(next);
  }

  return (
    <div className={classes("kt-pagination", className)}>
      {showStatus && (
        <span className="kt-pagination-status" role="status">
          Page {current} of {count}
        </span>
      )}
      <nav aria-label={label} className="kt-pagination-nav">
        <ul className="kt-pagination-list">
          <li>
            <button
              type="button"
              className="kt-page-btn kt-page-prev"
              aria-label="Previous page"
              disabled={disabled || current <= 1}
              onClick={() => change(current - 1)}
            >
              <ChevronLeft aria-hidden />
              <span className="kt-page-label">Previous</span>
            </button>
          </li>
          {entries.map((entry, index) => (
            <li
              key={
                typeof entry === "number"
                  ? `page-${entry}`
                  : `${entry}-${index}`
              }
            >
              {typeof entry === "number" ? (
                <button
                  type="button"
                  className="kt-page-btn kt-page-number"
                  aria-label={`Page ${entry}`}
                  aria-current={entry === current ? "page" : undefined}
                  disabled={disabled}
                  onClick={() => change(entry)}
                >
                  {entry}
                </button>
              ) : (
                <span className="kt-pagination-ellipsis" aria-hidden="true">
                  …
                </span>
              )}
            </li>
          ))}
          <li>
            <button
              type="button"
              className="kt-page-btn kt-page-next"
              aria-label="Next page"
              disabled={disabled || current >= count}
              onClick={() => change(current + 1)}
            >
              <span className="kt-page-label">Next</span>
              <ChevronRight aria-hidden />
            </button>
          </li>
        </ul>
      </nav>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Popover                                                                    */
/* -------------------------------------------------------------------------- */

export interface PopoverProps {
  trigger: ReactElement;
  children: ReactNode | ((helpers: { close: () => void }) => ReactNode);
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  placement?: PopoverPlacement;
  offset?: number;
  role?: string;
  label?: string;
  className?: string;
  style?: CSSProperties;
  matchWidth?: boolean;
  trapFocus?: boolean;
  returnFocus?: boolean;
  closeOnOutsideClick?: boolean;
  closeOnEscape?: boolean;
  initialFocusRef?: RefObject<HTMLElement | null>;
  id?: string;
}

export function Popover({
  trigger,
  children,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  placement = "bottom-start",
  offset = 6,
  role = "dialog",
  label,
  className,
  style,
  matchWidth = false,
  trapFocus = false,
  returnFocus = true,
  closeOnOutsideClick = true,
  closeOnEscape = true,
  initialFocusRef,
  id,
}: PopoverProps) {
  const base = useUid("kt-popover");
  const [open, setOpen] = useControllableOpen(
    openProp,
    defaultOpen,
    onOpenChange,
  );
  const anchorRef = useRef<HTMLElement | null>(null);
  const layerRef = useRef<HTMLDivElement | null>(null);
  const triggerId =
    typeof (trigger.props as { id?: unknown }).id === "string"
      ? (trigger.props as { id: string }).id
      : `${base}-trigger`;
  const layerId = id ?? `${base}-layer`;
  const container = usePortalContainer(open, anchorRef);
  const wasOpen = useRef(false);
  const returnFocusRef = useRef(returnFocus);

  useFloatingLayer({
    open,
    container,
    anchorRef,
    layerRef,
    placement,
    offset,
    matchWidth,
  });

  const close = useCallback(
    (restoreFocus = true) => {
      returnFocusRef.current = restoreFocus && returnFocus;
      setOpen(false);
    },
    [returnFocus, setOpen],
  );

  useDismiss({
    open,
    anchorRef,
    layerRef,
    outside: closeOnOutsideClick,
    escape: closeOnEscape,
    onDismiss: (reason) => {
      if (reason === "escape") close(true);
      else close(false);
    },
  });

  useEffect(() => {
    if (open) {
      wasOpen.current = true;
      returnFocusRef.current = returnFocus;
      return;
    }
    if (wasOpen.current) {
      wasOpen.current = false;
      const shouldRestore = returnFocusRef.current;
      returnFocusRef.current = false;
      if (shouldRestore) focusElement(anchorRef.current);
    }
  }, [open, returnFocus]);

  useLayoutEffect(() => {
    if (!open || !container) return;
    const layer = layerRef.current;
    if (!layer) return;
    const target =
      initialFocusRef?.current ??
      layer.querySelector<HTMLElement>("[data-autofocus]") ??
      getFocusable(layer)[0] ??
      layer;
    if (document.contains(target)) target.focus({ preventScroll: true });
  }, [open, container, initialFocusRef]);

  const original = trigger.props as Record<string, any>;
  const mergedRef = useMergedRef(
    original.ref as Ref<HTMLElement> | undefined,
    anchorRef,
  );
  const hasPopup =
    role === "menu"
      ? "menu"
      : role === "listbox"
        ? "listbox"
        : role === "dialog" || role === "alertdialog"
          ? "dialog"
          : undefined;
  const triggerNode = cloneElement(trigger as ReactElement<any>, {
    ref: mergedRef,
    id: triggerId,
    "aria-haspopup": hasPopup,
    "aria-expanded": open,
    "aria-controls": open ? layerId : undefined,
    onClick: composeEventHandlers(original.onClick, () => {
      if (open) close(true);
      else setOpen(true);
    }),
  });

  return (
    <>
      {triggerNode}
      {open && container
        ? createPortal(
            <div
              ref={layerRef}
              id={layerId}
              role={role}
              aria-label={label}
              aria-labelledby={label ? undefined : triggerId}
              className={classes("kt-popover", "kt-floating", className)}
              style={style}
              tabIndex={-1}
              data-kt-floating=""
              onKeyDown={(event) => {
                if (event.key !== "Tab") return;
                const layer = layerRef.current;
                if (!layer) return;
                if (trapFocus) {
                  trapTabKey(event, layer);
                  return;
                }
                const items = getFocusable(layer);
                if (!items.length) {
                  event.preventDefault();
                  close(false);
                  focusAdjacent(anchorRef.current, event.shiftKey);
                  return;
                }
                const first = items[0];
                const last = items[items.length - 1];
                if (!event.shiftKey && document.activeElement === last) {
                  event.preventDefault();
                  close(false);
                  focusAdjacent(anchorRef.current, false);
                } else if (event.shiftKey && document.activeElement === first) {
                  event.preventDefault();
                  close(false);
                  focusAdjacent(anchorRef.current, true);
                }
              }}
            >
              {typeof children === "function"
                ? children({ close: () => close(true) })
                : children}
            </div>,
            container,
          )
        : null}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* DropdownMenu                                                               */
/* -------------------------------------------------------------------------- */

export type DropdownMenuItem =
  | {
      type?: "item";
      id?: string;
      label: ReactNode;
      icon?: ReactNode;
      shortcut?: string;
      danger?: boolean;
      disabled?: boolean;
      onSelect?: () => void;
    }
  | {
      type: "checkbox" | "radio";
      id?: string;
      label: ReactNode;
      icon?: ReactNode;
      shortcut?: string;
      danger?: boolean;
      disabled?: boolean;
      checked: boolean;
      onSelect?: (checked: boolean) => void;
    }
  | { type: "separator" }
  | { type: "label"; label: ReactNode };

export interface DropdownMenuProps {
  trigger: ReactElement;
  items: readonly DropdownMenuItem[];
  label?: string;
  placement?: PopoverPlacement;
  offset?: number;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  style?: CSSProperties;
  matchWidth?: boolean;
  returnFocus?: boolean;
  closeOnOutsideClick?: boolean;
  closeOnEscape?: boolean;
  id?: string;
}

export function DropdownMenu({
  trigger,
  items,
  label,
  placement = "bottom-start",
  offset = 6,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  className,
  style,
  matchWidth = false,
  returnFocus = true,
  closeOnOutsideClick = true,
  closeOnEscape = true,
  id,
}: DropdownMenuProps) {
  const base = useUid("kt-dropdown-menu");
  const [open, setOpen] = useControllableOpen(
    openProp,
    defaultOpen,
    onOpenChange,
  );
  const anchorRef = useRef<HTMLElement | null>(null);
  const layerRef = useRef<HTMLDivElement | null>(null);
  const openFocus = useRef<"first" | "last">("first");
  const triggerId =
    typeof (trigger.props as { id?: unknown }).id === "string"
      ? (trigger.props as { id: string }).id
      : `${base}-trigger`;
  const layerId = id ?? `${base}-layer`;
  const container = usePortalContainer(open, anchorRef);
  const wasOpen = useRef(false);
  const returnFocusRef = useRef(returnFocus);

  useFloatingLayer({
    open,
    container,
    anchorRef,
    layerRef,
    placement,
    offset,
    matchWidth,
  });

  const close = useCallback(
    (restoreFocus = true) => {
      returnFocusRef.current = restoreFocus && returnFocus;
      setOpen(false);
    },
    [returnFocus, setOpen],
  );

  const openMenu = useCallback(
    (focus: "first" | "last" = "first") => {
      openFocus.current = focus;
      if (open) {
        const layer = layerRef.current;
        if (layer) {
          const enabled = Array.from(
            layer.querySelectorAll<HTMLButtonElement>(
              ".kt-dropdown-item:not(:disabled)",
            ),
          );
          const target =
            focus === "last" ? enabled[enabled.length - 1] : enabled[0];
          target?.focus({ preventScroll: true });
        }
      } else {
        setOpen(true);
      }
    },
    [open, setOpen],
  );

  useDismiss({
    open,
    anchorRef,
    layerRef,
    outside: closeOnOutsideClick,
    escape: closeOnEscape,
    onDismiss: (reason) => {
      if (reason === "escape") close(true);
      else close(false);
    },
  });

  useEffect(() => {
    if (open) {
      wasOpen.current = true;
      returnFocusRef.current = returnFocus;
      return;
    }
    if (wasOpen.current) {
      wasOpen.current = false;
      const shouldRestore = returnFocusRef.current;
      returnFocusRef.current = false;
      if (shouldRestore) focusElement(anchorRef.current);
    }
  }, [open, returnFocus]);

  useLayoutEffect(() => {
    if (!open || !container) return;
    const layer = layerRef.current;
    if (!layer) return;
    const enabled = Array.from(
      layer.querySelectorAll<HTMLButtonElement>(
        ".kt-dropdown-item:not(:disabled)",
      ),
    );
    const target =
      openFocus.current === "last" ? enabled[enabled.length - 1] : enabled[0];
    (target ?? layer).focus({ preventScroll: true });
  }, [open, container]);

  function activate(
    item: Exclude<DropdownMenuItem, { type: "separator" } | { type: "label" }>,
  ) {
    if (item.disabled) return;
    close(true);
    if (item.type === "checkbox") {
      item.onSelect?.(!item.checked);
    } else if (item.type === "radio") {
      item.onSelect?.(true);
    } else if (item.onSelect) {
      (item.onSelect as () => void)();
    }
  }

  function onMenuKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const layer = layerRef.current;
    if (!layer) return;
    if (event.key === "Tab") {
      event.preventDefault();
      close(false);
      focusAdjacent(anchorRef.current, event.shiftKey);
      return;
    }
    const enabled = Array.from(
      layer.querySelectorAll<HTMLButtonElement>(
        ".kt-dropdown-item:not(:disabled)",
      ),
    );
    if (!enabled.length) return;
    const currentIndex = enabled.indexOf(
      document.activeElement as HTMLButtonElement,
    );
    let nextIndex: number | null = null;
    if (event.key === "ArrowDown") {
      nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % enabled.length;
    } else if (event.key === "ArrowUp") {
      nextIndex =
        currentIndex < 0
          ? enabled.length - 1
          : (currentIndex - 1 + enabled.length) % enabled.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = enabled.length - 1;
    } else if (
      event.key.length === 1 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      const char = event.key.toLowerCase();
      const start = currentIndex < 0 ? 0 : currentIndex + 1;
      const ordered = [...enabled.slice(start), ...enabled.slice(0, start)];
      const match = ordered.find((element) =>
        (element.textContent ?? "").trim().toLowerCase().startsWith(char),
      );
      if (match) {
        event.preventDefault();
        match.focus({ preventScroll: true });
      }
      return;
    } else {
      return;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    enabled[nextIndex].focus({ preventScroll: true });
  }

  const original = trigger.props as Record<string, any>;
  const mergedRef = useMergedRef(
    original.ref as Ref<HTMLElement> | undefined,
    anchorRef,
  );
  const triggerNode = cloneElement(trigger as ReactElement<any>, {
    ref: mergedRef,
    id: triggerId,
    "aria-haspopup": "menu",
    "aria-expanded": open,
    "aria-controls": open ? layerId : undefined,
    onClick: composeEventHandlers(original.onClick, () => {
      if (open) close(true);
      else openMenu("first");
    }),
    onKeyDown: composeEventHandlers(
      original.onKeyDown,
      (event: ReactKeyboardEvent<HTMLElement>) => {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          openMenu("first");
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          openMenu("last");
        } else if (event.key === "Escape" && open) {
          event.preventDefault();
          close(true);
        }
      },
    ),
  });

  return (
    <>
      {triggerNode}
      {open && container
        ? createPortal(
            <div
              ref={layerRef}
              id={layerId}
              role="menu"
              aria-label={label}
              aria-labelledby={label ? undefined : triggerId}
              className={classes("kt-dropdown-menu", "kt-floating", className)}
              style={style}
              tabIndex={-1}
              data-kt-floating=""
              onKeyDown={onMenuKeyDown}
            >
              {items.map((item, index) => {
                if (item.type === "separator") {
                  return (
                    <div
                      key={`separator-${index}`}
                      role="separator"
                      className="kt-dropdown-separator"
                    />
                  );
                }
                if (item.type === "label") {
                  return (
                    <div
                      key={`label-${index}`}
                      role="presentation"
                      className="kt-dropdown-group-label"
                    >
                      {item.label}
                    </div>
                  );
                }
                const checkable =
                  item.type === "checkbox" || item.type === "radio";
                return (
                  <button
                    key={item.id ?? `item-${index}`}
                    type="button"
                    role={
                      item.type === "checkbox"
                        ? "menuitemcheckbox"
                        : item.type === "radio"
                          ? "menuitemradio"
                          : "menuitem"
                    }
                    aria-checked={checkable ? item.checked : undefined}
                    disabled={item.disabled}
                    tabIndex={-1}
                    data-danger={item.danger ? "true" : undefined}
                    className="kt-dropdown-item"
                    onClick={() => activate(item)}
                  >
                    {item.icon && (
                      <span className="kt-dropdown-icon" aria-hidden="true">
                        {item.icon}
                      </span>
                    )}
                    <span className="kt-dropdown-label">{item.label}</span>
                    {item.shortcut && (
                      <span className="kt-dropdown-shortcut">
                        {item.shortcut}
                      </span>
                    )}
                    {checkable && (
                      <span className="kt-dropdown-check" aria-hidden="true">
                        {item.checked ? <Check /> : null}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>,
            container,
          )
        : null}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Tooltip                                                                    */
/* -------------------------------------------------------------------------- */

export interface TooltipProps {
  content: ReactNode;
  children: ReactElement;
  placement?: TooltipPlacement;
  delay?: number;
  closeDelay?: number;
  offset?: number;
  disabled?: boolean;
  className?: string;
  id?: string;
}

export function Tooltip({
  content,
  children,
  placement = "top",
  delay = 250,
  closeDelay = 80,
  offset = 6,
  disabled = false,
  className,
  id,
}: TooltipProps) {
  const base = useUid("kt-tooltip");
  const tooltipId = id ?? `${base}-content`;
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLSpanElement | null>(null);
  const layerRef = useRef<HTMLDivElement | null>(null);
  const openTimer = useRef<number | null>(null);
  const closeTimer = useRef<number | null>(null);
  const container = usePortalContainer(open, anchorRef);

  useFloatingLayer({
    open,
    container,
    anchorRef,
    layerRef,
    placement,
    offset,
  });

  const clearTimers = useCallback(() => {
    if (openTimer.current !== null) {
      window.clearTimeout(openTimer.current);
      openTimer.current = null;
    }
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  useEffect(() => {
    if (disabled) {
      clearTimers();
      setOpen(false);
    }
  }, [disabled, clearTimers]);

  useEffect(() => clearTimers, [clearTimers]);

  function scheduleOpen() {
    if (disabled) return;
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
    if (open) return;
    if (openTimer.current !== null) return;
    if (delay <= 0) {
      setOpen(true);
      return;
    }
    openTimer.current = window.setTimeout(() => {
      openTimer.current = null;
      if (!disabled) setOpen(true);
    }, delay);
  }

  function scheduleClose(immediate = false) {
    if (openTimer.current !== null) {
      window.clearTimeout(openTimer.current);
      openTimer.current = null;
    }
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
    if (!open) return;
    if (immediate || closeDelay <= 0) {
      setOpen(false);
      return;
    }
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = null;
      setOpen(false);
    }, closeDelay);
  }

  const closeNowRef = useRef<() => void>(() => {});
  closeNowRef.current = () => scheduleClose(true);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        event.isComposing ||
        event.keyCode === 229
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      closeNowRef.current();
    }
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [open]);

  const original = children.props as Record<string, any>;
  const describedBy = [
    original["aria-describedby"],
    open ? tooltipId : undefined,
  ]
    .filter(Boolean)
    .join(" ");
  const triggerNode = cloneElement(children as ReactElement<any>, {
    "aria-describedby": describedBy || undefined,
  });

  return (
    <>
      <span
        ref={anchorRef}
        className="kt-tooltip-anchor"
        onPointerEnter={(event) => {
          if (event.pointerType === "touch") return;
          scheduleOpen();
        }}
        onPointerLeave={() => scheduleClose(false)}
        onPointerDown={() => scheduleClose(true)}
        onFocus={(event) => {
          if (event.currentTarget.contains(event.relatedTarget as Node)) return;
          scheduleOpen();
        }}
        onBlur={(event) => {
          if (event.currentTarget.contains(event.relatedTarget as Node)) return;
          scheduleClose(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            event.preventDefault();
            event.stopPropagation();
            scheduleClose(true);
          }
        }}
      >
        {triggerNode}
      </span>
      {open && container
        ? createPortal(
            <div
              ref={layerRef}
              id={tooltipId}
              role="tooltip"
              className={classes("kt-tooltip", "kt-floating", className)}
              data-kt-floating=""
            >
              {content}
            </div>,
            container,
          )
        : null}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Drawer                                                                     */
/* -------------------------------------------------------------------------- */

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  side?: "right" | "left";
  size?: "sm" | "md" | "lg";
  className?: string;
  closeLabel?: string;
  dismissible?: boolean;
}

export function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  side = "right",
  size = "md",
  className,
  closeLabel = "Close",
  dismissible = true,
}: DrawerProps) {
  const base = useUid("kt-drawer");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = `${base}-title`;
  const descriptionId = description ? `${base}-description` : undefined;

  useModalDialog(open, dialogRef, () => {
    const dialog = dialogRef.current;
    if (!dialog) return null;
    const body = dialog.querySelector<HTMLElement>(".kt-drawer-body");
    return (
      dialog.querySelector<HTMLElement>("[data-autofocus]") ??
      (body ? getFocusable(body)[0] : null) ??
      getFocusable(dialog)[0] ??
      dialog
    );
  });

  return (
    <dialog
      ref={dialogRef}
      className={classes("kt-drawer", className)}
      data-side={side}
      data-size={size}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      aria-modal="true"
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === "Tab") trapTabKey(event, event.currentTarget);
      }}
      onCancel={(event) => {
        event.preventDefault();
        if (dismissible) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && dismissible) onClose();
      }}
    >
      {open && (
        <div className="kt-drawer-panel">
          <header className="kt-drawer-header">
            <div className="kt-drawer-heading">
              <h2 id={titleId} className="kt-drawer-title">
                {title}
              </h2>
              {description && (
                <p id={descriptionId} className="kt-drawer-description">
                  {description}
                </p>
              )}
            </div>
            <IconButton label={closeLabel} onClick={onClose}>
              <X />
            </IconButton>
          </header>
          <div className="kt-drawer-body">{children}</div>
          {footer && <footer className="kt-drawer-footer">{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}

/* -------------------------------------------------------------------------- */
/* ConfirmationDialog                                                         */
/* -------------------------------------------------------------------------- */

export interface ConfirmationDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
  icon?: ReactNode;
  closeOnConfirm?: boolean;
  confirmDisabled?: boolean;
  initialFocus?: "cancel" | "confirm";
  className?: string;
}

function errorText(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "Something went wrong. Try again.";
}

export function ConfirmationDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  children,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "default",
  icon,
  closeOnConfirm = true,
  confirmDisabled = false,
  initialFocus = "cancel",
  className,
}: ConfirmationDialogProps) {
  const base = useUid("kt-confirm");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const mountedRef = useRef(true);
  const openRef = useRef(open);
  openRef.current = open;
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleId = `${base}-title`;
  const descriptionId = description ? `${base}-description` : undefined;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setPending(false);
    setError(null);
  }, [open]);

  useModalDialog(open, dialogRef, () => {
    const preferred =
      initialFocus === "confirm" ? confirmRef.current : cancelRef.current;
    return (
      preferred ??
      cancelRef.current ??
      confirmRef.current ??
      (dialogRef.current ? getFocusable(dialogRef.current)[0] : null) ??
      dialogRef.current
    );
  });

  async function handleConfirm() {
    if (pending || confirmDisabled) return;
    setError(null);
    let result: void | Promise<void>;
    try {
      result = onConfirm();
    } catch (caught) {
      setError(errorText(caught));
      return;
    }
    if (result && typeof (result as Promise<void>).then === "function") {
      setPending(true);
      requestAnimationFrame(() => {
        if (openRef.current) dialogRef.current?.focus({ preventScroll: true });
      });
      try {
        await result;
        if (!mountedRef.current) return;
        if (closeOnConfirm) {
          if (openRef.current) onClose();
        } else {
          setPending(false);
        }
      } catch (caught) {
        if (!mountedRef.current || !openRef.current) return;
        setPending(false);
        setError(errorText(caught));
      }
    } else if (closeOnConfirm) {
      onClose();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className={classes("kt-confirm", className)}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === "Tab") trapTabKey(event, event.currentTarget);
      }}
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !pending) onClose();
      }}
    >
      {open && (
        <>
          <div className="kt-confirm-body">
            <div className="kt-confirm-head">
              <span
                className="kt-confirm-icon"
                data-tone={tone}
                aria-hidden="true"
              >
                {icon ?? <CircleAlert />}
              </span>
              <div className="kt-confirm-copy">
                <h2 id={titleId} className="kt-confirm-title">
                  {title}
                </h2>
                {description && (
                  <div id={descriptionId} className="kt-confirm-desc">
                    {description}
                  </div>
                )}
              </div>
            </div>
            {children && <div className="kt-confirm-extra">{children}</div>}
            {error && (
              <p className="kt-confirm-error" role="alert">
                {error}
              </p>
            )}
          </div>
          <footer className="kt-confirm-footer">
            <Button ref={cancelRef} onClick={onClose} disabled={pending}>
              {cancelLabel}
            </Button>
            <Button
              ref={confirmRef}
              variant={tone === "danger" ? "danger" : "primary"}
              onClick={handleConfirm}
              loading={pending}
              disabled={confirmDisabled || pending}
              aria-busy={pending || undefined}
            >
              {confirmLabel}
            </Button>
          </footer>
        </>
      )}
    </dialog>
  );
}

/* -------------------------------------------------------------------------- */
/* CommandPalette                                                             */
/* -------------------------------------------------------------------------- */

export interface CommandPaletteItem {
  id: string;
  label: string;
  group?: string;
  description?: string;
  keywords?: string | readonly string[];
  icon?: ReactNode;
  shortcut?: string;
  meta?: string;
  disabled?: boolean;
  onSelect: () => void;
}

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  items: readonly CommandPaletteItem[];
  label?: string;
  inputLabel?: string;
  placeholder?: string;
  emptyMessage?: string;
  footerNote?: ReactNode;
  query?: string;
  defaultQuery?: string;
  onQueryChange?: (query: string) => void;
  filter?: (item: CommandPaletteItem, query: string) => boolean;
  hotkey?: boolean;
  onOpen?: () => void;
  returnFocus?: boolean;
  resetQueryOnOpen?: boolean;
  showFooter?: boolean;
  className?: string;
}

function matchesCommand(
  item: CommandPaletteItem,
  query: string,
  filter?: (item: CommandPaletteItem, query: string) => boolean,
) {
  if (filter) return filter(item, query);
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const keywords = Array.isArray(item.keywords)
    ? item.keywords.join(" ")
    : (item.keywords ?? "");
  const haystack = [
    item.label,
    item.group ?? "",
    item.description ?? "",
    item.meta ?? "",
    item.shortcut ?? "",
    item.id,
    keywords,
  ]
    .join(" ")
    .toLowerCase();
  return tokens.every((token) => haystack.includes(token));
}

function focusCommandItems(
  items: readonly CommandPaletteItem[],
  query: string,
  filter?: (item: CommandPaletteItem, query: string) => boolean,
) {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) {
    return items.map((item, index) => ({ item, index, score: 0 }));
  }
  const tokens = trimmed.split(/\s+/);
  return items
    .map((item, index) => {
      if (filter) {
        return filter(item, query)
          ? {
              item,
              index,
              score: item.label.toLowerCase().includes(trimmed) ? 1 : 0,
            }
          : null;
      }
      const label = item.label.toLowerCase();
      const keywords = Array.isArray(item.keywords)
        ? item.keywords.join(" ")
        : (item.keywords ?? "");
      const haystack = [
        item.label,
        item.group ?? "",
        item.description ?? "",
        item.meta ?? "",
        item.shortcut ?? "",
        item.id,
        keywords,
      ]
        .join(" ")
        .toLowerCase();
      if (!tokens.every((token) => haystack.includes(token))) return null;
      let score = 0;
      if (label === trimmed) score += 100;
      else if (label.startsWith(trimmed)) score += 60;
      else if (label.includes(trimmed)) score += 30;
      if (tokens.every((token) => label.includes(token))) score += 20;
      return { item, index, score };
    })
    .filter(
      (
        entry,
      ): entry is { item: CommandPaletteItem; index: number; score: number } =>
        entry !== null,
    )
    .sort((a, b) => b.score - a.score || a.index - b.index);
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function Highlight({ text, query }: { text: string; query: string }) {
  const tokens = useMemo(
    () =>
      query
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map(escapeRegExp)
        .sort((a, b) => b.length - a.length),
    [query],
  );
  if (!tokens.length) return <>{text}</>;
  const pattern = new RegExp(`(${tokens.join("|")})`, "gi");
  const matcher = new RegExp(`^(?:${tokens.join("|")})$`, "i");
  return (
    <>
      {text
        .split(pattern)
        .map((part, index) =>
          part && matcher.test(part) ? <mark key={index}>{part}</mark> : part,
        )}
    </>
  );
}

export function CommandPalette({
  open,
  onClose,
  items,
  label = "Command palette",
  inputLabel = "Search commands",
  placeholder = "Type a command or search…",
  emptyMessage = "Try a different search.",
  footerNote,
  query: queryProp,
  defaultQuery = "",
  onQueryChange,
  filter,
  hotkey = false,
  onOpen,
  returnFocus = true,
  resetQueryOnOpen = true,
  showFooter = true,
  className,
}: CommandPaletteProps) {
  const base = useUid("kt-cmd");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = `${base}-list`;
  const [internalQuery, setInternalQuery] = useState(defaultQuery);
  const [activeIndex, setActiveIndex] = useState(0);
  const queryValue = queryProp !== undefined ? queryProp : internalQuery;
  const wasOpen = useRef(open);
  const onQueryRef = useRef(onQueryChange);
  onQueryRef.current = onQueryChange;

  const setQuery = useCallback(
    (next: string) => {
      if (queryProp === undefined) setInternalQuery(next);
      onQueryRef.current?.(next);
    },
    [queryProp],
  );

  useModalDialog(
    open,
    dialogRef,
    () => inputRef.current ?? dialogRef.current,
    returnFocus,
  );

  useLayoutEffect(() => {
    if (open !== wasOpen.current) {
      if (resetQueryOnOpen && queryProp === undefined) {
        setInternalQuery(defaultQuery);
      }
      setActiveIndex(0);
    }
    wasOpen.current = open;
  }, [open, resetQueryOnOpen, defaultQuery, queryProp]);

  useEffect(() => {
    if (!hotkey || !onOpen) return;
    function onKey(event: KeyboardEvent) {
      if (
        (event.ctrlKey || event.metaKey) &&
        !event.altKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        if (open) onClose();
        else onOpen?.();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hotkey, open, onOpen, onClose]);

  const results = useMemo(
    () =>
      focusCommandItems(items, queryValue, filter).map((entry) => entry.item),
    [items, queryValue, filter],
  );

  const grouped = useMemo(() => {
    const groupMap = new Map<
      string,
      Array<{ item: CommandPaletteItem; index: number }>
    >();
    let index = 0;
    for (const item of results) {
      const name = item.group ?? "Actions";
      const entry = { item, index };
      index += 1;
      const existing = groupMap.get(name);
      if (existing) existing.push(entry);
      else groupMap.set(name, [entry]);
    }
    return Array.from(groupMap, ([name, entries]) => ({
      name,
      entries,
    }));
  }, [results]);

  const firstEnabled = useMemo(
    () => results.findIndex((item) => !item.disabled),
    [results],
  );
  const safeActive =
    activeIndex >= 0 &&
    activeIndex < results.length &&
    !results[activeIndex].disabled
      ? activeIndex
      : firstEnabled;

  useLayoutEffect(() => {
    setActiveIndex(0);
  }, [queryValue]);

  const activeItem = safeActive >= 0 ? results[safeActive] : undefined;
  const activeOptionId =
    activeItem && open ? `${base}-option-${safeActive}` : undefined;

  useEffect(() => {
    if (!open || safeActive < 0) return;
    const layer = listRef.current;
    if (!layer) return;
    const node = layer.querySelector<HTMLElement>(
      `[data-option-index="${safeActive}"]`,
    );
    node?.scrollIntoView({ block: "nearest" });
  }, [open, safeActive, queryValue]);

  function choose(item: CommandPaletteItem | undefined) {
    if (!item || item.disabled) return;
    onClose();
    item.onSelect();
  }

  function onInputKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) {
      return;
    }
    const enabled = results
      .map((item, index) => (item.disabled ? -1 : index))
      .filter((index) => index >= 0);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!enabled.length) return;
      const position = enabled.indexOf(safeActive);
      const next =
        event.key === "ArrowDown"
          ? position < 0
            ? 0
            : (position + 1) % enabled.length
          : position < 0
            ? enabled.length - 1
            : (position - 1 + enabled.length) % enabled.length;
      setActiveIndex(enabled[next]);
    } else if (event.key === "Home") {
      event.preventDefault();
      if (enabled.length) setActiveIndex(enabled[0]);
    } else if (event.key === "End") {
      event.preventDefault();
      if (enabled.length) setActiveIndex(enabled[enabled.length - 1]);
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(results[safeActive]);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className={classes("kt-cmd", className)}
      aria-label={label}
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === "Tab") trapTabKey(event, event.currentTarget);
      }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {open && (
        <>
          <div className="kt-cmd-top">
            <span className="kt-cmd-searchicon" aria-hidden="true">
              <Search />
            </span>
            <input
              ref={inputRef}
              className="kt-cmd-input"
              type="text"
              role="combobox"
              aria-label={inputLabel}
              aria-expanded={open}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={activeOptionId}
              autoComplete="off"
              spellCheck={false}
              placeholder={placeholder}
              value={queryValue}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={onInputKeyDown}
            />
            <kbd className="kt-cmd-kbd">Esc</kbd>
          </div>
          <div
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label={label}
            className="kt-cmd-results"
          >
            {results.length === 0 ? (
              <div className="kt-cmd-empty" role="status">
                <strong>No commands found</strong>
                <span>
                  {queryValue.trim()
                    ? `Nothing matches “${queryValue.trim()}”. ${emptyMessage}`
                    : emptyMessage}
                </span>
              </div>
            ) : (
              grouped.map((group, groupIndex) => {
                const headingId = `${base}-group-${groupIndex}`;
                return (
                  <div
                    key={group.name}
                    role="group"
                    aria-labelledby={headingId}
                    className="kt-cmd-group"
                  >
                    <div
                      id={headingId}
                      role="presentation"
                      className="kt-cmd-group-label"
                    >
                      {group.name}
                    </div>
                    {group.entries.map(({ item, index }) => (
                      <div
                        key={`${item.id}-${index}`}
                        id={`${base}-option-${index}`}
                        role="option"
                        aria-selected={index === safeActive}
                        aria-disabled={item.disabled || undefined}
                        data-option-index={index}
                        className="kt-cmd-option"
                        onMouseMove={() => {
                          if (!item.disabled && index !== safeActive) {
                            setActiveIndex(index);
                          }
                        }}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => choose(item)}
                      >
                        {item.icon && (
                          <span
                            className="kt-cmd-option-icon"
                            aria-hidden="true"
                          >
                            {item.icon}
                          </span>
                        )}
                        <span className="kt-cmd-option-label">
                          <Highlight text={item.label} query={queryValue} />
                        </span>
                        {item.description && (
                          <span className="kt-cmd-option-meta">
                            {item.description}
                          </span>
                        )}
                        {item.meta && (
                          <span className="kt-cmd-option-meta">
                            {item.meta}
                          </span>
                        )}
                        {item.shortcut && (
                          <span className="kt-cmd-option-shortcut">
                            {item.shortcut}
                          </span>
                        )}
                        <span
                          className="kt-cmd-option-enter"
                          aria-hidden="true"
                        >
                          <kbd>↵</kbd>
                        </span>
                      </div>
                    ))}
                  </div>
                );
              })
            )}
          </div>
          {showFooter && (
            <div className="kt-cmd-footer">
              <div className="kt-cmd-keys">
                <span className="kt-cmd-key">
                  <kbd>↑</kbd>
                  <kbd>↓</kbd>
                  Navigate
                </span>
                <span className="kt-cmd-key">
                  <kbd>↵</kbd>
                  Open
                </span>
                <span className="kt-cmd-key">
                  <kbd>Esc</kbd>
                  Close
                </span>
              </div>
              <span className="kt-cmd-count">
                {footerNote ?? `${results.length} of ${items.length} commands`}
              </span>
            </div>
          )}
        </>
      )}
    </dialog>
  );
}

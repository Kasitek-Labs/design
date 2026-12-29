import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import {
  Bell,
  Check,
  CheckCheck,
  CircleAlert,
  CircleCheck,
  Copy,
  Eye,
  EyeOff,
  Menu,
  Plus,
  RefreshCw,
  Settings2,
  Trash2,
  X,
} from "./icons.js";
import {
  ChevronsUpDown,
  CloudOff,
  Grip,
  PanelLeftClose,
  PanelLeftOpen,
  Server,
  WifiOff,
} from "lucide-react";
import { Button, IconButton, Input } from "./primitives.js";
import { useDesignRuntime } from "./provider.js";

const useIsoLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

function classes(...values: (string | false | null | undefined)[]) {
  return values.filter(Boolean).join(" ");
}

function useControllable<T>(
  controlled: T | undefined,
  initial: T,
  onChange?: (value: T) => void,
) {
  const [inner, setInner] = useState(initial);
  const value = controlled === undefined ? inner : controlled;
  const update = (next: T) => {
    if (controlled === undefined) setInner(next);
    onChange?.(next);
  };
  return [value, update] as const;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return parts
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function itemInitial(name: string) {
  return name.trim().charAt(0).toUpperCase() || "?";
}

function sanitizeId(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, "") || "kt";
}

interface ProviderLayer {
  mode?: string;
  accent?: string;
  density?: string;
  contrast?: string;
  motion?: string;
  tokens: Record<string, string>;
}

function sameTokens(a: Record<string, string>, b: Record<string, string>) {
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => a[key] === b[key])
  );
}

function readProviderLayer(anchor: HTMLElement | null): ProviderLayer {
  const provider = anchor?.closest<HTMLElement>(".kt-design");
  if (!provider) return { tokens: {} };
  const computed = getComputedStyle(provider);
  const tokens: Record<string, string> = {};
  for (const name of ["--kt-ui", "--kt-content", "--kt-code"]) {
    tokens[name] = computed.getPropertyValue(name).trim();
  }
  for (let index = 0; index < provider.style.length; index++) {
    const name = provider.style.item(index);
    if (name.startsWith("--kt-")) {
      tokens[name] = provider.style.getPropertyValue(name);
    }
  }
  return {
    mode: provider.dataset.mode,
    accent: provider.dataset.accent,
    density: provider.dataset.density,
    contrast: provider.dataset.contrast,
    motion: provider.dataset.motion,
    tokens,
  };
}

function layerStyle(
  layer: ProviderLayer,
  extra?: CSSProperties,
): CSSProperties {
  return { ...(layer.tokens as CSSProperties), ...extra };
}

/* -------------------------------------------------------------------------
 * Popover menu surface
 * Portals into the nearest .kt-design so tokens inherit, or becomes a
 * standalone .kt-design when no provider exists.
 * ---------------------------------------------------------------------- */

interface MenuSurfaceProps {
  id: string;
  label: string;
  open: boolean;
  onClose: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
  align?: "start" | "end";
  initialFocus?: RefObject<"first" | "last">;
  className?: string;
  children: (close: (returnFocus?: boolean) => void) => ReactNode;
}

function menuItems(menu: HTMLElement | null) {
  return menu
    ? Array.from(
        menu.querySelectorAll<HTMLElement>(
          "[data-kt-menu-item]:not(:disabled)",
        ),
      )
    : [];
}

function MenuSurface({
  id,
  label,
  open,
  onClose,
  triggerRef,
  align = "start",
  initialFocus,
  className,
  children,
}: MenuSurfaceProps) {
  const runtime = useDesignRuntime();
  const menuRef = useRef<HTMLDivElement>(null);
  const [layer, setLayer] = useState<ProviderLayer | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useIsoLayoutEffect(() => {
    if (!open) {
      setLayer(null);
      return;
    }
    const next = readProviderLayer(triggerRef.current);
    setLayer((previous) =>
      previous &&
      previous.mode === next.mode &&
      previous.accent === next.accent &&
      previous.density === next.density &&
      previous.contrast === next.contrast &&
      previous.motion === next.motion &&
      sameTokens(previous.tokens, next.tokens)
        ? previous
        : next,
    );
  }, [open, triggerRef]);

  const closeAndReturnRef = useRef<() => void>(() => {});
  closeAndReturnRef.current = () => {
    triggerRef.current?.focus({ preventScroll: true });
    closeRef.current();
  };

  useIsoLayoutEffect(() => {
    if (!open || !layer) return;
    const menu = menuRef.current;
    const trigger = triggerRef.current;
    if (!menu || !trigger) return;

    function place() {
      if (!menu || !trigger) return;
      const rect = trigger.getBoundingClientRect();
      const width = menu.offsetWidth;
      const height = menu.offsetHeight;
      const viewportWidth =
        document.documentElement.clientWidth || window.innerWidth;
      const viewportHeight = window.innerHeight;
      const margin = 8;
      let left = align === "end" ? rect.right - width : rect.left;
      left = Math.max(margin, Math.min(left, viewportWidth - width - margin));
      const below = rect.bottom + 6;
      const above = rect.top - height - 6;
      const fitsBelow = below + height <= viewportHeight - margin;
      let top = fitsBelow || below < margin ? below : above;
      top = Math.max(margin, Math.min(top, viewportHeight - height - margin));
      menu.style.left = Math.round(left) + "px";
      menu.style.top = Math.round(top) + "px";
    }

    place();
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => place())
        : null;
    observer?.observe(menu);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [align, layer, open, triggerRef]);

  useEffect(() => {
    if (!open || !layer) return;
    const menu = menuRef.current;
    if (!menu) return;
    const items = menuItems(menu);
    const target =
      initialFocus?.current === "last" ? items[items.length - 1] : items[0];
    (target ?? menu).focus({ preventScroll: true });

    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      if (menu?.contains(target) || triggerRef.current?.contains(target))
        return;
      closeRef.current();
    }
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
      closeAndReturnRef.current();
    }
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [initialFocus, layer, open, triggerRef]);

  if (!open || !layer) return null;

  const close = (returnFocus = true) => {
    if (returnFocus) triggerRef.current?.focus({ preventScroll: true });
    closeRef.current();
  };

  function onMenuKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === "Tab") {
      close(true);
      return;
    }
    const currentMenu = event.currentTarget;
    const items = menuItems(currentMenu);
    if (!items.length) return;
    const index = items.indexOf(document.activeElement as HTMLElement);
    let next = -1;
    if (event.key === "ArrowDown") {
      next = index < 0 ? 0 : (index + 1) % items.length;
    } else if (event.key === "ArrowUp") {
      next =
        index < 0
          ? items.length - 1
          : (index - 1 + items.length) % items.length;
    } else if (event.key === "Home") {
      next = 0;
    } else if (event.key === "End") {
      next = items.length - 1;
    } else {
      return;
    }
    event.preventDefault();
    items[next]?.focus();
  }

  return createPortal(
    <div
      ref={menuRef}
      id={id}
      role="menu"
      aria-label={label}
      tabIndex={-1}
      data-mode={layer.mode}
      data-accent={layer.accent}
      data-density={layer.density}
      data-contrast={layer.contrast}
      data-motion={layer.motion}
      style={layer.tokens as CSSProperties}
      className={classes("kt-design", "kt-menu", className)}
      onKeyDown={onMenuKeyDown}
    >
      {children(close)}
    </div>,
    runtime.portalContainer ?? document.body,
  );
}

interface MenuCheckProps {
  selected?: boolean;
}
function MenuCheck({ selected }: MenuCheckProps) {
  if (!selected) return null;
  return <Check className="kt-menu-check" aria-hidden="true" />;
}

/* -------------------------------------------------------------------------
 * AppShell
 * ---------------------------------------------------------------------- */

interface ShellContextValue {
  narrow: boolean;
  closeMobile: (restoreFocus?: boolean) => void;
}

const ShellContext = createContext<ShellContextValue | null>(null);

export interface AppShellProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "children"
> {
  sidebar: ReactNode;
  header?: ReactNode;
  children?: ReactNode;
  mobileOpen?: boolean;
  onMobileOpenChange?: (open: boolean) => void;
  layout?: "auto" | "wide" | "narrow";
  frame?: "contained" | "flush";
  contentClassName?: string;
  mainProps?: Omit<ComponentPropsWithoutRef<"main">, "children">;
  /**
   * Keyboard skip link rendered before the sidebar. Defaults to true.
   * Pass a label string or an object with a custom target id; false hides it.
   */
  skipLink?: boolean | string | { label?: string; targetId?: string };
}

export function AppShell({
  sidebar,
  header,
  children,
  mobileOpen,
  onMobileOpenChange,
  layout = "auto",
  frame = "contained",
  contentClassName,
  mainProps,
  skipLink = true,
  className,
  ...rest
}: AppShellProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const sidebarId = useId();
  const mainUid = useId();
  const mainId = mainProps?.id ?? `kt-main-${sanitizeId(mainUid)}`;
  const skipEnabled = skipLink !== false;
  const skipLabel =
    typeof skipLink === "string"
      ? skipLink
      : typeof skipLink === "object" && skipLink
        ? (skipLink.label ?? "Skip to main content")
        : "Skip to main content";
  const skipTarget =
    typeof skipLink === "object" && skipLink ? skipLink.targetId : undefined;
  const [measuredNarrow, setMeasuredNarrow] = useState(layout === "narrow");

  function onSkipClick(event: ReactMouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    const target =
      (skipTarget ? document.getElementById(skipTarget) : null) ??
      mainRef.current;
    if (!target) return;
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
    target.scrollIntoView?.({ block: "start" });
  }

  useIsoLayoutEffect(() => {
    if (layout !== "auto") return;
    const root = rootRef.current;
    if (!root) return;
    function update() {
      if (!root) return;
      const width = root.clientWidth;
      setMeasuredNarrow(width > 0 && width < 460);
    }
    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(root);
    return () => observer.disconnect();
  }, [layout]);

  const narrow =
    layout === "narrow" ? true : layout === "wide" ? false : measuredNarrow;

  const [innerOpen, setInnerOpen] = useState(false);
  const open = narrow && (mobileOpen ?? innerOpen);
  const openRef = useRef(open);
  openRef.current = open;
  const controlledOpenRef = useRef(mobileOpen);
  controlledOpenRef.current = mobileOpen;
  const onChangeRef = useRef(onMobileOpenChange);
  onChangeRef.current = onMobileOpenChange;
  const innerSetterRef = useRef(setInnerOpen);
  innerSetterRef.current = setInnerOpen;

  const closeMobile = useCallback((restoreFocus = true) => {
    if (restoreFocus) menuButtonRef.current?.focus({ preventScroll: true });
    if (controlledOpenRef.current === undefined && openRef.current) {
      innerSetterRef.current(false);
    }
    if (controlledOpenRef.current !== undefined || onChangeRef.current) {
      onChangeRef.current?.(false);
    }
  }, []);

  const closeMobileRef = useRef(closeMobile);
  closeMobileRef.current = closeMobile;

  useEffect(() => {
    if (narrow) return;
    if (innerOpen) setInnerOpen(false);
    if (mobileOpen) onMobileOpenChange?.(false);
  }, [narrow, mobileOpen, innerOpen, onMobileOpenChange]);

  useEffect(() => {
    if (!narrow || !open) return;
    const wrapper = sidebarRef.current;
    if (!wrapper) return;
    const focusableSelector =
      'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';
    function focusable() {
      if (!wrapper) return [];
      return Array.from(
        wrapper.querySelectorAll<HTMLElement>(focusableSelector),
      ).filter((element) => element.getClientRects().length > 0);
    }
    const first = focusable()[0];
    (first ?? wrapper).focus({ preventScroll: true });

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        const target = event.target;
        if (
          target instanceof Element &&
          target !== document.body &&
          !wrapper?.contains(target)
        ) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        closeMobileRef.current(true);
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (!items.length) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      const active = document.activeElement;
      if (
        active &&
        active !== document.body &&
        active !== wrapper &&
        !wrapper?.contains(active)
      ) {
        return;
      }
      if (
        event.shiftKey &&
        (active === firstItem || !wrapper?.contains(active))
      ) {
        event.preventDefault();
        lastItem.focus();
      } else if (
        !event.shiftKey &&
        (active === lastItem || !wrapper?.contains(active))
      ) {
        event.preventDefault();
        firstItem.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [narrow, open]);

  const context = useMemo<ShellContextValue>(
    () => ({
      narrow,
      closeMobile: (restoreFocus = true) =>
        closeMobileRef.current(restoreFocus),
    }),
    [narrow],
  );

  const toggleDrawer = () => {
    if (open) closeMobile(false);
    else if (mobileOpen === undefined) {
      setInnerOpen(true);
      onMobileOpenChange?.(true);
    } else {
      onMobileOpenChange?.(true);
    }
  };

  return (
    <ShellContext.Provider value={context}>
      <div
        {...rest}
        ref={rootRef}
        className={classes("kt-app", className)}
        data-kt-layout={narrow ? "narrow" : "wide"}
        data-kt-drawer={open ? "open" : "closed"}
        data-kt-frame={frame}
      >
        {skipEnabled && (
          <a
            className="kt-skip-link"
            href={`#${skipTarget ?? mainId}`}
            onClick={onSkipClick}
          >
            {skipLabel}
          </a>
        )}
        <div
          ref={sidebarRef}
          id={sidebarId}
          className="kt-app-sidebar"
          tabIndex={-1}
        >
          {sidebar}
        </div>
        {narrow && open && (
          <div
            className="kt-app-scrim"
            aria-hidden="true"
            onClick={() => closeMobile(true)}
          />
        )}
        <div className="kt-app-main">
          {(header !== undefined || narrow) && (
            <header className="kt-app-header">
              {narrow && (
                <button
                  ref={menuButtonRef}
                  type="button"
                  className="kt-btn kt-ghost kt-icon kt-app-menu"
                  aria-label={open ? "Close navigation" : "Open navigation"}
                  title={open ? "Close navigation" : "Open navigation"}
                  aria-expanded={open}
                  aria-controls={sidebarId}
                  onClick={toggleDrawer}
                >
                  {open ? <X /> : <Menu />}
                </button>
              )}
              {header !== undefined && (
                <div className="kt-app-header-content">{header}</div>
              )}
            </header>
          )}
          <main
            {...mainProps}
            ref={mainRef}
            id={mainId}
            tabIndex={
              skipEnabled ? (mainProps?.tabIndex ?? -1) : mainProps?.tabIndex
            }
            className={classes("kt-app-content", contentClassName)}
          >
            {children}
          </main>
        </div>
      </div>
    </ShellContext.Provider>
  );
}

/* -------------------------------------------------------------------------
 * Sidebar
 * ---------------------------------------------------------------------- */

export interface SidebarItem {
  id: string;
  label: string;
  icon?: ReactNode;
  badge?: ReactNode;
  href?: string;
  disabled?: boolean;
}

export interface SidebarSection {
  label?: string;
  items: readonly SidebarItem[];
}

export interface SidebarProps extends Omit<
  ComponentPropsWithoutRef<"aside">,
  "children"
> {
  header?: ReactNode;
  search?: ReactNode;
  sections: readonly SidebarSection[];
  activeId?: string;
  onNavigate?: (id: string, item: SidebarItem) => void;
  footer?: ReactNode;
  children?: ReactNode;
  collapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  label?: string;
  navigationLabel?: string;
  collapseLabel?: string;
  expandLabel?: string;
  closeLabel?: string;
}

export function Sidebar({
  header,
  search,
  sections,
  activeId,
  onNavigate,
  footer,
  children,
  collapsed = false,
  onCollapsedChange,
  label = "Sidebar",
  navigationLabel = "Primary navigation",
  collapseLabel = "Collapse sidebar",
  expandLabel = "Expand sidebar",
  closeLabel = "Close sidebar",
  className,
  ...rest
}: SidebarProps) {
  const shell = useContext(ShellContext);
  const narrow = shell?.narrow ?? false;
  const effectiveCollapsed = collapsed && !narrow;

  function navigate(item: SidebarItem) {
    if (item.disabled) return;
    onNavigate?.(item.id, item);
    if (narrow) shell?.closeMobile(true);
  }

  return (
    <aside
      {...rest}
      className={classes("kt-sidebar", className)}
      data-collapsed={effectiveCollapsed ? "true" : "false"}
      aria-label={label}
    >
      {(header || onCollapsedChange || narrow) && (
        <div className="kt-sidebar-head">
          {header && <div className="kt-sidebar-brand">{header}</div>}
          {narrow ? (
            <button
              type="button"
              className="kt-btn kt-ghost kt-icon kt-sidebar-close"
              aria-label={closeLabel}
              title={closeLabel}
              onClick={() => shell?.closeMobile(true)}
            >
              <X />
            </button>
          ) : onCollapsedChange ? (
            <button
              type="button"
              className="kt-btn kt-ghost kt-icon kt-sidebar-toggle"
              aria-label={effectiveCollapsed ? expandLabel : collapseLabel}
              title={effectiveCollapsed ? expandLabel : collapseLabel}
              aria-expanded={!effectiveCollapsed}
              onClick={() => onCollapsedChange(!collapsed)}
            >
              {effectiveCollapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            </button>
          ) : null}
        </div>
      )}
      {search && <div className="kt-sidebar-search">{search}</div>}
      <nav className="kt-sidebar-nav" aria-label={navigationLabel}>
        {sections.map((section, sectionIndex) => (
          <div
            className="kt-nav-section"
            key={section.label ?? `section-${sectionIndex}`}
          >
            {section.label && (
              <div className="kt-nav-label">{section.label}</div>
            )}
            <ul className="kt-nav-list">
              {section.items.map((item) => {
                const current = activeId === item.id;
                const content = (
                  <>
                    {item.icon && (
                      <span className="kt-nav-icon" aria-hidden="true">
                        {item.icon}
                      </span>
                    )}
                    <span className="kt-nav-text">{item.label}</span>
                    {item.badge != null && (
                      <span className="kt-nav-badge">{item.badge}</span>
                    )}
                  </>
                );
                return (
                  <li key={item.id}>
                    {item.href && !item.disabled ? (
                      <a
                        href={item.href}
                        className="kt-nav-item"
                        aria-current={current ? "page" : undefined}
                        title={effectiveCollapsed ? item.label : undefined}
                        onClick={() => navigate(item)}
                      >
                        {content}
                      </a>
                    ) : (
                      <button
                        type="button"
                        className="kt-nav-item"
                        aria-current={current ? "page" : undefined}
                        title={effectiveCollapsed ? item.label : undefined}
                        disabled={item.disabled}
                        onClick={() => navigate(item)}
                      >
                        {content}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      {children}
      {footer && <div className="kt-sidebar-footer">{footer}</div>}
    </aside>
  );
}

/* -------------------------------------------------------------------------
 * WorkspaceSwitcher
 * ---------------------------------------------------------------------- */

export interface WorkspaceOption {
  id: string;
  name: string;
  icon?: ReactNode;
  description?: string;
}

export interface WorkspaceSwitcherProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "onChange"
> {
  workspaces: readonly WorkspaceOption[];
  value: string;
  onChange: (id: string) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  label?: string;
  menuLabel?: string;
  createLabel?: string;
  onCreate?: () => void;
  align?: "start" | "end";
  disabled?: boolean;
}

export function WorkspaceSwitcher({
  workspaces,
  value,
  onChange,
  open: openProp,
  onOpenChange,
  label = "Switch workspace",
  menuLabel = "Workspaces",
  createLabel = "New workspace",
  onCreate,
  align = "start",
  disabled = false,
  className,
  ...rest
}: WorkspaceSwitcherProps) {
  const [open, setOpen] = useControllable(openProp, false, onOpenChange);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const focusRef = useRef<"first" | "last">("first");
  const menuId = useId();
  const current =
    workspaces.find((workspace) => workspace.id === value) ?? workspaces[0];
  const name = current?.name ?? "No workspace";
  const unavailable = disabled || (!workspaces.length && !onCreate);

  return (
    <div {...rest} className={classes("kt-switcher-wrap", className)}>
      <button
        ref={triggerRef}
        type="button"
        className="kt-switcher kt-workspace-trigger"
        disabled={unavailable}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`${label}: ${name}`}
        title={`${label}: ${name}`}
        onClick={() => {
          focusRef.current = "first";
          setOpen(!open);
        }}
        onKeyDown={(event) => {
          if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault();
            focusRef.current = event.key === "ArrowUp" ? "last" : "first";
            setOpen(true);
          }
        }}
      >
        <span className="kt-switcher-mark" aria-hidden="true">
          {current?.icon ?? (
            <span className="kt-initial">{itemInitial(name)}</span>
          )}
        </span>
        <span className="kt-switcher-name">{name}</span>
        <ChevronsUpDown className="kt-switcher-chevron" aria-hidden="true" />
      </button>
      <MenuSurface
        id={menuId}
        label={menuLabel}
        open={open}
        onClose={() => {
          focusRef.current = "first";
          setOpen(false);
        }}
        triggerRef={triggerRef}
        align={align}
        initialFocus={focusRef}
      >
        {(close) => (
          <>
            <div className="kt-menu-label" role="presentation">
              {menuLabel}
            </div>
            {workspaces.map((workspace) => {
              const selected = workspace.id === value;
              return (
                <button
                  key={workspace.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  data-kt-menu-item=""
                  className="kt-menu-item"
                  onClick={() => {
                    close(true);
                    if (!selected) onChange(workspace.id);
                  }}
                >
                  <span className="kt-menu-icon" aria-hidden="true">
                    {workspace.icon ?? (
                      <span className="kt-initial">
                        {itemInitial(workspace.name)}
                      </span>
                    )}
                  </span>
                  <span className="kt-menu-text">
                    <span className="kt-menu-title">{workspace.name}</span>
                    {workspace.description && (
                      <span className="kt-menu-desc">
                        {workspace.description}
                      </span>
                    )}
                  </span>
                  <MenuCheck selected={selected} />
                </button>
              );
            })}
            {!workspaces.length && !onCreate && (
              <div className="kt-menu-empty" role="presentation">
                No workspaces available
              </div>
            )}
            {onCreate && (
              <>
                <div className="kt-menu-separator" role="separator" />
                <button
                  type="button"
                  role="menuitem"
                  data-kt-menu-item=""
                  className="kt-menu-item"
                  onClick={() => {
                    close(true);
                    onCreate();
                  }}
                >
                  <span className="kt-menu-icon" aria-hidden="true">
                    <Plus />
                  </span>
                  <span className="kt-menu-text">
                    <span className="kt-menu-title">{createLabel}</span>
                  </span>
                </button>
              </>
            )}
          </>
        )}
      </MenuSurface>
    </div>
  );
}

/* -------------------------------------------------------------------------
 * ProductSwitcher
 * ---------------------------------------------------------------------- */

export interface ProductOption {
  id: string;
  name: string;
  description?: string;
  icon?: ReactNode;
  disabled?: boolean;
}

export interface ProductSwitcherProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "onChange"
> {
  products: readonly ProductOption[];
  value?: string;
  onChange?: (id: string) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  label?: string;
  menuLabel?: string;
  align?: "start" | "end";
  iconOnly?: boolean;
  disabled?: boolean;
}

export function ProductSwitcher({
  products,
  value,
  onChange,
  open: openProp,
  onOpenChange,
  label = "Switch product",
  menuLabel = "Products",
  align = "start",
  iconOnly = false,
  disabled = false,
  className,
  ...rest
}: ProductSwitcherProps) {
  const [open, setOpen] = useControllable(openProp, false, onOpenChange);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const focusRef = useRef<"first" | "last">("first");
  const menuId = useId();
  const active = products.find((product) => product.id === value);

  return (
    <div
      {...rest}
      className={classes(
        "kt-switcher-wrap",
        iconOnly && "kt-switcher-wrap-icon",
        className,
      )}
    >
      <button
        ref={triggerRef}
        type="button"
        className={
          iconOnly
            ? "kt-btn kt-ghost kt-icon kt-product-icon-trigger"
            : "kt-switcher kt-product-trigger"
        }
        disabled={disabled || !products.length}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={
          iconOnly ? label : active ? `${label}: ${active.name}` : label
        }
        title={iconOnly ? label : active ? `${label}: ${active.name}` : label}
        onClick={() => {
          focusRef.current = "first";
          setOpen(!open);
        }}
        onKeyDown={(event) => {
          if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault();
            focusRef.current = event.key === "ArrowUp" ? "last" : "first";
            setOpen(true);
          }
        }}
      >
        {iconOnly ? (
          <Grip aria-hidden="true" />
        ) : (
          <>
            <span className="kt-switcher-mark" aria-hidden="true">
              {active?.icon ?? (
                <span className="kt-initial">
                  {itemInitial(active?.name ?? "Products")}
                </span>
              )}
            </span>
            <span className="kt-switcher-name">
              {active?.name ?? menuLabel}
            </span>
            <ChevronsUpDown
              className="kt-switcher-chevron"
              aria-hidden="true"
            />
          </>
        )}
      </button>
      <MenuSurface
        id={menuId}
        label={menuLabel}
        open={open}
        onClose={() => {
          focusRef.current = "first";
          setOpen(false);
        }}
        triggerRef={triggerRef}
        align={align}
        initialFocus={focusRef}
      >
        {(close) => (
          <>
            <div className="kt-menu-label" role="presentation">
              {menuLabel}
            </div>
            {products.map((product) => {
              const selected = product.id === active?.id;
              const itemRoleProps =
                value === undefined
                  ? ({ role: "menuitem" } as const)
                  : ({
                      role: "menuitemradio",
                      "aria-checked": selected,
                    } as const);
              return (
                <button
                  key={product.id}
                  type="button"
                  {...itemRoleProps}
                  data-kt-menu-item=""
                  className="kt-menu-item"
                  disabled={product.disabled}
                  onClick={() => {
                    close(true);
                    if (!selected) onChange?.(product.id);
                  }}
                >
                  <span className="kt-menu-icon" aria-hidden="true">
                    {product.icon ?? (
                      <span className="kt-initial">
                        {itemInitial(product.name)}
                      </span>
                    )}
                  </span>
                  <span className="kt-menu-text">
                    <span className="kt-menu-title">{product.name}</span>
                    {product.description && (
                      <span className="kt-menu-desc">
                        {product.description}
                      </span>
                    )}
                  </span>
                  <MenuCheck selected={selected} />
                </button>
              );
            })}
            {!products.length && (
              <div className="kt-menu-empty" role="presentation">
                No products available
              </div>
            )}
          </>
        )}
      </MenuSurface>
    </div>
  );
}

/* -------------------------------------------------------------------------
 * AccountMenu
 * ---------------------------------------------------------------------- */

export interface AccountUser {
  name: string;
  email?: string;
  initials?: string;
  role?: string;
  avatarUrl?: string | null;
}

export interface AccountMenuItem {
  id: string;
  label: string;
  icon?: ReactNode;
  description?: string;
  tone?: "default" | "danger";
  disabled?: boolean;
  separatorBefore?: boolean;
}

export interface AccountMenuProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "children"
> {
  user: AccountUser;
  items?: readonly AccountMenuItem[];
  onAction?: (id: string) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  label?: string;
  triggerLabel?: string;
  triggerVariant?: "compact" | "detailed" | "avatar";
  align?: "start" | "end";
}

function safeAvatarUrl(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const src = value.trim();
  if (!src || src.includes("\\") || src.startsWith("//")) return undefined;
  if (src.startsWith("/")) return src;
  if (/^https?:\/\//i.test(src)) return src;
  if (/^data:image\/(?:png|jpe?g|gif|webp|avif);/i.test(src)) return src;
  if (/^blob:/i.test(src)) return src;
  return undefined;
}

function AccountAvatar({
  src,
  fallback,
  className,
}: {
  src?: string;
  fallback: string;
  className: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <span className={className} aria-hidden="true">
      {src && !failed ? (
        <img
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          className="kt-account-avatar-img"
          onError={() => setFailed(true)}
        />
      ) : (
        fallback
      )}
    </span>
  );
}

export function AccountMenu({
  user,
  items = [],
  onAction,
  open: openProp,
  onOpenChange,
  label = "Account menu",
  triggerLabel,
  triggerVariant = "compact",
  align = "start",
  className,
  ...rest
}: AccountMenuProps) {
  const [open, setOpen] = useControllable(openProp, false, onOpenChange);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const focusRef = useRef<"first" | "last">("first");
  const menuId = useId();
  const avatar = user.initials ?? initials(user.name);
  const avatarSrc = safeAvatarUrl(user.avatarUrl);
  const accessibleTriggerLabel = triggerLabel ?? `${label}: ${user.name}`;
  const detail = user.email ?? user.role;

  return (
    <div {...rest} className={classes("kt-account-wrap", className)}>
      <button
        ref={triggerRef}
        type="button"
        className="kt-account-trigger"
        data-variant={triggerVariant}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={accessibleTriggerLabel}
        title={accessibleTriggerLabel}
        onClick={() => {
          focusRef.current = "first";
          setOpen(!open);
        }}
        onKeyDown={(event) => {
          if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault();
            focusRef.current = event.key === "ArrowUp" ? "last" : "first";
            setOpen(true);
          }
        }}
      >
        <AccountAvatar
          src={avatarSrc}
          fallback={avatar}
          className="kt-account-avatar"
        />
        {triggerVariant === "detailed" ? (
          <>
            <span className="kt-account-meta">
              <span className="kt-account-name">{user.name}</span>
              {detail && <span className="kt-account-detail">{detail}</span>}
            </span>
            <ChevronsUpDown className="kt-switcher-chevron" aria-hidden="true" />
          </>
        ) : triggerVariant === "compact" ? (
          <>
            <span className="kt-account-name">{user.name}</span>
            <ChevronsUpDown className="kt-switcher-chevron" aria-hidden="true" />
          </>
        ) : null}
      </button>
      <MenuSurface
        id={menuId}
        label={label}
        open={open}
        onClose={() => {
          focusRef.current = "first";
          setOpen(false);
        }}
        triggerRef={triggerRef}
        align={align}
        initialFocus={focusRef}
        className="kt-account-menu"
      >
        {(close) => (
          <>
            <div className="kt-menu-account" role="presentation">
              <AccountAvatar
                src={avatarSrc}
                fallback={avatar}
                className="kt-menu-account-avatar"
              />
              <span className="kt-menu-account-meta">
                <span className="kt-menu-account-name">{user.name}</span>
                {(user.email || user.role) && (
                  <span className="kt-menu-account-email">
                    {[user.role, user.email].filter(Boolean).join(" · ")}
                  </span>
                )}
              </span>
            </div>
            {items.length > 0 && (
              <div className="kt-menu-separator" role="separator" />
            )}
            {items.map((item) => (
              <Fragment key={item.id}>
                {item.separatorBefore && (
                  <div className="kt-menu-separator" role="separator" />
                )}
                <button
                  type="button"
                  role="menuitem"
                  data-kt-menu-item=""
                  className="kt-menu-item"
                  data-tone={item.tone === "danger" ? "danger" : undefined}
                  disabled={item.disabled}
                  onClick={() => {
                    close(true);
                    onAction?.(item.id);
                  }}
                >
                  {item.icon && (
                    <span className="kt-menu-icon" aria-hidden="true">
                      {item.icon}
                    </span>
                  )}
                  <span className="kt-menu-text">
                    <span className="kt-menu-title">{item.label}</span>
                    {item.description && (
                      <span className="kt-menu-desc">{item.description}</span>
                    )}
                  </span>
                </button>
              </Fragment>
            ))}
          </>
        )}
      </MenuSurface>
    </div>
  );
}

/* -------------------------------------------------------------------------
 * ServerSwitcher
 * ---------------------------------------------------------------------- */

export type ServerStatus = "online" | "offline" | "connecting" | "error";

export interface ServerOption {
  id: string;
  name: string;
  status?: ServerStatus;
  description?: string;
  disabled?: boolean;
}

export interface ServerSwitcherProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "onChange"
> {
  servers: readonly ServerOption[];
  value: string;
  onChange: (id: string) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onManage?: () => void;
  manageLabel?: string;
  label?: string;
  menuLabel?: string;
  align?: "start" | "end";
  disabled?: boolean;
}

function serverStatus(status: ServerStatus | undefined): ServerStatus {
  return status ?? "offline";
}

function serverStatusText(status: ServerStatus) {
  if (status === "error") return "unavailable";
  return status;
}

export function ServerSwitcher({
  servers,
  value,
  onChange,
  open: openProp,
  onOpenChange,
  onManage,
  manageLabel = "Manage servers",
  label = "Switch server",
  menuLabel = "Servers",
  align = "start",
  disabled = false,
  className,
  ...rest
}: ServerSwitcherProps) {
  const [open, setOpen] = useControllable(openProp, false, onOpenChange);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const focusRef = useRef<"first" | "last">("first");
  const menuId = useId();
  const current = servers.find((server) => server.id === value) ?? servers[0];
  const currentStatus = serverStatus(current?.status);
  const currentName = current?.name ?? "No server";
  const currentStatusText = serverStatusText(currentStatus);

  return (
    <div {...rest} className={classes("kt-switcher-wrap", className)}>
      <button
        ref={triggerRef}
        type="button"
        className="kt-switcher kt-server-trigger"
        disabled={disabled || !servers.length}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`${label}: ${currentName} (${currentStatusText})`}
        title={`${label}: ${currentName} (${currentStatusText})`}
        onClick={() => {
          focusRef.current = "first";
          setOpen(!open);
        }}
        onKeyDown={(event) => {
          if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault();
            focusRef.current = event.key === "ArrowUp" ? "last" : "first";
            setOpen(true);
          }
        }}
      >
        <span className="kt-switcher-mark" aria-hidden="true">
          <Server />
        </span>
        <span className="kt-switcher-name">{currentName}</span>
        <span
          className="kt-status-dot"
          data-status={currentStatus}
          aria-hidden="true"
        />
        <ChevronsUpDown className="kt-switcher-chevron" aria-hidden="true" />
      </button>
      <MenuSurface
        id={menuId}
        label={menuLabel}
        open={open}
        onClose={() => {
          focusRef.current = "first";
          setOpen(false);
        }}
        triggerRef={triggerRef}
        align={align}
        initialFocus={focusRef}
      >
        {(close) => (
          <>
            <div className="kt-menu-label" role="presentation">
              {menuLabel}
            </div>
            {servers.map((server) => {
              const status = serverStatus(server.status);
              const selected = server.id === current?.id;
              return (
                <button
                  key={server.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  data-kt-menu-item=""
                  className="kt-menu-item"
                  disabled={server.disabled}
                  onClick={() => {
                    close(true);
                    if (!selected) onChange(server.id);
                  }}
                >
                  <span className="kt-menu-icon" aria-hidden="true">
                    <span className="kt-status-dot" data-status={status} />
                  </span>
                  <span className="kt-menu-text">
                    <span className="kt-menu-title">{server.name}</span>
                    <span className="kt-menu-desc">
                      {serverStatusText(status)}
                      {server.description ? ` · ${server.description}` : ""}
                    </span>
                  </span>
                  <MenuCheck selected={selected} />
                </button>
              );
            })}
            {!servers.length && (
              <div className="kt-menu-empty" role="presentation">
                No servers available
              </div>
            )}
            {onManage && (
              <>
                <div className="kt-menu-separator" role="separator" />
                <button
                  type="button"
                  role="menuitem"
                  data-kt-menu-item=""
                  className="kt-menu-item"
                  onClick={() => {
                    close(true);
                    onManage();
                  }}
                >
                  <span className="kt-menu-icon" aria-hidden="true">
                    <Settings2 />
                  </span>
                  <span className="kt-menu-text">
                    <span className="kt-menu-title">{manageLabel}</span>
                  </span>
                </button>
              </>
            )}
          </>
        )}
      </MenuSurface>
    </div>
  );
}

/* -------------------------------------------------------------------------
 * SettingsLayout
 * ---------------------------------------------------------------------- */

export interface SettingsTab {
  id: string;
  label: string;
  icon?: ReactNode;
  content: ReactNode;
  disabled?: boolean;
}

export interface SettingsLayoutProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "onChange" | "title"
> {
  tabs: readonly SettingsTab[];
  activeTab?: string;
  onTabChange?: (id: string) => void;
  defaultTab?: string;
  label?: string;
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  panelClassName?: string;
}

export function SettingsLayout({
  tabs,
  activeTab,
  onTabChange,
  defaultTab,
  label = "Settings sections",
  title,
  description,
  actions,
  panelClassName,
  className,
  ...rest
}: SettingsLayoutProps) {
  const baseId = useId();
  const firstEnabled = tabs.find((tab) => !tab.disabled);
  const [innerTab, setInnerTab] = useState(
    defaultTab ?? firstEnabled?.id ?? tabs[0]?.id ?? "",
  );
  const requested = activeTab ?? innerTab;
  const active =
    tabs.find((tab) => tab.id === requested && !tab.disabled) ?? firstEnabled;
  const activeId = active?.id;
  const tabRefs = useRef(new Map<string, HTMLButtonElement>());

  const tabId = (id: string) => `${baseId}-tab-${id}`;
  const panelId = (id: string) => `${baseId}-panel-${id}`;

  function select(id: string) {
    if (tabs.find((tab) => tab.id === id)?.disabled) return;
    if (activeTab === undefined) setInnerTab(id);
    onTabChange?.(id);
  }

  function moveFocus(fromIndex: number, step: 1 | -1 | "first" | "last") {
    if (!tabs.length) return;
    const enabled = tabs
      .map((tab, index) => ({ tab, index }))
      .filter(({ tab }) => !tab.disabled);
    if (!enabled.length) return;
    let next: { tab: SettingsTab; index: number } | undefined;
    if (step === "first") next = enabled[0];
    else if (step === "last") next = enabled[enabled.length - 1];
    else {
      const position = enabled.findIndex(({ index }) => index === fromIndex);
      next = enabled[(position + step + enabled.length) % enabled.length];
    }
    if (!next) return;
    select(next.tab.id);
    tabRefs.current.get(next.tab.id)?.focus();
  }

  function onTabKeyDown(
    event: ReactKeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      moveFocus(index, 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      moveFocus(index, -1);
    } else if (event.key === "Home") {
      event.preventDefault();
      moveFocus(index, "first");
    } else if (event.key === "End") {
      event.preventDefault();
      moveFocus(index, "last");
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      select(tabs[index].id);
    }
  }

  return (
    <div {...rest} className={classes("kt-settings", className)}>
      {(title || description || actions) && (
        <div className="kt-settings-head">
          {(title || description) && (
            <div className="kt-settings-heading">
              {title && <h2>{title}</h2>}
              {description && <p>{description}</p>}
            </div>
          )}
          {actions && <div className="kt-settings-actions">{actions}</div>}
        </div>
      )}
      <div
        className="kt-settings-tabs"
        role="tablist"
        aria-label={label}
        aria-orientation="horizontal"
      >
        {tabs.map((tab, index) => {
          const selected = tab.id === activeId;
          return (
            <button
              key={tab.id}
              ref={(node) => {
                if (node) tabRefs.current.set(tab.id, node);
                else tabRefs.current.delete(tab.id);
              }}
              id={tabId(tab.id)}
              type="button"
              role="tab"
              className="kt-settings-tab"
              aria-selected={selected}
              aria-controls={panelId(tab.id)}
              tabIndex={selected ? 0 : -1}
              disabled={tab.disabled}
              onClick={() => select(tab.id)}
              onKeyDown={(event) => onTabKeyDown(event, index)}
            >
              {tab.icon && (
                <span className="kt-settings-tab-icon" aria-hidden="true">
                  {tab.icon}
                </span>
              )}
              {tab.label}
            </button>
          );
        })}
      </div>
      {active && (
        <section
          id={panelId(active.id)}
          role="tabpanel"
          aria-labelledby={tabId(active.id)}
          tabIndex={0}
          className={classes("kt-settings-panel", panelClassName)}
        >
          {active.content}
        </section>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------
 * ContextMenu
 * ---------------------------------------------------------------------- */

export interface ContextMenuItem {
  id: string;
  label: ReactNode;
  icon?: ReactNode;
  shortcut?: string;
  description?: ReactNode;
  tone?: "default" | "danger";
  disabled?: boolean;
  separatorBefore?: boolean;
}

export interface ContextMenuProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "children" | "onSelect"
> {
  items: readonly ContextMenuItem[];
  onSelect?: (id: string) => void;
  children: ReactNode;
  label?: string;
  disabled?: boolean;
}

export function ContextMenu({
  items,
  onSelect,
  children,
  label = "Context actions",
  disabled = false,
  className,
  onContextMenu,
  onKeyDown,
  ...rest
}: ContextMenuProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [layer, setLayer] = useState<ProviderLayer | null>(null);
  const [position, setPosition] = useState<{
    left: number;
    top: number;
  } | null>(null);
  const [open, setOpen] = useState(false);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const closeRef = useRef<(returnFocus?: boolean) => void>(() => {});

  function close(returnFocus = true) {
    if (returnFocus) {
      const target = returnFocusRef.current;
      if (target?.isConnected) target.focus({ preventScroll: true });
    }
    returnFocusRef.current = null;
    setOpen(false);
    setMenu(null);
    setLayer(null);
    setPosition(null);
  }
  closeRef.current = close;

  function openAt(x: number, y: number, returnTarget: HTMLElement | null) {
    if (disabled) return;
    returnFocusRef.current = returnTarget;
    setLayer(readProviderLayer(rootRef.current));
    setMenu({ x, y });
    setPosition({ left: Math.round(x), top: Math.round(y) });
    setOpen(true);
  }

  useIsoLayoutEffect(() => {
    if (!open || !menu) return;
    const element = menuRef.current;
    if (!element) return;
    function place() {
      if (!element || !menu) return;
      const width = element.offsetWidth;
      const height = element.offsetHeight;
      const viewportWidth =
        document.documentElement.clientWidth || window.innerWidth;
      const viewportHeight = window.innerHeight;
      const margin = 8;
      const left = Math.max(
        margin,
        Math.min(menu.x, viewportWidth - width - margin),
      );
      const top = Math.max(
        margin,
        Math.min(menu.y, viewportHeight - height - margin),
      );
      setPosition((previous) =>
        previous &&
        previous.left === Math.round(left) &&
        previous.top === Math.round(top)
          ? previous
          : { left: Math.round(left), top: Math.round(top) },
      );
    }
    place();
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => place())
        : null;
    observer?.observe(element);
    window.addEventListener("resize", place);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [open, menu]);

  useEffect(() => {
    if (!open || !layer) return;
    const menuElement = menuRef.current;
    if (!menuElement) return;
    const first = menuElement.querySelector<HTMLElement>(
      "[data-kt-menu-item]:not(:disabled)",
    );
    (first ?? menuElement).focus({ preventScroll: true });

    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      if (menuElement?.contains(target) || rootRef.current?.contains(target)) {
        return;
      }
      closeRef.current(false);
    }
    function onDocumentKeyDown(event: KeyboardEvent) {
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
      closeRef.current(true);
    }
    function onViewportResize() {
      closeRef.current(false);
    }
    function onViewportScroll(event: Event) {
      const target = event.target;
      if (target instanceof Node && menuElement?.contains(target)) return;
      closeRef.current(false);
    }
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onDocumentKeyDown, true);
    window.addEventListener("resize", onViewportResize);
    window.addEventListener("scroll", onViewportScroll, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onDocumentKeyDown, true);
      window.removeEventListener("resize", onViewportResize);
      window.removeEventListener("scroll", onViewportScroll, true);
    };
  }, [open, layer]);

  function focusTargetFromEvent(
    target: EventTarget | null,
  ): HTMLElement | null {
    if (target instanceof HTMLElement) {
      return (
        target.closest<HTMLElement>(
          "button, a[href], input, textarea, select, [tabindex]",
        ) ?? target
      );
    }
    return rootRef.current;
  }

  function handleContextMenu(event: ReactMouseEvent<HTMLDivElement>) {
    onContextMenu?.(event);
    if (event.defaultPrevented || disabled) return;
    event.preventDefault();
    const target = focusTargetFromEvent(event.target) ?? rootRef.current;
    const rect = target?.getBoundingClientRect();
    const keyboard = event.clientX === 0 && event.clientY === 0;
    const x = keyboard ? (rect?.left ?? 0) + 8 : event.clientX;
    const y = keyboard ? (rect?.bottom ?? 0) + 4 : event.clientY;
    openAt(x, y, target);
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    onKeyDown?.(event);
    if (event.defaultPrevented || disabled) return;
    if (
      event.key === "ContextMenu" ||
      (event.shiftKey && event.key === "F10")
    ) {
      event.preventDefault();
      const target = focusTargetFromEvent(event.target) ?? rootRef.current;
      const rect = target?.getBoundingClientRect();
      openAt((rect?.left ?? 0) + 8, (rect?.bottom ?? 0) + 4, target);
    }
  }

  function onMenuKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    if (event.key === "Tab") {
      close(true);
      return;
    }
    const menuElement = menuRef.current;
    const list = menuElement
      ? Array.from(
          menuElement.querySelectorAll<HTMLElement>(
            "[data-kt-menu-item]:not(:disabled)",
          ),
        )
      : [];
    if (!list.length) return;
    const index = list.indexOf(document.activeElement as HTMLElement);
    let next: number | null = null;
    if (event.key === "ArrowDown") {
      next = index < 0 ? 0 : (index + 1) % list.length;
    } else if (event.key === "ArrowUp") {
      next =
        index < 0 ? list.length - 1 : (index - 1 + list.length) % list.length;
    } else if (event.key === "Home") {
      next = 0;
    } else if (event.key === "End") {
      next = list.length - 1;
    }
    if (next === null) return;
    event.preventDefault();
    list[next]?.focus({ preventScroll: true });
  }

  return (
    <>
      <div
        {...rest}
        ref={rootRef}
        className={classes("kt-context-region", className)}
        onContextMenu={handleContextMenu}
        onKeyDown={handleKeyDown}
      >
        {children}
      </div>
      {open &&
        menu &&
        layer &&
        position &&
        createPortal(
          <div
            ref={menuRef}
            id={menuId}
            role="menu"
            aria-label={label}
            tabIndex={-1}
            data-mode={layer.mode}
            data-accent={layer.accent}
            data-density={layer.density}
            data-contrast={layer.contrast}
            data-motion={layer.motion}
            style={layerStyle(layer, {
              left: position.left,
              top: position.top,
            })}
            className="kt-design kt-menu kt-context-menu"
            onKeyDown={onMenuKeyDown}
            onContextMenu={(event) => event.preventDefault()}
          >
            {items.length === 0 ? (
              <div className="kt-menu-empty" role="presentation">
                No actions
              </div>
            ) : (
              items.map((item) => (
                <Fragment key={item.id}>
                  {item.separatorBefore && (
                    <div className="kt-menu-separator" role="separator" />
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    data-kt-menu-item=""
                    className="kt-menu-item"
                    data-tone={item.tone === "danger" ? "danger" : undefined}
                    disabled={item.disabled}
                    onClick={() => {
                      close(true);
                      onSelect?.(item.id);
                    }}
                  >
                    {item.icon && (
                      <span className="kt-menu-icon" aria-hidden="true">
                        {item.icon}
                      </span>
                    )}
                    <span className="kt-menu-text">
                      <span className="kt-menu-title">{item.label}</span>
                      {item.description && (
                        <span className="kt-menu-desc">{item.description}</span>
                      )}
                    </span>
                    {item.shortcut && (
                      <span className="kt-menu-shortcut">{item.shortcut}</span>
                    )}
                  </button>
                </Fragment>
              ))
            )}
          </div>,
          document.body,
        )}
    </>
  );
}

/* -------------------------------------------------------------------------
 * NotificationCentre
 * ---------------------------------------------------------------------- */

export interface NotificationItem {
  id: string;
  title: ReactNode;
  description?: ReactNode;
  time?: ReactNode;
  tone?: "info" | "success" | "warning" | "danger";
  icon?: ReactNode;
  read?: boolean;
  href?: string;
}

export interface NotificationCentreProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "onOpen" | "title"
> {
  notifications: readonly NotificationItem[];
  onRead?: (id: string) => void;
  onReadAll?: () => void;
  onDismiss?: (id: string) => void;
  onOpen?: (id: string) => void;
  dismissLabel?: (item: NotificationItem) => string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  label?: string;
  title?: ReactNode;
  emptyLabel?: string;
  markAllLabel?: string;
  closeLabel?: string;
  align?: "start" | "end";
  disabled?: boolean;
}

function notificationPlainTitle(item: NotificationItem): string {
  return typeof item.title === "string" || typeof item.title === "number"
    ? String(item.title)
    : "notification";
}

export function NotificationCentre({
  notifications,
  onRead,
  onReadAll,
  onDismiss,
  onOpen,
  dismissLabel,
  open: openProp,
  onOpenChange,
  label = "Notifications",
  title = "Notifications",
  emptyLabel = "You're all caught up.",
  markAllLabel = "Mark all read",
  closeLabel = "Close notifications",
  align = "end",
  disabled = false,
  className,
  ...rest
}: NotificationCentreProps) {
  const [open, setOpen] = useControllable(openProp, false, onOpenChange);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const [layer, setLayer] = useState<ProviderLayer | null>(null);
  const [position, setPosition] = useState<{
    left: number;
    top: number;
  } | null>(null);
  const restoreFocusRef = useRef(true);
  const closeRef = useRef<() => void>(() => {});
  const unread = notifications.filter((item) => !item.read).length;
  const accessibleLabel = unread > 0 ? `${label}, ${unread} unread` : label;

  useIsoLayoutEffect(() => {
    if (!open) {
      setLayer(null);
      setPosition(null);
      return;
    }
    setLayer(readProviderLayer(triggerRef.current));
  }, [open]);

  useIsoLayoutEffect(() => {
    if (!open || !layer) return;
    const panel = panelRef.current;
    const trigger = triggerRef.current;
    if (!panel || !trigger) return;
    function place() {
      if (!panel || !trigger) return;
      const rect = trigger.getBoundingClientRect();
      const width = panel.offsetWidth;
      const height = panel.offsetHeight;
      const viewportWidth =
        document.documentElement.clientWidth || window.innerWidth;
      const viewportHeight = window.innerHeight;
      const margin = 8;
      let left = align === "end" ? rect.right - width : rect.left;
      left = Math.max(margin, Math.min(left, viewportWidth - width - margin));
      let top = rect.bottom + 6;
      if (top + height > viewportHeight - margin) {
        const above = rect.top - height - 6;
        top =
          above >= margin
            ? above
            : Math.max(margin, viewportHeight - height - margin);
      }
      top = Math.max(margin, top);
      setPosition((previous) =>
        previous &&
        previous.left === Math.round(left) &&
        previous.top === Math.round(top)
          ? previous
          : { left: Math.round(left), top: Math.round(top) },
      );
    }
    place();
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => place())
        : null;
    observer?.observe(panel);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, layer, align]);

  closeRef.current = () => {
    restoreFocusRef.current = true;
    setOpen(false);
  };

  useEffect(() => {
    if (!open || !layer) return;
    const panel = panelRef.current;
    const trigger = triggerRef.current;
    if (!panel) return;
    const focusables = () =>
      Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.getClientRects().length > 0);
    const first = focusables()[0];
    (first ?? panel).focus({ preventScroll: true });

    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      if (panel?.contains(target) || trigger?.contains(target)) return;
      restoreFocusRef.current = false;
      closeRef.current();
    }
    function onDocumentKeyDown(event: KeyboardEvent) {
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
      restoreFocusRef.current = true;
      closeRef.current();
    }
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onDocumentKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onDocumentKeyDown, true);
      if (restoreFocusRef.current) {
        triggerRef.current?.focus({ preventScroll: true });
      }
      restoreFocusRef.current = true;
    };
  }, [open, layer]);

  useEffect(() => {
    if (!open || !layer) return;
    const panel = panelRef.current;
    if (!panel) return;
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      panel.contains(active) &&
      !active.matches(":disabled")
    ) {
      return;
    }
    const target = panel.querySelector<HTMLElement>(
      'button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
    );
    (target ?? panel).focus({ preventScroll: true });
  }, [open, layer, notifications]);

  function onPanelKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab") return;
    const panel = panelRef.current;
    if (!panel) return;
    const items = Array.from(
      panel.querySelectorAll<HTMLElement>(
        'button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((element) => element.getClientRects().length > 0);
    if (!items.length) {
      event.preventDefault();
      panel.focus({ preventScroll: true });
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey) {
      if (active === first || !panel.contains(active)) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      }
    } else if (active === last || !panel.contains(active)) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    }
  }

  function activate(item: NotificationItem) {
    if (!item.read) onRead?.(item.id);
    onOpen?.(item.id);
  }

  function toneIcon(item: NotificationItem) {
    if (item.icon) return item.icon;
    if (item.tone === "success") return <CircleCheck aria-hidden="true" />;
    if (item.tone === "warning" || item.tone === "danger") {
      return <CircleAlert aria-hidden="true" />;
    }
    return <Bell aria-hidden="true" />;
  }

  return (
    <div {...rest} className={classes("kt-notif", className)}>
      <button
        ref={triggerRef}
        type="button"
        className="kt-btn kt-ghost kt-icon kt-notif-trigger"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={accessibleLabel}
        title={accessibleLabel}
        disabled={disabled}
        onClick={() => {
          restoreFocusRef.current = true;
          setOpen(!open);
        }}
      >
        <Bell aria-hidden="true" />
        {unread > 0 && (
          <span className="kt-notif-badge" aria-hidden="true">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>
      {open &&
        layer &&
        createPortal(
          <div
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-label={label}
            aria-modal="false"
            tabIndex={-1}
            data-mode={layer.mode}
            data-accent={layer.accent}
            data-density={layer.density}
            data-contrast={layer.contrast}
            data-motion={layer.motion}
            style={layerStyle(layer, {
              left: position?.left ?? 0,
              top: position?.top ?? 0,
            })}
            className="kt-design kt-notif-panel"
            onKeyDown={onPanelKeyDown}
          >
            <header className="kt-notif-head">
              <div className="kt-notif-heading">
                <h2>{title}</h2>
                <span className="kt-notif-state">
                  {unread > 0
                    ? `${unread} unread`
                    : notifications.length
                      ? "All caught up"
                      : "No notifications"}
                </span>
              </div>
              <div className="kt-notif-actions">
                {onReadAll && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={unread === 0}
                    onClick={() => onReadAll()}
                  >
                    <CheckCheck aria-hidden="true" />
                    {markAllLabel}
                  </Button>
                )}
                <IconButton
                  size="sm"
                  label={closeLabel}
                  onClick={() => {
                    restoreFocusRef.current = true;
                    setOpen(false);
                  }}
                >
                  <X aria-hidden="true" />
                </IconButton>
              </div>
            </header>
            {notifications.length === 0 ? (
              <div className="kt-notif-empty" role="status">
                {emptyLabel}
              </div>
            ) : (
              <ul className="kt-notif-list">
                {notifications.map((item) => (
                  <li
                    key={item.id}
                    className="kt-notif-item"
                    data-read={item.read ? "true" : "false"}
                    data-tone={item.tone ?? "info"}
                  >
                    <span
                      className="kt-notif-item-icon"
                      data-tone={item.tone ?? "info"}
                      aria-hidden="true"
                    >
                      {toneIcon(item)}
                    </span>
                    <div className="kt-notif-item-body">
                      <span className="kt-sr">
                        {item.read ? "Read. " : "Unread. "}
                      </span>
                      {item.href ? (
                        <a
                          href={item.href}
                          className="kt-notif-item-title"
                          onClick={() => activate(item)}
                        >
                          {item.title}
                        </a>
                      ) : (
                        <button
                          type="button"
                          className="kt-notif-item-title"
                          onClick={() => activate(item)}
                        >
                          {item.title}
                        </button>
                      )}
                      {item.description && (
                        <p className="kt-notif-item-desc">{item.description}</p>
                      )}
                      {item.time && (
                        <span className="kt-notif-item-time">{item.time}</span>
                      )}
                    </div>
                    {!item.read && (
                      <span className="kt-notif-unread" aria-hidden="true" />
                    )}
                    {onDismiss && (
                      <IconButton
                        size="sm"
                        className="kt-notif-dismiss"
                        label={
                          dismissLabel
                            ? dismissLabel(item)
                            : `Dismiss ${notificationPlainTitle(item)}`
                        }
                        onClick={() => onDismiss(item.id)}
                      >
                        <Trash2 aria-hidden="true" />
                      </IconButton>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}

export const NotificationCenter = NotificationCentre;

/* -------------------------------------------------------------------------
 * ApiKeyField
 * ---------------------------------------------------------------------- */

export interface ApiKeyFieldProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "onChange" | "onCopy" | "title"
> {
  value: string;
  label?: string;
  hint?: string;
  error?: string;
  /** Overrides the default last-four masking display. */
  maskedValue?: string;
  defaultRevealed?: boolean;
  revealed?: boolean;
  onRevealedChange?: (revealed: boolean) => void;
  onCopy?: (value: string) => void;
  revealable?: boolean;
  copyable?: boolean;
  showLabel?: string;
  hideLabel?: string;
  copyLabel?: string;
  copiedLabel?: string;
  disabled?: boolean;
  inputId?: string;
}

function maskApiKey(value: string) {
  if (!value) return "";
  if (value.length <= 4) return "•".repeat(Math.max(4, value.length));
  const tail = value.slice(-4);
  const hidden = Math.max(4, Math.min(16, value.length - 4));
  return "•".repeat(hidden) + tail;
}

export function ApiKeyField({
  value,
  label = "API key",
  hint,
  error,
  maskedValue,
  defaultRevealed = false,
  revealed: revealedProp,
  onRevealedChange,
  onCopy,
  revealable = true,
  copyable = true,
  showLabel = "Reveal API key",
  hideLabel = "Hide API key",
  copyLabel = "Copy API key",
  copiedLabel = "Copied",
  disabled = false,
  inputId,
  className,
  ...rest
}: ApiKeyFieldProps) {
  const [isRevealed, setRevealed] = useControllable(
    revealedProp,
    defaultRevealed,
    onRevealedChange,
  );
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const uid = sanitizeId(useId());
  const controlId = inputId ?? `kt-apikey-${uid}`;
  const noteId = `${controlId}-note`;
  const note = error || hint;

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(id);
  }, [copied]);

  useEffect(() => {
    setCopied(false);
  }, [value]);

  async function copy() {
    if (!value) return;
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(value);
    } catch {
      const input = inputRef.current;
      if (input) {
        input.focus({ preventScroll: true });
        input.select();
      }
    }
    setCopied(true);
    onCopy?.(value);
  }

  return (
    <div {...rest} className={classes("kt-field", "kt-apikey", className)}>
      <label htmlFor={controlId}>{label}</label>
      <div className="kt-apikey-control">
        <Input
          ref={inputRef}
          id={controlId}
          type="text"
          readOnly
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          value={isRevealed ? value : (maskedValue ?? maskApiKey(value))}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? noteId : undefined}
        />
        {revealable && (
          <IconButton
            size="sm"
            label={isRevealed ? hideLabel : showLabel}
            title={isRevealed ? hideLabel : showLabel}
            aria-pressed={isRevealed}
            aria-controls={controlId}
            disabled={disabled}
            onClick={() => setRevealed(!isRevealed)}
          >
            {isRevealed ? (
              <EyeOff aria-hidden="true" />
            ) : (
              <Eye aria-hidden="true" />
            )}
          </IconButton>
        )}
        {copyable && (
          <IconButton
            size="sm"
            label={copied ? copiedLabel : copyLabel}
            title={copied ? copiedLabel : copyLabel}
            disabled={disabled || !value}
            onClick={copy}
          >
            {copied ? (
              <Check aria-hidden="true" />
            ) : (
              <Copy aria-hidden="true" />
            )}
          </IconButton>
        )}
      </div>
      {note && (
        <span
          id={noteId}
          role={error ? "alert" : undefined}
          className={error ? "kt-error" : "kt-muted"}
        >
          {note}
        </span>
      )}
      <span className="kt-sr" role="status">
        {copied ? "Copied to clipboard" : ""}
      </span>
    </div>
  );
}

/* -------------------------------------------------------------------------
 * OfflineState
 * ---------------------------------------------------------------------- */

export type OfflineStateStatus = "offline" | "disconnected" | "reconnecting";

export interface OfflineStateProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "title"
> {
  status?: OfflineStateStatus;
  title?: ReactNode;
  description?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  retrying?: boolean;
  compact?: boolean;
  headingLevel?: 2 | 3 | 4;
}

export function OfflineState({
  status = "offline",
  title,
  description,
  onRetry,
  retryLabel = "Try again",
  retrying = false,
  compact = false,
  headingLevel = 3,
  className,
  role = "status",
  ...rest
}: OfflineStateProps) {
  const defaultTitle =
    status === "disconnected"
      ? "Disconnected from the server"
      : status === "reconnecting"
        ? "Reconnecting…"
        : "You're offline";
  const defaultDescription =
    status === "disconnected"
      ? "The workspace is unreachable. Check the server address or try again."
      : status === "reconnecting"
        ? "Trying to reach the workspace. Your current view may be out of date."
        : "Check your connection. Changes are kept on this device until you reconnect.";
  const Heading = `h${headingLevel}` as "h2" | "h3" | "h4";
  const Icon =
    status === "disconnected"
      ? CloudOff
      : status === "reconnecting"
        ? RefreshCw
        : WifiOff;

  return (
    <div
      {...rest}
      role={role}
      aria-live="polite"
      className={classes("kt-offline", className)}
      data-status={status}
      data-compact={compact ? "true" : undefined}
    >
      <span className="kt-offline-icon" aria-hidden="true">
        <Icon
          className={status === "reconnecting" ? "kt-offline-spin" : undefined}
        />
      </span>
      <div className="kt-offline-copy">
        <Heading className="kt-offline-title">{title ?? defaultTitle}</Heading>
        <p className="kt-offline-desc">{description ?? defaultDescription}</p>
        {onRetry && (
          <div className="kt-offline-actions">
            <Button
              size="sm"
              variant="secondary"
              loading={retrying}
              disabled={retrying}
              onClick={onRetry}
            >
              {!retrying && <RefreshCw aria-hidden="true" />}
              {retryLabel}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------
 * useKeyboardShortcut
 * ---------------------------------------------------------------------- */

export type KeyboardShortcutSpec =
  | string
  | {
      key: string;
      ctrl?: boolean;
      meta?: boolean;
      alt?: boolean;
      shift?: boolean;
      mod?: boolean;
    };

export interface KeyboardShortcutOptions {
  enabled?: boolean;
  /** Ignore events originating from inputs, textareas, selects and editables. Defaults to true. */
  ignoreEditable?: boolean;
  /** Call preventDefault on a match. Defaults to true. */
  preventDefault?: boolean;
  stopPropagation?: boolean;
  /** Event target; defaults to window. */
  target?: EventTarget | null;
  /** Allow key repeat events. Defaults to true. */
  allowRepeat?: boolean;
}

interface ParsedKeyboardShortcut {
  key: string;
  ctrl: boolean;
  meta: boolean;
  alt: boolean;
  shift: boolean;
  mod: boolean;
}

function isMacPlatform() {
  if (typeof navigator === "undefined") return false;
  const platform = `${navigator.platform ?? ""} ${navigator.userAgent ?? ""}`;
  return /Mac|iPhone|iPad|iPod/i.test(platform);
}

function parseKeyboardShortcut(
  shortcut: KeyboardShortcutSpec,
): ParsedKeyboardShortcut {
  if (typeof shortcut !== "string") {
    return {
      key:
        shortcut.key === " "
          ? " "
          : shortcut.key.length === 1
            ? shortcut.key.toLowerCase()
            : shortcut.key,
      ctrl: Boolean(shortcut.ctrl),
      meta: Boolean(shortcut.meta),
      alt: Boolean(shortcut.alt),
      shift: Boolean(shortcut.shift),
      mod: Boolean(shortcut.mod),
    };
  }
  const rawTokens = shortcut.split("+").map((token) => token.trim());
  const tokens = rawTokens.filter(Boolean);
  let rawKey = tokens.pop() ?? "";
  if (!rawKey && shortcut.trim() === "+") rawKey = "+";
  let ctrl = false;
  let meta = false;
  let alt = false;
  let shift = false;
  let mod = false;
  for (const token of tokens) {
    const flag = token.toLowerCase();
    if (flag === "mod") mod = true;
    else if (flag === "ctrl" || flag === "control") ctrl = true;
    else if (flag === "meta" || flag === "cmd" || flag === "command")
      meta = true;
    else if (flag === "alt" || flag === "option" || flag === "opt") alt = true;
    else if (flag === "shift") shift = true;
  }
  const aliases: Record<string, string> = {
    space: " ",
    spacebar: " ",
    esc: "Escape",
    escape: "Escape",
    enter: "Enter",
    return: "Enter",
    tab: "Tab",
    up: "ArrowUp",
    down: "ArrowDown",
    left: "ArrowLeft",
    right: "ArrowRight",
    home: "Home",
    end: "End",
    pageup: "PageUp",
    pagedown: "PageDown",
    backspace: "Backspace",
    delete: "Delete",
    del: "Delete",
  };
  const lowerKey = rawKey.toLowerCase();
  const key = aliases[lowerKey] ?? (rawKey.length === 1 ? lowerKey : rawKey);
  return { key, ctrl, meta, alt, shift, mod };
}

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target.closest?.('[contenteditable="true"]')) return true;
  return ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

function matchesShortcut(event: KeyboardEvent, parsed: ParsedKeyboardShortcut) {
  const mac = isMacPlatform();
  const wantCtrl = parsed.ctrl || (parsed.mod && !mac);
  const wantMeta = parsed.meta || (parsed.mod && mac);
  if (
    event.ctrlKey !== wantCtrl ||
    event.metaKey !== wantMeta ||
    event.altKey !== parsed.alt
  ) {
    return false;
  }
  if (parsed.shift) {
    if (!event.shiftKey) return false;
  } else if (event.shiftKey && /^[a-z]$/.test(parsed.key)) {
    return false;
  }
  const eventKey = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  return eventKey === parsed.key;
}

/**
 * Registers a window/document/element keyboard shortcut for the lifetime of
 * the calling component and removes it on cleanup.
 */
export function useKeyboardShortcut(
  shortcut: KeyboardShortcutSpec,
  handler: (event: KeyboardEvent) => void,
  options: KeyboardShortcutOptions = {},
) {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;
  const serialized =
    typeof shortcut === "string" ? shortcut : JSON.stringify(shortcut);
  const {
    enabled = true,
    ignoreEditable = true,
    preventDefault = true,
    stopPropagation = false,
    target,
    allowRepeat = true,
  } = options;

  useEffect(() => {
    const eventTarget =
      target === undefined
        ? typeof window !== "undefined"
          ? window
          : null
        : target;
    if (!enabled || !eventTarget) return;
    const parsed = parseKeyboardShortcut(shortcut);
    function onKeyDown(event: Event) {
      const keyEvent = event as KeyboardEvent;
      if (keyEvent.defaultPrevented) return;
      if (!allowRepeat && keyEvent.repeat) return;
      if (ignoreEditable && isEditableTarget(keyEvent.target)) return;
      if (!matchesShortcut(keyEvent, parsed)) return;
      if (preventDefault) keyEvent.preventDefault();
      if (stopPropagation) keyEvent.stopPropagation();
      handlerRef.current(keyEvent);
    }
    eventTarget.addEventListener("keydown", onKeyDown);
    return () => eventTarget.removeEventListener("keydown", onKeyDown);
    // serialized captures shortcut identity without re-registering on object literals.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    serialized,
    enabled,
    ignoreEditable,
    preventDefault,
    stopPropagation,
    target,
    allowRepeat,
  ]);
}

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
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { Check, Menu, Plus, Settings2, X } from "./icons.js";
import {
  ChevronsUpDown,
  Grip,
  PanelLeftClose,
  PanelLeftOpen,
  Server,
} from "lucide-react";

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
  className,
  children,
}: MenuSurfaceProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [layer, setLayer] = useState<{
    mode?: string;
    accent?: string;
    density?: string;
    tokens: Record<string, string>;
  } | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useIsoLayoutEffect(() => {
    if (!open) {
      setLayer(null);
      return;
    }
    const trigger = triggerRef.current;
    const provider = trigger?.closest<HTMLElement>(".kt-design");
    if (!provider) {
      setLayer({ tokens: {} });
      return;
    }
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
    setLayer((previous) =>
      previous &&
      previous.mode === provider.dataset.mode &&
      previous.accent === provider.dataset.accent &&
      previous.density === provider.dataset.density &&
      previous.tokens["--kt-ui"] === tokens["--kt-ui"] &&
      previous.tokens["--kt-content"] === tokens["--kt-content"] &&
      previous.tokens["--kt-code"] === tokens["--kt-code"]
        ? previous
        : {
            mode: provider.dataset.mode,
            accent: provider.dataset.accent,
            density: provider.dataset.density,
            tokens,
          },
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
    const first = menuItems(menu)[0];
    (first ?? menu).focus({ preventScroll: true });

    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      if (menu?.contains(target) || triggerRef.current?.contains(target))
        return;
      closeRef.current();
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      closeAndReturnRef.current();
    }
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [layer, open, triggerRef]);

  if (!open || !layer) return null;

  const close = (returnFocus = true) => {
    if (returnFocus) triggerRef.current?.focus({ preventScroll: true });
    closeRef.current();
  };

  function onMenuKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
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
    } else if (event.key === "Tab") {
      close(true);
      return;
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
      style={layer.tokens as CSSProperties}
      className={classes("kt-design", "kt-menu", className)}
      onKeyDown={onMenuKeyDown}
    >
      {children(close)}
    </div>,
    document.body,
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
  className,
  ...rest
}: AppShellProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const sidebarId = useId();
  const [measuredNarrow, setMeasuredNarrow] = useState(layout === "narrow");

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
        onClick={() => setOpen(!open)}
        onKeyDown={(event) => {
          if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault();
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
        onClose={() => setOpen(false)}
        triggerRef={triggerRef}
        align={align}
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
        onClick={() => setOpen(!open)}
        onKeyDown={(event) => {
          if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault();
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
        onClose={() => setOpen(false)}
        triggerRef={triggerRef}
        align={align}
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
  align?: "start" | "end";
}

export function AccountMenu({
  user,
  items = [],
  onAction,
  open: openProp,
  onOpenChange,
  label = "Account menu",
  align = "start",
  className,
  ...rest
}: AccountMenuProps) {
  const [open, setOpen] = useControllable(openProp, false, onOpenChange);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const avatar = user.initials ?? initials(user.name);

  return (
    <div {...rest} className={classes("kt-account-wrap", className)}>
      <button
        ref={triggerRef}
        type="button"
        className="kt-account-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`${label}: ${user.name}`}
        title={`${label}: ${user.name}`}
        onClick={() => setOpen(!open)}
        onKeyDown={(event) => {
          if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span className="kt-account-avatar" aria-hidden="true">
          {avatar}
        </span>
        <span className="kt-account-name">{user.name}</span>
        <ChevronsUpDown className="kt-switcher-chevron" aria-hidden="true" />
      </button>
      <MenuSurface
        id={menuId}
        label={label}
        open={open}
        onClose={() => setOpen(false)}
        triggerRef={triggerRef}
        align={align}
      >
        {(close) => (
          <>
            <div className="kt-menu-account" role="presentation">
              <span className="kt-menu-account-avatar" aria-hidden="true">
                {avatar}
              </span>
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
        onClick={() => setOpen(!open)}
        onKeyDown={(event) => {
          if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault();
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
        onClose={() => setOpen(false)}
        triggerRef={triggerRef}
        align={align}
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
    tabs.find((tab) => tab.id === requested && !tab.disabled) ??
    firstEnabled ??
    tabs[0];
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

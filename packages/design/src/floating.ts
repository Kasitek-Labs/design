// Shared internal helpers for floating layers and modal dialogs.
// Not re-exported from the package entry point.
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type Ref,
  type RefObject,
} from "react";

export function classes(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

export function useUid(prefix: string) {
  return prefix + "-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null) {
  if (typeof ref === "function") ref(value);
  else if (ref && typeof ref === "object") {
    (ref as { current: T | null }).current = value;
  }
}

export function useMergedRef<T>(
  first: Ref<T> | undefined,
  second: RefObject<T | null>,
) {
  const firstRef = useRef(first);
  firstRef.current = first;
  return useCallback(
    (node: T | null) => {
      assignRef(firstRef.current, node);
      assignRef(second, node);
    },
    [second],
  );
}

export function composeEventHandlers<E extends { defaultPrevented: boolean }>(
  theirs: ((event: E) => void) | undefined,
  ours: (event: E) => void,
) {
  return (event: E) => {
    theirs?.(event);
    if (!event.defaultPrevented) ours(event);
  };
}

export function useControllableOpen(
  openProp: boolean | undefined,
  defaultOpen: boolean,
  onOpenChange?: (open: boolean) => void,
) {
  const [internal, setInternal] = useState(defaultOpen);
  const controlled = openProp !== undefined;
  const open = controlled ? openProp : internal;
  const changeRef = useRef(onOpenChange);
  changeRef.current = onOpenChange;
  const setOpen = useCallback(
    (next: boolean) => {
      if (!controlled) setInternal(next);
      changeRef.current?.(next);
    },
    [controlled],
  );
  return [open, setOpen] as const;
}

const FOCUSABLE_SELECTOR =
  'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"]),[contenteditable="true"]';

function isVisible(element: HTMLElement) {
  return (
    element.getClientRects().length > 0 &&
    getComputedStyle(element).visibility !== "hidden"
  );
}

export function getFocusable(root: HTMLElement) {
  return Array.from(
    root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter(
    (element) =>
      !element.hasAttribute("disabled") &&
      element.getAttribute("aria-hidden") !== "true" &&
      !element.closest("[inert]") &&
      isVisible(element),
  );
}

export function focusElement(element: HTMLElement | null | undefined) {
  if (!element || !document.contains(element) || !isVisible(element)) {
    return false;
  }
  element.focus({ preventScroll: true });
  return document.activeElement === element;
}

export function focusAdjacent(anchor: HTMLElement | null, backwards: boolean) {
  if (!anchor) return;
  const scope = anchor.closest<HTMLElement>("dialog[open]") ?? document;
  const items = Array.from(
    scope.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter(
    (element) =>
      !element.hasAttribute("disabled") &&
      !element.closest("[data-kt-floating]") &&
      !element.closest("[inert]") &&
      isVisible(element),
  );
  const index = items.indexOf(anchor);
  if (index < 0) {
    focusElement(anchor);
    return;
  }
  const next = items[index + (backwards ? -1 : 1)];
  if (!focusElement(next)) focusElement(anchor);
}

export function trapTabKey(
  event: ReactKeyboardEvent<HTMLElement>,
  container: HTMLElement,
) {
  const items = getFocusable(container);
  if (!items.length) {
    event.preventDefault();
    container.focus({ preventScroll: true });
    return;
  }
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (event.shiftKey) {
    if (active === first || !container.contains(active)) {
      event.preventDefault();
      last.focus({ preventScroll: true });
    }
  } else if (active === last || !container.contains(active)) {
    event.preventDefault();
    first.focus({ preventScroll: true });
  }
}

let scrollLockCount = 0;
let savedRootOverflow = "";

function lockPageScroll() {
  if (typeof document === "undefined") return () => {};
  if (scrollLockCount === 0) {
    savedRootOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
  }
  scrollLockCount += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    scrollLockCount = Math.max(0, scrollLockCount - 1);
    if (scrollLockCount === 0) {
      document.documentElement.style.overflow = savedRootOverflow;
    }
  };
}

export function useModalDialog(
  open: boolean,
  dialogRef: RefObject<HTMLDialogElement | null>,
  getInitialFocus: () => HTMLElement | null,
  returnFocus = true,
) {
  const previousFocus = useRef<HTMLElement | null>(null);
  const initialFocusRef = useRef(getInitialFocus);
  initialFocusRef.current = getInitialFocus;
  const returnFocusRef = useRef(returnFocus);
  returnFocusRef.current = returnFocus;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    const active = document.activeElement;
    previousFocus.current =
      active instanceof HTMLElement && active !== document.body ? active : null;
    if (!dialog.open) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }
    const unlock = lockPageScroll();
    if (!focusElement(initialFocusRef.current())) {
      focusElement(getFocusable(dialog)[0] ?? dialog);
    }
    return () => {
      if (dialog.open) {
        if (typeof dialog.close === "function") dialog.close();
        else dialog.removeAttribute("open");
      }
      unlock();
      const previous = previousFocus.current;
      previousFocus.current = null;
      if (returnFocusRef.current && previous) focusElement(previous);
    };
  }, [open, dialogRef]);
}

interface LayerEntry {
  anchorRef: RefObject<HTMLElement | null>;
  layerRef: RefObject<HTMLElement | null>;
  dismissRef: RefObject<(reason: "escape" | "outside") => void>;
}

const layerStack: LayerEntry[] = [];

export function useDismiss(options: {
  open: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  layerRef: RefObject<HTMLElement | null>;
  onDismiss: (reason: "escape" | "outside") => void;
  outside?: boolean;
  escape?: boolean;
}) {
  const {
    open,
    anchorRef,
    layerRef,
    onDismiss,
    outside = true,
    escape = true,
  } = options;
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;

  useEffect(() => {
    if (!open) return;
    const entry: LayerEntry = { anchorRef, layerRef, dismissRef };
    layerStack.push(entry);

    function onPointerDown(event: PointerEvent) {
      if (!outside) return;
      const target = event.target as Node | null;
      if (!target) return;
      if (
        entry.anchorRef.current?.contains(target) ||
        entry.layerRef.current?.contains(target)
      ) {
        return;
      }
      const index = layerStack.indexOf(entry);
      for (let i = index + 1; i < layerStack.length; i += 1) {
        const other = layerStack[i];
        if (
          other.layerRef.current?.contains(target) ||
          other.anchorRef.current?.contains(target)
        ) {
          return;
        }
      }
      entry.dismissRef.current("outside");
    }

    function onKeyDown(event: KeyboardEvent) {
      if (
        !escape ||
        event.key !== "Escape" ||
        event.defaultPrevented ||
        event.isComposing ||
        event.keyCode === 229
      ) {
        return;
      }
      if (layerStack[layerStack.length - 1] !== entry) return;
      event.preventDefault();
      event.stopPropagation();
      entry.dismissRef.current("escape");
    }

    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
      const index = layerStack.indexOf(entry);
      if (index >= 0) layerStack.splice(index, 1);
    };
  }, [open, outside, escape, anchorRef, layerRef]);
}

import { useDesignRuntime } from "./provider.js";

export function usePortalContainer(
  active: boolean,
  anchorRef: RefObject<HTMLElement | null>,
) {
  const { portalContainer } = useDesignRuntime();
  const [container, setContainer] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!active) return;
    const anchor = anchorRef.current;
    const next =
      anchor?.closest<HTMLElement>("dialog[open]") ??
      portalContainer ??
      anchor?.closest<HTMLElement>(".kt-design") ??
      document.body;
    setContainer(next);
  }, [active, anchorRef, portalContainer]);
  return container;
}

export type FloatingSide = "top" | "right" | "bottom" | "left";
export type FloatingAlign = "start" | "center" | "end";
export type PopoverPlacement =
  | "top"
  | "top-start"
  | "top-end"
  | "right"
  | "right-start"
  | "right-end"
  | "bottom"
  | "bottom-start"
  | "bottom-end"
  | "left"
  | "left-start"
  | "left-end";
export type TooltipPlacement = "top" | "right" | "bottom" | "left";

function parsePlacement(placement: PopoverPlacement): {
  side: FloatingSide;
  align: FloatingAlign;
} {
  const [side, align] = placement.split("-") as [
    FloatingSide,
    FloatingAlign | undefined,
  ];
  return { side, align: align ?? "center" };
}

export function useFloatingLayer(options: {
  open: boolean;
  container: HTMLElement | null;
  anchorRef: RefObject<HTMLElement | null>;
  layerRef: RefObject<HTMLElement | null>;
  placement: PopoverPlacement;
  offset: number;
  matchWidth?: boolean;
}) {
  const {
    open,
    container,
    anchorRef,
    layerRef,
    placement,
    offset,
    matchWidth = false,
  } = options;

  const { floatingMode } = useDesignRuntime();

  useLayoutEffect(() => {
    if (!open || !container) return;
    const layer = layerRef.current;
    const anchor = anchorRef.current;
    if (!layer || !anchor) return;

    let popoverApi = false;
    const candidate = layer as HTMLElement & {
      showPopover?: () => void;
      hidePopover?: () => void;
    };
    if (floatingMode !== "fixed" && typeof candidate.showPopover === "function") {
      layer.setAttribute("popover", "manual");
      try {
        if (!layer.matches(":popover-open")) candidate.showPopover();
        popoverApi = layer.matches(":popover-open");
      } catch {
        popoverApi = false;
      }
    }

    const { side: preferredSide, align } = parsePlacement(placement);
    let frame = 0;

    const position = () => {
      frame = 0;
      const rect = anchor.getBoundingClientRect();
      const width = layer.offsetWidth;
      const height = layer.offsetHeight;
      const viewportWidth =
        document.documentElement.clientWidth || window.innerWidth;
      const viewportHeight = window.innerHeight;
      const padding = 8;
      let side = preferredSide;
      let left = 0;
      let top = 0;

      const compute = (nextSide: FloatingSide) => {
        if (nextSide === "top" || nextSide === "bottom") {
          top =
            nextSide === "top"
              ? rect.top - offset - height
              : rect.bottom + offset;
          left =
            align === "start"
              ? rect.left
              : align === "end"
                ? rect.right - width
                : rect.left + (rect.width - width) / 2;
        } else {
          left =
            nextSide === "left"
              ? rect.left - offset - width
              : rect.right + offset;
          top =
            align === "start"
              ? rect.top
              : align === "end"
                ? rect.bottom - height
                : rect.top + (rect.height - height) / 2;
        }
      };

      compute(side);
      if (
        side === "bottom" &&
        top + height > viewportHeight - padding &&
        rect.top - offset - height >= padding
      ) {
        side = "top";
        compute(side);
      } else if (
        side === "top" &&
        top < padding &&
        rect.bottom + offset + height <= viewportHeight - padding
      ) {
        side = "bottom";
        compute(side);
      } else if (
        side === "right" &&
        left + width > viewportWidth - padding &&
        rect.left - offset - width >= padding
      ) {
        side = "left";
        compute(side);
      } else if (
        side === "left" &&
        left < padding &&
        rect.right + offset + width <= viewportWidth - padding
      ) {
        side = "right";
        compute(side);
      }

      const maxLeft = Math.max(padding, viewportWidth - width - padding);
      const maxTop = Math.max(padding, viewportHeight - height - padding);
      left = Math.min(Math.max(left, padding), maxLeft);
      top = Math.min(Math.max(top, padding), maxTop);

      layer.style.left = Math.round(left) + "px";
      layer.style.top = Math.round(top) + "px";
      layer.dataset.side = side;
      layer.dataset.align = align;
      layer.style.setProperty("--kt-anchor-width", rect.width + "px");
      if (matchWidth) layer.style.minWidth = Math.ceil(rect.width) + "px";
      else layer.style.removeProperty("min-width");
    };

    position();
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(position);
    };
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    window.visualViewport?.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("scroll", schedule);
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(schedule);
      observer.observe(layer);
      observer.observe(anchor);
    }

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
      window.visualViewport?.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("scroll", schedule);
      observer?.disconnect();
      if (popoverApi) {
        try {
          if (layer.matches(":popover-open")) candidate.hidePopover?.();
        } catch {
          /* The layer may already be detached. */
        }
        layer.removeAttribute("popover");
      }
    };
  }, [open, container, anchorRef, layerRef, placement, offset, matchWidth, floatingMode]);
}

/* -------------------------------------------------------------------------- */

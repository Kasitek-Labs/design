import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";

/** True on touch-first devices, where Enter should insert a newline. */
export function useCoarsePointer() {
  const [coarse, setCoarse] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const query = window.matchMedia("(pointer: coarse)");
    const update = () => setCoarse(query.matches);
    update();
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);
  return coarse;
}

/** Suppresses duplicate submissions from rapid repeat events. */
export function useSubmitGuard() {
  const lastRef = useRef<{ key: string; at: number } | null>(null);
  return (key: string) => {
    const now = Date.now();
    const last = lastRef.current;
    if (last && last.key === key && now - last.at < 600) return false;
    lastRef.current = { key, at: now };
    return true;
  };
}

/** Desktop Enter sends once; Shift+Enter and touch Enter add a newline. */
export function shouldSubmitOnEnter(
  event: KeyboardEvent<HTMLTextAreaElement>,
  coarse: boolean,
  composing: boolean,
) {
  if (event.key !== "Enter") return false;
  if (
    event.nativeEvent.isComposing ||
    composing ||
    event.nativeEvent.keyCode === 229
  )
    return false;
  if (event.altKey) return false;
  const modifier = event.metaKey || event.ctrlKey;
  if (modifier) return true;
  if (event.shiftKey) return false;
  return !coarse;
}

/** Refits a composer when its width, text, font or provider settings change. */
export function observeComposerMetrics(
  element: HTMLElement | null,
  fit: () => void,
  extra: (HTMLElement | null)[] = [],
) {
  if (!element) return () => {};
  const cleanups: (() => void)[] = [];
  let frame: number | null = null;
  const schedule = () => {
    if (typeof requestAnimationFrame !== "function") {
      fit();
      return;
    }
    if (frame != null) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      fit();
    });
  };
  cleanups.push(() => {
    if (frame != null) cancelAnimationFrame(frame);
  });
  if (typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(schedule);
    observer.observe(element);
    for (const node of extra) if (node) observer.observe(node);
    cleanups.push(() => observer.disconnect());
  }
  const onResize = () => schedule();
  window.addEventListener("resize", onResize);
  cleanups.push(() => window.removeEventListener("resize", onResize));
  const design = element.closest(".kt-design");
  if (design && typeof MutationObserver !== "undefined") {
    const observer = new MutationObserver(schedule);
    observer.observe(design, {
      attributes: true,
      attributeFilter: [
        "style",
        "data-density",
        "data-mode",
        "data-contrast",
        "data-accent",
      ],
    });
    cleanups.push(() => observer.disconnect());
  }
  if (typeof document !== "undefined" && document.fonts) {
    const onFonts = () => fit();
    document.fonts.ready?.then(fit).catch(() => {});
    document.fonts.addEventListener?.("loadingdone", onFonts);
    cleanups.push(() => document.fonts.removeEventListener?.("loadingdone", onFonts));
  }
  return () => {
    for (const cleanup of cleanups) cleanup();
  };
}

/** Shared auto-grow sizing for the simple ChatComposer. */
export function useAutoGrowTextarea(
  ref: RefObject<HTMLTextAreaElement | null>,
  value: string,
  maxHeight: number,
  active = true,
) {
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || !active) return;
    function fit() {
      const area = ref.current;
      if (!area) return;
      area.style.height = "auto";
      const next = Math.max(22, Math.min(area.scrollHeight, maxHeight));
      area.style.height = `${next}px`;
      area.style.overflowY = area.scrollHeight > maxHeight ? "auto" : "hidden";
    }
    fit();
    return observeComposerMetrics(element, fit, [element.parentElement]);
  }, [ref, value, maxHeight, active]);
}

import { createPortal } from "react-dom";
import { ProviderIcon as ProviderMark, providerNames } from "./integrations.js";
import {
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";
import {
  ArrowDown,
  AtSign,
  Bot,
  Check,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  Clock,
  Copy,
  Eye,
  FileText,
  GitBranch,
  Lock,
  MessageSquare,
  Mic,
  Paperclip,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ArrowUp,
  Square,
  Terminal,
  ThumbsDown,
  ThumbsUp,
  User,
  Wrench,
  X,
} from "lucide-react";
import { Badge } from "./primitives.js";
import { useDesignRuntime } from "./provider.js";
import { Select } from "./controls.js";
import { Markdown } from "./editor.js";
import {
  trapTabKey,
  useDismiss,
  useFloatingLayer,
  usePortalContainer,
} from "./floating.js";
import { LoaderCircle, Maximize2, Minimize2 } from "lucide-react";
import {
  observeComposerMetrics,
  shouldSubmitOnEnter,
  useAutoGrowTextarea,
  useCoarsePointer,
  useSubmitGuard,
} from "./composer-utils.js";

function cx(...values: (string | false | null | undefined)[]) {
  return values.filter(Boolean).join(" ");
}

function uid(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, "");
}

function optionId(id: string, key: string) {
  return `${id}-opt-${key.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
}

function safeLinkUrl(url: string): string {
  const value = url.trim();
  if (!value) return "";
  if (value.startsWith("#")) return value;
  if (/^(https?:|mailto:)/i.test(value)) return value;
  if (/^(\/(?!\/)|\.{1,2}\/)/.test(value)) return value;
  return "";
}

function formatElapsedMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "";
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const seconds = ms / 1000;
  return seconds < 60
    ? `${seconds.toFixed(seconds >= 10 ? 0 : 1)}s`
    : `${Math.floor(seconds / 60)}m ${Math.round(seconds % 60)}s`;
}

function hasRenderableChildren(value: ReactNode): boolean {
  if (value == null || value === false || value === true) return false;
  if (Array.isArray(value)) return value.some(hasRenderableChildren);
  return true;
}

export function formatBytes(size: number) {
  const value = Number(size) || 0;
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024)
    return `${(value / 1024).toFixed(value < 10240 ? 1 : 0)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDuration(seconds: number) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function usePanelPosition(
  active: boolean,
  panelRef: RefObject<HTMLElement | null>,
) {
  useLayoutEffect(() => {
    if (!active) return;
    function place() {
      const panel = panelRef.current;
      if (!panel) return;
      const anchor = panel.offsetParent as HTMLElement | null;
      if (!anchor) return;
      panel.classList.remove("kt-chat-pop-above");
      panel.style.maxHeight = "";
      const rect = anchor.getBoundingClientRect();
      const full = panel.offsetHeight;
      const below = window.innerHeight - 8 - (rect.bottom + 6);
      const above = rect.top - 6 - 8;
      if (below < full) {
        if (above > below) {
          panel.classList.add("kt-chat-pop-above");
          if (above < full)
            panel.style.maxHeight = `${Math.max(0, Math.floor(above))}px`;
        } else {
          panel.style.maxHeight = `${Math.max(0, Math.floor(below))}px`;
        }
      }
    }
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [active, panelRef]);
}

/* -------------------------------------------------------------------------- */
/* Provider glyphs                                                            */
/* -------------------------------------------------------------------------- */

const PROVIDER_NAMES: Record<string, string> = {
  anthropic: "Anthropic",
  openai: "OpenAI",
  google: "Google",
  meta: "Meta",
  mistral: "Mistral",
  local: "Local",
};

const PROVIDER_PATHS: Record<string, ReactNode> = {
  meta: (
    <path d="M3.7 12c0-2.9 2-5 4.3-5 2.8 0 4 3.1 5.3 5 1.3 1.9 2.5 5 5.3 5 2.3 0 4.3-2.1 4.3-5s-2-5-4.3-5c-2.8 0-4 3.1-5.3 5-1.3 1.9-2.5 5-5.3 5-2.3 0-4.3-2.1-4.3-5Z" />
  ),
  local: (
    <>
      <rect x="4" y="5" width="16" height="14" rx="3" />
      <path d="m8 10 2 2-2 2m4 0h4" />
    </>
  ),
};

export function providerName(provider: string) {
  return PROVIDER_NAMES[provider] ?? provider;
}

export function ProviderIcon({
  provider,
  className,
}: {
  provider: string;
  className?: string;
}) {
  const mark = providerNames.find((name) => name === provider);
  const glyph = Object.hasOwn(PROVIDER_PATHS, provider)
    ? PROVIDER_PATHS[provider]
    : null;
  return (
    <span className={cx("kt-provider-ic", className)} aria-hidden="true">
      {mark ? (
        <ProviderMark name={mark} size={16} />
      ) : glyph ? (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {glyph}
        </svg>
      ) : (
        <Bot />
      )}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Searchable picker panel (model, context)                                   */
/* -------------------------------------------------------------------------- */

interface PickerPanelProps<T> {
  id: string;
  panelLabel: string;
  listLabel: string;
  searchLabel: string;
  placeholder: string;
  items: readonly T[];
  initialQuery?: string;
  getKey: (item: T) => string;
  getSearchText: (item: T) => string;
  renderIcon: (item: T) => ReactNode;
  renderCopy: (item: T) => ReactNode;
  renderTrailing?: (item: T) => ReactNode;
  onPick: (item: T) => void;
  onEscape: () => void;
  emptyText: (query: string) => ReactNode;
  className?: string;
  panelRef?: RefObject<HTMLDivElement | null>;
}

function PickerPanel<T>({
  id,
  panelLabel,
  listLabel,
  searchLabel,
  placeholder,
  items,
  initialQuery = "",
  getKey,
  getSearchText,
  renderIcon,
  renderCopy,
  renderTrailing,
  onPick,
  onEscape,
  emptyText,
  className,
  panelRef,
}: PickerPanelProps<T>) {
  const [query, setQuery] = useState(initialQuery);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = tokens.length
    ? items.filter((item) => {
        const haystack = getSearchText(item).toLowerCase();
        return tokens.every((token) => haystack.includes(token));
      })
    : items;
  const activeIndex = filtered.length
    ? Math.min(Math.max(active, 0), filtered.length - 1)
    : 0;
  const activeItem = filtered[activeIndex];
  const activeId = activeItem ? optionId(id, getKey(activeItem)) : undefined;

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!activeId) return;
    document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
  }, [activeId]);

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onEscape();
      return;
    }
    if (!filtered.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((activeIndex + 1) % filtered.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((activeIndex - 1 + filtered.length) % filtered.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      setActive(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActive(filtered.length - 1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (activeItem) onPick(activeItem);
    }
  }

  return (
    <div
      ref={panelRef}
      className={cx("kt-chat-pop", className)}
      role="group"
      aria-label={panelLabel}
    >
      <div className="kt-chat-pop-search">
        <Search aria-hidden="true" />
        <label className="kt-visually-hidden" htmlFor={`${id}-search`}>
          {searchLabel}
        </label>
        <input
          ref={inputRef}
          id={`${id}-search`}
          className="kt-chat-pop-input"
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
        />
        <kbd>Esc</kbd>
      </div>
      <div
        className="kt-chat-pop-list"
        id={`${id}-list`}
        role="listbox"
        aria-label={listLabel}
      >
        {filtered.length ? (
          filtered.map((item, index) => {
            const selected = index === activeIndex;
            return (
              <div
                key={getKey(item)}
                id={optionId(id, getKey(item))}
                className="kt-chat-pop-opt"
                role="option"
                aria-selected={selected}
                onMouseEnter={() => setActive(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onPick(item)}
              >
                {renderIcon(item)}
                {renderCopy(item)}
                {renderTrailing?.(item)}
              </div>
            );
          })
        ) : (
          <div className="kt-chat-pop-empty">{emptyText(query.trim())}</div>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* ModelPicker                                                                */
/* -------------------------------------------------------------------------- */

export interface ModelEffort {
  id: string;
  label: string;
  description?: string;
  keywords?: string;
  default?: boolean;
  disabled?: boolean;
}

export interface ModelOption {
  id: string;
  name: string;
  provider: string;
  providerName?: string;
  meta?: string;
  keywords?: string;
  /** Optional account or workspace shown in the provider group. */
  account?: string;
  /** Explicit group heading; wins over provider/account grouping. */
  group?: string;
  unavailable?: boolean;
  /** Alias for `unavailable` for hosts that model availability as disabled. */
  disabled?: boolean;
  unavailableReason?: string;
  /** Reasoning/effort levels this model actually supports. */
  efforts?: readonly ModelEffort[];
  defaultEffort?: string;
}

export interface ModelPickerProps {
  models: readonly ModelOption[];
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
  label?: string;
  searchPlaceholder?: string;
  emptyText?: (query: string) => ReactNode;
  className?: string;
  /** Controlled effort/reasoning level for the selected model. */
  effort?: string;
  onEffortChange?: (id: string) => void;
  effortLabel?: string;
  loading?: boolean;
  loadingText?: ReactNode;
  loadingMore?: boolean;
  loadingMoreText?: ReactNode;
  hasMore?: boolean;
  onLoadMore?: () => void;
  loadMoreLabel?: string;
  error?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  onSearchChange?: (query: string) => void;
  onOpenChange?: (open: boolean) => void;
  placeholder?: string;
  sheetTitle?: ReactNode;
  closeLabel?: string;
  unavailableLabel?: string;
  /** Optional footer slot at the bottom of the picker panel (e.g. reset or manage connections). */
  footer?: ReactNode;
  /** True while a model change is persisting asynchronously. */
  saving?: boolean;
  /** Render the selected model as a non-interactive label. */
  readOnly?: boolean;
  /** Label shown when `readOnly` is true (defaults to the selected model name). */
  readOnlyLabel?: ReactNode;
  /** Optional custom trigger label shown when no matching option is in `models`. */
  triggerLabel?: ReactNode;
  /** Provider of the current selection while its catalogue page is unloaded. */
  triggerProvider?: string;
  triggerProviderName?: string;
}

function modelEfforts(model: ModelOption | undefined) {
  return model?.efforts ?? [];
}

function isModelUnavailable(model: ModelOption) {
  return Boolean(model.unavailable || model.disabled);
}

function defaultModelEffort(model: ModelOption | undefined) {
  const options = modelEfforts(model);
  if (!options.length) return undefined;
  const enabled = options.filter((option) => !option.disabled);
  if (!enabled.length) return undefined;
  const flagged = enabled.find((option) => option.default);
  if (flagged) return flagged;
  if (model?.defaultEffort) {
    const named = enabled.find((option) => option.id === model.defaultEffort);
    if (named) return named;
  }
  const automatic = enabled.find(
    (option) =>
      /^(default|auto|automatic)$/i.test(option.id) ||
      /^(default|auto|automatic)$/i.test(option.label),
  );
  return automatic ?? enabled[0];
}

function nextModelEffort(
  model: ModelOption | undefined,
  current: string | undefined,
) {
  const options = modelEfforts(model);
  if (!options.length) return undefined;
  if (
    current &&
    options.some((option) => option.id === current && !option.disabled)
  ) {
    return current;
  }
  return defaultModelEffort(model)?.id;
}

function modelText(model: ModelOption) {
  return [
    model.name,
    model.providerName ?? providerName(model.provider),
    model.account ?? "",
    model.group ?? "",
    model.meta ?? "",
    model.keywords ?? "",
    ...modelEfforts(model).map((option) => option.label),
  ].join(" ");
}

function ModelCopy({
  model,
  unavailableLabel,
}: {
  model: ModelOption;
  unavailableLabel?: string;
}) {
  const unavailable = isModelUnavailable(model);
  return (
    <span className="kt-chat-opt-copy">
      <b>{model.name}</b>
      {model.group ? (
        <small>
          {model.providerName ?? providerName(model.provider)}
          {model.account ? ` · ${model.account}` : ""}
          {model.meta ? ` · ${model.meta}` : ""}
        </small>
      ) : model.meta ? (
        <small>{model.meta}</small>
      ) : null}
      {unavailable ? (
        <small className="kt-model-opt-unavailable">
          {model.unavailableReason ?? unavailableLabel ?? "Unavailable"}
        </small>
      ) : null}
    </span>
  );
}

export function ModelPicker({
  models,
  value,
  onChange,
  disabled = false,
  label = "Model",
  searchPlaceholder = "Search models…",
  emptyText,
  className,
  effort,
  onEffortChange,
  effortLabel = "Reasoning effort",
  loading = false,
  loadingText,
  loadingMore = false,
  loadingMoreText,
  hasMore = false,
  onLoadMore,
  loadMoreLabel = "Load more models",
  error,
  onRetry,
  retryLabel = "Retry",
  onSearchChange,
  onOpenChange,
  placeholder = "No models available.",
  sheetTitle,
  closeLabel = "Close model picker",
  unavailableLabel,
  footer,
  saving = false,
  readOnly = false,
  readOnlyLabel,
  triggerLabel,
  triggerProvider,
  triggerProviderName,
}: ModelPickerProps) {
  const { portalContainer } = useDesignRuntime();
  const baseId = uid(useId());
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeKey, setActiveKey] = useState("");
  const [sheet, setSheet] = useState(false);
  const [dialogHost, setDialogHost] = useState<HTMLElement | null>(null);
  const [focusEffortsFor, setFocusEffortsFor] = useState<string | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const effortRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const selected = models.find((model) => model.id === value) ?? (!value ? models[0] : undefined);
  const selectedEfforts = modelEfforts(selected);
  const selectedEffort =
    effort !== undefined
      ? selectedEfforts.find((option) => option.id === effort)
      : undefined;
  const hasError =
    error !== undefined &&
    error !== null &&
    error !== false &&
    error !== "";
  const panelId = `${baseId}-model`;
  const listId = `${panelId}-list`;
  const titleId = `${panelId}-title`;
  const panelLabel = label;
  const canChooseEffort = Boolean(
    selected &&
      onEffortChange &&
      selectedEfforts.some((option) => !option.disabled),
  );
  const enabledEfforts = selectedEfforts.filter(
    (option) => !option.disabled,
  );
  const loadingLabel =
    typeof loadingText === "string" ? loadingText : "Loading models…";
  const showTrigger = Boolean(
    selected ||
      loading ||
      hasError ||
      triggerLabel != null ||
      (readOnly && readOnlyLabel != null),
  );
  const activeModel = (() => {
    const tokens = query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    const filtered = tokens.length
      ? models.filter((model) => {
          const haystack = modelText(model).toLowerCase();
          return tokens.every((token) => haystack.includes(token));
        })
      : models;
    const selectable = filtered.filter((model) => !isModelUnavailable(model));
    return (
      selectable.find((model) => model.id === activeKey) ??
      (tokens.length
        ? undefined
        : selectable.find((model) => model.id === selected?.id)) ??
      selectable[0]
    );
  })();
  const activeOptionId = activeModel
    ? optionId(panelId, activeModel.id)
    : undefined;

  const container = usePortalContainer(open, triggerRef);
  useFloatingLayer({
    open: open && !sheet,
    container,
    anchorRef: triggerRef,
    layerRef: panelRef,
    placement: "bottom-start",
    offset: 6,
  });

  function closePicker(returnFocus: boolean) {
    if (!open) return;
    setOpen(false);
    onOpenChange?.(false);
    setFocusEffortsFor(null);
    if (returnFocus) triggerRef.current?.focus({ preventScroll: true });
  }

  function openPicker() {
    if (readOnly || saving) return;
    setDialogHost(
      triggerRef.current?.closest<HTMLElement>("dialog[open]") ?? null,
    );
    setQuery("");
    onSearchChange?.("");
    setActiveKey("");
    setFocusEffortsFor(null);
    setOpen(true);
    onOpenChange?.(true);
  }

  function togglePicker() {
    if (readOnly || saving) return;
    if (open) closePicker(false);
    else openPicker();
  }

  useDismiss({
    open,
    anchorRef: triggerRef,
    layerRef: panelRef,
    onDismiss: (reason) => closePicker(reason === "escape" || sheet),
  });

  useEffect(() => {
    if ((!disabled && !readOnly) || !open) return;
    setOpen(false);
    onOpenChange?.(false);
    setFocusEffortsFor(null);
  }, [disabled, readOnly, open]);

  useLayoutEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function")
      return;
    const media = window.matchMedia("(max-width: 640px)");
    const sync = () => setSheet(media.matches);
    sync();
    if (typeof media.addEventListener === "function") {
      media.addEventListener("change", sync);
      return () => media.removeEventListener("change", sync);
    }
    media.addListener(sync);
    return () => media.removeListener(sync);
  }, []);

  useLayoutEffect(() => {
    if (!open || !sheet) return;
    const layer = panelRef.current;
    if (!layer) return;
    layer.style.removeProperty("left");
    layer.style.removeProperty("top");
    layer.style.removeProperty("min-width");
    layer.removeAttribute("popover");
    function syncViewport(panel: HTMLDivElement) {
      const viewport = window.visualViewport;
      const height = viewport?.height ?? window.innerHeight;
      const top = viewport?.offsetTop ?? 0;
      const keyboard = Math.max(0, window.innerHeight - (height + top));
      panel.style.setProperty(
        "--kt-model-sheet-bottom",
        `${Math.round(keyboard)}px`,
      );
      panel.style.setProperty(
        "--kt-model-sheet-max",
        `${Math.max(180, Math.floor(height * 0.86))}px`,
      );
    }
    const sync = () => syncViewport(layer);
    sync();
    window.visualViewport?.addEventListener("resize", sync);
    window.visualViewport?.addEventListener("scroll", sync);
    window.addEventListener("resize", sync);
    return () => {
      window.visualViewport?.removeEventListener("resize", sync);
      window.visualViewport?.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, [open, sheet]);

  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open || !activeOptionId) return;
    const list = listRef.current;
    const option = document.getElementById(activeOptionId);
    if (!list || !option || !list.contains(option)) return;
    const optionRect = option.getBoundingClientRect();
    const listRect = list.getBoundingClientRect();
    if (optionRect.top < listRect.top) {
      list.scrollTop -= listRect.top - optionRect.top;
    } else if (optionRect.bottom > listRect.bottom) {
      list.scrollTop += optionRect.bottom - listRect.bottom;
    }
  }, [open, activeOptionId]);

  useEffect(() => {
    if (!open || saving || !focusEffortsFor || !selected) return;
    if (selected.id !== focusEffortsFor) return;
    const targetOption =
      (selectedEffort && !selectedEffort.disabled
        ? selectedEffort
        : undefined) ?? selectedEfforts.find((option) => !option.disabled);
    const target = targetOption
      ? effortRefs.current.get(targetOption.id)
      : undefined;
    if (!target) return;
    target.focus({ preventScroll: true });
    setFocusEffortsFor(null);
  }, [
    open,
    focusEffortsFor,
    saving,
    selected,
    selectedEffort,
    selectedEfforts,
  ]);

  if (!showTrigger) return null;

  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = tokens.length
    ? models.filter((model) => {
        const haystack = modelText(model).toLowerCase();
        return tokens.every((token) => haystack.includes(token));
      })
    : models;
  const grouped: {
    key: string;
    label: string;
    models: ModelOption[];
  }[] = [];
  const groupIndex = new Map<string, (typeof grouped)[number]>();
  for (const model of filtered) {
    const key = `${model.group ?? ""}\u0000${model.provider}\u0000${model.account ?? ""}`;
    let group = groupIndex.get(key);
    if (!group) {
      const inferredProvider =
        model.providerName ?? providerName(model.provider);
      group = {
        key,
        label:
          model.group ??
          (model.account
            ? `${inferredProvider} · ${model.account}`
            : inferredProvider),
        models: [],
      };
      groupIndex.set(key, group);
      grouped.push(group);
    }
    group.models.push(model);
  }
  const selectableModels = filtered.filter(
    (model) => !isModelUnavailable(model),
  );
  const resolvedActive =
    selectableModels.find((model) => model.id === activeKey) ??
    (tokens.length
      ? undefined
      : selectableModels.find((model) => model.id === selected?.id)) ??
    selectableModels[0];
  const resolvedActiveId = resolvedActive
    ? optionId(panelId, resolvedActive.id)
    : undefined;
  const providerLabel = selected
    ? (selected.providerName ?? providerName(selected.provider))
    : triggerProvider ? (triggerProviderName ?? providerName(triggerProvider)) : undefined;
  const triggerText = selected
    ? selected.name
    : triggerLabel != null
      ? triggerLabel
      : loading
        ? loadingLabel
        : placeholder;
  const triggerTextLabel =
    typeof triggerText === "string" || typeof triggerText === "number"
      ? String(triggerText)
      : undefined;
  const accessibleName = selected
    ? `${label}: ${selected.name}, ${providerLabel}${
        selectedEffort ? `, reasoning ${selectedEffort.label}` : ""
      }`
    : triggerTextLabel
      ? `${label}: ${triggerTextLabel}`
      : label;
  const triggerTitle = selected
    ? `${selected.name}${
        selectedEffort ? ` · ${selectedEffort.label}` : ""
      } · ${providerLabel}`
    : triggerTextLabel ?? label;

  function pickModel(model: ModelOption) {
    if (saving || isModelUnavailable(model)) return;
    onChange(model.id);
    if (onEffortChange) {
      const next = nextModelEffort(model, effort);
      if (next !== undefined && next !== effort) onEffortChange(next);
    }
    const modelCanChooseEffort = Boolean(
      onEffortChange &&
        modelEfforts(model).some((option) => !option.disabled),
    );
    if (modelCanChooseEffort) {
      setFocusEffortsFor(model.id);
      return;
    }
    closePicker(true);
  }

  function selectEffort(option: ModelEffort, closeAfter: boolean) {
    if (saving || option.disabled || !onEffortChange) return;
    if (option.id !== effort) onEffortChange(option.id);
    if (closeAfter) closePicker(true);
  }

  function onEffortKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    option: ModelEffort,
  ) {
    if (!enabledEfforts.length) return;
    const index = enabledEfforts.findIndex((item) => item.id === option.id);
    let next: ModelEffort | undefined;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      next =
        enabledEfforts[
          (index < 0 ? 0 : index + 1) % enabledEfforts.length
        ];
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      next =
        enabledEfforts[
          index <= 0
            ? enabledEfforts.length - 1
            : (index - 1 + enabledEfforts.length) % enabledEfforts.length
        ];
    } else if (event.key === "Home") {
      next = enabledEfforts[0];
    } else if (event.key === "End") {
      next = enabledEfforts[enabledEfforts.length - 1];
    }
    if (!next) return;
    event.preventDefault();
    event.stopPropagation();
    if (next.id !== effort) onEffortChange?.(next.id);
    effortRefs.current.get(next.id)?.focus({ preventScroll: true });
  }

  function onSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closePicker(true);
      return;
    }
    if (!selectableModels.length) return;
    const index = resolvedActive
      ? selectableModels.indexOf(resolvedActive)
      : -1;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveKey(
        selectableModels[
          (index < 0 ? 0 : index + 1) % selectableModels.length
        ].id,
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveKey(
        selectableModels[
          index <= 0
            ? selectableModels.length - 1
            : (index - 1 + selectableModels.length) % selectableModels.length
        ].id,
      );
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveKey(selectableModels[0].id);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveKey(selectableModels[selectableModels.length - 1].id);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (resolvedActive) pickModel(resolvedActive);
    }
  }

  return (
    <div className={cx("kt-picker", className)}>
      {readOnly ? (
        <div
          className="kt-chat-model kt-model-readonly"
          data-readonly="true"
          aria-label={accessibleName}
          title={triggerTitle}
        >
          {selected?.provider || triggerProvider ? (
            <ProviderIcon provider={selected?.provider ?? triggerProvider!} />
          ) : null}
          <span className="kt-chat-model-name">
            {readOnlyLabel ?? triggerText}
          </span>
          {selectedEffort ? (
            <>
              <span className="kt-model-sep" aria-hidden="true">
                {" · "}
              </span>
              <span className="kt-model-effort-label">
                {selectedEffort.label}
              </span>
            </>
          ) : null}
        </div>
      ) : (
        <button
          ref={triggerRef}
          type="button"
          className="kt-chat-model kt-model-trigger"
          disabled={disabled || saving}
          data-saving={saving ? "true" : undefined}
          aria-busy={saving || undefined}
          aria-haspopup={sheet ? "dialog" : "listbox"}
          aria-expanded={open}
          aria-controls={open ? (sheet ? panelId : listId) : undefined}
          aria-label={accessibleName}
          title={triggerTitle}
          onClick={togglePicker}
          onKeyDown={(event) => {
            if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
              event.preventDefault();
              openPicker();
            }
          }}
        >
          {selected?.provider || triggerProvider ? (
            <ProviderIcon provider={selected?.provider ?? triggerProvider!} />
          ) : null}
          <span className="kt-chat-model-name">{triggerText}</span>
          {selectedEffort ? (
            <>
              <span className="kt-model-sep" aria-hidden="true">
                {" · "}
              </span>
              <span className="kt-model-effort-label">{selectedEffort.label}</span>
            </>
          ) : null}
          {saving ? (
            <span className="kt-spinner" aria-hidden="true" />
          ) : (
            <ChevronDown aria-hidden="true" />
          )}
        </button>
      )}
      {open
        ? (() => {
            const overlay = (
              <>
          {sheet ? (
            <div
              className="kt-model-scrim"
              aria-hidden="true"
              onMouseDown={(event) => event.preventDefault()}
            />
          ) : null}
          <div
            ref={panelRef}
            id={panelId}
            className={cx(
              "kt-chat-pop",
              "kt-model-pop",
              !sheet && "kt-floating",
            )}
            data-kt-floating={!sheet ? "" : undefined}
            data-sheet={sheet ? "true" : undefined}
            data-side="bottom"
            role={sheet ? "dialog" : "group"}
            aria-modal={sheet ? true : undefined}
            aria-label={sheet ? undefined : panelLabel}
            aria-labelledby={sheet ? titleId : undefined}
            aria-busy={loading || loadingMore || saving ? true : undefined}
            onKeyDown={(event) => {
              if (sheet && event.key === "Tab" && panelRef.current) {
                trapTabKey(event, panelRef.current);
              }
            }}
          >
            {sheet ? (
              <div className="kt-model-sheet-head">
                <span id={titleId} className="kt-model-sheet-title">
                  {sheetTitle ?? label}
                </span>
                <button
                  type="button"
                  className="kt-chat-iconbtn kt-model-sheet-close"
                  aria-label={closeLabel}
                  title="Close"
                  onClick={() => closePicker(true)}
                >
                  <X aria-hidden="true" />
                </button>
              </div>
            ) : null}
            <div className="kt-chat-pop-search">
              <Search aria-hidden="true" />
              <label
                className="kt-visually-hidden"
                htmlFor={`${panelId}-search`}
              >
                Search models
              </label>
              <input
                ref={searchRef}
                id={`${panelId}-search`}
                className="kt-chat-pop-input"
                type="text"
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={resolvedActiveId}
                placeholder={searchPlaceholder}
                autoComplete="off"
                spellCheck={false}
                value={query}
                onChange={(event) => {
                  const next = event.target.value;
                  setQuery(next);
                  setActiveKey("");
                  onSearchChange?.(next);
                }}
                onKeyDown={onSearchKeyDown}
              />
              <kbd>Esc</kbd>
            </div>
            {hasError ? (
              <div className="kt-model-notice kt-model-notice-error" role="alert">
                <CircleAlert aria-hidden="true" />
                <span className="kt-model-notice-copy">{error}</span>
                {onRetry ? (
                  <button
                    type="button"
                    className="kt-chat-btn kt-chat-btn-secondary kt-chat-btn-sm"
                    disabled={loading}
                    onClick={() => onRetry()}
                  >
                    {loading ? (
                      <span className="kt-spinner" aria-hidden="true" />
                    ) : (
                      <RefreshCw aria-hidden="true" />
                    )}
                    <span>{retryLabel}</span>
                  </button>
                ) : null}
              </div>
            ) : null}
            <div
              ref={listRef}
              className="kt-chat-pop-list kt-model-list"
              id={listId}
              role="listbox"
              aria-label="Models"
            >
              {loading && !models.length ? (
                <div className="kt-model-status" role="status">
                  <span className="kt-spinner" aria-hidden="true" />
                  <span>{loadingText ?? "Loading models…"}</span>
                </div>
              ) : filtered.length ? (
                grouped.map((group) => (
                  <div
                    key={group.key}
                    className="kt-model-group"
                    role="group"
                    aria-label={group.label}
                  >
                    <div className="kt-chat-pop-group" aria-hidden="true">
                      {group.label}
                    </div>
                    {group.models.map((model) => {
                      const unavailable = isModelUnavailable(model);
                      const isSelected = model.id === selected?.id;
                      const isActive =
                        !unavailable && resolvedActive?.id === model.id;
                      return (
                        <div
                          key={model.id}
                          id={optionId(panelId, model.id)}
                          className="kt-chat-pop-opt kt-model-opt"
                          role="option"
                          aria-selected={isSelected}
                          aria-disabled={unavailable || undefined}
                          data-active={isActive ? "true" : undefined}
                          title={
                            unavailable
                              ? (model.unavailableReason ?? unavailableLabel)
                              : undefined
                          }
                          onMouseEnter={() => {
                            if (!unavailable) setActiveKey(model.id);
                          }}
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => {
                            if (!unavailable) pickModel(model);
                          }}
                        >
                          <ProviderIcon provider={model.provider} />
                          <ModelCopy
                            model={model}
                            unavailableLabel={unavailableLabel}
                          />
                          <span className="kt-chat-opt-check" aria-hidden="true">
                            {isSelected ? <Check /> : null}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ))
              ) : !hasError ? (
                <div className="kt-chat-pop-empty">
                  {emptyText ? (
                    emptyText(query.trim())
                  ) : query.trim() ? (
                    <>No models match “{query.trim()}”.</>
                  ) : (
                    <>No models available.</>
                  )}
                </div>
              ) : null}
              {loading && models.length ? (
                <div className="kt-model-status" role="status">
                  <span className="kt-spinner" aria-hidden="true" />
                  <span>{loadingText ?? "Loading models…"}</span>
                </div>
              ) : null}
              {hasMore && onLoadMore ? (
                <div className="kt-model-pager">
                  <button
                    type="button"
                    className="kt-chat-btn kt-chat-btn-secondary kt-chat-btn-sm"
                    disabled={loadingMore}
                    onClick={() => onLoadMore()}
                  >
                    {loadingMore ? (
                      <span className="kt-spinner" aria-hidden="true" />
                    ) : (
                      <Plus aria-hidden="true" />
                    )}
                    <span>
                      {loadingMore
                        ? (loadingMoreText ?? "Loading more…")
                        : loadMoreLabel}
                    </span>
                  </button>
                </div>
              ) : null}
            </div>
            {canChooseEffort && selected ? (
              <div
                className="kt-model-efforts"
                role="radiogroup"
                aria-label={`${effortLabel} for ${selected.name}`}
              >
                <span className="kt-model-efforts-label">{effortLabel}</span>
                <div className="kt-model-efforts-list">
                  {selectedEfforts.map((option) => {
                    const checked = option.id === effort;
                    const hasEnabledChecked = selectedEfforts.some(
                      (item) => item.id === effort && !item.disabled,
                    );
                    const firstEnabled = enabledEfforts[0];
                    const tabbable =
                      !option.disabled &&
                      (checked ||
                        (!hasEnabledChecked &&
                          option.id === firstEnabled?.id));
                    return (
                      <button
                        key={option.id}
                        ref={(node) => {
                          if (node) effortRefs.current.set(option.id, node);
                          else effortRefs.current.delete(option.id);
                        }}
                        type="button"
                        className="kt-model-effort"
                        role="radio"
                        aria-checked={checked}
                        disabled={option.disabled || saving}
                        tabIndex={tabbable ? 0 : -1}
                        title={option.description}
                        onClick={() => selectEffort(option, true)}
                        onKeyDown={(event) => onEffortKeyDown(event, option)}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
            {footer != null ? (
              <div className="kt-model-footer">{footer}</div>
            ) : null}
          </div>
              </>
            );
            const portalTarget = dialogHost ?? portalContainer;
            return portalTarget
              ? createPortal(overlay, portalTarget)
              : overlay;
          })()
        : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* ContextPicker                                                              */
/* -------------------------------------------------------------------------- */

export interface ContextOption {
  id: string;
  label: string;
  meta?: string;
  icon?: ReactNode;
  keywords?: string;
}

export interface ContextPickerProps {
  contexts: readonly ContextOption[];
  onSelect: (item: ContextOption) => void;
  disabled?: boolean;
  label?: string;
  searchPlaceholder?: string;
  emptyText?: (query: string) => ReactNode;
  className?: string;
}

function contextText(item: ContextOption) {
  return [item.label, item.meta ?? "", item.keywords ?? ""].join(" ");
}

function ContextCopy({ item }: { item: ContextOption }) {
  return (
    <span className="kt-chat-opt-copy">
      <b>{item.label}</b>
      {item.meta ? <small>{item.meta}</small> : null}
    </span>
  );
}

export function ContextPicker({
  contexts,
  onSelect,
  disabled = false,
  label = "Add context",
  searchPlaceholder = "Search context…",
  emptyText,
  className,
}: ContextPickerProps) {
  const baseId = uid(useId());
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  usePanelPosition(open, panelRef);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (disabled && open) setOpen(false);
  }, [disabled, open]);

  function close(returnFocus: boolean) {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus({ preventScroll: true });
  }

  return (
    <div ref={wrapperRef} className={cx("kt-picker", className)}>
      <button
        ref={triggerRef}
        type="button"
        className="kt-chat-iconbtn kt-chat-at"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${baseId}-context-list` : undefined}
        aria-label={label}
        title="Add context (@)"
        onClick={() => setOpen((prev) => !prev)}
      >
        <AtSign aria-hidden="true" />
      </button>
      {open && (
        <PickerPanel
          id={`${baseId}-context`}
          panelRef={panelRef}
          panelLabel={label}
          listLabel="Context and knowledge"
          searchLabel="Search context and knowledge"
          placeholder={searchPlaceholder}
          items={contexts}
          getKey={(item) => item.id}
          getSearchText={contextText}
          renderIcon={(item) => (
            <span className="kt-chat-opt-ic" aria-hidden="true">
              {item.icon ?? <FileText />}
            </span>
          )}
          renderCopy={(item) => <ContextCopy item={item} />}
          renderTrailing={() => (
            <span className="kt-chat-opt-add" aria-hidden="true">
              <Plus />
            </span>
          )}
          emptyText={(query) =>
            emptyText ? emptyText(query) : <>No context matches “{query}”.</>
          }
          onEscape={() => close(true)}
          onPick={(item) => {
            close(false);
            triggerRef.current?.focus({ preventScroll: true });
            onSelect(item);
          }}
        />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Attachments                                                                */
/* -------------------------------------------------------------------------- */

export type AttachmentStatus = "ready" | "uploading" | "processing" | "failed";

export interface ChatAttachment {
  id: string;
  name: string;
  size?: number;
  kind?: "file" | "image";
  previewUrl?: string;
  status?: AttachmentStatus;
  progress?: number;
  error?: ReactNode;
  retryable?: boolean;
}

export interface AttachmentChipProps {
  file: ChatAttachment;
  onRemove?: () => void;
  onCancel?: () => void;
  onRetry?: () => void;
  disabled?: boolean;
}

function attachmentStatus(file: ChatAttachment): AttachmentStatus {
  return file.status ?? "ready";
}

export function AttachmentChip({
  file,
  onRemove,
  onCancel,
  onRetry,
  disabled = false,
}: AttachmentChipProps) {
  const isImage = file.kind === "image" || (!!file.previewUrl && !file.kind);
  const status = attachmentStatus(file);
  const busy = status === "uploading" || status === "processing";
  const progress =
    typeof file.progress === "number" && Number.isFinite(file.progress)
      ? Math.max(0, Math.min(100, Math.round(file.progress)))
      : null;
  const statusText =
    status === "uploading"
      ? progress == null
        ? "Uploading…"
        : `Uploading ${progress}%`
      : status === "processing"
        ? "Processing…"
        : formatBytes(file.size ?? 0);
  const showError =
    status === "failed" &&
    file.error != null &&
    file.error !== false &&
    file.error !== "";
  return (
    <span className="kt-file-chip" data-status={status}>
      <span className="kt-file-thumb">
        {isImage && file.previewUrl ? (
          <img src={file.previewUrl} alt={`Preview of ${file.name}`} />
        ) : isImage ? (
          <Eye aria-hidden="true" />
        ) : (
          <FileText aria-hidden="true" />
        )}
      </span>
      <span className="kt-file-copy">
        <b title={file.name}>{file.name}</b>
        {showError ? (
          <small className="kt-file-error">{file.error}</small>
        ) : (
          <small>{statusText}</small>
        )}
        {busy ? (
          <span
            className="kt-file-progress"
            role="progressbar"
            aria-label={
              status === "uploading"
                ? `Uploading ${file.name}`
                : `Processing ${file.name}`
            }
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress ?? undefined}
            data-indeterminate={progress == null ? "true" : undefined}
          >
            <i style={{ width: `${progress ?? 35}%` }} />
          </span>
        ) : null}
      </span>
      <span className="kt-file-actions">
        {busy && onCancel ? (
          <button
            type="button"
            className="kt-chat-iconbtn kt-file-x"
            aria-label={`Cancel upload of ${file.name}`}
            title="Cancel upload"
            disabled={disabled}
            onClick={onCancel}
          >
            <X aria-hidden="true" />
          </button>
        ) : null}
        {status === "failed" && onRetry && file.retryable !== false ? (
          <button
            type="button"
            className="kt-chat-iconbtn kt-file-x"
            aria-label={`Retry upload of ${file.name}`}
            title="Retry upload"
            disabled={disabled}
            onClick={onRetry}
          >
            <RefreshCw aria-hidden="true" />
          </button>
        ) : null}
        {!busy && onRemove ? (
          <button
            type="button"
            className="kt-chat-iconbtn kt-file-x"
            aria-label={`Remove ${file.name}`}
            title="Remove"
            disabled={disabled}
            onClick={onRemove}
          >
            <X aria-hidden="true" />
          </button>
        ) : null}
      </span>
    </span>
  );
}

export interface AttachmentListProps {
  files: readonly ChatAttachment[];
  onRemove?: (id: string) => void;
  onCancel?: (id: string) => void;
  onRetry?: (id: string) => void;
  disabled?: boolean;
  label?: string;
  className?: string;
}

export function AttachmentList({
  files,
  onRemove,
  onCancel,
  onRetry,
  disabled = false,
  label = "Attachments",
  className,
}: AttachmentListProps) {
  if (!files.length) return null;
  return (
    <div
      className={cx("kt-chat-files", className)}
      role="group"
      aria-label={label}
    >
      {files.map((file) => (
        <AttachmentChip
          key={file.id}
          file={file}
          disabled={disabled}
          onRemove={onRemove ? () => onRemove(file.id) : undefined}
          onCancel={onCancel ? () => onCancel(file.id) : undefined}
          onRetry={onRetry ? () => onRetry(file.id) : undefined}
        />
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* VoiceInput                                                                 */
/* -------------------------------------------------------------------------- */

export type VoiceState =
  | "idle"
  | "permission-pending"
  | "recording"
  | "processing"
  | "denied"
  | "failed";

export interface VoiceInputProps {
  state?: VoiceState;
  /** Legacy visibility flag. When `state` is omitted, false hides the row. */
  recording?: boolean;
  seconds?: number;
  onCancel?: () => void;
  onStop?: () => void;
  onInsert?: () => void;
  onRetry?: () => void;
  onDismiss?: () => void;
  label?: string;
  cancelLabel?: string;
  stopLabel?: string;
  insertLabel?: string;
  pendingLabel?: string;
  processingLabel?: string;
  deniedMessage?: ReactNode;
  failedMessage?: ReactNode;
  permissionMessage?: ReactNode;
  retryLabel?: string;
  dismissLabel?: string;
  className?: string;
  /** Optional ref used by a parent to manage focus when recording starts. */
  groupRef?: RefObject<HTMLDivElement | null>;
}

export function VoiceInput({
  state,
  recording = true,
  seconds = 0,
  onCancel,
  onStop,
  onInsert,
  onRetry,
  onDismiss,
  label = "Recording",
  cancelLabel,
  stopLabel,
  insertLabel = "Insert transcript",
  pendingLabel,
  processingLabel,
  deniedMessage,
  failedMessage,
  permissionMessage,
  retryLabel,
  dismissLabel,
  className,
  groupRef,
}: VoiceInputProps) {
  const legacy = state === undefined;
  const resolved: VoiceState = state ?? (recording ? "recording" : "idle");
  if (resolved === "idle") return null;

  const isRecording = resolved === "recording";
  const isPending = resolved === "permission-pending";
  const isProcessing = resolved === "processing";
  const isProblem = resolved === "denied" || resolved === "failed";
  const groupLabel = legacy
    ? "Simulated voice recording"
    : resolved === "recording"
      ? "Voice recording"
      : "Voice input";
  const resolvedCancelLabel =
    cancelLabel ?? (legacy ? "Cancel recording" : "Cancel voice input");
  const resolvedStopLabel = stopLabel ?? "Stop recording";
  const resolvedRetryLabel = retryLabel ?? "Retry voice input";
  const resolvedDismissLabel = dismissLabel ?? "Dismiss voice input";
  const statusMessage = isPending
    ? (permissionMessage ?? pendingLabel ?? "Waiting for microphone permission…")
    : isProcessing
      ? (processingLabel ?? "Transcribing…")
      : resolved === "denied"
        ? (deniedMessage ?? "Microphone permission denied.")
        : (failedMessage ?? "Voice input failed.");

  return (
    <div
      ref={groupRef}
      className={cx("kt-voice", className)}
      data-state={resolved}
      role="group"
      aria-label={groupLabel}
      tabIndex={-1}
    >
      {isRecording ? (
        <span className="kt-voice-dot" aria-hidden="true" />
      ) : isProblem ? (
        <CircleAlert className="kt-voice-icon" aria-hidden="true" />
      ) : (
        <LoaderCircle className="kt-voice-icon kt-chat-spin" aria-hidden="true" />
      )}
      <span className="kt-voice-label">
        {isRecording ? (
          <>
            {label}{" "}
            <span className="kt-voice-time">{formatDuration(seconds)}</span>
            {legacy ? (
              <span className="kt-visually-hidden">
                , simulated. No microphone in use.
              </span>
            ) : null}
          </>
        ) : (
          statusMessage
        )}
      </span>
      {isRecording ? (
        <span className="kt-voice-bars" aria-hidden="true">
          {Array.from({ length: 12 }, (_, index) => (
            <i key={index} />
          ))}
        </span>
      ) : null}
      <span className="kt-voice-actions">
        {legacy ? (
          <>
            <button
              type="button"
              className="kt-chat-btn kt-chat-btn-ghost kt-chat-btn-sm"
              aria-label={resolvedCancelLabel}
              onClick={onCancel}
            >
              Cancel
            </button>
            <button
              type="button"
              className="kt-chat-btn kt-chat-btn-secondary kt-chat-btn-sm"
              aria-label={insertLabel}
              onClick={onInsert}
            >
              Insert
            </button>
          </>
        ) : (
          <>
            {isProblem && onRetry ? (
              <button
                type="button"
                className="kt-chat-btn kt-chat-btn-secondary kt-chat-btn-sm"
                aria-label={resolvedRetryLabel}
                onClick={onRetry}
              >
                <RefreshCw aria-hidden="true" />
                <span>Retry</span>
              </button>
            ) : null}
            {isProblem && onDismiss ? (
              <button
                type="button"
                className="kt-chat-btn kt-chat-btn-ghost kt-chat-btn-sm"
                aria-label={resolvedDismissLabel}
                onClick={onDismiss}
              >
                Dismiss
              </button>
            ) : null}
            {!isProblem && onCancel ? (
              <button
                type="button"
                className="kt-chat-btn kt-chat-btn-ghost kt-chat-btn-sm"
                aria-label={resolvedCancelLabel}
                onClick={onCancel}
              >
                Cancel
              </button>
            ) : null}
            {isRecording && onStop ? (
              <button
                type="button"
                className="kt-chat-btn kt-chat-btn-primary kt-chat-btn-sm"
                aria-label={resolvedStopLabel}
                onClick={onStop}
              >
                <Square aria-hidden="true" fill="currentColor" strokeWidth={0} />
                <span>Stop</span>
              </button>
            ) : null}
          </>
        )}
      </span>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* ConversationComposer                                                       */
/* -------------------------------------------------------------------------- */

export type ComposerVariant = "standard" | "agent" | "minimal" | "inline";

export type PermissionMode = "ask" | "auto" | "readonly";

export const PERMISSION_LABELS: Record<PermissionMode, string> = {
  ask: "Ask first",
  auto: "Auto-run safe",
  readonly: "Read-only",
};

export const PERMISSION_NOTES: Record<PermissionMode, string> = {
  ask: "Ask before running tools.",
  auto: "Safe tools run automatically.",
  readonly: "Read-only: no files or actions change.",
};

export const PERMISSION_OPTIONS: readonly {
  value: PermissionMode;
  label: string;
}[] = [
  { value: "ask", label: PERMISSION_LABELS.ask },
  { value: "auto", label: PERMISSION_LABELS.auto },
  { value: "readonly", label: PERMISSION_LABELS.readonly },
];

export interface ToolOption {
  key: string;
  label: string;
  icon?: ReactNode;
}

export interface ToolGroup {
  group: string;
  items: readonly ToolOption[];
}

export interface ComposerVoice {
  /** Host-driven state. When omitted, legacy `recording` controls the row. */
  state?: VoiceState;
  supported?: boolean;
  /** Legacy controlled visibility; false shows only the idle microphone. */
  recording?: boolean;
  seconds?: number;
  onStart?: () => void;
  onStop?: () => void;
  onCancel?: () => void;
  onInsert?: () => void;
  onRetry?: () => void;
  onDismiss?: () => void;
  recordLabel?: string;
  recordingLabel?: string;
  stopLabel?: string;
  cancelLabel?: string;
  insertLabel?: string;
  pendingLabel?: string;
  processingLabel?: string;
  deniedMessage?: ReactNode;
  failedMessage?: ReactNode;
  permissionMessage?: ReactNode;
}

export type ComposerError =
  ReactNode | { title?: ReactNode; message: ReactNode };

export type ComposerModelPickerOptions = Omit<
  ModelPickerProps,
  "models" | "value" | "onChange" | "disabled" | "effort" | "onEffortChange"
>;

export interface ConversationComposerProps {
  variant?: ComposerVariant;
  value: string;
  onChange: (value: string) => void;
  onSend: (message: string) => void;
  onStop?: () => void;
  streaming?: boolean;
  /** A submission is in flight before streaming starts. */
  sending?: boolean;
  /** A stop request is in flight. */
  stopping?: boolean;
  disabled?: boolean;
  label?: string;
  placeholder?: string;
  maxHeight?: number;
  className?: string;
  models?: readonly ModelOption[];
  model?: string;
  onModelChange?: (id: string) => void;
  effort?: string;
  onEffortChange?: (id: string) => void;
  modelPickerOptions?: ComposerModelPickerOptions;
  contexts?: readonly ContextOption[];
  onContextSelect?: (item: ContextOption, nextValue: string) => void;
  attachments?: readonly ChatAttachment[];
  onAttach?: (files: File[]) => void;
  onRemoveAttachment?: (id: string) => void;
  onCancelAttachment?: (id: string) => void;
  onRetryAttachment?: (id: string) => void;
  attachmentError?: ReactNode;
  onDismissAttachmentError?: () => void;
  allowAttachmentOnly?: boolean;
  accept?: string;
  dropLabel?: string;
  toolGroups?: readonly ToolGroup[];
  tools?: readonly string[];
  onToolsChange?: (enabled: string[]) => void;
  toolsNote?: ReactNode;
  permission?: PermissionMode;
  onPermissionChange?: (mode: PermissionMode) => void;
  voice?: ComposerVoice;
  expandable?: boolean;
  expanded?: boolean;
  defaultExpanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  error?: ComposerError;
  errorTitle?: ReactNode;
  onRetry?: () => void;
  onDismissError?: () => void;
  maxLength?: number;
  textareaRef?: Ref<HTMLTextAreaElement>;
  /** Optional non-interactive model label shown when `models` is absent. */
  readOnlyModelLabel?: ReactNode;
  /** Optional host action slot placed on the leading side of the toolbar. */
  leadingTools?: ReactNode;
  /** Optional host action slot placed before voice/send controls. */
  trailingTools?: ReactNode;
}

type ComposerPanel = "context" | "tools";

function composerVoiceState(voice?: ComposerVoice): VoiceState {
  if (!voice) return "idle";
  if (voice.state) return voice.state;
  return voice.recording ? "recording" : "idle";
}

export function ConversationComposer({
  variant = "standard",
  value,
  onChange,
  onSend,
  onStop,
  streaming = false,
  sending = false,
  stopping = false,
  disabled = false,
  label,
  placeholder,
  maxHeight,
  className,
  models,
  model,
  onModelChange,
  effort,
  onEffortChange,
  modelPickerOptions,
  contexts,
  onContextSelect,
  attachments,
  onAttach,
  onRemoveAttachment,
  onCancelAttachment,
  onRetryAttachment,
  attachmentError,
  onDismissAttachmentError,
  allowAttachmentOnly = false,
  accept,
  dropLabel = "Drop files to attach",
  toolGroups,
  tools,
  onToolsChange,
  toolsNote,
  permission,
  onPermissionChange,
  voice,
  expandable,
  expanded: expandedProp,
  defaultExpanded = false,
  onExpandedChange,
  error,
  errorTitle,
  onRetry,
  onDismissError,
  maxLength,
  textareaRef: externalTextareaRef,
  readOnlyModelLabel,
  leadingTools,
  trailingTools,
}: ConversationComposerProps) {
  const baseId = uid(useId());
  const rich = variant === "standard" || variant === "agent";
  const limit = maxHeight ?? (variant === "inline" ? 84 : 132);
  const coarsePointer = useCoarsePointer();
  const guardSubmit = useSubmitGuard();
  const [openPanel, setOpenPanel] = useState<ComposerPanel | null>(null);
  const [contextInitialQuery, setContextInitialQuery] = useState("");
  const contextRangeRef = useRef<{ start: number; end: number } | null>(null);
  const contextFromTypingRef = useRef(false);
  const pendingCaretRef = useRef<number | null>(null);
  const composingRef = useRef(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const setTextareaNode = useCallback(
    (node: HTMLTextAreaElement | null) => {
      textareaRef.current = node;
      if (typeof externalTextareaRef === "function") {
        externalTextareaRef(node);
      } else if (externalTextareaRef) {
        (externalTextareaRef as { current: HTMLTextAreaElement | null }).current =
          node;
      }
    },
    [externalTextareaRef],
  );
  const mirrorRef = useRef<HTMLDivElement>(null);
  const barLeftRef = useRef<HTMLDivElement>(null);
  const barRightRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachRef = useRef<HTMLButtonElement>(null);
  const contextTriggerRef = useRef<HTMLButtonElement>(null);
  const toolsTriggerRef = useRef<HTMLButtonElement>(null);
  const voiceTriggerRef = useRef<HTMLButtonElement>(null);
  const voiceGroupRef = useRef<HTMLDivElement>(null);
  const voiceEndedRef = useRef<"cancel" | "insert" | "stop" | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const dragDepthRef = useRef(0);
  const expandedSnapshotRef = useRef<{
    start: number;
    end: number;
    scrollTop: number;
  } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [layout, setLayout] = useState<"inline" | "stacked">("stacked");
  const layoutRef = useRef<"inline" | "stacked">("stacked");
  const [longDraft, setLongDraft] = useState(false);
  const [internalExpanded, setInternalExpanded] = useState(defaultExpanded);

  const canExpand = expandable ?? rich;
  const expanded = canExpand && (expandedProp ?? internalExpanded);
  const attachmentList = rich ? (attachments ?? []) : [];
  const hasAttachments = attachmentList.length > 0;
  const readyAttachments = attachmentList.filter(
    (file) => (file.status ?? "ready") === "ready",
  );
  const attachmentBusy = attachmentList.some(
    (file) => file.status === "uploading" || file.status === "processing",
  );
  const attachmentFailed = attachmentList.some(
    (file) => file.status === "failed",
  );
  const activeVoice =
    rich && voice && voice.supported !== false ? voice : undefined;
  const voiceSupported = Boolean(activeVoice);
  const voiceState = composerVoiceState(activeVoice);
  const voiceRecording = voiceState === "recording";
  const legacyVoice = activeVoice?.state === undefined;
  const previousVoiceStateRef = useRef<VoiceState>(voiceState);
  const hasModels = rich && Boolean(models?.length);
  const hasValue = value.trim().length > 0;
  const canSend =
    hasValue ||
    (allowAttachmentOnly &&
      readyAttachments.length > 0 &&
      !attachmentBusy &&
      !attachmentFailed);
  const enabledTools = tools ?? [];
  const enabledCount = toolGroups
    ? toolGroups.reduce(
        (total, group) =>
          total +
          group.items.filter((item) => enabledTools.includes(item.key)).length,
        0,
      )
    : 0;
  const showError = error != null && error !== false && error !== "";
  const errorObject =
    typeof error === "object" && error !== null && "message" in error
      ? (error as { title?: ReactNode; message: ReactNode })
      : null;
  const errorMessage: ReactNode = errorObject
    ? errorObject.message
    : (error as ReactNode);
  const resolvedErrorTitle =
    errorTitle ?? errorObject?.title ?? "Message not sent";
  const hintId = `${baseId}-hint`;
  const inputId = `${baseId}-input`;
  const resolvedLabel =
    label ??
    (variant === "agent"
      ? "Agent message"
      : variant === "minimal"
        ? "Message"
        : variant === "inline"
          ? "Reply"
          : "Message");
  const resolvedPlaceholder =
    placeholder ?? (variant === "inline" ? "Reply in thread…" : "Message…");
  const micLabel =
    activeVoice?.recordLabel ??
    (legacyVoice ? "Record simulated voice message" : "Record voice message");

  useAutoGrowTextarea(textareaRef, value, limit, !rich);

  function closePanel(returnFocus: boolean) {
    const panel = openPanel;
    const fromTyping = contextFromTypingRef.current;
    setOpenPanel(null);
    contextRangeRef.current = null;
    contextFromTypingRef.current = false;
    if (!returnFocus) return;
    const target =
      panel === "context" && fromTyping
        ? textareaRef.current
        : panel === "context"
          ? contextTriggerRef.current
          : toolsTriggerRef.current;
    target?.focus({ preventScroll: true });
  }

  function togglePanel(panel: ComposerPanel) {
    if (openPanel === panel) {
      closePanel(true);
      return;
    }
    contextRangeRef.current = null;
    contextFromTypingRef.current = false;
    if (panel === "context") setContextInitialQuery("");
    setOpenPanel(panel);
  }

  usePanelPosition(openPanel !== null, panelRef);

  useEffect(() => {
    if (!openPanel) return;
    function onPointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpenPanel(null);
        contextRangeRef.current = null;
        contextFromTypingRef.current = false;
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [openPanel]);

  useEffect(() => {
    if (!disabled || !openPanel) return;
    setOpenPanel(null);
    contextRangeRef.current = null;
    contextFromTypingRef.current = false;
  }, [disabled, openPanel]);

  useLayoutEffect(() => {
    if (!rich) return;
    const root = rootRef.current;
    const area = textareaRef.current;
    const mirror = mirrorRef.current;
    if (!root || !area || !mirror) return;

    function fit() {
      const rootEl = rootRef.current;
      const areaEl = textareaRef.current;
      const mirrorEl = mirrorRef.current;
      if (!rootEl || !areaEl || !mirrorEl) return;
      const style = getComputedStyle(areaEl);
      const lineHeight =
        parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.55 || 22;
      const padTop = parseFloat(style.paddingTop) || 0;
      const padBottom = parseFloat(style.paddingBottom) || 0;
      const singleLine = Math.max(22, lineHeight + padTop + padBottom);
      const rootStyle = getComputedStyle(rootEl);
      const rootPad =
        (parseFloat(rootStyle.paddingLeft) || 0) +
        (parseFloat(rootStyle.paddingRight) || 0);
      const gap = (parseFloat(rootStyle.columnGap) || 0) * 2;
      const rootWidth = rootEl.clientWidth;
      const leftWidth =
        barLeftRef.current?.getBoundingClientRect().width ?? 0;
      const rightWidth =
        barRightRef.current?.getBoundingClientRect().width ?? 0;
      const minEditor = 84;
      const inlineWidth = Math.max(
        0,
        rootWidth - rootPad - leftWidth - rightWidth - gap,
      );
      const inlineFits =
        rootWidth >= leftWidth + rightWidth + minEditor + rootPad + gap;

      mirrorEl.style.width = `${inlineWidth}px`;
      mirrorEl.textContent = value || " ";
      const wouldWrapInline = mirrorEl.scrollHeight > singleLine + 1;
      const hasNewline = value.includes("\n");
      const needsStacked =
        expanded ||
        !inlineFits ||
        hasNewline ||
        wouldWrapInline ||
        hasAttachments ||
        voiceState !== "idle";
      const nextLayout = needsStacked ? "stacked" : "inline";
      if (layoutRef.current !== nextLayout) {
        layoutRef.current = nextLayout;
        setLayout(nextLayout);
      }

      if (expanded) {
        areaEl.style.height = "";
        areaEl.style.overflowY = "auto";
        return;
      }

      areaEl.style.height = "auto";
      const scrollHeight = areaEl.scrollHeight;
      const nextHeight = Math.max(singleLine, Math.min(scrollHeight, limit));
      areaEl.style.height = `${nextHeight}px`;
      areaEl.style.overflowY = scrollHeight > limit ? "auto" : "hidden";
      const isLong =
        hasNewline ||
        scrollHeight > limit + 1 ||
        (wouldWrapInline && mirrorEl.scrollHeight > limit + 1);
      setLongDraft(isLong);
    }

    fit();
    return observeComposerMetrics(root, fit, [
      textareaRef.current,
      barLeftRef.current,
      barRightRef.current,
      mirrorRef.current,
    ]);
  }, [
    rich,
    value,
    limit,
    expanded,
    hasAttachments,
    voiceState,
    layout,
  ]);

  useLayoutEffect(() => {
    const snapshot = expandedSnapshotRef.current;
    if (!snapshot) return;
    expandedSnapshotRef.current = null;
    const area = textareaRef.current;
    if (!area) return;
    area.focus({ preventScroll: true });
    try {
      area.setSelectionRange(snapshot.start, snapshot.end);
    } catch {
      /* Selection can be unavailable while hidden. */
    }
    area.scrollTop = snapshot.scrollTop;
  }, [expanded]);

  useEffect(() => {
    const caret = pendingCaretRef.current;
    if (caret == null) return;
    const el = textareaRef.current;
    if (!el) return;
    pendingCaretRef.current = null;
    el.focus({ preventScroll: true });
    try {
      el.setSelectionRange(caret, caret);
    } catch {
      /* Selection can be unavailable while hidden. */
    }
  }, [value]);

  useEffect(() => {
    const previous = previousVoiceStateRef.current;
    previousVoiceStateRef.current = voiceState;
    if (!rich || !voiceSupported || previous === voiceState) return;
    if (voiceState !== "idle") {
      const active = document.activeElement;
      const shouldFocus =
        active === document.body ||
        active === voiceTriggerRef.current ||
        Boolean(voiceGroupRef.current?.contains(active));
      if (shouldFocus) voiceGroupRef.current?.focus({ preventScroll: true });
      return;
    }
    const ended = voiceEndedRef.current;
    voiceEndedRef.current = null;
    if (ended === "insert" || ended === "stop") {
      textareaRef.current?.focus({ preventScroll: true });
      return;
    }
    if (ended === "cancel") {
      const trigger = voiceTriggerRef.current;
      (trigger && !trigger.disabled ? trigger : textareaRef.current)?.focus({
        preventScroll: true,
      });
      return;
    }
    const active = document.activeElement;
    if (active === document.body) {
      const trigger = voiceTriggerRef.current;
      (trigger && !trigger.disabled ? trigger : textareaRef.current)?.focus({
        preventScroll: true,
      });
    }
  }, [rich, voiceSupported, voiceState]);

  useEffect(() => {
    if (!dragging) return;
    function reset() {
      dragDepthRef.current = 0;
      setDragging(false);
    }
    window.addEventListener("dragend", reset);
    window.addEventListener("drop", reset);
    return () => {
      window.removeEventListener("dragend", reset);
      window.removeEventListener("drop", reset);
    };
  }, [dragging]);

  function applyExpanded(next: boolean) {
    if (!canExpand) return;
    const area = textareaRef.current;
    if (area) {
      expandedSnapshotRef.current = {
        start: area.selectionStart ?? area.value.length,
        end: area.selectionEnd ?? area.value.length,
        scrollTop: area.scrollTop,
      };
    }
    if (openPanel) closePanel(false);
    if (expandedProp === undefined) setInternalExpanded(next);
    onExpandedChange?.(next);
  }

  function sendOrStop() {
    if (disabled || sending) return;
    if (streaming) {
      if (!stopping) onStop?.();
      return;
    }
    if (voiceRecording || attachmentBusy || attachmentFailed) return;
    const text = value.trim();
    const attachmentOnly =
      !text && allowAttachmentOnly && readyAttachments.length > 0;
    if (!text && !attachmentOnly) return;
    if (
      !guardSubmit(
        `${text}\u0000${
          attachmentOnly ? readyAttachments.map((file) => file.id).join(",") : ""
        }`,
      )
    )
      return;
    if (openPanel) closePanel(false);
    onSend(text);
  }

  function detectMention(next: string, caret: number) {
    if (!contexts?.length) return;
    const before = next.slice(0, caret);
    const match = /(?:^|[\s(])@([^\s@]*)$/.exec(before);
    if (match) {
      const at = before.lastIndexOf("@");
      contextRangeRef.current = { start: at, end: caret };
      contextFromTypingRef.current = true;
      setContextInitialQuery(match[1] ?? "");
      setOpenPanel("context");
    } else if (openPanel === "context" && contextFromTypingRef.current) {
      setOpenPanel(null);
      contextRangeRef.current = null;
      contextFromTypingRef.current = false;
    }
  }

  function insertContext(item: ContextOption) {
    const token = `@${item.label} `;
    const range = contextRangeRef.current;
    const el = textareaRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? start;
    let next: string;
    let caret: number;
    if (range) {
      next = value.slice(0, range.start) + token + value.slice(range.end);
      caret = range.start + token.length;
    } else {
      const pre = start > 0 && !/\s/.test(value[start - 1] ?? "") ? " " : "";
      next = value.slice(0, start) + pre + token + value.slice(end);
      caret = start + pre.length + token.length;
    }
    pendingCaretRef.current = caret;
    onChange(next);
    onContextSelect?.(item, next);
    closePanel(false);
    textareaRef.current?.focus({ preventScroll: true });
  }

  function removeAttachment(id: string) {
    onRemoveAttachment?.(id);
    (attachRef.current ?? textareaRef.current)?.focus({
      preventScroll: true,
    });
  }

  function cancelAttachment(id: string) {
    onCancelAttachment?.(id);
    (attachRef.current ?? textareaRef.current)?.focus({
      preventScroll: true,
    });
  }

  function retryAttachment(id: string) {
    onRetryAttachment?.(id);
    (attachRef.current ?? textareaRef.current)?.focus({
      preventScroll: true,
    });
  }

  function toggleTool(key: string, checked: boolean) {
    const current = enabledTools;
    const next: string[] = checked
      ? current.includes(key)
        ? [...current]
        : [...current, key]
      : current.filter((item) => item !== key);
    onToolsChange?.(next);
  }

  function onRootKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Escape" || event.defaultPrevented) return;
    if (openPanel) {
      event.preventDefault();
      event.stopPropagation();
      closePanel(true);
      return;
    }
    if (expanded) {
      event.preventDefault();
      event.stopPropagation();
      applyExpanded(false);
    }
  }

  const sendDisabled =
    disabled ||
    sending ||
    (streaming
      ? false
      : !canSend || attachmentBusy || attachmentFailed || voiceRecording);
  const actionButton = streaming ? (
    onStop ? (
      <button
        type="button"
        className="kt-chat-send"
        data-streaming="true"
        data-stopping={stopping ? "true" : undefined}
        disabled={disabled || stopping}
        aria-label={stopping ? "Stopping generation" : "Stop generating"}
        title={stopping ? "Stopping…" : "Stop"}
        onClick={() => {
          if (!disabled && !stopping) onStop();
        }}
      >
        {stopping ? (
          <LoaderCircle className="kt-chat-spin" aria-hidden="true" />
        ) : (
          <Square aria-hidden="true" fill="currentColor" strokeWidth={0} />
        )}
      </button>
    ) : (
      <span
        className="kt-chat-send kt-chat-send-busy"
        role="status"
        aria-label="Generating reply"
        title="Generating"
      >
        <LoaderCircle className="kt-chat-spin" aria-hidden="true" />
      </span>
    )
  ) : (
    <button
      type="button"
      className="kt-chat-send"
      data-sending={sending ? "true" : undefined}
      disabled={sendDisabled}
      aria-label={sending ? "Sending message" : "Send message"}
      title={sending ? "Sending…" : "Send"}
      onClick={sendOrStop}
    >
      {sending ? (
        <LoaderCircle className="kt-chat-spin" aria-hidden="true" />
      ) : (
        <ArrowUp aria-hidden="true" />
      )}
    </button>
  );

  const textarea = (
    <>
      <label className="kt-visually-hidden" htmlFor={inputId}>
        {resolvedLabel}
      </label>
      <textarea
        ref={setTextareaNode}
        id={inputId}
        className="kt-chat-input"
        rows={1}
        maxLength={maxLength}
        placeholder={resolvedPlaceholder}
        disabled={disabled}
        value={value}
        aria-describedby={hintId}
        spellCheck
        autoComplete="off"
        autoCapitalize="sentences"
        enterKeyHint={coarsePointer ? "enter" : "send"}
        onChange={(event) => {
          const next = event.target.value;
          onChange(next);
          if (rich) {
            detectMention(next, event.target.selectionStart ?? next.length);
          }
        }}
        onCompositionStart={() => {
          composingRef.current = true;
        }}
        onCompositionEnd={() => {
          composingRef.current = false;
        }}
        onPaste={(event) => {
          if (!rich || !onAttach || disabled) return;
          const files = Array.from(event.clipboardData?.files ?? []);
          if (!files.length) return;
          onAttach(files);
          if (!event.clipboardData?.getData("text/plain")) event.preventDefault();
        }}
        onKeyDown={(event) => {
          if (
            !shouldSubmitOnEnter(event, coarsePointer, composingRef.current)
          )
            return;
          event.preventDefault();
          sendOrStop();
        }}
      />
      <span className="kt-visually-hidden" id={hintId}>
        {coarsePointer
          ? "Press Enter for a new line, then use Send."
          : "Press Enter to send, Shift+Enter for a new line."}
      </span>
    </>
  );

  const errorBlock = showError ? (
    <div className="kt-chat-error" role="alert">
      <CircleAlert aria-hidden="true" />
      <div className="kt-chat-error-copy">
        <b>{resolvedErrorTitle}</b>
        <span>{errorMessage}</span>
      </div>
      {onRetry ? (
        <button
          type="button"
          className="kt-chat-btn kt-chat-btn-secondary kt-chat-btn-sm"
          disabled={disabled}
          onClick={() => {
            onRetry?.();
            textareaRef.current?.focus({ preventScroll: true });
          }}
        >
          <RefreshCw aria-hidden="true" />
          <span>Retry</span>
        </button>
      ) : null}
      {onDismissError ? (
        <button
          type="button"
          className="kt-chat-iconbtn kt-chat-error-x"
          aria-label="Dismiss error"
          title="Dismiss"
          disabled={disabled}
          onClick={() => {
            onDismissError();
            textareaRef.current?.focus({ preventScroll: true });
          }}
        >
          <X aria-hidden="true" />
        </button>
      ) : null}
    </div>
  ) : null;

  if (!rich) {
    return (
      <div className={cx("kt-chat-composer-wrap", className)}>
        <div
          ref={rootRef}
          className={cx(
            "kt-chat-composer",
            `kt-chat-composer-${variant}`,
          )}
          data-variant={variant}
          data-disabled={disabled ? "true" : undefined}
          data-streaming={streaming ? "true" : undefined}
          data-sending={sending ? "true" : undefined}
          data-stopping={stopping ? "true" : undefined}
          aria-busy={sending || streaming ? true : undefined}
          onKeyDown={onRootKeyDown}
        >
          {leadingTools != null ? (
            <div className="kt-chat-tools-slot kt-chat-tools-leading">
              {leadingTools}
            </div>
          ) : null}
          {textarea}
          {trailingTools != null ? (
            <div className="kt-chat-tools-slot kt-chat-tools-trailing">
              {trailingTools}
            </div>
          ) : null}
          {actionButton}
        </div>
        {errorBlock}
      </div>
    );
  }

  const {
    onOpenChange: onModelPickerOpenChange,
    ...restModelPickerOptions
  } = modelPickerOptions ?? {};

  return (
    <div
      className={cx("kt-chat-composer-wrap", className)}
      data-expanded={expanded ? "true" : undefined}
    >
      {expanded ? (
        <div
          className="kt-chat-scrim"
          aria-hidden="true"
          onClick={() => applyExpanded(false)}
        />
      ) : null}
      <div
        ref={rootRef}
        className="kt-chat-composer kt-chat-composer-rich"
        data-variant={variant}
        data-layout={layout}
        data-expanded={expanded ? "true" : undefined}
        data-disabled={disabled ? "true" : undefined}
        data-streaming={streaming ? "true" : undefined}
        data-sending={sending ? "true" : undefined}
        data-stopping={stopping ? "true" : undefined}
        data-dragging={dragging ? "true" : undefined}
        aria-busy={sending || streaming ? true : undefined}
        onKeyDown={onRootKeyDown}
        onDragEnter={(event) => {
          if (
            !onAttach ||
            disabled ||
            !Array.from(event.dataTransfer.types).includes("Files")
          )
            return;
          event.preventDefault();
          dragDepthRef.current += 1;
          setDragging(true);
        }}
        onDragOver={(event) => {
          if (
            !onAttach ||
            disabled ||
            !Array.from(event.dataTransfer.types).includes("Files")
          )
            return;
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
        }}
        onDragLeave={(event) => {
          if (!onAttach || disabled) return;
          dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
          if (dragDepthRef.current === 0) setDragging(false);
        }}
        onDrop={(event) => {
          if (!onAttach || disabled) return;
          const files = Array.from(event.dataTransfer.files ?? []);
          dragDepthRef.current = 0;
          setDragging(false);
          if (!files.length) return;
          event.preventDefault();
          onAttach(files);
        }}
      >
        {hasAttachments ? (
          <AttachmentList
            files={attachmentList}
            disabled={disabled}
            onRemove={removeAttachment}
            onCancel={onCancelAttachment ? cancelAttachment : undefined}
            onRetry={onRetryAttachment ? retryAttachment : undefined}
          />
        ) : null}
        {voiceSupported && voiceState !== "idle" ? (
          <VoiceInput
            groupRef={voiceGroupRef}
            state={activeVoice?.state}
            recording={activeVoice?.recording}
            seconds={activeVoice?.seconds ?? 0}
            label={activeVoice?.recordingLabel}
            stopLabel={activeVoice?.stopLabel}
            cancelLabel={activeVoice?.cancelLabel}
            insertLabel={activeVoice?.insertLabel}
            pendingLabel={activeVoice?.pendingLabel}
            processingLabel={activeVoice?.processingLabel}
            deniedMessage={activeVoice?.deniedMessage}
            failedMessage={activeVoice?.failedMessage}
            permissionMessage={activeVoice?.permissionMessage}
            onStop={
              activeVoice?.onStop
                ? () => {
                    voiceEndedRef.current = "stop";
                    activeVoice.onStop?.();
                  }
                : undefined
            }
            onCancel={
              activeVoice?.onCancel
                ? () => {
                    voiceEndedRef.current = "cancel";
                    activeVoice.onCancel?.();
                  }
                : undefined
            }
            onInsert={
              activeVoice?.onInsert
                ? () => {
                    voiceEndedRef.current = "insert";
                    activeVoice.onInsert?.();
                  }
                : undefined
            }
            onRetry={activeVoice?.onRetry}
            onDismiss={activeVoice?.onDismiss}
          />
        ) : null}
        <div className="kt-chat-editor">
          {textarea}
          <div ref={mirrorRef} className="kt-chat-mirror" aria-hidden="true" />
        </div>
        <div className="kt-chat-bar">
          <div ref={barLeftRef} className="kt-chat-bar-left">
            {onAttach ? (
              <>
                <button
                  ref={attachRef}
                  type="button"
                  className="kt-chat-iconbtn"
                  aria-label="Attach files"
                  title="Attach files"
                  disabled={disabled}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Paperclip aria-hidden="true" />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  hidden
                  accept={accept}
                  disabled={disabled}
                  aria-label="Upload attachments"
                  onChange={(event) => {
                    const files = Array.from(event.target.files ?? []);
                    event.target.value = "";
                    if (files.length) onAttach(files);
                  }}
                />
              </>
            ) : null}
            {contexts?.length ? (
              <button
                ref={contextTriggerRef}
                type="button"
                className="kt-chat-iconbtn kt-chat-at"
                disabled={disabled}
                aria-haspopup="listbox"
                aria-expanded={openPanel === "context"}
                aria-controls={
                  openPanel === "context" ? `${baseId}-context-list` : undefined
                }
                aria-label="Add context"
                title="Add context (@)"
                onClick={() => togglePanel("context")}
              >
                <AtSign aria-hidden="true" />
              </button>
            ) : null}
            {leadingTools != null ? (
              <div className="kt-chat-tools-slot kt-chat-tools-leading">
                {leadingTools}
              </div>
            ) : null}
            {attachmentError ? (
              <span className="kt-chat-attach-error" role="alert">
                <CircleAlert aria-hidden="true" />
                <span>{attachmentError}</span>
                {onDismissAttachmentError ? (
                  <button
                    type="button"
                    className="kt-chat-iconbtn kt-file-x"
                    aria-label="Dismiss attachment error"
                    title="Dismiss"
                    disabled={disabled}
                    onClick={() => {
                      onDismissAttachmentError();
                      (attachRef.current ?? textareaRef.current)?.focus({
                        preventScroll: true,
                      });
                    }}
                  >
                    <X aria-hidden="true" />
                  </button>
                ) : null}
              </span>
            ) : null}
          </div>
          <div ref={barRightRef} className="kt-chat-bar-right">
            {hasModels ? (
              <span
                className="kt-chat-model-slot"
                onPointerDown={() => {
                  if (openPanel) closePanel(false);
                }}
              >
                <ModelPicker
                  models={models ?? []}
                  value={model ?? ""}
                  onChange={(id) => onModelChange?.(id)}
                  disabled={disabled}
                  effort={effort}
                  onEffortChange={onEffortChange}
                  {...restModelPickerOptions}
                  onOpenChange={(open) => {
                    if (open && openPanel) closePanel(false);
                    onModelPickerOpenChange?.(open);
                  }}
                />
              </span>
            ) : readOnlyModelLabel != null ? (
              <span
                className="kt-chat-model kt-model-readonly"
                data-readonly="true"
              >
                {readOnlyModelLabel}
              </span>
            ) : null}
            {toolGroups?.length ? (
              <button
                ref={toolsTriggerRef}
                type="button"
                className="kt-chat-toolbtn"
                disabled={disabled}
                aria-expanded={openPanel === "tools"}
                aria-controls={
                  openPanel === "tools" ? `${baseId}-tools` : undefined
                }
                aria-label={`Tools and integrations, ${enabledCount} enabled`}
                title="Tools and integrations"
                onClick={() => togglePanel("tools")}
              >
                <Wrench aria-hidden="true" />
                <span>Tools</span>
                <span className="kt-chat-count" aria-hidden="true">
                  {enabledCount}
                </span>
              </button>
            ) : null}
            {permission !== undefined && onPermissionChange ? (
              <div className="kt-chat-perm">
                <Select
                  id={`${baseId}-perm`}
                  className="kt-chat-perm-select"
                  size="sm"
                  placement="bottom-end"
                  aria-label="Tool permissions"
                  disabled={disabled}
                  value={permission}
                  options={PERMISSION_OPTIONS}
                  onChange={(next) => onPermissionChange(next)}
                />
              </div>
            ) : null}
            {canExpand && (expanded || longDraft) ? (
              <button
                type="button"
                className="kt-chat-btn kt-chat-btn-ghost kt-chat-btn-sm kt-chat-expand"
                disabled={disabled}
                aria-label={expanded ? "Collapse editor" : "Expand editor"}
                title={expanded ? "Collapse editor" : "Expand editor"}
                onClick={() => applyExpanded(!expanded)}
              >
                {expanded ? (
                  <Minimize2 aria-hidden="true" />
                ) : (
                  <Maximize2 aria-hidden="true" />
                )}
                {expanded && <span>Collapse</span>}
              </button>
            ) : null}
            {trailingTools != null ? (
              <div className="kt-chat-tools-slot kt-chat-tools-trailing">
                {trailingTools}
              </div>
            ) : null}
            {voiceSupported &&
            (activeVoice?.onStart || voiceState !== "idle") ? (
              <button
                ref={voiceTriggerRef}
                type="button"
                className="kt-chat-iconbtn"
                disabled={disabled || voiceState !== "idle"}
                aria-label={micLabel}
                aria-pressed={voiceState === "recording"}
                title={legacyVoice ? "Simulated voice" : "Voice input"}
                onClick={() => {
                  if (voiceState === "idle") activeVoice?.onStart?.();
                }}
              >
                <Mic aria-hidden="true" />
              </button>
            ) : null}
            {actionButton}
          </div>
        </div>
        {openPanel === "context" && contexts ? (
          <PickerPanel
            id={`${baseId}-context`}
            panelRef={panelRef}
            panelLabel="Add context"
            listLabel="Context and knowledge"
            searchLabel="Search context and knowledge"
            placeholder="Search context…"
            items={contexts}
            initialQuery={contextInitialQuery}
            getKey={(item) => item.id}
            getSearchText={contextText}
            renderIcon={(item) => (
              <span className="kt-chat-opt-ic" aria-hidden="true">
                {item.icon ?? <FileText />}
              </span>
            )}
            renderCopy={(item) => <ContextCopy item={item} />}
            renderTrailing={() => (
              <span className="kt-chat-opt-add" aria-hidden="true">
                <Plus />
              </span>
            )}
            emptyText={(query) => <>No context matches “{query}”.</>}
            onEscape={() => closePanel(true)}
            onPick={insertContext}
          />
        ) : null}
        {openPanel === "tools" && toolGroups?.length ? (
          <div
            ref={panelRef}
            id={`${baseId}-tools`}
            className="kt-chat-pop kt-chat-pop-tools"
            role="group"
            aria-label="Tools and integrations"
          >
            <div className="kt-chat-pop-head">Tools &amp; integrations</div>
            {toolGroups.map((group) => (
              <div key={group.group}>
                <div className="kt-chat-pop-group">{group.group}</div>
                {group.items.map((item) => {
                  const checkId = `${baseId}-tool-${item.key}`;
                  return (
                    <label
                      key={item.key}
                      className="kt-chat-check"
                      htmlFor={checkId}
                    >
                      <input
                        className="kt-chat-cb"
                        type="checkbox"
                        id={checkId}
                        checked={enabledTools.includes(item.key)}
                        onChange={(event) =>
                          toggleTool(item.key, event.target.checked)
                        }
                      />
                      {item.icon ? (
                        <span className="kt-chat-check-ic" aria-hidden="true">
                          {item.icon}
                        </span>
                      ) : null}
                      <span className="kt-chat-check-label">
                        {item.label}
                      </span>
                    </label>
                  );
                })}
              </div>
            ))}
            <div className="kt-chat-pop-foot">
              {toolsNote ?? "Applies to the next message."}
            </div>
          </div>
        ) : null}
        {dragging ? (
          <div className="kt-chat-drop" aria-hidden="true">
            <Paperclip aria-hidden="true" />
            <span>{dropLabel}</span>
          </div>
        ) : null}
      </div>
      {errorBlock}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* MessageBubble                                                              */
/* -------------------------------------------------------------------------- */

export type MessageRole = "user" | "assistant";
export type MessageFeedback = "up" | "down";
export type MessageAction = "copy" | "retry" | "feedback" | "branch" | "edit";
export type MessageActivity =
  | "streaming"
  | "interrupted"
  | "cancelled"
  | "failed";

export interface MessageCitation {
  id?: string;
  index?: ReactNode;
  title: ReactNode;
  url?: string;
  source?: ReactNode;
  snippet?: ReactNode;
}

export interface MessageFile {
  id?: string;
  name: ReactNode;
  meta?: ReactNode;
  size?: ReactNode;
  url?: string;
  href?: string;
  icon?: ReactNode;
  download?: boolean;
  onOpen?: () => void;
}

export interface MessageBubbleProps {
  role?: MessageRole;
  author?: ReactNode;
  time?: ReactNode;
  avatar?: ReactNode;
  badge?: ReactNode;
  regenerated?: number;
  children?: ReactNode;
  /** Safe Markdown source rendered with the shared Markdown renderer. */
  markdown?: string;
  attachments?: readonly ChatAttachment[];
  attachmentsLabel?: string;
  citations?: readonly MessageCitation[];
  citationsLabel?: string;
  files?: readonly MessageFile[];
  filesLabel?: string;
  activity?: MessageActivity;
  activityLabel?: ReactNode;
  error?: ReactNode;
  tools?: ReactNode;
  approval?: ReactNode;
  busy?: boolean;
  busyLabel?: string;
  feedback?: MessageFeedback | null;
  copied?: boolean;
  actions?: readonly MessageAction[];
  onCopy?: () => void;
  onRetry?: () => void;
  onFeedback?: (value: MessageFeedback) => void;
  onBranch?: () => void;
  onEdit?: () => void;
  editing?: boolean;
  editValue?: string;
  editError?: ReactNode;
  onEditChange?: (value: string) => void;
  onEditSave?: () => void;
  onEditCancel?: () => void;
  className?: string;
}

export function MessageBubble({
  role = "assistant",
  author,
  time,
  avatar,
  badge,
  regenerated = 0,
  children,
  markdown,
  attachments,
  attachmentsLabel = "Attachments",
  citations,
  citationsLabel = "Sources",
  files,
  filesLabel = "Files",
  activity,
  activityLabel,
  error,
  tools,
  approval,
  busy = false,
  busyLabel = "Regenerating…",
  feedback = null,
  copied = false,
  actions,
  onCopy,
  onRetry,
  onFeedback,
  onBranch,
  onEdit,
  editing = false,
  editValue,
  editError,
  onEditChange,
  onEditSave,
  onEditCancel,
  className,
}: MessageBubbleProps) {
  const editId = `${uid(useId())}-edit`;
  const editErrId = `${editId}-error`;
  const editRef = useRef<HTMLTextAreaElement>(null);
  const editBtnRef = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  const [localError, setLocalError] = useState<ReactNode>(null);
  const isUser = role === "user";
  const shownError = editError ?? localError;

  useEffect(() => {
    if (editing) {
      const area = editRef.current;
      if (area) {
        area.focus({ preventScroll: true });
        try {
          area.setSelectionRange(area.value.length, area.value.length);
        } catch {
          /* Selection can be unavailable while hidden. */
        }
      }
    } else if (wasEditing.current) {
      editBtnRef.current?.focus({ preventScroll: true });
    }
    if (!editing) setLocalError(null);
    wasEditing.current = editing;
  }, [editing]);

  function allowed(action: MessageAction) {
    if (actions && !actions.includes(action)) return false;
    if (action === "copy") return !!onCopy;
    if (action === "edit") return isUser && !!onEdit;
    if (action === "retry") return !isUser && !!onRetry;
    if (action === "feedback") return !isUser && !!onFeedback;
    if (action === "branch") return !isUser && !!onBranch;
    return false;
  }

  const actionButtons: ReactNode[] = [];
  if (allowed("copy") && onCopy) {
    actionButtons.push(
      <button
        key="copy"
        type="button"
        className="kt-msg-action"
        aria-label={copied ? "Copied" : "Copy message"}
        title={copied ? "Copied" : "Copy"}
        onClick={onCopy}
      >
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      </button>,
    );
  }
  if (allowed("edit") && onEdit) {
    actionButtons.push(
      <button
        key="edit"
        ref={editBtnRef}
        type="button"
        className="kt-msg-action"
        aria-label="Edit message"
        title="Edit"
        onClick={onEdit}
      >
        <Pencil aria-hidden="true" />
      </button>,
    );
  }
  if (allowed("retry") && onRetry) {
    actionButtons.push(
      <button
        key="retry"
        type="button"
        className="kt-msg-action"
        aria-label="Regenerate reply"
        title="Regenerate"
        onClick={onRetry}
      >
        <RefreshCw aria-hidden="true" />
      </button>,
    );
  }
  if (allowed("feedback") && onFeedback) {
    actionButtons.push(
      <button
        key="up"
        type="button"
        className="kt-msg-action"
        aria-label="Helpful reply"
        title="Helpful"
        aria-pressed={feedback === "up"}
        onClick={() => onFeedback("up")}
      >
        <ThumbsUp aria-hidden="true" />
      </button>,
      <button
        key="down"
        type="button"
        className="kt-msg-action"
        aria-label="Not helpful reply"
        title="Not helpful"
        aria-pressed={feedback === "down"}
        onClick={() => onFeedback("down")}
      >
        <ThumbsDown aria-hidden="true" />
      </button>,
    );
  }
  if (allowed("branch") && onBranch) {
    actionButtons.push(
      <button
        key="branch"
        type="button"
        className="kt-msg-action"
        aria-label="Branch from this reply"
        title="Branch from here"
        onClick={onBranch}
      >
        <GitBranch aria-hidden="true" />
      </button>,
    );
  }

  function submitEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!(editValue ?? "").trim()) {
      setLocalError("Message can’t be empty.");
      editRef.current?.focus({ preventScroll: true });
      return;
    }
    onEditSave?.();
  }

  const errorText =
    error != null && error !== false && error !== "" ? error : null;
  const showActivity = activity != null && !(busy && activity === "streaming");
  const activityText =
    activity === "failed"
      ? (activityLabel ?? errorText ?? "Response failed")
      : activity === "interrupted"
        ? (activityLabel ?? "Response interrupted")
        : activity === "cancelled"
          ? (activityLabel ?? "Response stopped")
          : (activityLabel ?? "Streaming…");
  const showError =
    errorText != null && !(activity === "failed" && activityLabel == null);

  return (
    <article className={cx("kt-msg", role, className)} aria-label={typeof author === "string" ? author : isUser ? "You" : "Assistant"}>
      <span className="kt-msg-avatar" data-default={avatar == null || undefined} aria-hidden="true">
        {avatar ?? (isUser ? <User /> : <Bot />)}
      </span>
      <div className="kt-msg-main">
        <div className="kt-msg-top">
          <b data-default={author == null || undefined}>{author ?? (isUser ? "You" : "Assistant")}</b>
          {time ? <span className="kt-msg-time">{time}</span> : null}
          {badge}
          {regenerated > 0 ? (
            <Badge>
              {regenerated > 1 ? `Regenerated ×${regenerated}` : "Regenerated"}
            </Badge>
          ) : null}
        </div>
        {isUser && editing ? (
          <form className="kt-msg-edit" noValidate onSubmit={submitEdit}>
            <label className="kt-visually-hidden" htmlFor={editId}>
              Edit message
            </label>
            <textarea
              ref={editRef}
              id={editId}
              className="kt-chat-textarea"
              rows={3}
              value={editValue ?? ""}
              aria-invalid={shownError ? true : undefined}
              aria-describedby={shownError ? editErrId : undefined}
              onChange={(event) => {
                setLocalError(null);
                onEditChange?.(event.target.value);
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.preventDefault();
                  event.stopPropagation();
                  onEditCancel?.();
                }
              }}
            />
            {shownError ? (
              <p className="kt-chat-error-text" id={editErrId} role="alert">
                {shownError}
              </p>
            ) : null}
            <div className="kt-msg-edit-actions">
              <button
                type="button"
                className="kt-chat-btn kt-chat-btn-ghost kt-chat-btn-sm"
                onClick={onEditCancel}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="kt-chat-btn kt-chat-btn-primary kt-chat-btn-sm"
              >
                Save
              </button>
            </div>
          </form>
        ) : (
          <div
            className={cx(
              "kt-msg-content",
              isUser && markdown == null && "kt-msg-plain",
            )}
          >
            {markdown != null ? <Markdown source={markdown} /> : children}
          </div>
        )}
        {attachments?.length ? (
          <AttachmentList
            files={attachments}
            label={attachmentsLabel}
            className="kt-msg-attachments"
          />
        ) : null}
        {citations?.length ? (
          <ol className="kt-msg-citations" aria-label={citationsLabel}>
            {citations.map((citation, index) => {
              const href = citation.url ? safeLinkUrl(citation.url) : "";
              const external = /^https?:/i.test(href);
              const body = (
                <>
                  <span className="kt-msg-cite-index" aria-hidden="true">
                    {citation.index ?? index + 1}
                  </span>
                  <span className="kt-msg-cite-copy">
                    <span className="kt-msg-cite-title">
                      {citation.title}
                    </span>
                    {citation.source != null ? (
                      <small>{citation.source}</small>
                    ) : null}
                    {citation.snippet != null ? (
                      <span className="kt-msg-cite-snippet">
                        {citation.snippet}
                      </span>
                    ) : null}
                  </span>
                </>
              );
              return (
                <li key={citation.id ?? String(index)}>
                  {href ? (
                    <a
                      className="kt-msg-cite"
                      href={href}
                      target={external ? "_blank" : undefined}
                      rel={external ? "noopener noreferrer" : undefined}
                    >
                      {body}
                    </a>
                  ) : (
                    <span className="kt-msg-cite">{body}</span>
                  )}
                </li>
              );
            })}
          </ol>
        ) : null}
        {files?.length ? (
          <div
            className="kt-msg-files"
            role="group"
            aria-label={filesLabel}
          >
            {files.map((file, index) => {
              const href = file.url
                ? safeLinkUrl(file.url)
                : file.href
                  ? safeLinkUrl(file.href)
                  : "";
              const external = /^https?:/i.test(href);
              const body = (
                <>
                  <span className="kt-msg-file-ic" aria-hidden="true">
                    {file.icon ?? <FileText />}
                  </span>
                  <span className="kt-msg-file-copy">
                    <b>{file.name}</b>
                    {file.meta != null || file.size != null ? (
                      <small>{file.meta ?? file.size}</small>
                    ) : null}
                  </span>
                </>
              );
              const key = file.id ?? String(index);
              if (href) {
                return (
                  <a
                    key={key}
                    className="kt-msg-file"
                    href={href}
                    target={external ? "_blank" : undefined}
                    rel={external ? "noopener noreferrer" : undefined}
                    download={file.download || undefined}
                  >
                    {body}
                  </a>
                );
              }
              if (file.onOpen) {
                return (
                  <button
                    key={key}
                    type="button"
                    className="kt-msg-file"
                    onClick={file.onOpen}
                  >
                    {body}
                  </button>
                );
              }
              return (
                <div key={key} className="kt-msg-file">
                  {body}
                </div>
              );
            })}
          </div>
        ) : null}
        {!isUser && busy ? (
          <div className="kt-msg-stream-note" role="status">
            <span className="kt-spinner" aria-hidden="true" />
            <span>{busyLabel}</span>
          </div>
        ) : null}
        {showActivity ? (
          <div
            className="kt-msg-activity"
            data-activity={activity}
            role={activity === "failed" ? "alert" : "status"}
          >
            {activity === "streaming" ? (
              <span className="kt-spinner" aria-hidden="true" />
            ) : (
              <span className="kt-msg-activity-ic" aria-hidden="true">
                {activity === "failed" ? <CircleAlert /> : <Square />}
              </span>
            )}
            <span>{activityText}</span>
          </div>
        ) : null}
        {showError ? (
          <div className="kt-msg-error" role="alert">
            {error}
          </div>
        ) : null}
        {tools}
        {approval}
        {!editing && actionButtons.length > 0 ? (
          <div
            className="kt-msg-actions"
            role="group"
            aria-label="Message actions"
          >
            {actionButtons}
          </div>
        ) : null}
      </div>
    </article>
  );
}

/* -------------------------------------------------------------------------- */
/* ToolCall                                                                   */
/* -------------------------------------------------------------------------- */

export type ToolStatus =
  | "done"
  | "running"
  | "error"
  | "pending"
  | "denied"
  | "blocked"
  | "awaiting-approval";

const TOOL_STATUS: Record<
  ToolStatus,
  {
    label: string;
    tone: "neutral" | "info" | "danger" | "warning";
    icon: ReactNode;
  }
> = {
  done: { label: "Done", tone: "neutral", icon: <Check /> },
  running: { label: "Running", tone: "info", icon: null },
  error: { label: "Failed", tone: "danger", icon: <CircleAlert /> },
  pending: { label: "Pending", tone: "warning", icon: <Clock /> },
  denied: { label: "Denied", tone: "neutral", icon: <X /> },
  blocked: { label: "Blocked", tone: "danger", icon: <CircleAlert /> },
  "awaiting-approval": {
    label: "Approval required",
    tone: "warning",
    icon: <Lock />,
  },
};

export interface ToolCallProps {
  name: string;
  summary?: string;
  input?: ReactNode;
  result?: ReactNode;
  status?: ToolStatus;
  statusLabel?: string;
  icon?: ReactNode;
  inputLabel?: string;
  resultLabel?: string;
  /** Optional elapsed time or duration copy shown in the summary. */
  duration?: ReactNode;
  /** Optional host metadata shown alongside the status. */
  meta?: ReactNode;
  /** Nested tool calls or details; each child keeps independent disclosure. */
  children?: ReactNode;
  defaultOpen?: boolean;
  className?: string;
}

export function ToolCall({
  name,
  summary,
  input,
  result,
  status = "done",
  statusLabel,
  icon,
  inputLabel = "Input",
  resultLabel = "Result",
  duration,
  meta,
  children,
  defaultOpen = false,
  className,
}: ToolCallProps) {
  const state = TOOL_STATUS[status] ?? TOOL_STATUS.done;
  const hasBody =
    input !== undefined ||
    result !== undefined ||
    hasRenderableChildren(children);
  return (
    <details
      className={cx("kt-tool-call", className)}
      data-status={status}
      aria-busy={status === "running" || status === "pending" || undefined}
      open={defaultOpen || undefined}
    >
      <summary className="kt-tool-summary">
        <span className="kt-tool-ic" aria-hidden="true">
          {icon ?? <Terminal />}
        </span>
        <span className="kt-tool-name">{name}</span>
        {summary ? <span className="kt-tool-desc">{summary}</span> : null}
        {meta != null ? <span className="kt-tool-meta">{meta}</span> : null}
        {duration != null ? (
          <span className="kt-tool-duration">{duration}</span>
        ) : null}
        <Badge tone={state.tone} className="kt-tool-status">
          {status === "running" ? (
            <span className="kt-spinner" aria-hidden="true" />
          ) : (
            <span className="kt-tool-status-ic" aria-hidden="true">
              {state.icon}
            </span>
          )}
          <span>{statusLabel ?? state.label}</span>
        </Badge>
        <span className="kt-tool-chevron" aria-hidden="true">
          <ChevronDown />
        </span>
      </summary>
      {hasBody ? (
        <div className="kt-tool-body">
          {input !== undefined ? (
            <div>
              <span className="kt-tool-label">{inputLabel}</span>
              {typeof input === "string" || typeof input === "number" ? (
                <pre>{input}</pre>
              ) : (
                input
              )}
            </div>
          ) : null}
          {result !== undefined ? (
            <div>
              <span className="kt-tool-label">{resultLabel}</span>
              {typeof result === "string" || typeof result === "number" ? (
                <p>{result}</p>
              ) : (
                result
              )}
            </div>
          ) : null}
          {hasRenderableChildren(children) ? (
            <div className="kt-tool-children">{children}</div>
          ) : null}
        </div>
      ) : null}
    </details>
  );
}

/* -------------------------------------------------------------------------- */
/* ToolApproval                                                               */
/* -------------------------------------------------------------------------- */

export type ApprovalStatus =
  | "pending"
  | "approved"
  | "denied"
  | "failed"
  | "expired";

export interface ToolApprovalProps {
  title: ReactNode;
  detail?: ReactNode;
  /** Additional requested-action context, command or scope. */
  context?: ReactNode;
  /** Optional supplementary metadata such as an expiry countdown. */
  meta?: ReactNode;
  /** When set on a pending approval, hides action buttons and shows this reason. */
  readOnlyReason?: ReactNode;
  status?: ApprovalStatus;
  onApprove?: () => void;
  onDeny?: () => void;
  approveLabel?: string;
  denyLabel?: string;
  pendingText?: ReactNode;
  approvedText?: ReactNode;
  deniedText?: ReactNode;
  failedText?: ReactNode;
  expiredText?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  icon?: ReactNode;
  className?: string;
}

export function ToolApproval({
  title,
  detail,
  context,
  meta,
  readOnlyReason,
  status = "pending",
  onApprove,
  onDeny,
  approveLabel = "Approve",
  denyLabel = "Deny",
  pendingText,
  approvedText = "Approved",
  deniedText = "Denied",
  failedText = "Approval failed",
  expiredText = "Expired",
  onRetry,
  retryLabel = "Retry",
  icon,
  className,
}: ToolApprovalProps) {
  const resultRef = useRef<HTMLDivElement>(null);
  const previous = useRef<ApprovalStatus>(status);
  const [acting, setActing] = useState<{
    action: "approve" | "deny" | "retry";
    status: ApprovalStatus;
  } | null>(null);
  const actingRef = useRef<{
    action: "approve" | "deny" | "retry";
    status: ApprovalStatus;
  } | null>(null);
  const pending = status === "pending";
  const approved = status === "approved";
  const failed = status === "failed";
  const expired = status === "expired";
  const activeAction = acting?.status === status ? acting.action : null;

  useEffect(() => {
    if (previous.current !== status) {
      actingRef.current = null;
      setActing(null);
    }
    if (previous.current === "pending" && status !== "pending") {
      resultRef.current?.focus({ preventScroll: true });
    }
    previous.current = status;
  }, [status]);

  function runAction(action: "approve" | "deny" | "retry") {
    if (actingRef.current?.status === status) return;
    if (action === "approve" && (!onApprove || !pending || readOnlyReason != null)) return;
    if (action === "deny" && (!onDeny || !pending || readOnlyReason != null)) return;
    if (action === "retry" && (!onRetry || !failed)) return;
    const next = { action, status };
    actingRef.current = next;
    setActing(next);
    if (action === "approve") onApprove?.();
    else if (action === "deny") onDeny?.();
    else onRetry?.();
  }

  const busy = activeAction != null;

  return (
    <div
      className={cx("kt-approval", className)}
      data-status={status}
      aria-busy={busy || undefined}
    >
      <div className="kt-approval-head">
        <span className="kt-approval-ic" aria-hidden="true">
          {icon ?? <Lock />}
        </span>
        <div className="kt-approval-copy">
          <b>{title}</b>
          {detail ? <small>{detail}</small> : null}
          {context != null ? (
            <div className="kt-approval-context">{context}</div>
          ) : null}
          {meta != null ? <div className="kt-approval-meta">{meta}</div> : null}
        </div>
      </div>
      {pending ? (
        readOnlyReason != null ? (
          <div className="kt-approval-readonly" role="status">
            {readOnlyReason}
          </div>
        ) : (
          <>
            <div className="kt-approval-actions">
              <button
                type="button"
                className="kt-chat-btn kt-chat-btn-secondary kt-chat-btn-sm"
                disabled={!onDeny}
                aria-disabled={!onDeny || busy || undefined}
                aria-busy={activeAction === "deny" || undefined}
                onClick={() => runAction("deny")}
              >
                {activeAction === "deny" ? (
                  <span className="kt-spinner" aria-hidden="true" />
                ) : null}
                <span>{denyLabel}</span>
              </button>
              <button
                type="button"
                className="kt-chat-btn kt-chat-btn-primary kt-chat-btn-sm"
                disabled={!onApprove}
                aria-disabled={!onApprove || busy || undefined}
                aria-busy={activeAction === "approve" || undefined}
                onClick={() => runAction("approve")}
              >
                {activeAction === "approve" ? (
                  <span className="kt-spinner" aria-hidden="true" />
                ) : (
                  <Check aria-hidden="true" />
                )}
                <span>{approveLabel}</span>
              </button>
            </div>
            {busy || pendingText != null ? (
              <div className="kt-approval-pending" role="status">
                {busy ? <span className="kt-spinner" aria-hidden="true" /> : null}
                <span>{pendingText ?? "Submitting…"}</span>
              </div>
            ) : null}
          </>
        )
      ) : failed ? (
        <>
          <div
            ref={resultRef}
            className="kt-approval-result"
            tabIndex={-1}
            role="alert"
          >
            <span className="kt-approval-result-ic" aria-hidden="true">
              <CircleAlert />
            </span>
            <span>{failedText}</span>
          </div>
          {onRetry ? (
            <div className="kt-approval-actions">
              <button
                type="button"
                className="kt-chat-btn kt-chat-btn-secondary kt-chat-btn-sm"
                aria-disabled={busy || undefined}
                aria-busy={activeAction === "retry" || undefined}
                onClick={() => runAction("retry")}
              >
                {activeAction === "retry" ? (
                  <span className="kt-spinner" aria-hidden="true" />
                ) : (
                  <RefreshCw aria-hidden="true" />
                )}
                <span>{retryLabel}</span>
              </button>
            </div>
          ) : null}
        </>
      ) : (
        <div
          ref={resultRef}
          className="kt-approval-result"
          tabIndex={-1}
          role="status"
        >
          <span className="kt-approval-result-ic" aria-hidden="true">
            {approved ? <CircleCheck /> : expired ? <Clock /> : <X />}
          </span>
          <span>
            {approved ? approvedText : expired ? expiredText : deniedText}
          </span>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Conversation                                                               */
/* -------------------------------------------------------------------------- */

export interface ConversationMessage {
  id: string;
  role: MessageRole;
  author?: ReactNode;
  time?: ReactNode;
  avatar?: ReactNode;
  content?: ReactNode;
  markdown?: string;
  attachments?: readonly ChatAttachment[];
  attachmentsLabel?: string;
  citations?: readonly MessageCitation[];
  citationsLabel?: string;
  files?: readonly MessageFile[];
  filesLabel?: string;
  activity?: MessageActivity;
  activityLabel?: ReactNode;
  error?: ReactNode;
  actions?: readonly MessageAction[];
  badge?: ReactNode;
  regenerated?: number;
  tools?: ReactNode;
  approval?: ReactNode;
  busy?: boolean;
  busyLabel?: string;
  feedback?: MessageFeedback | null;
  copied?: boolean;
  editing?: boolean;
  editValue?: string;
  editError?: ReactNode;
}

export interface ConversationBranch {
  id: string;
  label: string;
  messages: readonly ConversationMessage[];
}

export interface ConversationProps {
  title?: ReactNode;
  /** Card surface (default) or plain transcript for use inside ConversationLayout. */
  variant?: "card" | "plain";
  /** Show the conversation header. Plain conversations default to no header. */
  header?: boolean;
  icon?: ReactNode;
  badge?: ReactNode;
  branches: readonly ConversationBranch[];
  activeBranch: string;
  onBranchChange?: (id: string) => void;
  branchLabel?: ReactNode;
  branchSelectLabel?: string;
  messagesLabel?: string;
  empty?: ReactNode;
  onCopy?: (message: ConversationMessage, branch: string) => void;
  onRetry?: (message: ConversationMessage, branch: string) => void;
  onFeedback?: (
    message: ConversationMessage,
    value: MessageFeedback,
    branch: string,
  ) => void;
  onBranch?: (message: ConversationMessage, branch: string) => void;
  onEdit?: (message: ConversationMessage, branch: string) => void;
  onEditChange?: (message: ConversationMessage, value: string) => void;
  onEditSave?: (message: ConversationMessage, branch: string) => void;
  onEditCancel?: (message: ConversationMessage, branch: string) => void;
  status?: ReactNode;
  className?: string;
  /** Opt in to a bounded, auto-following message body. Manual scroll pauses follow. */
  scrollAnchor?: boolean;
  scrollMaxHeight?: number;
  scrollAnchorThreshold?: number;
  jumpLabel?: string;
}

export function Conversation({
  title = "Conversation",
  variant = "card",
  header,
  icon,
  badge,
  branches,
  activeBranch,
  onBranchChange,
  branchLabel = "Branch",
  branchSelectLabel = "Conversation branch",
  messagesLabel = "Conversation",
  empty = "No messages yet.",
  onCopy,
  onRetry,
  onFeedback,
  onBranch,
  onEdit,
  onEditChange,
  onEditSave,
  onEditCancel,
  status,
  className,
  scrollAnchor = false,
  scrollMaxHeight,
  scrollAnchorThreshold = 32,
  jumpLabel = "Jump to latest",
}: ConversationProps) {
  const branchId = `${uid(useId())}-branch`;
  const branch =
    branches.find((item) => item.id === activeBranch) ?? branches[0];
  const messages = branch?.messages ?? [];
  const branchKey = branch?.id ?? activeBranch;
  const anchor = scrollAnchor === true;
  const bodyRef = useRef<HTMLDivElement>(null);
  const [following, setFollowing] = useState(true);
  const followingRef = useRef(true);
  const threshold =
    Number.isFinite(scrollAnchorThreshold) && scrollAnchorThreshold >= 0
      ? scrollAnchorThreshold
      : 32;
  const anchorStyle =
    anchor &&
    typeof scrollMaxHeight === "number" &&
    Number.isFinite(scrollMaxHeight) &&
    scrollMaxHeight > 0
      ? ({
          "--kt-conv-max-height": `${scrollMaxHeight}px`,
        } as CSSProperties)
      : undefined;

  useLayoutEffect(() => {
    if (!anchor) return;
    followingRef.current = true;
    setFollowing(true);
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [anchor, branchKey]);

  useLayoutEffect(() => {
    if (!anchor) return;
    const el = bodyRef.current;
    if (el && followingRef.current) el.scrollTop = el.scrollHeight;
  });

  useEffect(() => {
    if (!anchor) return;
    const el = bodyRef.current;
    if (!el || typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver(() => {
      const node = bodyRef.current;
      if (node && followingRef.current) node.scrollTop = node.scrollHeight;
    });
    observer.observe(el, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    return () => observer.disconnect();
  }, [anchor]);

  useEffect(() => {
    if (!anchor) return;
    const el = bodyRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      const node = bodyRef.current;
      if (node && followingRef.current) node.scrollTop = node.scrollHeight;
    });
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => observer.disconnect();
  }, [anchor, branchKey]);

  function handleBodyScroll() {
    if (!anchor) return;
    const el = bodyRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight <= threshold;
    if (near !== followingRef.current) {
      followingRef.current = near;
      setFollowing(near);
    }
  }

  function jumpToLatest() {
    const el = bodyRef.current;
    if (!el) return;
    followingRef.current = true;
    setFollowing(true);
    el.scrollTop = el.scrollHeight;
    el.focus({ preventScroll: true });
  }

  const showHeader = header === undefined ? variant !== "plain" : header;

  return (
    <section
      className={cx(
        "kt-conv",
        variant === "plain" && "kt-conv-plain",
        className,
      )}
      aria-label={typeof title === "string" ? title : "Conversation"}
      data-variant={variant}
      data-scroll-anchor={anchor ? "true" : undefined}
      data-following={anchor ? (following ? "true" : "false") : undefined}
      style={anchorStyle}
    >
      {showHeader ? (
        <div className="kt-conv-top">
          <div className="kt-conv-title">
            <span className="kt-conv-title-ic" aria-hidden="true">
              {icon ?? <MessageSquare />}
            </span>
            <b>{title}</b>
            {badge}
          </div>
          {branches.length > 0 ? (
            <div className="kt-conv-branch">
              <span className="kt-conv-branch-label" aria-hidden="true">
                <GitBranch />
                <span>{branchLabel}</span>
              </span>
              <div className="kt-conv-branch-wrap">
                <Select
                  id={branchId}
                  className="kt-conv-branch-select"
                  size="sm"
                  placement="bottom-end"
                  aria-label={branchSelectLabel}
                  value={branch?.id ?? ""}
                  options={branches.map((item) => ({
                    value: item.id,
                    label: item.label,
                  }))}
                  onChange={(next) => onBranchChange?.(next)}
                />
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
      <div
        ref={bodyRef}
        className="kt-conv-body"
        role="log"
        aria-label={messagesLabel}
        tabIndex={anchor ? 0 : undefined}
        onScroll={anchor ? handleBodyScroll : undefined}
      >
        {messages.length ? (
          messages.map((message) => (
            <MessageBubble
              key={message.id}
              role={message.role}
              author={message.author}
              time={message.time}
              avatar={message.avatar}
              badge={message.badge}
              regenerated={message.regenerated}
              markdown={message.markdown}
              attachments={message.attachments}
              attachmentsLabel={message.attachmentsLabel}
              citations={message.citations}
              citationsLabel={message.citationsLabel}
              files={message.files}
              filesLabel={message.filesLabel}
              activity={message.activity}
              activityLabel={message.activityLabel}
              error={message.error}
              actions={message.actions}
              tools={message.tools}
              approval={message.approval}
              busy={message.busy}
              busyLabel={message.busyLabel}
              feedback={message.feedback}
              copied={message.copied}
              editing={message.editing}
              editValue={message.editValue}
              editError={message.editError}
              onCopy={
                onCopy
                  ? () => onCopy(message, branch?.id ?? activeBranch)
                  : undefined
              }
              onRetry={
                onRetry
                  ? () => onRetry(message, branch?.id ?? activeBranch)
                  : undefined
              }
              onFeedback={
                onFeedback
                  ? (value) =>
                      onFeedback(message, value, branch?.id ?? activeBranch)
                  : undefined
              }
              onBranch={
                onBranch
                  ? () => onBranch(message, branch?.id ?? activeBranch)
                  : undefined
              }
              onEdit={
                onEdit
                  ? () => onEdit(message, branch?.id ?? activeBranch)
                  : undefined
              }
              onEditChange={
                onEditChange
                  ? (value) => onEditChange(message, value)
                  : undefined
              }
              onEditSave={
                onEditSave
                  ? () => onEditSave(message, branch?.id ?? activeBranch)
                  : undefined
              }
              onEditCancel={
                onEditCancel
                  ? () => onEditCancel(message, branch?.id ?? activeBranch)
                  : undefined
              }
            >
              {message.content}
            </MessageBubble>
          ))
        ) : (
          <div className="kt-conv-empty">{empty}</div>
        )}
      </div>
      {anchor && messages.length > 0 && !following ? (
        <div className="kt-conv-jumpbar">
          <button
            type="button"
            className="kt-chat-btn kt-chat-btn-secondary kt-chat-btn-sm kt-conv-jump"
            onClick={jumpToLatest}
          >
            <ArrowDown aria-hidden="true" />
            <span>{jumpLabel}</span>
          </button>
        </div>
      ) : null}
      {status ? (
        <div className="kt-visually-hidden" role="status" aria-live="polite">
          {status}
        </div>
      ) : null}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* ConversationLayout                                                         */
/* -------------------------------------------------------------------------- */

export interface ConversationSuggestion {
  id?: string;
  label: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  onSelect?: () => void;
}

export interface ConversationLayoutProps {
  label?: string;
  heading?: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  suggestions?: readonly ConversationSuggestion[] | ReactNode;
  onSuggestionSelect?: (suggestion: ConversationSuggestion) => void;
  suggestionLabel?: string;
  /** Whether a conversation is active; inferred from children/activity when omitted. */
  active?: boolean;
  /** Center the empty hero and composer together. Defaults to true. */
  centered?: boolean;
  /** Remove full-height page chrome for narrow inspectors and dialogs. */
  embedded?: boolean;
  /** Follow new output only while the reader is near the bottom. */
  scrollAnchor?: boolean;
  scrollMaxHeight?: number;
  scrollAnchorThreshold?: number;
  jumpLabel?: string;
  messagesLabel?: string;
  /** Optional header rendered above the scrollable message stage. */
  header?: ReactNode;
  /** Optional content rendered at the top of the message list (e.g. pagination controls). */
  leading?: ReactNode;
  /** Optional key that resets scroll-follow when switching conversations. */
  resetKey?: string | number;
  /** Show a loading indicator when the thread has not loaded messages yet. */
  loading?: boolean;
  loadingContent?: ReactNode;
  status?: ReactNode;
  className?: string;
  children?: ReactNode;
  activity?: ReactNode;
  composer?: ReactNode;
}

export interface ConversationDividerProps {
  children?: ReactNode;
  className?: string;
}

/** Quiet inline separator for transcript events (e.g. version transitions). */
export function ConversationDivider({
  children,
  className,
}: ConversationDividerProps) {
  return (
    <div className={cx("kt-conv-divider", className)} role="separator">
      {children != null ? (
        <span className="kt-conv-divider-label">{children}</span>
      ) : null}
    </div>
  );
}

export function ConversationLayout({
  label = "Conversation",
  heading,
  description,
  icon,
  suggestions,
  onSuggestionSelect,
  suggestionLabel = "Suggestions",
  active,
  centered = true,
  embedded = false,
  scrollAnchor = true,
  scrollMaxHeight,
  scrollAnchorThreshold = 32,
  jumpLabel = "Jump to latest",
  messagesLabel,
  header,
  leading,
  resetKey,
  loading = false,
  loadingContent,
  status,
  className,
  children,
  activity,
  composer,
}: ConversationLayoutProps) {
  const isActive =
    active ?? (hasRenderableChildren(children) || activity != null);
  const anchor = scrollAnchor === true;
  const stageRef = useRef<HTMLDivElement>(null);
  const followingRef = useRef(true);
  const [following, setFollowing] = useState(true);
  const threshold =
    Number.isFinite(scrollAnchorThreshold) && scrollAnchorThreshold >= 0
      ? scrollAnchorThreshold
      : 32;
  const maxHeight =
    typeof scrollMaxHeight === "number" &&
    Number.isFinite(scrollMaxHeight) &&
    scrollMaxHeight > 0
      ? scrollMaxHeight
      : undefined;
  const layoutStyle =
    maxHeight != null ? ({ maxHeight: `${maxHeight}px` } as CSSProperties) : undefined;

  useLayoutEffect(() => {
    followingRef.current = true;
    setFollowing(true);
    if (!anchor || !isActive) return;
    const el = stageRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [anchor, isActive, resetKey]);

  useLayoutEffect(() => {
    if (!anchor || !isActive) return;
    const el = stageRef.current;
    if (el && followingRef.current) el.scrollTop = el.scrollHeight;
  });

  useEffect(() => {
    if (!anchor || !isActive) return;
    const el = stageRef.current;
    if (!el) return;
    const toLatest = () => {
      const node = stageRef.current;
      if (node && followingRef.current) node.scrollTop = node.scrollHeight;
    };
    let mutation: MutationObserver | undefined;
    if (typeof MutationObserver !== "undefined") {
      mutation = new MutationObserver(toLatest);
      mutation.observe(el, {
        childList: true,
        subtree: true,
        characterData: true,
      });
    }
    let resize: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      resize = new ResizeObserver(toLatest);
      resize.observe(el);
      if (el.firstElementChild) resize.observe(el.firstElementChild);
    }
    return () => {
      mutation?.disconnect();
      resize?.disconnect();
    };
  }, [anchor, isActive]);

  function handleScroll() {
    if (!anchor) return;
    const el = stageRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight <= threshold;
    if (near !== followingRef.current) {
      followingRef.current = near;
      setFollowing(near);
    }
  }

  function jumpToLatest() {
    const el = stageRef.current;
    if (!el) return;
    followingRef.current = true;
    setFollowing(true);
    el.scrollTop = el.scrollHeight;
    el.focus({ preventScroll: true });
  }

  const suggestionList: readonly ConversationSuggestion[] | null =
    Array.isArray(suggestions) ? suggestions : null;
  const customSuggestions: ReactNode =
    suggestions != null && suggestionList == null
      ? (suggestions as ReactNode)
      : null;

  return (
    <section
      className={cx(
        "kt-conv-layout",
        embedded && "kt-conv-layout-embedded",
        className,
      )}
      aria-label={label}
      data-active={isActive ? "true" : "false"}
      data-embedded={embedded ? "true" : "false"}
      data-centered={centered ? "true" : "false"}
      data-loading={loading ? "true" : undefined}
      data-following={anchor ? (following ? "true" : "false") : undefined}
      data-scroll-anchor={anchor ? "true" : undefined}
      style={layoutStyle}
    >
      {header != null ? (
        <div className="kt-conv-layout-header">{header}</div>
      ) : null}
      <div className="kt-conv-layout-main">
        <div
          ref={stageRef}
          className="kt-conv-layout-stage"
          tabIndex={anchor && isActive ? 0 : undefined}
          onScroll={anchor && isActive ? handleScroll : undefined}
        >
          {loading && !isActive ? (
            <div
              className="kt-conv-layout-loading"
              role="status"
              aria-live="polite"
            >
              {loadingContent ?? (
                <>
                  <span className="kt-spinner" aria-hidden="true" />
                  <span>Loading conversation…</span>
                </>
              )}
            </div>
          ) : !isActive ? (
            <div className="kt-conv-layout-hero">
              <span className="kt-conv-layout-hero-ic" aria-hidden="true">
                {icon ?? <MessageSquare />}
              </span>
              {heading !== null ? (
                <h2 className="kt-conv-layout-heading">
                  {heading ?? "What can I help with?"}
                </h2>
              ) : null}
              {description != null ? (
                <p className="kt-conv-layout-desc">{description}</p>
              ) : null}
              {suggestionList?.length ? (
                <div
                  className="kt-conv-layout-suggestions"
                  role="group"
                  aria-label={suggestionLabel}
                >
                  {suggestionList.map((suggestion, index) => (
                    <button
                      key={suggestion.id ?? String(index)}
                      type="button"
                      className="kt-conv-layout-suggestion"
                      onClick={() => {
                        suggestion.onSelect?.();
                        onSuggestionSelect?.(suggestion);
                      }}
                    >
                      {suggestion.icon != null ? (
                        <span
                          className="kt-conv-layout-suggestion-ic"
                          aria-hidden="true"
                        >
                          {suggestion.icon}
                        </span>
                      ) : null}
                      <span className="kt-conv-layout-suggestion-copy">
                        <b>{suggestion.label}</b>
                        {suggestion.description != null ? (
                          <small>{suggestion.description}</small>
                        ) : null}
                      </span>
                    </button>
                  ))}
                </div>
              ) : customSuggestions != null ? (
                <div className="kt-conv-layout-suggestions">
                  {customSuggestions}
                </div>
              ) : null}
              {activity != null ? (
                <div className="kt-conv-layout-activity">{activity}</div>
              ) : null}
            </div>
          ) : (
            <div
              className="kt-conv-layout-messages"
              role="log"
              aria-label={messagesLabel ?? label}
            >
              {leading != null ? (
                <div className="kt-conv-layout-leading">{leading}</div>
              ) : null}
              {children}
              {activity != null ? (
                <div className="kt-conv-layout-activity">{activity}</div>
              ) : null}
            </div>
          )}
        </div>
        {anchor && isActive && !following ? (
          <div className="kt-conv-layout-jumpbar">
            <button
              type="button"
              className="kt-chat-btn kt-chat-btn-secondary kt-chat-btn-sm kt-conv-jump"
              onClick={jumpToLatest}
            >
              <ArrowDown aria-hidden="true" />
              <span>{jumpLabel}</span>
            </button>
          </div>
        ) : null}
      </div>
      {composer != null ? (
        <div className="kt-conv-layout-dock">
          <div className="kt-conv-layout-dock-inner">{composer}</div>
        </div>
      ) : null}
      {status != null ? (
        <div className="kt-visually-hidden" role="status" aria-live="polite">
          {status}
        </div>
      ) : null}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Execution log                                                              */
/* -------------------------------------------------------------------------- */

export type ExecutionLogLevel = "debug" | "info" | "warning" | "error";

export interface ExecutionLogEntry {
  id?: string;
  time?: ReactNode;
  dateTime?: string;
  level?: ExecutionLogLevel;
  source?: ReactNode;
  message: ReactNode;
  meta?: ReactNode;
}

export interface ExecutionLogProps {
  entries: readonly ExecutionLogEntry[];
  title?: ReactNode;
  description?: ReactNode;
  label?: string;
  compact?: boolean;
  emptyMessage?: ReactNode;
  actions?: ReactNode;
  live?: boolean;
  filterable?: boolean;
  maxHeight?: number;
  className?: string;
}

type LogFilter = "all" | ExecutionLogLevel;

const EXEC_LOG_LABELS: Record<ExecutionLogLevel, string> = {
  debug: "Debug",
  info: "Info",
  warning: "Warning",
  error: "Error",
};

const EXEC_LOG_FILTERS: readonly {
  value: LogFilter;
  label: string;
}[] = [
  { value: "all", label: "All" },
  { value: "info", label: "Info" },
  { value: "warning", label: "Warnings" },
  { value: "error", label: "Errors" },
  { value: "debug", label: "Debug" },
];

function ExecSectionHeader({
  title,
  description,
  actions,
}: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  if (title == null && description == null && actions == null) return null;
  return (
    <div className="kt-exec-head">
      <div className="kt-exec-heading">
        {title != null ? <div className="kt-exec-title">{title}</div> : null}
        {description != null ? (
          <div className="kt-exec-desc">{description}</div>
        ) : null}
      </div>
      {actions != null ? (
        <div className="kt-exec-actions">{actions}</div>
      ) : null}
    </div>
  );
}

export function ExecutionLog({
  entries,
  title,
  description,
  label,
  compact = false,
  emptyMessage = "No logs yet.",
  actions,
  live = false,
  filterable = true,
  maxHeight,
  className,
}: ExecutionLogProps) {
  const [filter, setFilter] = useState<LogFilter>("all");
  const items: readonly ExecutionLogEntry[] = Array.isArray(entries)
    ? entries
    : [];
  const labelText =
    label ??
    (typeof title === "string" || typeof title === "number"
      ? String(title)
      : "Execution log");
  const counts = items.reduce<Record<LogFilter, number>>(
    (total, entry) => {
      const level: ExecutionLogLevel = entry?.level ?? "info";
      total.all += 1;
      total[level] = (total[level] ?? 0) + 1;
      return total;
    },
    { all: 0, debug: 0, info: 0, warning: 0, error: 0 },
  );
  const visible =
    filter === "all"
      ? items
      : items.filter((entry) => (entry?.level ?? "info") === filter);
  const style =
    typeof maxHeight === "number" && Number.isFinite(maxHeight) && maxHeight > 0
      ? ({
          "--kt-exec-log-max-height": `${maxHeight}px`,
        } as CSSProperties)
      : undefined;

  return (
    <div
      className={cx("kt-exec-log", compact && "kt-exec-log-compact", className)}
      data-kt-exec-log="true"
      data-live={live ? "true" : "false"}
      data-entries={items.length}
    >
      <ExecSectionHeader
        title={title}
        description={description}
        actions={actions}
      />
      {filterable && items.length ? (
        <div
          className="kt-exec-filters"
          role="group"
          aria-label={`Filter ${labelText}`}
        >
          {EXEC_LOG_FILTERS.map((item) => (
            <button
              key={item.value}
              type="button"
              className="kt-exec-filter"
              aria-pressed={filter === item.value}
              onClick={() => setFilter(item.value)}
            >
              <span>{item.label}</span>
              <span className="kt-exec-filter-count" aria-hidden="true">
                {counts[item.value] ?? 0}
              </span>
            </button>
          ))}
        </div>
      ) : null}
      {items.length ? (
        visible.length ? (
          <div
            className="kt-exec-log-scroll"
            role="log"
            aria-label={labelText}
            aria-live={live ? "polite" : "off"}
            aria-relevant={live ? "additions text" : undefined}
            aria-busy={live ? "false" : undefined}
            tabIndex={0}
            style={style}
          >
            <ol
              className="kt-exec-log-list"
              aria-label={`${labelText} entries`}
            >
              {visible.map((entry, index) => {
                const level: ExecutionLogLevel = entry.level ?? "info";
                const timeClass = "kt-exec-log-time";
                return (
                  <li
                    key={entry.id ?? `${level}-${index}`}
                    className="kt-exec-log-row"
                    data-level={level}
                  >
                    <span className="kt-exec-log-level">
                      <span className="kt-exec-log-dot" aria-hidden="true" />
                      {EXEC_LOG_LABELS[level]}
                    </span>
                    {entry.time != null ? (
                      entry.dateTime ? (
                        <time className={timeClass} dateTime={entry.dateTime}>
                          {entry.time}
                        </time>
                      ) : (
                        <span className={timeClass}>{entry.time}</span>
                      )
                    ) : null}
                    {entry.source != null ? (
                      <span className="kt-exec-log-source">{entry.source}</span>
                    ) : null}
                    <span className="kt-exec-log-message">{entry.message}</span>
                    {entry.meta != null ? (
                      <span className="kt-exec-log-meta">{entry.meta}</span>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </div>
        ) : (
          <div className="kt-exec-log-empty" role="status">
            No logs match this filter.
          </div>
        )
      ) : (
        <div className="kt-exec-log-empty" role="status">
          {emptyMessage}
        </div>
      )}
      {live ? (
        <span className="kt-visually-hidden" role="status" aria-live="polite">
          {`${items.length} log ${items.length === 1 ? "entry" : "entries"}. Live updates on.`}
        </span>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Execution trace                                                            */
/* -------------------------------------------------------------------------- */

export type ExecutionStepStatus =
  | "pending"
  | "running"
  | "success"
  | "error"
  | "skipped"
  | "denied"
  | "cancelled"
  | "blocked"
  | "awaiting-approval";

export interface ExecutionStep {
  id: string;
  /** Parent step id for nested tool calls or delegated work. */
  parentId?: string;
  name: ReactNode;
  kind?: "tool" | "subagent" | "step";
  icon?: ReactNode;
  description?: ReactNode;
  status?: ExecutionStepStatus;
  duration?: ReactNode;
  /** Measured duration in milliseconds; formatted when `duration` is absent. */
  durationMs?: number;
  input?: ReactNode;
  output?: ReactNode;
  error?: ReactNode;
  meta?: ReactNode;
  /** Optional rich detail body rendered only in ExecutionTrace (never in ExecutionActivity). */
  details?: ReactNode;
  logs?: readonly ExecutionLogEntry[];
  defaultOpen?: boolean;
}

export interface ExecutionTraceProps {
  title?: ReactNode;
  description?: ReactNode;
  label?: string;
  steps: readonly ExecutionStep[];
  logs?: readonly ExecutionLogEntry[];
  logsTitle?: ReactNode;
  approval?: ReactNode;
  live?: boolean;
  sandboxed?: boolean;
  onRetryStep?: (id: string) => void;
  retryLabel?: string;
  actions?: ReactNode;
  emptyMessage?: ReactNode;
  compact?: boolean;
  className?: string;
  logLabel?: string;
  inputLabel?: string;
  outputLabel?: string;
  filterLogs?: boolean;
  logMaxHeight?: number;
}

const EXEC_STATUS: Record<
  ExecutionStepStatus,
  {
    label: string;
    tone: "neutral" | "info" | "danger" | "success" | "warning";
    icon: ReactNode;
  }
> = {
  pending: { label: "Pending", tone: "neutral", icon: <Clock /> },
  running: { label: "Running", tone: "info", icon: null },
  success: { label: "Completed", tone: "success", icon: <CircleCheck /> },
  error: { label: "Failed", tone: "danger", icon: <CircleAlert /> },
  skipped: { label: "Skipped", tone: "neutral", icon: <X /> },
  denied: { label: "Denied", tone: "neutral", icon: <Lock /> },
  cancelled: { label: "Stopped", tone: "neutral", icon: <Square /> },
  blocked: { label: "Blocked", tone: "warning", icon: <CircleAlert /> },
  "awaiting-approval": {
    label: "Approval required",
    tone: "warning",
    icon: <Lock />,
  },
};

interface ExecutionStepNode {
  step: ExecutionStep;
  children: ExecutionStepNode[];
}

function buildExecutionTree(
  steps: readonly ExecutionStep[],
): ExecutionStepNode[] {
  const nodes = new Map<string, ExecutionStepNode>();
  const order: ExecutionStepNode[] = [];
  for (const step of steps) {
    if (!step || typeof step.id !== "string") continue;
    if (nodes.has(step.id)) continue;
    const node: ExecutionStepNode = { step, children: [] };
    nodes.set(step.id, node);
    order.push(node);
  }
  const roots: ExecutionStepNode[] = [];
  const attached = new Set<string>();
  for (const node of order) {
    const parentId = node.step.parentId;
    if (!parentId || parentId === node.step.id) continue;
    const parent = nodes.get(parentId);
    if (!parent) continue;
    let cursor: ExecutionStepNode | undefined = parent;
    let cyclic = false;
    const seen = new Set<string>();
    while (cursor) {
      if (cursor.step.id === node.step.id || seen.has(cursor.step.id)) {
        cyclic = true;
        break;
      }
      seen.add(cursor.step.id);
      const nextId: string | undefined = cursor.step.parentId;
      cursor = nextId ? nodes.get(nextId) : undefined;
    }
    if (cyclic) continue;
    parent.children.push(node);
    attached.add(node.step.id);
  }
  for (const node of order) {
    if (!attached.has(node.step.id)) roots.push(node);
  }
  return roots;
}

function ExecutionStepDetails({
  step,
  nameText,
  inputLabel,
  outputLabel,
  logMaxHeight,
}: {
  step: ExecutionStep;
  nameText: string;
  inputLabel: string;
  outputLabel: string;
  logMaxHeight?: number;
}) {
  return (
    <>
      {step.error != null ? (
        <div className="kt-exec-step-error" role="note">
          <CircleAlert aria-hidden="true" />
          <span>{step.error}</span>
        </div>
      ) : null}
      {step.input != null ? (
        <div>
          <span className="kt-exec-step-label">{inputLabel}</span>
          {typeof step.input === "string" || typeof step.input === "number" ? (
            <pre>{step.input}</pre>
          ) : (
            step.input
          )}
        </div>
      ) : null}
      {step.output != null ? (
        <div>
          <span className="kt-exec-step-label">{outputLabel}</span>
          {typeof step.output === "string" || typeof step.output === "number" ? (
            <pre>{step.output}</pre>
          ) : (
            step.output
          )}
        </div>
      ) : null}
      {step.meta != null ? (
        <div className="kt-exec-step-meta-copy">{step.meta}</div>
      ) : null}
      {step.details != null ? (
        <div className="kt-exec-step-details">{step.details}</div>
      ) : null}
      {step.logs?.length ? (
        <ExecutionLog
          entries={step.logs}
          label={`${nameText} logs`}
          compact
          filterable={false}
          maxHeight={logMaxHeight}
        />
      ) : null}
    </>
  );
}

export function ExecutionTrace({
  title,
  description,
  label,
  steps,
  logs,
  logsTitle,
  approval,
  live = false,
  sandboxed = false,
  onRetryStep,
  retryLabel = "Retry",
  actions,
  emptyMessage = "No execution steps yet.",
  compact = false,
  className,
  logLabel,
  inputLabel = "Input",
  outputLabel = "Output",
  filterLogs = true,
  logMaxHeight,
}: ExecutionTraceProps) {
  const baseId = uid(useId());
  const stepItems: readonly ExecutionStep[] = Array.isArray(steps) ? steps : [];
  const tree = buildExecutionTree(stepItems);
  const [expanded, setExpanded] = useState<Set<string>>(
    () =>
      new Set(
        stepItems
          .filter(
            (step) =>
              step.defaultOpen ||
              step.status === "error" ||
              step.status === "blocked" ||
              step.status === "awaiting-approval",
          )
          .map((step) => step.id),
      ),
  );
  const previousStatusesRef = useRef<Map<string, ExecutionStepStatus>>(
    new Map(),
  );
  const [retrying, setRetrying] = useState<Set<string>>(() => new Set());
  const retryingRef = useRef<Set<string>>(new Set());
  const retryFocusRef = useRef<string | null>(null);
  const toggleRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const retryRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const labelText =
    label ??
    (typeof title === "string" || typeof title === "number"
      ? String(title)
      : "Execution trace");

  // Expand newly failed steps in the same commit that marks them failed, so
  // error details never flash collapsed for a frame.
  useLayoutEffect(() => {
    const newlyErrored: string[] = [];
    for (const step of stepItems) {
      const status = step.status ?? "success";
      const previous = previousStatusesRef.current.get(step.id);
      if (
        (status === "error" ||
          status === "blocked" ||
          status === "awaiting-approval") &&
        previous !== undefined &&
        previous !== status
      ) {
        newlyErrored.push(step.id);
      }
      previousStatusesRef.current.set(step.id, status);
    }
    if (newlyErrored.length) {
      setExpanded((previous) => {
        const next = new Set(previous);
        for (const id of newlyErrored) next.add(id);
        return next;
      });
    }
  }, [stepItems]);

  useEffect(() => {
    const changed: string[] = [];
    for (const id of Array.from(retryingRef.current)) {
      const step = stepItems.find((item) => item.id === id);
      const status = step?.status ?? "success";
      if (!step) {
        retryingRef.current.delete(id);
        changed.push(id);
        continue;
      }
      if (status === "error" || status === "blocked") {
        retryingRef.current.delete(id);
        changed.push(id);
        if (retryFocusRef.current === id) {
          retryFocusRef.current = null;
          retryRefs.current.get(id)?.focus({ preventScroll: true });
        }
      } else if (
        status !== "running" &&
        status !== "pending" &&
        status !== "awaiting-approval"
      ) {
        retryingRef.current.delete(id);
        changed.push(id);
        if (retryFocusRef.current === id) {
          retryFocusRef.current = null;
          toggleRefs.current.get(id)?.focus({ preventScroll: true });
        }
      }
    }
    if (changed.length) setRetrying(new Set(retryingRef.current));
  }, [stepItems]);

  function toggleStep(id: string) {
    setExpanded((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function retryStep(id: string) {
    if (!onRetryStep) return;
    if (retryingRef.current.has(id)) return;
    retryingRef.current.add(id);
    retryFocusRef.current = id;
    setRetrying(new Set(retryingRef.current));
    onRetryStep(id);
  }

  function renderNode(node: ExecutionStepNode, depth: number): ReactNode {
    const { step } = node;
    const status: ExecutionStepStatus = step.status ?? "success";
    const state = EXEC_STATUS[status] ?? EXEC_STATUS.success;
    const isOpen = expanded.has(step.id);
    const isRetrying = retrying.has(step.id);
    const panelId = `${baseId}-step-${uid(step.id)}`;
    const nameText =
      typeof step.name === "string" || typeof step.name === "number"
        ? String(step.name)
        : step.id;
    const showRetry = !!onRetryStep && (status === "error" || isRetrying);
    const retryDisabled =
      isRetrying ||
      status === "running" ||
      status === "pending" ||
      status === "awaiting-approval";
    const hasDetails =
      step.error != null ||
      step.input != null ||
      step.output != null ||
      step.meta != null ||
      step.details != null ||
      Boolean(step.logs?.length);
    const duration =
      step.duration ??
      (typeof step.durationMs === "number" && Number.isFinite(step.durationMs)
        ? formatElapsedMs(step.durationMs)
        : null);
    return (
      <li
        className="kt-exec-step"
        key={step.id}
        data-status={status}
        data-step-id={step.id}
        data-depth={depth}
        data-kind={step.kind}
      >
        <div className="kt-exec-step-head">
          <button
            ref={(node) => {
              if (node) toggleRefs.current.set(step.id, node);
              else toggleRefs.current.delete(step.id);
            }}
            type="button"
            className="kt-exec-step-toggle"
            aria-expanded={hasDetails ? isOpen : undefined}
            aria-controls={hasDetails ? panelId : undefined}
            onClick={() => {
              if (hasDetails) toggleStep(step.id);
            }}
          >
            <span className="kt-exec-step-ic" aria-hidden="true">
              {status === "running" ? (
                <span className="kt-spinner" />
              ) : (
                (step.icon ?? state.icon)
              )}
            </span>
            <span className="kt-exec-step-copy">
              <span className="kt-exec-step-name">{step.name}</span>
              {step.description != null ? (
                <span className="kt-exec-step-desc">{step.description}</span>
              ) : null}
            </span>
            <span className="kt-exec-step-meta">
              {duration != null ? (
                <span className="kt-exec-step-duration">{duration}</span>
              ) : null}
              <Badge tone={state.tone} className="kt-exec-step-status">
                {status === "running" ? (
                  <span className="kt-spinner" aria-hidden="true" />
                ) : (
                  <span className="kt-exec-step-status-ic" aria-hidden="true">
                    {state.icon}
                  </span>
                )}
                <span>{state.label}</span>
              </Badge>
            </span>
            {hasDetails ? (
              <span
                className="kt-exec-step-chevron"
                data-open={isOpen ? "true" : "false"}
                aria-hidden="true"
              >
                <ChevronDown />
              </span>
            ) : null}
          </button>
          {showRetry ? (
            <button
              ref={(node) => {
                if (node) retryRefs.current.set(step.id, node);
                else retryRefs.current.delete(step.id);
              }}
              type="button"
              className="kt-chat-btn kt-chat-btn-secondary kt-chat-btn-sm kt-exec-retry"
              aria-label={`${retryLabel} ${nameText}`}
              disabled={retryDisabled}
              aria-busy={retryDisabled || undefined}
              onClick={() => retryStep(step.id)}
            >
              <RefreshCw aria-hidden="true" />
              <span>{isRetrying ? "Retrying…" : retryLabel}</span>
            </button>
          ) : null}
        </div>
        {isOpen && hasDetails ? (
          <div className="kt-exec-step-body" id={panelId}>
            <ExecutionStepDetails
              step={step}
              nameText={nameText}
              inputLabel={inputLabel}
              outputLabel={outputLabel}
              logMaxHeight={logMaxHeight}
            />
          </div>
        ) : null}
        {node.children.length ? (
          <ol
            className="kt-exec-children"
            aria-label={`${nameText} nested steps`}
          >
            {node.children.map((child) => renderNode(child, depth + 1))}
          </ol>
        ) : null}
      </li>
    );
  }

  return (
    <section
      className={cx(
        "kt-exec-trace",
        compact && "kt-exec-trace-compact",
        className,
      )}
      aria-label={labelText}
      data-kt-exec-trace="true"
      data-live={live ? "true" : "false"}
      data-sandboxed={sandboxed ? "true" : "false"}
      data-steps={stepItems.length}
    >
      <div className="kt-exec-trace-head">
        <ExecSectionHeader
          title={title}
          description={description}
          actions={
            <>
              {live ? (
                <span className="kt-exec-live">
                  <span className="kt-exec-live-dot" aria-hidden="true" />
                  Live
                </span>
              ) : null}
              {sandboxed ? <Badge>Sandboxed</Badge> : null}
              {actions}
            </>
          }
        />
      </div>
      {stepItems.length ? (
        <ol className="kt-exec-steps" aria-label={`${labelText} steps`}>
          {tree.map((node) => renderNode(node, 0))}
        </ol>
      ) : (
        <div className="kt-exec-empty" role="status">
          {emptyMessage}
        </div>
      )}
      {approval != null ? (
        <div className="kt-exec-approval">{approval}</div>
      ) : null}
      {logs?.length ? (
        <ExecutionLog
          entries={logs}
          title={logsTitle}
          label={logLabel ?? `${labelText} logs`}
          compact={compact}
          live={live}
          filterable={filterLogs}
          maxHeight={logMaxHeight}
        />
      ) : null}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* ExecutionActivity                                                          */
/* -------------------------------------------------------------------------- */

export interface ExecutionActivitySummary {
  count: number;
  elapsedMs?: number;
  elapsed?: string;
}

export interface ExecutionActivityGroup {
  id: string;
  /** Optional progress update rendered directly above this group's actions. */
  text?: ReactNode;
  /** Actions associated with this progress update. */
  steps: readonly ExecutionStep[];
}

export interface ExecutionActivityProps {
  /** Only public action labels, status, timing and errors are shown. Use ExecutionTrace for payloads. */
  steps?: readonly ExecutionStep[];
  /** Ordered progress updates paired with their actions. When provided, the separated steps layout is not used. */
  groups?: readonly ExecutionActivityGroup[];
  title?: ReactNode;
  description?: ReactNode;
  label?: string;
  live?: boolean;
  approval?: ReactNode;
  logs?: readonly ExecutionLogEntry[];
  logsTitle?: ReactNode;
  logLabel?: string;
  onRetryStep?: (id: string) => void;
  retryLabel?: string;
  actions?: ReactNode;
  /** Measured elapsed time for the completed summary. */
  elapsedMs?: number;
  /** Optional start epoch (ms) used to display live elapsed time while `live` is true. */
  startedAtMs?: number;
  /** Controlled open state for the completed activity group. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Optional muted thinking text rendered without a heading (live above steps; finished inside details). */
  thinking?: ReactNode;
  /** Pin settled failure steps ("error", "denied", "cancelled", "blocked") above the collapsed group. */
  pinErrors?: boolean;
  /** Show a loading state inside the expandable group (e.g. lazy-loaded historical details). */
  loading?: boolean;
  loadingText?: ReactNode;
  /** Optional custom content rendered inside the expandable summary group alongside completed steps. */
  summaryContent?: ReactNode;
  completedSummary?: (info: ExecutionActivitySummary) => ReactNode;
  defaultLogsOpen?: boolean;
  className?: string;
  /** @deprecated Payload labels apply only to ExecutionTrace. */
  inputLabel?: string;
  /** @deprecated Payload labels apply only to ExecutionTrace. */
  outputLabel?: string;
  emptyMessage?: ReactNode;
  logMaxHeight?: number;
}

const ACTIVITY_COMPLETED = new Set<ExecutionStepStatus>(["success", "skipped"]);
const ACTIVITY_SETTLED_ALL = new Set<ExecutionStepStatus>([
  "success",
  "skipped",
  "error",
  "denied",
  "cancelled",
  "blocked",
]);

export function ExecutionActivity({
  steps,
  groups,
  title,
  description,
  label,
  live = false,
  approval,
  logs,
  logsTitle,
  logLabel,
  onRetryStep,
  retryLabel = "Retry",
  actions,
  elapsedMs,
  startedAtMs,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  thinking,
  pinErrors = true,
  loading = false,
  loadingText,
  summaryContent,
  completedSummary,
  defaultLogsOpen = false,
  className,
  emptyMessage = "No activity yet.",
  logMaxHeight,
}: ExecutionActivityProps) {
  const stepItems: readonly ExecutionStep[] = Array.isArray(steps) ? steps : [];
  const hasGroups = groups !== undefined;
  const groupItems: readonly ExecutionActivityGroup[] = Array.isArray(groups)
    ? groups
    : [];
  const tree = buildExecutionTree(stepItems);
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isGroupOpen = openProp ?? uncontrolledOpen;
  const [tickNow, setTickNow] = useState(() => Date.now());
  const [retrying, setRetrying] = useState<Set<string>>(() => new Set());
  const retryingRef = useRef<Set<string>>(new Set());
  const retryFocusRef = useRef<string | null>(null);
  const summaryRef = useRef<HTMLElement>(null);
  const retryRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const labelText =
    label ??
    (typeof title === "string" || typeof title === "number"
      ? String(title)
      : "Activity");

  const completed: ExecutionStep[] = [];
  const settledStatuses = pinErrors ? ACTIVITY_COMPLETED : ACTIVITY_SETTLED_ALL;
  // A settled parent can still have a running or blocked child.
  const collect = (nodes: readonly ExecutionStepNode[]): ExecutionStepNode[] => {
    const visible: ExecutionStepNode[] = [];
    for (const {step,children} of nodes) {
      if (settledStatuses.has(step.status ?? "success")) {
        completed.push(step);
        visible.push(...collect(children));
      } else {
        visible.push({step, children: collect(children)});
      }
    }
    return visible;
  };
  const visibleTree = collect(tree);
  const countSettled = (nodes: readonly ExecutionStepNode[]): number =>
    nodes.reduce(
      (total, node) =>
        total +
        (settledStatuses.has(node.step.status ?? "success") ? 1 : 0) +
        countSettled(node.children),
      0,
    );
  const groupStepCount = groupItems.reduce(
    (total, group) =>
      total + (Array.isArray(group.steps) ? group.steps.length : 0),
    0,
  );
  const groupCompletedCount = groupItems.reduce(
    (total, group) =>
      total +
      countSettled(
        buildExecutionTree(Array.isArray(group.steps) ? group.steps : []),
      ),
    0,
  );

  useEffect(() => {
    const changed: string[] = [];
    for (const id of Array.from(retryingRef.current)) {
      const step = stepItems.find((item) => item.id === id);
      const status = step?.status ?? "success";
      if (!step) {
        retryingRef.current.delete(id);
        changed.push(id);
        continue;
      }
      if (status === "error" || status === "blocked") {
        retryingRef.current.delete(id);
        changed.push(id);
        if (retryFocusRef.current === id) {
          retryFocusRef.current = null;
          retryRefs.current.get(id)?.focus({ preventScroll: true });
        }
      } else if (
        status !== "running" &&
        status !== "pending" &&
        status !== "awaiting-approval"
      ) {
        retryingRef.current.delete(id);
        changed.push(id);
        if (retryFocusRef.current === id) {
          retryFocusRef.current = null;
          summaryRef.current?.focus({ preventScroll: true });
        }
      }
    }
    if (changed.length) setRetrying(new Set(retryingRef.current));
  }, [stepItems]);

  function retryStep(id: string) {
    if (!onRetryStep) return;
    if (retryingRef.current.has(id)) return;
    retryingRef.current.add(id);
    retryFocusRef.current = id;
    setRetrying(new Set(retryingRef.current));
    onRetryStep(id);
  }

  function renderNode(node: ExecutionStepNode, depth: number): ReactNode {
    const { step } = node;
    const status: ExecutionStepStatus = step.status ?? "success";
    const state = EXEC_STATUS[status] ?? EXEC_STATUS.success;
    const isRetrying = retrying.has(step.id);
    const nameText =
      typeof step.name === "string" || typeof step.name === "number"
        ? String(step.name)
        : step.id;
    const showRetry = !!onRetryStep && (status === "error" || isRetrying);
    const retryDisabled =
      isRetrying ||
      status === "running" ||
      status === "pending" ||
      status === "awaiting-approval";
    const duration =
      step.duration ??
      (typeof step.durationMs === "number" && Number.isFinite(step.durationMs)
        ? formatElapsedMs(step.durationMs)
        : null);
    return (
      <li
        className="kt-exec-step kt-activity-step"
        key={step.id}
        data-status={status}
        data-step-id={step.id}
        data-depth={depth}
        data-kind={step.kind}
      >
        <div className="kt-exec-step-head">
          <div className="kt-activity-row">
            <span className="kt-exec-step-ic" aria-hidden="true">
              {status === "running" ? (
                <span className="kt-spinner" />
              ) : (
                (step.icon ?? state.icon)
              )}
            </span>
            <span className="kt-exec-step-copy">
              <span className="kt-exec-step-name">{step.name}</span>
              {step.description != null ? (
                <span className="kt-exec-step-desc">{step.description}</span>
              ) : null}
            </span>
            <span className="kt-exec-step-meta">
              {duration != null ? (
                <span className="kt-exec-step-duration">{duration}</span>
              ) : null}
              <span className={status === "success" || status === "running" ? "kt-visually-hidden" : "kt-muted"}>{state.label}</span>
            </span>
          </div>
          {showRetry ? (
            <button
              ref={(node) => {
                if (node) retryRefs.current.set(step.id, node);
                else retryRefs.current.delete(step.id);
              }}
              type="button"
              className="kt-chat-btn kt-chat-btn-secondary kt-chat-btn-sm kt-exec-retry"
              aria-label={`${retryLabel} ${nameText}`}
              disabled={retryDisabled}
              aria-busy={retryDisabled || undefined}
              onClick={() => retryStep(step.id)}
            >
              <RefreshCw aria-hidden="true" />
              <span>{isRetrying ? "Retrying…" : retryLabel}</span>
            </button>
          ) : null}
        </div>
        {step.error != null &&
        (status === "error" ||
          status === "blocked" ||
          status === "denied" ||
          status === "cancelled") ? (
          <div className="kt-exec-step-error" role="note">{step.error}</div>
        ) : null}
        {node.children.length ? (
          <ol
            className="kt-exec-children"
            aria-label={`${nameText} nested steps`}
          >
            {node.children.map((child) => renderNode(child, depth + 1))}
          </ol>
        ) : null}
      </li>
    );
  }

  function renderGroups(
    items: readonly ExecutionActivityGroup[],
    depth: number,
  ): ReactNode {
    return (
      <ol
        className="kt-exec-steps kt-activity-groups"
        aria-label={`${labelText} groups`}
      >
        {items.map((group, index) => {
          const groupSteps = Array.isArray(group.steps) ? group.steps : [];
          const showText =
            group.text != null &&
            group.text !== false &&
            group.text !== "" &&
            hasRenderableChildren(group.text);
          return (
            <li
              className="kt-activity-group-item"
              key={group.id}
              data-group-id={group.id}
            >
              {showText ? (
                <div className="kt-activity-group-text">{group.text}</div>
              ) : null}
              {groupSteps.length ? (
                <ol
                  className="kt-exec-steps kt-activity-group-steps"
                  aria-label={`${labelText} group ${index + 1} steps`}
                >
                  {buildExecutionTree(groupSteps).map((node) =>
                    renderNode(node, depth),
                  )}
                </ol>
              ) : null}
            </li>
          );
        })}
      </ol>
    );
  }

  useEffect(() => {
    if (
      !live ||
      elapsedMs != null ||
      typeof startedAtMs !== "number" ||
      !Number.isFinite(startedAtMs)
    ) {
      return;
    }
    setTickNow(Date.now());
    const id = window.setInterval(() => setTickNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [live, elapsedMs, startedAtMs]);

  // Parallel step durations cannot be added to infer wall-clock time.
  const measuredMs =
    typeof elapsedMs === "number" && Number.isFinite(elapsedMs)
      ? elapsedMs
      : live && typeof startedAtMs === "number" && Number.isFinite(startedAtMs)
        ? Math.max(0, tickNow - startedAtMs)
        : undefined;
  const elapsed =
    measuredMs != null ? formatElapsedMs(measuredMs) : undefined;
  const completedCount = hasGroups ? groupCompletedCount : completed.length;
  const summaryInfo: ExecutionActivitySummary = {
    count: completedCount,
    elapsedMs: measuredMs,
    elapsed,
  };
  const summaryText =
    completedSummary?.(summaryInfo) ??
    `${completedCount} ${completedCount === 1 ? "step" : "steps"} completed${
      elapsed ? ` · ${elapsed}` : ""
    }`;
  const hasThinking = thinking != null && thinking !== false && thinking !== "";
  const showHead = title != null || description != null || actions != null;
  const showSummaryGroup =
    completed.length > 0 ||
    (!live && hasThinking) ||
    (completedSummary != null &&
      (loading || onOpenChange != null || summaryContent != null));
  const showGroupSummary =
    hasGroups &&
    !live &&
    (groupItems.length > 0 ||
      hasThinking ||
      (completedSummary != null &&
        (loading || onOpenChange != null || summaryContent != null)));
  const activityStepCount = hasGroups ? groupStepCount : stepItems.length;
  const toggleGroup = (event: ReactMouseEvent<HTMLElement>) => {
    event.preventDefault();
    const next = !isGroupOpen;
    if (openProp === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

  return (
    <section
      className={cx(
        "kt-exec-activity",
        live && "kt-exec-activity-live",
        className,
      )}
      aria-label={labelText}
      aria-busy={live || undefined}
      data-kt-exec-activity="true"
      data-live={live ? "true" : "false"}
      data-steps={activityStepCount}
    >
      {showHead ? (
        <div className="kt-exec-trace-head kt-activity-head">
          <ExecSectionHeader
            title={title}
            description={description}
            actions={
              <>
                {live ? (
                  <span className="kt-exec-live">
                    <span className="kt-exec-live-dot" aria-hidden="true" />
                    Live
                  </span>
                ) : null}
                {actions}
              </>
            }
          />
        </div>
      ) : null}
      {hasGroups ? (
        groupItems.length || (live && hasThinking) || showGroupSummary ? (
          <>
            {live && hasThinking ? (
              <div className="kt-activity-thinking kt-activity-thinking-live">
                {thinking}
              </div>
            ) : null}
            {live ? summaryContent : null}
            {live && groupItems.length ? renderGroups(groupItems, 0) : null}
            {showGroupSummary ? (
              <details className="kt-activity-group" open={isGroupOpen}>
                <summary
                  ref={summaryRef}
                  className="kt-activity-group-summary"
                  aria-expanded={isGroupOpen}
                  onClick={toggleGroup}
                >
                  <span
                    className="kt-activity-group-chevron"
                    aria-hidden="true"
                  >
                    <ChevronDown />
                  </span>
                  <span>{summaryText}</span>
                </summary>
                {openProp === undefined || isGroupOpen ? (
                  <>
                    {loading && !groupItems.length ? (
                      <div className="kt-activity-loading" role="status">
                        <span className="kt-spinner" aria-hidden="true" />
                        <span>{loadingText ?? "Loading activity…"}</span>
                      </div>
                    ) : (
                      <>
                        {hasThinking ? (
                          <div className="kt-activity-thinking">{thinking}</div>
                        ) : null}
                        {summaryContent}
                        {groupItems.length
                          ? renderGroups(groupItems, 1)
                          : null}
                      </>
                    )}
                  </>
                ) : null}
              </details>
            ) : null}
          </>
        ) : (
          approval == null && <div className="kt-exec-empty" role="status">
            {emptyMessage}
          </div>
        )
      ) : stepItems.length || showSummaryGroup || hasThinking ? (
        <>
          {live && hasThinking ? (
            <div className="kt-activity-thinking kt-activity-thinking-live">
              {thinking}
            </div>
          ) : null}
          {visibleTree.length ? (
            <ol className="kt-exec-steps" aria-label={`${labelText} steps`}>
              {visibleTree.map((node) => renderNode(node, 0))}
            </ol>
          ) : null}
          {showSummaryGroup ? (
            <details className="kt-activity-group" open={isGroupOpen}>
              <summary
                ref={summaryRef}
                className="kt-activity-group-summary"
                aria-expanded={isGroupOpen}
                onClick={toggleGroup}
              >
                <span
                  className="kt-activity-group-chevron"
                  aria-hidden="true"
                >
                  <ChevronDown />
                </span>
                <span>{summaryText}</span>
              </summary>
              {openProp === undefined || isGroupOpen ? (
                <>
                  {loading && !completed.length ? (
                    <div className="kt-activity-loading" role="status">
                      <span className="kt-spinner" aria-hidden="true" />
                      <span>{loadingText ?? "Loading activity…"}</span>
                    </div>
                  ) : (
                    <>
                      {!live && hasThinking ? (
                        <div className="kt-activity-thinking">{thinking}</div>
                      ) : null}
                      {summaryContent}
                      {completed.length ? (
                        <ol
                          className="kt-exec-steps kt-activity-completed"
                          aria-label={`${labelText} completed steps`}
                        >
                          {completed.map((step) =>
                            renderNode({ step, children: [] }, 1),
                          )}
                        </ol>
                      ) : null}
                    </>
                  )}
                </>
              ) : null}
            </details>
          ) : null}
        </>
      ) : (
        approval == null && <div className="kt-exec-empty" role="status">
          {emptyMessage}
        </div>
      )}
      {approval != null ? (
        <div className="kt-exec-approval">{approval}</div>
      ) : null}
      {logs?.length ? (
        <details
          className="kt-activity-logs"
          open={defaultLogsOpen || undefined}
        >
          <summary className="kt-activity-group-summary">
            <span className="kt-activity-group-chevron" aria-hidden="true">
              <ChevronDown />
            </span>
            <span>
              {logsTitle ?? "Logs"}{" "}
              <span className="kt-activity-log-count">({logs.length})</span>
            </span>
          </summary>
          <ExecutionLog
            entries={logs}
            label={logLabel ?? `${labelText} logs`}
            compact
            live={live}
            filterable={false}
            maxHeight={logMaxHeight}
          />
        </details>
      ) : null}
    </section>
  );
}

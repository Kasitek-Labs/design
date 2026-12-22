import { ProviderIcon as ProviderMark, providerNames } from "./integrations.js";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import {
  AtSign,
  Bot,
  Check,
  ChevronDown,
  ChevronsUpDown,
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
  SendHorizontal,
  Square,
  Terminal,
  ThumbsDown,
  ThumbsUp,
  User,
  Wrench,
  X,
} from "lucide-react";
import { Badge } from "./primitives.js";
import { Select } from "./controls.js";

function cx(...values: (string | false | null | undefined)[]) {
  return values.filter(Boolean).join(" ");
}

function uid(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, "");
}

function optionId(id: string, key: string) {
  return `${id}-opt-${key.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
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

export interface ModelOption {
  id: string;
  name: string;
  provider: string;
  providerName?: string;
  meta?: string;
  keywords?: string;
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
}

function modelText(model: ModelOption) {
  return [
    model.name,
    model.providerName ?? providerName(model.provider),
    model.meta ?? "",
    model.keywords ?? "",
  ].join(" ");
}

function ModelCopy({ model }: { model: ModelOption }) {
  return (
    <span className="kt-chat-opt-copy">
      <b>{model.name}</b>
      <small>
        {model.providerName ?? providerName(model.provider)}
        {model.meta ? ` · ${model.meta}` : ""}
      </small>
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
}: ModelPickerProps) {
  const baseId = uid(useId());
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const selected = models.find((model) => model.id === value) ?? models[0];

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

  if (!selected) return null;

  function close(returnFocus: boolean) {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus({ preventScroll: true });
  }

  const name = selected.providerName ?? providerName(selected.provider);
  return (
    <div ref={wrapperRef} className={cx("kt-picker", className)}>
      <button
        ref={triggerRef}
        type="button"
        className="kt-chat-model"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${baseId}-model-list` : undefined}
        aria-label={`${label}: ${selected.name}, ${name}`}
        title={`${selected.name} · ${name}`}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(event) => {
          if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <ProviderIcon provider={selected.provider} />
        <span className="kt-chat-model-name">{selected.name}</span>
        <ChevronsUpDown aria-hidden="true" />
      </button>
      {open && (
        <PickerPanel
          id={`${baseId}-model`}
          panelRef={panelRef}
          panelLabel={label}
          listLabel="Models"
          searchLabel="Search models"
          placeholder={searchPlaceholder}
          items={models}
          getKey={(model) => model.id}
          getSearchText={modelText}
          renderIcon={(model) => <ProviderIcon provider={model.provider} />}
          renderCopy={(model) => <ModelCopy model={model} />}
          renderTrailing={(model) => (
            <span className="kt-chat-opt-check" aria-hidden="true">
              {model.id === selected.id ? <Check /> : null}
            </span>
          )}
          emptyText={(query) =>
            emptyText ? emptyText(query) : <>No models match “{query}”.</>
          }
          onEscape={() => close(true)}
          onPick={(model) => {
            onChange(model.id);
            close(true);
          }}
        />
      )}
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

export interface ChatAttachment {
  id: string;
  name: string;
  size?: number;
  kind?: "file" | "image";
  previewUrl?: string;
}

export interface AttachmentChipProps {
  file: ChatAttachment;
  onRemove?: () => void;
  disabled?: boolean;
}

export function AttachmentChip({
  file,
  onRemove,
  disabled = false,
}: AttachmentChipProps) {
  const isImage = file.kind === "image" || (!!file.previewUrl && !file.kind);
  return (
    <span className="kt-file-chip">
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
        <b>{file.name}</b>
        <small>{formatBytes(file.size ?? 0)}</small>
      </span>
      {onRemove ? (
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
  );
}

export interface AttachmentListProps {
  files: readonly ChatAttachment[];
  onRemove?: (id: string) => void;
  disabled?: boolean;
  label?: string;
  className?: string;
}

export function AttachmentList({
  files,
  onRemove,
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
        />
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* VoiceInput                                                                 */
/* -------------------------------------------------------------------------- */

export interface VoiceInputProps {
  recording?: boolean;
  seconds?: number;
  onCancel?: () => void;
  onInsert?: () => void;
  label?: string;
  cancelLabel?: string;
  insertLabel?: string;
  className?: string;
}

export function VoiceInput({
  recording = true,
  seconds = 0,
  onCancel,
  onInsert,
  label = "Recording",
  cancelLabel = "Cancel recording",
  insertLabel = "Insert transcript",
  className,
}: VoiceInputProps) {
  if (!recording) return null;
  return (
    <div
      className={cx("kt-voice", className)}
      role="group"
      aria-label="Simulated voice recording"
    >
      <span className="kt-voice-dot" aria-hidden="true" />
      <span className="kt-voice-label">
        {label} <span className="kt-voice-time">{formatDuration(seconds)}</span>
        <span className="kt-visually-hidden">
          , simulated. No microphone in use.
        </span>
      </span>
      <span className="kt-voice-bars" aria-hidden="true">
        {Array.from({ length: 12 }, (_, index) => (
          <i key={index} />
        ))}
      </span>
      <span className="kt-voice-actions">
        <button
          type="button"
          className="kt-chat-btn kt-chat-btn-ghost kt-chat-btn-sm"
          aria-label={cancelLabel}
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
  recording: boolean;
  seconds?: number;
  onStart: () => void;
  onCancel: () => void;
  onInsert: () => void;
  recordLabel?: string;
  recordingLabel?: string;
}

export type ComposerError =
  ReactNode | { title?: ReactNode; message: ReactNode };

export interface ConversationComposerProps {
  variant?: ComposerVariant;
  value: string;
  onChange: (value: string) => void;
  onSend: (message: string) => void;
  onStop?: () => void;
  streaming?: boolean;
  disabled?: boolean;
  label?: string;
  placeholder?: string;
  maxHeight?: number;
  className?: string;
  models?: readonly ModelOption[];
  model?: string;
  onModelChange?: (id: string) => void;
  contexts?: readonly ContextOption[];
  onContextSelect?: (item: ContextOption, nextValue: string) => void;
  attachments?: readonly ChatAttachment[];
  onAttach?: (files: File[]) => void;
  onRemoveAttachment?: (id: string) => void;
  accept?: string;
  toolGroups?: readonly ToolGroup[];
  tools?: readonly string[];
  onToolsChange?: (enabled: string[]) => void;
  toolsNote?: ReactNode;
  permission?: PermissionMode;
  onPermissionChange?: (mode: PermissionMode) => void;
  voice?: ComposerVoice;
  error?: ComposerError;
  errorTitle?: ReactNode;
  onRetry?: () => void;
  onDismissError?: () => void;
}

type ComposerPanel = "model" | "context" | "tools";

export function ConversationComposer({
  variant = "standard",
  value,
  onChange,
  onSend,
  onStop,
  streaming = false,
  disabled = false,
  label,
  placeholder,
  maxHeight,
  className,
  models,
  model,
  onModelChange,
  contexts,
  onContextSelect,
  attachments,
  onAttach,
  onRemoveAttachment,
  accept,
  toolGroups,
  tools,
  onToolsChange,
  toolsNote,
  permission,
  onPermissionChange,
  voice,
  error,
  errorTitle,
  onRetry,
  onDismissError,
}: ConversationComposerProps) {
  const baseId = uid(useId());
  const rich = variant === "standard" || variant === "agent";
  const limit = maxHeight ?? (variant === "inline" ? 84 : 132);
  const [openPanel, setOpenPanel] = useState<ComposerPanel | null>(null);
  const [contextInitialQuery, setContextInitialQuery] = useState("");
  const contextRangeRef = useRef<{ start: number; end: number } | null>(null);
  const contextFromTypingRef = useRef(false);
  const pendingCaretRef = useRef<number | null>(null);
  const composingRef = useRef(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachRef = useRef<HTMLButtonElement>(null);
  const modelTriggerRef = useRef<HTMLButtonElement>(null);
  const contextTriggerRef = useRef<HTMLButtonElement>(null);
  const toolsTriggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const selectedModel =
    rich && models?.length
      ? (models.find((item) => item.id === model) ?? models[0])
      : undefined;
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
        : panel === "model"
          ? modelTriggerRef.current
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

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    function fit() {
      const area = textareaRef.current;
      if (!area) return;
      area.style.height = "auto";
      const next = Math.max(22, Math.min(area.scrollHeight, limit));
      area.style.height = `${next}px`;
      area.style.overflowY = area.scrollHeight > limit ? "auto" : "hidden";
    }
    fit();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(fit);
    if (el.parentElement) observer.observe(el.parentElement);
    return () => observer.disconnect();
  }, [value, limit, rich]);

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

  function sendOrStop() {
    if (disabled) return;
    if (streaming) {
      onStop?.();
      return;
    }
    if (voice?.recording) return;
    const text = value.trim();
    if (!text) return;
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
    attachRef.current?.focus({ preventScroll: true });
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
    if (event.key === "Escape" && openPanel) {
      event.preventDefault();
      event.stopPropagation();
      closePanel(true);
    }
  }

  const sendDisabled =
    disabled ||
    (streaming ? !onStop : !value.trim()) ||
    (!streaming && !!voice?.recording);
  const sendButton = (
    <button
      type="button"
      className="kt-chat-send"
      data-streaming={streaming ? "true" : undefined}
      disabled={sendDisabled}
      aria-label={streaming ? "Stop generating" : "Send message"}
      title={streaming ? "Stop" : "Send"}
      onClick={sendOrStop}
    >
      {streaming ? (
        <Square aria-hidden="true" fill="currentColor" strokeWidth={0} />
      ) : (
        <SendHorizontal aria-hidden="true" />
      )}
    </button>
  );

  const textarea = (
    <>
      <label className="kt-visually-hidden" htmlFor={inputId}>
        {resolvedLabel}
      </label>
      <textarea
        ref={textareaRef}
        id={inputId}
        className="kt-chat-input"
        rows={1}
        placeholder={resolvedPlaceholder}
        disabled={disabled}
        value={value}
        aria-describedby={hintId}
        spellCheck
        autoComplete="off"
        autoCapitalize="sentences"
        enterKeyHint="send"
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
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.shiftKey) return;
          if (
            event.nativeEvent.isComposing ||
            composingRef.current ||
            event.nativeEvent.keyCode === 229
          )
            return;
          event.preventDefault();
          sendOrStop();
        }}
      />
      <span className="kt-visually-hidden" id={hintId}>
        Press Enter to send, Shift+Enter for a new line.
      </span>
    </>
  );

  return (
    <div className={cx("kt-chat-composer-wrap", className)}>
      <div
        ref={rootRef}
        className={cx(
          "kt-chat-composer",
          rich ? "kt-chat-composer-rich" : `kt-chat-composer-${variant}`,
        )}
        data-variant={variant}
        data-disabled={disabled ? "true" : undefined}
        data-streaming={streaming ? "true" : undefined}
        onKeyDown={onRootKeyDown}
      >
        {rich && attachments?.length ? (
          <AttachmentList
            files={attachments}
            disabled={disabled}
            onRemove={removeAttachment}
          />
        ) : null}
        {rich && voice ? (
          <VoiceInput
            recording={voice.recording}
            seconds={voice.seconds ?? 0}
            onCancel={voice.onCancel}
            onInsert={voice.onInsert}
            label={voice.recordingLabel}
          />
        ) : null}
        {rich ? (
          <>
            {textarea}
            <div className="kt-chat-bar">
              <div className="kt-chat-bar-left">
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
                      openPanel === "context"
                        ? `${baseId}-context-list`
                        : undefined
                    }
                    aria-label="Add context"
                    title="Add context (@)"
                    onClick={() => togglePanel("context")}
                  >
                    <AtSign aria-hidden="true" />
                  </button>
                ) : null}
                {selectedModel ? (
                  <button
                    ref={modelTriggerRef}
                    type="button"
                    className="kt-chat-model"
                    disabled={disabled}
                    aria-haspopup="listbox"
                    aria-expanded={openPanel === "model"}
                    aria-controls={
                      openPanel === "model" ? `${baseId}-model-list` : undefined
                    }
                    aria-label={`Model: ${selectedModel.name}, ${
                      selectedModel.providerName ??
                      providerName(selectedModel.provider)
                    }`}
                    title={`${selectedModel.name} · ${
                      selectedModel.providerName ??
                      providerName(selectedModel.provider)
                    }`}
                    onClick={() => togglePanel("model")}
                  >
                    <ProviderIcon provider={selectedModel.provider} />
                    <span className="kt-chat-model-name">
                      {selectedModel.name}
                    </span>
                    <ChevronsUpDown aria-hidden="true" />
                  </button>
                ) : null}
                {toolGroups?.length ? (
                  <button
                    ref={toolsTriggerRef}
                    type="button"
                    className="kt-chat-toolbtn"
                    disabled={disabled}
                    aria-haspopup="true"
                    aria-expanded={openPanel === "tools"}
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
              </div>
              <div className="kt-chat-bar-right">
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
                {voice ? (
                  <button
                    type="button"
                    className="kt-chat-iconbtn"
                    disabled={disabled || voice.recording}
                    aria-label={
                      voice.recordLabel ?? "Record simulated voice message"
                    }
                    aria-pressed={voice.recording}
                    title="Simulated voice"
                    onClick={() => {
                      if (voice.recording) voice.onCancel();
                      else voice.onStart();
                    }}
                  >
                    <Mic aria-hidden="true" />
                  </button>
                ) : null}
                {sendButton}
              </div>
            </div>
            {openPanel === "model" && selectedModel && models ? (
              <PickerPanel
                id={`${baseId}-model`}
                panelRef={panelRef}
                panelLabel="Choose model"
                listLabel="Models"
                searchLabel="Search models"
                placeholder="Search models…"
                items={models}
                initialQuery=""
                getKey={(item) => item.id}
                getSearchText={modelText}
                renderIcon={(item) => <ProviderIcon provider={item.provider} />}
                renderCopy={(item) => <ModelCopy model={item} />}
                renderTrailing={(item) => (
                  <span className="kt-chat-opt-check" aria-hidden="true">
                    {item.id === selectedModel.id ? <Check /> : null}
                  </span>
                )}
                emptyText={(query) => <>No models match “{query}”.</>}
                onEscape={() => closePanel(true)}
                onPick={(item) => {
                  onModelChange?.(item.id);
                  closePanel(false);
                  modelTriggerRef.current?.focus({ preventScroll: true });
                }}
              />
            ) : null}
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
                            <span
                              className="kt-chat-check-ic"
                              aria-hidden="true"
                            >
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
          </>
        ) : (
          <>
            {textarea}
            {sendButton}
          </>
        )}
      </div>
      {showError ? (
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
              onClick={onRetry}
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
              onClick={onDismissError}
            >
              <X aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* MessageBubble                                                              */
/* -------------------------------------------------------------------------- */

export type MessageRole = "user" | "assistant";
export type MessageFeedback = "up" | "down";
export type MessageAction = "copy" | "retry" | "feedback" | "branch" | "edit";

export interface MessageBubbleProps {
  role?: MessageRole;
  author?: ReactNode;
  time?: ReactNode;
  avatar?: ReactNode;
  badge?: ReactNode;
  regenerated?: number;
  children?: ReactNode;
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

  return (
    <article className={cx("kt-msg", role, className)}>
      <span className="kt-msg-avatar" aria-hidden="true">
        {avatar ?? (isUser ? <User /> : <Bot />)}
      </span>
      <div className="kt-msg-main">
        <div className="kt-msg-top">
          <b>{author ?? (isUser ? "You" : "Assistant")}</b>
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
          <div className={cx("kt-msg-content", isUser && "kt-msg-plain")}>
            {children}
          </div>
        )}
        {!isUser && busy ? (
          <div className="kt-msg-stream-note" role="status">
            <span className="kt-spinner" aria-hidden="true" />
            <span>{busyLabel}</span>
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

export type ToolStatus = "done" | "running" | "error" | "pending" | "denied";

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
  defaultOpen = false,
  className,
}: ToolCallProps) {
  const state = TOOL_STATUS[status] ?? TOOL_STATUS.done;
  return (
    <details
      className={cx("kt-tool-call", className)}
      open={defaultOpen || undefined}
    >
      <summary className="kt-tool-summary">
        <span className="kt-tool-ic" aria-hidden="true">
          {icon ?? <Terminal />}
        </span>
        <span className="kt-tool-name">{name}</span>
        {summary ? <span className="kt-tool-desc">{summary}</span> : null}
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
      {input !== undefined || result !== undefined ? (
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
        </div>
      ) : null}
    </details>
  );
}

/* -------------------------------------------------------------------------- */
/* ToolApproval                                                               */
/* -------------------------------------------------------------------------- */

export type ApprovalStatus = "pending" | "approved" | "denied";

export interface ToolApprovalProps {
  title: ReactNode;
  detail?: ReactNode;
  status?: ApprovalStatus;
  onApprove?: () => void;
  onDeny?: () => void;
  approveLabel?: string;
  denyLabel?: string;
  approvedText?: ReactNode;
  deniedText?: ReactNode;
  icon?: ReactNode;
  className?: string;
}

export function ToolApproval({
  title,
  detail,
  status = "pending",
  onApprove,
  onDeny,
  approveLabel = "Approve",
  denyLabel = "Deny",
  approvedText = "Approved",
  deniedText = "Denied",
  icon,
  className,
}: ToolApprovalProps) {
  const resultRef = useRef<HTMLDivElement>(null);
  const previous = useRef<ApprovalStatus>(status);
  const pending = status === "pending";
  const approved = status === "approved";

  useEffect(() => {
    if (previous.current === "pending" && status !== "pending") {
      resultRef.current?.focus({ preventScroll: true });
    }
    previous.current = status;
  }, [status]);

  return (
    <div className={cx("kt-approval", className)} data-status={status}>
      <div className="kt-approval-head">
        <span className="kt-approval-ic" aria-hidden="true">
          {icon ?? <Lock />}
        </span>
        <div className="kt-approval-copy">
          <b>{title}</b>
          {detail ? <small>{detail}</small> : null}
        </div>
      </div>
      {pending ? (
        <div className="kt-approval-actions">
          <button
            type="button"
            className="kt-chat-btn kt-chat-btn-secondary kt-chat-btn-sm"
            disabled={!onDeny}
            onClick={onDeny}
          >
            {denyLabel}
          </button>
          <button
            type="button"
            className="kt-chat-btn kt-chat-btn-primary kt-chat-btn-sm"
            disabled={!onApprove}
            onClick={onApprove}
          >
            <Check aria-hidden="true" />
            <span>{approveLabel}</span>
          </button>
        </div>
      ) : (
        <div
          ref={resultRef}
          className="kt-approval-result"
          tabIndex={-1}
          role="status"
        >
          <span className="kt-approval-result-ic" aria-hidden="true">
            {approved ? <CircleCheck /> : <X />}
          </span>
          <span>{approved ? approvedText : deniedText}</span>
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
  content: ReactNode;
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
  title: ReactNode;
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
}

export function Conversation({
  title,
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
}: ConversationProps) {
  const branchId = `${uid(useId())}-branch`;
  const branch =
    branches.find((item) => item.id === activeBranch) ?? branches[0];
  const messages = branch?.messages ?? [];

  return (
    <section
      className={cx("kt-conv", className)}
      aria-label={typeof title === "string" ? title : "Conversation"}
    >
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
      <div className="kt-conv-body" role="log" aria-label={messagesLabel}>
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
      {status ? (
        <div className="kt-visually-hidden" role="status" aria-live="polite">
          {status}
        </div>
      ) : null}
    </section>
  );
}

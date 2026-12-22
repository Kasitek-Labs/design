import {
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type DragEvent as ReactDragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import {
  Check,
  CircleAlert,
  Copy,
  Eye,
  FileText,
  RefreshCw,
  X,
} from "./icons.js";
import { Button, IconButton } from "./primitives.js";

function cx(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

function sanitizeId(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, "") || "kt";
}

const useIsoLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

function clampPct(value: number, min: number, max: number) {
  const safe = Number.isFinite(value) ? value : 50;
  return Math.min(max, Math.max(min, Math.round(safe)));
}

function useStacked<T extends HTMLElement>(
  ref: RefObject<T | null>,
  stackAt: number,
) {
  const [stacked, setStacked] = useState(false);
  useIsoLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!(stackAt > 0)) {
      setStacked(false);
      return;
    }
    const measure = () => {
      const width = el.getBoundingClientRect().width;
      setStacked(width > 0 && width < stackAt);
    };
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, stackAt]);
  return stacked;
}

/* --------------------------------------------------------------------------
   Markdown
   -------------------------------------------------------------------------- */

function safeMarkdownUrl(url: string): string {
  const value = url.trim();
  if (!value) return "";
  if (value.startsWith("#")) return value;
  if (/^(https?:|mailto:)/i.test(value)) return value;
  if (/^(\/(?!\/)|\.{1,2}\/)/.test(value)) return value;
  return "";
}

function markdownText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) return node.map(markdownText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return markdownText(node.props.children);
  }
  return "";
}

const markdownComponents: Components = {
  a({ href, children }) {
    const safe = href ? safeMarkdownUrl(href) : "";
    if (!safe) return <span className="kt-md-link-blocked">{children}</span>;
    const external = /^https?:/i.test(safe);
    return (
      <a
        href={safe}
        target={external ? "_blank" : undefined}
        rel={external ? "noopener noreferrer" : undefined}
      >
        {children}
      </a>
    );
  },
  img({ alt }) {
    const label = alt?.trim() || "Image";
    return (
      <span
        className="kt-md-image"
        role="img"
        aria-label={`${label} (external image not loaded)`}
      >
        <Eye size={14} aria-hidden="true" />
        <span>{label} — external images are not loaded</span>
      </span>
    );
  },
  pre({ children }) {
    const child = Array.isArray(children) ? children[0] : children;
    let code = "";
    let language: string | undefined;
    if (isValidElement<{ children?: ReactNode; className?: string }>(child)) {
      code = markdownText(child.props.children);
      const match = /language-([\w-]+)/.exec(child.props.className ?? "");
      language = match?.[1];
    } else {
      code = markdownText(children);
    }
    return <CodeBlock code={code.replace(/\n$/, "")} language={language} />;
  },
  code({ className, children }) {
    const match = /language-([\w-]+)/.exec(className ?? "");
    return (
      <code
        className={cx("kt-md-code", match ? `language-${match[1]}` : undefined)}
      >
        {children}
      </code>
    );
  },
};

export interface MarkdownProps {
  /** Markdown source. Takes precedence over children when both are given. */
  source?: string;
  children?: ReactNode;
  className?: string;
}

/**
 * Renders Markdown with raw HTML skipped, external images replaced by a text
 * placeholder and unsafe link protocols stripped.
 */
export function Markdown({ source, children, className }: MarkdownProps) {
  const text = source ?? markdownText(children);
  return (
    <div className={cx("kt-markdown", className)}>
      <ReactMarkdown
        skipHtml
        urlTransform={safeMarkdownUrl}
        components={markdownComponents}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}

/* --------------------------------------------------------------------------
   CodeBlock
   -------------------------------------------------------------------------- */

export interface CodeBlockProps {
  code: string;
  language?: string;
  title?: string;
  copyable?: boolean;
  className?: string;
}

export function CodeBlock({
  code,
  language,
  title,
  copyable = true,
  className,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const preRef = useRef<HTMLPreElement>(null);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(id);
  }, [copied]);

  async function copy() {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(code);
    } catch {
      const pre = preRef.current;
      if (pre) {
        const range = document.createRange();
        range.selectNodeContents(pre);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
    }
    setCopied(true);
  }

  const label = title ?? language ?? "Code";
  const preLabel = title
    ? `${title} code`
    : language
      ? `${language} code`
      : "Code sample";

  return (
    <div className={cx("kt-codeblock", className)}>
      <div className="kt-codeblock-bar">
        <span className="kt-codeblock-title">{label}</span>
        {copyable && (
          <IconButton
            size="sm"
            className="kt-codeblock-copy"
            label={copied ? "Copied" : "Copy code"}
            onClick={copy}
          >
            {copied ? (
              <Check aria-hidden="true" />
            ) : (
              <Copy aria-hidden="true" />
            )}
          </IconButton>
        )}
        <span className="kt-sr-only" role="status">
          {copied ? "Copied to clipboard" : ""}
        </span>
      </div>
      <pre
        ref={preRef}
        tabIndex={0}
        role="region"
        aria-label={preLabel}
        className="kt-codeblock-pre"
      >
        <code
          className={cx(
            "kt-codeblock-code",
            language ? `language-${language}` : undefined,
          )}
        >
          {code}
        </code>
      </pre>
    </div>
  );
}

/* --------------------------------------------------------------------------
   SplitPane
   -------------------------------------------------------------------------- */

export interface SplitPaneProps {
  left: ReactNode;
  right: ReactNode;
  /** Controlled width percentage of the left pane (0–100). */
  value?: number;
  /** Initial width percentage of the left pane when uncontrolled. */
  defaultValue?: number;
  onChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  largeStep?: number;
  leftLabel?: string;
  rightLabel?: string;
  separatorLabel?: string;
  /** Height of the split area. Accepts px numbers or any CSS length. */
  height?: number | string;
  /**
   * Container width in px below which panes stack vertically.
   * Set to 0 to disable stacking.
   */
  stackAt?: number;
  id?: string;
  className?: string;
}

export function SplitPane({
  left,
  right,
  value,
  defaultValue = 50,
  onChange,
  min = 30,
  max = 70,
  step = 2,
  largeStep = 8,
  leftLabel = "First pane",
  rightLabel = "Second pane",
  separatorLabel = "Resize panes",
  height,
  stackAt = 520,
  id,
  className,
}: SplitPaneProps) {
  const lo = Math.max(0, Math.min(min, max));
  const hi = Math.min(100, Math.max(min, max));
  const [internal, setInternal] = useState(() =>
    clampPct(defaultValue, lo, hi),
  );
  const current = clampPct(value ?? internal, lo, hi);
  const currentRef = useRef(current);
  currentRef.current = current;

  const rootRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<DOMRect | null>(null);
  const draggingRef = useRef(false);
  const [dragging, setDragging] = useState(false);
  const stacked = useStacked(rootRef, stackAt);
  const uid = sanitizeId(useId());
  const base = sanitizeId(id ?? uid);
  const leftId = `${base}-left`;
  const rightId = `${base}-right`;

  const apply = useCallback(
    (next: number) => {
      const clamped = clampPct(next, lo, hi);
      if (value === undefined) setInternal(clamped);
      if (clamped !== currentRef.current) {
        currentRef.current = clamped;
        onChange?.(clamped);
      }
    },
    [value, onChange, lo, hi],
  );

  const resizeFromClientX = useCallback(
    (clientX: number) => {
      const box = boxRef.current ?? rootRef.current?.getBoundingClientRect();
      if (!box || box.width <= 0) return;
      apply(((clientX - box.left) / box.width) * 100);
    },
    [apply],
  );

  function stopDrag(pointerId?: number) {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragging(false);
    boxRef.current = null;
    document.body.classList.remove("kt-split-resizing");
    const handle = handleRef.current;
    if (handle && pointerId !== undefined) {
      try {
        if (handle.hasPointerCapture(pointerId)) {
          handle.releasePointerCapture(pointerId);
        }
      } catch {
        /* Pointer capture can already be gone. */
      }
    }
  }

  useEffect(
    () => () => {
      document.body.classList.remove("kt-split-resizing");
    },
    [],
  );

  useEffect(() => {
    if (!stacked) return;
    draggingRef.current = false;
    setDragging(false);
    boxRef.current = null;
    document.body.classList.remove("kt-split-resizing");
  }, [stacked]);

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (stacked) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    handleRef.current?.focus({ preventScroll: true });
    boxRef.current = rootRef.current?.getBoundingClientRect() ?? null;
    draggingRef.current = true;
    setDragging(true);
    document.body.classList.add("kt-split-resizing");
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* Pointer capture is best-effort. */
    }
    resizeFromClientX(event.clientX);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    event.preventDefault();
    resizeFromClientX(event.clientX);
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    stopDrag(event.pointerId);
  }

  function onPointerCancel(event: ReactPointerEvent<HTMLDivElement>) {
    stopDrag(event.pointerId);
  }

  function onLostPointerCapture() {
    stopDrag();
  }

  function onKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (stacked) return;
    const delta = event.shiftKey ? largeStep : step;
    let next: number | null = null;
    if (event.key === "ArrowLeft") next = current - delta;
    else if (event.key === "ArrowRight") next = current + delta;
    else if (event.key === "Home") next = lo;
    else if (event.key === "End") next = hi;
    else if (event.key === "Enter" || event.key === " ") next = 50;
    if (next === null) return;
    event.preventDefault();
    apply(next);
  }

  function onDoubleClick() {
    if (!stacked) apply(50);
  }

  const style = {
    "--kt-split": `${current}%`,
    ...(height !== undefined
      ? {
          "--kt-split-height":
            typeof height === "number" ? `${height}px` : height,
        }
      : {}),
  } as CSSProperties;

  const valueText = `${current}% ${leftLabel}, ${100 - current}% ${rightLabel}`;

  return (
    <div
      ref={rootRef}
      id={id}
      className={cx("kt-split", className)}
      data-stacked={stacked ? "true" : undefined}
      style={style}
    >
      <section
        id={leftId}
        className="kt-pane kt-split-left"
        aria-label={leftLabel}
      >
        {left}
      </section>
      <div
        ref={handleRef}
        className="kt-split-handle"
        role="separator"
        aria-orientation="vertical"
        aria-label={separatorLabel}
        aria-valuemin={lo}
        aria-valuemax={hi}
        aria-valuenow={current}
        aria-valuetext={valueText}
        aria-controls={`${leftId} ${rightId}`}
        tabIndex={stacked ? -1 : 0}
        hidden={stacked || undefined}
        title="Drag to resize · Arrow keys adjust · Enter resets"
        data-dragging={dragging ? "true" : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onLostPointerCapture}
        onDoubleClick={onDoubleClick}
        onKeyDown={onKeyDown}
      >
        <span className="kt-split-grip" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </div>
      <section
        id={rightId}
        className="kt-pane kt-split-right"
        aria-label={rightLabel}
      >
        {right}
      </section>
    </div>
  );
}

/* --------------------------------------------------------------------------
   Editor
   -------------------------------------------------------------------------- */

export type EditorFormat = "markdown" | "json";

const FORMATS: readonly EditorFormat[] = ["markdown", "json"];
const FORMAT_LABELS: Record<EditorFormat, string> = {
  markdown: "Markdown",
  json: "JSON",
};

export interface EditorProps {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  format?: EditorFormat;
  defaultFormat?: EditorFormat;
  onFormatChange?: (format: EditorFormat) => void;
  title?: string;
  sourceLabel?: string;
  previewLabel?: string;
  defaultSplit?: number;
  minSplit?: number;
  maxSplit?: number;
  height?: number | string;
  stackAt?: number;
  showHint?: boolean;
  className?: string;
  id?: string;
}

export function Editor({
  value,
  defaultValue = "",
  onChange,
  format,
  defaultFormat = "markdown",
  onFormatChange,
  title,
  sourceLabel,
  previewLabel = "Rendered preview",
  defaultSplit = 50,
  minSplit = 30,
  maxSplit = 70,
  height,
  stackAt = 520,
  showHint = true,
  className,
  id,
}: EditorProps) {
  const [internalFormat, setInternalFormat] =
    useState<EditorFormat>(defaultFormat);
  const activeFormat = format ?? internalFormat;
  const [internalValue, setInternalValue] = useState(defaultValue);
  const text = value ?? internalValue;
  const lo = Math.max(0, Math.min(minSplit, maxSplit));
  const hi = Math.min(100, Math.max(minSplit, maxSplit));
  const initialSplit = clampPct(defaultSplit, lo, hi);
  const [split, setSplit] = useState(initialSplit);
  const rootRef = useRef<HTMLDivElement>(null);
  const stacked = useStacked(rootRef, stackAt);
  const uid = sanitizeId(useId());
  const base = sanitizeId(id ?? uid);
  const tabRefs = useRef<Record<EditorFormat, HTMLButtonElement | null>>({
    markdown: null,
    json: null,
  });

  function updateValue(next: string) {
    if (value === undefined) setInternalValue(next);
    onChange?.(next);
  }

  function selectFormat(next: EditorFormat) {
    if (next === activeFormat) return;
    if (format === undefined) setInternalFormat(next);
    onFormatChange?.(next);
  }

  function onTabKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    const index = FORMATS.indexOf(activeFormat);
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % FORMATS.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + FORMATS.length) % FORMATS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = FORMATS.length - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    const next = FORMATS[nextIndex];
    selectFormat(next);
    tabRefs.current[next]?.focus();
  }

  let jsonError: string | null = null;
  let jsonPretty = "";
  if (activeFormat === "json") {
    try {
      const parsed: unknown = JSON.parse(text);
      jsonPretty = JSON.stringify(parsed, null, 2) ?? "";
    } catch (error) {
      jsonError = error instanceof Error ? error.message : "Invalid JSON";
    }
  }

  const trimmed = text.trim();
  const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;
  const meta =
    activeFormat === "markdown"
      ? `${wordCount} word${wordCount === 1 ? "" : "s"}`
      : jsonError
        ? "Invalid JSON"
        : "Valid JSON";
  const docTitle =
    title ?? (activeFormat === "markdown" ? "Document.md" : "Document.json");
  const sourceName =
    sourceLabel ??
    (activeFormat === "markdown" ? "Markdown source" : "JSON source");
  const resetLabel = `Reset ${initialSplit} / ${100 - initialSplit}`;
  const panelId = `${base}-panel`;

  return (
    <div
      ref={rootRef}
      id={id}
      className={cx("kt-editor", className)}
      data-format={activeFormat}
    >
      <div className="kt-editor-bar">
        <div
          className="kt-editor-tabs"
          role="tablist"
          aria-label="Document format"
        >
          {FORMATS.map((item) => {
            const selected = item === activeFormat;
            return (
              <button
                key={item}
                ref={(node) => {
                  tabRefs.current[item] = node;
                }}
                id={`${base}-tab-${item}`}
                type="button"
                role="tab"
                className="kt-editor-tab"
                aria-selected={selected}
                aria-controls={panelId}
                tabIndex={selected ? 0 : -1}
                onClick={() => selectFormat(item)}
                onKeyDown={onTabKeyDown}
              >
                {FORMAT_LABELS[item]}
              </button>
            );
          })}
        </div>
        <span className="kt-editor-format-note">
          {activeFormat === "markdown"
            ? "Live preview · safe Markdown"
            : "Live preview · validated JSON"}
        </span>
      </div>
      <div
        className="kt-editor-body"
        id={panelId}
        role="tabpanel"
        aria-labelledby={`${base}-tab-${activeFormat}`}
      >
        <SplitPane
          leftLabel={sourceName}
          rightLabel={previewLabel}
          separatorLabel="Resize editor and preview"
          value={split}
          onChange={setSplit}
          min={minSplit}
          max={maxSplit}
          height={height}
          stackAt={stackAt}
          left={
            <>
              <div className="kt-pane-toolbar">
                <span className="kt-pane-title">
                  <FileText size={14} aria-hidden="true" />
                  <span>{docTitle}</span>
                </span>
                <span className="kt-pane-meta">
                  <span className="kt-editor-words">{meta}</span>
                </span>
              </div>
              <textarea
                className="kt-editor-textarea"
                aria-label={sourceName}
                spellCheck={false}
                autoComplete="off"
                autoCapitalize="off"
                value={text}
                onChange={(event: ChangeEvent<HTMLTextAreaElement>) =>
                  updateValue(event.target.value)
                }
              />
            </>
          }
          right={
            <>
              <div className="kt-pane-toolbar">
                <span className="kt-pane-title">
                  <Eye size={14} aria-hidden="true" />
                  <span>Preview</span>
                </span>
                <span className="kt-pane-meta">
                  <span className="kt-editor-readout">
                    {split}% / {100 - split}%
                  </span>
                </span>
              </div>
              <div
                className="kt-preview"
                tabIndex={0}
                role="document"
                aria-label={previewLabel}
              >
                {activeFormat === "markdown" ? (
                  <Markdown>{text}</Markdown>
                ) : jsonError ? (
                  <div className="kt-editor-error" role="status">
                    <strong>Invalid JSON</strong>
                    <span>{jsonError}</span>
                  </div>
                ) : (
                  <CodeBlock
                    code={jsonPretty}
                    language="json"
                    title="Formatted JSON"
                  />
                )}
              </div>
            </>
          }
        />
      </div>
      {showHint && !stacked && (
        <div className="kt-editor-hint">
          <span className="kt-editor-hint-keys">
            <kbd>←</kbd>
            <kbd>→</kbd> resize <span aria-hidden="true">·</span>{" "}
            <kbd>Shift</kbd> 8% <span aria-hidden="true">·</span>{" "}
            <kbd>Home</kbd> / <kbd>End</kbd> {lo} / {hi}{" "}
            <span aria-hidden="true">·</span> <kbd>Enter</kbd> reset
          </span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setSplit(initialSplit)}
          >
            <RefreshCw aria-hidden="true" />
            {resetLabel}
          </Button>
        </div>
      )}
    </div>
  );
}

/* --------------------------------------------------------------------------
   FileUpload
   -------------------------------------------------------------------------- */

export interface UploadFile {
  id: string;
  name: string;
  size: number;
  type: string;
  file?: File;
}

export interface FileRejection {
  file: File;
  reason: string;
}

export interface FileUploadProps {
  label?: string;
  hint?: string;
  accept?: string;
  multiple?: boolean;
  /** Maximum size per file in bytes. Defaults to 5 MB. */
  maxSize?: number;
  maxFiles?: number;
  files?: UploadFile[];
  defaultFiles?: UploadFile[];
  onChange?: (files: UploadFile[]) => void;
  onReject?: (rejections: FileRejection[]) => void;
  validate?: (file: File) => string | undefined | null;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  id?: string;
}

const DEFAULT_MAX_SIZE = 5 * 1024 * 1024;
const DEFAULT_MAX_FILES = 8;
let uploadSeq = 0;

function nextFileId(file: File) {
  uploadSeq += 1;
  return `kt-upload-${Date.now().toString(36)}-${uploadSeq}-${file.name}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const rounded = value >= 10 ? Math.round(value) : Number(value.toFixed(1));
  return `${rounded} ${units[unit]}`;
}

function matchesAccept(file: File, accept?: string) {
  if (!accept) return true;
  const tokens = accept
    .split(",")
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
  if (!tokens.length) return true;
  const name = (file.name || "").toLowerCase();
  const type = (file.type || "").toLowerCase();
  return tokens.some((token) => {
    if (token === "*" || token === "*/*") return true;
    if (token.startsWith(".")) return name.endsWith(token);
    if (token.endsWith("/*")) return type.startsWith(token.slice(0, -1));
    return type === token;
  });
}

export function FileUpload({
  label = "Upload files",
  hint,
  accept,
  multiple = true,
  maxSize = DEFAULT_MAX_SIZE,
  maxFiles,
  files,
  defaultFiles = [],
  onChange,
  onReject,
  validate,
  disabled = false,
  required = false,
  className,
  id,
}: FileUploadProps) {
  const [internalFiles, setInternalFiles] =
    useState<UploadFile[]>(defaultFiles);
  const list = files ?? internalFiles;
  const [errors, setErrors] = useState<FileRejection[]>([]);
  const [status, setStatus] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const dragDepth = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const chooseRef = useRef<HTMLButtonElement>(null);
  const uid = sanitizeId(useId());
  const base = sanitizeId(id ?? uid);
  const inputId = `${base}-input`;
  const hintId = `${base}-hint`;
  const limitFiles = multiple ? Math.max(1, maxFiles ?? DEFAULT_MAX_FILES) : 1;
  const hintText =
    hint ??
    [
      accept ? `Accepted: ${accept}` : null,
      maxSize > 0 ? `Up to ${formatBytes(maxSize)} each` : null,
      `Max ${limitFiles} file${limitFiles === 1 ? "" : "s"}`,
    ]
      .filter(Boolean)
      .join(" · ");

  function addFiles(incoming: File[]) {
    if (disabled || incoming.length === 0) return;
    const next = [...list];
    const rejected: FileRejection[] = [];
    let added = 0;
    for (const file of incoming) {
      if (next.length >= limitFiles) {
        rejected.push({
          file,
          reason: `You can add up to ${limitFiles} file${limitFiles === 1 ? "" : "s"}.`,
        });
        continue;
      }
      if (!matchesAccept(file, accept)) {
        rejected.push({
          file,
          reason: `${file.name || "This file"} is not an accepted file type.`,
        });
        continue;
      }
      if (maxSize > 0 && file.size > maxSize) {
        rejected.push({
          file,
          reason: `${file.name || "This file"} is larger than ${formatBytes(maxSize)}.`,
        });
        continue;
      }
      const custom = validate?.(file);
      if (custom) {
        rejected.push({ file, reason: custom });
        continue;
      }
      next.push({
        id: nextFileId(file),
        name: file.name || "Untitled",
        size: file.size || 0,
        type: file.type || "",
        file,
      });
      added += 1;
    }
    if (added > 0) {
      if (files === undefined) setInternalFiles(next);
      onChange?.(next);
    }
    setErrors(rejected);
    if (rejected.length > 0) onReject?.(rejected);
    if (added > 0) {
      setStatus(`${added} file${added === 1 ? "" : "s"} added.`);
    } else if (rejected.length > 0) {
      setStatus(
        `${rejected.length} file${rejected.length === 1 ? "" : "s"} rejected.`,
      );
    } else {
      setStatus("");
    }
  }

  function removeFile(target: UploadFile) {
    if (disabled) return;
    const next = list.filter((file) => file.id !== target.id);
    if (files === undefined) setInternalFiles(next);
    onChange?.(next);
    setStatus(`${target.name} removed.`);
    chooseRef.current?.focus({ preventScroll: true });
  }

  function onInputChange(event: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.target.files ?? []);
    event.target.value = "";
    addFiles(picked);
  }

  function hasFiles(event: ReactDragEvent<HTMLElement>) {
    const types = event.dataTransfer?.types;
    if (!types) return false;
    return types.length === 0 || Array.from(types).includes("Files");
  }

  function onDragEnter(event: ReactDragEvent<HTMLDivElement>) {
    if (disabled || !hasFiles(event)) return;
    event.preventDefault();
    dragDepth.current += 1;
    setDragActive(true);
  }

  function onDragOver(event: ReactDragEvent<HTMLDivElement>) {
    if (disabled || !hasFiles(event)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
  }

  function onDragLeave(event: ReactDragEvent<HTMLDivElement>) {
    if (disabled) return;
    event.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragActive(false);
  }

  function onDrop(event: ReactDragEvent<HTMLDivElement>) {
    event.preventDefault();
    dragDepth.current = 0;
    setDragActive(false);
    if (disabled) return;
    addFiles(Array.from(event.dataTransfer?.files ?? []));
  }

  return (
    <div className={cx("kt-upload", className)}>
      <div className="kt-upload-head">
        <label htmlFor={inputId} className="kt-upload-label">
          {label}
          {required && (
            <span className="kt-upload-req" aria-hidden="true">
              {" "}
              *
            </span>
          )}
        </label>
        {hintText && (
          <span id={hintId} className="kt-upload-hint">
            {hintText}
          </span>
        )}
      </div>
      <input
        ref={inputRef}
        id={inputId}
        className="kt-sr-only"
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        aria-required={required || undefined}
        tabIndex={-1}
        aria-describedby={hintText ? hintId : undefined}
        onChange={onInputChange}
      />
      <div
        className="kt-upload-zone"
        data-dragging={dragActive ? "true" : undefined}
        data-disabled={disabled ? "true" : undefined}
        onDragEnter={onDragEnter}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
      >
        <span className="kt-upload-icon" aria-hidden="true">
          <FileText size={18} />
        </span>
        <div className="kt-upload-copy">
          <span className="kt-upload-prompt">
            Drag and drop {multiple ? "files" : "a file"} here, or
          </span>
          <Button
            ref={chooseRef}
            size="sm"
            variant="secondary"
            disabled={disabled}
            aria-controls={inputId}
            aria-describedby={hintText ? hintId : undefined}
            onClick={() => inputRef.current?.click()}
          >
            {multiple ? "Choose files" : "Choose file"}
          </Button>
        </div>
      </div>
      {errors.length > 0 && (
        <ul className="kt-upload-errors" role="alert">
          {errors.map((rejection, index) => (
            <li key={`${rejection.file.name}-${index}`}>
              <CircleAlert size={14} aria-hidden="true" />
              <span>{rejection.reason}</span>
            </li>
          ))}
        </ul>
      )}
      {list.length > 0 && (
        <ul className="kt-upload-list" aria-label={`${label} selected files`}>
          {list.map((file) => (
            <li key={file.id} className="kt-upload-file">
              <span className="kt-upload-file-icon" aria-hidden="true">
                <FileText size={15} />
              </span>
              <span className="kt-upload-file-copy">
                <span className="kt-upload-file-name">{file.name}</span>
                <span className="kt-upload-file-size">
                  {formatBytes(file.size)}
                </span>
              </span>
              <IconButton
                size="sm"
                label={`Remove ${file.name}`}
                disabled={disabled}
                onClick={() => removeFile(file)}
              >
                <X aria-hidden="true" />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
      <p className="kt-upload-status" role="status">
        {status}
      </p>
    </div>
  );
}

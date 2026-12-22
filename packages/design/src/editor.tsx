import {
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type DragEvent as ReactDragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import {
  Bold,
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  CodeXml,
  Copy,
  Eye,
  FileText,
  Folder,
  Italic,
  Link2,
  List,
  RefreshCw,
  Search,
  X,
} from "./icons.js";
import {
  CircleX,
  File as FileIcon,
  FileCode2,
  FileJson,
  FolderOpen,
  Heading2,
  ListOrdered,
  Quote,
  SquareCode,
} from "lucide-react";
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
   Syntax highlighting (dependency-free, lossless tokenisation)
   -------------------------------------------------------------------------- */

type TokenKind =
  | "comment"
  | "keyword"
  | "string"
  | "number"
  | "function"
  | "type"
  | "property"
  | "tag"
  | "variable";

interface CodeToken {
  kind: TokenKind | "plain";
  value: string;
}

function tokenizePattern(
  code: string,
  pattern: RegExp,
  classify: (groups: RegExpExecArray) => TokenKind | "plain",
): CodeToken[] {
  const tokens: CodeToken[] = [];
  let last = 0;
  pattern.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(code)) !== null) {
    if (!match[0]) {
      pattern.lastIndex += 1;
      continue;
    }
    if (match.index > last) {
      tokens.push({ kind: "plain", value: code.slice(last, match.index) });
    }
    tokens.push({ kind: classify(match), value: match[0] });
    last = match.index + match[0].length;
  }
  if (last < code.length) {
    tokens.push({ kind: "plain", value: code.slice(last) });
  }
  return tokens;
}

function tokenizeCode(code: string, language?: string): CodeToken[] {
  const raw = (language ?? "").trim().toLowerCase();
  if (!raw || ["text", "txt", "plain", "plaintext"].includes(raw)) {
    return [{ kind: "plain", value: code }];
  }
  const family = raw.startsWith(".") ? raw.slice(1) : raw;
  if (
    [
      "ts",
      "tsx",
      "typescript",
      "js",
      "jsx",
      "javascript",
      "mjs",
      "cjs",
    ].includes(family)
  ) {
    return tokenizePattern(
      code,
      /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|(\b0[xX][\da-fA-F]+\b|\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)|(\b(?:as|async|await|break|case|catch|class|const|continue|debugger|default|delete|do|else|enum|export|extends|false|finally|for|from|function|get|if|implements|import|in|instanceof|interface|let|new|null|of|private|protected|public|readonly|return|set|static|super|switch|this|throw|true|try|type|typeof|undefined|var|void|while|with|yield)\b)|([A-Za-z_$][\w$]*(?=\s*\())|(\b[A-Z][A-Za-z0-9_$]*\b)|([A-Za-z_$][\w$]*(?=\s*:))/g,
      (m) =>
        m[1]
          ? "comment"
          : m[2]
            ? "string"
            : m[3]
              ? "number"
              : m[4]
                ? "keyword"
                : m[5]
                  ? "function"
                  : m[6]
                    ? "type"
                    : m[7]
                      ? "property"
                      : "plain",
    );
  }
  if (family === "json" || family === "jsonc") {
    return tokenizePattern(
      code,
      /("(?:\\.|[^"\\])*"(?=\s*:))|("(?:\\.|[^"\\])*")|(\b(?:true|false|null)\b)|(-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)/g,
      (m) =>
        m[1]
          ? "property"
          : m[2]
            ? "string"
            : m[3]
              ? "keyword"
              : m[4]
                ? "number"
                : "plain",
    );
  }
  if (["bash", "sh", "shell", "zsh"].includes(family)) {
    return tokenizePattern(
      code,
      /(#[^\n]*)|("(?:\\.|[^"\\])*"|'[^']*')|(\$\{[^}]+\}|\$[\w@#?]+)|(\b(?:if|then|else|elif|fi|for|in|do|done|case|esac|while|function|export|local|return|echo|cd|set|source)\b)|(\b\d+(?:\.\d+)?\b)/g,
      (m) =>
        m[1]
          ? "comment"
          : m[2]
            ? "string"
            : m[3]
              ? "variable"
              : m[4]
                ? "keyword"
                : m[5]
                  ? "number"
                  : "plain",
    );
  }
  if (["py", "python"].includes(family)) {
    return tokenizePattern(
      code,
      /(#[^\n]*)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\b(?:and|as|assert|async|await|break|class|continue|def|del|elif|else|except|False|finally|for|from|global|if|import|in|is|lambda|None|nonlocal|not|or|pass|raise|return|True|try|while|with|yield)\b)|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_]\w*(?=\s*\())/g,
      (m) =>
        m[1]
          ? "comment"
          : m[2]
            ? "string"
            : m[3]
              ? "keyword"
              : m[4]
                ? "number"
                : m[5]
                  ? "function"
                  : "plain",
    );
  }
  if (["css", "scss", "less"].includes(family)) {
    return tokenizePattern(
      code,
      /(\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(@[\w-]+)|([\w-]+(?=\s*:))|(#[0-9a-fA-F]{3,8}\b)|(\b\d+(?:\.\d+)?(?:px|rem|em|%|s|ms|vh|vw|dvh)?\b)/g,
      (m) =>
        m[1]
          ? "comment"
          : m[2]
            ? "string"
            : m[3]
              ? "keyword"
              : m[4]
                ? "property"
                : m[5]
                  ? "number"
                  : m[6]
                    ? "number"
                    : "plain",
    );
  }
  if (["html", "xml", "svg", "vue", "svelte"].includes(family)) {
    return tokenizePattern(
      code,
      /(<!--[\s\S]*?-->)|(<\/?[\w:-]+|\/?>)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|([\w:-]+(?=\s*=))/g,
      (m) =>
        m[1]
          ? "comment"
          : m[2]
            ? "tag"
            : m[3]
              ? "string"
              : m[4]
                ? "property"
                : "plain",
    );
  }
  if (["md", "markdown"].includes(family)) {
    return tokenizePattern(
      code,
      /(^#{1,6}\s[^\n]*)|(^```[^\n]*$)|(`[^`\n]+`)|(\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|_[^_\n]+_)|(\[[^\]\n]*\]\([^)\n]*\))/gm,
      (m) =>
        m[1]
          ? "keyword"
          : m[2]
            ? "comment"
            : m[3]
              ? "string"
              : m[4]
                ? "type"
                : m[5]
                  ? "function"
                  : "plain",
    );
  }
  return tokenizePattern(
    code,
    /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(#[^\n]*)|(\b\d+(?:\.\d+)?\b)/g,
    (m) => (m[1] ? "string" : m[2] ? "comment" : m[3] ? "number" : "plain"),
  );
}

function renderTokens(tokens: readonly CodeToken[], keyPrefix: string) {
  return tokens.map((token, index) =>
    token.kind === "plain" ? (
      token.value
    ) : (
      <span
        key={`${keyPrefix}-${index}`}
        className={`kt-tok kt-tok-${token.kind}`}
      >
        {token.value}
      </span>
    ),
  );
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
  /** Apply dependency-free syntax highlighting for known languages. Defaults to true. */
  highlight?: boolean;
  className?: string;
}

export function CodeBlock({
  code,
  language,
  title,
  copyable = true,
  highlight = true,
  className,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const preRef = useRef<HTMLPreElement>(null);
  const tokens = highlight
    ? tokenizeCode(code, language)
    : [{ kind: "plain" as const, value: code }];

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
          {renderTokens(tokens, "code")}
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

type MarkdownAction =
  | "bold"
  | "italic"
  | "inlineCode"
  | "heading"
  | "bulletList"
  | "orderedList"
  | "quote"
  | "codeBlock"
  | "link";

interface MarkdownEdit {
  value: string;
  start: number;
  end: number;
}

function applyMarkdownAction(
  text: string,
  selectionStart: number,
  selectionEnd: number,
  action: MarkdownAction,
): MarkdownEdit {
  const from = Math.max(0, Math.min(selectionStart, text.length));
  const to = Math.max(from, Math.min(selectionEnd, text.length));
  const selected = text.slice(from, to);

  function wrap(
    before: string,
    after: string,
    placeholder: string,
  ): MarkdownEdit {
    const wrapped =
      selected.length > 0 &&
      from >= before.length &&
      text.slice(from - before.length, from) === before &&
      text.slice(to, to + after.length) === after;
    if (wrapped) {
      const value =
        text.slice(0, from - before.length) +
        selected +
        text.slice(to + after.length);
      return {
        value,
        start: from - before.length,
        end: from - before.length + selected.length,
      };
    }
    const body = selected || placeholder;
    const value = text.slice(0, from) + before + body + after + text.slice(to);
    const start = from + before.length;
    return { value, start, end: start + body.length };
  }

  function lineEdit(transform: (lines: string[]) => string[]): MarkdownEdit {
    const lineStart = text.lastIndexOf("\n", from - 1) + 1;
    let lineEnd = text.indexOf("\n", to);
    if (lineEnd === -1) lineEnd = text.length;
    const block = text.slice(lineStart, lineEnd);
    const lines = block.split("\n");
    const nextBlock = transform(lines).join("\n");
    const value = text.slice(0, lineStart) + nextBlock + text.slice(lineEnd);
    return {
      value,
      start: lineStart,
      end: lineStart + nextBlock.length,
    };
  }

  function toggleLinePrefix(prefix: string, pattern: RegExp): MarkdownEdit {
    return lineEdit((lines) => {
      const content = lines.filter((line) => line.trim().length > 0);
      const all =
        content.length > 0 && content.every((line) => pattern.test(line));
      return lines.map((line) => {
        if (!line.trim().length) return line;
        if (all) return line.replace(pattern, "");
        return prefix + line.replace(pattern, "");
      });
    });
  }

  switch (action) {
    case "bold":
      return wrap("**", "**", "bold text");
    case "italic":
      return wrap("*", "*", "italic text");
    case "inlineCode":
      return wrap("`", "`", "code");
    case "heading":
      return lineEdit((lines) => {
        const content = lines.filter((line) => line.trim().length > 0);
        const all =
          content.length > 0 &&
          content.every((line) => /^#{1,6}\s+/.test(line));
        return lines.map((line) => {
          if (!line.trim().length) return line;
          const next = line.replace(/^#{1,6}\s+/, "");
          return all ? next : `## ${next}`;
        });
      });
    case "bulletList":
      return toggleLinePrefix("- ", /^[-*+]\s+/);
    case "orderedList":
      return lineEdit((lines) => {
        const content = lines.filter((line) => line.trim().length > 0);
        const all =
          content.length > 0 && content.every((line) => /^\d+\.\s+/.test(line));
        let index = 0;
        return lines.map((line) => {
          if (!line.trim().length) return line;
          const next = line.replace(/^\d+\.\s+/, "");
          if (all) return next;
          index += 1;
          return `${index}. ${next}`;
        });
      });
    case "quote":
      return toggleLinePrefix("> ", /^>\s?/);
    case "codeBlock": {
      const fence = "```";
      const body = selected || "code";
      const leading = from > 0 && text[from - 1] !== "\n" ? "\n" : "";
      const trailing = to < text.length && text[to] !== "\n" ? "\n" : "";
      const insert = `${leading}${fence}\n${body}\n${fence}${trailing}`;
      const value = text.slice(0, from) + insert + text.slice(to);
      const start = from + leading.length + fence.length + 1;
      return { value, start, end: start + body.length };
    }
    case "link": {
      if (selected) {
        const value = `${text.slice(0, from)}[${selected}](https://)${text.slice(to)}`;
        const start = from + selected.length + 3;
        return { value, start, end: start + "https://".length };
      }
      const label = "link text";
      const value = `${text.slice(0, from)}[${label}](https://)${text.slice(to)}`;
      const start = from + 1;
      return { value, start, end: start + label.length };
    }
    default:
      return { value: text, start: from, end: to };
  }
}

const MARKDOWN_ACTIONS: readonly {
  id: MarkdownAction;
  label: string;
  shortcut?: string;
  keyshortcuts?: string;
  icon: ReactNode;
}[] = [
  {
    id: "bold",
    label: "Bold",
    shortcut: "Ctrl+B",
    keyshortcuts: "Control+B Meta+B",
    icon: <Bold aria-hidden="true" />,
  },
  {
    id: "italic",
    label: "Italic",
    shortcut: "Ctrl+I",
    keyshortcuts: "Control+I Meta+I",
    icon: <Italic aria-hidden="true" />,
  },
  {
    id: "inlineCode",
    label: "Inline code",
    icon: <CodeXml aria-hidden="true" />,
  },
  { id: "heading", label: "Heading", icon: <Heading2 aria-hidden="true" /> },
  {
    id: "link",
    label: "Link",
    shortcut: "Ctrl+K",
    keyshortcuts: "Control+K Meta+K",
    icon: <Link2 aria-hidden="true" />,
  },
  { id: "bulletList", label: "Bullet list", icon: <List aria-hidden="true" /> },
  {
    id: "orderedList",
    label: "Numbered list",
    icon: <ListOrdered aria-hidden="true" />,
  },
  { id: "quote", label: "Blockquote", icon: <Quote aria-hidden="true" /> },
  {
    id: "codeBlock",
    label: "Code block",
    icon: <SquareCode aria-hidden="true" />,
  },
];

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
  /** Show Markdown formatting controls in Markdown mode. Defaults to true. */
  toolbar?: boolean;
  /** Accessible name for the Markdown formatting toolbar. */
  toolbarLabel?: string;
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
  toolbar = true,
  toolbarLabel = "Markdown formatting",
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
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pendingSelectionRef = useRef<{ start: number; end: number } | null>(
    null,
  );
  const sourceId = `${base}-source`;

  useIsoLayoutEffect(() => {
    const pending = pendingSelectionRef.current;
    const textarea = textareaRef.current;
    if (!pending || !textarea) return;
    pendingSelectionRef.current = null;
    textarea.focus({ preventScroll: true });
    textarea.setSelectionRange(pending.start, pending.end);
  }, [text, activeFormat]);

  function updateValue(next: string) {
    if (value === undefined) setInternalValue(next);
    onChange?.(next);
  }

  function runMarkdownAction(action: MarkdownAction) {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const result = applyMarkdownAction(
      textarea.value,
      textarea.selectionStart ?? 0,
      textarea.selectionEnd ?? 0,
      action,
    );
    if (result.value === text) {
      textarea.focus({ preventScroll: true });
      textarea.setSelectionRange(result.start, result.end);
      return;
    }
    pendingSelectionRef.current = { start: result.start, end: result.end };
    updateValue(result.value);
  }

  function onToolbarKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const buttons = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>(
        "button:not(:disabled)",
      ),
    );
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return;
    let next: number | null = null;
    if (event.key === "ArrowRight") next = (index + 1) % buttons.length;
    else if (event.key === "ArrowLeft")
      next = (index - 1 + buttons.length) % buttons.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = buttons.length - 1;
    if (next === null) return;
    event.preventDefault();
    buttons[next]?.focus();
  }

  function onSourceKeyDown(event: ReactKeyboardEvent<HTMLTextAreaElement>) {
    if (!toolbar || activeFormat !== "markdown") return;
    if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
    const key = event.key.toLowerCase();
    const action =
      key === "b"
        ? "bold"
        : key === "i"
          ? "italic"
          : key === "k"
            ? "link"
            : null;
    if (!action) return;
    event.preventDefault();
    runMarkdownAction(action);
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
              {toolbar && activeFormat === "markdown" && (
                <div
                  className="kt-editor-toolbar"
                  role="toolbar"
                  aria-label={toolbarLabel}
                  aria-controls={sourceId}
                  onKeyDown={onToolbarKeyDown}
                >
                  {MARKDOWN_ACTIONS.map((action) => (
                    <IconButton
                      key={action.id}
                      size="sm"
                      className="kt-editor-tool"
                      label={action.label}
                      title={
                        action.shortcut
                          ? `${action.label} (${action.shortcut})`
                          : action.label
                      }
                      aria-keyshortcuts={action.keyshortcuts}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => runMarkdownAction(action.id)}
                    >
                      {action.icon}
                    </IconButton>
                  ))}
                </div>
              )}
              <textarea
                ref={textareaRef}
                id={sourceId}
                className="kt-editor-textarea"
                aria-label={sourceName}
                spellCheck={false}
                autoComplete="off"
                autoCapitalize="off"
                value={text}
                onKeyDown={onSourceKeyDown}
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

export type UploadFileStatus = "queued" | "uploading" | "complete" | "error";

export interface UploadFile {
  id: string;
  name: string;
  size: number;
  type: string;
  file?: File;
  /** Optional host-owned transfer state. */
  status?: UploadFileStatus;
  /** Upload completion in percent (0–100) when known. */
  progress?: number;
  /** Error copy shown for failed transfers. */
  error?: string;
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
  /** Emits a queued or uploading file the host should cancel. */
  onCancel?: (file: UploadFile) => void;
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
  onCancel,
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
  const cancelRefs = useRef(new Map<string, HTMLButtonElement>());
  const removeRefs = useRef(new Map<string, HTMLButtonElement>());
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
          {list.map((file) => {
            const status = file.status;
            const active = status === "uploading" || status === "queued";
            const numericProgress =
              typeof file.progress === "number" &&
              Number.isFinite(file.progress)
                ? Math.min(100, Math.max(0, Math.round(file.progress)))
                : active
                  ? 0
                  : undefined;
            const showProgress =
              (active ||
                (numericProgress !== undefined &&
                  status !== "complete" &&
                  status !== "error")) &&
              numericProgress !== undefined;
            const stateLabel =
              status === "error"
                ? (file.error ?? "Upload failed")
                : status === "complete"
                  ? "Uploaded"
                  : status === "queued"
                    ? "Queued"
                    : status === "uploading"
                      ? `Uploading ${numericProgress ?? 0}%`
                      : (file.error ?? null);
            return (
              <li key={file.id} className="kt-upload-file" data-status={status}>
                <span className="kt-upload-file-icon" aria-hidden="true">
                  <FileText size={15} />
                </span>
                <span className="kt-upload-file-copy">
                  <span className="kt-upload-file-name" title={file.name}>
                    {file.name}
                  </span>
                  <span className="kt-upload-file-size">
                    {formatBytes(file.size)}
                  </span>
                  {stateLabel && (
                    <span
                      className="kt-upload-file-state"
                      data-status={status}
                      role={status === "error" ? "status" : undefined}
                    >
                      {stateLabel}
                    </span>
                  )}
                  {showProgress && (
                    <span
                      className="kt-upload-progress"
                      role="progressbar"
                      aria-label={`${file.name} upload progress`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={numericProgress}
                      aria-valuetext={`${numericProgress}%`}
                    >
                      <span
                        className="kt-upload-progress-bar"
                        style={{ width: `${numericProgress}%` }}
                      />
                    </span>
                  )}
                </span>
                {onCancel && active && (
                  <IconButton
                    ref={(node) => {
                      if (node) cancelRefs.current.set(file.id, node);
                      else cancelRefs.current.delete(file.id);
                    }}
                    size="sm"
                    label={`Cancel upload of ${file.name}`}
                    disabled={disabled}
                    onClick={() => {
                      const trigger = cancelRefs.current.get(file.id);
                      onCancel(file);
                      window.setTimeout(() => {
                        if (trigger?.isConnected) return;
                        const remove = removeRefs.current.get(file.id);
                        const fallback = chooseRef.current;
                        (remove?.isConnected ? remove : fallback)?.focus({
                          preventScroll: true,
                        });
                      }, 0);
                    }}
                  >
                    <CircleX aria-hidden="true" />
                  </IconButton>
                )}
                <IconButton
                  ref={(node) => {
                    if (node) removeRefs.current.set(file.id, node);
                    else removeRefs.current.delete(file.id);
                  }}
                  size="sm"
                  label={`Remove ${file.name}`}
                  disabled={disabled}
                  onClick={() => removeFile(file)}
                >
                  <X aria-hidden="true" />
                </IconButton>
              </li>
            );
          })}
        </ul>
      )}
      <p className="kt-upload-status" role="status">
        {status}
      </p>
    </div>
  );
}

/* --------------------------------------------------------------------------
   TreeView
   -------------------------------------------------------------------------- */

export interface TreeNode {
  id: string;
  label: string;
  children?: readonly TreeNode[];
  icon?: ReactNode;
  meta?: ReactNode;
  disabled?: boolean;
}

export interface TreeViewProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "children" | "onSelect"
> {
  nodes: readonly TreeNode[];
  selectedId?: string | null;
  defaultSelectedId?: string | null;
  expandedIds?: readonly string[];
  defaultExpandedIds?: readonly string[];
  onSelect?: (id: string, node: TreeNode) => void;
  onExpandedChange?: (ids: string[]) => void;
  onOpen?: (id: string, node: TreeNode) => void;
  label?: string;
  emptyLabel?: string;
  disabled?: boolean;
}

interface TreeEntry {
  node: TreeNode;
  depth: number;
  parentId: string | null;
  posInSet: number;
  setSize: number;
}

function findTreeNode(nodes: readonly TreeNode[], id: string): TreeNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    if (node.children?.length) {
      const found = findTreeNode(node.children, id);
      if (found) return found;
    }
  }
  return null;
}

function treeContainsId(node: TreeNode, id: string): boolean {
  if (!node.children?.length) return false;
  return node.children.some(
    (child) => child.id === id || treeContainsId(child, id),
  );
}

function treeFileIcon(node: TreeNode, expanded: boolean) {
  if (node.icon) return node.icon;
  if (node.children !== undefined) {
    return expanded ? (
      <FolderOpen aria-hidden="true" />
    ) : (
      <Folder aria-hidden="true" />
    );
  }
  const label = node.label.toLowerCase();
  if (label.endsWith(".json")) return <FileJson aria-hidden="true" />;
  if (/\.(tsx?|jsx?|css|py|sh|sql|html)$/.test(label)) {
    return <FileCode2 aria-hidden="true" />;
  }
  if (/\.(md|txt|mdx)$/.test(label)) return <FileText aria-hidden="true" />;
  return <FileIcon aria-hidden="true" />;
}

export function TreeView({
  nodes,
  selectedId,
  defaultSelectedId = null,
  expandedIds,
  defaultExpandedIds = [],
  onSelect,
  onExpandedChange,
  onOpen,
  label = "Files",
  emptyLabel = "No files",
  disabled = false,
  className,
  id,
  onKeyDown,
  ...rest
}: TreeViewProps) {
  const [internalSelected, setInternalSelected] = useState<string | null>(
    defaultSelectedId,
  );
  const selected = selectedId !== undefined ? selectedId : internalSelected;
  const [internalExpanded, setInternalExpanded] = useState<ReadonlySet<string>>(
    () => new Set(defaultExpandedIds),
  );
  const expandedSet = expandedIds ? new Set(expandedIds) : internalExpanded;
  const [activeId, setActiveId] = useState<string | null>(
    () => selectedId ?? defaultSelectedId ?? nodes[0]?.id ?? null,
  );
  const itemRefs = useRef(new Map<string, HTMLDivElement>());
  const uid = sanitizeId(useId());
  const base = sanitizeId(id ?? uid);

  const entries: TreeEntry[] = [];
  const entryMap = new Map<string, TreeEntry>();
  function walk(
    list: readonly TreeNode[],
    depth: number,
    parentId: string | null,
  ) {
    list.forEach((node, index) => {
      const entry: TreeEntry = {
        node,
        depth,
        parentId,
        posInSet: index + 1,
        setSize: list.length,
      };
      entries.push(entry);
      entryMap.set(node.id, entry);
      if (node.children?.length && expandedSet.has(node.id)) {
        walk(node.children, depth + 1, node.id);
      }
    });
  }
  walk(nodes, 0, null);

  const activeVisible = activeId && entryMap.has(activeId) ? activeId : null;
  const selectedVisible = selected && entryMap.has(selected) ? selected : null;
  const resolvedActive =
    activeVisible ?? selectedVisible ?? entries[0]?.node.id ?? null;

  function focusNode(id: string | null | undefined) {
    if (!id) return;
    setActiveId(id);
    itemRefs.current.get(id)?.focus({ preventScroll: true });
  }

  function setExpanded(next: Set<string>) {
    if (expandedIds === undefined) setInternalExpanded(next);
    onExpandedChange?.(Array.from(next));
  }

  function toggleExpanded(id: string, force?: boolean) {
    const node = findTreeNode(nodes, id);
    if (!node?.children?.length) return;
    const next = new Set(expandedSet);
    const willExpand = force === undefined ? !next.has(id) : force;
    if (willExpand) next.add(id);
    else next.delete(id);
    setExpanded(next);
    if (
      !willExpand &&
      activeId &&
      activeId !== id &&
      treeContainsId(node, activeId)
    ) {
      setActiveId(id);
    }
  }

  function selectNode(node: TreeNode) {
    if (disabled || node.disabled) return;
    if (selectedId === undefined) setInternalSelected(node.id);
    onSelect?.(node.id, node);
  }

  function rowKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const index = entries.findIndex(
      (entry) => entry.node.id === resolvedActive,
    );
    const current = index >= 0 ? entries[index] : null;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      focusNode(entries[Math.min(entries.length - 1, index + 1)]?.node.id);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      focusNode(entries[Math.max(0, (index < 0 ? 0 : index) - 1)]?.node.id);
    } else if (event.key === "Home") {
      event.preventDefault();
      focusNode(entries[0]?.node.id);
    } else if (event.key === "End") {
      event.preventDefault();
      focusNode(entries[entries.length - 1]?.node.id);
    } else if (event.key === "ArrowRight" && current) {
      event.preventDefault();
      const hasChildren = Boolean(current.node.children?.length);
      if (hasChildren && !expandedSet.has(current.node.id)) {
        toggleExpanded(current.node.id, true);
      } else if (hasChildren && current.node.children?.[0]) {
        focusNode(current.node.children[0].id);
      }
    } else if (event.key === "ArrowLeft" && current) {
      event.preventDefault();
      if (current.node.children?.length && expandedSet.has(current.node.id)) {
        toggleExpanded(current.node.id, false);
      } else if (current.parentId) {
        focusNode(current.parentId);
      }
    } else if ((event.key === "Enter" || event.key === " ") && current) {
      event.preventDefault();
      if (disabled || current.node.disabled) return;
      selectNode(current.node);
      if (event.key === "Enter") {
        if (current.node.children?.length) {
          toggleExpanded(current.node.id);
        } else {
          onOpen?.(current.node.id, current.node);
        }
      }
    }
  }

  function renderNode(node: TreeNode): ReactNode {
    const hasChildren = Boolean(node.children?.length);
    const expanded = hasChildren && expandedSet.has(node.id);
    const isSelected = selected === node.id;
    const isDisabled = disabled || Boolean(node.disabled);

    return (
      <div className="kt-tree-branch" key={node.id}>
        <div
          ref={(element) => {
            if (element) itemRefs.current.set(node.id, element);
            else itemRefs.current.delete(node.id);
          }}
          id={`${base}-item-${sanitizeId(node.id)}`}
          role="treeitem"
          aria-level={(entryMap.get(node.id)?.depth ?? 0) + 1}
          aria-expanded={hasChildren ? expanded : undefined}
          aria-selected={isSelected}
          aria-disabled={isDisabled || undefined}
          tabIndex={resolvedActive === node.id && !isDisabled ? 0 : -1}
          title={node.label}
          className="kt-tree-row"
          data-selected={isSelected ? "true" : undefined}
          style={
            {
              paddingInlineStart: `calc(0.35rem + ${
                (entryMap.get(node.id)?.depth ?? 0) * 0.95
              }rem)`,
            } as CSSProperties
          }
          onClick={(event) => {
            if (isDisabled) return;
            setActiveId(node.id);
            selectNode(node);
            event.currentTarget.focus({ preventScroll: true });
          }}
          onFocus={() => setActiveId(node.id)}
          onDoubleClick={() => {
            if (isDisabled) return;
            selectNode(node);
            if (hasChildren) toggleExpanded(node.id);
            onOpen?.(node.id, node);
          }}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            if (!event.defaultPrevented) rowKeyDown(event);
          }}
        >
          <span
            className="kt-tree-toggle"
            aria-hidden="true"
            onClick={(event) => {
              if (!hasChildren || isDisabled) return;
              event.stopPropagation();
              toggleExpanded(node.id);
            }}
          >
            {hasChildren ? expanded ? <ChevronDown /> : <ChevronRight /> : null}
          </span>
          <span className="kt-tree-icon" aria-hidden="true">
            {treeFileIcon(node, expanded)}
          </span>
          <span className="kt-tree-label">{node.label}</span>
          {node.meta != null && (
            <span className="kt-tree-meta">{node.meta}</span>
          )}
        </div>
        {hasChildren && expanded && (
          <div className="kt-tree-group" role="group">
            {node.children?.map(renderNode)}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      {...rest}
      id={id}
      className={cx("kt-tree-view", className)}
      role="tree"
      aria-label={label}
    >
      {entries.length === 0 ? (
        <div className="kt-tree-empty" role="status">
          {emptyLabel}
        </div>
      ) : (
        nodes.map(renderNode)
      )}
    </div>
  );
}

/* --------------------------------------------------------------------------
   ResourcePicker
   -------------------------------------------------------------------------- */

export interface ResourceItem {
  id: string;
  name: string;
  kind?: string;
  description?: string;
  meta?: string;
  tags?: readonly string[];
  icon?: ReactNode;
  disabled?: boolean;
}

export interface ResourcePickerProps extends Omit<
  ComponentPropsWithoutRef<"div">,
  "children" | "onChange"
> {
  resources: readonly ResourceItem[];
  value?: readonly string[];
  defaultValue?: readonly string[];
  onChange?: (ids: string[], items: ResourceItem[]) => void;
  multiple?: boolean;
  maxSelected?: number;
  label?: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  loading?: boolean;
  loadingLabel?: string;
  error?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  query?: string;
  defaultQuery?: string;
  onQueryChange?: (query: string) => void;
  filterLocally?: boolean;
  disabled?: boolean;
  className?: string;
  id?: string;
}

export function ResourcePicker({
  resources,
  value,
  defaultValue = [],
  onChange,
  multiple = false,
  maxSelected,
  label = "Resources",
  searchPlaceholder = "Search resources…",
  emptyLabel = "No matching resources.",
  loading = false,
  loadingLabel = "Loading resources…",
  error,
  onRetry,
  retryLabel = "Retry",
  query,
  defaultQuery = "",
  onQueryChange,
  filterLocally = true,
  disabled = false,
  className,
  id,
  ...rest
}: ResourcePickerProps) {
  const [internalSelected, setInternalSelected] = useState<string[]>([
    ...defaultValue,
  ]);
  const selectedIds = value !== undefined ? value : internalSelected;
  const selectedSet = new Set(selectedIds);
  const [internalQuery, setInternalQuery] = useState(defaultQuery);
  const currentQuery = query !== undefined ? query : internalQuery;
  const [activeId, setActiveId] = useState<string | null>(
    () => defaultValue[0] ?? null,
  );
  const [notice, setNotice] = useState("");
  const optionRefs = useRef(new Map<string, HTMLDivElement>());
  const uid = sanitizeId(useId());
  const base = sanitizeId(id ?? uid);
  const labelId = `${base}-label`;
  const queryText = currentQuery.trim().toLowerCase();
  const filtered =
    filterLocally && queryText
      ? resources.filter((item) =>
          [
            item.name,
            item.kind,
            item.description,
            item.meta,
            ...(item.tags ?? []),
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(queryText),
        )
      : resources;
  const enabled = filtered.filter((item) => !item.disabled);
  const activeVisible =
    activeId && enabled.some((item) => item.id === activeId) ? activeId : null;
  const resolvedActive =
    activeVisible ??
    selectedIds.find((sid) => enabled.some((item) => item.id === sid)) ??
    enabled[0]?.id ??
    null;

  function emit(nextIds: string[]) {
    if (value === undefined) setInternalSelected(nextIds);
    const items = nextIds
      .map((sid) => resources.find((item) => item.id === sid))
      .filter((item): item is ResourceItem => Boolean(item));
    onChange?.(nextIds, items);
  }

  function toggle(item: ResourceItem) {
    if (disabled || item.disabled) return;
    setActiveId(item.id);
    if (multiple) {
      if (selectedSet.has(item.id)) {
        setNotice("");
        emit(selectedIds.filter((sid) => sid !== item.id));
        return;
      }
      if (maxSelected !== undefined && selectedIds.length >= maxSelected) {
        setNotice(
          `You can select up to ${maxSelected} resource${maxSelected === 1 ? "" : "s"}.`,
        );
        return;
      }
      setNotice("");
      emit([...selectedIds, item.id]);
    } else {
      setNotice("");
      emit([item.id]);
    }
  }

  function moveTo(id: string | null | undefined) {
    if (!id) return;
    setActiveId(id);
    optionRefs.current.get(id)?.focus({ preventScroll: true });
  }

  function optionKeyDown(
    event: ReactKeyboardEvent<HTMLDivElement>,
    item: ResourceItem,
  ) {
    const index = enabled.findIndex((entry) => entry.id === item.id);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveTo(enabled[Math.min(enabled.length - 1, index + 1)]?.id);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveTo(enabled[Math.max(0, index - 1)]?.id);
    } else if (event.key === "Home") {
      event.preventDefault();
      moveTo(enabled[0]?.id);
    } else if (event.key === "End") {
      event.preventDefault();
      moveTo(enabled[enabled.length - 1]?.id);
    } else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      toggle(item);
    }
  }

  function updateQuery(next: string) {
    if (query === undefined) setInternalQuery(next);
    setActiveId(null);
    onQueryChange?.(next);
  }

  return (
    <div
      {...rest}
      id={id}
      className={cx("kt-resource-picker", className)}
      role="group"
      aria-labelledby={labelId}
      aria-busy={loading || undefined}
      data-loading={loading ? "true" : undefined}
    >
      <div className="kt-resource-head">
        <span id={labelId} className="kt-resource-label">
          {label}
        </span>
        <span className="kt-resource-summary">
          {selectedIds.length} selected
          {selectedIds.length > 0 && (
            <button
              type="button"
              className="kt-resource-clear"
              disabled={disabled}
              onClick={() => {
                setNotice("");
                emit([]);
              }}
            >
              Clear selection
            </button>
          )}
        </span>
      </div>
      <div className="kt-resource-search">
        <Search size={15} aria-hidden="true" />
        <input
          type="search"
          className="kt-input"
          aria-label={`Search ${label}`}
          aria-controls={filtered.length > 0 ? `${base}-list` : undefined}
          placeholder={searchPlaceholder}
          value={currentQuery}
          disabled={disabled}
          onChange={(event) => updateQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              moveTo(enabled[0]?.id);
            }
          }}
        />
      </div>
      {loading && (
        <div className="kt-resource-status" role="status">
          <span className="kt-spinner" aria-hidden="true" />
          <span>{loadingLabel}</span>
        </div>
      )}
      {error && (
        <div className="kt-resource-error" role="alert">
          <CircleAlert size={15} aria-hidden="true" />
          <span>{error}</span>
          {onRetry && (
            <Button size="sm" disabled={disabled} onClick={onRetry}>
              {retryLabel}
            </Button>
          )}
        </div>
      )}
      {filtered.length > 0 ? (
        <div
          id={`${base}-list`}
          className="kt-resource-list"
          role="listbox"
          aria-label={label}
          aria-multiselectable={multiple || undefined}
        >
          {filtered.map((item) => {
            const isSelected = selectedSet.has(item.id);
            const isDisabled = disabled || Boolean(item.disabled);
            const active = resolvedActive === item.id;
            return (
              <div
                key={item.id}
                ref={(element) => {
                  if (element) optionRefs.current.set(item.id, element);
                  else optionRefs.current.delete(item.id);
                }}
                id={`${base}-option-${sanitizeId(item.id)}`}
                role="option"
                aria-selected={isSelected}
                aria-disabled={isDisabled || undefined}
                tabIndex={active && !isDisabled ? 0 : -1}
                className="kt-resource-option"
                data-selected={isSelected ? "true" : undefined}
                onClick={() => {
                  toggle(item);
                  if (!isDisabled) {
                    optionRefs.current
                      .get(item.id)
                      ?.focus({ preventScroll: true });
                  }
                }}
                onFocus={() => setActiveId(item.id)}
                onKeyDown={(event) => optionKeyDown(event, item)}
              >
                <span className="kt-resource-mark" aria-hidden="true">
                  {isSelected && <Check />}
                </span>
                <span className="kt-resource-icon" aria-hidden="true">
                  {item.icon ?? <FileText />}
                </span>
                <span className="kt-resource-copy">
                  <span className="kt-resource-name">{item.name}</span>
                  {item.description && (
                    <span className="kt-resource-desc">{item.description}</span>
                  )}
                  {item.tags && item.tags.length > 0 && (
                    <span className="kt-resource-tags">
                      {item.tags.map((tag) => (
                        <span key={tag} className="kt-resource-tag">
                          {tag}
                        </span>
                      ))}
                    </span>
                  )}
                </span>
                {(item.kind || item.meta) && (
                  <span className="kt-resource-meta">
                    {[item.kind, item.meta].filter(Boolean).join(" · ")}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        !loading &&
        !error && (
          <div className="kt-resource-empty" role="status">
            {emptyLabel}
          </div>
        )
      )}
      {notice && (
        <p className="kt-resource-notice" role="status">
          {notice}
        </p>
      )}
    </div>
  );
}

/* --------------------------------------------------------------------------
   CodeDiff
   -------------------------------------------------------------------------- */

type DiffKind = "same" | "add" | "remove";

interface DiffOp {
  kind: DiffKind;
  text: string;
  oldLine?: number;
  newLine?: number;
}

interface DiffRow {
  kind: DiffKind | "gap";
  text?: string;
  oldLine?: number;
  newLine?: number;
  count?: number;
}

function splitCodeLines(value: string): string[] {
  if (!value) return [];
  const normalized = value.replace(/\r\n?/g, "\n");
  return normalized.endsWith("\n")
    ? normalized.slice(0, -1).split("\n")
    : normalized.split("\n");
}

function compareLines(before: string[], after: string[]): DiffOp[] {
  const n = before.length;
  const m = after.length;
  const ops: DiffOp[] = [];
  if ((n + 1) * (m + 1) > 1_200_000) {
    let oldLine = 1;
    let newLine = 1;
    before.forEach((text) =>
      ops.push({ kind: "remove", text, oldLine: oldLine++ }),
    );
    after.forEach((text) =>
      ops.push({ kind: "add", text, newLine: newLine++ }),
    );
    return ops;
  }
  const width = m + 1;
  const table = new Uint32Array((n + 1) * width);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      table[i * width + j] =
        before[i] === after[j]
          ? table[(i + 1) * width + j + 1] + 1
          : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    }
  }
  let i = 0;
  let j = 0;
  let oldLine = 1;
  let newLine = 1;
  while (i < n && j < m) {
    if (before[i] === after[j]) {
      ops.push({
        kind: "same",
        text: before[i],
        oldLine: oldLine++,
        newLine: newLine++,
      });
      i += 1;
      j += 1;
    } else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) {
      ops.push({ kind: "remove", text: before[i], oldLine: oldLine++ });
      i += 1;
    } else {
      ops.push({ kind: "add", text: after[j], newLine: newLine++ });
      j += 1;
    }
  }
  while (i < n) {
    ops.push({ kind: "remove", text: before[i], oldLine: oldLine++ });
    i += 1;
  }
  while (j < m) {
    ops.push({ kind: "add", text: after[j], newLine: newLine++ });
    j += 1;
  }
  return ops;
}

function diffRows(ops: readonly DiffOp[], context: number): DiffRow[] {
  const changed = ops
    .map((op, index) => (op.kind === "same" ? -1 : index))
    .filter((index) => index >= 0);
  if (!changed.length) return [];
  const showAll = !Number.isFinite(context) || context < 0;
  const include = new Set<number>();
  if (showAll) {
    ops.forEach((_, index) => include.add(index));
  } else {
    const pad = Math.max(0, Math.floor(context));
    for (const index of changed) {
      for (
        let cursor = Math.max(0, index - pad);
        cursor <= Math.min(ops.length - 1, index + pad);
        cursor += 1
      ) {
        include.add(cursor);
      }
    }
  }
  const rows: DiffRow[] = [];
  let index = 0;
  while (index < ops.length) {
    if (include.has(index)) {
      rows.push(ops[index]);
      index += 1;
      continue;
    }
    const start = index;
    while (index < ops.length && !include.has(index)) index += 1;
    rows.push({ kind: "gap", count: index - start });
  }
  return rows;
}

function unifiedDiff(ops: readonly DiffOp[]): string {
  return ops
    .map(
      (op) =>
        `${op.kind === "add" ? "+" : op.kind === "remove" ? "-" : " "}${op.text}`,
    )
    .join("\n");
}

export interface CodeDiffProps {
  before: string;
  after: string;
  language?: string;
  title?: string;
  beforeLabel?: string;
  afterLabel?: string;
  /** Unchanged lines kept around each change. Defaults to 3; use Infinity for all lines. */
  context?: number;
  highlight?: boolean;
  copyable?: boolean;
  className?: string;
}

export function CodeDiff({
  before,
  after,
  language,
  title = "Code changes",
  beforeLabel = "Before",
  afterLabel = "After",
  context = 3,
  highlight = true,
  copyable = true,
  className,
}: CodeDiffProps) {
  const [copied, setCopied] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const ops = compareLines(splitCodeLines(before), splitCodeLines(after));
  const added = ops.filter((op) => op.kind === "add").length;
  const removed = ops.filter((op) => op.kind === "remove").length;
  const rows = diffRows(ops, context);
  const copyText = `--- ${beforeLabel}\n+++ ${afterLabel}\n${unifiedDiff(ops)}`;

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
      await navigator.clipboard.writeText(copyText);
    } catch {
      const body = bodyRef.current;
      if (body) {
        const range = document.createRange();
        range.selectNodeContents(body);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
    }
    setCopied(true);
  }

  return (
    <div className={cx("kt-code-diff", className)}>
      <div className="kt-code-diff-bar">
        <span className="kt-code-diff-title">{title}</span>
        <span
          className="kt-code-diff-stats"
          aria-label={`${added} added, ${removed} removed`}
        >
          <span data-kind="add">+{added}</span>
          <span data-kind="remove">-{removed}</span>
        </span>
        {copyable && (
          <IconButton
            size="sm"
            className="kt-code-diff-copy"
            label={copied ? "Copied" : "Copy diff"}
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
      <div
        ref={bodyRef}
        className="kt-code-diff-body"
        tabIndex={0}
        role="region"
        aria-label={`${title} diff`}
      >
        {rows.length === 0 ? (
          <div className="kt-code-diff-empty" role="status">
            No changes between {beforeLabel} and {afterLabel}.
          </div>
        ) : (
          <table className="kt-code-diff-table">
            <caption className="kt-sr-only">
              {beforeLabel} to {afterLabel} changes
            </caption>
            <tbody>
              {rows.map((row, rowIndex) =>
                row.kind === "gap" ? (
                  <tr key={`gap-${rowIndex}`} className="kt-code-diff-gap">
                    <td colSpan={4}>
                      … {row.count} unchanged line{row.count === 1 ? "" : "s"}
                    </td>
                  </tr>
                ) : (
                  <tr
                    key={`${row.kind}-${row.oldLine ?? ""}-${row.newLine ?? ""}-${rowIndex}`}
                    className="kt-code-diff-row"
                    data-kind={row.kind}
                  >
                    <td className="kt-code-diff-num" aria-hidden="true">
                      {row.oldLine ?? ""}
                    </td>
                    <td className="kt-code-diff-num" aria-hidden="true">
                      {row.newLine ?? ""}
                    </td>
                    <td className="kt-code-diff-mark" aria-hidden="true">
                      {row.kind === "add"
                        ? "+"
                        : row.kind === "remove"
                          ? "-"
                          : " "}
                    </td>
                    <td className="kt-code-diff-code">
                      <code>
                        <span className="kt-sr-only">
                          {row.kind === "add"
                            ? "Added: "
                            : row.kind === "remove"
                              ? "Removed: "
                              : ""}
                        </span>
                        {renderTokens(
                          highlight
                            ? tokenizeCode(row.text ?? "", language)
                            : [{ kind: "plain", value: row.text ?? "" }],
                          `diff-${rowIndex}`,
                        )}
                      </code>
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

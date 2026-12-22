import { useState, type CSSProperties } from "react";
import { Badge, Card, Text } from "@kasitek-labs/design";
import {
  CodeBlock,
  Editor,
  FileUpload,
  Markdown,
  SplitPane,
  type EditorFormat,
  type UploadFile,
} from "@kasitek-labs/design/editor";
import type { ComponentSpec } from "./components/DocParts";

const MARKDOWN_SAMPLE = [
  "# Release notes",
  "",
  "## Workspace improvements",
  "",
  "This week we made **project search** faster and kept *draft indicators* intact.",
  "",
  "- Filter projects by status from the toolbar",
  "- Open the command menu with `⌘K`",
  "- Pin frequently used projects to the sidebar",
  "",
  "> Preview renders locally. No external requests are made.",
  "",
  "```bash",
  "npm run preview",
  "```",
  "",
  "Read the [workspace guide](#/components/markdown) or visit [KasiTek](https://kasitek.co.za).",
  "",
  "Unsafe link: [blocked](javascript:alert).",
  "",
  'Raw HTML is skipped: <span data-raw-html="true"></span><img src="https://example.com/raw.png" alt="Raw image"> only Markdown renders.',
  "",
  "![Architecture diagram](https://example.com/diagram.png)",
].join("\n");

const CODE_SAMPLE = [
  "export function greet(name: string) {",
  "  return `Hello, ${name}`;",
  "}",
  "",
  'greet("Nexus");',
].join("\n");

const EDITOR_MARKDOWN = [
  "# Release notes",
  "",
  "## Workspace improvements",
  "",
  "This week we made **project search** faster and simplified workspace navigation.",
  "",
  "- Filter projects by status from the toolbar",
  "- Open the command menu with `⌘K` from anywhere",
  "- Group activity by environment in project settings",
  "- Pin frequently used projects to the sidebar",
  "",
  "### Fixes",
  "",
  "- Restored draft indicators on project cards",
  "- Reduced table flicker during refresh",
  "- Fixed preview links on shared reports",
  "",
  "```bash",
  "$ npm run preview",
  "```",
  "",
  "Read the [workspace guide](#/components/editor) for token definitions.",
].join("\n");

const EDITOR_JSON = JSON.stringify(
  {
    release: "1.4.0",
    channel: "preview",
    changes: ["Faster project search", "Restored draft indicators"],
    verified: true,
  },
  null,
  2,
);

const PREVIEW_MARKDOWN = [
  "### Safe Markdown",
  "",
  "**Bold**, *italic* and `inline code`.",
  "",
  "- Lists stay scoped",
  "- Inline `code` and fences stay copyable",
  "",
  "```ts",
  "const safe = true;",
  "```",
].join("\n");

const paneStyle: CSSProperties = {
  flex: 1,
  minHeight: 0,
  overflow: "auto",
  padding: 14,
  fontSize: "var(--kt-sm)",
  lineHeight: 1.5,
};

const previewPaneStyle: CSSProperties = {
  flex: 1,
  minHeight: 0,
  overflow: "auto",
  padding: 10,
  fontSize: "var(--kt-caption)",
  lineHeight: 1.4,
};

export function MarkdownDemo() {
  return (
    <Card className="stack">
      <div className="row">
        <h2>Safe document rendering</h2>
        <Badge tone="success">No raw HTML</Badge>
      </div>
      <Markdown>{MARKDOWN_SAMPLE}</Markdown>
    </Card>
  );
}

export function CodeBlockDemo() {
  return (
    <Card className="stack">
      <div className="row">
        <h2>Copyable code</h2>
        <Badge>Copy</Badge>
      </div>
      <CodeBlock title="src/greet.ts" language="ts" code={CODE_SAMPLE} />
      <Text variant="muted">
        Copy writes the exact snippet to the clipboard and announces the change.
      </Text>
    </Card>
  );
}

export function EditorDemo() {
  const [format, setFormat] = useState<EditorFormat>("markdown");
  const [docs, setDocs] = useState<Record<EditorFormat, string>>({
    markdown: EDITOR_MARKDOWN,
    json: EDITOR_JSON,
  });

  return (
    <Editor
      format={format}
      onFormatChange={setFormat}
      value={docs[format]}
      onChange={(value) =>
        setDocs((previous) => ({ ...previous, [format]: value }))
      }
      title={format === "markdown" ? "Release notes.md" : "release-notes.json"}
    />
  );
}

export function SplitPaneDemo() {
  const [split, setSplit] = useState(50);

  return (
    <div className="stack">
      <SplitPane
        leftLabel="Source"
        rightLabel="Preview"
        separatorLabel="Resize source and preview"
        value={split}
        onChange={setSplit}
        height={300}
        left={
          <div style={paneStyle}>
            <strong>Source</strong>
            <p style={{ margin: "6px 0 0", color: "var(--kt-muted)" }}>
              Drag the 24 px handle, or focus it and press the arrow keys. Hold
              Shift for 8% steps.
            </p>
          </div>
        }
        right={
          <div style={paneStyle}>
            <strong>Preview</strong>
            <p style={{ margin: "6px 0 0", color: "var(--kt-muted)" }}>
              Home and End jump to the limits. Enter, Space or a double-click
              resets the split to 50 / 50.
            </p>
          </div>
        }
      />
      <Text variant="muted">
        Current split: {split}% / {100 - split}%
      </Text>
    </div>
  );
}

export function FileUploadDemo() {
  const [files, setFiles] = useState<UploadFile[]>([]);

  return (
    <div className="stack">
      <Card className="stack">
        <div className="row">
          <h2>Attachments</h2>
          <Badge>{files.length} of 3</Badge>
        </div>
        <FileUpload
          label="Upload files"
          hint="Markdown, JSON or text up to 1 MB · max 3 files"
          accept=".md,.json,.txt,text/plain"
          multiple
          maxSize={1024 * 1024}
          maxFiles={3}
          files={files}
          onChange={setFiles}
        />
        <Text variant="muted">{files.length} of 3 files selected</Text>
      </Card>
    </div>
  );
}

export const editorSpecs: ComponentSpec[] = [
  {
    id: "markdown",
    title: "Markdown",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/editor",
    summary:
      "Safe Markdown rendering with copyable code and no raw HTML or external image loads.",
    previews: [
      {
        name: "Markdown",
        group: "Display",
        keywords: "safe headings lists links code image fallback",
        example: (
          <div style={{ width: "100%", textAlign: "left" }}>
            <Markdown>{PREVIEW_MARKDOWN}</Markdown>
          </div>
        ),
      },
    ],
    demo: MarkdownDemo,
    props: [
      {
        name: "source",
        type: "string",
        defaultValue: "—",
        notes: "Markdown source; takes precedence over children",
      },
      {
        name: "children",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Markdown source when source is omitted",
      },
      {
        name: "className",
        type: "string",
        defaultValue: "—",
        notes: "Composed alongside .kt-markdown",
      },
    ],
    accessibility: [
      "Raw HTML is skipped and unsafe link protocols are stripped before rendering.",
      "Markdown images render as a labelled text placeholder; no external images are requested.",
      "External links open in a new tab with rel='noopener noreferrer'.",
      "Fenced code blocks reuse CodeBlock with a focusable scroll region and copy button.",
    ],
    code: `import { Markdown } from '@kasitek-labs/design/editor'

<Markdown source={"# Release notes\\n\\n**Safe** Markdown."} />`,
  },
  {
    id: "code-block",
    title: "CodeBlock",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/editor",
    summary:
      "Scrollable code surface with a language label and clipboard copy.",
    previews: [
      {
        name: "Code block",
        group: "Display",
        keywords: "code copy snippet clipboard language",
        example: (
          <CodeBlock
            title="status.ts"
            language="ts"
            code={'export const ready = true;\nconsole.log("Ready");'}
          />
        ),
      },
    ],
    demo: CodeBlockDemo,
    props: [
      {
        name: "code",
        type: "string",
        defaultValue: "—",
        notes: "Exact text written to the clipboard",
      },
      {
        name: "language",
        type: "string",
        defaultValue: "—",
        notes: "Shown in the bar and added as a language-* class",
      },
      {
        name: "title",
        type: "string",
        defaultValue: "—",
        notes: "Overrides the bar label",
      },
      {
        name: "copyable",
        type: "boolean",
        defaultValue: "true",
        notes: "Hides the copy button when false",
      },
      {
        name: "className",
        type: "string",
        defaultValue: "—",
        notes: "Composed alongside .kt-codeblock",
      },
    ],
    accessibility: [
      "The pre is a focusable region so keyboard users can scroll long lines.",
      "The copy button label changes to Copied and a polite status announces the result.",
      "Clipboard failure falls back to selecting the code text.",
    ],
    code: `import { CodeBlock } from '@kasitek-labs/design/editor'

<CodeBlock title="src/greet.ts" language="ts" code={snippet} />`,
  },
  {
    id: "editor",
    title: "Editor",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/editor",
    summary: "Markdown and JSON source editor with a live, resizable preview.",
    previews: [
      {
        name: "Editor",
        group: "Display",
        keywords: "markdown json split preview live source",
        example: (
          <Editor
            defaultFormat="markdown"
            defaultValue={
              "# Release notes\n\n- Faster search\n- Clearer drafts"
            }
            title="Release notes.md"
            height={230}
            stackAt={0}
            showHint={false}
          />
        ),
      },
    ],
    demo: EditorDemo,
    props: [
      {
        name: "value / defaultValue",
        type: "string",
        defaultValue: "''",
        notes: "Controlled or initial source text",
      },
      {
        name: "onChange",
        type: "(value: string) => void",
        defaultValue: "—",
        notes: "Fires on every source edit",
      },
      {
        name: "format / defaultFormat",
        type: "'markdown' | 'json'",
        defaultValue: "'markdown'",
        notes: "Controlled or initial document format",
      },
      {
        name: "onFormatChange",
        type: "(format: EditorFormat) => void",
        defaultValue: "—",
        notes: "Fires when a format tab is selected",
      },
      {
        name: "title",
        type: "string",
        defaultValue: "'Document.md' / 'Document.json'",
        notes: "Source pane file label",
      },
      {
        name: "defaultSplit",
        type: "number",
        defaultValue: "50",
        notes: "Initial and reset width of the source pane",
      },
      {
        name: "minSplit / maxSplit",
        type: "number",
        defaultValue: "30 / 70",
        notes: "Resizable range in percent",
      },
      {
        name: "height",
        type: "number | string",
        defaultValue: "clamp(430px, 100dvh - 262px, 700px)",
        notes: "Height of the split area on wide containers",
      },
      {
        name: "stackAt",
        type: "number",
        defaultValue: "520",
        notes: "Container width in px below which panes stack; 0 disables",
      },
      {
        name: "showHint",
        type: "boolean",
        defaultValue: "true",
        notes: "Shows the keyboard hint and reset row",
      },
      {
        name: "sourceLabel / previewLabel",
        type: "string",
        defaultValue: "'Markdown source' / 'Rendered preview'",
        notes: "Accessible names for the textarea and preview document",
      },
      {
        name: "className",
        type: "string",
        defaultValue: "—",
        notes: "Composed alongside .kt-editor",
      },
    ],
    accessibility: [
      "Markdown and JSON tabs use roving tabindex with Arrow, Home and End keys.",
      "The labelled source textarea and preview document update live as you type.",
      "Invalid JSON is reported in the preview and in the pane meta.",
      "The resizable split keeps full keyboard support and stacks below 520 px.",
    ],
    code: `import { Editor } from '@kasitek-labs/design/editor'

<Editor
  defaultValue={"# Release notes"}
  defaultFormat="markdown"
  onChange={setDraft}
/>`,
  },
  {
    id: "split-pane",
    title: "SplitPane",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/editor",
    summary:
      "Resizable two-pane layout with a wide handle, keyboard control and stacking.",
    previews: [
      {
        name: "Split pane",
        group: "Display",
        keywords: "resize divider handle split keyboard pointer",
        example: (
          <SplitPane
            leftLabel="Source"
            rightLabel="Preview"
            height={140}
            stackAt={0}
            left={
              <div style={previewPaneStyle}>
                <strong>Source</strong>
              </div>
            }
            right={
              <div style={previewPaneStyle}>
                <strong>Preview</strong>
              </div>
            }
          />
        ),
      },
    ],
    demo: SplitPaneDemo,
    props: [
      {
        name: "left / right",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Pane contents rendered inside labelled sections",
      },
      {
        name: "value / defaultValue",
        type: "number",
        defaultValue: "50",
        notes: "Controlled or initial left pane width percentage",
      },
      {
        name: "onChange",
        type: "(value: number) => void",
        defaultValue: "—",
        notes: "Fires after pointer or keyboard resizing",
      },
      {
        name: "min / max",
        type: "number",
        defaultValue: "30 / 70",
        notes: "Clamp range for the left pane percentage",
      },
      {
        name: "step / largeStep",
        type: "number",
        defaultValue: "2 / 8",
        notes: "Arrow key and Shift+Arrow increments",
      },
      {
        name: "leftLabel / rightLabel",
        type: "string",
        defaultValue: "'First pane' / 'Second pane'",
        notes: "Pane region names and aria-valuetext",
      },
      {
        name: "separatorLabel",
        type: "string",
        defaultValue: "'Resize panes'",
        notes: "Accessible name for the separator",
      },
      {
        name: "height",
        type: "number | string",
        defaultValue: "clamp(430px, 100dvh - 262px, 700px)",
        notes: "Split height while panes are side by side",
      },
      {
        name: "stackAt",
        type: "number",
        defaultValue: "520",
        notes: "Container width in px below which panes stack; 0 disables",
      },
      {
        name: "className",
        type: "string",
        defaultValue: "—",
        notes: "Composed alongside .kt-split",
      },
    ],
    accessibility: [
      "The handle is a focusable separator with aria-valuemin, aria-valuemax, aria-valuenow and aria-valuetext.",
      "Arrow keys move 2%, Shift moves 8%, Home and End jump to limits, and Enter, Space or double-click resets.",
      "The handle has a 24 px pointer target, a visible focus ring and pointer capture while dragging.",
      "Panes stack vertically when the container is narrower than stackAt (default 520 px).",
    ],
    code: `import { SplitPane } from '@kasitek-labs/design/editor'

<SplitPane
  leftLabel="Source"
  rightLabel="Preview"
  left={<Source />}
  right={<Preview />}
/>`,
  },
  {
    id: "file-upload",
    title: "FileUpload",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/editor",
    summary:
      "Drag and drop or choose files with size, type and count validation.",
    previews: [
      {
        name: "File upload",
        group: "Forms",
        keywords: "upload dropzone drag drop choose remove validation file",
        example: (
          <FileUpload
            label="Upload files"
            accept=".md,.json,.txt"
            maxSize={1024 * 1024}
            hint="Up to 1 MB"
            defaultFiles={[
              {
                id: "specimen-notes",
                name: "release-notes.md",
                size: 2480,
                type: "text/markdown",
              },
            ]}
          />
        ),
      },
    ],
    demo: FileUploadDemo,
    props: [
      {
        name: "label",
        type: "string",
        defaultValue: "'Upload files'",
        notes: "Field label and hidden input name",
      },
      {
        name: "hint",
        type: "string",
        defaultValue: "auto",
        notes: "Generated from accept, maxSize and maxFiles when omitted",
      },
      {
        name: "accept",
        type: "string",
        defaultValue: "—",
        notes: "Comma-separated extensions or MIME types",
      },
      {
        name: "multiple",
        type: "boolean",
        defaultValue: "true",
        notes: "Single mode replaces the limit with one file",
      },
      {
        name: "maxSize",
        type: "number",
        defaultValue: "5 MB",
        notes: "Per-file byte limit",
      },
      {
        name: "maxFiles",
        type: "number",
        defaultValue: "8 / 1",
        notes: "Defaults to 8 when multiple, 1 when single",
      },
      {
        name: "files / defaultFiles",
        type: "UploadFile[]",
        defaultValue: "[]",
        notes: "Controlled or initial selected files",
      },
      {
        name: "onChange",
        type: "(files: UploadFile[]) => void",
        defaultValue: "—",
        notes: "Fires after files are added or removed",
      },
      {
        name: "onReject",
        type: "(rejections: FileRejection[]) => void",
        defaultValue: "—",
        notes: "Fires with rejected files and reasons",
      },
      {
        name: "validate",
        type: "(file: File) => string | undefined | null",
        defaultValue: "—",
        notes: "Return an error message to reject a file",
      },
      {
        name: "disabled / required",
        type: "boolean",
        defaultValue: "false",
        notes: "Disables controls or marks the field required",
      },
      {
        name: "className",
        type: "string",
        defaultValue: "—",
        notes: "Composed alongside .kt-upload",
      },
    ],
    accessibility: [
      "The Choose button opens a labelled file input; drag and drop is an equivalent pointer path.",
      "Rejected files are announced in a role='alert' list and are never added.",
      "Remove buttons name their file and return focus to the Choose button.",
      "Add and remove results are announced in a polite status region.",
    ],
    code: `import { FileUpload } from '@kasitek-labs/design/editor'

<FileUpload
  label="Upload files"
  accept=".md,.json,.txt"
  maxSize={1024 * 1024}
  maxFiles={3}
  onChange={setFiles}
/>`,
  },
];

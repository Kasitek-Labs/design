import { useEffect, useRef, useState } from "react";
import {
  Badge,
  Button,
  Callout,
  Card,
  Input,
  Switch,
  Text,
} from "@kasitek-labs/design";
import {
  CodeBlock,
  CodeDiff,
  Editor,
  FileUpload,
  ResourcePicker,
  SplitPane,
  TreeView,
  type ResourceItem,
  type TreeNode,
  type UploadFile,
} from "@kasitek-labs/design/editor";
import {
  ApiKeyField,
  AppShell,
  ContextMenu,
  NotificationCentre,
  OfflineState,
  Sidebar,
  WorkspaceSwitcher,
  useKeyboardShortcut,
  type ContextMenuItem,
  type NotificationItem,
  type OfflineStateStatus,
  type SidebarSection,
  type WorkspaceOption,
} from "@kasitek-labs/design/shell";
import {
  Copy,
  ExternalLink,
  GitBranch,
  LayoutGrid,
  RefreshCw,
  Trash2,
} from "@kasitek-labs/design/icons";
import type { ComponentSpec } from "./components/DocParts";

/* -------------------------------------------------------------------------
 * Synthetic fixtures
 * ---------------------------------------------------------------------- */

const TREE_NODES: TreeNode[] = [
  {
    id: "src",
    label: "src",
    children: [
      {
        id: "src/app.tsx",
        label: "App.tsx",
        meta: "2.4 KB",
      },
      {
        id: "src/preview.ts",
        label: "preview.ts",
        meta: "1.8 KB",
      },
      {
        id: "src/theme.css",
        label: "theme.css",
        meta: "940 B",
      },
    ],
  },
  {
    id: "docs",
    label: "docs",
    children: [
      {
        id: "docs/notes.md",
        label: "notes.md",
        meta: "1.1 KB",
      },
    ],
  },
  {
    id: "package.json",
    label: "package.json",
    meta: "420 B",
  },
];

const TREE_FILES: Record<string, { language: string; code: string }> = {
  "src/app.tsx": {
    language: "tsx",
    code: [
      "export function App() {",
      "  return <main>Preview workspace</main>;",
      "}",
    ].join("\n"),
  },
  "src/preview.ts": {
    language: "ts",
    code: [
      "export function preview(name: string) {",
      "  return `Preview ready for ${name}`;",
      "}",
    ].join("\n"),
  },
  "src/theme.css": {
    language: "css",
    code: [":root {", "  --surface: #ffffff;", "  --ink: #202228;", "}"].join(
      "\n",
    ),
  },
  "docs/notes.md": {
    language: "markdown",
    code: [
      "# Release notes",
      "",
      "- Filter projects by status",
      "- Pin frequently used projects",
    ].join("\n"),
  },
  "package.json": {
    language: "json",
    code: ['"name": "preview-workspace"', '"private": true'].join("\n"),
  },
};

const RESOURCES: ResourceItem[] = [
  {
    id: "run-142",
    name: "run-142.json",
    kind: "JSON",
    description: "Nexus preview run · 24 checks",
    meta: "18 KB",
    tags: ["runs", "nexus"],
  },
  {
    id: "report-q3",
    name: "report-q3.md",
    kind: "Markdown",
    description: "Spectra regression summary",
    meta: "6.2 KB",
    tags: ["reports", "spectra"],
  },
  {
    id: "tokens",
    name: "design-tokens.json",
    kind: "JSON",
    description: "Colour and type variables",
    meta: "9.4 KB",
    tags: ["tokens"],
  },
  {
    id: "campaign",
    name: "campaign-brief.txt",
    kind: "Text",
    description: "Ripple launch brief",
    meta: "3.1 KB",
    tags: ["brief"],
  },
  {
    id: "archive",
    name: "legacy-export.zip",
    kind: "Archive",
    description: "Archived workspace export",
    meta: "2.4 MB",
    disabled: true,
    tags: ["archive"],
  },
];

const DIFF_BEFORE = [
  "export function greet(name: string) {",
  "  return `Hello, ${name}`;",
  "}",
  "",
  'export const version = "1.0.0";',
].join("\n");

const DIFF_AFTER = [
  "export function greet(name: string) {",
  '  if (!name) return "Hello, world";',
  "  return `Hello, ${name}`;",
  "}",
  "",
  'export const version = "1.1.0";',
].join("\n");

const SYNTAX_SAMPLE = [
  "export async function loadReport(id: string) {",
  "  // Preview data stays local",
  "  const response = await fetch(`/reports/${id}`);",
  "  return { ok: response.ok, items: 3 };",
  "}",
].join("\n");

const TOOLBAR_START = [
  "## Release notes",
  "",
  "Write a short summary and use the **formatting** toolbar.",
].join("\n");

const UPLOAD_START: UploadFile[] = [
  {
    id: "upload-tokens",
    name: "design-tokens.json",
    size: 18432,
    type: "application/json",
    status: "uploading",
    progress: 42,
  },
  {
    id: "upload-notes",
    name: "release-notes.md",
    size: 2480,
    type: "text/markdown",
    status: "queued",
    progress: 0,
  },
  {
    id: "upload-preview",
    name: "preview.png",
    size: 91234,
    type: "image/png",
    status: "complete",
    progress: 100,
  },
  {
    id: "upload-archive",
    name: "archive.zip",
    size: 120000,
    type: "application/zip",
    status: "error",
    error: "Network dropped before the upload finished.",
  },
];

const CONTEXT_ITEMS: ContextMenuItem[] = [
  {
    id: "open",
    label: "Open file",
    icon: <ExternalLink />,
    shortcut: "Enter",
  },
  { id: "duplicate", label: "Duplicate", icon: <Copy />, shortcut: "Ctrl+D" },
  {
    id: "delete",
    label: "Delete permanently",
    icon: <Trash2 />,
    tone: "danger",
    separatorBefore: true,
  },
  { id: "rename", label: "Rename (locked)", disabled: true },
];

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "deploy",
    title: "Preview deployed",
    description: "Release 1.4.0 is live on staging.",
    time: "2 min ago",
    tone: "success",
    read: false,
  },
  {
    id: "run",
    title: "Evaluation finished",
    description: "Spectra completed 24 checks with one warning.",
    time: "18 min ago",
    tone: "warning",
    read: false,
  },
  {
    id: "key",
    title: "API key rotated",
    description: "The production key was replaced by Thandi.",
    time: "1 hr ago",
    tone: "info",
    read: true,
  },
];

const SYNTHETIC_API_KEY = "kt_preview_51f4c0d9b7e2a864";

const SKIP_WORKSPACES: WorkspaceOption[] = [
  { id: "nexus", name: "Nexus", description: "Agent workspace" },
];

const SKIP_SECTIONS: SidebarSection[] = [
  {
    label: "Workspace",
    items: [
      { id: "overview", label: "Overview", icon: <LayoutGrid size={15} /> },
      { id: "reports", label: "Reports", icon: <GitBranch size={15} /> },
    ],
  },
];

const demoPaneStyle = {
  flex: 1,
  minHeight: 0,
  overflow: "auto",
  padding: 12,
  fontSize: "var(--kt-sm)",
  lineHeight: 1.5,
};

const previewPaneStyle = {
  flex: 1,
  minHeight: 0,
  overflow: "auto",
  padding: 10,
  fontSize: "var(--kt-caption)",
  lineHeight: 1.4,
};

/* -------------------------------------------------------------------------
 * Live demos
 * ---------------------------------------------------------------------- */

export function TreeViewDemo() {
  const [selected, setSelected] = useState("src/app.tsx");
  const [opened, setOpened] = useState("No file opened yet");
  const [split, setSplit] = useState(42);
  const file = TREE_FILES[selected];

  return (
    <div className="stack" data-demo="tree-view">
      <div className="row">
        <Text variant="muted">
          Resizable file explorer and preview. Arrow keys expand, collapse and
          move through the tree.
        </Text>
        <Badge>{selected}</Badge>
      </div>
      <SplitPane
        leftLabel="File explorer"
        rightLabel="File preview"
        separatorLabel="Resize explorer and preview"
        value={split}
        onChange={setSplit}
        min={28}
        max={65}
        height={300}
        stackAt={460}
        left={
          <div style={demoPaneStyle}>
            <TreeView
              nodes={TREE_NODES}
              label="Workspace files"
              selectedId={selected}
              defaultExpandedIds={["src", "docs"]}
              onSelect={(id) => {
                setSelected(id);
                setOpened("No file opened yet");
              }}
              onOpen={(id, node) => setOpened(`Opened ${node.label}`)}
            />
          </div>
        }
        right={
          <div style={previewPaneStyle}>
            {file ? (
              <CodeBlock
                title={selected}
                language={file.language}
                code={file.code}
              />
            ) : (
              <Text variant="muted">
                Select a file to preview its contents. Double-click or press
                Enter to open it.
              </Text>
            )}
          </div>
        }
      />
      <Text role="status" variant="muted">
        Selected: {selected} · {opened}
      </Text>
    </div>
  );
}

export function ResourcePickerDemo() {
  const [selected, setSelected] = useState<string[]>(["run-142"]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("1 resource selected");
  const timerRef = useRef<number | undefined>(undefined);

  function clearTimer() {
    if (timerRef.current !== undefined) {
      window.clearTimeout(timerRef.current);
      timerRef.current = undefined;
    }
  }

  useEffect(() => () => clearTimer(), []);

  function simulateLoading() {
    clearTimer();
    setError("");
    setLoading(true);
    setNotice("Refreshing resources…");
    timerRef.current = window.setTimeout(() => {
      timerRef.current = undefined;
      setLoading(false);
      setNotice("Resources refreshed");
    }, 900);
  }

  return (
    <div className="stack" data-demo="resource-picker">
      <div className="row">
        <Text variant="muted">
          Controlled selection with local search, limits, loading and retry
          states.
        </Text>
        <div className="row start">
          <Button size="sm" onClick={simulateLoading}>
            Simulate loading
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              clearTimer();
              setLoading(false);
              setNotice("Refresh failed");
              setError(
                "Resources could not be refreshed. Previous results are still shown.",
              );
            }}
          >
            Simulate error
          </Button>
        </div>
      </div>
      <ResourcePicker
        label="Report resources"
        resources={RESOURCES}
        multiple
        maxSelected={3}
        value={selected}
        onChange={(ids) => {
          setSelected(ids);
          setNotice(
            `${ids.length} resource${ids.length === 1 ? "" : "s"} selected`,
          );
        }}
        loading={loading}
        loadingLabel="Refreshing resources…"
        error={error || null}
        onRetry={() => {
          clearTimer();
          setLoading(false);
          setError("");
          setNotice("Refresh requested");
        }}
        retryLabel="Retry"
        searchPlaceholder="Search runs, reports and tokens…"
      />
      <Text role="status" variant="muted">
        {notice}
      </Text>
    </div>
  );
}

export function CodeDiffDemo() {
  return (
    <Card className="stack" data-demo="code-diff">
      <div className="row">
        <h2>Review a code change</h2>
        <Badge>Unified diff</Badge>
      </div>
      <CodeDiff
        title="src/greet.ts"
        beforeLabel="Previous"
        afterLabel="Current"
        language="ts"
        context={2}
        before={DIFF_BEFORE}
        after={DIFF_AFTER}
      />
      <Text variant="muted">
        Added and removed lines are labelled for assistive technology; Copy diff
        writes a unified patch.
      </Text>
    </Card>
  );
}

export function SyntaxHighlightingDemo() {
  const [enabled, setEnabled] = useState(true);

  return (
    <Card className="stack" data-demo="syntax-highlighting">
      <div className="row">
        <h2>Dependency-free highlighting</h2>
        <Switch
          label="Highlight syntax"
          checked={enabled}
          onChange={(event) => setEnabled(event.target.checked)}
        />
      </div>
      <CodeBlock
        title="src/report.ts"
        language="ts"
        code={SYNTAX_SAMPLE}
        highlight={enabled}
      />
      <Text variant="muted">
        Token colours use light/dark semantic variables. Copy still writes the
        exact source text.
      </Text>
    </Card>
  );
}

export function MarkdownToolbarDemo() {
  const [value, setValue] = useState(TOOLBAR_START);

  return (
    <div className="stack" data-demo="markdown-toolbar">
      <Text variant="muted">
        Select text, then use the formatting toolbar or Ctrl/⌘ + B, I or K. The
        JSON tab hides the Markdown controls.
      </Text>
      <Editor
        value={value}
        onChange={setValue}
        title="notes.md"
        height={360}
        stackAt={480}
        showHint={false}
      />
    </div>
  );
}

export function UploadProgressDemo() {
  const [files, setFiles] = useState<UploadFile[]>(() =>
    UPLOAD_START.map((file) => ({ ...file })),
  );

  function advance() {
    setFiles((previous) =>
      previous.map((file) => {
        if (file.status === "queued") {
          return { ...file, status: "uploading", progress: 10 };
        }
        if (file.status === "uploading") {
          const next = Math.min(100, (file.progress ?? 0) + 30);
          return {
            ...file,
            progress: next,
            status: next >= 100 ? "complete" : "uploading",
          };
        }
        return file;
      }),
    );
  }

  return (
    <div className="stack" data-demo="upload-progress">
      <div className="row">
        <Text variant="muted">
          Host-owned transfer state: queued, uploading with progress, complete,
          failed and cancelled.
        </Text>
        <div className="row start">
          <Button size="sm" onClick={advance}>
            <RefreshCw />
            Advance uploads
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setFiles(UPLOAD_START.map((file) => ({ ...file })))}
          >
            Reset demo
          </Button>
        </div>
      </div>
      <FileUpload
        label="Upload attachments"
        hint="Synthetic files only · up to 1 MB each · max 5"
        accept=".md,.json,.png,.txt"
        multiple
        maxSize={1024 * 1024}
        maxFiles={5}
        files={files}
        onChange={setFiles}
        onCancel={(target) =>
          setFiles((previous) =>
            previous.map((file) =>
              file.id === target.id
                ? {
                    ...file,
                    status: "error",
                    error: "Upload cancelled.",
                  }
                : file,
            ),
          )
        }
      />
    </div>
  );
}

export function ContextMenuDemo() {
  const [action, setAction] = useState("No action yet");

  return (
    <div className="stack" data-demo="context-menu">
      <ContextMenu
        label="File actions"
        items={CONTEXT_ITEMS}
        onSelect={(id) => setAction(`Action: ${id}`)}
      >
        <Card tabIndex={0} style={{ width: "100%", cursor: "context-menu" }}>
          <div className="row">
            <div className="stack-xs">
              <strong>Release notes.md</strong>
              <Text variant="muted">
                Right-click this card, or focus it and press Shift+F10.
              </Text>
            </div>
            <Badge>Target</Badge>
          </div>
        </Card>
      </ContextMenu>
      <Text role="status" variant="muted">
        {action}
      </Text>
    </div>
  );
}

export function NotificationCentreDemo() {
  const [items, setItems] = useState<NotificationItem[]>(() =>
    INITIAL_NOTIFICATIONS.map((item) => ({ ...item })),
  );
  const [opened, setOpened] = useState("None");
  const unread = items.filter((item) => !item.read).length;

  return (
    <Card className="stack" data-demo="notification-centre">
      <div className="row">
        <div className="stack-xs">
          <strong>Workspace updates</strong>
          <Text variant="muted">
            Synthetic notifications stay in local state. Try mark read, mark all
            read and dismiss.
          </Text>
        </div>
        <NotificationCentre
          notifications={items}
          onRead={(id) =>
            setItems((previous) =>
              previous.map((item) =>
                item.id === id ? { ...item, read: true } : item,
              ),
            )
          }
          onReadAll={() =>
            setItems((previous) =>
              previous.map((item) => ({ ...item, read: true })),
            )
          }
          onDismiss={(id) =>
            setItems((previous) => previous.filter((item) => item.id !== id))
          }
          onOpen={(id) => setOpened(id)}
        />
      </div>
      <Text role="status" variant="muted">
        {unread} unread · {items.length} total · Opened: {opened}
      </Text>
    </Card>
  );
}

export function ApiKeyFieldDemo() {
  const [rotation, setRotation] = useState(0);
  const [status, setStatus] = useState("Key is masked by default.");
  const key =
    rotation === 0
      ? SYNTHETIC_API_KEY
      : `kt_preview_rotated_${String(rotation).padStart(4, "0")}`;

  return (
    <Card className="stack" data-demo="api-key-field">
      <div className="row">
        <h2>Workspace API key</h2>
        <Badge tone="info">Synthetic</Badge>
      </div>
      <ApiKeyField
        label="Production API key"
        value={key}
        hint="Synthetic preview key. Copy copies the unmasked value."
        onCopy={() => setStatus("Key copied to clipboard.")}
      />
      <div className="row">
        <Text variant="muted">{status}</Text>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setRotation((value) => value + 1);
            setStatus("Key rotated in local state.");
          }}
        >
          Rotate key
        </Button>
      </div>
    </Card>
  );
}

export function OfflineStateDemo() {
  const [status, setStatus] = useState<OfflineStateStatus | "online">(
    "offline",
  );
  const [retrying, setRetrying] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(
    () => () => {
      if (timerRef.current !== undefined) {
        window.clearTimeout(timerRef.current);
      }
    },
    [],
  );

  function retry() {
    setRetrying(true);
    if (timerRef.current !== undefined) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setRetrying(false);
      setStatus("online");
    }, 900);
  }

  return (
    <div className="stack" data-demo="offline-state">
      {status === "online" ? (
        <Callout tone="success" role="status">
          Connection restored. Preview data stays local.
        </Callout>
      ) : (
        <OfflineState status={status} retrying={retrying} onRetry={retry} />
      )}
      <div className="row start">
        <Button
          size="sm"
          variant={status === "offline" ? "secondary" : "ghost"}
          onClick={() => {
            setRetrying(false);
            setStatus("offline");
          }}
        >
          Offline
        </Button>
        <Button
          size="sm"
          variant={status === "disconnected" ? "secondary" : "ghost"}
          onClick={() => {
            setRetrying(false);
            setStatus("disconnected");
          }}
        >
          Disconnected
        </Button>
      </div>
    </div>
  );
}

export function KeyboardShortcutDemo() {
  const [enabled, setEnabled] = useState(true);
  const [count, setCount] = useState(0);
  const [last, setLast] = useState("No activations yet");
  const [notes, setNotes] = useState("");

  useKeyboardShortcut(
    "mod+j",
    () => {
      setCount((value) => value + 1);
      setLast("Shortcut fired: mod+j");
    },
    { enabled },
  );

  return (
    <Card className="stack" data-demo="keyboard-shortcut">
      <div className="row">
        <div className="stack-xs">
          <strong>Quick action shortcut</strong>
          <Text variant="muted">
            Press Ctrl+J (⌘J on macOS) outside the notes field. Editable fields
            are ignored by default.
          </Text>
        </div>
        <Switch
          label="Enable shortcut"
          checked={enabled}
          onChange={(event) => setEnabled(event.target.checked)}
        />
      </div>
      <Input
        aria-label="Notes (shortcut ignored)"
        placeholder="Typing here keeps Ctrl+J for the field…"
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
      />
      <Text role="status" variant="muted">
        {last} · {count} activation{count === 1 ? "" : "s"}
      </Text>
    </Card>
  );
}

export function SkipLinkDemo() {
  const [view, setView] = useState("overview");
  const [workspace, setWorkspace] = useState("nexus");
  const [focusStatus, setFocusStatus] = useState(
    "Focus the skip link with Tab, then press Enter.",
  );

  return (
    <div className="stack" data-demo="skip-link">
      <Text variant="muted">
        AppShell renders a keyboard skip link before the sidebar and moves focus
        to the main content region.
      </Text>
      <AppShell
        style={{ height: 300 }}
        sidebar={
          <Sidebar
            header={
              <WorkspaceSwitcher
                workspaces={SKIP_WORKSPACES}
                value={workspace}
                onChange={setWorkspace}
              />
            }
            sections={SKIP_SECTIONS}
            activeId={view}
            onNavigate={(id) => setView(id)}
          />
        }
        header={<strong>Reports</strong>}
        mainProps={{ onFocus: () => setFocusStatus("Main content focused") }}
      >
        <div className="stack">
          <h2>{view === "overview" ? "Overview" : "Reports"}</h2>
          <Text variant="muted">
            The skip link avoids repeating sidebar items when moving through the
            page.
          </Text>
        </div>
      </AppShell>
      <Text role="status" variant="muted">
        {focusStatus}
      </Text>
    </div>
  );
}

/* -------------------------------------------------------------------------
 * Gallery previews
 * ---------------------------------------------------------------------- */

const previewTreeView = (
  <TreeView
    nodes={TREE_NODES}
    label="Workspace files"
    selectedId="src/app.tsx"
    defaultExpandedIds={["src"]}
    style={{ width: "100%" }}
  />
);

const previewResourcePicker = (
  <ResourcePicker
    label="Report resources"
    resources={RESOURCES.slice(0, 3)}
    defaultValue={["run-142"]}
    multiple
    filterLocally={false}
    style={{ width: "100%" }}
  />
);

const previewCodeDiff = (
  <div style={{ width: "100%" }}>
    <CodeDiff
      title="status.ts"
      language="ts"
      context={0}
      copyable={false}
      before={'export const ready = false;\nconst label = "draft";'}
      after={'export const ready = true;\nconst label = "live";'}
    />
  </div>
);

const previewSyntaxHighlighting = (
  <div style={{ width: "100%" }}>
    <CodeBlock
      title="status.ts"
      language="ts"
      copyable={false}
      code={'export const ready = true;\nconsole.log("Ready", ready);'}
    />
  </div>
);

const previewMarkdownToolbar = (
  <div style={{ width: "100%" }}>
    <Editor
      defaultValue={"# Notes\n\n**Draft** ready."}
      title="notes.md"
      height={170}
      stackAt={0}
      showHint={false}
    />
  </div>
);

const previewUploadProgress = (
  <div style={{ width: "100%" }}>
    <FileUpload
      label="Uploads"
      hint="Synthetic progress"
      accept=".md,.json"
      maxFiles={2}
      defaultFiles={[
        {
          id: "specimen-uploading",
          name: "report.md",
          size: 2480,
          type: "text/markdown",
          status: "uploading",
          progress: 64,
        },
        {
          id: "specimen-complete",
          name: "tokens.json",
          size: 1200,
          type: "application/json",
          status: "complete",
          progress: 100,
        },
      ]}
    />
  </div>
);

const previewContextMenu = (
  <ContextMenu
    items={CONTEXT_ITEMS}
    label="File actions"
    style={{ width: "100%" }}
  >
    <Card style={{ width: "100%" }}>
      <div className="row">
        <span>
          <strong>Release notes.md</strong>
        </span>
        <span style={{ color: "var(--kt-muted)" }}>Right-click</span>
      </div>
    </Card>
  </ContextMenu>
);

const previewNotificationCentre = (
  <div style={{ display: "grid", gap: 8, justifyItems: "center" }}>
    <NotificationCentre
      notifications={INITIAL_NOTIFICATIONS}
      onRead={() => {}}
    />
  </div>
);

const previewApiKeyField = (
  <div style={{ width: "100%" }}>
    <ApiKeyField
      label="API key"
      value={SYNTHETIC_API_KEY}
      hint="Masked by default"
    />
  </div>
);

const previewOfflineState = (
  <div style={{ width: "100%" }}>
    <OfflineState
      status="disconnected"
      compact
      description="Changes sync when the workspace reconnects."
    />
  </div>
);

const previewKeyboardShortcut = (
  <Card style={{ width: "100%" }}>
    <div className="row">
      <span>Quick action</span>
      <kbd
        style={{
          padding: "1px 6px",
          border: "1px solid var(--kt-line)",
          borderRadius: 4,
          background: "var(--kt-bg)",
          fontFamily: "var(--kt-mono)",
          fontSize: "var(--kt-caption)",
        }}
      >
        Ctrl K
      </kbd>
    </div>
  </Card>
);

const previewSkipLink = (
  <div
    className="kt-skip-link"
    style={{ position: "static", transform: "none", display: "inline-block" }}
  >
    Skip to main content
  </div>
);

/* -------------------------------------------------------------------------
 * Registry specs
 * ---------------------------------------------------------------------- */

export const resourcesSpecs: ComponentSpec[] = [
  {
    id: "tree-view",
    title: "TreeView",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/editor",
    summary:
      "Accessible file explorer tree with roving focus, expansion, selection and optional SplitPane previews.",
    previews: [
      {
        name: "Tree view",
        group: "Editor",
        keywords: "file explorer folder tree keyboard expand collapse",
        example: previewTreeView,
      },
    ],
    demo: TreeViewDemo,
    props: [
      {
        name: "nodes",
        type: "readonly TreeNode[]",
        defaultValue: "—",
        notes: "Recursive id, label, children, icon, meta and disabled fields",
      },
      {
        name: "selectedId / defaultSelectedId",
        type: "string | null",
        defaultValue: "null",
        notes: "Controlled or initial selected node id",
      },
      {
        name: "expandedIds / defaultExpandedIds",
        type: "readonly string[]",
        defaultValue: "[]",
        notes: "Controlled or initial expanded folder ids",
      },
      {
        name: "onSelect",
        type: "(id: string, node: TreeNode) => void",
        defaultValue: "—",
        notes: "Fires when a node is selected",
      },
      {
        name: "onExpandedChange",
        type: "(ids: string[]) => void",
        defaultValue: "—",
        notes: "Fires with visible expanded ids",
      },
      {
        name: "onOpen",
        type: "(id: string, node: TreeNode) => void",
        defaultValue: "—",
        notes: "Fires on double-click or Enter for leaves",
      },
      {
        name: "label / emptyLabel",
        type: "string",
        defaultValue: "'Files' / 'No files'",
        notes: "Tree landmark name and empty message",
      },
    ],
    accessibility: [
      "Uses role='tree' with treeitems, groups, aria-level, aria-expanded and aria-selected.",
      "Arrow keys move and expand or collapse; Home and End jump to the first and last visible items.",
      "Enter selects and opens or toggles; Space selects; roving tabindex keeps one tree stop.",
    ],
    code: `import { TreeView, SplitPane } from '@kasitek-labs/design/editor'

<TreeView
  nodes={files}
  selectedId={selected}
  defaultExpandedIds={['src']}
  onSelect={setSelected}
  onOpen={openFile}
/>`,
  },
  {
    id: "resource-picker",
    title: "ResourcePicker",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/editor",
    summary:
      "Searchable single or multi-select resource list with limits, disabled rows, loading, error and retry states.",
    previews: [
      {
        name: "Resource picker",
        group: "Editor",
        keywords: "search select resources files lookup loading retry",
        example: previewResourcePicker,
      },
    ],
    demo: ResourcePickerDemo,
    props: [
      {
        name: "resources",
        type: "readonly ResourceItem[]",
        defaultValue: "—",
        notes:
          "Current results with id, name, kind, description, tags, meta and disabled",
      },
      {
        name: "value / defaultValue",
        type: "readonly string[]",
        defaultValue: "[]",
        notes: "Controlled or initial selected ids",
      },
      {
        name: "onChange",
        type: "(ids: string[], items: ResourceItem[]) => void",
        defaultValue: "—",
        notes: "Fires after selection changes, including clear",
      },
      {
        name: "multiple / maxSelected",
        type: "boolean / number",
        defaultValue: "false / —",
        notes: "Enables multi-select and an optional limit",
      },
      {
        name: "loading / loadingLabel",
        type: "boolean / string",
        defaultValue: "false / 'Loading resources…'",
        notes: "Sets aria-busy and keeps previous results visible",
      },
      {
        name: "error / onRetry / retryLabel",
        type: "ReactNode / callback / string",
        defaultValue: "—",
        notes: "Shows an alert and retry action for stale or failed lookups",
      },
      {
        name: "query / defaultQuery / onQueryChange",
        type: "string / callback",
        defaultValue: "''",
        notes: "Controlled or internal search; local filtering can be disabled",
      },
    ],
    accessibility: [
      "Search input is labelled; options use role='option' and listbox uses aria-multiselectable.",
      "ArrowUp, ArrowDown, Home and End move focus; Space and Enter toggle selection.",
      "Loading is announced politely, errors use role='alert' and the selection count is visible.",
      "Disabled resources stay visible but are skipped for selection.",
    ],
    code: `import { ResourcePicker } from '@kasitek-labs/design/editor'

<ResourcePicker
  label="Report resources"
  resources={results}
  value={selected}
  onChange={setSelected}
  multiple
  maxSelected={3}
  loading={loading}
  error={error}
  onRetry={refresh}
/>`,
  },
  {
    id: "code-diff",
    title: "CodeDiff",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/editor",
    summary:
      "Unified line diff with added/removed stats, context folding, syntax tokens and copyable patch.",
    previews: [
      {
        name: "Code diff",
        group: "Editor",
        keywords: "diff before after patch added removed review",
        example: previewCodeDiff,
      },
    ],
    demo: CodeDiffDemo,
    props: [
      {
        name: "before / after",
        type: "string",
        notes: "Previous and updated source text",
      },
      {
        name: "language",
        type: "string",
        defaultValue: "—",
        notes: "Applies syntax token colours to each line",
      },
      {
        name: "title / beforeLabel / afterLabel",
        type: "string",
        defaultValue: "'Code changes' / 'Before' / 'After'",
        notes: "Bar title, region name and statistics labels",
      },
      {
        name: "context",
        type: "number",
        defaultValue: "3",
        notes: "Unchanged lines kept around changes; Infinity shows all",
      },
      {
        name: "highlight / copyable",
        type: "boolean",
        defaultValue: "true / true",
        notes: "Toggles syntax tokens and the copy button",
      },
      {
        name: "className",
        type: "string",
        defaultValue: "—",
        notes: "Composed alongside .kt-code-diff",
      },
    ],
    accessibility: [
      "Rows are table rows with a screen-reader caption and Added/Removed prefixes.",
      "Line numbers and +/- markers are hidden from assistive technology to avoid repetition.",
      "Copy writes a unified patch with before/after headers and announces Copied to clipboard.",
      "Long lines scroll inside a focusable region rather than widening the page.",
    ],
    code: `import { CodeDiff } from '@kasitek-labs/design/editor'

<CodeDiff
  title="src/greet.ts"
  language="ts"
  before={previousSource}
  after={nextSource}
  context={2}
/>`,
  },
  {
    id: "syntax-highlighting",
    title: "Syntax highlighting",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/editor",
    summary:
      "Dependency-free token colouring for CodeBlock and CodeDiff across common languages, using themed variables.",
    previews: [
      {
        name: "Highlighted code",
        group: "Editor",
        keywords: "syntax tokens codeblock ts json bash theme",
        example: previewSyntaxHighlighting,
      },
    ],
    demo: SyntaxHighlightingDemo,
    props: [
      {
        name: "CodeBlock.highlight",
        type: "boolean",
        defaultValue: "true",
        notes: "Turns syntax tokens off for plain rendering",
      },
      {
        name: "language",
        type: "string",
        defaultValue: "—",
        notes:
          "ts, js, tsx, json, bash, python, css, html, markdown and aliases",
      },
      {
        name: "CodeDiff.highlight",
        type: "boolean",
        defaultValue: "true",
        notes: "Applies the same tokenizer per diff line",
      },
    ],
    accessibility: [
      "Token spans preserve the exact source text, so selection and copy stay lossless.",
      "Light and dark token colours are defined with light-dark() and inherit provider themes.",
      "Highlighting adds no fonts, packages or network requests.",
    ],
    code: `import { CodeBlock } from '@kasitek-labs/design/editor'

<CodeBlock
  title="src/report.ts"
  language="ts"
  code={source}
  highlight
/>`,
  },
  {
    id: "markdown-toolbar",
    title: "Markdown toolbar",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/editor",
    summary:
      "Lightweight Markdown authoring toolbar in Editor with selection-aware formatting, code blocks and links.",
    previews: [
      {
        name: "Markdown toolbar",
        group: "Editor",
        keywords: "format bold italic link list quote code heading toolbar",
        example: previewMarkdownToolbar,
      },
    ],
    demo: MarkdownToolbarDemo,
    props: [
      {
        name: "toolbar",
        type: "boolean",
        defaultValue: "true",
        notes: "Shows formatting controls in Markdown mode",
      },
      {
        name: "toolbarLabel",
        type: "string",
        defaultValue: "'Markdown formatting'",
        notes: "Accessible name for the toolbar",
      },
      {
        name: "actions",
        type: "Bold, Italic, Inline code, Heading, Link, Bullet list, Numbered list, Blockquote, Code block",
        notes:
          "Wrap selections or toggle line prefixes; Ctrl/⌘ + B, I and K work in the textarea",
      },
      {
        name: "value / onChange",
        type: "string / callback",
        defaultValue: "''",
        notes: "Controlled or initial Markdown source, unchanged from Editor",
      },
    ],
    accessibility: [
      "Toolbar uses role='toolbar' with roving Left/Right/Home/End focus and labelled icon buttons.",
      "Some buttons expose aria-keyshortcuts and keep focus in the textarea while formatting.",
      "Formatting restores the textarea selection to the transformed text.",
      "Markdown preview, split resizing and tab keyboard behaviour are unchanged.",
    ],
    code: `import { Editor } from '@kasitek-labs/design/editor'

<Editor
  value={notes}
  onChange={setNotes}
  toolbar
  toolbarLabel="Markdown formatting"
/>`,
  },
  {
    id: "upload-progress",
    title: "Upload progress",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/editor",
    summary:
      "Host-driven UploadFile statuses and progress bars with cancel support in FileUpload lists.",
    previews: [
      {
        name: "Upload progress",
        group: "Editor",
        keywords: "upload queued uploading complete error cancel progressbar",
        example: previewUploadProgress,
      },
    ],
    demo: UploadProgressDemo,
    props: [
      {
        name: "UploadFile.status",
        type: "'queued' | 'uploading' | 'complete' | 'error'",
        defaultValue: "—",
        notes: "Optional host-owned transfer state",
      },
      {
        name: "UploadFile.progress",
        type: "number",
        defaultValue: "—",
        notes: "0–100 percent rendered as a progressbar while active",
      },
      {
        name: "UploadFile.error",
        type: "string",
        defaultValue: "—",
        notes: "Error copy shown for failed or cancelled transfers",
      },
      {
        name: "onCancel",
        type: "(file: UploadFile) => void",
        defaultValue: "—",
        notes: "Adds a cancel button for queued or uploading files",
      },
      {
        name: "files / onChange",
        type: "UploadFile[] / callback",
        defaultValue: "[]",
        notes: "Existing controlled file list; transfers remain host-owned",
      },
    ],
    accessibility: [
      "Active transfers expose role='progressbar' with aria-valuemin, aria-valuemax, aria-valuenow and aria-valuetext.",
      "Cancel and remove buttons include the file name in their accessible labels.",
      "State text (Queued, Uploading 42%, Uploaded, failure copy) accompanies colour.",
      "Existing validation, drag and drop and focus return behaviour is preserved.",
    ],
    code: `import { FileUpload } from '@kasitek-labs/design/editor'

<FileUpload
  files={uploads}
  onChange={setUploads}
  onCancel={cancelTransfer}
/>
// UploadFile: { id, name, size, type, status: 'uploading', progress: 42 }`,
  },
  {
    id: "context-menu",
    title: "ContextMenu",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/shell",
    summary:
      "Right-click and Shift+F10 action menu with viewport clamping, theme inheritance and focus return.",
    previews: [
      {
        name: "Context menu",
        group: "Shell",
        keywords: "right click context menu shift f10 actions",
        example: previewContextMenu,
      },
    ],
    demo: ContextMenuDemo,
    props: [
      {
        name: "items",
        type: "readonly ContextMenuItem[]",
        defaultValue: "—",
        notes:
          "Actions with id, label, icon, shortcut, description, tone, disabled and separatorBefore",
      },
      {
        name: "onSelect",
        type: "(id: string) => void",
        defaultValue: "—",
        notes: "Fires after the menu closes and focus returns",
      },
      {
        name: "children",
        type: "ReactNode",
        defaultValue: "—",
        notes:
          "Region that opens the menu on right-click or keyboard context menu",
      },
      {
        name: "label / disabled",
        type: "string / boolean",
        defaultValue: "'Context actions' / false",
        notes: "Menu accessible name and suppression flag",
      },
    ],
    accessibility: [
      "Right-click, the ContextMenu key and Shift+F10 open the menu; native browser menu is suppressed only inside the region.",
      "ArrowUp, ArrowDown, Home and End move between enabled items; disabled items are skipped.",
      "Escape, selection and Tab close and restore focus; outside clicks close without stealing focus.",
      "Portal copies provider tokens and clamps within the viewport on desktop and narrow screens.",
    ],
    code: `import { ContextMenu } from '@kasitek-labs/design/shell'

<ContextMenu
  label="File actions"
  items={[
    { id: 'open', label: 'Open file' },
    { id: 'delete', label: 'Delete', tone: 'danger', separatorBefore: true },
  ]}
  onSelect={handleAction}
>
  <Card>Right-click me</Card>
</ContextMenu>`,
  },
  {
    id: "notification-centre",
    title: "NotificationCentre",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/shell",
    summary:
      "Notification bell and popover centre with unread count, read/unread states, mark-all and dismiss actions.",
    previews: [
      {
        name: "Notification centre",
        group: "Shell",
        keywords:
          "bell inbox notifications NotificationCenter NotificationCentre unread mark read dismiss",
        example: previewNotificationCentre,
      },
    ],
    demo: NotificationCentreDemo,
    props: [
      {
        name: "notifications",
        type: "readonly NotificationItem[]",
        defaultValue: "—",
        notes:
          "Items with id, title, description, time, tone, icon, read and href",
      },
      {
        name: "onRead / onReadAll / onDismiss / onOpen",
        type: "callbacks",
        defaultValue: "—",
        notes: "Consumer owns read state, dismissal and navigation",
      },
      {
        name: "open / onOpenChange",
        type: "boolean / callback",
        defaultValue: "false",
        notes: "Controlled or uncontrolled panel visibility",
      },
      {
        name: "label / title / emptyLabel",
        type: "string / ReactNode / string",
        defaultValue: "'Notifications'",
        notes: "Accessible name, heading and empty state copy",
      },
      {
        name: "markAllLabel / closeLabel / align",
        type: "string / 'start' | 'end'",
        defaultValue: "'Mark all read' / 'Close notifications' / 'end'",
        notes: "Action labels and trigger alignment",
      },
    ],
    accessibility: [
      "Trigger announces the unread count and exposes aria-haspopup='dialog', aria-expanded and aria-controls.",
      "Panel is a labelled dialog; focus moves inside, Tab stays contained and Escape closes back to the trigger.",
      "Unread status is conveyed with text plus a visible dot and icon tone remains semantic.",
      "Dismiss buttons include the notification title; external click closes without stealing focus.",
    ],
    code: `import { NotificationCentre } from '@kasitek-labs/design/shell'

<NotificationCentre
  notifications={items}
  onRead={(id) => markRead(id)}
  onReadAll={markAllRead}
  onDismiss={(id) => remove(id)}
  onOpen={(id) => goToItem(id)}
/>`,
  },
  {
    id: "api-key-field",
    title: "ApiKeyField",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/shell",
    summary:
      "Masked read-only API key field with reveal toggle, copy to clipboard, status announcement and hint or error wiring.",
    previews: [
      {
        name: "API key field",
        group: "Shell",
        keywords: "secret key masked reveal copy clipboard password",
        example: previewApiKeyField,
      },
    ],
    demo: ApiKeyFieldDemo,
    props: [
      {
        name: "value",
        type: "string",
        notes: "Key value; copied unmasked to the clipboard",
      },
      {
        name: "label / hint / error",
        type: "string",
        defaultValue: "'API key'",
        notes: "Label, support note or validation error",
      },
      {
        name: "maskedValue",
        type: "string",
        defaultValue: "last four characters visible",
        notes: "Overrides the default bullet mask",
      },
      {
        name: "revealed / defaultRevealed / onRevealedChange",
        type: "boolean / callback",
        defaultValue: "false",
        notes: "Controlled or uncontrolled reveal state",
      },
      {
        name: "onCopy",
        type: "(value: string) => void",
        defaultValue: "—",
        notes: "Fires after clipboard copy or fallback selection",
      },
      {
        name: "revealable / copyable / disabled",
        type: "boolean",
        defaultValue: "true / true / false",
        notes: "Hides optional buttons or disables the field",
      },
    ],
    accessibility: [
      "Label is associated with the read-only input; hint and error use aria-describedby and errors use role='alert'.",
      "Reveal button exposes aria-pressed and aria-controls; its label swaps between Reveal and Hide.",
      "Copy announces Copied to clipboard in a polite status region and falls back to selecting the field.",
      "The masked value stays in the DOM until revealed; clipboard writes the actual key value.",
    ],
    code: `import { ApiKeyField } from '@kasitek-labs/design/shell'

<ApiKeyField
  label="Production API key"
  value={key}
  hint="Copy copies the unmasked value."
  onCopy={recordCopy}
/>`,
  },
  {
    id: "offline-state",
    title: "OfflineState",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/shell",
    summary:
      "Offline, disconnected and reconnecting state panel with optional retry loading and compact layout.",
    previews: [
      {
        name: "Offline state",
        group: "Shell",
        keywords: "offline disconnected reconnecting retry network server",
        example: previewOfflineState,
      },
    ],
    demo: OfflineStateDemo,
    props: [
      {
        name: "status",
        type: "'offline' | 'disconnected' | 'reconnecting'",
        defaultValue: "'offline'",
        notes: "Chooses icon, default title and recovery copy",
      },
      {
        name: "title / description",
        type: "ReactNode",
        defaultValue: "status-specific",
        notes: "Overrides the default state copy",
      },
      {
        name: "onRetry / retryLabel / retrying",
        type: "callback / string / boolean",
        defaultValue: "— / 'Try again' / false",
        notes: "Adds a retry button with loading state",
      },
      {
        name: "compact / headingLevel",
        type: "boolean / 2 | 3 | 4",
        defaultValue: "false / 3",
        notes: "Inline banner layout and heading semantics",
      },
    ],
    accessibility: [
      "Uses role='status' with aria-live='polite' so state changes are announced without repeated alerts.",
      "Status is written in the heading and description, not conveyed by icon colour alone.",
      "Retry uses the shared Button loading state, disabled while retrying and exposed via aria-busy.",
      "Compact mode wraps controls at narrow widths and keeps text at the shared size floor.",
    ],
    code: `import { OfflineState } from '@kasitek-labs/design/shell'

<OfflineState
  status="disconnected"
  retrying={retrying}
  onRetry={() => reconnect()}
/>`,
  },
  {
    id: "keyboard-shortcut",
    title: "useKeyboardShortcut",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/shell",
    summary:
      "Shared keyboard shortcut hook with mod/ctrl/meta parsing, editable-target guards, enablement and cleanup.",
    previews: [
      {
        name: "Keyboard shortcut",
        group: "Shell",
        keywords: "hook shortcut keyboard mod ctrl meta command hotkey",
        example: previewKeyboardShortcut,
      },
    ],
    demo: KeyboardShortcutDemo,
    props: [
      {
        name: "shortcut",
        type: "string | { key, ctrl?, meta?, alt?, shift?, mod? }",
        notes: "Examples: 'mod+k', 'ctrl+shift+p', 'Escape', '?'",
      },
      {
        name: "handler",
        type: "(event: KeyboardEvent) => void",
        notes: "Latest handler is used without re-registering the listener",
      },
      {
        name: "options.enabled",
        type: "boolean",
        defaultValue: "true",
        notes: "Suspends registration when false",
      },
      {
        name: "options.ignoreEditable",
        type: "boolean",
        defaultValue: "true",
        notes: "Ignores input, textarea, select and contenteditable targets",
      },
      {
        name: "options.preventDefault / stopPropagation",
        type: "boolean",
        defaultValue: "true / false",
        notes: "Controls default event handling on a match",
      },
      {
        name: "options.target / allowRepeat",
        type: "EventTarget / boolean",
        defaultValue: "window / true",
        notes: "Listener target and key repeat handling",
      },
    ],
    accessibility: [
      "Editable fields keep their typing shortcuts because ignoreEditable defaults to true.",
      "Handlers can be disabled while dialogs are open without leaving stale listeners behind.",
      "The hook removes its listener on unmount or dependency change and ignores already-prevented events.",
      "Pair with aria-keyshortcuts on visible controls so the shortcut is discoverable.",
    ],
    code: `import { useKeyboardShortcut } from '@kasitek-labs/design/shell'

useKeyboardShortcut('mod+k', () => setFinderOpen(true), {
  enabled: !modalOpen,
})`,
  },
  {
    id: "skip-link",
    title: "Skip link",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/shell",
    summary:
      "AppShell keyboard skip link that appears on focus and moves focus to the main content landmark.",
    previews: [
      {
        name: "Skip link",
        group: "Shell",
        keywords: "skip link accessibility keyboard main content shell",
        example: previewSkipLink,
      },
    ],
    demo: SkipLinkDemo,
    props: [
      {
        name: "skipLink",
        type: "boolean | string | { label?, targetId? }",
        defaultValue: "true",
        notes: "Default label is Skip to main content; false hides it",
      },
      {
        name: "mainProps.id",
        type: "string",
        defaultValue: "generated kt-main-* id",
        notes: "Target id used by the skip link href",
      },
      {
        name: "skipLink.targetId",
        type: "string",
        defaultValue: "generated main id",
        notes: "Point at a custom scrollable or main region",
      },
    ],
    accessibility: [
      "Link is the first focusable element in AppShell and stays visually hidden until focused.",
      "Activating it prevents a hash change and moves focus directly to main with preventScroll before scrolling.",
      "Main receives tabindex='-1' when a skip link is present so programmatic focus works in every browser.",
      "Custom labels can describe product-specific destinations while keeping the same keyboard behaviour.",
    ],
    code: `import { AppShell } from '@kasitek-labs/design/shell'

<AppShell
  skipLink="Skip to workspace content"
  sidebar={<Sidebar sections={sections} />}
>
  <main>Content</main>
</AppShell>`,
  },
];

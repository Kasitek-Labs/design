import { useMemo, useState, type CSSProperties } from "react";
import {
  Badge,
  Breadcrumbs,
  Button,
  Card,
  CommandPalette,
  ConfirmationDialog,
  Drawer,
  DropdownMenu,
  IconButton,
  Pagination,
  Popover,
  Select,
  Switch,
  Tabs,
  Text,
  TextField,
  Tooltip,
  type BreadcrumbItem,
  type CommandPaletteItem,
  type DropdownMenuItem,
  type TabItem,
} from "@kasitek-labs/design";
import {
  Boxes,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  LayoutGrid,
  Layers,
  Lock,
  MessageSquare,
  RefreshCw,
  Search,
  Settings2,
  SlidersHorizontal,
  Table2,
  X,
} from "@kasitek-labs/design/icons";
import type { ComponentSpec } from "./components/DocParts";

const ROLE_OPTIONS = [
  { value: "Viewer", label: "Viewer" },
  { value: "Editor", label: "Editor" },
  { value: "Admin", label: "Admin" },
];

const cardStyle: CSSProperties = {
  width: "100%",
  maxWidth: "16rem",
  border: "1px solid var(--kt-strong)",
  borderRadius: 10,
  background: "var(--kt-surface)",
  boxShadow: "0 6px 18px #0002",
  textAlign: "left",
  fontSize: "var(--kt-sm)",
  overflow: "hidden",
};

const kbdStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  padding: "1px 5px",
  border: "1px solid var(--kt-line)",
  borderRadius: 4,
  background: "var(--kt-surface)",
  color: "var(--kt-muted)",
  fontFamily: "var(--kt-mono)",
  fontSize: "var(--kt-caption)",
  lineHeight: 1.5,
};

/* -------------------------------------------------------------------------- */
/* Live demos                                                                 */
/* -------------------------------------------------------------------------- */

const tabItems: TabItem[] = [
  {
    id: "overview",
    label: "Overview",
    content: (
      <div className="stack-tight">
        <Text variant="content">
          Nexus is active in production with 8 members and 12 deployments.
        </Text>
        <div className="row start">
          <Badge tone="success">Live</Badge>
          <Badge>eu-west-1</Badge>
        </div>
      </div>
    ),
  },
  {
    id: "activity",
    label: "Activity",
    content: (
      <div className="stack-tight">
        <Text variant="content">
          Thandi deployed preview-142 to staging 18 minutes ago.
        </Text>
        <Text variant="muted">3 events in the last hour</Text>
      </div>
    ),
  },
  {
    id: "members",
    label: "Members",
    content: (
      <Text variant="content">
        Eight members have access to this workspace, including two admins.
      </Text>
    ),
  },
  {
    id: "billing",
    label: "Billing",
    content: <Text>Billing is managed by the workspace owner.</Text>,
    disabled: true,
  },
];

const manyTabItems: TabItem[] = Array.from({ length: 16 }, (_, index) => {
  const number = String(index + 1).padStart(2, "0");
  return {
    id: `channel-${number}`,
    label: `Channel ${number}`,
    content: (
      <Text variant="content">
        Channel {number} is a synthetic Nexus release track.
      </Text>
    ),
  };
});

export function TabsDemo() {
  return (
    <>
      <Card className="stack" data-demo="tabs">
        <div className="row">
          <h2>Project sections</h2>
          <Badge tone="success">Active</Badge>
        </div>
        <Tabs
          label="Nexus project sections"
          items={tabItems}
          defaultValue="overview"
        />
      </Card>
      <Card className="stack" data-demo="tabs-overflow">
        <div className="row">
          <h2>Release channels</h2>
          <Badge>16 tabs</Badge>
        </div>
        <Tabs
          label="Nexus release channels"
          items={manyTabItems}
          defaultValue="channel-16"
        />
        <Text variant="muted">
          Sixteen tabs switch to a single scrollable row and keep the active tab
          in view. Use Home or End, or scroll the tab bar.
        </Text>
      </Card>
    </>
  );
}

const trail: BreadcrumbItem[] = [
  { label: "Workspace", href: "#/components/breadcrumbs" },
  { label: "Projects", href: "#/components/breadcrumbs" },
  { label: "Nexus", href: "#/components/breadcrumbs" },
  { label: "Environments", href: "#/components/breadcrumbs" },
  { label: "Staging", href: "#/components/breadcrumbs" },
  { label: "Deployment" },
];

export function BreadcrumbsDemo() {
  return (
    <Card className="stack" data-demo="breadcrumbs">
      <h2>Breadcrumb trail</h2>
      <Breadcrumbs items={trail} maxItems={4} label="Example breadcrumb" />
      <Text variant="muted">
        Six levels collapse to the first, an overflow button and the two closest
        to the current page. Activate the ellipsis to reveal every level.
      </Text>
    </Card>
  );
}

export function PaginationDemo() {
  const [page, setPage] = useState(1);
  return (
    <Card className="stack" data-demo="pagination">
      <div className="row">
        <h2>Deployments</h2>
        <Text variant="muted">120 results · 10 per page</Text>
      </div>
      <Pagination
        page={page}
        pageCount={12}
        onPageChange={setPage}
        label="Deployments pages"
      />
    </Card>
  );
}

export function PopoverDemo() {
  const [mentions, setMentions] = useState(true);
  const [assigned, setAssigned] = useState(false);
  const [applied, setApplied] = useState("Showing all alerts");
  return (
    <Card className="stack" data-demo="popover">
      <div className="row">
        <h2>Alert filters</h2>
        <Text variant="muted" role="status">
          {applied}
        </Text>
      </div>
      <div className="row start">
        <Popover
          trigger={
            <Button>
              <SlidersHorizontal />
              Alert filters
              <ChevronDown />
            </Button>
          }
          placement="bottom-start"
          label="Alert filters"
          style={{ width: "min(19rem, calc(100vw - 16px))" }}
        >
          {({ close }) => (
            <form
              className="stack"
              onSubmit={(event) => {
                event.preventDefault();
                const parts = [
                  mentions ? "mentions" : null,
                  assigned ? "assigned to me" : null,
                ].filter(Boolean);
                setApplied(
                  parts.length
                    ? "Showing " + parts.join(" + ")
                    : "Showing all alerts",
                );
                close();
              }}
            >
              <strong>Show alerts that are</strong>
              <Switch
                label="Mentions only"
                checked={mentions}
                onChange={(event) => setMentions(event.target.checked)}
              />
              <Switch
                label="Assigned to me"
                checked={assigned}
                onChange={(event) => setAssigned(event.target.checked)}
              />
              <div className="row end">
                <Button size="sm" onClick={close}>
                  Cancel
                </Button>
                <Button size="sm" variant="primary" type="submit">
                  Apply filters
                </Button>
              </div>
            </form>
          )}
        </Popover>
      </div>
      <Text variant="muted">
        The panel is anchored to the trigger, closes on outside click or Escape,
        and returns focus to the button.
      </Text>
    </Card>
  );
}

export function DropdownMenuDemo() {
  const [pinned, setPinned] = useState(false);
  const [last, setLast] = useState("No action yet");
  const items: DropdownMenuItem[] = [
    { type: "label", label: "Project" },
    {
      id: "open",
      label: "Open project",
      icon: <ExternalLink />,
      shortcut: "O",
      onSelect: () => setLast("Opened project"),
    },
    {
      id: "duplicate",
      label: "Duplicate",
      icon: <Copy />,
      onSelect: () => setLast("Duplicated project"),
    },
    { type: "separator" },
    {
      id: "pin",
      type: "checkbox",
      label: "Pin to sidebar",
      checked: pinned,
      onSelect: (next) => {
        setPinned(next);
        setLast(next ? "Pinned to sidebar" : "Unpinned from sidebar");
      },
    },
    {
      id: "archive",
      label: "Archive project",
      icon: <Lock />,
      disabled: true,
    },
    { type: "separator" },
    {
      id: "delete",
      label: "Delete project…",
      danger: true,
      onSelect: () => setLast("Delete requested"),
    },
  ];
  return (
    <Card className="stack" data-demo="dropdown-menu">
      <div className="row">
        <h2>Project actions</h2>
        <Badge tone={pinned ? "info" : "neutral"}>
          {pinned ? "Pinned" : "Not pinned"}
        </Badge>
      </div>
      <div className="row start">
        <DropdownMenu
          trigger={
            <Button>
              <Settings2 />
              Project actions
              <ChevronDown />
            </Button>
          }
          items={items}
          label="Project actions"
          placement="bottom-start"
        />
        <Text variant="muted" role="status">
          {last}
        </Text>
      </div>
      <Text variant="muted">
        Arrow keys wrap through enabled items, type-ahead finds by label, and
        Escape or selection returns focus to the trigger.
      </Text>
    </Card>
  );
}

export function TooltipDemo() {
  return (
    <Card className="stack" data-demo="tooltip">
      <h2>Contextual hints</h2>
      <div className="row start">
        <Tooltip content="Copy the preview deployment link" delay={150}>
          <Button variant="secondary">
            <Copy />
            Copy link
          </Button>
        </Tooltip>
        <Tooltip
          content="Open the deployment documentation"
          placement="bottom"
          delay={150}
        >
          <Button variant="ghost">Docs</Button>
        </Tooltip>
      </div>
      <Text variant="muted">
        Hover or focus a control to preview its hint. Escape dismisses the
        tooltip without moving focus.
      </Text>
    </Card>
  );
}

export function DrawerDemo() {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState("No changes yet");
  return (
    <Card className="stack" data-demo="drawer">
      <div className="row">
        <h2>Side sheet</h2>
        <Text variant="muted" role="status">
          {saved}
        </Text>
      </div>
      <div className="row start">
        <Button variant="primary" onClick={() => setOpen(true)}>
          <Settings2 />
          Open project settings
        </Button>
      </div>
      <Text variant="muted">
        The drawer is a native modal dialog fixed to the inline edge. It traps
        focus, locks page scroll and restores focus on close.
      </Text>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title="Project settings"
        description="Update the Nexus workspace defaults. Changes apply to every environment."
        side="right"
        size="md"
        footer={
          <>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                setOpen(false);
                setSaved("Settings saved");
              }}
            >
              Save changes
            </Button>
          </>
        }
      >
        <TextField data-autofocus label="Workspace name" defaultValue="Nexus" />
        <Select
          label="Default role"
          defaultValue="Editor"
          options={ROLE_OPTIONS}
        />
        <Switch label="Require review before deploy" defaultChecked />
      </Drawer>
    </Card>
  );
}

export function ConfirmationDialogDemo() {
  const [open, setOpen] = useState(false);
  const [deleted, setDeleted] = useState(false);
  async function confirm() {
    await new Promise<void>((resolve) => window.setTimeout(resolve, 450));
    setDeleted(true);
  }
  return (
    <Card className="stack" data-demo="confirmation-dialog">
      <div className="row">
        <h2>Destructive action</h2>
        <Badge tone={deleted ? "danger" : "neutral"}>
          {deleted ? "Deleted" : "Active"}
        </Badge>
      </div>
      <div className="row start">
        <Button
          variant="danger"
          onClick={() => {
            setDeleted(false);
            setOpen(true);
          }}
        >
          Delete project
        </Button>
        {deleted && (
          <Text variant="muted" role="status">
            Project deleted in preview.
          </Text>
        )}
      </div>
      <Text variant="muted">
        Focus starts on the safe action. Pending work shows a spinner and keeps
        the dialog open until the promise resolves.
      </Text>
      <ConfirmationDialog
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={confirm}
        title="Delete Nexus project?"
        description="This removes 12 deployments, 3 environments and all run history. This action cannot be undone."
        confirmLabel="Delete project"
        cancelLabel="Cancel"
        tone="danger"
      />
    </Card>
  );
}

export function CommandPaletteDemo() {
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState("No command run yet");
  const items = useMemo<CommandPaletteItem[]>(
    () => [
      {
        id: "overview",
        label: "Overview",
        group: "Pages",
        icon: <LayoutGrid />,
        description: "Hub overview",
        keywords: "home start roadmap",
        shortcut: "G O",
        onSelect: () => setLast("Opened Overview"),
      },
      {
        id: "components",
        label: "Components",
        group: "Pages",
        icon: <Boxes />,
        description: "Component gallery",
        keywords: "registry index",
        onSelect: () => setLast("Opened Components"),
      },
      {
        id: "table",
        label: "DataTable",
        group: "Components",
        icon: <Table2 />,
        description: "Sortable tables",
        keywords: "grid rows sort",
        onSelect: () => setLast("Opened DataTable"),
      },
      {
        id: "tabs",
        label: "Tabs",
        group: "Components",
        icon: <Layers />,
        description: "Keyboard tab panels",
        keywords: "tablist tabpanel",
        onSelect: () => setLast("Opened Tabs"),
      },
      {
        id: "chat",
        label: "ChatComposer",
        group: "Components",
        icon: <MessageSquare />,
        description: "Streaming composer",
        keywords: "chat message send",
        onSelect: () => setLast("Opened ChatComposer"),
      },
      {
        id: "copy",
        label: "Copy install command",
        group: "Actions",
        icon: <Copy />,
        description: "npm install",
        keywords: "npm setup package",
        onSelect: () => setLast("Copied install command"),
      },
      {
        id: "appearance",
        label: "Open appearance",
        group: "Actions",
        icon: <SlidersHorizontal />,
        description: "Theme, density and sizes",
        keywords: "theme dark light accent",
        shortcut: "G A",
        onSelect: () => setLast("Opened appearance"),
      },
      {
        id: "reset",
        label: "Reset workspace",
        group: "Actions",
        icon: <RefreshCw />,
        description: "Owner only",
        keywords: "factory erase clear",
        disabled: true,
        onSelect: () => setLast("Reset workspace"),
      },
    ],
    [],
  );
  return (
    <Card className="stack" data-demo="command-palette">
      <div className="row">
        <h2>Quick commands</h2>
        <Badge>Dialog</Badge>
      </div>
      <div className="row start">
        <Button variant="primary" onClick={() => setOpen(true)}>
          <Search />
          Open command palette
        </Button>
        <Text variant="muted" role="status">
          {last}
        </Text>
      </div>
      <Text variant="muted">
        This preview registers no global shortcut so the host application keeps
        Ctrl K. The palette handles search, arrow keys, Enter and Escape inside
        its dialog.
      </Text>
      <CommandPalette
        open={open}
        onClose={() => setOpen(false)}
        items={items}
        label="Project commands"
        inputLabel="Search commands"
        placeholder="Search pages and actions…"
      />
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* Gallery previews                                                           */
/* -------------------------------------------------------------------------- */

const tabsPreview = (
  <Tabs
    label="Preview sections"
    defaultValue="overview"
    items={[
      {
        id: "overview",
        label: "Overview",
        content: <span className="kt-muted">Production · eu-west-1</span>,
      },
      {
        id: "activity",
        label: "Activity",
        content: <span className="kt-muted">3 events today</span>,
      },
    ]}
  />
);

const breadcrumbsPreview = (
  <Breadcrumbs
    label="Preview breadcrumb"
    items={[
      { label: "Projects" },
      { label: "Nexus" },
      { label: "Deployments" },
    ]}
  />
);

const paginationPreview = (
  <Pagination page={2} pageCount={4} label="Preview pages" showStatus={false} />
);

const popoverPreview = (
  <div
    style={{
      display: "grid",
      gap: 8,
      justifyItems: "center",
      fontSize: "var(--kt-sm)",
    }}
  >
    <Button size="sm" variant="secondary">
      Alert filters
      <ChevronDown size={14} />
    </Button>
    <div
      style={{
        ...cardStyle,
        maxWidth: "13rem",
        padding: 10,
        display: "grid",
        gap: 6,
      }}
    >
      <strong>Show alerts that are</strong>
      <span className="kt-muted">Mentions only</span>
      <span className="kt-muted">Assigned to me</span>
      <div className="row end">
        <Button size="sm" variant="primary">
          Apply
        </Button>
      </div>
    </div>
  </div>
);

const dropdownPreview = (
  <div
    style={{
      display: "grid",
      gap: 8,
      justifyItems: "center",
      fontSize: "var(--kt-sm)",
    }}
  >
    <Button size="sm" variant="secondary">
      Project actions
      <ChevronDown size={14} />
    </Button>
    <div
      style={{
        ...cardStyle,
        maxWidth: "13rem",
        padding: 5,
        display: "grid",
        gap: 2,
      }}
    >
      <span
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "5px 8px",
          borderRadius: 6,
          background: "var(--kt-hover)",
        }}
      >
        <Settings2 size={14} />
        Open project
      </span>
      <span
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "5px 8px",
        }}
      >
        <Copy size={14} />
        Duplicate
      </span>
      <span
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "5px 8px",
          color: "var(--kt-red)",
        }}
      >
        Delete project…
      </span>
    </div>
  </div>
);

const tooltipPreview = (
  <div
    style={{
      display: "grid",
      gap: 8,
      justifyItems: "center",
    }}
  >
    <span
      style={{
        padding: "5px 8px",
        borderRadius: 6,
        background: "var(--kt-ink)",
        color: "var(--kt-bg)",
        fontSize: "var(--kt-caption)",
        fontWeight: 500,
      }}
    >
      Copy preview link
    </span>
    <IconButton label="Copy link" variant="secondary">
      <Copy />
    </IconButton>
  </div>
);

const drawerPreview = (
  <div
    style={{
      display: "flex",
      justifyContent: "flex-end",
      width: "100%",
      height: "10rem",
      overflow: "hidden",
      border: "1px solid var(--kt-line)",
      borderRadius: 8,
      background: "var(--kt-bg)",
      fontSize: "var(--kt-sm)",
    }}
  >
    <div
      style={{
        width: "68%",
        padding: 10,
        display: "grid",
        alignContent: "start",
        gap: 6,
        borderLeft: "1px solid var(--kt-line)",
        background: "var(--kt-surface)",
        textAlign: "left",
      }}
    >
      <div className="row">
        <strong>Project settings</strong>
        <X size={14} />
      </div>
      <span className="kt-muted">Workspace name</span>
      <div
        style={{
          padding: "4px 6px",
          border: "1px solid var(--kt-line)",
          borderRadius: 6,
          background: "var(--kt-bg)",
        }}
      >
        Nexus
      </div>
      <span className="kt-muted">Unsaved changes</span>
    </div>
  </div>
);

const confirmPreview = (
  <Card
    style={{
      width: "100%",
      maxWidth: "15rem",
      display: "grid",
      gap: 10,
      padding: "var(--kt-inset)",
      fontSize: "var(--kt-sm)",
      boxShadow: "0 5px 15px #0001",
    }}
  >
    <strong>Delete project?</strong>
    <Text variant="muted">This removes 12 deployments.</Text>
    <div className="row end">
      <Button size="sm">Cancel</Button>
      <Button size="sm" variant="danger">
        Delete
      </Button>
    </div>
  </Card>
);

const commandPreview = (
  <div style={{ ...cardStyle, padding: 0, maxWidth: "15rem" }}>
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "8px 10px",
        borderBottom: "1px solid var(--kt-line)",
      }}
    >
      <Search size={14} />
      <span className="kt-muted" style={{ flex: 1 }}>
        table
      </span>
      <kbd style={kbdStyle}>Esc</kbd>
    </div>
    <div style={{ display: "grid", gap: 2, padding: 5 }}>
      <span
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "5px 8px",
          borderRadius: 6,
          background: "var(--kt-hover)",
        }}
      >
        <Table2 size={14} />
        <span style={{ flex: 1 }}>
          Data<strong style={{ color: "var(--kt-accent)" }}>table</strong>
        </span>
        <Check size={14} />
      </span>
      <span
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "5px 8px",
        }}
      >
        <SlidersHorizontal size={14} />
        Open appearance
      </span>
    </div>
  </div>
);

/* -------------------------------------------------------------------------- */
/* Specs                                                                      */
/* -------------------------------------------------------------------------- */

export const navigationSpecs: ComponentSpec[] = [
  {
    id: "tabs",
    previews: [
      {
        name: "Tabs",
        group: "Navigation",
        keywords: "tablist tabpanel keyboard sections",
        example: tabsPreview,
      },
    ],
    title: "Tabs",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Accessible tabs with roving focus, automatic or manual activation, responsive wrapping and a scrolling row for long tab sets.",
    demo: TabsDemo,
    props: [
      {
        name: "items",
        type: "readonly TabItem[]",
        defaultValue: "—",
        notes: "Each item has id, label, content and optional disabled",
      },
      {
        name: "label",
        type: "string",
        defaultValue: "—",
        notes: "Accessible name for the tablist",
      },
      {
        name: "value / defaultValue",
        type: "string",
        defaultValue: "first enabled",
        notes: "Controlled or uncontrolled selected tab id",
      },
      {
        name: "onChange",
        type: "(id: string) => void",
        defaultValue: "—",
        notes: "Fires when the active tab changes",
      },
      {
        name: "orientation",
        type: "'horizontal' | 'vertical'",
        defaultValue: "'horizontal'",
        notes: "Vertical switches to ArrowUp / ArrowDown",
      },
      {
        name: "activationMode",
        type: "'automatic' | 'manual'",
        defaultValue: "'automatic'",
        notes: "Manual requires Enter or Space to select",
      },
    ],
    accessibility: [
      "Implements the tablist / tab / tabpanel pattern with aria-selected and aria-controls.",
      "Arrow keys move through enabled tabs only; Home and End jump to the ends.",
      "Only the active tab is in the tab sequence and inactive panels are hidden.",
      "Short tab sets wrap at narrow widths; long sets scroll horizontally and keep the active tab visible.",
      "Tabs inherit UI density and text size without overflowing the page.",
    ],
    code: `import { Tabs } from '@kasitek-labs/design'

<Tabs
  label="Project sections"
  defaultValue="overview"
  items={[
    { id: 'overview', label: 'Overview', content: <Overview /> },
    { id: 'activity', label: 'Activity', content: <Activity /> },
    { id: 'billing', label: 'Billing', content: <Billing />, disabled: true },
  ]}
/>`,
  },
  {
    id: "breadcrumbs",
    previews: [
      {
        name: "Breadcrumbs",
        group: "Navigation",
        keywords: "trail hierarchy path collapse",
        example: breadcrumbsPreview,
      },
    ],
    title: "Breadcrumbs",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Wrapping breadcrumb trail with automatic overflow folding and an expand control.",
    demo: BreadcrumbsDemo,
    props: [
      {
        name: "items",
        type: "readonly BreadcrumbItem[]",
        defaultValue: "—",
        notes: "label, optional href, onClick, icon and current",
      },
      {
        name: "label",
        type: "string",
        defaultValue: "'Breadcrumb'",
        notes: "Accessible name for the nav landmark",
      },
      {
        name: "maxItems",
        type: "number",
        defaultValue: "5",
        notes: "Longer trails collapse to first, ellipsis and trailing items",
      },
      {
        name: "className",
        type: "string",
        defaultValue: "—",
        notes: "Merged onto the nav element",
      },
    ],
    accessibility: [
      "Uses a labelled nav landmark wrapping an ordered list with aria-hidden separators.",
      "The last item receives aria-current='page' unless current is set explicitly on another item.",
      "The overflow ellipsis is a button labelled 'Show all breadcrumbs' with aria-expanded.",
      "Long labels wrap at any width without horizontal scrolling.",
    ],
    code: `import { Breadcrumbs } from '@kasitek-labs/design'

<Breadcrumbs
  maxItems={4}
  items={[
    { label: 'Workspace', href: '/workspace' },
    { label: 'Projects', href: '/projects' },
    { label: 'Nexus', href: '/projects/nexus' },
    { label: 'Deployments' },
  ]}
/>`,
  },
  {
    id: "pagination",
    previews: [
      {
        name: "Pagination",
        group: "Navigation",
        keywords: "pages previous next ellipsis results",
        example: paginationPreview,
      },
    ],
    title: "Pagination",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Controlled page navigation with windowed page numbers, edge disabling and a live status.",
    demo: PaginationDemo,
    props: [
      {
        name: "page",
        type: "number",
        defaultValue: "—",
        notes: "Current 1-based page; values are clamped",
      },
      {
        name: "pageCount",
        type: "number",
        defaultValue: "—",
        notes: "Total pages, minimum 1",
      },
      {
        name: "onPageChange",
        type: "(page: number) => void",
        defaultValue: "—",
        notes: "Called with the requested page",
      },
      {
        name: "siblingCount",
        type: "number",
        defaultValue: "1",
        notes: "Page buttons shown on each side of the current page",
      },
      {
        name: "label",
        type: "string",
        defaultValue: "'Pagination'",
        notes: "Accessible name for the navigation landmark",
      },
      {
        name: "showStatus",
        type: "boolean",
        defaultValue: "true",
        notes: "Shows the live 'Page x of y' summary",
      },
    ],
    accessibility: [
      "Wraps page buttons in a labelled navigation landmark; the current page exposes aria-current='page'.",
      "Previous and Next have explicit accessible names and disable at the first and last page.",
      "A polite status region announces the current page and total.",
      "Buttons wrap on narrow containers and become icon-only below 480px.",
    ],
    code: `import { Pagination } from '@kasitek-labs/design'

const [page, setPage] = useState(1)

<Pagination
  page={page}
  pageCount={12}
  onPageChange={setPage}
  label="Deployments pages"
/>`,
  },
  {
    id: "popover",
    previews: [
      {
        name: "Popover",
        group: "Overlays",
        keywords: "anchored panel dialog filters",
        example: popoverPreview,
      },
    ],
    title: "Popover",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Anchored non-modal panel with flip and edge clamping, outside-click and Escape dismissal.",
    demo: PopoverDemo,
    props: [
      {
        name: "trigger",
        type: "ReactElement",
        defaultValue: "—",
        notes: "Cloned trigger receiving ref, aria-expanded and aria-controls",
      },
      {
        name: "children",
        type: "ReactNode | ({ close }) => ReactNode",
        defaultValue: "—",
        notes: "Panel content; render prop receives a focus-returning close",
      },
      {
        name: "open / defaultOpen",
        type: "boolean",
        defaultValue: "false",
        notes: "Controlled or uncontrolled visibility",
      },
      {
        name: "onOpenChange",
        type: "(open: boolean) => void",
        defaultValue: "—",
        notes: "Notifies when the panel opens or closes",
      },
      {
        name: "placement",
        type: "PopoverPlacement",
        defaultValue: "'bottom-start'",
        notes: "Flips along the main axis when space is short",
      },
      {
        name: "label",
        type: "string",
        defaultValue: "trigger label",
        notes: "Names the dialog panel",
      },
      {
        name: "trapFocus",
        type: "boolean",
        defaultValue: "false",
        notes: "When false, Tab out closes and moves to the next control",
      },
      {
        name: "matchWidth",
        type: "boolean",
        defaultValue: "false",
        notes: "Matches the trigger width as the panel's minimum width",
      },
    ],
    accessibility: [
      "Trigger gains aria-haspopup='dialog', aria-expanded and aria-controls while open.",
      "Focus moves into the panel on open and Escape or a close action restores it to the trigger.",
      "Outside pointer presses dismiss without stealing focus; the panel flips and clamps inside the viewport.",
      "Rendered in the top layer through the popover API with a fixed-position fallback, preserving provider tokens.",
    ],
    code: `import { Popover, Button } from '@kasitek-labs/design'

<Popover
  trigger={<Button>Alert filters</Button>}
  placement="bottom-start"
  label="Alert filters"
>
  {({ close }) => (
    <form onSubmit={(e) => { e.preventDefault(); close() }}>
      <Switch label="Mentions only" />
      <Button type="submit" variant="primary">Apply filters</Button>
    </form>
  )}
</Popover>`,
  },
  {
    id: "dropdown-menu",
    previews: [
      {
        name: "Dropdown menu",
        group: "Overlays",
        keywords: "menu actions checkbox radio danger",
        example: dropdownPreview,
      },
    ],
    title: "DropdownMenu",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Menu button pattern with arrow, Home/End, type-ahead, checkable items and danger actions.",
    demo: DropdownMenuDemo,
    props: [
      {
        name: "trigger",
        type: "ReactElement",
        defaultValue: "—",
        notes:
          "Cloned trigger receiving menu ARIA attributes and keyboard opening",
      },
      {
        name: "items",
        type: "readonly DropdownMenuItem[]",
        defaultValue: "—",
        notes: "Items, checkbox/radio items, labels and separators",
      },
      {
        name: "label",
        type: "string",
        defaultValue: "trigger label",
        notes: "Accessible name for the menu",
      },
      {
        name: "placement",
        type: "PopoverPlacement",
        defaultValue: "'bottom-start'",
        notes: "Flips and clamps within the viewport",
      },
      {
        name: "open / defaultOpen",
        type: "boolean",
        defaultValue: "false",
        notes: "Controlled or uncontrolled visibility",
      },
      {
        name: "onOpenChange",
        type: "(open: boolean) => void",
        defaultValue: "—",
        notes: "Notifies when the menu opens or closes",
      },
      {
        name: "matchWidth",
        type: "boolean",
        defaultValue: "false",
        notes: "Matches the trigger width as the menu's minimum width",
      },
    ],
    accessibility: [
      "Trigger exposes aria-haspopup='menu'; items use menuitem, menuitemcheckbox and menuitemradio with aria-checked where relevant.",
      "ArrowDown and ArrowUp open the menu and focus the first or last enabled item; Enter, Space and click activate.",
      "Arrow keys wrap, Home/End jump and typing a letter moves focus to the next matching label; disabled items are skipped.",
      "Escape and selection restore trigger focus; Tab closes and continues to the next or previous control.",
    ],
    code: `import { DropdownMenu, Button } from '@kasitek-labs/design'

<DropdownMenu
  label="Project actions"
  trigger={<Button>Project actions</Button>}
  items={[
    { label: 'Open project', shortcut: 'O', onSelect: open },
    { label: 'Duplicate', onSelect: duplicate },
    { type: 'separator' },
    { type: 'checkbox', label: 'Pin to sidebar', checked: pinned, onSelect: setPinned },
    { label: 'Delete project…', danger: true, onSelect: remove },
  ]}
/>`,
  },
  {
    id: "tooltip",
    previews: [
      {
        name: "Tooltip",
        group: "Overlays",
        keywords: "hint hover focus description",
        example: tooltipPreview,
      },
    ],
    title: "Tooltip",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Hover and focus hint with configurable delays, Escape dismissal and viewport-aware placement.",
    demo: TooltipDemo,
    props: [
      {
        name: "content",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Text or inline content shown in the tooltip",
      },
      {
        name: "children",
        type: "ReactElement",
        defaultValue: "—",
        notes: "Single trigger control described while the tooltip is visible",
      },
      {
        name: "placement",
        type: "'top' | 'right' | 'bottom' | 'left'",
        defaultValue: "'top'",
        notes: "Flips to the opposite side when space is short",
      },
      {
        name: "delay / closeDelay",
        type: "number",
        defaultValue: "250 / 80",
        notes: "Open and close delays in milliseconds",
      },
      {
        name: "disabled",
        type: "boolean",
        defaultValue: "false",
        notes: "Suppresses the tooltip without changing the trigger",
      },
    ],
    accessibility: [
      "The panel uses role='tooltip' and the trigger receives aria-describedby only while visible.",
      "Shows on pointer hover and keyboard focus; hides on leave, blur, pointer press and Escape.",
      "Escape is handled without moving focus or dismissing an enclosing dialog.",
      "Tooltips never receive pointer events and clamp inside the viewport on mobile.",
    ],
    code: `import { Tooltip, IconButton } from '@kasitek-labs/design'
import { Copy } from '@kasitek-labs/design/icons'

<Tooltip content="Copy the preview link" placement="top">
  <IconButton label="Copy link"><Copy /></IconButton>
</Tooltip>`,
  },
  {
    id: "drawer",
    previews: [
      {
        name: "Drawer",
        group: "Overlays",
        keywords: "sheet side panel settings modal",
        example: drawerPreview,
      },
    ],
    title: "Drawer",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Native top-layer side sheet with focus trap, scroll lock, backdrop dismissal and focus return.",
    demo: DrawerDemo,
    props: [
      {
        name: "open",
        type: "boolean",
        defaultValue: "—",
        notes: "Controls the native modal dialog",
      },
      {
        name: "onClose",
        type: "() => void",
        defaultValue: "—",
        notes: "Called from Escape, backdrop, close button or footer actions",
      },
      {
        name: "title",
        type: "string",
        defaultValue: "—",
        notes: "Required heading bound via aria-labelledby",
      },
      {
        name: "description",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Optional supporting copy bound via aria-describedby",
      },
      {
        name: "footer",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Sticky action row below the scrolling body",
      },
      {
        name: "side",
        type: "'right' | 'left'",
        defaultValue: "'right'",
        notes: "Inline edge the sheet slides in from",
      },
      {
        name: "size",
        type: "'sm' | 'md' | 'lg'",
        defaultValue: "'md'",
        notes: "22rem, 28rem or 36rem capped to the viewport",
      },
      {
        name: "dismissible",
        type: "boolean",
        defaultValue: "true",
        notes: "Whether Escape and backdrop clicks close the drawer",
      },
    ],
    accessibility: [
      "Uses native dialog.showModal() so focus is trapped and background content is inert.",
      "aria-labelledby and aria-describedby bind the heading and description; a labelled close button is always present.",
      "Focus moves to [data-autofocus] or the first body control and returns to the opener on close.",
      "Page scroll is locked while open; the panel is full-width on small screens and honours safe wrapping.",
    ],
    code: `import { Drawer, Button, TextField } from '@kasitek-labs/design'

<Drawer
  open={open}
  onClose={() => setOpen(false)}
  title="Project settings"
  description="Changes apply to every environment."
  footer={<Button variant="primary" onClick={save}>Save changes</Button>}
>
  <TextField data-autofocus label="Workspace name" defaultValue="Nexus" />
</Drawer>`,
  },
  {
    id: "confirmation-dialog",
    previews: [
      {
        name: "Confirmation dialog",
        group: "Overlays",
        keywords: "alertdialog confirm delete danger loading",
        example: confirmPreview,
      },
    ],
    title: "ConfirmationDialog",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Alert dialog for destructive or irreversible actions with safe initial focus and async pending state.",
    demo: ConfirmationDialogDemo,
    props: [
      {
        name: "open",
        type: "boolean",
        defaultValue: "—",
        notes: "Controls the native modal dialog",
      },
      {
        name: "title / description",
        type: "string / ReactNode",
        defaultValue: "—",
        notes:
          "Bound to the alertdialog via aria-labelledby / aria-describedby",
      },
      {
        name: "onConfirm",
        type: "() => void | Promise<void>",
        defaultValue: "—",
        notes: "Promises show a spinner and keep the dialog open until settled",
      },
      {
        name: "onClose",
        type: "() => void",
        defaultValue: "—",
        notes:
          "Called on cancel, Escape, backdrop or after confirmation resolves",
      },
      {
        name: "confirmLabel / cancelLabel",
        type: "string",
        defaultValue: "'Confirm' / 'Cancel'",
        notes: "Action button copy",
      },
      {
        name: "tone",
        type: "'default' | 'danger'",
        defaultValue: "'default'",
        notes: "Danger uses the destructive button variant and icon tint",
      },
      {
        name: "initialFocus",
        type: "'cancel' | 'confirm'",
        defaultValue: "'cancel'",
        notes: "Safest default keeps focus on the non-destructive action",
      },
      {
        name: "closeOnConfirm",
        type: "boolean",
        defaultValue: "true",
        notes: "Set false to keep open after a resolved promise",
      },
    ],
    accessibility: [
      "Uses role='alertdialog' with aria-modal, aria-labelledby and aria-describedby.",
      "Focus starts on Cancel by default and returns to the opener when the dialog closes.",
      "Pending confirmation disables both actions, sets aria-busy, shows a spinner and ignores Escape and backdrop.",
      "Rejected promises keep the dialog open, restore actions and announce the error with role='alert'.",
    ],
    code: `import { ConfirmationDialog } from '@kasitek-labs/design'

<ConfirmationDialog
  open={open}
  tone="danger"
  title="Delete Nexus project?"
  description="This removes 12 deployments and cannot be undone."
  confirmLabel="Delete project"
  onConfirm={async () => { await removeProject() }}
  onClose={() => setOpen(false)}
/>`,
  },
  {
    id: "command-palette",
    previews: [
      {
        name: "Command palette",
        group: "Overlays",
        keywords: "search combobox listbox commands actions",
        example: commandPreview,
      },
    ],
    title: "CommandPalette",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Searchable command dialog with grouped results, match highlighting, combobox semantics and full keyboard control.",
    demo: CommandPaletteDemo,
    props: [
      {
        name: "open",
        type: "boolean",
        defaultValue: "—",
        notes: "Controls the modal dialog and resets search on open",
      },
      {
        name: "onClose",
        type: "() => void",
        defaultValue: "—",
        notes: "Called on Escape, backdrop or before a command runs",
      },
      {
        name: "items",
        type: "readonly CommandPaletteItem[]",
        defaultValue: "—",
        notes:
          "id, label, optional group, description, keywords, icon, shortcut, disabled and onSelect",
      },
      {
        name: "label / inputLabel",
        type: "string",
        defaultValue: "'Command palette' / 'Search commands'",
        notes: "Accessible names for the dialog, listbox and search input",
      },
      {
        name: "query / onQueryChange",
        type: "string / callback",
        defaultValue: "uncontrolled",
        notes: "Control the search text when needed",
      },
      {
        name: "filter",
        type: "(item, query) => boolean",
        defaultValue: "token match",
        notes: "Override the built-in multi-token matcher",
      },
      {
        name: "hotkey",
        type: "boolean",
        defaultValue: "false",
        notes:
          "Opt-in Ctrl/Cmd+K binding; requires onOpen. Leave off in previews",
      },
      {
        name: "returnFocus",
        type: "boolean",
        defaultValue: "true",
        notes: "Set false when selection moves focus elsewhere",
      },
    ],
    accessibility: [
      "The input is a combobox with aria-controls and aria-activedescendant; results form a grouped listbox of options.",
      "ArrowDown and ArrowUp wrap through enabled options, Home/End jump, Enter runs the active command and Escape closes.",
      "Disabled options expose aria-disabled and are skipped by keyboard and pointer activation.",
      "Focus stays in the search field while options scroll into view; closing restores focus to the opener. No global shortcut is registered by default.",
    ],
    code: `import { CommandPalette } from '@kasitek-labs/design'

<CommandPalette
  open={open}
  onClose={() => setOpen(false)}
  label="Project commands"
  items={[
    { id: 'table', label: 'DataTable', group: 'Components', onSelect: goToTable },
    { id: 'appearance', label: 'Open appearance', group: 'Actions', keywords: 'theme dark', onSelect: openAppearance },
  ]}
/>`,
  },
];

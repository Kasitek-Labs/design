import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  Accordion,
  Badge,
  Button,
  ButtonGroup,
  Container,
  Divider,
  Grid,
  Heading,
  KeyboardShortcut,
  Page,
  PageHeader,
  Panel,
  SegmentedControl,
  SplitButton,
  Stack,
  Switch,
  Text,
  type AccordionItem,
  type DropdownMenuItem,
  type LayoutWidth,
  type SegmentedOption,
  type SpaceScale,
} from "@kasitek-labs/design";
import {
  Check,
  Copy,
  Download,
  Layers,
  Plus,
  RefreshCw,
  Settings2,
  Trash2,
} from "@kasitek-labs/design/icons";
import type { ComponentSpec } from "./components/DocParts";

const fill: CSSProperties = { width: "100%", minWidth: 0 };

type StackDirection = "vertical" | "horizontal";
type GridColumns = "2" | "3" | "auto";
type WorkspaceView = "overview" | "activity" | "settings";
type TimeWindow = "24h" | "7d" | "30d" | "90d";

/* -------------------------------------------------------------------------- */
/* Live demos                                                                 */
/* -------------------------------------------------------------------------- */

function PageDemo() {
  return (
    <div data-demo="page" style={fill}>
      <Page size="full" gutter="md">
        <PageHeader
          level={2}
          eyebrow="Workspace"
          title="Nexus directory"
          description="People, agents and service accounts with access to this workspace."
          meta={
            <>
              <Badge tone="success">8 active</Badge>
              <Badge tone="warning">2 pending</Badge>
            </>
          }
          actions={
            <ButtonGroup label="Directory actions" attached={false}>
              <Button variant="primary">
                <Plus aria-hidden="true" />
                Invite member
              </Button>
              <Button>
                <Download aria-hidden="true" />
                Export
              </Button>
            </ButtonGroup>
          }
        />
        <Grid columns={2} minColumnWidth="11rem" gap="md">
          <Panel
            headingLevel={3}
            title="Members"
            description="Named people with workspace access."
          >
            <Text variant="muted">8 active · 1 owner · 2 admins</Text>
          </Panel>
          <Panel
            headingLevel={3}
            title="Service accounts"
            description="Automation identities scoped to this workspace."
          >
            <Text variant="muted">3 tokens · rotated 4 days ago</Text>
          </Panel>
        </Grid>
      </Page>
    </div>
  );
}

function PageHeaderDemo() {
  const [pending, setPending] = useState(2);
  const [notice, setNotice] = useState("Directory synced 4 minutes ago.");
  return (
    <Stack data-demo="page-header" gap="md" style={fill}>
      <PageHeader
        level={2}
        eyebrow="Workspace directory"
        title="People and access"
        description="Invite teammates, review pending requests and keep service accounts scoped to the work they need."
        meta={
          <>
            <Badge tone="success">8 active</Badge>
            <Badge tone={pending > 0 ? "warning" : "neutral"}>
              {pending} pending
            </Badge>
          </>
        }
        actions={
          <ButtonGroup label="Directory actions" attached={false}>
            <Button
              variant="primary"
              onClick={() => {
                setPending((value) => value + 1);
                setNotice("Invitation prepared for review.");
              }}
            >
              <Plus aria-hidden="true" />
              Invite member
            </Button>
            <Button
              onClick={() => {
                setPending(0);
                setNotice("Directory synced.");
              }}
            >
              <RefreshCw aria-hidden="true" />
              Sync directory
            </Button>
          </ButtonGroup>
        }
      />
      <Divider spacing="sm" />
      <Text variant="muted" role="status">
        {notice}
      </Text>
    </Stack>
  );
}

const DIRECTION_OPTIONS: readonly SegmentedOption<StackDirection>[] = [
  { value: "vertical", label: "Vertical" },
  { value: "horizontal", label: "Horizontal" },
];
const GAP_OPTIONS: readonly SegmentedOption<SpaceScale>[] = [
  { value: "sm", label: "sm" },
  { value: "md", label: "md" },
  { value: "lg", label: "lg" },
];

function StackDemo() {
  const [direction, setDirection] = useState<StackDirection>("vertical");
  const [gap, setGap] = useState<SpaceScale>("md");
  return (
    <div data-demo="stack" style={fill}>
      <Stack gap="md">
        <Stack direction="horizontal" gap="sm" align="center">
          <SegmentedControl
            label="Stack direction"
            size="sm"
            value={direction}
            onChange={setDirection}
            options={DIRECTION_OPTIONS}
          />
          <SegmentedControl
            label="Stack gap"
            size="sm"
            value={gap}
            onChange={setGap}
            options={GAP_OPTIONS}
          />
        </Stack>
        <div
          style={{
            border: "1px dashed var(--kt-line)",
            borderRadius: 8,
            padding: 10,
            minWidth: 0,
          }}
        >
          <Stack
            data-preview="stack"
            direction={direction}
            gap={gap}
            align={direction === "horizontal" ? "center" : "stretch"}
          >
            <Badge tone="info">1 · Draft</Badge>
            <Badge tone="success">2 · Review</Badge>
            <Badge tone="warning">3 · Publish</Badge>
          </Stack>
        </div>
        <Text variant="muted">
          Direction {direction}, gap {gap}.
        </Text>
      </Stack>
    </div>
  );
}

const GRID_OPTIONS: readonly SegmentedOption<GridColumns>[] = [
  { value: "2", label: "2 columns" },
  { value: "3", label: "3 columns" },
  { value: "auto", label: "Auto" },
];
const PIPELINE_STAGES = ["Build", "Test", "Deploy", "Observe"];

function GridDemo() {
  const [columns, setColumns] = useState<GridColumns>("3");
  return (
    <div data-demo="grid" style={fill}>
      <Stack gap="md">
        <SegmentedControl
          label="Grid columns"
          size="sm"
          value={columns}
          onChange={setColumns}
          options={GRID_OPTIONS}
        />
        <Grid
          data-preview="grid"
          columns={columns === "auto" ? "auto" : Number(columns)}
          minColumnWidth={columns === "auto" ? "8rem" : "10rem"}
          gap="sm"
        >
          {PIPELINE_STAGES.map((title, index) => (
            <Panel
              key={title}
              headingLevel={3}
              title={title}
              description={`Pipeline stage ${index + 1}`}
            />
          ))}
        </Grid>
      </Stack>
    </div>
  );
}

function PanelDemo() {
  const [approval, setApproval] = useState(true);
  const [previews, setPreviews] = useState(false);
  const [status, setStatus] = useState<"saved" | "dirty" | "discarded">(
    "saved",
  );
  const dirty = status === "dirty";
  const label =
    status === "dirty"
      ? "Unsaved changes"
      : status === "saved"
        ? "All changes saved"
        : "Changes discarded";
  const badgeTone =
    status === "dirty" ? "warning" : status === "saved" ? "success" : "neutral";
  return (
    <Panel
      data-demo="panel"
      title="Deployment settings"
      description="Control how Nexus promotes builds to production."
      actions={
        <Badge tone={badgeTone}>
          {status === "dirty"
            ? "Unsaved"
            : status === "saved"
              ? "Saved"
              : "Discarded"}
        </Badge>
      }
      footer={
        <Stack
          direction="horizontal"
          wrap
          align="center"
          justify="between"
          gap="sm"
          style={fill}
        >
          <Text variant="muted" role="status">
            {label}
          </Text>
          <ButtonGroup label="Settings actions" attached={false}>
            <Button
              disabled={!dirty}
              onClick={() => {
                setApproval(true);
                setPreviews(false);
                setStatus("discarded");
              }}
            >
              Discard
            </Button>
            <Button
              variant="primary"
              disabled={!dirty}
              onClick={() => setStatus("saved")}
            >
              Save changes
            </Button>
          </ButtonGroup>
        </Stack>
      }
    >
      <Stack gap="sm">
        <Stack gap="xs">
          <Switch
            label="Require approval before production"
            checked={approval}
            onChange={(event) => {
              setApproval(event.target.checked);
              setStatus("dirty");
            }}
          />
          <Text variant="muted">
            Owners approve every promotion to the production environment.
          </Text>
        </Stack>
        <Divider spacing="sm" />
        <Stack gap="xs">
          <Switch
            label="Create a preview for every branch"
            checked={previews}
            onChange={(event) => {
              setPreviews(event.target.checked);
              setStatus("dirty");
            }}
          />
          <Text variant="muted">
            Previews expire after seven days without activity.
          </Text>
        </Stack>
      </Stack>
    </Panel>
  );
}

function HeadingDemo() {
  return (
    <div data-demo="heading" style={fill}>
      <Stack gap="sm">
        <Heading level={2} size="display">
          Deploy with confidence
        </Heading>
        <Heading level={2}>Workspace overview</Heading>
        <Heading level={3}>Recent deployments</Heading>
        <Heading level={4}>Environment variables</Heading>
        <Heading level={5}>Advanced options</Heading>
        <Heading level={6}>Secrets and tokens</Heading>
      </Stack>
    </div>
  );
}

function DividerDemo() {
  return (
    <div data-demo="divider" style={fill}>
      <Stack gap="sm">
        <Text variant="muted">Draft saved to the workspace.</Text>
        <Divider />
        <Divider label="Release checklist" spacing="sm" />
        <Text variant="muted">
          Build passes, approvals recorded and rollback checked.
        </Text>
        <Divider spacing="none" />
        <Stack
          direction="horizontal"
          wrap
          align="center"
          gap="sm"
          style={{ minHeight: "3rem" }}
        >
          <Text>Queue</Text>
          <Divider orientation="vertical" spacing="none" />
          <Text>Running</Text>
          <Divider orientation="vertical" spacing="sm" />
          <Text>Completed</Text>
        </Stack>
      </Stack>
    </div>
  );
}

const CONTAINER_OPTIONS: readonly SegmentedOption<LayoutWidth>[] = [
  { value: "sm", label: "sm" },
  { value: "md", label: "md" },
  { value: "lg", label: "lg" },
  { value: "xl", label: "xl" },
  { value: "full", label: "Full" },
];

function ContainerDemo() {
  const [size, setSize] = useState<LayoutWidth>("sm");
  return (
    <div data-demo="container" style={fill}>
      <Stack gap="md">
        <SegmentedControl
          label="Container width"
          size="sm"
          value={size}
          onChange={setSize}
          options={CONTAINER_OPTIONS}
        />
        <div
          style={{
            width: "100%",
            minWidth: 0,
            border: "1px dashed var(--kt-line)",
            borderRadius: 8,
            padding: 4,
          }}
        >
          <Container
            data-preview="container"
            size={size}
            gutter="sm"
            style={{
              border: "1px solid var(--kt-line)",
              borderRadius: 6,
              background: "var(--kt-bg)",
              paddingBlock: 10,
              textAlign: "center",
            }}
          >
            <Text variant="code">size="{size}"</Text>
          </Container>
        </div>
      </Stack>
    </div>
  );
}

function ButtonGroupDemo() {
  const [log, setLog] = useState("No action yet.");
  return (
    <div data-demo="button-group" style={fill}>
      <Stack gap="md">
        <Stack gap="xs">
          <Text variant="muted">Attached group</Text>
          <ButtonGroup label="Draft actions">
            <Button
              variant="primary"
              onClick={() => setLog("Published draft.")}
            >
              <Check aria-hidden="true" />
              Publish
            </Button>
            <Button onClick={() => setLog("Preview opened.")}>Preview</Button>
            <Button onClick={() => setLog("Draft discarded.")}>
              <Trash2 aria-hidden="true" />
              Discard
            </Button>
          </ButtonGroup>
        </Stack>
        <Stack gap="xs">
          <Text variant="muted">Spaced group</Text>
          <ButtonGroup label="Share actions" attached={false}>
            <Button onClick={() => setLog("Link copied.")}>
              <Copy aria-hidden="true" />
              Copy link
            </Button>
            <Button onClick={() => setLog("Export queued.")}>
              <Download aria-hidden="true" />
              Export
            </Button>
          </ButtonGroup>
        </Stack>
        <Text variant="muted" role="status">
          {log}
        </Text>
      </Stack>
    </div>
  );
}

function SplitButtonDemo() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Ready to deploy.");
  const [count, setCount] = useState(0);
  const timer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );
  const items: DropdownMenuItem[] = [
    {
      label: "Deploy to staging",
      icon: <Layers />,
      onSelect: () => setMessage("Staging deployment queued."),
    },
    {
      label: "Run migrations first",
      icon: <RefreshCw />,
      onSelect: () => setMessage("Migrations will run before deploy."),
    },
    { type: "separator" },
    {
      label: "Roll back release",
      icon: <Trash2 />,
      danger: true,
      onSelect: () => setMessage("Rollback queued."),
    },
  ];
  function deploy() {
    if (busy) return;
    setBusy(true);
    setMessage("Deploying production…");
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setCount((value) => value + 1);
      setBusy(false);
      setMessage("Deploy production completed.");
    }, 600);
  }
  return (
    <Stack data-demo="split-button" gap="sm" style={fill}>
      <Stack direction="horizontal" wrap align="center" gap="sm">
        <SplitButton
          label="Deploy production"
          variant="primary"
          menuLabel="More deploy actions"
          items={items}
          loading={busy}
          onClick={deploy}
        />
        <Text variant="muted" role="status">
          {message}
        </Text>
      </Stack>
      <Text variant="muted">
        {count} deployment{count === 1 ? "" : "s"} completed.
      </Text>
    </Stack>
  );
}

const POLICY_ITEMS: AccordionItem[] = [
  {
    id: "access",
    title: "Who can deploy to production?",
    meta: "Owners",
    content: (
      <Text variant="content">
        Owners and release managers can promote builds. Everyone else can open
        previews.
      </Text>
    ),
  },
  {
    id: "approval",
    title: "Do previews need approval?",
    content: (
      <Text variant="content">
        No. Preview builds are isolated to their branch and expire after seven
        days.
      </Text>
    ),
  },
  {
    id: "billing",
    title: "Billing controls",
    meta: "Owner only",
    disabled: true,
    content: (
      <Text variant="content">Billing is managed by the workspace owner.</Text>
    ),
  },
  {
    id: "rollback",
    title: "How do rollbacks work?",
    content: (
      <Text variant="content">
        Rolling back promotes the previous successful release and keeps the
        audit trail.
      </Text>
    ),
  },
];

const NOTIFICATION_ITEMS: AccordionItem[] = [
  {
    id: "retention",
    title: "Audit log retention",
    content: (
      <Text variant="content">
        Audit events are kept for 365 days on the workspace plan.
      </Text>
    ),
  },
  {
    id: "notifications",
    title: "Deployment notifications",
    content: (
      <Text variant="content">
        Failures notify the release channel immediately; successes digest
        hourly.
      </Text>
    ),
  },
  {
    id: "archived",
    title: "Archived workspaces",
    content: (
      <Text variant="content">
        Archived workspaces stop deployments but keep their history readable.
      </Text>
    ),
  },
];

function AccordionDemo() {
  return (
    <div data-demo="accordion" style={fill}>
      <Grid columns={2} minColumnWidth="15rem" gap="md">
        <Stack gap="xs">
          <Text variant="muted">Single open</Text>
          <Accordion
            aria-label="Deployment policy"
            items={POLICY_ITEMS}
            defaultValue={["access"]}
          />
        </Stack>
        <Stack gap="xs">
          <Text variant="muted">Multiple open</Text>
          <Accordion
            aria-label="Notification settings"
            items={NOTIFICATION_ITEMS}
            multiple
            defaultValue={["retention", "notifications"]}
          />
        </Stack>
      </Grid>
    </div>
  );
}

const VIEW_OPTIONS: readonly SegmentedOption<WorkspaceView>[] = [
  { value: "overview", label: "Overview", icon: <Layers /> },
  { value: "activity", label: "Activity", icon: <RefreshCw /> },
  { value: "settings", label: "Settings", icon: <Settings2 /> },
];
const WINDOW_OPTIONS: readonly SegmentedOption<TimeWindow>[] = [
  { value: "24h", label: "24 h" },
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days", disabled: true },
];
const VIEW_COPY: Record<WorkspaceView, { title: string; description: string }> =
  {
    overview: {
      title: "Overview",
      description:
        "Nexus is healthy: 8 members and 12 deployments in this workspace.",
    },
    activity: {
      title: "Activity",
      description: "Thandi deployed preview-142 to staging 18 minutes ago.",
    },
    settings: {
      title: "Settings",
      description:
        "Deployment approvals and preview retention are configured for this workspace.",
    },
  };

function SegmentedControlDemo() {
  const [view, setView] = useState<WorkspaceView>("overview");
  const [range, setRange] = useState<TimeWindow>("7d");
  const copy = VIEW_COPY[view];
  return (
    <div data-demo="segmented-control" style={fill}>
      <Stack gap="md">
        <SegmentedControl
          label="Workspace view"
          value={view}
          onChange={setView}
          options={VIEW_OPTIONS}
        />
        <Panel
          headingLevel={3}
          title={copy.title}
          description={copy.description}
        />
        <Stack direction="horizontal" wrap align="center" gap="sm">
          <Text variant="muted">Time window</Text>
          <SegmentedControl
            label="Time window"
            size="sm"
            value={range}
            onChange={setRange}
            options={WINDOW_OPTIONS}
          />
        </Stack>
      </Stack>
    </div>
  );
}

const SHORTCUTS: readonly {
  label: string;
  keys: string | readonly string[];
}[] = [
  { label: "Quick find", keys: ["Ctrl", "K"] },
  { label: "Command palette", keys: ["Ctrl", "Shift", "P"] },
  { label: "Save draft", keys: "Ctrl+S" },
  { label: "Send message", keys: ["Enter"] },
  { label: "Close dialog", keys: ["Esc"] },
];

function KeyboardShortcutDemo() {
  return (
    <Panel
      data-demo="keyboard-shortcut-keycaps"
      title="Command shortcuts"
      description="Keycaps follow the current interface text size and stay legible on narrow screens."
    >
      <Stack gap="sm">
        {SHORTCUTS.map((shortcut, index) => (
          <Stack
            key={shortcut.label}
            direction="horizontal"
            wrap
            align="center"
            justify="between"
            gap="sm"
          >
            <Text aria-hidden="true">{shortcut.label}</Text>
            <KeyboardShortcut
              keys={shortcut.keys}
              label={shortcut.label}
              size={index === 0 ? "md" : "sm"}
            />
          </Stack>
        ))}
      </Stack>
    </Panel>
  );
}

/* -------------------------------------------------------------------------- */
/* Gallery previews                                                           */
/* -------------------------------------------------------------------------- */

const previews = {
  page: [
    {
      name: "Page",
      group: "Layout",
      keywords: "layout wrapper page gutter width main region",
      example: (
        <div style={fill}>
          <Page size="full" gutter="sm">
            <PageHeader
              level={3}
              title="Directory"
              description="8 members · 2 pending"
              actions={
                <Button size="sm" variant="primary">
                  Invite
                </Button>
              }
            />
            <Panel
              headingLevel={4}
              title="Members"
              description="8 active · 3 roles"
            />
          </Page>
        </div>
      ),
    },
  ],
  pageHeader: [
    {
      name: "Page header",
      group: "Layout",
      keywords:
        "layout title eyebrow description actions meta header pageheader",
      example: (
        <div style={fill}>
          <PageHeader
            level={3}
            eyebrow="Workspace"
            title="People and access"
            description="Invite teammates and review pending requests."
            meta={<Badge tone="warning">2 pending</Badge>}
            actions={
              <Button size="sm" variant="primary">
                Invite
              </Button>
            }
          />
        </div>
      ),
    },
  ],
  stack: [
    {
      name: "Stack",
      group: "Layout",
      keywords: "layout flex row column gap vertical horizontal align justify",
      example: (
        <div style={fill}>
          <Stack gap="sm" align="center">
            <Badge tone="info">Draft</Badge>
            <Badge tone="success">Review</Badge>
            <Badge tone="warning">Publish</Badge>
          </Stack>
        </div>
      ),
    },
  ],
  grid: [
    {
      name: "Grid",
      group: "Layout",
      keywords: "layout columns responsive responsive grid tracks rows cards",
      example: (
        <div style={fill}>
          <Grid columns={2} minColumnWidth="5rem" gap="xs">
            <Panel headingLevel={4} title="Build" description="12 runs" />
            <Panel headingLevel={4} title="Test" description="48 checks" />
            <Panel headingLevel={4} title="Deploy" description="3 envs" />
            <Panel headingLevel={4} title="Observe" description="Live" />
          </Grid>
        </div>
      ),
    },
  ],
  panel: [
    {
      name: "Panel",
      group: "Layout",
      keywords: "layout card section surface header footer actions settings",
      example: (
        <div style={fill}>
          <Panel
            title="Deployment settings"
            description="Approval rules for production."
            actions={<Badge tone="success">Saved</Badge>}
          >
            <Text variant="muted">Owners approve every promotion.</Text>
          </Panel>
        </div>
      ),
    },
  ],
  heading: [
    {
      name: "Heading",
      group: "Display",
      keywords: "typography title heading h1 h2 size display scale",
      example: (
        <div style={fill}>
          <Stack gap="xs">
            <Heading level={2} size="lg">
              Workspace
            </Heading>
            <Heading level={3}>Deployments</Heading>
            <Heading level={4} size="sm">
              Settings
            </Heading>
          </Stack>
        </div>
      ),
    },
  ],
  divider: [
    {
      name: "Divider",
      group: "Layout",
      keywords: "layout separator rule line hr vertical horizontal label",
      example: (
        <div style={fill}>
          <Stack gap="sm">
            <Text variant="muted">Draft saved</Text>
            <Divider />
            <Divider label="Checklist" spacing="sm" />
            <Stack direction="horizontal" align="center" gap="sm">
              <Text>Queue</Text>
              <Divider orientation="vertical" spacing="sm" />
              <Text>Run</Text>
            </Stack>
          </Stack>
        </div>
      ),
    },
  ],
  container: [
    {
      name: "Container",
      group: "Layout",
      keywords: "layout measure width max gutter centered container",
      example: (
        <div style={fill}>
          <Container
            size="sm"
            gutter="sm"
            style={{
              border: "1px solid var(--kt-line)",
              borderRadius: 6,
              paddingBlock: 10,
              textAlign: "center",
            }}
          >
            <Text variant="muted">Container</Text>
          </Container>
        </div>
      ),
    },
  ],
  buttonGroup: [
    {
      name: "Button group",
      group: "Actions",
      keywords: "actions buttons group toolbar attached split segmented",
      example: (
        <div style={fill}>
          <Stack gap="sm" align="start">
            <ButtonGroup label="Preview actions">
              <Button size="sm" variant="primary">
                Publish
              </Button>
              <Button size="sm">Preview</Button>
              <Button size="sm">Discard</Button>
            </ButtonGroup>
            <ButtonGroup label="Share actions" attached={false}>
              <Button size="sm">Copy link</Button>
              <Button size="sm">Export</Button>
            </ButtonGroup>
          </Stack>
        </div>
      ),
    },
  ],
  splitButton: [
    {
      name: "Split button",
      group: "Actions",
      keywords: "actions split button menu dropdown primary deploy more",
      example: (
        <div style={fill}>
          <SplitButton
            label="Deploy"
            variant="primary"
            menuLabel="More deploy actions"
            items={[{ label: "Deploy to staging" }]}
          />
        </div>
      ),
    },
  ],
  accordion: [
    {
      name: "Accordion",
      group: "Navigation",
      keywords: "navigation disclosure collapse expand faq panels sections",
      example: (
        <div style={fill}>
          <Accordion
            aria-label="Preview policy"
            items={[
              {
                id: "access",
                title: "Who can deploy?",
                content: (
                  <Text variant="muted">Owners and release managers.</Text>
                ),
              },
              {
                id: "previews",
                title: "Preview approvals",
                content: (
                  <Text variant="muted">Previews do not need approval.</Text>
                ),
              },
            ]}
            defaultValue={["access"]}
          />
        </div>
      ),
    },
  ],
  segmentedControl: [
    {
      name: "Segmented control",
      group: "Navigation",
      keywords: "navigation tabs toggle switch radiogroup segmented view",
      example: (
        <div style={fill}>
          <SegmentedControl
            label="Preview view"
            size="sm"
            fullWidth
            defaultValue="overview"
            options={[
              { value: "overview", label: "Overview" },
              { value: "activity", label: "Activity" },
              { value: "settings", label: "Settings" },
            ]}
          />
        </div>
      ),
    },
  ],
  keyboardShortcut: [
    {
      name: "Shortcut keycaps",
      group: "Display",
      keywords:
        "display keyboard shortcut keyboard-shortcut shortcut keycaps kbd keys hotkey command",
      example: (
        <div style={fill}>
          <Stack
            direction="horizontal"
            wrap
            align="center"
            justify="center"
            gap="sm"
          >
            <KeyboardShortcut keys={["Ctrl", "K"]} label="Quick find" />
            <KeyboardShortcut keys={["Esc"]} label="Close" />
            <KeyboardShortcut keys="Ctrl+S" label="Save" />
          </Stack>
        </div>
      ),
    },
  ],
} satisfies Record<string, ComponentSpec["previews"]>;

/* -------------------------------------------------------------------------- */
/* Documentation specs                                                        */
/* -------------------------------------------------------------------------- */

export const layoutSpecs: ComponentSpec[] = [
  {
    id: "page",
    previews: previews.page,
    title: "Page",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary: "Centred page region with token gutters and vertical flow.",
    demo: PageDemo,
    props: [
      {
        name: "size",
        type: "'sm' | 'md' | 'lg' | 'xl' | 'full'",
        defaultValue: "'xl'",
        notes: "Maximum measure; full removes the cap",
      },
      {
        name: "gutter",
        type: "'none' | 'sm' | 'md'",
        defaultValue: "'md'",
        notes: "Inline padding from spacing tokens",
      },
      {
        name: "as",
        type: "ElementType",
        defaultValue: "'div'",
        notes: "Render as main, section or article",
      },
    ],
    accessibility: [
      "Pairs with PageHeader so the page keeps a single leading heading.",
      "Sections flow with --kt-pad, which tightens automatically in compact density.",
    ],
    code: `import { Page, PageHeader, Grid, Panel } from '@kasitek-labs/design'

<Page>
  <PageHeader title="Nexus directory" actions={<Button>Invite</Button>} />
  <Grid columns={2}>{children}</Grid>
</Page>`,
  },
  {
    id: "page-header",
    previews: previews.pageHeader,
    title: "PageHeader",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Page title block with eyebrow, description, metadata and wrapping actions.",
    demo: PageHeaderDemo,
    props: [
      {
        name: "title",
        type: "ReactNode",
        notes: "Required; rendered with Heading",
      },
      {
        name: "description",
        type: "ReactNode",
        notes: "Muted supporting copy",
      },
      {
        name: "eyebrow / meta",
        type: "ReactNode",
        notes: "Caption above title and wrapping metadata row",
      },
      {
        name: "actions",
        type: "ReactNode",
        notes: "Moves below the title on narrow widths",
      },
      {
        name: "level / size",
        type: "1–6 / HeadingSize",
        defaultValue: "1 / 'display'",
        notes: "Semantic heading level and visual size",
      },
    ],
    accessibility: [
      "Actions wrap beneath the title below 45rem and labels never truncate.",
      "Titles and descriptions break safely with overflow-wrap: anywhere.",
    ],
    code: `<PageHeader
  eyebrow="Workspace"
  title="People and access"
  description="Invite teammates and review pending requests."
  meta={<Badge tone="warning">2 pending</Badge>}
  actions={<Button variant="primary">Invite member</Button>}
/>`,
  },
  {
    id: "stack",
    previews: previews.stack,
    title: "Stack",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Flex layout with token gaps, wrapping horizontal rows and alignment controls.",
    demo: StackDemo,
    props: [
      {
        name: "direction",
        type: "'vertical' | 'horizontal'",
        defaultValue: "'vertical'",
        notes: "Horizontal rows wrap by default",
      },
      {
        name: "gap",
        type: "'none' | 'xs' | 'sm' | 'md' | 'lg' | 'xl'",
        defaultValue: "'md'",
        notes: "Density-aware spacing scale",
      },
      {
        name: "align / justify",
        type: "StackAlign / StackJustify",
        defaultValue: "'stretch' or 'center' / 'start'",
        notes: "Cross- and main-axis alignment",
      },
      {
        name: "wrap",
        type: "boolean",
        defaultValue: "true when horizontal",
        notes: "Allow rows to wrap",
      },
      {
        name: "as",
        type: "ElementType",
        defaultValue: "'div'",
        notes: "Semantic element override",
      },
    ],
    accessibility: [
      "Horizontal stacks wrap by default so controls stay reachable as text grows.",
      "Children keep min-width: 0, so long labels wrap instead of forcing overflow.",
    ],
    code: `<Stack direction="horizontal" gap="sm" align="center" wrap>
  <Badge tone="info">Draft</Badge>
  <Badge tone="success">Review</Badge>
</Stack>`,
  },
  {
    id: "grid",
    previews: previews.grid,
    title: "Grid",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Responsive CSS grid capped by columns and wrapping at minColumnWidth.",
    demo: GridDemo,
    props: [
      {
        name: "columns",
        type: "number | 'auto'",
        defaultValue: "'auto'",
        notes: "Maximum track count; auto fits the width",
      },
      {
        name: "minColumnWidth",
        type: "string",
        defaultValue: "'13rem'",
        notes: "Tracks wrap below this width",
      },
      {
        name: "gap",
        type: "SpaceScale",
        defaultValue: "'md'",
        notes: "Shared token gap scale",
      },
      {
        name: "align",
        type: "'start' | 'center' | 'stretch'",
        defaultValue: "'stretch'",
        notes: "Block alignment inside cells",
      },
    ],
    accessibility: [
      "Tracks collapse to one column when needed without media-query gaps.",
      "Grid children get min-width: 0 so long content wraps cleanly.",
    ],
    code: `<Grid columns={3} minColumnWidth="10rem" gap="md">
  {stages.map((stage) => (
    <Panel key={stage.id} title={stage.name} />
  ))}
</Grid>`,
  },
  {
    id: "panel",
    previews: previews.panel,
    title: "Panel",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Bounded card section with header, wrapping actions, body and footer.",
    demo: PanelDemo,
    props: [
      {
        name: "title / description",
        type: "ReactNode",
        notes: "Header heading and muted supporting copy",
      },
      {
        name: "actions",
        type: "ReactNode",
        notes: "Header actions that wrap when narrow",
      },
      {
        name: "footer",
        type: "ReactNode",
        notes: "Right-aligned footer row above a divider",
      },
      {
        name: "headingLevel",
        type: "1–6",
        defaultValue: "2",
        notes: "Heading level for the title",
      },
      {
        name: "padded",
        type: "boolean",
        defaultValue: "true",
        notes: "Set false for edge-to-edge content",
      },
    ],
    accessibility: [
      "A titled Panel is a region named by its heading through aria-labelledby.",
      "Header actions and footer buttons wrap onto new rows on narrow screens.",
    ],
    code: `<Panel
  title="Deployment settings"
  description="Control how Nexus promotes builds."
  actions={<Badge tone="success">Saved</Badge>}
  footer={<ButtonGroup><Button>Discard</Button><Button variant="primary">Save</Button></ButtonGroup>}
>
  <Switch label="Require approval before production" />
</Panel>`,
  },
  {
    id: "heading",
    previews: previews.heading,
    title: "Heading",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary: "Semantic heading with role-based sizes from display to xs.",
    demo: HeadingDemo,
    props: [
      {
        name: "level",
        type: "1–6",
        defaultValue: "2",
        notes: "Renders h1–h6 and selects the default size",
      },
      {
        name: "size",
        type: "'display' | 'xl' | 'lg' | 'md' | 'sm' | 'xs'",
        defaultValue: "by level",
        notes: "Optional visual size override",
      },
    ],
    accessibility: [
      "Semantic level and visual size stay independent; pick level for document outline.",
      "Sizes derive from --kt-content and --kt-ui so zoom and text preferences hold.",
    ],
    code: `<Heading level={1} size="display">Deploy with confidence</Heading>
<Heading level={2}>Workspace overview</Heading>`,
  },
  {
    id: "divider",
    previews: previews.divider,
    title: "Divider",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Horizontal or vertical separator with optional label and spacing.",
    demo: DividerDemo,
    props: [
      {
        name: "orientation",
        type: "'horizontal' | 'vertical'",
        defaultValue: "'horizontal'",
        notes: "Sets aria-orientation",
      },
      {
        name: "spacing",
        type: "'none' | 'sm' | 'md'",
        defaultValue: "'md'",
        notes: "Margin around the rule",
      },
      {
        name: "label",
        type: "ReactNode",
        notes: "Labelled horizontal separator",
      },
      {
        name: "decorative",
        type: "boolean",
        defaultValue: "false",
        notes: "Uses presentation role when visual only",
      },
    ],
    accessibility: [
      "Renders role='separator' with aria-orientation; labelled rules use aria-labelledby.",
      "Vertical dividers stretch to the height of their flex row.",
    ],
    code: `<Divider />
<Divider label="Release checklist" spacing="sm" />
<Stack direction="horizontal">
  <Text>Queue</Text>
  <Divider orientation="vertical" />
</Stack>`,
  },
  {
    id: "container",
    previews: previews.container,
    title: "Container",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Centred measure with token gutters for headers, articles and forms.",
    demo: ContainerDemo,
    props: [
      {
        name: "size",
        type: "'sm' | 'md' | 'lg' | 'xl' | 'full'",
        defaultValue: "'lg'",
        notes: "Maximum width from 32rem to 76rem",
      },
      {
        name: "gutter",
        type: "'none' | 'sm' | 'md'",
        defaultValue: "'md'",
        notes: "Inline padding from spacing tokens",
      },
      {
        name: "as",
        type: "ElementType",
        defaultValue: "'div'",
        notes: "Semantic element override",
      },
    ],
    accessibility: [
      "Measures cap line length for reading while padding keeps text off viewport edges.",
      "Width stays 100% below the cap so narrow screens and zoom reflow cleanly.",
    ],
    code: `<Container size="md" gutter="md">
  <PageHeader title="Settings" />
  {children}
</Container>`,
  },
  {
    id: "button-group",
    previews: previews.buttonGroup,
    title: "ButtonGroup",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Groups related buttons, attached on wide screens and spaced when narrow.",
    demo: ButtonGroupDemo,
    props: [
      {
        name: "attached",
        type: "boolean",
        defaultValue: "true",
        notes: "Share borders; un-attaches below 30rem",
      },
      {
        name: "orientation",
        type: "'horizontal' | 'vertical'",
        defaultValue: "'horizontal'",
        notes: "Row or column group",
      },
      {
        name: "label",
        type: "string",
        notes: "Accessible name for role='group'",
      },
    ],
    accessibility: [
      "Renders role='group' named by label or aria-label.",
      "Attached groups switch to spaced, rounded buttons below 480px so wrapped actions stay usable.",
    ],
    code: `<ButtonGroup label="Draft actions">
  <Button variant="primary">Publish</Button>
  <Button>Preview</Button>
  <Button>Discard</Button>
</ButtonGroup>`,
  },
  {
    id: "split-button",
    previews: previews.splitButton,
    title: "SplitButton",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary: "Primary action joined to a menu trigger with loading lockout.",
    demo: SplitButtonDemo,
    props: [
      {
        name: "label / items",
        type: "ReactNode / DropdownMenuItem[]",
        notes: "Main action content and menu actions",
      },
      {
        name: "onClick",
        type: "MouseEventHandler",
        notes: "Runs the primary action",
      },
      {
        name: "variant / size",
        type: "ButtonProps",
        defaultValue: "'secondary' / 'md'",
        notes: "Shared by both halves",
      },
      {
        name: "loading / disabled",
        type: "boolean",
        defaultValue: "false",
        notes: "Loading disables both halves and sets aria-busy",
      },
      {
        name: "menuLabel",
        type: "string",
        defaultValue: "'More actions'",
        notes: "Accessible name for the menu trigger",
      },
      {
        name: "menuPlacement",
        type: "PopoverPlacement",
        defaultValue: "'bottom-end'",
        notes: "Floating menu placement",
      },
    ],
    accessibility: [
      "The trigger exposes aria-haspopup='menu', aria-expanded and aria-controls via DropdownMenu.",
      "ArrowDown and ArrowUp open the menu, Escape closes it and restores trigger focus.",
      "Loading disables both halves so duplicate submissions cannot fire.",
    ],
    code: `const items = [
  { label: 'Deploy to staging', onSelect: deployStaging },
  { label: 'Roll back release', danger: true, onSelect: rollback },
]

<SplitButton
  label="Deploy production"
  variant="primary"
  menuLabel="More deploy actions"
  items={items}
  loading={busy}
  onClick={deploy}
/>`,
  },
  {
    id: "accordion",
    previews: previews.accordion,
    title: "Accordion",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Accessible disclosure list with single or multiple open sections.",
    demo: AccordionDemo,
    props: [
      {
        name: "items",
        type: "AccordionItem[]",
        notes: "{ id, title, content, meta?, disabled? }",
      },
      {
        name: "multiple",
        type: "boolean",
        defaultValue: "false",
        notes: "Keep several panels open",
      },
      {
        name: "collapsible",
        type: "boolean",
        defaultValue: "true",
        notes: "Allow closing the open panel",
      },
      {
        name: "value / defaultValue",
        type: "string[]",
        defaultValue: "[]",
        notes: "Controlled or initial open ids",
      },
      {
        name: "onValueChange",
        type: "(ids: string[]) => void",
        notes: "Called with the next open ids",
      },
      {
        name: "headingLevel",
        type: "1–6",
        defaultValue: "2",
        notes: "Wraps each trigger in a heading",
      },
      {
        name: "variant",
        type: "'bordered' | 'separated'",
        defaultValue: "'bordered'",
        notes: "Grouped card or spaced panels",
      },
    ],
    accessibility: [
      "Each trigger sits inside a heading with aria-expanded and aria-controls; panels are labelled regions.",
      "ArrowUp and ArrowDown move between enabled headers, Home and End jump to the ends, and disabled items are skipped.",
    ],
    code: `const items = [
  { id: 'access', title: 'Who can deploy?', content: <Text>Owners and release managers.</Text> },
]

<Accordion
  items={items}
  defaultValue={['access']}
  aria-label="Deployment policy"
/>`,
  },
  {
    id: "segmented-control",
    previews: previews.segmentedControl,
    title: "SegmentedControl",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Single-choice view switcher with roving focus and arrow-key selection.",
    demo: SegmentedControlDemo,
    props: [
      {
        name: "options",
        type: "SegmentedOption<T>[]",
        notes: "{ value, label, icon?, ariaLabel?, disabled? }",
      },
      {
        name: "label",
        type: "string",
        notes: "Accessible name for role='radiogroup'",
      },
      {
        name: "value / defaultValue",
        type: "T",
        defaultValue: "first enabled",
        notes: "Controlled or initial selection",
      },
      {
        name: "onChange",
        type: "(value: T) => void",
        notes: "Fires when the selection changes",
      },
      {
        name: "size",
        type: "'sm' | 'md'",
        defaultValue: "'md'",
        notes: "Control height and text scale",
      },
      {
        name: "fullWidth",
        type: "boolean",
        defaultValue: "false",
        notes: "Stretch segments across the available width",
      },
      {
        name: "disabled",
        type: "boolean",
        defaultValue: "false",
        notes: "Disables every segment",
      },
    ],
    accessibility: [
      "Implements role='radiogroup' with role='radio', aria-checked and a single tab stop.",
      "Arrow keys move and select, wrapping and skipping disabled options; Home and End jump to the ends.",
    ],
    code: `const options = [
  { value: 'overview', label: 'Overview' },
  { value: 'activity', label: 'Activity' },
  { value: 'settings', label: 'Settings' },
]

<SegmentedControl
  label="Workspace view"
  options={options}
  value={view}
  onChange={setView}
/>`,
  },
  {
    id: "keyboard-shortcut-keycaps",
    previews: previews.keyboardShortcut,
    title: "KeyboardShortcut",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary: "Keycap sequence for shortcuts with an optional spoken label.",
    demo: KeyboardShortcutDemo,
    props: [
      {
        name: "keys",
        type: "string | string[]",
        notes: "Array of keys, or a 'Ctrl+K' string",
      },
      {
        name: "label",
        type: "string",
        notes: "Adds role='img' and a 'Label: Ctrl + K' name",
      },
      {
        name: "size",
        type: "'sm' | 'md'",
        defaultValue: "'sm'",
        notes: "Keycap size and text scale",
      },
    ],
    accessibility: [
      "Pass label so screen readers announce the action as well as the keys.",
      "Keycaps use caption tokens and monospace lettering, never below the 11px floor.",
    ],
    code: `<KeyboardShortcut keys={['Ctrl', 'K']} label="Quick find" />
<KeyboardShortcut keys="Ctrl+S" label="Save draft" size="md" />`,
  },
];

import { useState } from "react";
import {
  Badge,
  Button,
  Callout,
  Card,
  Select,
  type SelectOption,
  Switch,
  Text,
  TextField,
} from "@kasitek/design";
import {
  AccountMenu,
  AppShell,
  ProductSwitcher,
  ServerSwitcher,
  SettingsLayout,
  Sidebar,
  WorkspaceSwitcher,
  type AccountMenuItem,
  type ProductOption,
  type ServerOption,
  type SettingsTab,
  type SidebarSection,
  type WorkspaceOption,
} from "@kasitek/design/shell";
import { ProductMark, productBrands } from "@kasitek/design/brand";
import {
  FolderKanban,
  GitBranch,
  LayoutGrid,
  Lock,
  Palette,
  Settings2,
  Sparkles,
  UserPlus,
} from "@kasitek/design/icons";
import type { ComponentSpec } from "./components/DocParts";

const DENSITY_OPTIONS: SelectOption<"comfortable" | "compact">[] = [
  { value: "comfortable", label: "Comfortable" },
  { value: "compact", label: "Compact" },
];

const workspaceOptions: WorkspaceOption[] = [
  { id: "nexus", name: "Nexus", description: "Agent workspace" },
  { id: "spectra", name: "Spectra", description: "Evaluation lab" },
  { id: "ripple", name: "Ripple", description: "Campaign studio" },
];

const productOptions: ProductOption[] = productBrands.map((brand) => ({
  id: brand.id,
  name: brand.name,
  description: brand.tagline,
  icon: <ProductMark product={brand.id} size={18} />,
}));

const serverOptions: ServerOption[] = [
  {
    id: "local",
    name: "Local Nexus",
    status: "online",
    description: "localhost:7420",
  },
  {
    id: "staging",
    name: "Staging",
    status: "connecting",
    description: "staging.kasitek.co",
  },
  {
    id: "eu",
    name: "EU West",
    status: "offline",
    description: "Last seen 2h ago",
  },
];

const shellSections: SidebarSection[] = [
  {
    label: "Workspace",
    items: [
      { id: "overview", label: "Overview", icon: <LayoutGrid size={15} /> },
      { id: "projects", label: "Projects", icon: <FolderKanban size={15} /> },
      { id: "activity", label: "Activity", icon: <GitBranch size={15} /> },
    ],
  },
  {
    label: "Manage",
    items: [
      { id: "members", label: "Members", icon: <UserPlus size={15} /> },
      { id: "settings", label: "Settings", icon: <Settings2 size={15} /> },
    ],
  },
];

const shellTitles: Record<string, string> = {
  overview: "Overview",
  projects: "Projects",
  activity: "Activity",
  members: "Members",
  settings: "Settings",
};

const previewSections: SidebarSection[] = [
  {
    label: "Workspace",
    items: [
      { id: "overview", label: "Overview", icon: <LayoutGrid size={15} /> },
      { id: "projects", label: "Projects", icon: <FolderKanban size={15} /> },
    ],
  },
];

const accountItems: AccountMenuItem[] = [
  {
    id: "profile",
    label: "Profile",
    icon: <Sparkles />,
    description: "Name, avatar and preferences",
  },
  { id: "settings", label: "Settings", icon: <Settings2 /> },
  {
    id: "sign-out",
    label: "Sign out",
    icon: <Lock />,
    tone: "danger",
    separatorBefore: true,
  },
];

/* -------------------------------------------------------------------------
 * Demos
 * ---------------------------------------------------------------------- */

function AppShellDemo() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [view, setView] = useState("overview");
  const [workspace, setWorkspace] = useState("nexus");
  const current =
    workspaceOptions.find((option) => option.id === workspace) ??
    workspaceOptions[0];

  return (
    <div className="stack">
      <div className="row">
        <Text variant="muted">
          Controlled drawer, collapsible sidebar and a responsive layout below
          460px.
        </Text>
        <Badge tone={mobileOpen ? "info" : "neutral"}>
          {mobileOpen ? "Drawer open" : "Drawer closed"}
        </Badge>
      </div>
      <AppShell
        mobileOpen={mobileOpen}
        onMobileOpenChange={setMobileOpen}
        style={{ height: "min(62vh, 440px)" }}
        sidebar={
          <Sidebar
            header={
              <WorkspaceSwitcher
                workspaces={workspaceOptions}
                value={workspace}
                onChange={setWorkspace}
              />
            }
            collapsed={collapsed}
            onCollapsedChange={setCollapsed}
            activeId={view}
            onNavigate={(id) => setView(id)}
            sections={shellSections}
            footer={
              <Text
                variant="muted"
                style={{ fontSize: "var(--kt-caption)", padding: "0 0.5em" }}
              >
                {current.name} · local preview
              </Text>
            }
          />
        }
        header={
          <>
            <strong style={{ fontSize: "var(--kt-sm)" }}>
              {shellTitles[view] ?? view}
            </strong>
            <Badge tone="success">Live</Badge>
          </>
        }
      >
        <div className="stack">
          <h2>{shellTitles[view] ?? view}</h2>
          <Text variant="muted">
            {current.name} workspace · {shellTitles[view] ?? view} rendered in
            the shell's main region.
          </Text>
          <Card className="stack-xs">
            <Text variant="muted">Active workspace</Text>
            <strong>{current.name}</strong>
          </Card>
        </div>
      </AppShell>
    </div>
  );
}

function SidebarDemo() {
  const [collapsed, setCollapsed] = useState(false);
  const [active, setActive] = useState("overview");
  const [workspace, setWorkspace] = useState("nexus");

  return (
    <div className="stack">
      <div className="row">
        <Text variant="muted">
          Controlled active item, collapsed rail and header workspace.
        </Text>
        <Badge tone="info">{active}</Badge>
      </div>
      <Sidebar
        style={{ height: "auto" }}
        header={
          <WorkspaceSwitcher
            workspaces={workspaceOptions}
            value={workspace}
            onChange={setWorkspace}
          />
        }
        sections={shellSections}
        activeId={active}
        onNavigate={(id) => setActive(id)}
        collapsed={collapsed}
        onCollapsedChange={setCollapsed}
      />
    </div>
  );
}

function WorkspaceSwitcherDemo() {
  const [workspace, setWorkspace] = useState("nexus");
  const [notice, setNotice] = useState("Ready");
  const current =
    workspaceOptions.find((option) => option.id === workspace) ??
    workspaceOptions[0];

  return (
    <Card className="stack">
      <div className="row">
        <div className="stack-xs">
          <strong>Workspace: {current.name}</strong>
          <Text variant="muted">{current.description}</Text>
        </div>
        <WorkspaceSwitcher
          workspaces={workspaceOptions}
          value={workspace}
          onChange={(id) => {
            setWorkspace(id);
            const next = workspaceOptions.find((option) => option.id === id);
            setNotice(`Switched to ${next?.name ?? id}`);
          }}
          onCreate={() => setNotice("New workspace requested")}
        />
      </div>
      <Text role="status" variant="muted">
        {notice}
      </Text>
    </Card>
  );
}

function ProductSwitcherDemo() {
  const [product, setProduct] = useState("nexus");
  const active =
    productBrands.find((brand) => brand.id === product) ?? productBrands[0];

  return (
    <Card className="stack">
      <div className="row">
        <ProductSwitcher
          products={productOptions}
          value={product}
          onChange={setProduct}
        />
        <ProductSwitcher
          products={productOptions}
          value={product}
          onChange={setProduct}
          iconOnly
          label="Product shortcuts"
          align="end"
        />
      </div>
      <div className="row start">
        <ProductMark product={active.id} size={24} />
        <div className="stack-xs">
          <strong>{active.name}</strong>
          <Text variant="muted">{active.tagline}</Text>
        </div>
      </div>
      <Text role="status" variant="muted">
        Active product id: {product}
      </Text>
    </Card>
  );
}

function AccountMenuDemo() {
  const [action, setAction] = useState("No action yet");
  const avatarDataUrl =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";

  return (
    <Card className="stack">
      <div className="row">
        <Text variant="muted">
          Controlled menu actions. Sign out only emits an event.
        </Text>
        <Badge>{action}</Badge>
      </div>
      <div className="stack" style={{ width: "100%", maxWidth: "16rem" }}>
        <AccountMenu
          user={{ name: "Enoch Chirima", email: "enoch@example.com" }}
          items={accountItems}
          onAction={(id) => setAction(`Action: ${id}`)}
        />
        <AccountMenu
          user={{
            name: "Lerato Kgosi",
            email: "lerato@example.com",
            avatarUrl: avatarDataUrl,
          }}
          triggerVariant="detailed"
          triggerLabel="Workspace account"
          items={accountItems}
          onAction={(id) => setAction(`Action: ${id}`)}
        />
        <AccountMenu
          user={{
            name: "Ari Smith",
            email: "ari@example.com",
            avatarUrl: avatarDataUrl,
          }}
          triggerVariant="avatar"
          triggerLabel="Account"
          align="end"
          items={accountItems}
          onAction={(id) => setAction(`Action: ${id}`)}
        />
      </div>
      <Text role="status" variant="muted">
        {action}
      </Text>
    </Card>
  );
}

function ServerSwitcherDemo() {
  const [server, setServer] = useState("local");
  const [notice, setNotice] = useState("Connected");
  const current =
    serverOptions.find((option) => option.id === server) ?? serverOptions[0];

  return (
    <Card className="stack">
      <div className="row">
        <ServerSwitcher
          servers={serverOptions}
          value={server}
          onChange={(id) => {
            setServer(id);
            setNotice(`Switched server to ${id}`);
          }}
          onManage={() => setNotice("Manage servers requested")}
        />
        <Badge
          tone={
            current.status === "online"
              ? "success"
              : current.status === "error"
                ? "danger"
                : current.status === "connecting"
                  ? "warning"
                  : "neutral"
          }
        >
          {current.status}
        </Badge>
      </div>
      <div className="stack-xs">
        <strong>{current.name}</strong>
        <Text variant="muted">{current.description}</Text>
      </div>
      <Text role="status" variant="muted">
        {notice}
      </Text>
    </Card>
  );
}

function SettingsLayoutDemo() {
  const [tab, setTab] = useState("workspace");
  const [name, setName] = useState("Nexus");
  const [digest, setDigest] = useState(true);
  const [density, setDensity] = useState<"comfortable" | "compact">(
    "comfortable",
  );
  const [invite, setInvite] = useState("3 active members");
  const [keyCreated, setKeyCreated] = useState(false);
  const [saved, setSaved] = useState(false);

  const tabs: SettingsTab[] = [
    {
      id: "workspace",
      label: "Workspace",
      content: (
        <div className="stack">
          <TextField
            label="Workspace name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setSaved(false);
            }}
          />
          <Switch
            label="Weekly digest"
            checked={digest}
            onChange={(event) => setDigest(event.target.checked)}
          />
        </div>
      ),
    },
    {
      id: "members",
      label: "Members",
      content: (
        <div className="stack">
          <div className="row">
            <Text variant="muted">{invite}</Text>
            <Button size="sm" onClick={() => setInvite("Invite requested")}>
              Invite member
            </Button>
          </div>
        </div>
      ),
    },
    {
      id: "appearance",
      label: "Appearance",
      icon: <Palette size={15} />,
      content: (
        <div className="stack">
          <Select
            label="Density"
            value={density}
            options={DENSITY_OPTIONS}
            onChange={(next) => setDensity(next)}
          />
          <Text variant="muted">Local demo density: {density}</Text>
        </div>
      ),
    },
    {
      id: "billing",
      label: "Billing",
      disabled: true,
      content: null,
    },
    {
      id: "keys",
      label: "API keys",
      content: (
        <div className="stack">
          <Text variant="muted">
            Demo keys stay in memory and never leave this page.
          </Text>
          <div className="row">
            <Button size="sm" onClick={() => setKeyCreated(true)}>
              Create demo key
            </Button>
            {keyCreated && (
              <Callout tone="info" role="status">
                Demo key created in local state.
              </Callout>
            )}
          </div>
        </div>
      ),
    },
  ];

  return (
    <div className="stack">
      <SettingsLayout
        label="Workspace settings sections"
        title="Workspace settings"
        description="Controlled tabs with Arrow, Home and End keyboard navigation."
        actions={
          <Button size="sm" onClick={() => setSaved(true)}>
            {saved ? "Saved" : "Save"}
          </Button>
        }
        tabs={tabs}
        activeTab={tab}
        onTabChange={(id) => {
          setTab(id);
          setSaved(false);
        }}
      />
      <Text role="status" variant="muted">
        Active section: {tab}
      </Text>
    </div>
  );
}

/* -------------------------------------------------------------------------
 * Gallery previews (static specimens that inherit the hub provider)
 * ---------------------------------------------------------------------- */

const previewAppShell = (
  <AppShell
    skipLink={false}
    layout="wide"
    style={{ width: "100%", height: "12em", minHeight: 0 }}
    sidebar={
      <Sidebar
        collapsed
        header={
          <WorkspaceSwitcher
            workspaces={workspaceOptions}
            value="nexus"
            onChange={() => {}}
          />
        }
        sections={previewSections}
        activeId="overview"
      />
    }
  >
    <div style={{ display: "grid", gap: 4 }}>
      <strong style={{ fontSize: "var(--kt-sm)" }}>Overview</strong>
      <Text variant="muted" style={{ fontSize: "var(--kt-caption)" }}>
        3 active runs
      </Text>
    </div>
  </AppShell>
);

const previewSidebar = (
  <Sidebar
    style={{ width: "100%", height: "auto" }}
    header={
      <WorkspaceSwitcher
        workspaces={workspaceOptions}
        value="nexus"
        onChange={() => {}}
      />
    }
    sections={previewSections}
    activeId="overview"
  />
);

const previewWorkspaceSwitcher = (
  <WorkspaceSwitcher
    workspaces={workspaceOptions}
    value="nexus"
    onChange={() => {}}
  />
);

const previewProductSwitcher = (
  <ProductSwitcher
    products={productOptions}
    value="nexus"
    onChange={() => {}}
  />
);

const previewAccountMenu = (
  <AccountMenu
    user={{ name: "Enoch Chirima", email: "enoch@example.com" }}
    items={accountItems}
    onAction={() => {}}
  />
);

const previewServerSwitcher = (
  <ServerSwitcher servers={serverOptions} value="local" onChange={() => {}} />
);

const previewSettingsLayout = (
  <SettingsLayout
    activeTab="general"
    onTabChange={() => {}}
    tabs={[
      {
        id: "general",
        label: "General",
        content: (
          <Text variant="muted" style={{ fontSize: "var(--kt-caption)" }}>
            Workspace preferences
          </Text>
        ),
      },
      {
        id: "members",
        label: "Members",
        content: (
          <Text variant="muted" style={{ fontSize: "var(--kt-caption)" }}>
            Invite and roles
          </Text>
        ),
      },
      {
        id: "billing",
        label: "Billing",
        content: (
          <Text variant="muted" style={{ fontSize: "var(--kt-caption)" }}>
            Plan and usage
          </Text>
        ),
      },
    ]}
  />
);

/* -------------------------------------------------------------------------
 * Registry specs
 * ---------------------------------------------------------------------- */

export const shellSpecs: ComponentSpec[] = [
  {
    id: "app-shell",
    title: "AppShell",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek/design/shell",
    summary:
      "Responsive shell frame with controlled mobile drawer, optional header and collapsible sidebar.",
    previews: [
      {
        name: "App shell frame",
        group: "Shell",
        keywords: "layout sidebar header drawer responsive mobile",
        example: previewAppShell,
      },
    ],
    demo: AppShellDemo,
    props: [
      {
        name: "sidebar",
        type: "ReactNode",
        notes: "Sidebar composition, usually <Sidebar />",
      },
      {
        name: "header",
        type: "ReactNode",
        notes: "Optional top bar; menu trigger is prepended when narrow",
      },
      {
        name: "mobileOpen",
        type: "boolean",
        notes: "Controlled narrow drawer; uncontrolled when omitted",
      },
      {
        name: "onMobileOpenChange",
        type: "(open: boolean) => void",
        notes: "Called when the drawer opens or closes",
      },
      {
        name: "layout",
        type: "'auto' | 'wide' | 'narrow'",
        defaultValue: "'auto'",
        notes: "Auto switches to drawer under 460px container width",
      },
    ],
    accessibility: [
      "Narrow mode opens a modal-like navigation drawer, moves focus inside and traps Tab.",
      "Escape and the close button close the drawer and return focus to the menu trigger.",
      "Sidebar navigation is rendered inside a labelled nav landmark with aria-current.",
    ],
    code: `import { AppShell, Sidebar } from '@kasitek/design/shell'

const [mobileOpen, setMobileOpen] = useState(false)
<AppShell
  mobileOpen={mobileOpen}
  onMobileOpenChange={setMobileOpen}
  sidebar={<Sidebar sections={sections} activeId={view} onNavigate={setView} />}
  header={<strong>Overview</strong>}
>
  <main>Content</main>
</AppShell>`,
  },
  {
    id: "sidebar",
    title: "Sidebar",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek/design/shell",
    summary:
      "Composable collapsible navigation rail with slots for a workspace switcher, search and footer.",
    previews: [
      {
        name: "Sidebar navigation",
        group: "Shell",
        keywords: "navigation rail nav collapsible groups",
        example: previewSidebar,
      },
    ],
    demo: SidebarDemo,
    props: [
      {
        name: "sections",
        type: "readonly SidebarSection[]",
        notes: "Grouped items with id, label, icon, badge, href",
      },
      {
        name: "activeId / onNavigate",
        type: "string / callback",
        notes: "Controlled current item and selection handler",
      },
      {
        name: "collapsed / onCollapsedChange",
        type: "boolean / callback",
        notes: "Controlled collapse; adds toggle when handler is set",
      },
      {
        name: "header / search / footer",
        type: "ReactNode",
        notes: "Slots for WorkspaceSwitcher, search and account controls",
      },
      {
        name: "label / navigationLabel",
        type: "string",
        notes: "Accessible names for the aside and nav landmarks",
      },
    ],
    accessibility: [
      "The active item sets aria-current='page'; items are real buttons or links.",
      "Collapse state is exposed through aria-expanded on the toggle button.",
      "Collapsed labels stay in the accessibility tree and expose title tooltips.",
    ],
    code: `import { Sidebar } from '@kasitek/design/shell'

<Sidebar
  header={<WorkspaceSwitcher workspaces={list} value={id} onChange={setId} />}
  sections={sections}
  activeId={view}
  onNavigate={setView}
  collapsed={collapsed}
  onCollapsedChange={setCollapsed}
/>`,
  },
  {
    id: "workspace-switcher",
    title: "WorkspaceSwitcher",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek/design/shell",
    summary:
      "Controlled menu button for switching the active workspace, with keyboard focus return.",
    previews: [
      {
        name: "Workspace switcher",
        group: "Shell",
        keywords: "workspace tenant switch menu select",
        example: previewWorkspaceSwitcher,
      },
    ],
    demo: WorkspaceSwitcherDemo,
    props: [
      {
        name: "workspaces",
        type: "readonly WorkspaceOption[]",
        notes: "Options with id, name, optional icon and description",
      },
      {
        name: "value / onChange",
        type: "string / (id: string) => void",
        notes: "Controlled active workspace",
      },
      {
        name: "open / onOpenChange",
        type: "boolean / callback",
        notes: "Optional controlled menu visibility",
      },
      {
        name: "onCreate / createLabel",
        type: "() => void / string",
        notes: "Adds an action item; no dialog or navigation is created",
      },
      {
        name: "align",
        type: "'start' | 'end'",
        defaultValue: "'start'",
        notes: "Menu alignment and viewport clamping",
      },
    ],
    accessibility: [
      "Trigger exposes aria-haspopup='menu', aria-expanded and aria-controls.",
      "Options are menuitemradio controls with aria-checked for the active workspace.",
      "Arrow keys cycle items; Escape closes and restores focus to the trigger.",
    ],
    code: `import { WorkspaceSwitcher } from '@kasitek/design/shell'

<WorkspaceSwitcher
  workspaces={workspaces}
  value={workspaceId}
  onChange={setWorkspaceId}
  onCreate={() => openCreateDialog()}
/>`,
  },
  {
    id: "product-switcher",
    title: "ProductSwitcher",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek/design/shell",
    summary:
      "Controlled product menu with labeled or icon-only trigger and brand mark slots.",
    previews: [
      {
        name: "Product switcher",
        group: "Shell",
        keywords: "product apps grid icon menu nexus spectra",
        example: previewProductSwitcher,
      },
    ],
    demo: ProductSwitcherDemo,
    props: [
      {
        name: "products",
        type: "readonly ProductOption[]",
        notes: "Options with id, name, description, icon, disabled",
      },
      {
        name: "value / onChange",
        type: "string / (id: string) => void",
        notes: "Controlled active product id",
      },
      {
        name: "iconOnly / align",
        type: "boolean / 'start' | 'end'",
        defaultValue: "false / 'start'",
        notes: "Grid trigger for headers; menu viewport clamping",
      },
      {
        name: "label / menuLabel",
        type: "string",
        notes: "Accessible trigger name and menu heading",
      },
      {
        name: "open / onOpenChange",
        type: "boolean / callback",
        notes: "Optional controlled menu visibility",
      },
    ],
    accessibility: [
      "Icon-only trigger still exposes a full accessible name and title.",
      "Selected product is announced with menuitemradio and aria-checked.",
      "Menus support ArrowUp/Down, Home, End, Tab and Escape with focus return.",
    ],
    code: `import { ProductSwitcher } from '@kasitek/design/shell'
import { ProductMark } from '@kasitek/design/brand'

<ProductSwitcher
  products={brands.map((b) => ({ id: b.id, name: b.name, icon: <ProductMark product={b.id} size={18} /> }))}
  value={product}
  onChange={setProduct}
/>`,
  },
  {
    id: "account-menu",
    title: "AccountMenu",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek/design/shell",
    summary:
      "Account trigger and action menu with avatar initials, profile summary and focus-managed items.",
    previews: [
      {
        name: "Account menu",
        group: "Shell",
        keywords: "user avatar profile sign out menu",
        example: previewAccountMenu,
      },
    ],
    demo: AccountMenuDemo,
    props: [
      {
        name: "user",
        type: "AccountUser",
        notes: "Name, optional email, role, initials and avatarUrl",
      },
      {
        name: "items",
        type: "readonly AccountMenuItem[]",
        notes: "Actions with id, label, icon, description, danger tone",
      },
      {
        name: "onAction",
        type: "(id: string) => void",
        notes: "Emits the selected action; no auth side effects",
      },
      {
        name: "open / onOpenChange",
        type: "boolean / callback",
        notes: "Optional controlled menu visibility",
      },
      {
        name: "label / triggerLabel / triggerVariant / align",
        type: "string / string / 'compact' | 'detailed' | 'avatar' / 'start' | 'end'",
        notes: "Accessible names, trigger layout and menu alignment",
      },
    ],
    accessibility: [
      "Trigger name includes the account label and user's name.",
      "Menu exposes a profile summary and role='menuitem' action buttons.",
      "Danger actions keep the error hue independent of the product accent.",
    ],
    code: `import { AccountMenu } from '@kasitek/design/shell'

<AccountMenu
  user={{ name: 'Enoch Chirima', email: 'enoch@example.com' }}
  items={[
    { id: 'settings', label: 'Settings' },
    { id: 'sign-out', label: 'Sign out', tone: 'danger', separatorBefore: true },
  ]}
  onAction={handleAction}
/>`,
  },
  {
    id: "server-switcher",
    title: "ServerSwitcher",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek/design/shell",
    summary:
      "Controlled server selector showing connection status dots and an optional manage action.",
    previews: [
      {
        name: "Server switcher",
        group: "Shell",
        keywords: "server connection status online offline menu",
        example: previewServerSwitcher,
      },
    ],
    demo: ServerSwitcherDemo,
    props: [
      {
        name: "servers",
        type: "readonly ServerOption[]",
        notes: "Options with id, name, status and description",
      },
      {
        name: "value / onChange",
        type: "string / (id: string) => void",
        notes: "Controlled active server id",
      },
      {
        name: "status",
        type: "'online' | 'offline' | 'connecting' | 'error'",
        defaultValue: "'offline'",
        notes: "Per-server connection indicator",
      },
      {
        name: "onManage / manageLabel",
        type: "() => void / string",
        notes: "Adds a manage action item; consumer owns navigation",
      },
      {
        name: "open / onOpenChange",
        type: "boolean / callback",
        notes: "Optional controlled menu visibility",
      },
    ],
    accessibility: [
      "Trigger aria-label includes the active server name and connection state.",
      "Each option exposes its state as text in addition to the status dot.",
      "Error state uses the semantic red token rather than the product accent.",
    ],
    code: `import { ServerSwitcher } from '@kasitek/design/shell'

<ServerSwitcher
  servers={[
    { id: 'local', name: 'Local Nexus', status: 'online' },
    { id: 'staging', name: 'Staging', status: 'connecting' },
  ]}
  value={serverId}
  onChange={setServerId}
  onManage={() => setSettingsTab('server')}
/>`,
  },
  {
    id: "settings-layout",
    title: "SettingsLayout",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek/design/shell",
    summary:
      "Controlled settings tabs with roving focus, responsive wrapping and accessible tab panels.",
    previews: [
      {
        name: "Settings layout",
        group: "Shell",
        keywords: "settings tabs keyboard panel preferences",
        example: previewSettingsLayout,
      },
    ],
    demo: SettingsLayoutDemo,
    props: [
      {
        name: "tabs",
        type: "readonly SettingsTab[]",
        notes: "Tabs with id, label, content, optional icon and disabled",
      },
      {
        name: "activeTab / onTabChange",
        type: "string / (id: string) => void",
        notes: "Controlled active tab id",
      },
      {
        name: "title / description / actions",
        type: "ReactNode",
        notes: "Optional header content and action slot",
      },
      {
        name: "label / panelClassName",
        type: "string",
        notes: "Tablist aria-label and panel class extension",
      },
      {
        name: "defaultTab",
        type: "string",
        notes: "Uncontrolled fallback when activeTab is omitted",
      },
    ],
    accessibility: [
      "Implements tablist/tab/tabpanel roles with aria-selected and aria-labelledby.",
      "Left/Right arrows wrap, Home/End jump to ends and disabled tabs are skipped.",
      "Arrow keys activate immediately; only the active tab is in the Tab order.",
    ],
    code: `import { SettingsLayout } from '@kasitek/design/shell'

<SettingsLayout
  label="Workspace settings"
  title="Workspace settings"
  tabs={tabs}
  activeTab={tab}
  onTabChange={setTab}
/>`,
  },
];

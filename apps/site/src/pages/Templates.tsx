import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Avatar,
  Badge,
  Button,
  Callout,
  Card,
  Checkbox,
  Count,
  DesignProvider,
  IconButton,
  Input,
  Modal,
  PasswordField,
  Progress,
  Select,
  Switch,
  Tabs,
  Text,
  Textarea,
  TextField,
  type SelectOption,
} from "@kasitek-labs/design";
import {
  AccountMenu,
  AppShell,
  SettingsLayout,
  Sidebar,
  WorkspaceSwitcher,
  type SettingsTab,
  type SidebarSection,
} from "@kasitek-labs/design/shell";
import {
  ActivityFeed,
  BarChart,
  LineChart,
  Metric,
  Timeline,
  type ActivityItem,
  type ChartDatum,
  type TimelineItem,
} from "@kasitek-labs/design/charts";
import {
  Conversation,
  ConversationComposer,
  ToolApproval,
  ToolCall,
  type ChatAttachment,
  type ContextOption,
  type ConversationBranch,
  type ConversationMessage,
  type MessageFeedback,
  type ModelOption,
  type PermissionMode,
  type ToolGroup,
} from "@kasitek-labs/design/chat";
import { DataTable, type Column, type Sort } from "@kasitek-labs/design/table";
import { Markdown } from "@kasitek-labs/design/editor";
import {
  ProductMark,
  productBrands,
  type Product,
} from "@kasitek-labs/design/brand";
import {
  Bell,
  Boxes,
  Building2,
  ChartNoAxesColumn,
  Check,
  FileText,
  GitBranch,
  Globe,
  LayoutDashboard,
  Lock,
  LogIn,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Terminal,
  UserRound,
  type LucideIcon,
} from "@kasitek-labs/design/icons";
import "../templates.css";

type TemplateId =
  "auth" | "dashboard" | "settings" | "chat" | "resources" | "analytics";
type PreviewMode = "light" | "dark";
type PreviewDensity = "compact" | "comfortable";
type PreviewMotion = "full" | "reduced";
type PreviewViewport = "desktop" | "tablet" | "mobile";

interface PreviewState {
  product: Product;
  density: PreviewDensity;
  mode: PreviewMode;
  motion: PreviewMotion;
  viewport: PreviewViewport;
}

interface TemplateProps {
  product: Product;
  workspaceId: string;
  workspaceName: string;
  onWorkspaceChange: (id: string) => void;
  onOpenTemplate: (id: TemplateId) => void;
}

const defaultPreview: PreviewState = {
  product: "nexus",
  density: "compact",
  mode: "dark",
  motion: "full",
  viewport: "desktop",
};

const workspaces = [
  { id: "northstar", name: "Northstar Labs", description: "Team workspace" },
  { id: "sandbox", name: "Sandbox", description: "Safe preview workspace" },
  { id: "clients", name: "Client previews", description: "Shared with guests" },
] as const;

const templates: Array<{
  id: TemplateId;
  name: string;
  path: string;
  description: string;
  tags: string[];
  icon: LucideIcon;
}> = [
  {
    id: "auth",
    name: "Authentication",
    path: "sign-in",
    description:
      "Sign in, create an account or reset a password with inline validation, SSO preview and password reveal.",
    tags: ["Sign in", "Create account", "Reset"],
    icon: LogIn,
  },
  {
    id: "dashboard",
    name: "Dashboard",
    path: "overview",
    description:
      "A quiet agent workspace overview with live metrics, a range switch, editable tasks, quick note and activity.",
    tags: ["Metrics", "Tasks", "Activity"],
    icon: LayoutDashboard,
  },
  {
    id: "settings",
    name: "Settings",
    path: "settings",
    description:
      "Tabbed workspace settings for profile, notifications, workspace policy and password security.",
    tags: ["Profile", "Notifications", "Security"],
    icon: Settings2,
  },
  {
    id: "chat",
    name: "Chat",
    path: "assistant",
    description:
      "An agent conversation with Markdown replies, tool calls, approvals, editable messages, branches and a rich composer.",
    tags: ["Conversation", "Tools", "Approval"],
    icon: MessageSquare,
  },
  {
    id: "resources",
    name: "Resource management",
    path: "resources",
    description:
      "A searchable, sortable resource register with status filters plus create and edit dialogs backed by local state.",
    tags: ["Table", "Filters", "Create & edit"],
    icon: Boxes,
  },
  {
    id: "analytics",
    name: "Analytics",
    path: "analytics",
    description:
      "An editable report with trend and bar charts, funnel progress, range and metric switches plus deployment history.",
    tags: ["Charts", "Funnel", "Report"],
    icon: ChartNoAxesColumn,
  },
];

const productCopy: Record<Product, { blurb: string; aside: string }> = {
  nexus: {
    blurb: "Run agents, approve tool calls and keep local servers in sync.",
    aside:
      "Run agents, approve tool calls and keep your local servers in sync.",
  },
  spectra: {
    blurb: "Review evaluations, compare score deltas and catch regressions.",
    aside:
      "Review evaluations, compare score deltas and catch regressions early.",
  },
  ripple: {
    blurb: "Plan campaigns, review drafts and track audience reach.",
    aside: "Plan campaigns, review drafts and keep audience reach in view.",
  },
  vessel: {
    blurb: "Manage client workspaces, deliverables and white-label access.",
    aside: "Manage client workspaces, deliverables and white-label access.",
  },
};

const templateBody: Record<TemplateId, { title: string; icon: ReactNode }> = {
  auth: { title: "Sign in", icon: <LogIn size={15} aria-hidden /> },
  dashboard: {
    title: "Overview",
    icon: <LayoutDashboard size={15} aria-hidden />,
  },
  settings: { title: "Settings", icon: <Settings2 size={15} aria-hidden /> },
  chat: { title: "Assistant", icon: <MessageSquare size={15} aria-hidden /> },
  resources: { title: "Resources", icon: <Boxes size={15} aria-hidden /> },
  analytics: {
    title: "Analytics",
    icon: <ChartNoAxesColumn size={15} aria-hidden />,
  },
};

/* ------------------------------- Page chrome ------------------------------ */

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string; icon?: ReactNode }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="tpl-control">
      <span className="tpl-control-label">{label}</span>
      <div className="tpl-seg" role="group" aria-label={label}>
        {options.map((option) => (
          <Button
            key={option.value}
            size="sm"
            variant="ghost"
            className="tpl-seg-btn"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
          >
            {option.icon ? (
              <span className="tpl-seg-icon" aria-hidden="true">
                {option.icon}
              </span>
            ) : null}
            {option.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

function PreviewControls({
  value,
  onChange,
  onReset,
}: {
  value: PreviewState;
  onChange: (next: PreviewState) => void;
  onReset: () => void;
}) {
  const product = productBrands.find((brand) => brand.id === value.product);
  const summary = [
    product?.name ?? value.product,
    value.density === "compact" ? "Compact" : "Comfortable",
    value.mode === "dark" ? "Dark" : "Light",
    value.motion === "reduced" ? "Reduced motion" : "Full motion",
    `${value.viewport[0].toUpperCase()}${value.viewport.slice(1)} viewport`,
  ].join(" · ");

  return (
    <Card className="tpl-toolbar">
      <div className="tpl-toolbar-grid">
        <Segmented
          label="Product"
          value={value.product}
          onChange={(next) => onChange({ ...value, product: next })}
          options={productBrands.map((brand) => ({
            value: brand.id,
            label: brand.name,
            icon: <ProductMark product={brand.id} size={14} />,
          }))}
        />
        <Segmented
          label="Density"
          value={value.density}
          onChange={(next) => onChange({ ...value, density: next })}
          options={[
            { value: "compact", label: "Compact" },
            { value: "comfortable", label: "Comfortable" },
          ]}
        />
        <Segmented
          label="Appearance"
          value={value.mode}
          onChange={(next) => onChange({ ...value, mode: next })}
          options={[
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ]}
        />
        <Segmented
          label="Motion"
          value={value.motion}
          onChange={(next) => onChange({ ...value, motion: next })}
          options={[
            { value: "full", label: "Full" },
            { value: "reduced", label: "Reduced" },
          ]}
        />
        <Segmented
          label="Viewport"
          value={value.viewport}
          onChange={(next) => onChange({ ...value, viewport: next })}
          options={[
            { value: "desktop", label: "Desktop" },
            { value: "tablet", label: "Tablet" },
            { value: "mobile", label: "Mobile" },
          ]}
        />
      </div>
      <div className="tpl-toolbar-foot">
        <div className="tpl-preview-line">
          <span className="tpl-preview-dot" aria-hidden="true" />
          <Text variant="muted">
            Previewing <strong>{summary}</strong>
          </Text>
        </div>
        <Button size="sm" variant="ghost" onClick={onReset}>
          Reset preview
        </Button>
      </div>
    </Card>
  );
}

/* ------------------------------ Workspace shell --------------------------- */

function WorkspaceShell({
  active,
  workspaceId,
  workspaceName,
  onWorkspaceChange,
  onOpenTemplate,
  actions,
  children,
}: {
  active: TemplateId;
  workspaceId: string;
  workspaceName: string;
  onWorkspaceChange: (id: string) => void;
  onOpenTemplate: (id: TemplateId) => void;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const sections: SidebarSection[] = [
    {
      label: "Workspace",
      items: [
        {
          id: "dashboard",
          label: "Overview",
          icon: <LayoutDashboard size={15} />,
        },
        {
          id: "chat",
          label: "Assistant",
          icon: <MessageSquare size={15} />,
        },
        {
          id: "resources",
          label: "Resources",
          icon: <Boxes size={15} />,
        },
        {
          id: "analytics",
          label: "Analytics",
          icon: <ChartNoAxesColumn size={15} />,
        },
      ],
    },
    {
      label: "Manage",
      items: [
        { id: "settings", label: "Settings", icon: <Settings2 size={15} /> },
      ],
    },
  ];
  const heading = templateBody[active];

  return (
    <AppShell
      className="tpl-app"
      sidebar={
        <Sidebar
          header={
            <WorkspaceSwitcher
              workspaces={workspaces}
              value={workspaceId}
              onChange={onWorkspaceChange}
            />
          }
          sections={sections}
          activeId={active}
          onNavigate={(id) => onOpenTemplate(id as TemplateId)}
          footer={
            <AccountMenu
              user={{
                name: "Alex Mokoena",
                email: "alex@northstar.example",
                role: "Workspace admin",
              }}
              items={[
                {
                  id: "profile",
                  label: "Profile",
                  icon: <UserRound size={15} />,
                },
                {
                  id: "settings",
                  label: "Workspace settings",
                  icon: <Settings2 size={15} />,
                },
                {
                  id: "signout",
                  label: "Sign out",
                  icon: <LogIn size={15} />,
                  tone: "danger",
                  separatorBefore: true,
                },
              ]}
              onAction={(id) => {
                if (id === "profile" || id === "settings")
                  onOpenTemplate("settings");
                if (id === "signout") onOpenTemplate("auth");
              }}
            />
          }
        />
      }
      header={
        <div className="tpl-app-bar">
          <div className="tpl-app-bar-title">
            <span className="tpl-crumb">{workspaceName}</span>
            <span className="tpl-crumb-sep" aria-hidden="true">
              /
            </span>
            {heading.icon}
            <strong>{heading.title}</strong>
          </div>
          {actions ? (
            <div className="tpl-app-bar-actions">{actions}</div>
          ) : null}
        </div>
      }
      contentClassName="tpl-app-content"
    >
      {children}
    </AppShell>
  );
}

/* ---------------------------------- Auth ---------------------------------- */

type AuthMode = "signin" | "signup" | "reset";
type AuthErrors = {
  email?: string;
  password?: string;
  fullName?: string;
  workspace?: string;
};

const validEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

function AuthTemplate({ product }: { product: Product }) {
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("alex@northstar.example");
  const [password, setPassword] = useState("quiet-nexus-demo");
  const [fullName, setFullName] = useState("Alex Mokoena");
  const [workspace, setWorkspace] = useState("Northstar Labs");
  const [keep, setKeep] = useState(true);
  const [invite, setInvite] = useState(true);
  const [errors, setErrors] = useState<AuthErrors>({});
  const [pending, setPending] = useState<{
    mode: AuthMode;
    email: string;
    workspace: string;
  } | null>(null);
  const [result, setResult] = useState<{
    tone: "success" | "info";
    text: string;
  } | null>(null);
  const busy = pending !== null;
  const copy = productCopy[product];
  const productName =
    productBrands.find((brand) => brand.id === product)?.name ?? product;

  useEffect(() => {
    if (!pending) return;
    const id = window.setTimeout(() => {
      setPending(null);
      setResult({
        tone: "success",
        text:
          pending.mode === "signin"
            ? `Signed in as ${pending.email} (preview).`
            : pending.mode === "signup"
              ? `Workspace “${pending.workspace}” is ready for ${pending.email} (preview).`
              : `Reset link ready for ${pending.email} (preview).`,
      });
    }, 650);
    return () => window.clearTimeout(id);
  }, [pending]);

  function switchMode(next: AuthMode) {
    setMode(next);
    setErrors({});
    setResult(null);
    setPending(null);
  }

  function clearError(field: keyof AuthErrors) {
    setErrors((previous) =>
      previous[field] ? { ...previous, [field]: undefined } : previous,
    );
    setResult(null);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const next: AuthErrors = {};
    const trimmedEmail = email.trim();
    if (!validEmail(trimmedEmail)) next.email = "Enter a valid work email.";
    if (mode !== "reset" && password.length < 8)
      next.password = "Use at least 8 characters.";
    if (mode === "signup" && !fullName.trim())
      next.fullName = "Enter your full name.";
    if (mode === "signup" && !workspace.trim())
      next.workspace = "Enter a workspace name.";
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    setResult(null);
    setPending({
      mode,
      email: trimmedEmail,
      workspace: workspace.trim(),
    });
  }

  return (
    <div className="tpl-auth">
      <div className="tpl-auth-aside">
        <div className="tpl-brandline">
          <ProductMark product={product} size={24} />
          <span>
            {productName} <span className="tpl-brand-sub">by KasiTek</span>
          </span>
        </div>
        <div className="tpl-auth-copy">
          <p className="tpl-auth-kicker">Quiet workspace access</p>
          <h2>Sign in to {productName}</h2>
          <p>{copy.aside}</p>
        </div>
        <ul className="tpl-auth-points">
          <li>
            <Check size={14} aria-hidden />
            Keyboard-first controls with visible focus
          </li>
          <li>
            <Check size={14} aria-hidden />
            Dense data without visual noise
          </li>
          <li>
            <Check size={14} aria-hidden />
            Light, dark and reduced-motion ready
          </li>
        </ul>
        <span className="tpl-auth-foot">
          <span className="tpl-live-dot" aria-hidden="true" />
          Local preview · nothing leaves this page
        </span>
      </div>

      <Card className="tpl-auth-card">
        <div className="tpl-auth-card-head">
          <div>
            <h2>
              {mode === "signin"
                ? "Welcome back"
                : mode === "signup"
                  ? "Create your account"
                  : "Reset your password"}
            </h2>
            <Text variant="muted">
              {mode === "signin"
                ? "Use the workspace credentials for this preview."
                : mode === "signup"
                  ? "Start a synthetic workspace in a few fields."
                  : "We will prepare a preview reset link."}
            </Text>
          </div>
        </div>

        <div
          className="tpl-auth-switch"
          role="group"
          aria-label="Account action"
        >
          <Button
            size="sm"
            variant="ghost"
            aria-pressed={mode === "signin"}
            onClick={() => switchMode("signin")}
          >
            Sign in
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-pressed={mode === "signup"}
            onClick={() => switchMode("signup")}
          >
            Create account
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-pressed={mode === "reset"}
            onClick={() => switchMode("reset")}
          >
            Reset password
          </Button>
        </div>

        <form className="tpl-auth-form" noValidate onSubmit={submit}>
          {mode === "signup" ? (
            <TextField
              label="Full name"
              autoComplete="name"
              value={fullName}
              error={errors.fullName}
              disabled={busy}
              onChange={(event) => {
                setFullName(event.target.value);
                clearError("fullName");
              }}
            />
          ) : null}
          <TextField
            label="Work email"
            type="email"
            autoComplete={mode === "signup" ? "email" : "username"}
            value={email}
            error={errors.email}
            disabled={busy}
            onChange={(event) => {
              setEmail(event.target.value);
              clearError("email");
            }}
          />
          {mode === "signup" ? (
            <TextField
              label="Workspace name"
              autoComplete="organization"
              value={workspace}
              error={errors.workspace}
              disabled={busy}
              onChange={(event) => {
                setWorkspace(event.target.value);
                clearError("workspace");
              }}
            />
          ) : null}
          {mode !== "reset" ? (
            <PasswordField
              label="Password"
              autoComplete={
                mode === "signup" ? "new-password" : "current-password"
              }
              value={password}
              error={errors.password}
              disabled={busy}
              onChange={(event) => {
                setPassword(event.target.value);
                clearError("password");
              }}
            />
          ) : null}

          {mode === "signin" ? (
            <div className="tpl-auth-options">
              <Switch
                label="Keep me signed in"
                checked={keep}
                disabled={busy}
                onChange={(event) => setKeep(event.target.checked)}
              />
              <Button
                size="sm"
                variant="ghost"
                onClick={() => switchMode("reset")}
              >
                Forgot password?
              </Button>
            </div>
          ) : null}
          {mode === "signup" ? (
            <Switch
              label="Invite teammates after setup"
              checked={invite}
              disabled={busy}
              onChange={(event) => setInvite(event.target.checked)}
            />
          ) : null}

          <Button
            type="submit"
            variant="primary"
            loading={busy}
            className="tpl-auth-submit"
          >
            {mode === "signin"
              ? "Continue to workspace"
              : mode === "signup"
                ? "Create my account"
                : "Send reset link"}
          </Button>

          {result ? (
            <Callout tone={result.tone} role="status">
              {result.text}
            </Callout>
          ) : null}

          {mode === "signin" ? (
            <>
              <div className="tpl-divider">or</div>
              <Button
                type="button"
                disabled={busy}
                onClick={() =>
                  setResult({
                    tone: "info",
                    text: "Single sign-on is simulated in this preview.",
                  })
                }
              >
                <ShieldCheck size={15} aria-hidden />
                Continue with single sign-on
              </Button>
            </>
          ) : null}
          {mode === "reset" ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => switchMode("signin")}
            >
              Back to sign in
            </Button>
          ) : null}

          <p className="tpl-auth-note">
            Synthetic demo data only. No requests are sent and no credentials
            are stored.
          </p>
        </form>
      </Card>
    </div>
  );
}

/* ------------------------------- Dashboard -------------------------------- */

const DAY_LABELS = [
  "24 Nov",
  "25 Nov",
  "26 Nov",
  "27 Nov",
  "28 Nov",
  "29 Nov",
  "30 Nov",
  "1 Dec",
  "2 Dec",
  "3 Dec",
  "4 Dec",
  "5 Dec",
  "6 Dec",
  "7 Dec",
  "8 Dec",
  "9 Dec",
  "10 Dec",
  "11 Dec",
  "12 Dec",
  "13 Dec",
  "14 Dec",
  "15 Dec",
  "16 Dec",
  "17 Dec",
  "18 Dec",
  "19 Dec",
  "20 Dec",
  "21 Dec",
];

const RUN_VOLUME = [
  34, 41, 38, 52, 47, 44, 39, 58, 63, 59, 71, 68, 64, 60, 77, 82, 79, 88, 94,
  90, 86, 83, 97, 104, 99, 108, 112, 106,
];

type RangeKey = "7" | "14" | "28";

const rangeOptions: SelectOption<RangeKey>[] = [
  { value: "7", label: "Last 7 days" },
  { value: "14", label: "Last 14 days" },
  { value: "28", label: "Last 28 days" },
];

function seriesFor(values: readonly number[], days: number): ChartDatum[] {
  const start = values.length - days;
  return values.slice(start).map((value, index) => ({
    label: DAY_LABELS[start + index],
    value,
  }));
}

const dashboardActivity: ActivityItem[] = [
  {
    id: "act-1",
    actor: "Naledi Mokoena",
    action: "approved a tool call in",
    target: "Northstar Support Agent",
    time: "2 min ago",
    tone: "success",
  },
  {
    id: "act-2",
    actor: "Thabo Dlamini",
    action: "paused",
    target: "Release Notes Crawler",
    time: "48 min ago",
    tone: "warning",
  },
  {
    id: "act-3",
    actor: "Maya Chen",
    action: "uploaded a revision to",
    target: "QA Regression Dataset",
    time: "2 hr ago",
    tone: "info",
  },
  {
    id: "act-4",
    actor: "Jonas Weber",
    action: "restarted",
    target: "Local Inference Server",
    time: "Yesterday",
    tone: "accent",
  },
];

interface DashboardTask {
  id: string;
  label: string;
  done: boolean;
}

const initialDashboardTasks: DashboardTask[] = [
  { id: "task-1", label: "Review Spectra regression report", done: true },
  { id: "task-2", label: "Approve runner timeout fix", done: false },
  {
    id: "task-3",
    label: "Invite Naledi to the Sandbox workspace",
    done: false,
  },
];

function DashboardTemplate({
  workspaceId,
  workspaceName,
  onWorkspaceChange,
  onOpenTemplate,
}: TemplateProps) {
  const [range, setRange] = useState<RangeKey>("14");
  const [tasks, setTasks] = useState<DashboardTask[]>(() =>
    initialDashboardTasks.map((task) => ({ ...task })),
  );
  const [taskDraft, setTaskDraft] = useState("");
  const [note, setNote] = useState(
    "Ship the runner timeout fix after Spectra clears the regression check.",
  );
  const [noteSaved, setNoteSaved] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const days = Number(range);
  const chartData = seriesFor(RUN_VOLUME, days);
  const done = tasks.filter((task) => task.done).length;
  const remaining = tasks.length - done;

  function toggleTask(id: string, checked: boolean) {
    setTasks((previous) =>
      previous.map((task) =>
        task.id === id ? { ...task, done: checked } : task,
      ),
    );
  }

  function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const label = taskDraft.trim();
    if (!label) return;
    setTasks((previous) => [
      ...previous,
      { id: `task-${Date.now()}`, label, done: false },
    ]);
    setTaskDraft("");
  }

  return (
    <WorkspaceShell
      active="dashboard"
      workspaceId={workspaceId}
      workspaceName={workspaceName}
      onWorkspaceChange={onWorkspaceChange}
      onOpenTemplate={onOpenTemplate}
      actions={
        <>
          <Button
            size="sm"
            variant="primary"
            onClick={() => setNotice("Preview run queued for Northstar Labs.")}
          >
            <Plus size={14} aria-hidden />
            New run
          </Button>
          <IconButton
            label="Notifications"
            size="sm"
            onClick={() =>
              setNotice("You are all caught up — no new notifications.")
            }
          >
            <Bell />
          </IconButton>
        </>
      }
    >
      <div className="tpl-content-stack">
        <div className="tpl-page-head">
          <div>
            <h2>Good afternoon, Alex</h2>
            <p className="tpl-muted">
              Here is what happened across {workspaceName} over the last two
              weeks.
            </p>
          </div>
          <Badge tone="success">
            <span className="tpl-live-dot" aria-hidden="true" />
            All systems normal
          </Badge>
        </div>

        {notice ? (
          <Callout tone="info" role="status">
            {notice}
          </Callout>
        ) : null}

        <div className="tpl-metric-grid">
          <Metric
            label="Active runs"
            value="24"
            delta={{ value: "+6", direction: "up", label: "vs last week" }}
            sparkline={{
              data: [12, 14, 13, 18, 16, 19, 22, 21, 24],
              tone: "accent",
            }}
          />
          <Metric
            label="Success rate"
            value="98.4"
            unit="%"
            delta={{ value: "+1.2 pts", direction: "up", label: "this week" }}
            sparkline={{
              data: [94, 95, 96, 95, 97, 98, 97, 98, 98],
              tone: "success",
            }}
          />
          <Metric
            label="Median run time"
            value="1.8"
            unit="s"
            delta={{
              value: "-0.3 s",
              direction: "down",
              tone: "success",
              label: "faster",
            }}
            sparkline={{
              data: [2.6, 2.4, 2.5, 2.2, 2.3, 2.0, 2.1, 1.9, 1.8],
              tone: "info",
            }}
          />
          <Metric
            label="Pending approvals"
            value="3"
            delta={{
              value: "No change",
              direction: "flat",
              label: "last 24 h",
            }}
            footer={<Text variant="muted">Oldest waiting 12 min</Text>}
          />
        </div>

        <div className="tpl-dash-grid">
          <LineChart
            area
            title="Runs per day"
            description={`Last ${days} days · all agents in ${workspaceName}`}
            label="Runs per day"
            unit="runs"
            height={196}
            data={chartData}
            actions={
              <Select<RangeKey>
                aria-label="Chart range"
                size="sm"
                value={range}
                options={rangeOptions}
                onChange={(next) => setRange(next)}
              />
            }
          />

          <Card className="tpl-task-card">
            <div className="tpl-card-head">
              <div>
                <h3>Today&apos;s tasks</h3>
                <Text variant="muted">
                  Synthetic checklist · edits stay local
                </Text>
              </div>
              <Count value={remaining} label={`${remaining} remaining`} />
            </div>
            <Progress
              label="Daily plan"
              value={done}
              max={Math.max(1, tasks.length)}
              showValue
            />
            <div className="tpl-task-list">
              {tasks.map((task) => (
                <Checkbox
                  key={task.id}
                  label={task.label}
                  checked={task.done}
                  onChange={(event) =>
                    toggleTask(task.id, event.target.checked)
                  }
                />
              ))}
            </div>
            <form className="tpl-add-row" onSubmit={addTask}>
              <Input
                aria-label="New task"
                placeholder="Add a task…"
                value={taskDraft}
                onChange={(event) => setTaskDraft(event.target.value)}
              />
              <Button size="sm" type="submit" disabled={!taskDraft.trim()}>
                <Plus size={14} aria-hidden />
                Add
              </Button>
            </form>
          </Card>
        </div>

        <div className="tpl-two-col">
          <ActivityFeed
            title="Recent activity"
            description={`Latest changes in ${workspaceName}`}
            items={dashboardActivity}
          />
          <Card className="tpl-note-card">
            <div className="tpl-card-head">
              <div>
                <h3>Quick note</h3>
                <Text variant="muted">Editable scratchpad</Text>
              </div>
              {noteSaved ? <Badge tone="success">Saved</Badge> : null}
            </div>
            <Textarea
              aria-label="Quick note"
              rows={4}
              value={note}
              placeholder="Write a note for the next stand-up…"
              onChange={(event) => {
                setNote(event.target.value);
                setNoteSaved(false);
              }}
            />
            <div className="tpl-card-foot">
              <Text variant="muted">Stored in memory for this preview.</Text>
              <Button
                size="sm"
                variant="primary"
                disabled={!note.trim()}
                onClick={() => setNoteSaved(true)}
              >
                Save note
              </Button>
            </div>
            {noteSaved ? (
              <Callout tone="success" role="status">
                Note saved in this preview.
              </Callout>
            ) : null}
          </Card>
        </div>
      </div>
    </WorkspaceShell>
  );
}

/* -------------------------------- Settings -------------------------------- */

const timezoneOptions: SelectOption[] = [
  { value: "Africa/Johannesburg", label: "Africa/Johannesburg (SAST)" },
  { value: "Europe/London", label: "Europe/London (GMT)" },
  { value: "America/New_York", label: "America/New_York (EST)" },
];

function ProfileSettings() {
  const [fullName, setFullName] = useState("Alex Mokoena");
  const [email, setEmail] = useState("alex@northstar.example");
  const [timezone, setTimezone] = useState("Africa/Johannesburg");
  const [bio, setBio] = useState(
    "Workspace admin keeping agent runs quiet, reviewable and on schedule.",
  );
  const [errors, setErrors] = useState<{ fullName?: string; email?: string }>(
    {},
  );
  const [saved, setSaved] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: { fullName?: string; email?: string } = {};
    if (!fullName.trim()) next.fullName = "Enter your full name.";
    if (!validEmail(email.trim())) next.email = "Enter a valid work email.";
    setErrors(next);
    if (Object.values(next).some(Boolean)) {
      setSaved("");
      return;
    }
    setSaved(`Profile saved for ${fullName.trim()}.`);
  }

  return (
    <form className="tpl-settings-form" noValidate onSubmit={submit}>
      <div className="tpl-profile-row">
        <Avatar name={fullName || "Alex Mokoena"} size="xl" />
        <div>
          <strong>{fullName || "Unnamed member"}</strong>
          <Text variant="muted">Workspace admin · Northstar Labs</Text>
        </div>
      </div>
      <div className="tpl-form-grid">
        <TextField
          label="Full name"
          value={fullName}
          error={errors.fullName}
          onChange={(event) => {
            setFullName(event.target.value);
            setErrors((previous) => ({ ...previous, fullName: undefined }));
          }}
        />
        <TextField
          label="Work email"
          type="email"
          value={email}
          error={errors.email}
          onChange={(event) => {
            setEmail(event.target.value);
            setErrors((previous) => ({ ...previous, email: undefined }));
          }}
        />
      </div>
      <Select
        label="Time zone"
        value={timezone}
        options={timezoneOptions}
        onChange={(next) => setTimezone(next)}
      />
      <label className="tpl-field">
        <span>Bio</span>
        <Textarea
          rows={3}
          value={bio}
          onChange={(event) => setBio(event.target.value)}
        />
      </label>
      {saved ? (
        <Callout tone="success" role="status">
          {saved}
        </Callout>
      ) : null}
      <div className="tpl-form-actions">
        <Button type="submit" variant="primary">
          Save profile
        </Button>
      </div>
    </form>
  );
}

function NotificationSettings() {
  const [failures, setFailures] = useState(true);
  const [approvals, setApprovals] = useState(true);
  const [digest, setDigest] = useState(false);
  const [updates, setUpdates] = useState(false);
  const [frequency, setFrequency] = useState("Daily");
  const [saved, setSaved] = useState("");

  const frequencyOptions: SelectOption[] = [
    { value: "Daily", label: "Daily" },
    { value: "Weekly", label: "Weekly" },
    { value: "Off", label: "Off" },
  ];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const enabled = [failures, approvals, digest, updates].filter(
      Boolean,
    ).length;
    setSaved(
      `Notification preferences saved · ${enabled} alerts on · ${frequency.toLowerCase()} digest.`,
    );
  }

  return (
    <form className="tpl-settings-form" onSubmit={submit}>
      <div className="tpl-section-copy">
        <h3>Alerts</h3>
        <p className="tpl-muted">
          Choose which synthetic workspace events should notify you.
        </p>
      </div>
      <div className="tpl-switch-list">
        <Switch
          label="Run failures"
          checked={failures}
          onChange={(event) => setFailures(event.target.checked)}
        />
        <Switch
          label="Approval requests"
          checked={approvals}
          onChange={(event) => setApprovals(event.target.checked)}
        />
        <Switch
          label="Weekly digest"
          checked={digest}
          onChange={(event) => setDigest(event.target.checked)}
        />
        <Switch
          label="Product updates"
          checked={updates}
          onChange={(event) => setUpdates(event.target.checked)}
        />
      </div>
      <Select
        label="Digest frequency"
        value={frequency}
        options={frequencyOptions}
        onChange={(next) => setFrequency(next)}
      />
      {saved ? (
        <Callout tone="success" role="status">
          {saved}
        </Callout>
      ) : null}
      <div className="tpl-form-actions">
        <Button type="submit" variant="primary">
          Save notifications
        </Button>
      </div>
    </form>
  );
}

function WorkspaceSettings({ workspaceName }: { workspaceName: string }) {
  const [name, setName] = useState(workspaceName);
  const [product, setProduct] = useState("nexus");
  const [sso, setSso] = useState(true);
  const [guests, setGuests] = useState(true);
  const [saved, setSaved] = useState("");
  const [nameError, setNameError] = useState("");

  const productOptions: SelectOption[] = productBrands.map((brand) => ({
    value: brand.id,
    label: brand.name,
  }));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setNameError("Enter a workspace name.");
      setSaved("");
      return;
    }
    setNameError("");
    setSaved(`Workspace “${name.trim()}” saved.`);
  }

  return (
    <form className="tpl-settings-form" noValidate onSubmit={submit}>
      <Callout tone="warning">
        Changes apply to every member of this synthetic workspace.
      </Callout>
      <div className="tpl-form-grid">
        <TextField
          label="Workspace name"
          value={name}
          error={nameError}
          onChange={(event) => {
            setName(event.target.value);
            setNameError("");
          }}
        />
        <TextField
          label="Workspace URL"
          value="northstar-labs"
          hint="Read-only preview address"
          disabled
          readOnly
        />
      </div>
      <Select
        label="Default product"
        value={product}
        options={productOptions}
        onChange={(next) => setProduct(next)}
      />
      <div className="tpl-switch-list">
        <Switch
          label="Require single sign-on"
          checked={sso}
          onChange={(event) => setSso(event.target.checked)}
        />
        <Switch
          label="Allow guest links"
          checked={guests}
          onChange={(event) => setGuests(event.target.checked)}
        />
      </div>
      {saved ? (
        <Callout tone="success" role="status">
          {saved}
        </Callout>
      ) : null}
      <div className="tpl-form-actions">
        <Button type="submit" variant="primary">
          Save workspace
        </Button>
      </div>
    </form>
  );
}

function SecuritySettings() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [twoFactor, setTwoFactor] = useState(true);
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>(
    {},
  );
  const [saved, setSaved] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: { password?: string; confirm?: string } = {};
    if (password.length < 8) next.password = "Use at least 8 characters.";
    if (confirm !== password) next.confirm = "Passwords do not match.";
    setErrors(next);
    if (Object.values(next).some(Boolean)) {
      setSaved("");
      return;
    }
    setSaved("Password updated for this preview.");
    setPassword("");
    setConfirm("");
  }

  return (
    <form className="tpl-settings-form" noValidate onSubmit={submit}>
      <div className="tpl-section-copy">
        <h3>Password</h3>
        <p className="tpl-muted">
          Credentials in this preview are synthetic and never submitted.
        </p>
      </div>
      <PasswordField
        label="New password"
        autoComplete="new-password"
        value={password}
        error={errors.password}
        onChange={(event) => {
          setPassword(event.target.value);
          setErrors((previous) => ({ ...previous, password: undefined }));
        }}
      />
      <PasswordField
        label="Confirm password"
        autoComplete="new-password"
        value={confirm}
        error={errors.confirm}
        onChange={(event) => {
          setConfirm(event.target.value);
          setErrors((previous) => ({ ...previous, confirm: undefined }));
        }}
      />
      <div className="tpl-switch-list">
        <Switch
          label="Two-factor authentication"
          checked={twoFactor}
          onChange={(event) => setTwoFactor(event.target.checked)}
        />
      </div>
      {!twoFactor ? (
        <Callout tone="warning">
          Two-factor authentication is recommended for workspace admins.
        </Callout>
      ) : null}
      {saved ? (
        <Callout tone="success" role="status">
          {saved}
        </Callout>
      ) : null}
      <div className="tpl-form-actions">
        <Button type="submit" variant="primary">
          Update password
        </Button>
      </div>
    </form>
  );
}

function SettingsTemplate({
  workspaceId,
  workspaceName,
  onWorkspaceChange,
  onOpenTemplate,
}: TemplateProps) {
  const [active, setActive] = useState("profile");
  const tabs: SettingsTab[] = [
    {
      id: "profile",
      label: "Profile",
      icon: <UserRound size={15} />,
      content: <ProfileSettings />,
    },
    {
      id: "notifications",
      label: "Notifications",
      icon: <Bell size={15} />,
      content: <NotificationSettings />,
    },
    {
      id: "workspace",
      label: "Workspace",
      icon: <Building2 size={15} />,
      content: <WorkspaceSettings workspaceName={workspaceName} />,
    },
    {
      id: "security",
      label: "Security",
      icon: <ShieldCheck size={15} />,
      content: <SecuritySettings />,
    },
  ];

  return (
    <WorkspaceShell
      active="settings"
      workspaceId={workspaceId}
      workspaceName={workspaceName}
      onWorkspaceChange={onWorkspaceChange}
      onOpenTemplate={onOpenTemplate}
    >
      <div className="tpl-content-stack tpl-settings-page">
        <SettingsLayout
          label="Settings sections"
          title="Workspace settings"
          description={`Profile, notifications and access for ${workspaceName}.`}
          activeTab={active}
          onTabChange={setActive}
          tabs={tabs}
        />
      </div>
    </WorkspaceShell>
  );
}

/* ---------------------------------- Chat ---------------------------------- */

const CHAT_MODELS: ModelOption[] = [
  {
    id: "nexus-local",
    name: "Nexus Local",
    provider: "local",
    providerName: "Local",
    meta: "Private preview",
  },
  {
    id: "claude-sonnet",
    name: "Claude Sonnet",
    provider: "anthropic",
    meta: "Balanced",
  },
  {
    id: "gpt-5",
    name: "GPT-5",
    provider: "openai",
    meta: "Fast replies",
  },
];

const CHAT_CONTEXTS: ContextOption[] = [
  {
    id: "runner",
    label: "runner.yaml",
    meta: "Runner configuration",
    icon: <FileText size={15} />,
    keywords: "config timeout runner",
  },
  {
    id: "logs",
    label: "run-4812.log",
    meta: "Latest failing run",
    icon: <Terminal size={15} />,
    keywords: "logs error timeout",
  },
  {
    id: "policy",
    label: "tool-policy.yaml",
    meta: "Workspace policy",
    icon: <Lock size={15} />,
    keywords: "tools approval policy",
  },
];

const CHAT_TOOL_GROUPS: ToolGroup[] = [
  {
    group: "Workspace",
    items: [
      {
        key: "files",
        label: "Read & edit files",
        icon: <FileText size={15} />,
      },
      { key: "terminal", label: "Terminal", icon: <Terminal size={15} /> },
      {
        key: "search",
        label: "Search workspace",
        icon: <Search size={15} />,
      },
    ],
  },
  {
    group: "Connected tools",
    items: [
      { key: "github", label: "GitHub", icon: <GitBranch size={15} /> },
      { key: "browser", label: "Browser preview", icon: <Globe size={15} /> },
    ],
  },
];

interface StoredChatMessage {
  id: string;
  role: "user" | "assistant";
  author: string;
  time: string;
  text: string;
  variant?: "plain" | "fix";
  regenerated?: number;
  feedback?: MessageFeedback | null;
}

interface StoredChatBranch {
  id: string;
  label: string;
  messages: StoredChatMessage[];
}

const FIX_REPLY = `The run stopped at the **tool policy** step because \`runner.timeout_ms\` is still pinned to 1200 ms.

- Failing step: \`fetch_invoices\`
- Latest duration: 2.4 s
- Smallest fix: raise the timeout to 4000 ms in \`config/runner.yaml\`

I can apply that change once you approve it.`;

function initialChatBranches(): StoredChatBranch[] {
  return [
    {
      id: "main",
      label: "Main",
      messages: [
        {
          id: "msg-1",
          role: "user",
          author: "Alex Mokoena",
          time: "09:41",
          text: "Can you find out why the nightly Nexus run failed and prepare the smallest safe fix?",
        },
        {
          id: "msg-2",
          role: "assistant",
          author: "Nexus",
          time: "09:42",
          text: FIX_REPLY,
          variant: "fix",
        },
      ],
    },
  ];
}

function previewReply(prompt: string) {
  const lower = prompt.toLowerCase();
  if (lower.includes("deploy"))
    return "Deploy checks look healthy in this synthetic workspace. I queued a preview build for `nexus-preview-07`.";
  if (lower.includes("test") || lower.includes("check"))
    return "All 18 preview checks pass. The runner suite completed in 1.2 s and no regressions were found.";
  if (lower.includes("timeout"))
    return "The timeout is configured in `config/runner.yaml`. Raising `timeout_ms` to 4000 ms is the smallest change that clears step `fetch_invoices`.";
  return "I reviewed the workspace context. Nothing else is blocking the runner timeout fix in this preview.";
}

function ChatTemplate({
  workspaceId,
  workspaceName,
  onWorkspaceChange,
  onOpenTemplate,
}: TemplateProps) {
  const [branches, setBranches] = useState<StoredChatBranch[]>(() =>
    initialChatBranches(),
  );
  const [activeBranch, setActiveBranch] = useState("main");
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<{
    branchId: string;
    text: string;
  } | null>(null);
  const [model, setModel] = useState("nexus-local");
  const [attachments, setAttachments] = useState<ChatAttachment[]>([
    { id: "att-1", name: "run-4812.log", size: 18432, kind: "file" },
  ]);
  const [enabledTools, setEnabledTools] = useState<string[]>([
    "files",
    "search",
  ]);
  const [permission, setPermission] = useState<PermissionMode>("ask");
  const [approval, setApproval] = useState<"pending" | "approved" | "denied">(
    "pending",
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [status, setStatus] = useState("Preview conversation ready.");
  const busy = pending !== null;

  useEffect(() => {
    if (!pending) return;
    const id = window.setTimeout(() => {
      const reply: StoredChatMessage = {
        id: `msg-${Date.now()}`,
        role: "assistant",
        author: "Nexus",
        time: "Just now",
        text: previewReply(pending.text),
        variant: "plain",
      };
      setBranches((previous) =>
        previous.map((branch) =>
          branch.id === pending.branchId
            ? { ...branch, messages: [...branch.messages, reply] }
            : branch,
        ),
      );
      setPending(null);
      setStatus("Reply ready.");
    }, 1300);
    return () => window.clearTimeout(id);
  }, [pending]);

  function updateMessage(
    branchId: string,
    messageId: string,
    updater: (message: StoredChatMessage) => StoredChatMessage,
  ) {
    setBranches((previous) =>
      previous.map((branch) =>
        branch.id === branchId
          ? {
              ...branch,
              messages: branch.messages.map((message) =>
                message.id === messageId ? updater(message) : message,
              ),
            }
          : branch,
      ),
    );
  }

  function appendAssistant(branchId: string, text: string) {
    const message: StoredChatMessage = {
      id: `msg-${Date.now()}`,
      role: "assistant",
      author: "Nexus",
      time: "Just now",
      text,
      variant: "plain",
    };
    setBranches((previous) =>
      previous.map((branch) =>
        branch.id === branchId
          ? { ...branch, messages: [...branch.messages, message] }
          : branch,
      ),
    );
  }

  function send(message: string) {
    const text = message.trim();
    if (!text || busy) return;
    const userMessage: StoredChatMessage = {
      id: `msg-${Date.now()}-user`,
      role: "user",
      author: "Alex Mokoena",
      time: "Just now",
      text,
    };
    setBranches((previous) =>
      previous.map((branch) =>
        branch.id === activeBranch
          ? { ...branch, messages: [...branch.messages, userMessage] }
          : branch,
      ),
    );
    setDraft("");
    setPending({ branchId: activeBranch, text });
    setStatus("Nexus is replying…");
  }

  function stop() {
    setPending(null);
    setStatus("Reply stopped.");
  }

  function handleApprove() {
    setApproval("approved");
    appendAssistant(
      activeBranch,
      "Approved. I raised `runner.timeout_ms` to **4000** in `config/runner.yaml` and re-ran `fetch_invoices` — it completed in 1.9 s.",
    );
    setStatus("Fix approved and applied in the preview.");
  }

  function handleDeny() {
    setApproval("denied");
    setStatus("Change denied — no files were modified.");
  }

  function handleCopy(message: ConversationMessage, branchId: string) {
    const stored = branches
      .find((branch) => branch.id === branchId)
      ?.messages.find((item) => item.id === message.id);
    if (!stored) return;
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(stored.text).catch(() => undefined);
    }
    setCopiedId(stored.id);
    window.setTimeout(
      () => setCopiedId((current) => (current === stored.id ? null : current)),
      1600,
    );
    setStatus("Message copied.");
  }

  function handleRetry(message: ConversationMessage, branchId: string) {
    updateMessage(branchId, message.id, (stored) => ({
      ...stored,
      regenerated: (stored.regenerated ?? 0) + 1,
    }));
    setStatus("Reply regenerated in this preview.");
  }

  function handleFeedback(
    message: ConversationMessage,
    value: MessageFeedback,
    branchId: string,
  ) {
    updateMessage(branchId, message.id, (stored) => ({
      ...stored,
      feedback: stored.feedback === value ? null : value,
    }));
    setStatus(
      value === "up"
        ? "Marked reply as helpful."
        : "Marked reply as not helpful.",
    );
  }

  function handleEdit(message: ConversationMessage, branchId: string) {
    const stored = branches
      .find((branch) => branch.id === branchId)
      ?.messages.find((item) => item.id === message.id);
    if (!stored) return;
    setEditingId(stored.id);
    setEditValue(stored.text);
  }

  function handleEditSave(message: ConversationMessage, branchId: string) {
    if (!editValue.trim()) return;
    updateMessage(branchId, message.id, (stored) => ({
      ...stored,
      text: editValue.trim(),
    }));
    setEditingId(null);
    setEditValue("");
    setStatus("Message updated.");
  }

  function handleBranch(message: ConversationMessage, branchId: string) {
    const source = branches.find((branch) => branch.id === branchId);
    if (!source) return;
    const index = source.messages.findIndex((item) => item.id === message.id);
    if (index < 0) return;
    const id = `branch-${branches.length + 1}`;
    const next: StoredChatBranch = {
      id,
      label: `Branch ${branches.length + 1}`,
      messages: source.messages
        .slice(0, index + 1)
        .map((item) => ({ ...item })),
    };
    setBranches((previous) => [...previous, next]);
    setActiveBranch(id);
    setStatus(`Created ${next.label}.`);
  }

  const viewBranches: ConversationBranch[] = useMemo(
    () =>
      branches.map((branch) => ({
        id: branch.id,
        label: branch.label,
        messages: branch.messages.map((message) => {
          const isFix = message.variant === "fix";
          const editing = editingId === message.id;
          return {
            id: message.id,
            role: message.role,
            author: message.author,
            time: message.time,
            content:
              message.role === "assistant" ? (
                <Markdown source={message.text} />
              ) : (
                message.text
              ),
            regenerated: message.regenerated,
            feedback: message.feedback ?? null,
            copied: copiedId === message.id,
            editing,
            editValue: editing ? editValue : undefined,
            tools: isFix ? (
              <div className="tpl-tool-stack">
                <ToolCall
                  name="read_file"
                  summary="config/runner.yaml"
                  status="done"
                  input={'{"path":"config/runner.yaml"}'}
                  result="timeout_ms: 1200"
                />
                <ToolCall
                  name="search_logs"
                  summary="run #4812"
                  status="done"
                  input={'{"run":"4812","step":"fetch_invoices"}'}
                  result="fetch_invoices timed out after 1200 ms"
                />
              </div>
            ) : undefined,
            approval: isFix ? (
              <ToolApproval
                title="Apply runner timeout fix?"
                detail="Edit config/runner.yaml · timeout_ms 1200 → 4000"
                status={approval}
                onApprove={handleApprove}
                onDeny={handleDeny}
                approvedText="Fix approved · ready to deploy"
                deniedText="Change denied · no files modified"
              />
            ) : undefined,
          };
        }),
      })),
    [branches, approval, copiedId, editingId, editValue],
  );

  return (
    <WorkspaceShell
      active="chat"
      workspaceId={workspaceId}
      workspaceName={workspaceName}
      onWorkspaceChange={onWorkspaceChange}
      onOpenTemplate={onOpenTemplate}
    >
      <div className="tpl-chat">
        <div className="tpl-chat-top">
          <div>
            <h2>Runner timeout fix</h2>
            <Text variant="muted">
              {workspaceName} · synthetic conversation · edits stay local
            </Text>
          </div>
          <Badge tone="success">
            <span className="tpl-live-dot" aria-hidden="true" />
            Agent online
          </Badge>
        </div>

        <Conversation
          title="Agent thread"
          icon={<MessageSquare size={15} aria-hidden />}
          badge={<Badge tone="info">Nexus</Badge>}
          branches={viewBranches}
          activeBranch={activeBranch}
          onBranchChange={(id) => {
            setActiveBranch(id);
            setEditingId(null);
          }}
          onCopy={handleCopy}
          onRetry={handleRetry}
          onFeedback={handleFeedback}
          onEdit={handleEdit}
          onEditChange={(_message, value) => setEditValue(value)}
          onEditSave={handleEditSave}
          onEditCancel={() => {
            setEditingId(null);
            setEditValue("");
          }}
          onBranch={handleBranch}
          status={status}
        />

        <ConversationComposer
          variant="agent"
          value={draft}
          onChange={setDraft}
          onSend={send}
          onStop={stop}
          streaming={busy}
          label="Message Nexus"
          placeholder="Ask Nexus to inspect, edit or explain…"
          models={CHAT_MODELS}
          model={model}
          onModelChange={setModel}
          contexts={CHAT_CONTEXTS}
          onContextSelect={(item) => setStatus(`Added context: ${item.label}.`)}
          attachments={attachments}
          onAttach={(files) =>
            setAttachments((previous) => [
              ...previous,
              ...files.map((file, index) => ({
                id: `att-${Date.now()}-${index}`,
                name: file.name,
                size: file.size,
                kind: file.type.startsWith("image/")
                  ? ("image" as const)
                  : ("file" as const),
              })),
            ])
          }
          onRemoveAttachment={(id) =>
            setAttachments((previous) =>
              previous.filter((file) => file.id !== id),
            )
          }
          accept=".txt,.md,.json,.yaml,.yml,.log,.png"
          toolGroups={CHAT_TOOL_GROUPS}
          tools={enabledTools}
          onToolsChange={setEnabledTools}
          toolsNote="Applies to the next message. Preview only."
          permission={permission}
          onPermissionChange={setPermission}
        />
      </div>
    </WorkspaceShell>
  );
}

/* ------------------------------- Resources -------------------------------- */

type ResourceKind = "Agent" | "Dataset" | "Server" | "Webhook";
type ResourceStatus = "Active" | "Paused" | "Draft" | "Error";

interface Resource {
  id: string;
  name: string;
  kind: ResourceKind;
  owner: string;
  status: ResourceStatus;
  updated: string;
}

interface ResourceDraft {
  name: string;
  kind: ResourceKind;
  owner: string;
  status: ResourceStatus;
}

const resourceTone = {
  Active: "success",
  Paused: "warning",
  Draft: "neutral",
  Error: "danger",
} as const;

const kindOptions: SelectOption<ResourceKind>[] = [
  { value: "Agent", label: "Agent" },
  { value: "Dataset", label: "Dataset" },
  { value: "Server", label: "Server" },
  { value: "Webhook", label: "Webhook" },
];

const resourceStatusOptions: SelectOption<ResourceStatus>[] = [
  { value: "Active", label: "Active" },
  { value: "Paused", label: "Paused" },
  { value: "Draft", label: "Draft" },
  { value: "Error", label: "Error" },
];

const initialResources: Resource[] = [
  {
    id: "res-1",
    name: "Northstar Support Agent",
    kind: "Agent",
    owner: "Naledi Mokoena",
    status: "Active",
    updated: "2 min ago",
  },
  {
    id: "res-2",
    name: "QA Regression Dataset",
    kind: "Dataset",
    owner: "Maya Chen",
    status: "Active",
    updated: "18 min ago",
  },
  {
    id: "res-3",
    name: "Local Inference Server",
    kind: "Server",
    owner: "Jonas Weber",
    status: "Active",
    updated: "32 min ago",
  },
  {
    id: "res-4",
    name: "Release Notes Crawler",
    kind: "Agent",
    owner: "Thabo Dlamini",
    status: "Paused",
    updated: "1 hr ago",
  },
  {
    id: "res-5",
    name: "Deploy Webhook",
    kind: "Webhook",
    owner: "Lerato Ndlovu",
    status: "Error",
    updated: "Yesterday",
  },
  {
    id: "res-6",
    name: "Pricing Policy Index",
    kind: "Dataset",
    owner: "Alex Mokoena",
    status: "Draft",
    updated: "2 days ago",
  },
];

const statusFilters: Array<"All" | ResourceStatus> = [
  "All",
  "Active",
  "Paused",
  "Draft",
  "Error",
];

function statusAction(status: ResourceStatus) {
  if (status === "Active") return { label: "Pause", next: "Paused" as const };
  if (status === "Paused") return { label: "Resume", next: "Active" as const };
  if (status === "Draft") return { label: "Publish", next: "Active" as const };
  return { label: "Retry", next: "Active" as const };
}

function ResourceTemplate({
  workspaceId,
  workspaceName,
  onWorkspaceChange,
  onOpenTemplate,
}: TemplateProps) {
  const [resources, setResources] = useState<Resource[]>(() =>
    initialResources.map((resource) => ({ ...resource })),
  );
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"All" | ResourceStatus>("All");
  const [sort, setSort] = useState<Sort>();
  const [notice, setNotice] = useState<{
    tone: "success" | "info" | "warning";
    text: string;
  } | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ResourceDraft>({
    name: "",
    kind: "Agent",
    owner: "Alex Mokoena",
    status: "Draft",
  });
  const [formErrors, setFormErrors] = useState<{
    name?: string;
    owner?: string;
  }>({});

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    let rows = resources.filter(
      (resource) =>
        (filter === "All" || resource.status === filter) &&
        `${resource.name} ${resource.kind} ${resource.owner}`
          .toLowerCase()
          .includes(needle),
    );
    if (sort) {
      rows = [...rows].sort((a, b) => {
        let compared = 0;
        if (
          sort.key === "name" ||
          sort.key === "kind" ||
          sort.key === "owner" ||
          sort.key === "status"
        ) {
          compared = String(a[sort.key]).localeCompare(
            String(b[sort.key]),
            "en",
            {
              numeric: true,
            },
          );
        }
        return sort.direction === "asc" ? compared : -compared;
      });
    }
    return rows;
  }, [resources, query, filter, sort]);

  const activeCount = resources.filter(
    (resource) => resource.status === "Active",
  ).length;
  const attentionCount = resources.filter(
    (resource) => resource.status === "Error" || resource.status === "Paused",
  ).length;

  function openAdd() {
    setEditingId(null);
    setForm({
      name: "",
      kind: "Agent",
      owner: "Alex Mokoena",
      status: "Draft",
    });
    setFormErrors({});
    setModalOpen(true);
  }

  function openEdit(resource: Resource) {
    setEditingId(resource.id);
    setForm({
      name: resource.name,
      kind: resource.kind,
      owner: resource.owner,
      status: resource.status,
    });
    setFormErrors({});
    setModalOpen(true);
  }

  function saveResource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: { name?: string; owner?: string } = {};
    if (!form.name.trim()) next.name = "Enter a resource name.";
    if (!form.owner.trim()) next.owner = "Enter an owner.";
    setFormErrors(next);
    if (Object.values(next).some(Boolean)) return;
    const clean: ResourceDraft = {
      ...form,
      name: form.name.trim(),
      owner: form.owner.trim(),
    };
    if (editingId) {
      setResources((previous) =>
        previous.map((resource) =>
          resource.id === editingId
            ? { ...resource, ...clean, updated: "Just now" }
            : resource,
        ),
      );
      setNotice({ tone: "success", text: `Updated ${clean.name}.` });
    } else {
      setResources((previous) => [
        {
          id: `res-${Date.now()}`,
          ...clean,
          updated: "Just now",
        },
        ...previous,
      ]);
      setNotice({ tone: "success", text: `Created ${clean.name}.` });
    }
    setModalOpen(false);
  }

  function toggleStatus(resource: Resource) {
    const action = statusAction(resource.status);
    setResources((previous) =>
      previous.map((item) =>
        item.id === resource.id
          ? { ...item, status: action.next, updated: "Just now" }
          : item,
      ),
    );
    setNotice({
      tone: "info",
      text: `${resource.name} is now ${action.next.toLowerCase()}.`,
    });
  }

  const columns: Column<Resource>[] = [
    {
      key: "name",
      label: "Name",
      sortable: true,
      cell: (resource) => <span className="tpl-res-name">{resource.name}</span>,
    },
    {
      key: "kind",
      label: "Kind",
      sortable: true,
      cell: (resource) => <span className="tpl-kind">{resource.kind}</span>,
    },
    {
      key: "owner",
      label: "Owner",
      sortable: true,
      cell: (resource) => (
        <span className="tpl-owner">
          <Avatar name={resource.owner} size="xs" tone="neutral" />
          {resource.owner}
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      sortable: true,
      cell: (resource) => (
        <Badge tone={resourceTone[resource.status]}>{resource.status}</Badge>
      ),
    },
    {
      key: "updated",
      label: "Updated",
      cell: (resource) => (
        <Text variant="muted" className="tpl-updated">
          {resource.updated}
        </Text>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      cell: (resource) => {
        const action = statusAction(resource.status);
        return (
          <div className="tpl-row-actions">
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Edit ${resource.name}`}
              onClick={() => openEdit(resource)}
            >
              <Pencil size={13} aria-hidden />
              Edit
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label={`${action.label} ${resource.name}`}
              onClick={() => toggleStatus(resource)}
            >
              {action.label}
            </Button>
          </div>
        );
      },
    },
  ];

  const hasFilters = Boolean(query.trim()) || filter !== "All";

  return (
    <WorkspaceShell
      active="resources"
      workspaceId={workspaceId}
      workspaceName={workspaceName}
      onWorkspaceChange={onWorkspaceChange}
      onOpenTemplate={onOpenTemplate}
      actions={
        <Button size="sm" variant="primary" onClick={openAdd}>
          <Plus size={14} aria-hidden />
          Add resource
        </Button>
      }
    >
      <div className="tpl-content-stack">
        <div className="tpl-page-head">
          <div>
            <h2>Resources</h2>
            <p className="tpl-muted">
              Agents, datasets, servers and webhooks in {workspaceName}.
            </p>
          </div>
          <div className="tpl-res-stats">
            <Badge tone="success">{activeCount} active</Badge>
            <Badge tone={attentionCount ? "warning" : "neutral"}>
              {attentionCount} need attention
            </Badge>
          </div>
        </div>

        {notice ? (
          <Callout tone={notice.tone} role="status">
            {notice.text}
          </Callout>
        ) : null}

        <Card className="tpl-table-card">
          <div className="tpl-table-toolbar">
            <div className="tpl-search-wrap">
              <Search size={14} aria-hidden />
              <Input
                type="search"
                aria-label="Search resources"
                placeholder="Search resources…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <div
              className="tpl-filter-group"
              role="group"
              aria-label="Filter by status"
            >
              {statusFilters.map((status) => (
                <Button
                  key={status}
                  size="sm"
                  variant="ghost"
                  aria-pressed={filter === status}
                  onClick={() => setFilter(status)}
                >
                  {status}
                </Button>
              ))}
            </div>
          </div>
          <DataTable
            label="Resources"
            rows={visible}
            rowKey={(resource) => resource.id}
            sort={sort}
            onSort={setSort}
            columns={columns}
            empty="No resources match these filters."
          />
          <div className="tpl-table-foot">
            <Text variant="muted">
              Showing {visible.length} of {resources.length} resources ·
              synthetic data
            </Text>
            {hasFilters ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setQuery("");
                  setFilter("All");
                }}
              >
                Clear filters
              </Button>
            ) : null}
          </div>
        </Card>

        <Modal
          open={modalOpen}
          title={editingId ? "Edit resource" : "Add resource"}
          onClose={() => setModalOpen(false)}
        >
          <form className="tpl-form" noValidate onSubmit={saveResource}>
            <TextField
              data-autofocus
              label="Resource name"
              value={form.name}
              error={formErrors.name}
              onChange={(event) => {
                setForm((previous) => ({
                  ...previous,
                  name: event.target.value,
                }));
                setFormErrors((previous) => ({ ...previous, name: undefined }));
              }}
            />
            <div className="tpl-form-grid">
              <Select<ResourceKind>
                label="Kind"
                value={form.kind}
                options={kindOptions}
                onChange={(next) =>
                  setForm((previous) => ({ ...previous, kind: next }))
                }
              />
              <Select<ResourceStatus>
                label="Status"
                value={form.status}
                options={resourceStatusOptions}
                onChange={(next) =>
                  setForm((previous) => ({ ...previous, status: next }))
                }
              />
            </div>
            <TextField
              label="Owner"
              value={form.owner}
              error={formErrors.owner}
              onChange={(event) => {
                setForm((previous) => ({
                  ...previous,
                  owner: event.target.value,
                }));
                setFormErrors((previous) => ({
                  ...previous,
                  owner: undefined,
                }));
              }}
            />
            <div className="tpl-modal-actions">
              <Button onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary">
                {editingId ? "Save changes" : "Create resource"}
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    </WorkspaceShell>
  );
}

/* -------------------------------- Analytics ------------------------------- */

type AnalyticsMetric = "sessions" | "runs" | "deploys";

const ANALYTICS_SERIES: Record<AnalyticsMetric, number[]> = {
  sessions: [
    1180, 1240, 1195, 1310, 1420, 1385, 1260, 1490, 1560, 1515, 1620, 1710,
    1665, 1580, 1745, 1830, 1790, 1910, 2040, 1965, 1880, 2010, 2130, 2240,
    2175, 2310, 2420, 2360,
  ],
  runs: [
    310, 342, 328, 365, 401, 380, 352, 415, 442, 430, 468, 492, 470, 451, 503,
    529, 518, 554, 592, 571, 548, 579, 615, 648, 629, 671, 704, 689,
  ],
  deploys: [
    8, 10, 9, 12, 11, 10, 9, 13, 15, 14, 16, 18, 15, 14, 17, 19, 18, 21, 24, 22,
    20, 23, 26, 28, 25, 27, 30, 29,
  ],
};

const analyticsMeta: Record<
  AnalyticsMetric,
  { label: string; title: string; unit: string; metricLabel: string }
> = {
  sessions: {
    label: "Sessions",
    title: "Sessions trend",
    unit: "sessions",
    metricLabel: "Total sessions",
  },
  runs: {
    label: "Agent runs",
    title: "Agent runs trend",
    unit: "runs",
    metricLabel: "Total runs",
  },
  deploys: {
    label: "Deployments",
    title: "Deployments trend",
    unit: "deployments",
    metricLabel: "Total deployments",
  },
};

const metricOptions: SelectOption<AnalyticsMetric>[] = (
  Object.keys(analyticsMeta) as AnalyticsMetric[]
).map((key) => ({ value: key, label: analyticsMeta[key].label }));

const weekdayRuns: ChartDatum[] = [
  { label: "Mon", value: 365 },
  { label: "Tue", value: 255 },
  { label: "Wed", value: 298 },
  { label: "Thu", value: 331 },
  { label: "Fri", value: 344 },
  { label: "Sat", value: 189 },
  { label: "Sun", value: 401 },
];

const deploymentTimeline: TimelineItem[] = [
  {
    id: "dep-1",
    title: "Deployed nexus-api v2.4.1",
    description: "Preview checks passed · 18 checks",
    time: "2 min ago",
    dateTime: "2026-12-21T14:32:00Z",
    tone: "success",
  },
  {
    id: "dep-2",
    title: "Paused deploy webhook",
    description: "Rate limit reached for synthetic target",
    time: "1 hr ago",
    dateTime: "2026-12-21T13:18:00Z",
    tone: "warning",
  },
  {
    id: "dep-3",
    title: "Updated tool policy",
    description: "Raised runner timeout to 4000 ms",
    time: "Yesterday",
    dateTime: "2026-12-20T16:05:00Z",
    tone: "info",
  },
];

const funnelRows = [
  { label: "Visited workspace", value: 4820, percent: 100 },
  { label: "Started a run", value: 2184, percent: 45 },
  { label: "Approved a tool", value: 1276, percent: 26 },
  { label: "Deployed", value: 612, percent: 13 },
];

function AnalyticsTemplate({
  workspaceId,
  workspaceName,
  onWorkspaceChange,
  onOpenTemplate,
}: TemplateProps) {
  const [range, setRange] = useState<RangeKey>("14");
  const [metric, setMetric] = useState<AnalyticsMetric>("sessions");
  const [reportTitle, setReportTitle] = useState("Workspace analytics");
  const [compare, setCompare] = useState(true);
  const days = Number(range);
  const meta = analyticsMeta[metric];
  const data = seriesFor(ANALYTICS_SERIES[metric], days);
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const totalText = total.toLocaleString("en-US");
  const scale = days / 14;

  return (
    <WorkspaceShell
      active="analytics"
      workspaceId={workspaceId}
      workspaceName={workspaceName}
      onWorkspaceChange={onWorkspaceChange}
      onOpenTemplate={onOpenTemplate}
    >
      <div className="tpl-content-stack">
        <div className="tpl-page-head">
          <div>
            <h2>{reportTitle.trim() || "Untitled report"}</h2>
            <p className="tpl-muted">
              {workspaceName} · synthetic telemetry · updated just now
            </p>
          </div>
          <Badge tone="info">
            <span className="tpl-live-dot" aria-hidden="true" />
            Live preview
          </Badge>
        </div>

        <Card className="tpl-analytics-controls">
          <label className="tpl-inline-field">
            <span>Report title</span>
            <Input
              value={reportTitle}
              placeholder="Report title"
              onChange={(event) => setReportTitle(event.target.value)}
            />
          </label>
          <div className="tpl-inline-controls">
            <Select<RangeKey>
              label="Date range"
              size="sm"
              value={range}
              options={rangeOptions}
              onChange={(next) => setRange(next)}
            />
            <Select<AnalyticsMetric>
              label="Metric"
              size="sm"
              value={metric}
              options={metricOptions}
              onChange={(next) => setMetric(next)}
            />
            <Switch
              label="Compare period"
              checked={compare}
              onChange={(event) => setCompare(event.target.checked)}
            />
          </div>
        </Card>

        <div className="tpl-metric-grid">
          <Metric
            label={meta.metricLabel}
            value={totalText}
            delta={{
              value: "+12.4%",
              direction: "up",
              label: compare ? "vs previous period" : "this period",
            }}
            sparkline={{
              data: data.map((item) => item.value),
              tone: "accent",
            }}
          />
          <Metric
            label="Activation rate"
            value="42.8"
            unit="%"
            delta={{ value: "+2.1 pts", direction: "up", label: "vs target" }}
            sparkline={{
              data: [38, 39, 40, 39, 41, 42, 41, 43, 42.8],
              tone: "success",
            }}
          />
          <Metric
            label="Median run time"
            value="1.8"
            unit="s"
            delta={{
              value: "-0.3 s",
              direction: "down",
              tone: "success",
              label: "faster",
            }}
            sparkline={{
              data: [2.4, 2.3, 2.2, 2.1, 2.0, 2.0, 1.9, 1.9, 1.8],
              tone: "info",
            }}
          />
          <Metric
            label="Error rate"
            value="0.42"
            unit="%"
            delta={{
              value: "-0.08 pts",
              direction: "down",
              tone: "success",
              label: "lower",
            }}
            footer={<Text variant="muted">Within 1% guardrail</Text>}
          />
        </div>

        <div className="tpl-dash-grid">
          <LineChart
            area
            title={meta.title}
            description={`Last ${days} days · ${
              compare ? "compared with previous period" : "current period only"
            }`}
            label={meta.title}
            unit={meta.unit}
            height={210}
            data={data}
            actions={
              <Badge>
                {totalText} {meta.unit}
              </Badge>
            }
          />

          <Card className="tpl-funnel-card">
            <div className="tpl-card-head">
              <div>
                <h3>Activation funnel</h3>
                <Text variant="muted">Last {days} days · synthetic cohort</Text>
              </div>
              <Badge tone="success">+2.1 pts</Badge>
            </div>
            <div className="tpl-funnel">
              {funnelRows.map((row) => (
                <div className="tpl-funnel-row" key={row.label}>
                  <div className="tpl-funnel-head">
                    <span>{row.label}</span>
                    <strong>
                      {Math.round(row.value * scale).toLocaleString("en-US")}
                    </strong>
                  </div>
                  <Progress
                    label={row.label}
                    value={row.percent}
                    hideLabel
                    size="sm"
                  />
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="tpl-two-col">
          <BarChart
            title="Runs by weekday"
            description="Synthetic weekly distribution"
            label="Runs by weekday"
            unit="runs"
            height={168}
            data={weekdayRuns}
          />
          <Timeline
            title="Recent deployments"
            description="Release activity across the workspace"
            items={deploymentTimeline}
          />
        </div>
      </div>
    </WorkspaceShell>
  );
}

/* --------------------------------- Page ----------------------------------- */

function TemplateBody({ id, ...props }: TemplateProps & { id: TemplateId }) {
  if (id === "auth") return <AuthTemplate product={props.product} />;
  if (id === "dashboard") return <DashboardTemplate {...props} />;
  if (id === "settings") return <SettingsTemplate {...props} />;
  if (id === "chat") return <ChatTemplate {...props} />;
  if (id === "resources") return <ResourceTemplate {...props} />;
  return <AnalyticsTemplate {...props} />;
}

export function TemplatesPage() {
  const [active, setActive] = useState<TemplateId>("dashboard");
  const [preview, setPreview] = useState<PreviewState>(defaultPreview);
  const [workspaceId, setWorkspaceId] = useState("northstar");
  const workspace =
    workspaces.find((item) => item.id === workspaceId) ?? workspaces[0];

  const templateTabs = templates.map((template) => {
    const Icon = template.icon;
    const url =
      template.id === "auth"
        ? `${preview.product}.example/sign-in`
        : `${preview.product}.example/${template.path}`;
    return {
      id: template.id,
      label: (
        <span className="tpl-tab-label">
          <Icon size={15} aria-hidden />
          {template.name}
        </span>
      ),
      content: (
        <div className="tpl-panel" data-template={template.id}>
          <div className="tpl-panel-lead">
            <div className="tpl-panel-heading">
              <h2>{template.name}</h2>
              <Text variant="muted">{template.description}</Text>
            </div>
            <div className="tpl-tags">
              {template.tags.map((tag) => (
                <Badge key={tag}>{tag}</Badge>
              ))}
            </div>
          </div>

          <div className="tpl-stage" data-viewport={preview.viewport}>
            <div className="tpl-viewport">
              <div
                className="tpl-frame"
                data-viewport={preview.viewport}
                data-motion={preview.motion}
                data-template={template.id}
              >
                <div className="tpl-chrome" aria-hidden="true">
                  <span className="tpl-chrome-dots">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span className="tpl-chrome-url">{url}</span>
                  <span className="tpl-chrome-tag">{preview.viewport}</span>
                </div>
                <DesignProvider
                  mode={preview.mode}
                  accent={preview.product}
                  density={preview.density}
                  uiSize={14}
                  contentSize={15}
                  codeSize={13}
                  className="tpl-provider"
                >
                  <TemplateBody
                    id={template.id}
                    product={preview.product}
                    workspaceId={workspaceId}
                    workspaceName={workspace.name}
                    onWorkspaceChange={setWorkspaceId}
                    onOpenTemplate={setActive}
                  />
                </DesignProvider>
              </div>
            </div>
          </div>
        </div>
      ),
    };
  });

  return (
    <div className="tpl-page" data-motion={preview.motion}>
      <div className="tpl-lead">
        <div className="tpl-lead-copy">
          <h2>Realistic pages, assembled from public exports</h2>
          <Text variant="muted">
            Six editable templates built with the shared package and synthetic
            data. Change the product, density, appearance, motion or viewport
            and keep editing — every field, table, chart and conversation is
            live.
          </Text>
        </div>
        <div className="tpl-lead-badges">
          <Badge tone="success">Synthetic data</Badge>
          <Badge>Works offline</Badge>
          <Badge tone="info">6 templates</Badge>
        </div>
      </div>

      <PreviewControls
        value={preview}
        onChange={setPreview}
        onReset={() => {
          setPreview(defaultPreview);
          setWorkspaceId("northstar");
        }}
      />

      <Tabs
        label="Page template"
        className="tpl-tabs"
        value={active}
        onChange={(id) => setActive(id as TemplateId)}
        items={templateTabs}
      />
    </div>
  );
}

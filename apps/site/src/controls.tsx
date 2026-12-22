import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Avatar,
  AvatarGroup,
  Badge,
  Button,
  Callout,
  Card,
  Checkbox,
  Combobox,
  Count,
  EmptyState,
  ErrorState,
  PermissionDenied,
  Presence,
  Progress,
  Radio,
  RadioGroup,
  Select,
  type SelectOption,
  Skeleton,
  Spinner,
  Status,
  Text,
  Toast,
  ToastRegion,
  useToasts,
  type AvatarPerson,
  type ComboboxOption,
  type ToastTone,
} from "@kasitek-labs/design";
import {
  FolderKanban,
  Plus,
  RefreshCw,
  Search,
  SendHorizontal,
  X,
} from "@kasitek-labs/design/icons";
import type { ComponentSpec } from "./components/DocParts";

const grid = {
  display: "grid",
  gap: "12px",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 13em), 1fr))",
  alignItems: "start",
} as const;

const eyebrow = {
  color: "var(--kt-muted)",
  fontFamily: "var(--kt-mono)",
  fontSize: "var(--kt-caption)",
  letterSpacing: "0.06em",
  textTransform: "uppercase",
} as const;

function LiveStatus({ message }: { message: string }) {
  return (
    <span
      role="status"
      aria-live="polite"
      className="kt-muted"
      style={{
        display: "block",
        minHeight: "1.5em",
        fontSize: "var(--kt-sm)",
        lineHeight: 1.5,
        overflowWrap: "anywhere",
      }}
    >
      {message}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Avatar, AvatarGroup, Presence                                              */
/* -------------------------------------------------------------------------- */

const members: AvatarPerson[] = [
  { name: "Enoch Chirima", tone: "p1" },
  { name: "Thandi Moyo", tone: "p2" },
  { name: "Alex Kim", tone: "p3" },
  { name: "Jamie Chen", tone: "p4" },
  { name: "Lerato Ndlovu", tone: "p1" },
  { name: "Sam Patel", tone: "p3" },
];

const portrait =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="#d5e9ff"/><circle cx="20" cy="15" r="7" fill="#235792"/><path d="M6 38c2-9 9-13 14-13s12 4 14 13" fill="#235792"/></svg>',
  );

function AvatarDemo() {
  return (
    <div className="stack">
      <Card className="stack-tight">
        <h2>Initials, images and sizes</h2>
        <div className="row start">
          <Avatar name="Enoch Chirima" tone="p1" size="xs" />
          <Avatar name="Thandi Moyo" tone="p2" size="sm" />
          <Avatar name="Alex Kim" tone="p3" />
          <Avatar name="Jamie Chen" tone="p4" size="lg" />
          <Avatar name="Lerato Ndlovu" tone="p1" size="xl" />
          <Avatar
            initials="?"
            tone="neutral"
            size="lg"
            aria-label="Unassigned"
          />
          <Avatar name="Sam Patel" src={portrait} size="lg" />
        </div>
      </Card>
      <Card className="stack-tight">
        <h2>Groups with overflow</h2>
        <div className="row start">
          <AvatarGroup people={members} max={4} />
          <AvatarGroup people={members} max={2} size="sm" />
        </div>
      </Card>
      <Card className="stack-tight">
        <h2>Presence</h2>
        <div className="row start">
          <Presence status="online" label="Online">
            <Avatar name="Enoch Chirima" tone="p1" size="lg" />
          </Presence>
          <Presence status="away" label="Away">
            <Avatar name="Alex Kim" tone="p3" size="lg" />
          </Presence>
          <Presence status="offline" label="Offline">
            <Avatar name="Jamie Chen" tone="p4" size="lg" />
          </Presence>
        </div>
      </Card>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Status, Count                                                              */
/* -------------------------------------------------------------------------- */

function StatusDemo() {
  return (
    <div className="stack">
      <Card className="stack-tight">
        <h2>Status tones</h2>
        <div className="row start">
          <Status tone="active">Active</Status>
          <Status tone="paused">Paused</Status>
          <Status tone="draft">Draft</Status>
          <Status tone="archived">Archived</Status>
          <Status tone="danger">Failed</Status>
          <Status tone="info" pulse>
            Syncing
          </Status>
          <Status tone="accent">Preview</Status>
        </div>
        <div className="row start">
          <Status tone="active" pill>
            Active
          </Status>
          <Status tone="paused" pill>
            Paused
          </Status>
          <Status tone="draft" pill>
            Draft
          </Status>
          <Status tone="danger" pill>
            Failed
          </Status>
          <Status tone="info" pill pulse>
            Syncing
          </Status>
        </div>
      </Card>
      <Card className="stack-tight">
        <h2>Counts</h2>
        <div className="row start">
          <Count value={12} label="12 unread notifications" />
          <Count value={128} max={99} tone="danger" label="99+ failed runs" />
          <Count value={4} tone="accent" />
          <Count value={8} tone="success" />
          <Count value={5} tone="warning" />
          <Count value={2} tone="info" />
        </div>
        <div className="row start">
          <Button size="sm" variant="ghost">
            Inbox
            <Count value={12} tone="accent" label="12 unread messages" />
          </Button>
          <Status tone="active" pill>
            Healthy
          </Status>
        </div>
      </Card>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Checkbox, Radio, RadioGroup                                                */
/* -------------------------------------------------------------------------- */

const digestItems = [
  {
    value: "activity",
    label: "Project activity",
    description: "Status changes and new projects.",
  },
  {
    value: "deploys",
    label: "Deployment events",
    description: "Successful and failed production deploys.",
  },
  {
    value: "billing",
    label: "Billing summaries",
    description: "Monthly usage and invoices.",
  },
];

const visibilityCopy: Record<string, string> = {
  private: "Private projects stay limited to invited members.",
  workspace: "Workspace projects are visible to everyone in KasiTek Design.",
  public: "Anyone with the link can view this project read-only.",
};

function SelectionDemo() {
  const [selected, setSelected] = useState<string[]>(["activity", "deploys"]);
  const [visibility, setVisibility] = useState("private");
  const allChecked = selected.length === digestItems.length;
  const someChecked = selected.length > 0 && !allChecked;

  return (
    <div style={grid}>
      <Card className="stack-tight">
        <h2>Weekly digest</h2>
        <Checkbox
          label="Select all"
          checked={allChecked}
          indeterminate={someChecked}
          onChange={(event) =>
            setSelected(
              event.target.checked ? digestItems.map((item) => item.value) : [],
            )
          }
        />
        <div className="stack-xs" role="group" aria-label="Digest sections">
          {digestItems.map((item) => (
            <Checkbox
              key={item.value}
              label={item.label}
              description={item.description}
              checked={selected.includes(item.value)}
              onChange={(event) =>
                setSelected((previous) =>
                  event.target.checked
                    ? [...previous, item.value]
                    : previous.filter((value) => value !== item.value),
                )
              }
            />
          ))}
          <Checkbox
            label="Security alerts"
            description="Always on — managed by your workspace admin."
            checked
            disabled
            onChange={() => {}}
          />
        </div>
      </Card>
      <Card className="stack-tight">
        <h2>Project visibility</h2>
        <RadioGroup
          label="Default project visibility"
          value={visibility}
          onValueChange={setVisibility}
          variant="card"
        >
          <Radio
            value="private"
            label="Private"
            description="Only invited members can open this project."
          />
          <Radio
            value="workspace"
            label="Workspace"
            description="Anyone in KasiTek Design can view and comment."
          />
          <Radio
            value="public"
            label="Public link"
            description="Anyone with the link can view read-only."
          />
        </RadioGroup>
        <LiveStatus message={visibilityCopy[visibility] ?? ""} />
      </Card>
      <Card className="stack-tight">
        <h2>Plain group</h2>
        <RadioGroup
          label="Notification frequency"
          defaultValue="daily"
          hint="Applies to workspace activity."
        >
          <Radio value="instant" label="Instant" />
          <Radio value="daily" label="Daily digest" />
          <Radio value="weekly" label="Weekly summary" />
        </RadioGroup>
      </Card>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Combobox                                                                   */
/* -------------------------------------------------------------------------- */

const modelOptions: ComboboxOption[] = [
  {
    value: "nexus",
    label: "Nexus",
    description: "Agent workflows",
    group: "KasiTek",
    keywords: "agent reasoning",
  },
  {
    value: "spectra",
    label: "Spectra",
    description: "Regression analysis",
    group: "KasiTek",
    keywords: "analytics data",
  },
  {
    value: "ripple",
    label: "Ripple",
    description: "Campaign drafts",
    group: "Preview",
    keywords: "marketing content",
  },
  {
    value: "vessel",
    label: "Vessel",
    description: "Docs and knowledge",
    group: "Preview",
    keywords: "documentation wiki",
  },
  {
    value: "legacy",
    label: "Legacy console",
    description: "Read-only archive",
    group: "Preview",
    disabled: true,
  },
];

function ComboboxDemo() {
  const [model, setModel] = useState<string | null>("nexus");
  const [status, setStatus] = useState("Selected Nexus · Agent workflows.");

  return (
    <Card className="stack-tight">
      <h2>Search models</h2>
      <div style={{ maxWidth: "24em", minWidth: 0 }}>
        <Combobox
          label="Model"
          name="model"
          options={modelOptions}
          value={model}
          onChange={(value, option) => {
            setModel(value);
            setStatus(
              `Selected ${option.label} · ${option.description ?? "Available"}.`,
            );
          }}
          placeholder="Search models…"
          emptyMessage="No models match."
        />
      </div>
      <LiveStatus message={status} />
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/* Select                                                                     */
/* -------------------------------------------------------------------------- */

const roleChoices: SelectOption<"viewer" | "editor" | "admin">[] = [
  {
    value: "viewer",
    label: "Viewer",
    description: "Read-only access",
    group: "Workspace",
  },
  {
    value: "editor",
    label: "Editor",
    description: "Create and edit projects",
    group: "Workspace",
  },
  {
    value: "admin",
    label: "Admin",
    description: "Billing and members",
    group: "Workspace",
  },
];

function SelectDemo() {
  const [role, setRole] = useState<"viewer" | "editor" | "admin">("editor");
  const [status, setStatus] = useState(
    "Selected Editor · Create and edit projects.",
  );

  return (
    <div className="stack">
      <Card className="stack-tight">
        <h2>Workspace role</h2>
        <div style={{ maxWidth: "24em", minWidth: 0 }}>
          <Select
            label="Role"
            name="role"
            value={role}
            options={roleChoices}
            onChange={(value, option) => {
              setRole(value);
              setStatus(
                `Selected ${option.label} · ${option.description ?? "Available"}.`,
              );
            }}
          />
        </div>
        <LiveStatus message={status} />
      </Card>
      <Card className="stack-tight">
        <h2>Compact and disabled</h2>
        <div className="row start">
          <Select
            aria-label="Visibility"
            size="sm"
            defaultValue="workspace"
            options={[
              { value: "private", label: "Private" },
              { value: "workspace", label: "Workspace" },
              { value: "public", label: "Public link", disabled: true },
            ]}
          />
          <Select
            aria-label="Disabled select"
            size="sm"
            defaultValue="locked"
            disabled
            options={[{ value: "locked", label: "Locked by admin" }]}
          />
        </div>
      </Card>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Toast                                                                      */
/* -------------------------------------------------------------------------- */

function ToastDemo() {
  const { toasts, notify, dismiss } = useToasts();

  function trigger(tone: ToastTone, message: string, duration?: number) {
    notify({ tone, message, duration });
  }

  return (
    <div className="stack">
      <Card className="stack-tight">
        <h2>Trigger a toast</h2>
        <div className="row start">
          <Button onClick={() => trigger("neutral", "Workspace link copied.")}>
            Neutral
          </Button>
          <Button onClick={() => trigger("success", "Changes saved to Nexus.")}>
            Success
          </Button>
          <Button
            onClick={() => trigger("danger", "Deploy failed in production.")}
          >
            Error
          </Button>
          <Button
            onClick={() =>
              notify({
                message: "Project archived.",
                duration: 6000,
                action: {
                  label: "Undo",
                  onClick: () =>
                    notify({
                      tone: "success",
                      message: "Project restored.",
                    }),
                },
              })
            }
          >
            With action
          </Button>
          <Button
            onClick={() => trigger("loading", "Publishing changes…", 1800)}
          >
            Loading
          </Button>
          <Button
            onClick={() =>
              trigger("neutral", "Auto-dismiss in one second.", 1000)
            }
          >
            Timed
          </Button>
        </div>
      </Card>
      <Card className="stack-tight">
        <h2>Inline variants</h2>
        <div style={grid}>
          <Toast
            inline
            tone="neutral"
            message="Workspace link copied."
            duration={0}
          />
          <Toast
            inline
            tone="success"
            message="Changes saved to Nexus."
            duration={0}
          />
          <Toast
            inline
            tone="danger"
            message="Deploy failed in production."
            duration={0}
          />
          <Toast
            inline
            tone="neutral"
            message="Project archived."
            action={{ label: "Undo" }}
            duration={0}
          />
          <Toast
            inline
            tone="loading"
            message="Publishing changes…"
            duration={0}
          />
        </div>
      </Card>
      <ToastRegion toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Skeleton, Spinner, Progress                                                */
/* -------------------------------------------------------------------------- */

function LoadingDemo() {
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(true);
  const [progress, setProgress] = useState(40);
  const timer = useRef<number | undefined>(undefined);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  function reload() {
    if (timer.current) window.clearTimeout(timer.current);
    setBusy(true);
    setLoaded(false);
    timer.current = window.setTimeout(() => {
      setBusy(false);
      setLoaded(true);
    }, 1100);
  }

  return (
    <div className="stack">
      <Card className="stack-tight">
        <div className="row">
          <h2>Preview load</h2>
          <Button size="sm" loading={busy} onClick={reload}>
            {busy ? (
              "Loading…"
            ) : (
              <>
                <RefreshCw />
                <span>Reload preview</span>
              </>
            )}
          </Button>
        </div>
        <div role="status" aria-live="polite" aria-busy={busy || undefined}>
          <span className="visually-hidden">
            {busy ? "Loading preview" : "Preview ready"}
          </span>
          {!loaded ? (
            <Card className="stack-tight">
              <div className="row start">
                <Skeleton
                  variant="circle"
                  width="calc(var(--kt-ui) * 2.4)"
                  height="calc(var(--kt-ui) * 2.4)"
                />
                <div
                  style={{
                    display: "grid",
                    gap: "6px",
                    flex: 1,
                    minWidth: 0,
                  }}
                >
                  <Skeleton width="46%" height="calc(var(--kt-ui) * 0.72)" />
                  <Skeleton width="28%" height="calc(var(--kt-ui) * 0.57)" />
                </div>
              </div>
              <Skeleton />
              <Skeleton width="88%" />
              <Skeleton width="61%" />
              <div className="row start">
                <Skeleton
                  variant="rect"
                  width="6.5em"
                  height="calc(var(--kt-ui) * 2)"
                />
                <Skeleton
                  variant="rect"
                  width="5.2em"
                  height="calc(var(--kt-ui) * 2)"
                />
              </div>
            </Card>
          ) : (
            <Card className="stack-tight">
              <div className="row start">
                <span className="kt-empty-icon" style={{ margin: 0 }}>
                  <FolderKanban />
                </span>
                <div
                  style={{
                    display: "grid",
                    gap: "2px",
                    flex: 1,
                    minWidth: 0,
                  }}
                >
                  <strong style={{ fontSize: "var(--kt-sm)" }}>
                    Deploy preview ready
                  </strong>
                  <Text
                    variant="muted"
                    style={{ fontSize: "var(--kt-caption)" }}
                  >
                    preview-142 · built in 42s
                  </Text>
                </div>
                <Badge tone="success">Ready</Badge>
              </div>
            </Card>
          )}
        </div>
      </Card>
      <div style={grid}>
        <Card className="stack-tight">
          <h2>Spinners</h2>
          <div className="row start">
            <Spinner size="sm" />
            <Spinner size="md" />
            <Spinner size="lg" />
            <Spinner size="sm">Loading runs…</Spinner>
          </div>
        </Card>
        <Card className="stack-tight">
          <h2>Progress</h2>
          <Progress
            label="Indexing projects"
            value={progress}
            showValue
            tone={progress >= 100 ? "success" : "accent"}
          />
          <div className="row start">
            <Button
              size="sm"
              onClick={() => setProgress((value) => Math.min(100, value + 25))}
            >
              Advance
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setProgress(0)}>
              Reset
            </Button>
          </div>
          <Progress label="Syncing workspace" />
        </Card>
      </div>
      <Card className="stack-tight">
        <h2>Skeleton shapes</h2>
        <div style={grid}>
          <Card className="stack-tight">
            <span style={eyebrow}>Text lines</span>
            <Skeleton width="42%" height="calc(var(--kt-ui) * 0.79)" />
            <Skeleton />
            <Skeleton width="92%" />
            <Skeleton width="64%" />
          </Card>
          <Card className="stack-tight">
            <span style={eyebrow}>Card</span>
            <Skeleton
              variant="circle"
              width="calc(var(--kt-ui) * 2.15)"
              height="calc(var(--kt-ui) * 2.15)"
            />
            <Skeleton width="55%" height="calc(var(--kt-ui) * 0.72)" />
            <Skeleton />
            <Skeleton width="78%" />
          </Card>
          <Card className="stack-tight">
            <span style={eyebrow}>Table rows</span>
            {[38, 48, 32].map((width) => (
              <div className="row start" key={width}>
                <Skeleton
                  variant="circle"
                  width="calc(var(--kt-ui) * 1.71)"
                  height="calc(var(--kt-ui) * 1.71)"
                />
                <Skeleton width={`${width}%`} />
                <Skeleton width="18%" style={{ marginInlineStart: "auto" }} />
              </div>
            ))}
          </Card>
          <Card className="stack-tight">
            <span style={eyebrow}>Chart</span>
            <div
              aria-hidden="true"
              style={{
                display: "flex",
                alignItems: "flex-end",
                gap: "5px",
                height: "62px",
                paddingTop: "8px",
              }}
            >
              {[42, 64, 50, 78, 58, 88, 70, 96].map((height) => (
                <Skeleton
                  key={height}
                  variant="rect"
                  style={{
                    flex: 1,
                    width: "auto",
                    height: `${height}%`,
                    borderRadius: "3px 3px 1px 1px",
                  }}
                />
              ))}
            </div>
          </Card>
        </div>
      </Card>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Empty, Error, Permission states                                            */
/* -------------------------------------------------------------------------- */

function StatesDemo() {
  const [status, setStatus] = useState("");
  const [retrying, setRetrying] = useState(false);
  const [requested, setRequested] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  function retry() {
    if (retrying) return;
    setRetrying(true);
    setStatus("Retrying analytics…");
    timer.current = window.setTimeout(() => {
      setRetrying(false);
      setStatus("Analytics reloaded in preview.");
    }, 900);
  }

  return (
    <div className="stack">
      <div style={grid}>
        <Card>
          <EmptyState
            icon={<FolderKanban />}
            title="No projects yet"
            actions={
              <>
                <Button
                  variant="primary"
                  onClick={() =>
                    setStatus("Project creation opened in preview.")
                  }
                >
                  <Plus />
                  <span>Create project</span>
                </Button>
                <Button onClick={() => setStatus("Import started in preview.")}>
                  Import project
                </Button>
              </>
            }
          />
        </Card>
        <Card>
          <EmptyState
            tone="neutral"
            icon={<Search />}
            title={'No projects match "billing"'}
            actions={
              <Button onClick={() => setStatus("Filters cleared.")}>
                <X />
                <span>Clear filters</span>
              </Button>
            }
          />
        </Card>
      </div>
      <div style={grid}>
        <ErrorState
          title="Couldn't load analytics"
          description="The request timed out."
          actions={
            <>
              <Button variant="primary" loading={retrying} onClick={retry}>
                {retrying ? (
                  "Retrying…"
                ) : (
                  <>
                    <RefreshCw />
                    <span>Try again</span>
                  </>
                )}
              </Button>
              <Button
                variant="ghost"
                onClick={() => setStatus("Status page opened in preview.")}
              >
                View status
              </Button>
            </>
          }
        />
        <Card className="stack-tight">
          <Callout tone="danger">
            <div className="stack-tight">
              <strong>Import failed</strong>
              <Text variant="ui">
                Correct the status in row 12 and reupload the CSV.
              </Text>
              <div className="row start">
                <Button
                  size="sm"
                  onClick={() =>
                    setStatus("Choose a CSV to import in preview.")
                  }
                >
                  Choose file
                </Button>
              </div>
            </div>
          </Callout>
          <LiveStatus message={status} />
        </Card>
      </div>
      <PermissionDenied
        description="You need the Viewer role for Nexus · Production."
        actions={
          <>
            <Button
              variant="primary"
              disabled={requested}
              onClick={() => {
                setRequested(true);
                setStatus("Access request sent to workspace admins.");
              }}
            >
              <SendHorizontal />
              <span>{requested ? "Request sent" : "Request access"}</span>
            </Button>
            <Button
              onClick={() => setStatus("Returned to projects in preview.")}
            >
              Back to projects
            </Button>
          </>
        }
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Gallery previews and documentation specs                                   */
/* -------------------------------------------------------------------------- */

const previews = {
  avatar: [
    {
      name: "Avatar",
      group: "Display",
      keywords: "initials image sizes",
      example: (
        <div className="row start">
          <Avatar name="Enoch Chirima" tone="p1" size="sm" />
          <Avatar name="Thandi Moyo" tone="p2" />
          <Avatar name="Alex Kim" tone="p3" size="lg" />
          <Avatar initials="?" tone="neutral" size="lg" />
        </div>
      ),
    },
    {
      name: "Avatar group",
      group: "Display",
      keywords: "stack overflow members",
      example: <AvatarGroup people={members} max={4} />,
    },
    {
      name: "Presence",
      group: "Display",
      keywords: "online away offline status dot",
      example: (
        <div className="row start">
          <Presence status="online" label="Online">
            <Avatar name="Enoch Chirima" tone="p1" size="lg" />
          </Presence>
          <Presence status="away" label="Away">
            <Avatar name="Alex Kim" tone="p3" size="lg" />
          </Presence>
          <Presence status="offline" label="Offline">
            <Avatar name="Jamie Chen" tone="p4" size="lg" />
          </Presence>
        </div>
      ),
    },
  ],
  status: [
    {
      name: "Status",
      group: "Feedback",
      keywords: "dot pill pulse live",
      example: (
        <div className="row start">
          <Status tone="active">Active</Status>
          <Status tone="paused">Paused</Status>
          <Status tone="info" pill pulse>
            Syncing
          </Status>
        </div>
      ),
    },
    {
      name: "Count",
      group: "Feedback",
      keywords: "badge number unread",
      example: (
        <div className="row start">
          <Count value={12} label="12 unread notifications" />
          <Count value={128} max={99} tone="danger" label="99+ alerts" />
          <Count value={4} tone="accent" />
        </div>
      ),
    },
  ],
  selection: [
    {
      name: "Checkbox",
      group: "Forms",
      keywords: "mixed indeterminate select all",
      example: (
        <div className="stack-xs" style={{ width: "100%" }}>
          <Checkbox label="Select all" indeterminate />
          <Checkbox
            label="Project activity"
            description="Status changes and new projects."
            defaultChecked
          />
          <Checkbox
            label="Deployment events"
            description="Successful and failed deploys."
            defaultChecked
          />
        </div>
      ),
    },
    {
      name: "Radio",
      group: "Forms",
      keywords: "choice option",
      example: (
        <div className="stack-xs" style={{ width: "100%" }}>
          <Radio
            name="preview-visibility"
            value="private"
            label="Private"
            defaultChecked
          />
          <Radio
            name="preview-visibility"
            value="workspace"
            label="Workspace"
          />
          <Radio name="preview-visibility" value="public" label="Public link" />
        </div>
      ),
    },
    {
      name: "Radio group",
      group: "Forms",
      keywords: "fieldset card choice",
      example: (
        <div style={{ width: "100%" }}>
          <RadioGroup
            label="Default visibility"
            variant="card"
            defaultValue="private"
          >
            <Radio
              value="private"
              label="Private"
              description="Invited members only."
            />
            <Radio
              value="workspace"
              label="Workspace"
              description="Anyone in the workspace."
            />
          </RadioGroup>
        </div>
      ),
    },
  ],
  select: [
    {
      name: "Select",
      group: "Forms",
      keywords: "dropdown role listbox NativeSelect native",
      example: (
        <div style={{ width: "100%" }}>
          <Select label="Role" defaultValue="editor" options={roleChoices} />
        </div>
      ),
    },
  ],
  combobox: [
    {
      name: "Combobox",
      group: "Forms",
      keywords: "searchable select autocomplete listbox",
      example: (
        <div style={{ width: "100%" }}>
          <Combobox
            label="Model"
            options={modelOptions}
            value="nexus"
            onChange={() => {}}
            placeholder="Search models…"
          />
        </div>
      ),
    },
  ],
  toast: [
    {
      name: "Toast",
      group: "Feedback",
      keywords: "ToastRegion useToasts notification snackbar action undo",
      example: (
        <div style={{ width: "100%" }}>
          <Toast
            inline
            tone="success"
            message="Changes saved to Nexus."
            action={{ label: "Undo" }}
          />
        </div>
      ),
    },
  ],
  loading: [
    {
      name: "Skeleton",
      group: "Feedback",
      keywords: "placeholder shimmer loading",
      example: (
        <div className="stack-xs" style={{ width: "100%" }}>
          <div className="row start">
            <Skeleton
              variant="circle"
              width="calc(var(--kt-ui) * 2)"
              height="calc(var(--kt-ui) * 2)"
            />
            <Skeleton width="55%" />
          </div>
          <Skeleton />
          <Skeleton width="72%" />
        </div>
      ),
    },
    {
      name: "Spinner",
      group: "Feedback",
      keywords: "busy progress indicator",
      example: (
        <div className="row start">
          <Spinner size="sm" />
          <Spinner size="md" />
          <Spinner size="lg" />
          <Spinner size="sm">Loading runs…</Spinner>
        </div>
      ),
    },
    {
      name: "Progress",
      group: "Feedback",
      keywords: "bar meter indeterminate percent",
      example: (
        <div style={{ width: "100%", display: "grid", gap: "12px" }}>
          <Progress label="Uploading assets" value={62} showValue />
          <Progress label="Syncing workspace" />
        </div>
      ),
    },
  ],
  states: [
    {
      name: "Empty state",
      group: "Feedback",
      keywords: "zero first run no results",
      example: (
        <div style={{ width: "100%" }}>
          <EmptyState icon={<FolderKanban />} title="No projects yet" />
        </div>
      ),
    },
    {
      name: "Error state",
      group: "Feedback",
      keywords: "failure retry timeout",
      example: (
        <div style={{ width: "100%" }}>
          <ErrorState
            title="Couldn't load analytics"
            description="The request timed out."
          />
        </div>
      ),
    },
    {
      name: "Permission denied",
      group: "Feedback",
      keywords: "access role forbidden 403",
      example: (
        <div style={{ width: "100%" }}>
          <PermissionDenied description="You need the Viewer role for Nexus · Production." />
        </div>
      ),
    },
  ],
} satisfies Record<string, ComponentSpec["previews"]>;

export const controlsSpecs: ComponentSpec[] = [
  {
    id: "avatar",
    previews: previews.avatar,
    title: "Avatar, Group & Presence",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Initials and image avatars, overlapping groups with overflow and presence dots.",
    demo: AvatarDemo,
    props: [
      {
        name: "Avatar.name / initials / src",
        type: "string",
        defaultValue: "—",
        notes: "Name drives initials and label; src renders an image",
      },
      {
        name: "Avatar.size",
        type: "'xs' | 'sm' | 'md' | 'lg' | 'xl'",
        defaultValue: "'md'",
        notes: "Scales with --kt-ui",
      },
      {
        name: "Avatar.tone",
        type: "'accent' | 'p1'–'p4' | 'neutral'",
        defaultValue: "'accent'",
        notes: "Light and dark safe palette",
      },
      {
        name: "AvatarGroup.people",
        type: "readonly AvatarPerson[]",
        defaultValue: "—",
        notes: "Names plus optional initials, src and tone",
      },
      {
        name: "AvatarGroup.max",
        type: "number",
        defaultValue: "4",
        notes: "Remaining people collapse into +N",
      },
      {
        name: "AvatarGroup.label",
        type: "string",
        defaultValue: "generated",
        notes: "Lists names and overflow count",
      },
      {
        name: "Presence.status",
        type: "'online' | 'away' | 'offline'",
        defaultValue: "'online'",
        notes: "Dot colour plus text alternative",
      },
      {
        name: "Presence.label",
        type: "string | false",
        defaultValue: "status name",
        notes: "Override or hide the accessible label",
      },
    ],
    accessibility: [
      "Named avatars expose role='img' with the full name while initials stay hidden from assistive tech.",
      "AvatarGroup is a labelled group and the overflow chip announces how many people are hidden.",
      "Presence never relies on colour alone: the dot carries an accessible label unless marked decorative.",
    ],
    code: `import { Avatar, AvatarGroup, Presence } from '@kasitek-labs/design'

<Avatar name="Enoch Chirima" tone="p1" size="lg" />
<AvatarGroup people={members} max={4} />
<Presence status="online" label="Online">
  <Avatar name="Enoch Chirima" />
</Presence>`,
  },
  {
    id: "status",
    previews: previews.status,
    title: "Status & Count",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Dot and pill status indicators with optional pulse, plus compact numeric counts.",
    demo: StatusDemo,
    props: [
      {
        name: "Status.tone",
        type: "'active' | 'paused' | 'draft' | 'archived' | 'danger' | 'info' | 'accent'",
        defaultValue: "'draft'",
        notes: "Fixed semantic hues independent of accent",
      },
      {
        name: "Status.pill",
        type: "boolean",
        defaultValue: "false",
        notes: "Soft tinted background",
      },
      {
        name: "Status.pulse",
        type: "boolean",
        defaultValue: "false",
        notes: "Pulses the dot for syncing states",
      },
      {
        name: "Count.value / max",
        type: "number",
        defaultValue: "—",
        notes: "Values above max render as max+",
      },
      {
        name: "Count.tone",
        type: "'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info'",
        defaultValue: "'neutral'",
        notes: "Tints background and numerals",
      },
      {
        name: "Count.label",
        type: "string",
        defaultValue: "—",
        notes: "Spells out the meaning for screen readers",
      },
    ],
    accessibility: [
      "Status always renders its text label next to the colour dot.",
      "The pulse animation stops when prefers-reduced-motion is set.",
      "Count uses tabular numerals and accepts a descriptive aria-label such as '12 unread'.",
    ],
    code: `import { Status, Count } from '@kasitek-labs/design'

<Status tone="active" pill>Active</Status>
<Status tone="info" pulse>Syncing</Status>
<Count value={12} label="12 unread notifications" />
<Count value={128} max={99} tone="danger" />`,
  },
  {
    id: "selection",
    previews: previews.selection,
    title: "Checkbox & Radio",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Tri-state checkboxes and keyboard-native radio groups with plain or card layouts.",
    demo: SelectionDemo,
    props: [
      {
        name: "Checkbox.indeterminate",
        type: "boolean",
        defaultValue: "false",
        notes: "Sets the DOM mixed state and aria-checked='mixed'",
      },
      {
        name: "Checkbox.label / description",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Wraps the input in a clickable label",
      },
      {
        name: "Radio.variant",
        type: "'plain' | 'card'",
        defaultValue: "'plain'",
        notes: "Card adds a bordered choice surface",
      },
      {
        name: "RadioGroup.label / hint / error",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Legend plus describedby hint or alert error",
      },
      {
        name: "RadioGroup.value / defaultValue / onValueChange",
        type: "string / callback",
        defaultValue: "—",
        notes: "Controlled or uncontrolled selection",
      },
      {
        name: "RadioGroup.variant",
        type: "'plain' | 'card'",
        defaultValue: "'plain'",
        notes: "Shared by child radios unless overridden",
      },
    ],
    accessibility: [
      "Native inputs keep Space toggling for checkboxes and arrow-key roving for radio groups.",
      "Indeterminate checkboxes expose both the DOM property and aria-checked='mixed'.",
      "RadioGroup renders a fieldset and legend, wiring hints and errors through aria-describedby.",
      "Card radios move the focus ring to the whole choice so the outline is never clipped.",
    ],
    code: `import { Checkbox, Radio, RadioGroup } from '@kasitek-labs/design'

<Checkbox label="Select all" indeterminate={some} checked={all} onChange={toggleAll} />
<RadioGroup label="Visibility" value={value} onValueChange={setValue} variant="card">
  <Radio value="private" label="Private" description="Invited members only." />
  <Radio value="workspace" label="Workspace" description="Anyone in the workspace." />
</RadioGroup>`,
  },
  {
    id: "combobox",
    previews: previews.combobox,
    title: "Combobox",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Searchable single-select combobox with grouped options and full keyboard control.",
    demo: ComboboxDemo,
    props: [
      {
        name: "options",
        type: "readonly ComboboxOption[]",
        defaultValue: "—",
        notes: "Value, label, optional description, group, keywords, disabled",
      },
      {
        name: "value / onChange",
        type: "string | null / (value, option) => void",
        defaultValue: "—",
        notes: "Controlled selection",
      },
      {
        name: "label",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Visible label wired to the input",
      },
      {
        name: "placeholder / emptyMessage",
        type: "string",
        defaultValue: "'Search…' / 'No matches'",
        notes: "Input hint and no-results copy",
      },
      {
        name: "name",
        type: "string",
        defaultValue: "—",
        notes: "Adds a hidden input with the selected value",
      },
    ],
    accessibility: [
      "The input uses role='combobox' with aria-expanded, aria-controls and aria-activedescendant.",
      "Arrow keys wrap through enabled options, Home and End jump, Enter selects and Escape closes.",
      "Disabled options are skipped by the keyboard and pointer.",
      "An empty result is announced through a polite status message.",
    ],
    code: `import { Combobox } from '@kasitek-labs/design'

<Combobox
  label="Model"
  options={options}
  value={model}
  onChange={(value) => setModel(value)}
  placeholder="Search models…"
/>`,
  },
  {
    id: "select",
    previews: previews.select,
    title: "Select",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Custom listbox select with a floating, themeable menu and full keyboard control.",
    demo: SelectDemo,
    props: [
      {
        name: "options",
        type: "readonly SelectOption<T>[]",
        defaultValue: "—",
        notes:
          "Value, label, optional description, group, icon, keywords, disabled",
      },
      {
        name: "value / defaultValue / onChange",
        type: "T | null / (value, option) => void",
        defaultValue: "—",
        notes: "Controlled or uncontrolled selection",
      },
      {
        name: "label",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Visible label wired to the trigger; or pass aria-label",
      },
      {
        name: "name",
        type: "string",
        defaultValue: "—",
        notes: "Adds a hidden input so forms post the selected value",
      },
      {
        name: "size",
        type: "'md' | 'sm'",
        defaultValue: "'md'",
        notes: "Compact trigger for toolbars and composer bars",
      },
      {
        name: "placement / matchWidth",
        type: "PopoverPlacement / boolean",
        defaultValue: "'bottom-start' / true",
        notes:
          "Floats in the top layer, flips near edges and aligns to trigger",
      },
      {
        name: "invalid / required / disabled",
        type: "boolean",
        defaultValue: "false",
        notes: "Maps to aria-invalid, aria-required and the disabled trigger",
      },
    ],
    accessibility: [
      "The trigger is a role='combobox' button with aria-haspopup='listbox', aria-expanded, aria-controls and aria-activedescendant.",
      "Focus stays on the trigger while open: arrow keys wrap enabled options, Home and End jump, type-ahead matches labels, Enter or Space selects and Escape closes without changing the value.",
      "The listbox renders in the browser top layer, so it escapes container clipping and stays themeable, keyboard accessible and screenshot friendly.",
      "Disabled options are skipped by the keyboard and pointer and announced with aria-disabled.",
      "NativeSelect stays exported as an escape hatch when a platform-native picker is preferred.",
    ],
    code: `import { Select } from '@kasitek-labs/design'

<Select
  label="Role"
  value={role}
  onChange={setRole}
  options={[
    { value: 'viewer', label: 'Viewer', description: 'Read-only access' },
    { value: 'editor', label: 'Editor', description: 'Create and edit projects' },
    { value: 'admin', label: 'Admin', description: 'Billing and members' },
  ]}
/>`,
  },
  {
    id: "toast",
    previews: previews.toast,
    title: "Toast",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Theme-aware notifications with icons, actions, close, timing and live regions.",
    demo: ToastDemo,
    props: [
      {
        name: "Toast.tone",
        type: "'neutral' | 'success' | 'danger' | 'loading'",
        defaultValue: "'neutral'",
        notes: "Selects the icon and semantic colour",
      },
      {
        name: "Toast.message / children",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Notification copy",
      },
      {
        name: "Toast.action",
        type: "{ label, onClick? }",
        defaultValue: "—",
        notes: "Inline action button that dismisses first",
      },
      {
        name: "Toast.duration",
        type: "number",
        defaultValue: "4000",
        notes: "Auto-dismiss ms; 0 disables; pauses on hover/focus",
      },
      {
        name: "Toast.inline",
        type: "boolean",
        defaultValue: "false",
        notes: "Static presentation without fixed motion",
      },
      {
        name: "ToastRegion / useToasts",
        type: "toasts, onDismiss / notify, dismiss",
        defaultValue: "—",
        notes: "Persistent live region and toast queue hook",
      },
    ],
    accessibility: [
      "ToastRegion stays mounted with aria-live='polite' and aria-atomic='false' so new toasts are announced.",
      "Danger toasts use role='alert'; other live toasts use role='status'.",
      "Timers pause while hovered or focused and resume with the remaining time.",
      "Every close button is labelled 'Dismiss notification' by default.",
    ],
    code: `import { Toast, ToastRegion, useToasts } from '@kasitek-labs/design'

const { toasts, notify, dismiss } = useToasts()
notify({ tone: 'success', message: 'Changes saved.', action: { label: 'Undo', onClick: undo } })
<ToastRegion toasts={toasts} onDismiss={dismiss} />
<Toast inline tone="loading" message="Publishing…" />`,
  },
  {
    id: "loading",
    previews: previews.loading,
    title: "Skeleton, Spinner & Progress",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Shimmer placeholders, spinners and determinate or indeterminate progress.",
    demo: LoadingDemo,
    props: [
      {
        name: "Skeleton.variant",
        type: "'line' | 'circle' | 'rect'",
        defaultValue: "'line'",
        notes: "Placeholder shape; always aria-hidden",
      },
      {
        name: "Skeleton.width / height",
        type: "string | number",
        defaultValue: "100% / shape default",
        notes: "CSS length or pixel number",
      },
      {
        name: "Spinner.size / label",
        type: "'sm' | 'md' | 'lg' / string",
        defaultValue: "'md' / 'Loading'",
        notes: "role='status'; visible children replace label",
      },
      {
        name: "Progress.label",
        type: "string",
        defaultValue: "—",
        notes: "Accessible name and visible label",
      },
      {
        name: "Progress.value / max",
        type: "number",
        defaultValue: "indeterminate / 100",
        notes: "Omit value for indeterminate animation",
      },
      {
        name: "Progress.showValue / tone / size",
        type: "boolean / tone / 'sm' | 'md'",
        defaultValue: "false / 'accent' / 'md'",
        notes: "Percent readout and bar styling",
      },
    ],
    accessibility: [
      "Skeletons are aria-hidden; mark the surrounding region aria-busy and announce completion with a status message.",
      "Spinners expose role='status' with an accessible name when no visible text is supplied.",
      "Progress uses role='progressbar' with aria-valuemin, aria-valuemax, aria-valuenow and aria-valuetext.",
      "Shimmer, indeterminate slide and width transitions stop under prefers-reduced-motion.",
    ],
    code: `import { Skeleton, Spinner, Progress } from '@kasitek-labs/design'

<Skeleton variant="circle" width={32} height={32} />
<Skeleton width="60%" />
<Spinner size="sm">Loading runs…</Spinner>
<Progress label="Uploading assets" value={62} showValue />
<Progress label="Syncing workspace" />`,
  },
  {
    id: "states",
    previews: previews.states,
    title: "Empty, Error & Permission states",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary:
      "Empty, error and access-denied panels with clear recovery actions.",
    demo: StatesDemo,
    props: [
      {
        name: "EmptyState.title / description",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Heading and supporting copy",
      },
      {
        name: "EmptyState.icon / tone / actions",
        type: "ReactNode / tone / ReactNode",
        defaultValue: "— / 'accent' / —",
        notes: "Decorative icon tile and action row",
      },
      {
        name: "ErrorState.title / description / code",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Code renders in monospace",
      },
      {
        name: "ErrorState.icon / actions",
        type: "ReactNode",
        defaultValue: "warning triangle / —",
        notes: "Pass null to hide the icon",
      },
      {
        name: "PermissionDenied.title / description",
        type: "ReactNode",
        defaultValue: "'Access required' / —",
        notes: "Heading is wired via aria-labelledby",
      },
      {
        name: "PermissionDenied.meta / actions",
        type: "readonly ReactNode[] / ReactNode",
        defaultValue: "—",
        notes: "Metadata row with dot separators",
      },
    ],
    accessibility: [
      "Heading levels are configurable per panel so the page outline stays sequential.",
      "Icons are decorative and hidden from assistive technology.",
      "Recovery actions wrap and stay reachable at 320px and enlarged text sizes.",
      "Announce async retries and access requests through a separate polite status region.",
    ],
    code: `import { EmptyState, ErrorState, PermissionDenied } from '@kasitek-labs/design'

<EmptyState icon={<FolderKanban />} title="No projects yet" actions={<Button>Create project</Button>} />
<ErrorState title="Couldn't load analytics" description="The request timed out." code="ERR_TIMEOUT" actions={<Button>Try again</Button>} />
<PermissionDenied description="You need the Viewer role." actions={<Button>Request access</Button>} />`,
  },
];

import { useEffect, useState, type Key } from "react";
import { Badge, Button, EmptyState, Text } from "@kasitek-labs/design";
import { Archive, Check, Search } from "@kasitek-labs/design/icons";
import {
  DataTable,
  type Column,
  type Sort,
  type TableBulkActions,
  type TableDensity,
  type TableErrorInfo,
  type TablePartialFailure,
} from "@kasitek-labs/design/table";
import type { ComponentSpec } from "./components/DocParts";

/* -------------------------------------------------------------------------- */
/* Synthetic evaluation runs for the client and state demos                   */
/* -------------------------------------------------------------------------- */

type RunStatus = "Passed" | "Failed" | "Running" | "Queued";
type RunEnvironment = "Production" | "Staging" | "Preview";

interface Run {
  id: string;
  suite: string;
  environment: RunEnvironment;
  status: RunStatus;
  score: number;
  duration: number;
  owner: string;
  updated: number;
}

const RUN_STATUSES: readonly RunStatus[] = [
  "Passed",
  "Failed",
  "Running",
  "Passed",
  "Queued",
  "Passed",
  "Failed",
  "Passed",
  "Running",
  "Passed",
  "Passed",
  "Queued",
];
const RUN_ENVIRONMENTS: readonly RunEnvironment[] = [
  "Production",
  "Staging",
  "Preview",
];
const RUN_SUITES = [
  "Checkout",
  "Search",
  "Onboarding",
  "Billing",
  "Support",
  "Auth",
  "Insights",
];
const RUN_OWNERS = ["Platform", "Growth", "Payments", "Core", "Experience"];
const RUN_STATUS_TONE: Record<
  RunStatus,
  "success" | "danger" | "info" | "warning"
> = {
  Passed: "success",
  Failed: "danger",
  Running: "info",
  Queued: "warning",
};

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

function formatTimestamp(value: number) {
  return dateFormatter.format(new Date(value));
}

function buildRuns(): Run[] {
  const base = Date.UTC(2026, 10, 1, 8, 0);
  return Array.from({ length: 42 }, (_, index) => {
    const status = RUN_STATUSES[index % RUN_STATUSES.length];
    const score =
      status === "Failed" ? 38 + ((index * 7) % 24) : 72 + ((index * 13) % 29);
    return {
      id: `EV-${1042 + index}`,
      suite: RUN_SUITES[index % RUN_SUITES.length],
      environment: RUN_ENVIRONMENTS[index % RUN_ENVIRONMENTS.length],
      status,
      score,
      duration: 12 + ((index * 17) % 145),
      owner: RUN_OWNERS[(index + Math.floor(index / 3)) % RUN_OWNERS.length],
      updated: base + index * 47 * 60 * 1000 + (index % 4) * 7 * 60 * 1000,
    };
  });
}

const INITIAL_RUNS = buildRuns();
const SAMPLE_RUNS = INITIAL_RUNS.slice(0, 5);

type RunColumnKey =
  | "run"
  | "suite"
  | "environment"
  | "status"
  | "score"
  | "duration"
  | "owner"
  | "updated";

const ALL_RUN_COLUMNS: readonly RunColumnKey[] = [
  "run",
  "suite",
  "environment",
  "status",
  "score",
  "duration",
  "owner",
  "updated",
];

function runSortValue(run: Run, key: RunColumnKey): string | number {
  if (key === "run") return run.id;
  return run[key];
}

function compareRuns(a: Run, b: Run, key: RunColumnKey) {
  const left = runSortValue(a, key);
  const right = runSortValue(b, key);
  const difference =
    typeof left === "number" && typeof right === "number"
      ? left - right
      : String(left).localeCompare(String(right), "en", { numeric: true });
  return difference || a.id.localeCompare(b.id);
}

function runColumns(
  reviewed: ReadonlySet<string>,
): Column<Run, RunColumnKey>[] {
  return [
    {
      key: "run",
      label: "Run",
      sortable: true,
      hideable: false,
      minWidth: 148,
      cell: (run) => (
        <span
          style={{
            display: "inline-flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 6,
          }}
        >
          <Text variant="code">{run.id}</Text>
          {reviewed.has(run.id) ? <Badge tone="success">Reviewed</Badge> : null}
        </span>
      ),
    },
    {
      key: "suite",
      label: "Suite",
      sortable: true,
      minWidth: 96,
      cell: (run) => run.suite,
    },
    {
      key: "environment",
      label: "Environment",
      sortable: true,
      minWidth: 108,
      cell: (run) => run.environment,
    },
    {
      key: "status",
      label: "Status",
      sortable: true,
      minWidth: 100,
      cell: (run) => (
        <Badge tone={RUN_STATUS_TONE[run.status]}>{run.status}</Badge>
      ),
    },
    {
      key: "score",
      label: "Score",
      sortable: true,
      minWidth: 72,
      align: "end",
      cell: (run) => `${run.score}%`,
    },
    {
      key: "duration",
      label: "Duration",
      sortable: true,
      minWidth: 84,
      align: "end",
      cell: (run) => `${run.duration}s`,
    },
    {
      key: "owner",
      label: "Owner",
      sortable: true,
      minWidth: 96,
      cell: (run) => run.owner,
    },
    {
      key: "updated",
      label: "Updated",
      sortable: true,
      minWidth: 128,
      cell: (run) => formatTimestamp(run.updated),
    },
  ];
}

export function AdvancedDataGridDemo() {
  const [runs, setRuns] = useState<Run[]>(INITIAL_RUNS);
  const [reviewed, setReviewed] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [environmentFilter, setEnvironmentFilter] = useState("");
  const [sort, setSort] = useState<Sort<RunColumnKey>>();
  const [visibleColumns, setVisibleColumns] = useState<RunColumnKey[]>(
    ALL_RUN_COLUMNS.filter((key) => key !== "owner" && key !== "duration"),
  );
  const [selected, setSelected] = useState<Set<Key>>(new Set());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);
  const [density, setDensity] = useState<TableDensity>("comfortable");
  const [notice, setNotice] = useState("");

  const normalizedQuery = query.trim().toLowerCase();
  const filteredRuns = runs.filter((run) => {
    const matchesQuery =
      !normalizedQuery ||
      [run.id, run.suite, run.environment, run.status, run.owner]
        .join(" ")
        .toLowerCase()
        .includes(normalizedQuery);
    const matchesStatus = !statusFilter || run.status === statusFilter;
    const matchesEnvironment =
      !environmentFilter || run.environment === environmentFilter;
    return matchesQuery && matchesStatus && matchesEnvironment;
  });
  const sortedRuns = sort
    ? [...filteredRuns].sort(
        (a, b) =>
          compareRuns(a, b, sort.key) * (sort.direction === "asc" ? 1 : -1),
      )
    : filteredRuns;

  const bulkActions: TableBulkActions = {
    label: "Evaluation run bulk actions",
    actions: [
      {
        key: "review",
        label: "Mark reviewed",
        icon: <Check aria-hidden />,
        onClick: (keys) => {
          setReviewed((previous) => {
            const next = new Set(previous);
            for (const key of keys) next.add(String(key));
            return next;
          });
          setSelected(new Set());
          setNotice(
            `Marked ${keys.size} ${keys.size === 1 ? "run" : "runs"} reviewed.`,
          );
        },
      },
      {
        key: "archive",
        label: "Archive",
        icon: <Archive aria-hidden />,
        tone: "danger",
        onClick: (keys) => {
          setRuns((previous) => previous.filter((run) => !keys.has(run.id)));
          setReviewed((previous) => {
            const next = new Set(previous);
            for (const key of keys) next.delete(String(key));
            return next;
          });
          setSelected(new Set());
          setPage(1);
          setNotice(
            `Archived ${keys.size} ${keys.size === 1 ? "run" : "runs"}.`,
          );
        },
      },
    ],
  };

  function updateQuery(value: string) {
    setQuery(value);
    setPage(1);
  }

  function updateStatus(value: string) {
    setStatusFilter(value);
    setPage(1);
  }

  function updateEnvironment(value: string) {
    setEnvironmentFilter(value);
    setPage(1);
  }

  function updatePageSize(value: number) {
    setPageSize(value);
    setPage(1);
  }

  return (
    <div className="stack">
      <div className="row start">
        <Text variant="muted">
          Synthetic evaluation runs · {runs.length} total · {reviewed.size}{" "}
          reviewed
        </Text>
        <Text variant="muted" role="status">
          {notice}
        </Text>
      </div>
      <DataTable
        label="Evaluation runs"
        rows={sortedRuns}
        rowKey={(run) => run.id}
        columns={runColumns(reviewed)}
        sort={sort}
        onSort={(next) => {
          setSort(next);
          setPage(1);
        }}
        search={{
          value: query,
          onChange: updateQuery,
          placeholder: "Search runs, suites or owners…",
          label: "Search evaluation runs",
        }}
        filters={[
          {
            key: "status",
            label: "Status",
            value: statusFilter,
            allLabel: "All statuses",
            options: [
              { value: "Passed", label: "Passed" },
              { value: "Failed", label: "Failed" },
              { value: "Running", label: "Running" },
              { value: "Queued", label: "Queued" },
            ],
            onChange: updateStatus,
          },
          {
            key: "environment",
            label: "Environment",
            value: environmentFilter,
            allLabel: "All environments",
            options: RUN_ENVIRONMENTS.map((value) => ({
              value,
              label: value,
            })),
            onChange: updateEnvironment,
          },
        ]}
        columnVisibility={{
          visible: visibleColumns,
          onChange: setVisibleColumns,
        }}
        selection={{
          selectedKeys: selected,
          onChange: setSelected,
          rowLabel: (run) => `Select ${run.id}`,
          selectAllLabel: "Select all visible runs",
        }}
        bulkActions={bulkActions}
        pagination={{
          page,
          pageSize,
          mode: "client",
          onPageChange: setPage,
          onPageSizeChange: updatePageSize,
          pageSizeOptions: [6, 10, 20],
          label: "Evaluation runs pagination",
        }}
        density={{ value: density, onChange: setDensity }}
        empty={
          <EmptyState
            icon={<Search />}
            tone="neutral"
            title="No matching runs"
            description="Try another search term or reset the status and environment filters."
          />
        }
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* State gallery: loading, refreshing, empty, error and partial failure       */
/* -------------------------------------------------------------------------- */

type TableStateMode =
  "ready" | "loading" | "refreshing" | "empty" | "error" | "partial";

const STATE_MODES: readonly [TableStateMode, string][] = [
  ["ready", "Ready"],
  ["loading", "Loading"],
  ["refreshing", "Refreshing"],
  ["empty", "Empty"],
  ["error", "Error"],
  ["partial", "Partial failure"],
];

const STATE_LABELS: Record<TableStateMode, string> = {
  ready: "Ready",
  loading: "Loading",
  refreshing: "Refreshing",
  empty: "Empty",
  error: "Error",
  partial: "Partial failure",
};

const STATE_COLUMNS: Column<Run, "run" | "suite" | "status" | "score">[] = [
  {
    key: "run",
    label: "Run",
    minWidth: 120,
    cell: (run) => <Text variant="code">{run.id}</Text>,
  },
  {
    key: "suite",
    label: "Suite",
    minWidth: 90,
    cell: (run) => run.suite,
  },
  {
    key: "status",
    label: "Status",
    minWidth: 96,
    cell: (run) => (
      <Badge tone={RUN_STATUS_TONE[run.status]}>{run.status}</Badge>
    ),
  },
  {
    key: "score",
    label: "Score",
    minWidth: 64,
    align: "end",
    cell: (run) => `${run.score}%`,
  },
];

export function TableStatesDemo() {
  const [mode, setMode] = useState<TableStateMode>("ready");
  const loading = mode === "loading" || mode === "refreshing";
  const rows = mode === "empty" || mode === "loading" ? [] : SAMPLE_RUNS;

  return (
    <div className="stack">
      <div className="row start" role="group" aria-label="Table state">
        {STATE_MODES.map(([value, label]) => (
          <Button
            key={value}
            size="sm"
            variant={mode === value ? "secondary" : "ghost"}
            aria-pressed={mode === value}
            onClick={() => setMode(value)}
          >
            {label}
          </Button>
        ))}
      </div>
      <DataTable
        label="Sample evaluation runs"
        rows={rows}
        rowKey={(run) => run.id}
        columns={STATE_COLUMNS}
        density="compact"
        loading={loading}
        skeletonRows={4}
        empty={
          <EmptyState
            icon={<Search />}
            tone="neutral"
            title="No runs in this view"
            description="Switch back to Ready to restore the synthetic rows."
          />
        }
        error={
          mode === "error"
            ? {
                title: "Could not load runs",
                description:
                  "The synthetic endpoint returned an error. Nothing was changed.",
                code: "RUNS_500",
                onRetry: () => setMode("ready"),
              }
            : null
        }
        partialFailure={
          mode === "partial"
            ? {
                title: "2 runs were omitted",
                message:
                  "The synthetic endpoint returned a partial page; the remaining rows are still usable.",
                detail: "Request ID RUN-4A19",
                onRetry: () => setMode("ready"),
              }
            : null
        }
      />
      <Text variant="muted">
        Showing the {STATE_LABELS[mode]} state. Retry returns to Ready.
      </Text>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Server-paginated synthetic audit events                                    */
/* -------------------------------------------------------------------------- */

type AuditSeverity = "Info" | "Warning" | "Critical";

interface AuditEvent {
  id: string;
  action: string;
  workspace: string;
  team: string;
  severity: AuditSeverity;
  latency: number;
  createdAt: number;
}

type AuditColumnKey =
  "id" | "workspace" | "team" | "severity" | "latency" | "createdAt";

const AUDIT_ACTIONS = [
  "policy.updated",
  "member.invited",
  "key.rotated",
  "run.exported",
  "budget.changed",
  "integration.linked",
  "report.shared",
  "token.revoked",
];
const AUDIT_WORKSPACES = ["Atlas", "Beacon", "Cinder", "Delta", "Ember"];
const AUDIT_TEAMS = ["Platform", "Security", "Payments", "Growth", "Support"];
const AUDIT_SEVERITIES: readonly AuditSeverity[] = [
  "Info",
  "Info",
  "Warning",
  "Critical",
  "Info",
  "Warning",
  "Info",
  "Info",
];
const AUDIT_SEVERITY_TONE: Record<
  AuditSeverity,
  "info" | "warning" | "danger"
> = {
  Info: "info",
  Warning: "warning",
  Critical: "danger",
};

function buildAuditEvents(): AuditEvent[] {
  const base = Date.UTC(2026, 11, 1, 6, 0);
  return Array.from({ length: 72 }, (_, index) => ({
    id: `AUD-${2041 + index}`,
    action: AUDIT_ACTIONS[index % AUDIT_ACTIONS.length],
    workspace: AUDIT_WORKSPACES[(index * 2) % AUDIT_WORKSPACES.length],
    team: AUDIT_TEAMS[(index + Math.floor(index / 5)) % AUDIT_TEAMS.length],
    severity: AUDIT_SEVERITIES[index % AUDIT_SEVERITIES.length],
    latency: 42 + ((index * 29) % 380),
    createdAt: base + index * 23 * 60 * 1000 + (index % 3) * 7 * 60 * 1000,
  }));
}

const AUDIT_EVENTS = buildAuditEvents();

const AUDIT_COLUMN_KEYS: readonly AuditColumnKey[] = [
  "id",
  "workspace",
  "team",
  "severity",
  "latency",
  "createdAt",
];

const AUDIT_COLUMNS: Column<AuditEvent, AuditColumnKey>[] = [
  {
    key: "id",
    label: "Event",
    sortable: true,
    hideable: false,
    minWidth: 186,
    cell: (event) => (
      <span style={{ display: "inline-grid", gap: 2, minWidth: 0 }}>
        <Text variant="code">{event.id}</Text>
        <Text variant="muted">{event.action}</Text>
      </span>
    ),
  },
  {
    key: "workspace",
    label: "Workspace",
    sortable: true,
    minWidth: 104,
    cell: (event) => event.workspace,
  },
  {
    key: "team",
    label: "Team",
    sortable: true,
    minWidth: 96,
    cell: (event) => event.team,
  },
  {
    key: "severity",
    label: "Severity",
    sortable: true,
    minWidth: 98,
    cell: (event) => (
      <Badge tone={AUDIT_SEVERITY_TONE[event.severity]}>{event.severity}</Badge>
    ),
  },
  {
    key: "latency",
    label: "Latency",
    sortable: true,
    minWidth: 80,
    align: "end",
    cell: (event) => `${event.latency} ms`,
  },
  {
    key: "createdAt",
    label: "Time",
    sortable: true,
    minWidth: 126,
    cell: (event) => formatTimestamp(event.createdAt),
  },
];

function auditSortValue(
  event: AuditEvent,
  key: AuditColumnKey,
): string | number {
  return event[key];
}

function compareAudit(a: AuditEvent, b: AuditEvent, key: AuditColumnKey) {
  const left = auditSortValue(a, key);
  const right = auditSortValue(b, key);
  const difference =
    typeof left === "number" && typeof right === "number"
      ? left - right
      : String(left).localeCompare(String(right), "en", { numeric: true });
  return difference || a.id.localeCompare(b.id);
}

export function ServerDataTableDemo() {
  const [rows, setRows] = useState<AuditEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);
  const [query, setQuery] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");
  const [sort, setSort] = useState<Sort<AuditColumnKey>>({
    key: "createdAt",
    direction: "desc",
  });
  const [visibleColumns, setVisibleColumns] = useState<AuditColumnKey[]>([
    ...AUDIT_COLUMN_KEYS,
  ]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<TableErrorInfo | null>(null);
  const [partial, setPartial] = useState<TablePartialFailure | null>(null);
  const [failureMode, setFailureMode] = useState<"none" | "partial" | "fatal">(
    "none",
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setPartial(null);
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      if (failureMode === "fatal") {
        setLoading(false);
        setError({
          title: "Audit log request failed",
          description:
            "The synthetic endpoint did not respond. No records were changed.",
          code: "AUDIT_503",
          onRetry: () => setFailureMode("none"),
        });
        return;
      }
      const normalizedQuery = query.trim().toLowerCase();
      let filtered = AUDIT_EVENTS.filter((event) => {
        const matchesQuery =
          !normalizedQuery ||
          [event.id, event.action, event.workspace, event.team, event.severity]
            .join(" ")
            .toLowerCase()
            .includes(normalizedQuery);
        const matchesSeverity =
          !severityFilter || event.severity === severityFilter;
        return matchesQuery && matchesSeverity;
      });
      filtered = [...filtered].sort(
        (a, b) =>
          compareAudit(a, b, sort.key) * (sort.direction === "asc" ? 1 : -1),
      );
      const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
      const safePage = Math.min(page, pageCount);
      const start = (safePage - 1) * pageSize;
      const slice = filtered.slice(start, start + pageSize);
      const returned =
        failureMode === "partial"
          ? slice.slice(0, Math.max(0, slice.length - 2))
          : slice;
      setRows(returned);
      setTotal(filtered.length);
      setLoading(false);
      if (failureMode === "partial") {
        const omitted = slice.length - returned.length;
        setPartial({
          title: "Some audit events could not be loaded",
          message: `${omitted} ${omitted === 1 ? "event was" : "events were"} omitted from this page by the synthetic endpoint.`,
          detail: "Correlation AUD-7F3A",
          onRetry: () => setFailureMode("none"),
        });
      }
    }, 280);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [page, pageSize, query, severityFilter, sort, failureMode]);

  function updateQuery(value: string) {
    setQuery(value);
    setPage(1);
  }

  function updateSeverity(value: string) {
    setSeverityFilter(value);
    setPage(1);
  }

  function updatePageSize(value: number) {
    setPageSize(value);
    setPage(1);
  }

  function resetFilters() {
    setQuery("");
    setSeverityFilter("");
    setPage(1);
  }

  return (
    <div className="stack">
      <div
        className="row start"
        role="group"
        aria-label="Simulated server conditions"
      >
        <Button
          size="sm"
          variant={failureMode === "partial" ? "secondary" : "ghost"}
          aria-pressed={failureMode === "partial"}
          onClick={() => setFailureMode("partial")}
        >
          Simulate partial failure
        </Button>
        <Button
          size="sm"
          variant={failureMode === "fatal" ? "secondary" : "ghost"}
          aria-pressed={failureMode === "fatal"}
          onClick={() => setFailureMode("fatal")}
        >
          Simulate full error
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setFailureMode("none")}
        >
          Normal response
        </Button>
      </div>
      <Text variant="muted">
        Each page, filter, search or sort change runs a simulated 280 ms request
        against 72 synthetic audit events. Server pagination renders the
        returned page as-is.
      </Text>
      <DataTable
        label="Audit events"
        rows={rows}
        rowKey={(event) => event.id}
        columns={AUDIT_COLUMNS}
        sort={sort}
        onSort={(next) => {
          setSort(next);
          setPage(1);
        }}
        search={{
          value: query,
          onChange: updateQuery,
          placeholder: "Search events, actions or teams…",
          label: "Search audit events",
        }}
        filters={[
          {
            key: "severity",
            label: "Severity",
            value: severityFilter,
            allLabel: "All severities",
            options: [
              { value: "Info", label: "Info" },
              { value: "Warning", label: "Warning" },
              { value: "Critical", label: "Critical" },
            ],
            onChange: updateSeverity,
          },
        ]}
        columnVisibility={{
          visible: visibleColumns,
          onChange: setVisibleColumns,
        }}
        pagination={{
          page,
          pageSize,
          mode: "server",
          total,
          onPageChange: setPage,
          onPageSizeChange: updatePageSize,
          pageSizeOptions: [6, 12, 24],
          label: "Audit events pagination",
        }}
        loading={loading}
        error={error}
        partialFailure={partial}
        empty={
          <EmptyState
            icon={<Search />}
            tone="neutral"
            title="No audit events match"
            description="Try another event ID, action or severity filter."
            actions={
              <Button size="sm" onClick={resetFilters}>
                Reset filters
              </Button>
            }
          />
        }
      />
      <Text variant="muted">
        Server-style synthetic data · {total} matching events across{" "}
        {Math.max(1, Math.ceil(total / pageSize))} pages
        {failureMode === "none" ? "" : ` · simulated ${failureMode} response`}
      </Text>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Searchable gallery previews and documentation specs                        */
/* -------------------------------------------------------------------------- */

const PREVIEW_RUNS = INITIAL_RUNS.slice(0, 3);
const EMPTY_PREVIEW_RUNS: Run[] = [];
const EMPTY_SELECTION: ReadonlySet<Key> = new Set();

const previewColumns: Column<Run, "run" | "status" | "score">[] = [
  {
    key: "run",
    label: "Run",
    cell: (run) => <Text variant="code">{run.id}</Text>,
  },
  {
    key: "status",
    label: "Status",
    cell: (run) => (
      <Badge tone={RUN_STATUS_TONE[run.status]}>{run.status}</Badge>
    ),
  },
  {
    key: "score",
    label: "Score",
    align: "end",
    cell: (run) => `${run.score}%`,
  },
];

const advancedProps: ComponentSpec["props"] = [
  {
    name: "label",
    type: "string",
    defaultValue: "—",
    notes: "Accessible name for the scroll region, table and pagination",
  },
  {
    name: "rows",
    type: "readonly Row[]",
    defaultValue: "—",
    notes:
      "Client mode receives all rows; server mode receives the current page",
  },
  {
    name: "columns",
    type: "readonly Column<Row>[]",
    defaultValue: "—",
    notes:
      "Column config: key, label, cell, sortable, hideable, minWidth, align",
  },
  {
    name: "rowKey",
    type: "(row: Row) => Key",
    defaultValue: "—",
    notes: "Stable identity for rows and controlled selection keys",
  },
  {
    name: "sort / onSort",
    type: "Sort / callback",
    defaultValue: "—",
    notes: "Controlled sort state; drives aria-sort and direction icon",
  },
  {
    name: "empty",
    type: "ReactNode",
    defaultValue: "'No results'",
    notes: "Rendered in the full-width empty cell when no rows remain",
  },
  {
    name: "selection",
    type: "{ selectedKeys, onChange, isRowSelectable?, rowLabel?, selectAllLabel?, clearLabel? }",
    defaultValue: "—",
    notes:
      "Controlled row selection with select-all, indeterminate state and Shift range selection",
  },
  {
    name: "bulkActions",
    type: "{ label?, actions: { key, label, icon?, tone?, disabled?, onClick }[] }",
    defaultValue: "—",
    notes:
      "Actions shown in the selection bar; handlers receive the selected key set",
  },
  {
    name: "search",
    type: "{ value, onChange, placeholder?, label?, clearLabel? }",
    defaultValue: "—",
    notes:
      "Controlled toolbar search; / focuses it and Escape clears it when focused",
  },
  {
    name: "filters",
    type: "{ key, label, value, options, onChange, allLabel?, disabled? }[]",
    defaultValue: "—",
    notes: "Controlled filter selects rendered in the toolbar",
  },
  {
    name: "columnVisibility",
    type: "{ visible, onChange }",
    defaultValue: "—",
    notes:
      "Controlled visible keys with a Columns popover; hideable: false columns stay visible",
  },
  {
    name: "pagination",
    type: "{ page, pageSize, total?, mode?: 'client' | 'server', onPageChange, onPageSizeChange?, pageSizeOptions?, label? }",
    defaultValue: "mode: 'client'",
    notes:
      "Controlled pagination; client mode slices rows, server mode renders rows as a page and requires total",
  },
  {
    name: "density",
    type: "'comfortable' | 'compact' | { value, onChange, label? }",
    defaultValue: "'comfortable'",
    notes:
      "Per-table row density; pass a controlled object to show the toolbar density select",
  },
  {
    name: "loading",
    type: "boolean",
    defaultValue: "false",
    notes:
      "Shows skeleton rows on an empty table, or a refresh progress bar while keeping existing rows",
  },
  {
    name: "skeletonRows",
    type: "number",
    defaultValue: "5",
    notes: "Number of skeleton rows shown during initial loading",
  },
  {
    name: "error",
    type: "ReactNode | { title?, description?, code?, icon?, actions?, onRetry?, retryLabel? } | null",
    defaultValue: "—",
    notes:
      "Fatal state that replaces the table with an alert and optional retry",
  },
  {
    name: "partialFailure",
    type: "ReactNode | { title?, message?, detail?, onRetry?, retryLabel? } | null",
    defaultValue: "—",
    notes: "Non-fatal banner shown above rows that did load",
  },
  {
    name: "toolbarExtra",
    type: "ReactNode",
    defaultValue: "—",
    notes: "Additional controls appended to the toolbar",
  },
  {
    name: "className",
    type: "string",
    defaultValue: "—",
    notes: "Composed alongside .kt-table-shell",
  },
];

export const advancedTableSpecs: ComponentSpec[] = [
  {
    id: "data-grid",
    title: "Advanced data grid",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/table",
    summary:
      "DataTable extended with controlled selection, bulk actions, sorting, search, filters, column visibility, client pagination, density and responsive overflow.",
    previews: [
      {
        name: "Advanced data grid",
        group: "Data",
        keywords:
          "bulk actions selection column visibility density search filter sort pagination client responsive",
        example: (
          <DataTable
            label="Preview evaluation runs"
            rows={PREVIEW_RUNS}
            rowKey={(run) => run.id}
            columns={previewColumns}
            density="compact"
            search={{
              value: "",
              onChange: () => {},
              placeholder: "Search runs…",
              label: "Search preview runs",
            }}
            selection={{
              selectedKeys: EMPTY_SELECTION,
              onChange: () => {},
              selectAllLabel: "Select all preview runs",
              rowLabel: (run) => `Select preview ${run.id}`,
            }}
          />
        ),
      },
    ],
    demo: AdvancedDataGridDemo,
    props: advancedProps,
    accessibility: [
      "Sortable column headers use buttons and expose aria-sort ascending or descending.",
      "Selection checkboxes are controlled through selectedKeys and onChange; select-all supports mixed state, and Shift-click selects a range of rows.",
      "Bulk actions live in a labelled region with a live selected count; column visibility uses the Popover keyboard and Escape handling.",
      "Pressing / while focus is inside the table moves focus to the search field; Escape clears a non-empty search.",
      "The table scrolls horizontally inside its focusable labelled region at 320 px without overflowing the page.",
      "Loading, refreshing, error, empty and partial-failure states expose busy, alert or status semantics as appropriate.",
    ],
    code: `import { DataTable, type Sort } from '@kasitek-labs/design/table'

<DataTable
  label="Evaluation runs"
  rows={rows}
  rowKey={(row) => row.id}
  columns={columns}
  sort={sort}
  onSort={setSort}
  search={{ value: query, onChange: setQuery }}
  filters={filters}
  columnVisibility={{ visible: visible, onChange: setVisible }}
  selection={{ selectedKeys: selected, onChange: setSelected }}
  bulkActions={{
    actions: [
      { key: 'review', label: 'Mark reviewed', onClick: (keys) => review(keys) },
    ],
  }}
  pagination={{
    page,
    pageSize,
    mode: 'client',
    onPageChange: setPage,
    onPageSizeChange: setPageSize,
  }}
  density={{ value: density, onChange: setDensity }}
/>`,
  },
  {
    id: "table-states",
    title: "Table states",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/table",
    summary:
      "Live loading skeleton, refreshing, empty, fatal error and partial-failure states with retry for DataTable.",
    previews: [
      {
        name: "Table states",
        group: "Data",
        keywords: "loading empty error partial failure retry skeleton refresh",
        example: (
          <DataTable
            label="Preview loading table state"
            rows={EMPTY_PREVIEW_RUNS}
            rowKey={(run) => run.id}
            columns={previewColumns}
            density="compact"
            loading
            skeletonRows={3}
          />
        ),
      },
    ],
    demo: TableStatesDemo,
    props: advancedProps,
    accessibility: [
      "Initial loading renders skeleton rows inside an aria-busy region and announces loading in a polite status.",
      "Refreshing keeps existing rows visible while an indeterminate progressbar announces the background update.",
      "Fatal errors render role='alert' with an optional retry action; partial failures use a polite status banner while preserving loaded rows.",
    ],
    code: `import { DataTable } from '@kasitek-labs/design/table'

<DataTable
  label="Runs"
  rows={rows}
  rowKey={(row) => row.id}
  columns={columns}
  loading={loading}
  skeletonRows={4}
  error={error ? { title: 'Could not load runs', onRetry: retry } : null}
  partialFailure={
    partial ? { title: '2 runs omitted', onRetry: retry } : null
  }
  empty={<EmptyState title="No runs in this view" />}
/>`,
  },
  {
    id: "server-table",
    title: "Server data table",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/table",
    summary:
      "Server-paginated DataTable with controlled search, filters, sort, column visibility, simulated latency, partial failure and retry.",
    previews: [
      {
        name: "Server data table",
        group: "Data",
        keywords:
          "server pagination async filter sort loading error partial failure",
        example: (
          <DataTable
            label="Preview server data table"
            rows={PREVIEW_RUNS}
            rowKey={(run) => run.id}
            columns={previewColumns}
            density="compact"
            pagination={{
              page: 1,
              pageSize: 3,
              total: 12,
              mode: "server",
              onPageChange: () => {},
              label: "Preview server pagination",
            }}
          />
        ),
      },
    ],
    demo: ServerDataTableDemo,
    props: advancedProps,
    accessibility: [
      "Pagination uses labelled Previous, Next and numbered page buttons with aria-current and disables them during a pending request.",
      "The row range summary is announced with aria-live and distinguishes loaded rows from the server total.",
      "Simulated errors present an alert with retry and a 503-style reference code; partial failures keep rows usable beside the banner.",
      "Search, filter, sort and page-size controls remain keyboard reachable and wrap at narrow widths.",
    ],
    code: `import { DataTable } from '@kasitek-labs/design/table'

<DataTable
  label="Audit events"
  rows={pageRows}
  rowKey={(event) => event.id}
  columns={columns}
  sort={sort}
  onSort={setSort}
  search={{ value: query, onChange: setQuery }}
  pagination={{
    page,
    pageSize,
    total,
    mode: 'server',
    onPageChange: setPage,
    onPageSizeChange: setPageSize,
  }}
  loading={loading}
  error={error}
  partialFailure={partial}
/>`,
  },
];

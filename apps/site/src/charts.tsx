import { useState } from "react";
import {
  Button,
  Card,
  Select,
  type SelectOption,
  Switch,
  Text,
} from "@kasitek-labs/design";
import {
  ActivityFeed,
  BarChart,
  LineChart,
  Metric,
  Sparkline,
  Timeline,
  type ActivityItem,
  type ChartDatum,
  type ChartTone,
  type TimelineItem,
} from "@kasitek-labs/design/charts";
import {
  CircleAlert,
  FileText,
  Layers,
  Plus,
  RefreshCw,
  Settings2,
} from "@kasitek-labs/design/icons";
import type { ComponentSpec } from "./components/DocParts";

const LOGS = [
  32, 49, 56, 38, 33, 40, 61, 65, 44, 47, 72, 68, 58, 62, 80, 66, 81, 95, 78,
  65, 86, 109, 102, 71, 82, 86, 73, 99, 115, 104,
] as const;

const DAILY: readonly ChartDatum[] = LOGS.map((value, index) => ({
  label: new Date(
    Date.UTC(2026, 11, 21 - (LOGS.length - 1 - index)),
  ).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }),
  value,
}));

const WEEKDAYS: readonly ChartDatum[] = (() => {
  const order = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const totals = new Map(order.map((label) => [label, 0]));
  LOGS.forEach((value, index) => {
    const name = names[new Date(Date.UTC(2026, 10, 22 + index)).getUTCDay()];
    totals.set(name, (totals.get(name) ?? 0) + value);
  });
  return order.map((label) => ({ label, value: totals.get(label) ?? 0 }));
})();

const TOTAL_EVENTS = LOGS.reduce((sum, value) => sum + value, 0);
const TOTAL_EVENTS_LABEL = TOTAL_EVENTS.toLocaleString("en-US");

const RANGE_OPTIONS: SelectOption<"7" | "14" | "30">[] = [
  { value: "7", label: "Last 7 days" },
  { value: "14", label: "Last 14 days" },
  { value: "30", label: "Last 30 days" },
];

const BAR_OPTIONS: SelectOption<"weekday" | "7" | "14">[] = [
  { value: "weekday", label: "Weekday totals" },
  { value: "7", label: "Last 7 days" },
  { value: "14", label: "Last 14 days" },
];

const SPARK_TONE_OPTIONS: SelectOption<ChartTone>[] = [
  { value: "accent", label: "Accent" },
  { value: "success", label: "Success" },
  { value: "warning", label: "Warning" },
  { value: "danger", label: "Danger" },
  { value: "info", label: "Info" },
  { value: "neutral", label: "Neutral" },
];

const INITIAL_TIMELINE: readonly TimelineItem[] = [
  {
    id: "t1",
    title: "Updated settings",
    description: "Changed default visibility to workspace.",
    time: "2 min ago",
    dateTime: "2026-12-21T09:58:00Z",
    tone: "info",
  },
  {
    id: "t2",
    title: "Changed owner · Spectra",
    time: "18 min ago",
    dateTime: "2026-12-21T09:42:00Z",
    tone: "accent",
  },
  {
    id: "t3",
    title: "Saved a draft · Ripple",
    time: "46 min ago",
    dateTime: "2026-12-21T09:14:00Z",
    tone: "neutral",
  },
  {
    id: "t4",
    title: "Paused project · Vessel",
    description: "Deployments pause until checks pass.",
    time: "3 hr ago",
    dateTime: "2026-12-21T06:58:00Z",
    tone: "warning",
  },
];

const INITIAL_ACTIVITY: readonly ActivityItem[] = [
  {
    id: "a1",
    actor: "Enoch Chirima",
    action: "updated settings for",
    target: "Nexus",
    time: "2 min ago",
    dateTime: "2026-12-21T09:58:00Z",
    tone: "info",
    icon: <Settings2 size={14} />,
  },
  {
    id: "a2",
    actor: "Thandi Moyo",
    action: "created project",
    target: "Atlas",
    time: "18 min ago",
    dateTime: "2026-12-21T09:42:00Z",
    tone: "success",
    icon: <Plus size={14} />,
  },
  {
    id: "a3",
    actor: "Alex Kim",
    action: "paused project",
    target: "Vessel",
    time: "46 min ago",
    dateTime: "2026-12-21T09:14:00Z",
    tone: "warning",
    icon: <CircleAlert size={14} />,
  },
  {
    id: "a4",
    actor: "Jamie Chen",
    action: "deployed",
    target: "Spectra",
    time: "1 hr ago",
    dateTime: "2026-12-21T08:58:00Z",
    tone: "accent",
    icon: <RefreshCw size={14} />,
  },
];

/* --------------------------------- Demos --------------------------------- */

function LineChartDemo() {
  const [range, setRange] = useState<"7" | "14" | "30">("30");
  const [showArea, setShowArea] = useState(true);
  const days = Number(range);
  return (
    <div className="stack">
      <LineChart
        data={DAILY.slice(-days)}
        title="Daily events"
        description={`Last ${days} days`}
        label="Daily events"
        area={showArea}
        unit="events"
        height={210}
        actions={
          <>
            <Select
              aria-label="Date range"
              value={range}
              options={RANGE_OPTIONS}
              onChange={(next) => setRange(next)}
            />
            <Switch
              label="Area"
              checked={showArea}
              onChange={(event) => setShowArea(event.target.checked)}
            />
          </>
        }
      />
      <div className="pair-grid">
        <LineChart
          data={DAILY.slice(-7)}
          title="Compact"
          description="Last 7 days"
          compact
          area
          height={92}
          unit="events"
        />
        <LineChart data={[]} title="Empty" compact emptyMessage="No data yet" />
      </div>
    </div>
  );
}

function BarChartDemo() {
  const [mode, setMode] = useState<"weekday" | "7" | "14">("weekday");
  const view =
    mode === "weekday"
      ? {
          title: "Events by weekday",
          description: "Last 30 days",
          data: WEEKDAYS,
        }
      : mode === "7"
        ? {
            title: "Daily events",
            description: "Last 7 days",
            data: DAILY.slice(-7),
          }
        : {
            title: "Daily events",
            description: "Last 14 days",
            data: DAILY.slice(-14),
          };
  return (
    <div className="stack">
      <BarChart
        data={view.data}
        title={view.title}
        description={view.description}
        label={view.title}
        unit="events"
        height={210}
        actions={
          <Select
            aria-label="Bar data"
            value={mode}
            options={BAR_OPTIONS}
            onChange={(next) => setMode(next)}
          />
        }
      />
      <div className="pair-grid">
        <BarChart
          data={WEEKDAYS}
          title="Compact"
          compact
          height={92}
          unit="events"
        />
        <BarChart data={[]} title="Empty" compact emptyMessage="No data yet" />
      </div>
    </div>
  );
}

function SparklineDemo() {
  const [tone, setTone] = useState<ChartTone>("accent");
  const [showArea, setShowArea] = useState(true);
  return (
    <div className="stack">
      <Card className="stack-tight">
        <div className="row">
          <div className="stack-xs">
            <Text variant="ui">Daily events</Text>
            <Text variant="muted">Last 30 days</Text>
          </div>
          <div className="row start">
            <Select
              aria-label="Sparkline tone"
              value={tone}
              options={SPARK_TONE_OPTIONS}
              onChange={(next) => setTone(next)}
            />
            <Switch
              label="Area"
              checked={showArea}
              onChange={(event) => setShowArea(event.target.checked)}
            />
          </div>
        </div>
        <Sparkline
          data={DAILY}
          interactive
          label="Daily events"
          tone={tone}
          area={showArea}
          height={56}
          unit="events"
        />
      </Card>
      <div className="pair-grid">
        <Card className="stack-tight">
          <Text variant="ui">Compact</Text>
          <Sparkline
            data={LOGS.slice(-7)}
            compact
            tone="success"
            label="Last 7 days"
            height={22}
          />
        </Card>
        <Card className="stack-tight">
          <Text variant="ui">Empty</Text>
          <Sparkline
            data={[]}
            label="No samples"
            emptyLabel="No data yet"
            height={22}
          />
        </Card>
      </div>
    </div>
  );
}

function MetricDemo() {
  return (
    <div className="stack">
      <div className="stat-grid">
        <Metric
          label="Active projects"
          value="5"
          unit="/ 6"
          icon={<Layers size={16} />}
          delta={{ value: "+2", direction: "up", label: "this week" }}
          sparkline={{ data: [3, 3, 4, 4, 4, 5, 5], tone: "success" }}
        />
        <Metric
          label="Total events"
          value={TOTAL_EVENTS_LABEL}
          delta={{ value: "+8.4%", direction: "up", label: "30 days" }}
          sparkline={{ data: LOGS, tone: "accent" }}
        />
        <Metric
          label="Team members"
          value="8"
          delta={{ value: "+1", direction: "up", label: "this month" }}
          sparkline={{ data: [5, 5, 6, 6, 6, 7, 8], tone: "info" }}
        />
      </div>
      <div className="pair-grid">
        <Metric
          label="Open incidents"
          value="0"
          compact
          delta={{ value: "0", direction: "flat", label: "last 7 days" }}
          sparkline={{ data: [2, 1, 1, 0, 0, 0, 0], tone: "success" }}
        />
        <Metric label="Error rate" compact footer="No samples yet" />
      </div>
    </div>
  );
}

function TimelineDemo() {
  const [items, setItems] = useState<TimelineItem[]>(() => [
    ...INITIAL_TIMELINE,
  ]);
  const [next, setNext] = useState(1);
  function add() {
    setItems((previous) => [
      {
        id: `new-${next}`,
        title: `Deployed Nexus · Preview ${next}`,
        time: "Just now",
        tone: "success",
      },
      ...previous,
    ]);
    setNext((value) => value + 1);
  }
  return (
    <div className="stack">
      <Timeline
        title="Recent activity"
        description="Workspace events, newest first"
        label="Recent activity"
        items={items}
        emptyMessage="No events yet"
        actions={
          <Button size="sm" onClick={add}>
            <Plus />
            Log event
          </Button>
        }
      />
      <div className="pair-grid">
        <Timeline
          compact
          title="Compact"
          items={INITIAL_TIMELINE.slice(0, 2)}
        />
        <Timeline
          compact
          title="Empty"
          items={[]}
          emptyMessage="No events yet"
        />
      </div>
    </div>
  );
}

function ActivityFeedDemo() {
  const [items, setItems] = useState<ActivityItem[]>(() => [
    ...INITIAL_ACTIVITY,
  ]);
  const [next, setNext] = useState(1);
  function add() {
    setItems((previous) => [
      {
        id: `new-${next}`,
        actor: "Lerato Ndlovu",
        action: "added a note to",
        target: "Nexus",
        time: "Just now",
        tone: "info",
        icon: <FileText size={14} />,
      },
      ...previous,
    ]);
    setNext((value) => value + 1);
  }
  return (
    <div className="stack">
      <ActivityFeed
        title="Workspace activity"
        description="Audit trail, newest first"
        label="Workspace activity"
        items={items}
        emptyMessage="No activity yet"
        actions={
          <Button size="sm" onClick={add}>
            <Plus />
            Add event
          </Button>
        }
      />
      <div className="pair-grid">
        <ActivityFeed
          compact
          title="Compact"
          items={INITIAL_ACTIVITY.slice(0, 2)}
        />
        <ActivityFeed
          compact
          title="Empty"
          items={[]}
          emptyMessage="No activity yet"
        />
      </div>
    </div>
  );
}

/* -------------------------------- Previews ------------------------------- */

const PREVIEW_LINE = DAILY.slice(-12);

/* --------------------------------- Specs --------------------------------- */

export const chartsSpecs: ComponentSpec[] = [
  {
    id: "line-chart",
    title: "LineChart",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/charts",
    summary:
      "Responsive SVG trend line with optional area, hover and keyboard values.",
    previews: [
      {
        name: "Line chart",
        group: "Data",
        keywords: "area trend events hover keyboard svg",
        example: (
          <LineChart
            data={PREVIEW_LINE}
            title="Daily events"
            description="Last 12 days"
            area
            compact
            height={108}
            unit="events"
          />
        ),
      },
    ],
    demo: LineChartDemo,
    props: [
      {
        name: "data",
        type: "readonly ChartDatum[]",
        defaultValue: "—",
        notes: "Points with label and numeric value; empty shows emptyMessage",
      },
      {
        name: "area",
        type: "boolean",
        defaultValue: "false",
        notes: "Adds a soft fill beneath the line",
      },
      {
        name: "title / description",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Panel heading; a string title names the chart",
      },
      {
        name: "label",
        type: "string",
        defaultValue: "title or 'Line chart'",
        notes: "Accessible name for the interactive plot",
      },
      {
        name: "unit",
        type: "string",
        defaultValue: "—",
        notes: "Appended to values in tooltip and announcements",
      },
      {
        name: "formatValue",
        type: "(value: number) => string",
        defaultValue: "en-US, 2 decimals",
        notes: "Formats ticks, hover and live values",
      },
      {
        name: "compact / height",
        type: "boolean / number",
        defaultValue: "false / 184",
        notes: "Tighter panel or plot height in px",
      },
      {
        name: "emptyMessage",
        type: "ReactNode",
        defaultValue: "'No data yet'",
        notes: "Shown when no finite points exist",
      },
    ],
    accessibility: [
      "The plot is focusable: Left/Right, Home/End and Escape update or clear the active value.",
      "Pointer hover, tap and keyboard changes are announced through a polite live region.",
      "Ticks use type tokens with an 11px floor; the SVG scales to its container.",
    ],
    code: `import { LineChart } from '@kasitek-labs/design/charts'

<LineChart
  data={daily}
  title="Daily events"
  area
  unit="events"
  height={210}
/>`,
  },
  {
    id: "bar-chart",
    title: "BarChart",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/charts",
    summary:
      "Responsive SVG column chart with highlighted hover and keyboard values.",
    previews: [
      {
        name: "Bar chart",
        group: "Data",
        keywords: "columns weekday bars hover keyboard svg",
        example: (
          <BarChart
            data={WEEKDAYS}
            title="Events by weekday"
            compact
            height={108}
            unit="events"
          />
        ),
      },
    ],
    demo: BarChartDemo,
    props: [
      {
        name: "data",
        type: "readonly ChartDatum[]",
        defaultValue: "—",
        notes: "Points with label and numeric value; empty shows emptyMessage",
      },
      {
        name: "title / description",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Panel heading; a string title names the chart",
      },
      {
        name: "label",
        type: "string",
        defaultValue: "title or 'Bar chart'",
        notes: "Accessible name for the interactive plot",
      },
      {
        name: "unit",
        type: "string",
        defaultValue: "—",
        notes: "Appended to values in tooltip and announcements",
      },
      {
        name: "formatValue",
        type: "(value: number) => string",
        defaultValue: "en-US, 2 decimals",
        notes: "Formats ticks, hover and live values",
      },
      {
        name: "compact / height",
        type: "boolean / number",
        defaultValue: "false / 184",
        notes: "Tighter panel or plot height in px",
      },
      {
        name: "emptyMessage",
        type: "ReactNode",
        defaultValue: "'No data yet'",
        notes: "Shown when no finite points exist",
      },
    ],
    accessibility: [
      "The plot is focusable: Left/Right, Home/End and Escape move or clear the active bar.",
      "Hover, tap and keyboard changes highlight the bar and update a polite live region.",
      "Bars share a zero baseline and a responsive SVG grid with 11px-floor labels.",
    ],
    code: `import { BarChart } from '@kasitek-labs/design/charts'

<BarChart
  data={weekdays}
  title="Events by weekday"
  unit="events"
  compact
/>`,
  },
  {
    id: "sparkline",
    title: "Sparkline",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/charts",
    summary:
      "Inline SVG trend with tone tokens and optional interactive value inspection.",
    previews: [
      {
        name: "Sparkline",
        group: "Data",
        keywords: "inline trend mini chart tone area",
        example: (
          <Sparkline
            data={DAILY}
            label="Daily events trend"
            tone="accent"
            height={48}
          />
        ),
      },
    ],
    demo: SparklineDemo,
    props: [
      {
        name: "data",
        type: "readonly number[] | readonly ChartDatum[]",
        defaultValue: "—",
        notes: "Values or labelled points; empty shows a dash",
      },
      {
        name: "tone",
        type: "ChartTone",
        defaultValue: "'accent'",
        notes: "accent, success, warning, danger, info or neutral",
      },
      {
        name: "area",
        type: "boolean",
        defaultValue: "true",
        notes: "Soft fill beneath the line",
      },
      {
        name: "interactive",
        type: "boolean",
        defaultValue: "false",
        notes: "Adds focus, hover, arrow-key tooltip and live values",
      },
      {
        name: "label / emptyLabel",
        type: "string",
        defaultValue: "'Sparkline' / 'No data'",
        notes: "Accessible name and empty-state text",
      },
      {
        name: "unit / formatValue",
        type: "string / formatter",
        defaultValue: "—",
        notes: "Formats tooltip and announced values",
      },
      {
        name: "compact / height",
        type: "boolean / number",
        defaultValue: "false / 32",
        notes: "Inline size controls; height in px",
      },
    ],
    accessibility: [
      "Interactive sparklines support Left/Right, Home/End, Escape, hover and tap.",
      "Static sparklines expose role='img' with latest, low and high values.",
      "Tone never carries meaning alone; values remain available as text.",
    ],
    code: `import { Sparkline } from '@kasitek-labs/design/charts'

<Sparkline
  data={daily}
  interactive
  tone="accent"
  height={56}
  label="Daily events"
/>`,
  },
  {
    id: "metric",
    title: "Metric",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/charts",
    summary:
      "Compact stat tile with delta, optional sparkline and empty state.",
    previews: [
      {
        name: "Metric",
        group: "Data",
        keywords: "stat kpi delta trend number",
        example: (
          <Metric
            label="Total events"
            value={TOTAL_EVENTS_LABEL}
            delta={{ value: "+8.4%", direction: "up", label: "30 days" }}
            sparkline={{ data: LOGS, tone: "accent" }}
            compact
          />
        ),
      },
    ],
    demo: MetricDemo,
    props: [
      {
        name: "label",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Metric name",
      },
      {
        name: "value / unit",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Primary value and trailing unit; missing value shows —",
      },
      {
        name: "delta",
        type: "MetricDelta",
        defaultValue: "—",
        notes: "value, direction (up/down/flat), tone and label",
      },
      {
        name: "sparkline",
        type: "MetricSparkline",
        defaultValue: "—",
        notes: "Non-interactive trend with data, tone, area and label",
      },
      {
        name: "icon / visual / footer",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Optional icon, custom visual or footnote",
      },
      {
        name: "compact",
        type: "boolean",
        defaultValue: "false",
        notes: "Tighter tile with a smaller value",
      },
    ],
    accessibility: [
      "Delta pairs an arrow with hidden direction text, so tone is never the only signal.",
      "Missing values show an em dash and a data-empty state.",
      "Values use tabular figures and scale with provider type tokens.",
    ],
    code: `import { Metric } from '@kasitek-labs/design/charts'

<Metric
  label="Total events"
  value="2,117"
  delta={{ value: '+8.4%', direction: 'up', label: '30 days' }}
  sparkline={{ data: daily, tone: 'accent' }}
/>`,
  },
  {
    id: "timeline",
    title: "Timeline",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/charts",
    summary:
      "Ordered event history with tones, times, descriptions and empty state.",
    previews: [
      {
        name: "Timeline",
        group: "Data",
        keywords: "history events activity list time",
        example: (
          <Timeline
            title="Recent activity"
            compact
            items={INITIAL_TIMELINE.slice(0, 3)}
          />
        ),
      },
    ],
    demo: TimelineDemo,
    props: [
      {
        name: "items",
        type: "readonly TimelineItem[]",
        defaultValue: "—",
        notes: "title, optional description, time, dateTime, tone and meta",
      },
      {
        name: "title / description / actions",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Optional panel header; string title names the list",
      },
      {
        name: "label",
        type: "string",
        defaultValue: "title or 'Timeline'",
        notes: "Accessible name for the ordered list",
      },
      {
        name: "compact",
        type: "boolean",
        defaultValue: "false",
        notes: "Tighter row spacing and padding",
      },
      {
        name: "emptyMessage",
        type: "ReactNode",
        defaultValue: "'No events yet'",
        notes: "Shown when items is empty",
      },
    ],
    accessibility: [
      "Renders as a named ordered list; times use <time> when dateTime is supplied.",
      "Markers are decorative and tone is reinforced by the event text.",
      "The empty state is exposed with role='status'.",
    ],
    code: `import { Timeline } from '@kasitek-labs/design/charts'

<Timeline
  title="Recent activity"
  items={[
    { title: 'Updated settings', time: '2 min ago', tone: 'info' },
  ]}
/>`,
  },
  {
    id: "activity-feed",
    title: "ActivityFeed",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/charts",
    summary:
      "Audit-style activity list with actors, actions, targets, icons and times.",
    previews: [
      {
        name: "Activity feed",
        group: "Data",
        keywords: "audit actors actions log events list",
        example: (
          <ActivityFeed
            title="Workspace activity"
            compact
            items={INITIAL_ACTIVITY.slice(0, 2)}
          />
        ),
      },
    ],
    demo: ActivityFeedDemo,
    props: [
      {
        name: "items",
        type: "readonly ActivityItem[]",
        defaultValue: "—",
        notes: "actor, action, optional target, time, icon, tone, description",
      },
      {
        name: "title / description / actions",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Optional panel header; string title names the list",
      },
      {
        name: "label",
        type: "string",
        defaultValue: "title or 'Activity'",
        notes: "Accessible name for the ordered list",
      },
      {
        name: "compact",
        type: "boolean",
        defaultValue: "false",
        notes: "Tighter rows with a smaller marker",
      },
      {
        name: "emptyMessage",
        type: "ReactNode",
        defaultValue: "'No activity yet'",
        notes: "Shown when items is empty",
      },
    ],
    accessibility: [
      "Renders as a named ordered list with actor, action and target as readable text.",
      "Icons and markers are decorative; tone is paired with the activity wording.",
      "The empty state is exposed with role='status'.",
    ],
    code: `import { ActivityFeed } from '@kasitek-labs/design/charts'

<ActivityFeed
  title="Workspace activity"
  items={[
    { actor: 'Enoch Chirima', action: 'updated', target: 'Nexus', time: '2 min ago' },
  ]}
/>`,
  },
];

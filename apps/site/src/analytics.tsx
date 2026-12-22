import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Badge,
  Button,
  Select,
  Switch,
  type SelectOption,
} from "@kasitek-labs/design";
import {
  ChartDataTable,
  MultiSeriesChart,
  type ChartSeries,
} from "@kasitek-labs/design/charts";
import {
  Conversation,
  ConversationComposer,
  ExecutionLog,
  ExecutionTrace,
  ToolApproval,
  type ApprovalStatus,
  type ConversationMessage,
  type ExecutionLogEntry,
  type ExecutionStep,
  type ExecutionStepStatus,
} from "@kasitek-labs/design/chat";
import { Markdown } from "@kasitek-labs/design/editor";
import type { ComponentSpec } from "./components/DocParts";

/* -------------------------------------------------------------------------- */
/* Fixtures                                                                   */
/* -------------------------------------------------------------------------- */

const CAMPAIGN_LABELS = ["W1", "W2", "W3", "W4", "W5", "W6"] as const;

const CAMPAIGN_SERIES: readonly ChartSeries[] = [
  {
    id: "control",
    name: "Control",
    values: [4.1, 4.4, 4.0, 4.9, 5.2, 5.0],
    unit: "%",
    tone: "neutral",
    delta: {
      value: "+0.9 pp",
      direction: "up",
      tone: "success",
      label: "vs W1",
    },
  },
  {
    id: "treatment",
    name: "Treatment",
    values: [4.2, 5.1, null, 5.8, 6.4, 6.1],
    unit: "%",
    tone: "accent",
    delta: {
      value: "+1.9 pp",
      direction: "up",
      tone: "success",
      label: "vs W1",
    },
  },
  {
    id: "net",
    name: "Net lift",
    values: [0.1, 0.7, -0.3, 0.9, 1.2, 1.1],
    unit: "pp",
    tone: "info",
    delta: {
      value: "+1.0 pp",
      direction: "up",
      tone: "success",
      label: "vs W1",
    },
  },
];

const EVALUATION_LABELS = ["Baseline", "v1.2", "v1.3", "v2.0", "v2.1"] as const;

const EVALUATION_SERIES: readonly ChartSeries[] = [
  {
    id: "accuracy",
    name: "Accuracy",
    values: [71.2, 74.5, 73.8, 79.1, null],
    unit: "%",
    tone: "accent",
    delta: {
      value: "+7.9 pp",
      direction: "up",
      tone: "success",
      label: "vs baseline",
    },
  },
  {
    id: "safety",
    name: "Safety pass",
    values: [98.0, 98.4, 97.1, 99.2, 99.0],
    unit: "%",
    tone: "success",
    delta: {
      value: "+1.0 pp",
      direction: "up",
      tone: "success",
      label: "vs baseline",
    },
  },
  {
    id: "delta",
    name: "Judge delta",
    values: [0, 3.3, 2.6, 7.9, -1.4],
    unit: "pp",
    tone: "warning",
    delta: {
      value: "-1.4 pp",
      direction: "down",
      tone: "warning",
      label: "latest vs baseline",
    },
  },
];

const FIXTURE_OPTIONS: SelectOption<"campaign" | "evaluation">[] = [
  { value: "campaign", label: "Campaign" },
  { value: "evaluation", label: "Evaluation" },
];

const CHART_TYPE_OPTIONS: SelectOption<"line" | "bar">[] = [
  { value: "line", label: "Line" },
  { value: "bar", label: "Bar" },
];

function fixtureView(fixture: "campaign" | "evaluation") {
  return fixture === "campaign"
    ? {
        title: "Campaign conversion by week",
        description: "Synthetic Ripple campaign · % conversion, net lift in pp",
        caption:
          "Campaign conversion fixture values (percent and percentage points)",
        labels: CAMPAIGN_LABELS,
        series: CAMPAIGN_SERIES,
      }
    : {
        title: "Evaluation scores by build",
        description:
          "Synthetic Spectra evaluation · missing latest point and negative delta",
        caption: "Evaluation fixture values (percent and percentage points)",
        labels: EVALUATION_LABELS,
        series: EVALUATION_SERIES,
      };
}

/* -------------------------------------------------------------------------- */
/* Demos                                                                      */
/* -------------------------------------------------------------------------- */

function MultiSeriesChartDemo() {
  const [fixture, setFixture] = useState<"campaign" | "evaluation">("campaign");
  const [chartType, setChartType] = useState<"line" | "bar">("bar");
  const [showTable, setShowTable] = useState(true);
  const view = fixtureView(fixture);
  return (
    <div className="stack" data-demo="multi-series">
      <MultiSeriesChart
        labels={view.labels}
        series={view.series}
        chartType={chartType}
        title={view.title}
        description={view.description}
        label={view.title}
        height={220}
        actions={
          <>
            <Select
              aria-label="Chart fixture"
              value={fixture}
              options={FIXTURE_OPTIONS}
              onChange={(next) => setFixture(next)}
            />
            <Select
              aria-label="Chart type"
              value={chartType}
              options={CHART_TYPE_OPTIONS}
              onChange={(next) => setChartType(next)}
            />
            <Switch
              label="Show data table"
              checked={showTable}
              onChange={(event) => setShowTable(event.target.checked)}
            />
          </>
        }
      />
      {showTable ? (
        <ChartDataTable
          labels={view.labels}
          series={view.series}
          caption={view.caption}
          label={view.title}
          compact
        />
      ) : null}
    </div>
  );
}

function ChartDataTableDemo() {
  const [fixture, setFixture] = useState<"campaign" | "evaluation">("campaign");
  const [showDeltas, setShowDeltas] = useState(true);
  const view = fixtureView(fixture);
  return (
    <div className="stack" data-demo="chart-data-table">
      <ChartDataTable
        labels={view.labels}
        series={view.series}
        title={view.title}
        description={view.description}
        caption={view.caption}
        label={view.title}
        showDeltas={showDeltas}
        actions={
          <>
            <Select
              aria-label="Table fixture"
              value={fixture}
              options={FIXTURE_OPTIONS}
              onChange={(next) => setFixture(next)}
            />
            <Switch
              label="Show deltas"
              checked={showDeltas}
              onChange={(event) => setShowDeltas(event.target.checked)}
            />
          </>
        }
      />
    </div>
  );
}

const INITIAL_TRACE_LOGS: readonly ExecutionLogEntry[] = [
  {
    id: "trace-log-1",
    time: "12:04:01",
    dateTime: "2026-12-22T12:04:01Z",
    level: "info",
    source: "runner",
    message: "Loaded synthetic campaign and evaluation fixtures.",
  },
  {
    id: "trace-log-2",
    time: "12:04:02",
    dateTime: "2026-12-22T12:04:02Z",
    level: "warning",
    source: "sandbox",
    message: "Network access disabled for this run.",
    meta: "Host-controlled sandbox flag · no requests left the browser.",
  },
  {
    id: "trace-log-3",
    time: "12:04:04",
    dateTime: "2026-12-22T12:04:04Z",
    level: "error",
    source: "judge",
    message: "429 rate limit from local mock. Retry stays under host control.",
  },
];

function ExecutionTraceDemo() {
  const [phase, setPhase] = useState<ExecutionStepStatus>("error");
  const [attempt, setAttempt] = useState(1);
  const [live, setLive] = useState(false);
  const [sandboxed, setSandboxed] = useState(true);
  const [approval, setApproval] = useState<ApprovalStatus>("pending");
  const [logs, setLogs] = useState<ExecutionLogEntry[]>(() => [
    ...INITIAL_TRACE_LOGS,
  ]);
  const timerRef = useRef<number | null>(null);
  const inFlightRef = useRef(false);
  const seqRef = useRef(3);
  const approvalRef = useRef<ApprovalStatus>("pending");
  approvalRef.current = approval;

  useEffect(
    () => () => {
      if (timerRef.current != null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  function addLog(
    level: ExecutionLogEntry["level"],
    source: string,
    message: string,
  ) {
    const id = `trace-log-${++seqRef.current}`;
    const seconds = seqRef.current;
    setLogs((previous) => [
      ...previous,
      {
        id,
        time: `12:04:${String(seconds).padStart(2, "0")}`,
        dateTime: `2026-12-22T12:04:${String(seconds).padStart(2, "0")}Z`,
        level,
        source,
        message,
      },
    ]);
  }

  function retryFailedStep(id: string) {
    if (id !== "judge" || inFlightRef.current || phase === "running") return;
    inFlightRef.current = true;
    const nextAttempt = attempt + 1;
    setPhase("running");
    setAttempt(nextAttempt);
    addLog(
      "info",
      "host",
      `Retry requested for judge call (attempt ${nextAttempt}).`,
    );
    if (timerRef.current != null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      inFlightRef.current = false;
      setPhase("success");
      addLog(
        "info",
        "judge",
        `Attempt ${nextAttempt} completed: score 0.87, passing the fixture.`,
      );
    }, 360);
  }

  function replayFailure() {
    if (timerRef.current != null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    inFlightRef.current = false;
    setPhase("error");
    addLog(
      "warning",
      "host",
      "Replayed the failed judge call for verification.",
    );
  }

  function decideApproval(next: ApprovalStatus) {
    if (approvalRef.current !== "pending") return;
    setApproval(next);
    addLog(
      "info",
      "host",
      next === "approved"
        ? "Approval granted by host; the run is queued in the demo."
        : "Approval denied by host; the judge step will be skipped.",
    );
  }

  function resetApproval() {
    setApproval("pending");
    addLog("info", "host", "Approval returned to pending.");
  }

  const steps: readonly ExecutionStep[] = useMemo(
    () => [
      {
        id: "prepare",
        name: "Prepare evaluation bundle",
        description:
          "Loaded the synthetic fixture and checked required fields.",
        status: "success",
        duration: "0.4s",
        input: '{"fixture":"eval-018","campaign":"ripple-spring"}',
        output: "Loaded 24 synthetic evaluation rows.",
      },
      {
        id: "judge",
        name: "Call judge model",
        description:
          phase === "error"
            ? "The local mock returned a rate-limit failure. Retry is yours to trigger."
            : phase === "running"
              ? "Waiting for the host-controlled retry to finish."
              : "Retry completed and recorded a passing score.",
        status: phase,
        duration:
          phase === "success"
            ? `${(0.5 + attempt * 0.2).toFixed(1)}s`
            : undefined,
        input: `{"fixture":"eval-018","attempt":${attempt}}`,
        output:
          phase === "success"
            ? '{"score":0.87,"pass":true,"attempts":' + attempt + "}"
            : undefined,
        error:
          phase === "error"
            ? "Rate limited by local mock (429). No result was recorded."
            : undefined,
        defaultOpen: true,
      },
      {
        id: "publish",
        name: "Publish evaluation report",
        description: "Writes the summary only after the host confirms the run.",
        status: phase === "success" ? "success" : "pending",
        duration: phase === "success" ? "0.2s" : undefined,
        output:
          phase === "success"
            ? "Report ready · 24 rows · 1 missing value labelled No data."
            : undefined,
      },
    ],
    [phase, attempt],
  );

  return (
    <div className="stack" data-demo="execution-trace">
      <div className="kt-chat-demo-row">
        <Switch
          label="Live updates"
          checked={live}
          onChange={(event) => setLive(event.target.checked)}
        />
        <Switch
          label="Sandboxed"
          checked={sandboxed}
          onChange={(event) => setSandboxed(event.target.checked)}
        />
        <Button size="sm" onClick={replayFailure}>
          Replay failed call
        </Button>
        {approval !== "pending" ? (
          <Button size="sm" onClick={resetApproval}>
            Reset approval
          </Button>
        ) : null}
      </div>
      <ExecutionTrace
        title="Evaluation run trace"
        description="Execution steps, logs and approval stay host-controlled."
        label="Evaluation run trace"
        steps={steps}
        logs={logs}
        logsTitle="Run logs"
        live={live}
        sandboxed={sandboxed}
        onRetryStep={retryFailedStep}
        approval={
          <ToolApproval
            title="Run judge model on the synthetic evaluation fixture?"
            detail="Sandboxed local mock · no network or file changes"
            status={approval}
            onApprove={() => decideApproval("approved")}
            onDeny={() => decideApproval("denied")}
            approvedText="Approved · run queued in host"
            deniedText="Denied · step skipped"
          />
        }
      />
    </div>
  );
}

const INITIAL_LOG_ENTRIES: readonly ExecutionLogEntry[] = [
  {
    id: "log-1",
    time: "12:01:03",
    dateTime: "2026-12-22T12:01:03Z",
    level: "debug",
    source: "loader",
    message:
      "Parsed fixture manifest: campaign, evaluation. No credentials or customer rows included.",
  },
  {
    id: "log-2",
    time: "12:01:04",
    dateTime: "2026-12-22T12:01:04Z",
    level: "info",
    source: "runner",
    message: "Started evaluation batch 42 with 24 synthetic examples.",
  },
  {
    id: "log-3",
    time: "12:01:06",
    dateTime: "2026-12-22T12:01:06Z",
    level: "warning",
    source: "policy",
    message: "Retention policy mismatch: sandbox output is memory-only.",
  },
  {
    id: "log-4",
    time: "12:01:09",
    dateTime: "2026-12-22T12:01:09Z",
    level: "error",
    source: "judge",
    message:
      "Rate limit reached for local mock. The host decides whether to retry.",
    meta: "The host can replay the failed call from the execution trace.",
  },
];

function ExecutionLogDemo() {
  const [entries, setEntries] = useState<ExecutionLogEntry[]>(() => [
    ...INITIAL_LOG_ENTRIES,
  ]);
  const [live, setLive] = useState(false);
  const seqRef = useRef(4);

  function append(
    level: ExecutionLogEntry["level"],
    source: string,
    message: string,
  ) {
    const next = ++seqRef.current;
    setEntries((previous) => [
      ...previous,
      {
        id: `log-${next}`,
        time: `12:01:${String(next + 9).padStart(2, "0")}`,
        dateTime: `2026-12-22T12:01:${String(next + 9).padStart(2, "0")}Z`,
        level,
        source,
        message,
      },
    ]);
  }

  return (
    <div className="stack" data-demo="execution-log">
      <div className="kt-chat-demo-row">
        <Switch
          label="Live updates"
          checked={live}
          onChange={(event) => setLive(event.target.checked)}
        />
        <Button
          size="sm"
          onClick={() =>
            append(
              "warning",
              "policy",
              "Warning: output preview truncated in the quiet viewer.",
            )
          }
        >
          Append warning
        </Button>
        <Button
          size="sm"
          onClick={() =>
            append(
              "error",
              "judge",
              "Error: evaluation batch 43 failed before scoring.",
            )
          }
        >
          Append error
        </Button>
      </div>
      <ExecutionLog
        title="Worker log"
        description="Filter by level and inspect timestamps, source and long messages."
        label="Worker log"
        entries={entries}
        live={live}
        maxHeight={220}
      />
    </div>
  );
}

/* ---------------------------- Streamed response --------------------------- */

const STREAM_CHUNK = 8;
const STREAM_MS = 25;

const INITIAL_STREAM_MESSAGES: readonly ConversationMessage[] = [
  {
    id: "seed-1",
    role: "user",
    author: "You",
    time: "09:41",
    content: "Which release candidate is ready for review?",
  },
  {
    id: "seed-2",
    role: "assistant",
    author: "Nexus",
    time: "09:41",
    content: (
      <Markdown
        source={
          "Nexus 1.4 is ready for a **local review** once the preview cache check passes.\n\n- Deploy preview retries are understood.\n- Billing flag remains off in staging.\n\n```ts\nconst status = evaluate({ retries: 2, sandbox: true });\nconsole.log(status.missing, status.passed);\n```"
        }
      />
    ),
  },
  {
    id: "seed-3",
    role: "user",
    author: "You",
    time: "09:42",
    content: "Show the failing check and the long code sample.",
  },
  {
    id: "seed-4",
    role: "assistant",
    author: "Nexus",
    time: "09:42",
    content: (
      <Markdown
        source={
          "The failing check is a **cache miss** in the preview step.\n\n```ts\nexport function evaluate(fixture: Fixture, options: { retries: number; sandbox: boolean }) {\n  const rows = fixture.rows.map((row, index) => ({ ...row, index, missing: row.value == null }));\n  return rows.filter((row) => !row.missing).map((row) => {\n    // A deliberately long line verifies code blocks scroll locally instead of widening a 320px page.\n    return options.sandbox ? { ...row, status: 'sandboxed', retries: options.retries, url: 'https://example.invalid/evaluation/' + row.id + '/' + index } : { ...row, status: 'host', retries: options.retries };\n  });\n}\n```"
        }
      />
    ),
  },
  {
    id: "seed-5",
    role: "user",
    author: "You",
    time: "09:43",
    content: "Compare the evaluation delta with the campaign lift.",
  },
  {
    id: "seed-6",
    role: "assistant",
    author: "Nexus",
    time: "09:43",
    content: (
      <Markdown
        source={
          "The **evaluation delta** moved from 0 to +7.9 pp then down to -1.4 pp. The campaign net lift missed one treatment point (labelled No data) and dips to -0.3 pp in W3 before recovering.\n\nBoth fixtures have accessible table equivalents using units and deltas."
        }
      />
    ),
  },
];

function streamedAnswer(prompt: string, variant: number) {
  const quote =
    prompt.replace(/\s+/g, " ").trim().slice(0, 64) || "evaluation run";
  return [
    `### Local mock reply${variant > 0 ? ` · attempt ${variant + 1}` : ""}`,
    "",
    `Processed **${quote}** without sending anything outside the browser.`,
    "",
    "1. Loaded the synthetic fixture.",
    "2. Replayed the failed step once.",
    "3. Kept approvals, sandbox and live state under host control.",
    "",
    "Raw HTML is skipped: <img src=x onerror=alert(1)>",
    "",
    "Blocked [unsafe link](javascript:alert) and [safe docs](https://kasitek.co.za).",
    "",
    "```ts",
    "export function evaluate(fixture: Fixture, options: { retries: number; sandbox: boolean }) {",
    "  const rows = fixture.rows.map((row, index) => ({ ...row, index, missing: row.value == null }));",
    "  return rows.filter((row) => !row.missing).map((row) => {",
    "    // A long line verifies code blocks scroll locally rather than widening the page at 320px.",
    "    return options.sandbox ? { ...row, status: 'sandboxed', retries: options.retries, url: 'https://example.invalid/evaluation/' + row.id + '/' + index } : { ...row, status: 'host', retries: options.retries };",
    "  });",
    "}",
    "```",
    "",
    "**Done.** Still local only.",
    ...(variant > 0 ? ["", "_Regenerated from the same user message._"] : []),
  ].join("\n");
}

function StreamedResponseDemo() {
  const [messages, setMessages] = useState<ConversationMessage[]>(() => [
    ...INITIAL_STREAM_MESSAGES,
  ]);
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [status, setStatus] = useState("Ready");
  const [error, setError] = useState<string | null>(null);
  const [anchor, setAnchor] = useState(true);
  const [failNext, setFailNext] = useState(false);
  const timerRef = useRef<number | null>(null);
  const streamRef = useRef<{
    id: string;
    full: string;
    index: number;
  } | null>(null);
  const seqRef = useRef(10);
  const lastPromptRef = useRef<{ prompt: string; id: string } | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current != null) window.clearInterval(timerRef.current);
    },
    [],
  );

  function cancelTimer() {
    if (timerRef.current != null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  function startStream(id: string, prompt: string, variant: number) {
    cancelTimer();
    const full = streamedAnswer(prompt, variant);
    streamRef.current = { id, full, index: 0 };
    setStreaming(true);
    setStatus("Reply streaming");
    setMessages((previous) =>
      previous.map((message) =>
        message.id === id
          ? {
              ...message,
              busy: true,
              busyLabel: "Responding…",
              content: <Markdown source="" />,
            }
          : message,
      ),
    );
    timerRef.current = window.setInterval(() => {
      const current = streamRef.current;
      if (!current || current.id !== id) return;
      current.index = Math.min(
        current.full.length,
        current.index + STREAM_CHUNK,
      );
      const source = current.full.slice(0, current.index);
      const complete = current.index >= current.full.length;
      setMessages((previous) =>
        previous.map((message) =>
          message.id === id
            ? {
                ...message,
                busy: !complete,
                busyLabel: "Responding…",
                content: <Markdown source={source} />,
              }
            : message,
        ),
      );
      if (complete) {
        cancelTimer();
        streamRef.current = null;
        setStreaming(false);
        setStatus("Reply complete");
      }
    }, STREAM_MS);
  }

  function dispatchSend(prompt: string) {
    const userId = `user-${++seqRef.current}`;
    const assistantId = `assistant-${++seqRef.current}`;
    lastPromptRef.current = { prompt, id: assistantId };
    setDraft("");
    setError(null);
    setMessages((previous) => [
      ...previous,
      {
        id: userId,
        role: "user",
        author: "You",
        time: "now",
        content: prompt,
      },
      {
        id: assistantId,
        role: "assistant",
        author: "Nexus",
        badge: <Badge>Local mock</Badge>,
        time: "now",
        content: <Markdown source="" />,
      },
    ]);
    startStream(assistantId, prompt, 0);
  }

  function send(text: string) {
    if (streaming || streamRef.current) return;
    const prompt = text.trim();
    if (!prompt) return;
    if (failNext) {
      lastPromptRef.current = { prompt, id: "" };
      setError("Model request failed in preview. Retry keeps your draft.");
      setStatus("Message not sent. Retry available.");
      return;
    }
    dispatchSend(prompt);
  }

  function stopStream() {
    const current = streamRef.current;
    if (!current) return;
    cancelTimer();
    streamRef.current = null;
    const partial = current.full.slice(0, current.index);
    const source = partial
      ? `${partial}\n\n_Stopped by host._`
      : "_Stopped by host._";
    setMessages((previous) =>
      previous.map((message) =>
        message.id === current.id
          ? { ...message, busy: false, content: <Markdown source={source} /> }
          : message,
      ),
    );
    setStreaming(false);
    setStatus("Reply stopped");
  }

  function retryError() {
    if (streaming || streamRef.current) return;
    const prompt = draft.trim() || lastPromptRef.current?.prompt || "";
    if (!prompt) return;
    setError(null);
    setFailNext(false);
    setDraft("");
    dispatchSend(prompt);
  }

  function dismissError() {
    setError(null);
    setStatus("Error dismissed");
  }

  function retryMessage(message: ConversationMessage) {
    if (streaming || streamRef.current || message.role !== "assistant") return;
    const index = messages.findIndex((item) => item.id === message.id);
    let prompt = "";
    for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
      const candidate = messages[cursor];
      if (candidate?.role === "user") {
        if (typeof candidate.content === "string") prompt = candidate.content;
        break;
      }
    }
    if (!prompt)
      prompt = lastPromptRef.current?.prompt ?? "Retry evaluation run";
    const nextVariant = (message.regenerated ?? 0) + 1;
    lastPromptRef.current = { prompt, id: message.id };
    setError(null);
    setMessages((previous) =>
      previous.map((item) =>
        item.id === message.id ? { ...item, regenerated: nextVariant } : item,
      ),
    );
    startStream(message.id, prompt, nextVariant);
  }

  function resetThread() {
    cancelTimer();
    streamRef.current = null;
    setStreaming(false);
    setStatus("Conversation reset");
    setError(null);
    setFailNext(false);
    setDraft("");
    setMessages([...INITIAL_STREAM_MESSAGES]);
  }

  return (
    <div className="stack" data-demo="streamed-response">
      <div className="kt-chat-demo-row">
        <Switch
          label="Anchor to latest"
          checked={anchor}
          onChange={(event) => setAnchor(event.target.checked)}
        />
        <Switch
          label="Fail next send"
          checked={failNext}
          onChange={(event) => setFailNext(event.target.checked)}
        />
        <Button size="sm" onClick={resetThread}>
          Reset conversation
        </Button>
      </div>
      <Conversation
        title="Streamed reply preview"
        badge={<Badge>Local mock</Badge>}
        branches={[{ id: "main", label: "main", messages }]}
        activeBranch="main"
        onRetry={retryMessage}
        status={status}
        scrollAnchor={anchor}
        scrollMaxHeight={260}
      />
      <ConversationComposer
        variant="standard"
        label="Streamed message"
        placeholder="Ask about the evaluation run…"
        value={draft}
        onChange={setDraft}
        onSend={send}
        onStop={stopStream}
        streaming={streaming}
        error={error ? { message: error } : null}
        onRetry={retryError}
        onDismissError={dismissError}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Gallery previews                                                           */
/* -------------------------------------------------------------------------- */

function Preview({ children }: { children: ReactNode }) {
  return <div style={{ width: "100%", minWidth: 0 }}>{children}</div>;
}

const campaignPreview = fixtureView("campaign");
const evaluationPreview = fixtureView("evaluation");

/* -------------------------------------------------------------------------- */
/* Specs                                                                      */
/* -------------------------------------------------------------------------- */

export const analyticsSpecs: ComponentSpec[] = [
  {
    id: "multi-series-chart",
    title: "MultiSeriesChart",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/charts",
    summary:
      "Accessible line or grouped bar chart for multiple series with negatives, missing values, units and deltas.",
    previews: [
      {
        name: "Multi-series chart",
        group: "Analytics",
        keywords:
          "MultiSeriesChart multi series line bar negative missing values gap units delta campaign evaluation",
        example: (
          <Preview>
            <MultiSeriesChart
              labels={campaignPreview.labels}
              series={campaignPreview.series}
              chartType="bar"
              title="Campaign conversion by week"
              label="Campaign conversion preview"
              compact
              height={104}
            />
          </Preview>
        ),
      },
    ],
    demo: MultiSeriesChartDemo,
    props: [
      {
        name: "labels / series",
        type: "string[] / ChartSeries[]",
        defaultValue: "—",
        notes:
          "Shared labels plus named series with values, optional tone, unit and delta; null/undefined/NaN draws a gap",
      },
      {
        name: "chartType",
        type: "'line' | 'bar'",
        defaultValue: "'line'",
        notes:
          "Lines break across missing values; grouped bars share a zero baseline and extend below it for negatives",
      },
      {
        name: "unit / formatValue",
        type: "string / (value: number) => string",
        defaultValue: "— / en-US, 2 decimals",
        notes:
          "Series units override the chart unit in legends, tooltips, live announcements and tables",
      },
      {
        name: "showTable / caption",
        type: "boolean / ReactNode",
        defaultValue: "false / label",
        notes:
          "Optionally renders the equivalent ChartDataTable beneath the plot",
      },
      {
        name: "title / description / actions",
        type: "ReactNode",
        defaultValue: "—",
        notes:
          "Panel heading and optional controls such as fixture or chart type",
      },
      {
        name: "height / compact / emptyMessage",
        type: "number / boolean / ReactNode",
        defaultValue: "184 / false / 'No data yet'",
        notes: "Plot height in px, tighter padding and no-data state",
      },
    ],
    accessibility: [
      "The focusable plot supports Left/Right, Home, End, Escape, pointer hover and tap; every label is announced with all series values, including 'No data' for gaps.",
      "Series are distinguished by dash patterns or hatch patterns as well as tone, and the legend states each latest value and delta with arrow plus hidden direction text.",
      "The optional ChartDataTable mirrors the labels, units, missing cells, negative cells and deltas with row and column headers.",
    ],
    code: `import { MultiSeriesChart } from '@kasitek-labs/design/charts'

<MultiSeriesChart
  labels={['W1', 'W2', 'W3', 'W4']}
  series={[
    { name: 'Control', values: [4.1, 4.4, 4.0, 4.9], unit: '%' },
    {
      name: 'Treatment',
      values: [4.2, 5.1, null, 5.8],
      unit: '%',
      delta: { value: '+1.9 pp', direction: 'up', label: 'vs W1' },
    },
  ]}
  chartType="bar"
  unit="%"
/>`,
  },
  {
    id: "chart-data-table",
    title: "ChartDataTable",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/charts",
    summary:
      "Semantic table equivalent for chart fixtures with units, missing cells and delta footer.",
    previews: [
      {
        name: "Chart data table",
        group: "Analytics",
        keywords:
          "ChartDataTable table equivalent accessible campaign evaluation units delta missing negative",
        example: (
          <Preview>
            <ChartDataTable
              labels={evaluationPreview.labels}
              series={evaluationPreview.series}
              caption="Evaluation fixture values"
              label="Evaluation fixture values preview"
              compact
            />
          </Preview>
        ),
      },
    ],
    demo: ChartDataTableDemo,
    props: [
      {
        name: "labels / series",
        type: "string[] / ChartSeries[]",
        defaultValue: "—",
        notes: "Same fixture shape as MultiSeriesChart, including null gaps",
      },
      {
        name: "showDeltas",
        type: "boolean",
        defaultValue: "true",
        notes:
          "Adds a Change footer row when series carry delta values; hidden direction words keep meaning independent of tone",
      },
      {
        name: "caption / label",
        type: "ReactNode / string",
        defaultValue: "title or 'Chart data'",
        notes:
          "Visible table caption and accessible name for the scroll region",
      },
      {
        name: "unit / formatValue",
        type: "string / (value: number) => string",
        defaultValue: "— / en-US, 2 decimals",
        notes:
          "Units appear in column headers; numbers stay aligned and tabular",
      },
      {
        name: "title / description / actions",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Optional panel header and host controls",
      },
      {
        name: "compact / emptyMessage",
        type: "boolean / ReactNode",
        defaultValue: "false / 'No data yet'",
        notes: "Tighter table density and empty-state copy",
      },
    ],
    accessibility: [
      "Uses a real <table> with caption, column headers, row headers and a change footer; missing values read as 'No data'.",
      "The table sits in a focusable, labelled scroll region so wide fixtures stay inside 320px without widening the page.",
      "Deltas pair arrows with visually hidden direction words, so meaning never depends on colour alone.",
    ],
    code: `import { ChartDataTable } from '@kasitek-labs/design/charts'

<ChartDataTable
  labels={labels}
  series={series}
  caption="Campaign conversion fixture values"
  showDeltas
/>`,
  },
  {
    id: "execution-trace",
    title: "ExecutionTrace",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/chat",
    summary:
      "Host-controlled execution steps with retry, approval slot, live/sandbox badges and logs.",
    previews: [
      {
        name: "Execution trace",
        group: "Analytics",
        keywords:
          "ExecutionTrace execution trace steps logs retry approval live sandbox host controlled",
        example: (
          <Preview>
            <ExecutionTrace
              title="Evaluation run trace"
              label="Evaluation run trace preview"
              steps={[
                {
                  id: "preview-prepare",
                  name: "Prepare fixture",
                  status: "success",
                  duration: "0.4s",
                },
                {
                  id: "preview-judge",
                  name: "Call judge model",
                  status: "error",
                  duration: "1.1s",
                  error: "Rate limited by local mock (429).",
                  defaultOpen: true,
                },
              ]}
              compact
            />
          </Preview>
        ),
      },
    ],
    demo: ExecutionTraceDemo,
    props: [
      {
        name: "steps",
        type: "ExecutionStep[]",
        defaultValue: "—",
        notes:
          "id, name, description, status (pending/running/success/error/skipped/denied/cancelled), duration, input, output, error, logs and defaultOpen",
      },
      {
        name: "onRetryStep",
        type: "(id: string) => void",
        defaultValue: "—",
        notes:
          "Renders Retry on failed steps; keeps focus on the same button while running and moves focus to the step toggle on completion",
      },
      {
        name: "approval / live / sandboxed",
        type: "ReactNode / boolean / boolean",
        defaultValue: "— / false / false",
        notes:
          "Host-owned approval slot, live badge/logs announcement and sandbox badge; the trace never changes them itself",
      },
      {
        name: "logs / logsTitle / logLabel",
        type: "ExecutionLogEntry[] / ReactNode / string",
        defaultValue: "—",
        notes: "Optional run logs rendered through ExecutionLog",
      },
      {
        name: "title / description / actions / label",
        type: "ReactNode / string",
        defaultValue: "'Execution trace'",
        notes: "Panel heading, extra host actions and accessible section name",
      },
      {
        name: "compact / emptyMessage / filterLogs / logMaxHeight",
        type: "boolean / ReactNode / boolean / number",
        defaultValue: "false / 'No execution steps yet.' / true / 220",
        notes: "Density and execution log display options",
      },
    ],
    accessibility: [
      "Steps form a labelled ordered list; each step toggle exposes aria-expanded and aria-controls for its detail panel.",
      "Status badges pair text and icons, running steps use a spinner, and failed steps keep a retry button disabled while a request is in flight to prevent duplicate retries.",
      "After a retry completes or fails the focused control is preserved or moved to the step toggle, never dropped to the page body.",
      "Approvals, live state and sandbox state are props or slots; the host alone decides and announces outcomes.",
    ],
    code: `import { ExecutionTrace, ToolApproval } from '@kasitek-labs/design/chat'

<ExecutionTrace
  title="Evaluation run trace"
  steps={steps}
  logs={logs}
  live={live}
  sandboxed
  onRetryStep={retryStep}
  approval={
    <ToolApproval
      title="Run judge model?"
      status={approval}
      onApprove={() => setApproval('approved')}
      onDeny={() => setApproval('denied')}
    />
  }
/>`,
  },
  {
    id: "execution-log",
    title: "ExecutionLog",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/chat",
    summary:
      "Filterable log viewer with explicit levels, timestamps, sources, live announcements and bounded scrolling.",
    previews: [
      {
        name: "Execution log",
        group: "Analytics",
        keywords:
          "ExecutionLog log viewer filter warnings errors live announcements execution trace",
        example: (
          <Preview>
            <ExecutionLog
              label="Worker log preview"
              title="Worker log"
              compact
              maxHeight={130}
              entries={INITIAL_LOG_ENTRIES.slice(1, 4)}
            />
          </Preview>
        ),
      },
    ],
    demo: ExecutionLogDemo,
    props: [
      {
        name: "entries",
        type: "ExecutionLogEntry[]",
        defaultValue: "—",
        notes:
          "Optional id, time/dateTime, level (debug/info/warning/error), source, message and meta",
      },
      {
        name: "live",
        type: "boolean",
        defaultValue: "false",
        notes:
          "Sets aria-live on the log region and adds a polite count announcement; host decides when logs are live",
      },
      {
        name: "filterable",
        type: "boolean",
        defaultValue: "true",
        notes:
          "Level filter buttons with aria-pressed and counts; selected level with no rows shows a status message",
      },
      {
        name: "label / title / description / actions",
        type: "string / ReactNode",
        defaultValue: "'Execution log'",
        notes: "Accessible names and optional panel header",
      },
      {
        name: "maxHeight / compact / emptyMessage",
        type: "number / boolean / ReactNode",
        defaultValue: "220 / false / 'No logs yet.'",
        notes: "Bounded scroll height in px and density",
      },
    ],
    accessibility: [
      "Logs render inside a focusable region with role='log' and a list; each row shows its level as text with a dot so colour is not the only signal.",
      "Filter buttons expose aria-pressed and visible counts; no-match feedback is a status message.",
      "Timestamps use <time> when dateTime is supplied, long messages wrap locally, and live mode adds polite announcements without moving focus.",
    ],
    code: `import { ExecutionLog } from '@kasitek-labs/design/chat'

<ExecutionLog
  label="Worker log"
  entries={logs}
  live={live}
  maxHeight={220}
/>`,
  },
  {
    id: "streamed-response",
    title: "Streamed response",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/chat",
    summary:
      "Opt-in chat scroll anchoring with streamed Markdown, manual scroll pause, stop, retry and host error recovery.",
    previews: [
      {
        name: "Streamed response",
        group: "Analytics",
        keywords:
          "streamed response streaming chat scroll anchor follow latest manual scroll stop retry unsafe markdown approval",
        example: (
          <Preview>
            <Conversation
              title="Streamed reply preview"
              badge={<Badge>Local mock</Badge>}
              branches={[
                {
                  id: "main",
                  label: "main",
                  messages: [
                    {
                      id: "preview-1",
                      role: "user",
                      author: "You",
                      content: "Summarise the evaluation run.",
                    },
                    {
                      id: "preview-2",
                      role: "assistant",
                      author: "Nexus",
                      busy: true,
                      busyLabel: "Responding…",
                      content: (
                        <Markdown
                          source={
                            "Streaming **local mock** reply…\n\n```ts\nconst done = false;\n```"
                          }
                        />
                      ),
                    },
                  ],
                },
              ]}
              activeBranch="main"
              scrollAnchor
              scrollMaxHeight={140}
            />
          </Preview>
        ),
      },
    ],
    demo: StreamedResponseDemo,
    props: [
      {
        name: "Conversation: scrollAnchor",
        type: "boolean",
        defaultValue: "false",
        notes:
          "Opts into a bounded message body that follows new or streamed content only while the reader stays near the bottom",
      },
      {
        name: "Conversation: scrollMaxHeight / scrollAnchorThreshold / jumpLabel",
        type: "number / number / string",
        defaultValue: "360 / 32 / 'Jump to latest'",
        notes:
          "Viewport height in px, near-bottom threshold and jump button label; manual scroll up pauses follow and reveals the jump button",
      },
      {
        name: "ConversationComposer: streaming / onStop / onSend / onRetry",
        type: "boolean / callbacks",
        defaultValue: "false",
        notes:
          "Send swaps to Stop while streaming; host clears or preserves the draft and decides retries and errors",
      },
      {
        name: "Conversation: onRetry / status",
        type: "(message, branch) => void / ReactNode",
        defaultValue: "—",
        notes:
          "Regenerate replaces the assistant reply without adding a duplicate user message; status is a polite live region",
      },
      {
        name: "MessageBubble: content + busy/busyLabel",
        type: "ReactNode / boolean / string",
        defaultValue: "false / 'Regenerating…'",
        notes:
          "Host streams rendered Markdown into the message and controls the busy note; unsafe links and raw HTML follow Markdown safety rules",
      },
    ],
    accessibility: [
      "Scroll anchoring is opt-in per Conversation. Manual scroll up sets data-following='false' and shows a keyboard-reachable Jump to latest button; returning to the bottom resumes follow.",
      "The message log keeps role='log', streamed status updates use polite live regions and composer errors use role='alert' with Retry.",
      "While streaming, Enter or the button stops generation rather than sending a duplicate message; retrying replaces the same assistant reply and keeps action focus.",
      "Markdown drops raw HTML, blocks unsafe link protocols and keeps long code blocks scrolling inside the bubble at 320px.",
    ],
    code: `import { Conversation, ConversationComposer } from '@kasitek-labs/design/chat'

<Conversation
  title="Streamed reply"
  branches={[{ id: 'main', label: 'main', messages }]}
  activeBranch="main"
  onRetry={retryReply}
  status={status}
  scrollAnchor
  scrollMaxHeight={260}
/>
<ConversationComposer
  label="Message"
  value={draft}
  onChange={setDraft}
  onSend={send}
  onStop={stop}
  streaming={streaming}
  error={error}
  onRetry={retry}
  onDismissError={dismiss}
/>`,
  },
];

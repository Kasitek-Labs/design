import { useId, useMemo, useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  Callout,
  Card,
  ConfirmationDialog,
  EmptyState,
  Modal,
  PasswordField,
  SearchField,
  SegmentedControl,
  Select,
  Tabs,
  Text,
  TextField,
  type SelectOption,
  type Tone,
} from "@kasitek-labs/design";
import {
  BarChart,
  LineChart,
  Metric,
  type ChartDatum,
} from "@kasitek-labs/design/charts";
import { DataTable, type Column, type Sort } from "@kasitek-labs/design/table";
import {
  ProviderIcon,
  ToolIcon,
  providerNames,
  toolNames,
  type ProviderName,
  type ToolName,
} from "@kasitek-labs/design/integrations";
import {
  ProductMark,
  productBrands,
  type Product,
} from "@kasitek-labs/design/brand";
import {
  CheckCircle2,
  ChevronDown,
  RefreshCw,
  Search,
} from "@kasitek-labs/design/icons";
import "../operations-templates.css";

export interface OperationsTemplateProps {
  product: Product;
  workspaceName: string;
}

function productLabel(product: Product) {
  return productBrands.find((brand) => brand.id === product)?.name ?? product;
}

/* ------------------------------- Integrations ----------------------------- */

const providerLabels: Record<ProviderName, string> = {
  anthropic: "Anthropic",
  "azure-openai": "Azure OpenAI",
  cerebras: "Cerebras",
  deepseek: "DeepSeek",
  fireworks: "Fireworks",
  google: "Google",
  groq: "Groq",
  hyperbolic: "Hyperbolic",
  litellm: "LiteLLM",
  lmstudio: "LM Studio",
  minimax: "MiniMax",
  mistral: "Mistral",
  moonshot: "Moonshot",
  nebius: "Nebius",
  nexus: "Nexus",
  nvidia: "NVIDIA",
  ollama: "Ollama",
  openai: "OpenAI",
  opencode: "OpenCode",
  openrouter: "OpenRouter",
  perplexity: "Perplexity",
  qwen: "Qwen",
  sambanova: "SambaNova",
  together: "Together",
  vllm: "vLLM",
  xai: "xAI",
  zhipu: "Zhipu",
};

const toolLabels: Record<ToolName, string> = {
  airtable: "Airtable",
  asana: "Asana",
  atlassian: "Atlassian",
  box: "Box",
  clickup: "ClickUp",
  cloudflare: "Cloudflare",
  datadog: "Datadog",
  github: "GitHub",
  gitlab: "GitLab",
  gmail: "Gmail",
  "google-calendar": "Google Calendar",
  "google-drive": "Google Drive",
  hubspot: "HubSpot",
  linear: "Linear",
  monday: "Monday",
  neon: "Neon",
  notion: "Notion",
  paypal: "PayPal",
  posthog: "PostHog",
  sentry: "Sentry",
  slack: "Slack",
  stripe: "Stripe",
  vercel: "Vercel",
  zapier: "Zapier",
};

const toolCategories: Record<ToolName, string> = {
  airtable: "Data",
  asana: "Projects",
  atlassian: "Projects",
  box: "Files",
  clickup: "Projects",
  cloudflare: "Infrastructure",
  datadog: "Observability",
  github: "Developer",
  gitlab: "Developer",
  gmail: "Email",
  "google-calendar": "Calendar",
  "google-drive": "Files",
  hubspot: "CRM",
  linear: "Issues",
  monday: "Projects",
  neon: "Data",
  notion: "Docs",
  paypal: "Payments",
  posthog: "Analytics",
  sentry: "Observability",
  slack: "Messaging",
  stripe: "Payments",
  vercel: "Infrastructure",
  zapier: "Automation",
};

const sortedProviders = [...providerNames].sort((a, b) =>
  providerLabels[a].localeCompare(providerLabels[b], "en"),
);
const sortedTools = [...toolNames].sort((a, b) =>
  toolLabels[a].localeCompare(toolLabels[b], "en"),
);

type CatalogueFilter = "all" | "providers" | "tools" | "connected";

const catalogueFilters: Array<{ value: CatalogueFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "providers", label: "Providers" },
  { value: "tools", label: "Tools" },
  { value: "connected", label: "Connected" },
];

interface ProviderAccount {
  id: string;
  provider: ProviderName;
  label: string;
  maskedKey: string;
  added: string;
}

const initialAccounts: ProviderAccount[] = [
  {
    id: "acc-openai-1",
    provider: "openai",
    label: "Production",
    maskedKey: "••••4f2a",
    added: "2 days ago",
  },
  {
    id: "acc-openai-2",
    provider: "openai",
    label: "Sandbox",
    maskedKey: "••••9c1e",
    added: "Yesterday",
  },
  {
    id: "acc-anthropic-1",
    provider: "anthropic",
    label: "Research",
    maskedKey: "••••7b30",
    added: "Last week",
  },
  {
    id: "acc-ollama-1",
    provider: "ollama",
    label: "Local runner",
    maskedKey: "localhost:11434",
    added: "1 hr ago",
  },
];

function maskKey(key: string) {
  const clean = key.trim();
  if (!clean) return "••••";
  return clean.length > 4 ? `••••${clean.slice(-4)}` : "••••";
}

export function IntegrationsTemplate({
  product,
  workspaceName,
}: OperationsTemplateProps) {
  const productName = productLabel(product);
  const [accounts, setAccounts] = useState<ProviderAccount[]>(() =>
    initialAccounts.map((account) => ({ ...account })),
  );
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<CatalogueFilter>("all");
  const [notice, setNotice] = useState<{
    tone: Tone;
    text: string;
  } | null>(null);
  const [connecting, setConnecting] = useState<ProviderName | null>(null);
  const [accountLabel, setAccountLabel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [formErrors, setFormErrors] = useState<{
    label?: string;
    key?: string;
  }>({});
  const [pendingDisconnect, setPendingDisconnect] =
    useState<ProviderAccount | null>(null);
  const connectFormId = useId();

  const accountsByProvider = useMemo(() => {
    const map = new Map<ProviderName, ProviderAccount[]>();
    for (const account of accounts) {
      const list = map.get(account.provider) ?? [];
      list.push(account);
      map.set(account.provider, list);
    }
    return map;
  }, [accounts]);

  const needle = query.trim().toLowerCase();
  const providerMatches = sortedProviders.filter((name) => {
    if (filter === "tools") return false;
    if (filter === "connected" && !(accountsByProvider.get(name)?.length ?? 0))
      return false;
    if (!needle) return true;
    return `${providerLabels[name]} ${name}`.toLowerCase().includes(needle);
  });
  const toolMatches =
    filter === "providers" || filter === "connected"
      ? []
      : sortedTools.filter((name) => {
          if (!needle) return true;
          return `${toolLabels[name]} ${toolCategories[name]} ${name}`
            .toLowerCase()
            .includes(needle);
        });

  const connectedProviderCount = accountsByProvider.size;
  const accountCount = accounts.length;
  const totalShown = providerMatches.length + toolMatches.length;

  function clearFilters() {
    setQuery("");
    setFilter("all");
  }

  function openConnect(provider: ProviderName) {
    const count = accountsByProvider.get(provider)?.length ?? 0;
    const name = providerLabels[provider];
    setConnecting(provider);
    setAccountLabel(
      count === 0 ? `${name} account` : `${name} account ${count + 1}`,
    );
    setApiKey(`sk-preview-${provider}-${String(count + 1).padStart(2, "0")}`);
    setFormErrors({});
  }

  function closeConnect() {
    setConnecting(null);
    setFormErrors({});
  }

  function submitConnect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!connecting) return;
    const label = accountLabel.trim();
    const key = apiKey.trim();
    const next: { label?: string; key?: string } = {};
    if (!label) next.label = "Enter an account label.";
    if (!key) next.key = "Enter a preview key.";
    setFormErrors(next);
    if (Object.values(next).some(Boolean)) return;
    const provider = connecting;
    const account: ProviderAccount = {
      id: `acc-${provider}-${Date.now()}`,
      provider,
      label,
      maskedKey: maskKey(key),
      added: "Just now",
    };
    setAccounts((previous) => [...previous, account]);
    setNotice({
      tone: "success",
      text: `Connected ${label} to ${providerLabels[provider]}.`,
    });
    setConnecting(null);
  }

  function confirmDisconnect() {
    if (!pendingDisconnect) return;
    const { id, label, provider } = pendingDisconnect;
    setAccounts((previous) => previous.filter((item) => item.id !== id));
    setNotice({
      tone: "info",
      text: `Disconnected ${label} from ${providerLabels[provider]}.`,
    });
    setPendingDisconnect(null);
  }

  return (
    <div className="tpl-ops-page tpl-int-page">
      <header className="tpl-ops-head">
        <div className="tpl-ops-head-main">
          <div className="tpl-ops-product">
            <span className="tpl-ops-mark" aria-hidden="true">
              <ProductMark product={product} size={16} />
            </span>
            <span>{productName}</span>
            <span aria-hidden="true">·</span>
            <span>{workspaceName}</span>
          </div>
          <h2>Integrations</h2>
          <p className="tpl-ops-muted">
            Provider accounts and tools for this workspace.
          </p>
        </div>
        <div className="tpl-ops-tags">
          <Badge tone={connectedProviderCount ? "success" : "neutral"}>
            {connectedProviderCount} connected
          </Badge>
          <Badge>
            {accountCount} {accountCount === 1 ? "account" : "accounts"}
          </Badge>
        </div>
      </header>

      {notice ? (
        <Callout tone={notice.tone} role="status">
          {notice.text}
        </Callout>
      ) : null}

      <div className="tpl-int-layout">
        <section className="tpl-int-side" aria-label="Connected accounts">
          <Card className="tpl-int-accounts">
            <div className="tpl-ops-card-head">
              <div>
                <h3>Connected accounts</h3>
                <Text variant="muted">
                  {accountCount} across {connectedProviderCount}{" "}
                  {connectedProviderCount === 1 ? "provider" : "providers"}
                </Text>
              </div>
            </div>
            {accounts.length ? (
              <ul className="tpl-int-account-list">
                {accounts.map((account) => {
                  const providerName = providerLabels[account.provider];
                  return (
                    <li
                      key={account.id}
                      className="tpl-int-account"
                      data-account={account.id}
                    >
                      <span className="tpl-int-account-mark">
                        <ProviderIcon name={account.provider} size={22} />
                      </span>
                      <span className="tpl-int-account-copy">
                        <strong>{account.label}</strong>
                        <span className="tpl-int-account-meta">
                          {providerName} · {account.maskedKey} · {account.added}
                        </span>
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="tpl-int-disconnect"
                        aria-label={`Disconnect ${account.label} from ${providerName}`}
                        onClick={() => setPendingDisconnect(account)}
                      >
                        Disconnect
                      </Button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState
                icon={<CheckCircle2 />}
                tone="neutral"
                title="No accounts connected"
                description="Connect a provider from the catalogue."
                headingLevel={4}
              />
            )}
            <Text variant="muted" className="tpl-int-side-note">
              Connections stay local to this preview.
            </Text>
          </Card>
        </section>

        <div className="tpl-int-main">
          <Card className="tpl-int-catalogue">
            <div className="tpl-int-toolbar">
              <div className="tpl-ops-search">
                <SearchField
                  aria-label="Filter providers and tools"
                  placeholder="Filter providers and tools…"
                  value={query}
                  onChange={setQuery}
                />
              </div>
              <SegmentedControl<CatalogueFilter>
                label="Catalogue filter"
                size="sm"
                value={filter}
                options={catalogueFilters}
                onChange={setFilter}
              />
              <Text variant="muted" className="tpl-int-shown">
                {totalShown} shown
              </Text>
            </div>

            {providerMatches.length ? (
              <section
                className="tpl-int-section"
                aria-labelledby="tpl-int-providers-heading"
              >
                <div className="tpl-int-section-head">
                  <h3 id="tpl-int-providers-heading">Providers</h3>
                  <Text variant="muted">
                    {providerMatches.length} of {providerNames.length}
                  </Text>
                </div>
                <div className="tpl-int-grid tpl-int-provider-grid">
                  {providerMatches.map((name) => {
                    const providerAccounts = accountsByProvider.get(name) ?? [];
                    const count = providerAccounts.length;
                    const label = providerLabels[name];
                    return (
                      <Card
                        key={name}
                        className="tpl-int-tile"
                        data-provider={name}
                      >
                        <div className="tpl-int-tile-head">
                          <span className="tpl-int-mark">
                            <ProviderIcon name={name} size={28} />
                          </span>
                          <div className="tpl-int-tile-copy">
                            <strong className="tpl-int-name">{label}</strong>
                            <span className="tpl-int-meta">
                              {count
                                ? `${count} ${count === 1 ? "account" : "accounts"}`
                                : "Not connected"}
                            </span>
                          </div>
                        </div>
                        <div className="tpl-int-tile-foot">
                          <Badge tone={count ? "success" : "neutral"}>
                            {count ? "Connected" : "Available"}
                          </Badge>
                          <Button
                            size="sm"
                            variant={count ? "secondary" : "primary"}
                            aria-label={
                              count
                                ? `Add another ${label} account`
                                : `Connect ${label}`
                            }
                            onClick={() => openConnect(name)}
                          >
                            {count ? "Add account" : "Connect"}
                          </Button>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </section>
            ) : null}

            {toolMatches.length ? (
              <section
                className="tpl-int-section"
                aria-labelledby="tpl-int-tools-heading"
              >
                <div className="tpl-int-section-head">
                  <h3 id="tpl-int-tools-heading">Tools</h3>
                  <Text variant="muted">
                    {toolMatches.length} of {toolNames.length}
                  </Text>
                </div>
                <div className="tpl-int-grid tpl-int-tool-grid">
                  {toolMatches.map((name) => (
                    <Card
                      key={name}
                      className="tpl-int-tile tpl-int-tool"
                      data-tool={name}
                    >
                      <div className="tpl-int-tile-head">
                        <span className="tpl-int-mark">
                          <ToolIcon name={name} size={28} />
                        </span>
                        <div className="tpl-int-tile-copy">
                          <strong className="tpl-int-name">
                            {toolLabels[name]}
                          </strong>
                          <span className="tpl-int-meta">
                            {toolCategories[name]}
                          </span>
                        </div>
                      </div>
                      <div className="tpl-int-tile-foot">
                        <Badge tone="neutral">Tool</Badge>
                        <span className="tpl-int-tool-state">
                          <CheckCircle2 size={13} aria-hidden />
                          Available
                        </span>
                      </div>
                    </Card>
                  ))}
                </div>
              </section>
            ) : null}

            {!providerMatches.length && !toolMatches.length ? (
              <EmptyState
                icon={<Search />}
                tone="neutral"
                title="No matches"
                description="Try another provider or tool name, or clear the filters."
                actions={
                  <Button size="sm" onClick={clearFilters}>
                    Clear filters
                  </Button>
                }
              />
            ) : null}
          </Card>
        </div>
      </div>

      <Modal
        title={
          connecting
            ? `Connect ${providerLabels[connecting]}`
            : "Connect provider"
        }
        open={connecting !== null}
        onClose={closeConnect}
        footer={
          <div className="tpl-ops-modal-actions">
            <Button onClick={closeConnect}>Cancel</Button>
            <Button type="submit" form={connectFormId} variant="primary">
              Connect
            </Button>
          </div>
        }
      >
        <form
          id={connectFormId}
          className="tpl-ops-form"
          noValidate
          onSubmit={submitConnect}
        >
          <div className="tpl-int-connect-head">
            {connecting ? <ProviderIcon name={connecting} size={32} /> : null}
            <Text variant="muted">
              Add an account for {productName} in {workspaceName}.
            </Text>
          </div>
          <TextField
            label="Account label"
            value={accountLabel}
            error={formErrors.label}
            hint="Shown in the workspace account list."
            autoComplete="off"
            data-autofocus=""
            onChange={(event) => {
              setAccountLabel(event.target.value);
              setFormErrors((previous) => ({
                ...previous,
                label: undefined,
              }));
            }}
          />
          <PasswordField
            label="API key"
            value={apiKey}
            error={formErrors.key}
            hint="Synthetic preview key. Nothing leaves this page."
            autoComplete="off"
            onChange={(event) => {
              setApiKey(event.target.value);
              setFormErrors((previous) => ({
                ...previous,
                key: undefined,
              }));
            }}
          />
        </form>
      </Modal>

      <ConfirmationDialog
        open={pendingDisconnect !== null}
        onClose={() => setPendingDisconnect(null)}
        onConfirm={confirmDisconnect}
        tone="danger"
        title={
          pendingDisconnect
            ? `Disconnect ${pendingDisconnect.label}?`
            : "Disconnect account?"
        }
        description={
          pendingDisconnect
            ? `${providerLabels[pendingDisconnect.provider]} · ${pendingDisconnect.maskedKey}. Runs in ${workspaceName} will stop using this account. This preview only changes local state.`
            : undefined
        }
        confirmLabel="Disconnect account"
        cancelLabel="Keep connected"
        initialFocus="cancel"
      />
    </div>
  );
}

/* -------------------------------- Monitoring ------------------------------ */

type MonitorRange = "1h" | "24h" | "7d";
type MonitorView = "logs" | "traces" | "failures" | "history";
type LogLevel = "info" | "warn" | "error";
type SpanStatus = "ok" | "error";
type SpanKind = "agent" | "llm" | "tool" | "policy" | "memory";
type TraceStatus = "success" | "failed";
type FailureStatus = "open" | "resolved";
type FailureSeverity = "high" | "medium";
type RunStatus = "Success" | "Failed" | "Running" | "Queued";
type RunTrigger = "Schedule" | "Manual" | "Webhook" | "Retry";
type RunKey =
  | "run"
  | "workflow"
  | "trigger"
  | "status"
  | "duration"
  | "started"
  | "actions";

interface MonitorLog {
  id: string;
  time: string;
  level: LogLevel;
  service: string;
  message: string;
  run: string;
  traceId?: string;
  attrs: Record<string, string>;
}

interface TraceSpan {
  id: string;
  name: string;
  service: string;
  kind: SpanKind;
  start: number;
  duration: number;
  status: SpanStatus;
  attrs?: Record<string, string>;
  events?: string[];
}

interface MonitorTrace {
  id: string;
  name: string;
  started: string;
  durationMs: number;
  duration: string;
  status: TraceStatus;
  spans: TraceSpan[];
}

interface MonitorFailure {
  id: string;
  title: string;
  run: string;
  workflow: string;
  firstSeen: string;
  severity: FailureSeverity;
  status: FailureStatus;
  traceId: string;
  error: string;
  impact: string;
  nextStep: string;
}

interface MonitorRun {
  id: string;
  workflow: string;
  trigger: RunTrigger;
  status: RunStatus;
  durationMs: number;
  duration: string;
  started: string;
  traceId?: string;
}

const logLevelLabels: Record<LogLevel, string> = {
  info: "Info",
  warn: "Warn",
  error: "Error",
};

const logLevelTone: Record<LogLevel, Tone> = {
  info: "info",
  warn: "warning",
  error: "danger",
};

const logLevelFilters: Array<{ value: "all" | LogLevel; label: string }> = [
  { value: "all", label: "All" },
  { value: "info", label: "Info" },
  { value: "warn", label: "Warn" },
  { value: "error", label: "Error" },
];

const traceFilters: Array<{ value: "all" | TraceStatus; label: string }> = [
  { value: "all", label: "All" },
  { value: "failed", label: "Failed" },
  { value: "success", label: "Successful" },
];

const failureFilters: Array<{
  value: "all" | FailureStatus;
  label: string;
}> = [
  { value: "all", label: "All" },
  { value: "open", label: "Open" },
  { value: "resolved", label: "Resolved" },
];

const traceStatusLabels: Record<TraceStatus, string> = {
  success: "Success",
  failed: "Failed",
};

const traceStatusTone: Record<TraceStatus, Tone> = {
  success: "success",
  failed: "danger",
};

const runStatusTone: Record<RunStatus, Tone> = {
  Success: "success",
  Failed: "danger",
  Running: "info",
  Queued: "neutral",
};

const monitorLogs: MonitorLog[] = [
  {
    id: "log-1",
    time: "14:32:04.102",
    level: "info",
    service: "runner",
    message: "Run #4812 started for nightly-report",
    run: "4812",
    traceId: "tr-8f2a91",
    attrs: { trigger: "Schedule", workspace: "Northstar Labs" },
  },
  {
    id: "log-2",
    time: "14:32:04.224",
    level: "info",
    service: "memory",
    message: "Loaded 12 context documents",
    run: "4812",
    traceId: "tr-8f2a91",
    attrs: { docs: "12", cache: "miss" },
  },
  {
    id: "log-3",
    time: "14:32:05.011",
    level: "warn",
    service: "tools",
    message: "fetch_invoices retry 1/2 scheduled",
    run: "4812",
    traceId: "tr-8f2a91",
    attrs: { tool: "billing.fetch_invoices", wait_ms: "250" },
  },
  {
    id: "log-4",
    time: "14:32:06.270",
    level: "error",
    service: "tools",
    message: "fetch_invoices timed out after 1200 ms",
    run: "4812",
    traceId: "tr-8f2a91",
    attrs: { tool: "billing.fetch_invoices", timeout_ms: "1200" },
  },
  {
    id: "log-5",
    time: "14:32:06.412",
    level: "error",
    service: "runner",
    message: "Run #4812 failed with exit code 1",
    run: "4812",
    traceId: "tr-8f2a91",
    attrs: { exit_code: "1", duration_ms: "2400" },
  },
  {
    id: "log-6",
    time: "14:31:42.008",
    level: "info",
    service: "gateway",
    message: "support-triage reply drafted",
    run: "4821",
    traceId: "tr-7c1e04",
    attrs: { model: "claude-sonnet", tokens: "842" },
  },
  {
    id: "log-7",
    time: "14:31:42.640",
    level: "info",
    service: "tools",
    message: "slack.post_message delivered to #support",
    run: "4821",
    traceId: "tr-7c1e04",
    attrs: { channel: "#support" },
  },
  {
    id: "log-8",
    time: "14:28:10.330",
    level: "info",
    service: "tools",
    message: "Fetched 6 release feeds",
    run: "4820",
    traceId: "tr-5b90d2",
    attrs: { sources: "6" },
  },
  {
    id: "log-9",
    time: "14:28:10.880",
    level: "info",
    service: "gateway",
    message: "Digest summary ready",
    run: "4820",
    traceId: "tr-5b90d2",
    attrs: { tokens: "1,204" },
  },
  {
    id: "log-10",
    time: "14:15:03.120",
    level: "warn",
    service: "policy",
    message: "Approval for send_welcome_email expires in 2 min",
    run: "4809",
    traceId: "tr-3d7c55",
    attrs: { approval: "send_welcome_email" },
  },
  {
    id: "log-11",
    time: "13:58:22.504",
    level: "info",
    service: "policy",
    message: "export_ledger denied: scope ledger.export",
    run: "4804",
    traceId: "tr-2a44f0",
    attrs: { scope: "ledger.export", decision: "denied" },
  },
  {
    id: "log-12",
    time: "13:58:22.890",
    level: "error",
    service: "runner",
    message: "Run #4804 failed at export_ledger",
    run: "4804",
    traceId: "tr-2a44f0",
    attrs: { step: "export_ledger", exit_code: "2" },
  },
  {
    id: "log-13",
    time: "13:45:00.204",
    level: "info",
    service: "policy",
    message: "Policy audit passed for 18 tools",
    run: "4818",
    traceId: "tr-6e0b12",
    attrs: { tools: "18" },
  },
  {
    id: "log-14",
    time: "14:33:02.050",
    level: "info",
    service: "runner",
    message: "Run #4822 started for nightly-report",
    run: "4822",
    attrs: { trigger: "Schedule" },
  },
  {
    id: "log-15",
    time: "14:33:03.410",
    level: "warn",
    service: "gateway",
    message: "Slow response from claude-sonnet (1.9 s)",
    run: "4822",
    attrs: { model: "claude-sonnet" },
  },
];

const monitorTraces: MonitorTrace[] = [
  {
    id: "tr-8f2a91",
    name: "nightly-report",
    started: "11:30:04",
    durationMs: 2400,
    duration: "2.4 s",
    status: "failed",
    spans: [
      {
        id: "span-plan",
        name: "plan",
        service: "runner",
        kind: "agent",
        start: 0,
        duration: 120,
        status: "ok",
        attrs: { model: "nexus-local", steps: "4" },
      },
      {
        id: "span-context",
        name: "retrieve_context",
        service: "memory",
        kind: "memory",
        start: 120,
        duration: 310,
        status: "ok",
        attrs: { docs: "12", cache: "miss" },
      },
      {
        id: "span-generate",
        name: "generate_plan",
        service: "gateway",
        kind: "llm",
        start: 430,
        duration: 640,
        status: "ok",
        attrs: { model: "claude-sonnet", tokens: "1,842" },
      },
      {
        id: "span-invoices",
        name: "fetch_invoices",
        service: "tools",
        kind: "tool",
        start: 1070,
        duration: 1200,
        status: "error",
        attrs: {
          tool: "billing.fetch_invoices",
          timeout_ms: "1200",
          error: "TimeoutError",
        },
        events: [
          "Retry 1/2 scheduled after 250 ms",
          "Timeout budget 1200 ms exceeded",
        ],
      },
      {
        id: "span-record",
        name: "record_failure",
        service: "runner",
        kind: "agent",
        start: 2270,
        duration: 130,
        status: "ok",
        attrs: { run: "4812", exit_code: "1" },
      },
    ],
  },
  {
    id: "tr-2a44f0",
    name: "invoice-reconciler",
    started: "09:58:18",
    durationMs: 4700,
    duration: "4.7 s",
    status: "failed",
    spans: [
      {
        id: "span-load-ledger",
        name: "load_ledger",
        service: "tools",
        kind: "tool",
        start: 0,
        duration: 900,
        status: "ok",
        attrs: { rows: "248", source: "billing" },
      },
      {
        id: "span-match",
        name: "match_payments",
        service: "gateway",
        kind: "llm",
        start: 900,
        duration: 1500,
        status: "ok",
        attrs: { model: "claude-sonnet", matched: "246" },
      },
      {
        id: "span-export",
        name: "export_ledger",
        service: "policy",
        kind: "policy",
        start: 2400,
        duration: 1800,
        status: "error",
        attrs: { scope: "ledger.export", decision: "denied" },
        events: ["Policy check failed: approved workspace scope missing"],
      },
      {
        id: "span-notify-owner",
        name: "notify_owner",
        service: "runner",
        kind: "agent",
        start: 4200,
        duration: 320,
        status: "ok",
        attrs: { channel: "email" },
      },
      {
        id: "span-close-run",
        name: "close_run",
        service: "runner",
        kind: "agent",
        start: 4520,
        duration: 180,
        status: "ok",
        attrs: { run: "4804" },
      },
    ],
  },
  {
    id: "tr-7c1e04",
    name: "support-triage",
    started: "14:31:40",
    durationMs: 1800,
    duration: "1.8 s",
    status: "success",
    spans: [
      {
        id: "span-classify",
        name: "classify_ticket",
        service: "gateway",
        kind: "llm",
        start: 0,
        duration: 520,
        status: "ok",
        attrs: { model: "gpt-5", intent: "billing" },
      },
      {
        id: "span-help",
        name: "search_help_center",
        service: "memory",
        kind: "memory",
        start: 520,
        duration: 380,
        status: "ok",
        attrs: { docs: "4" },
      },
      {
        id: "span-draft",
        name: "draft_reply",
        service: "gateway",
        kind: "llm",
        start: 900,
        duration: 760,
        status: "ok",
        attrs: { model: "gpt-5", tokens: "842" },
      },
      {
        id: "span-post",
        name: "post_reply",
        service: "tools",
        kind: "tool",
        start: 1660,
        duration: 140,
        status: "ok",
        attrs: { channel: "#support" },
      },
    ],
  },
  {
    id: "tr-5b90d2",
    name: "release-notes-crawler",
    started: "14:28:07",
    durationMs: 3100,
    duration: "3.1 s",
    status: "success",
    spans: [
      {
        id: "span-fetch-sources",
        name: "fetch_sources",
        service: "tools",
        kind: "tool",
        start: 0,
        duration: 1100,
        status: "ok",
        attrs: { sources: "6" },
      },
      {
        id: "span-dedupe",
        name: "dedupe_entries",
        service: "runner",
        kind: "agent",
        start: 1100,
        duration: 420,
        status: "ok",
        attrs: { entries: "38" },
      },
      {
        id: "span-summarize",
        name: "summarize",
        service: "gateway",
        kind: "llm",
        start: 1520,
        duration: 980,
        status: "ok",
        attrs: { model: "claude-sonnet", tokens: "1,204" },
      },
      {
        id: "span-write-digest",
        name: "write_digest",
        service: "tools",
        kind: "tool",
        start: 2500,
        duration: 380,
        status: "ok",
        attrs: { format: "markdown" },
      },
      {
        id: "span-notify-channel",
        name: "notify_channel",
        service: "tools",
        kind: "tool",
        start: 2880,
        duration: 220,
        status: "ok",
        attrs: { channel: "#releases" },
      },
    ],
  },
  {
    id: "tr-3d7c55",
    name: "onboarding-email",
    started: "10:15:02",
    durationMs: 1100,
    duration: "1.1 s",
    status: "success",
    spans: [
      {
        id: "span-load-template",
        name: "load_template",
        service: "runner",
        kind: "agent",
        start: 0,
        duration: 120,
        status: "ok",
        attrs: { template: "welcome-v3" },
      },
      {
        id: "span-personalize",
        name: "render_personalization",
        service: "gateway",
        kind: "llm",
        start: 120,
        duration: 640,
        status: "ok",
        attrs: { model: "gpt-5", tokens: "318" },
      },
      {
        id: "span-send-email",
        name: "send_welcome_email",
        service: "tools",
        kind: "tool",
        start: 760,
        duration: 340,
        status: "ok",
        attrs: { provider: "gmail", retries: "1" },
      },
    ],
  },
  {
    id: "tr-6e0b12",
    name: "policy-audit",
    started: "13:45:00",
    durationMs: 600,
    duration: "0.6 s",
    status: "success",
    spans: [
      {
        id: "span-scan-policy",
        name: "scan_policy",
        service: "policy",
        kind: "policy",
        start: 0,
        duration: 420,
        status: "ok",
        attrs: { tools: "18", violations: "0" },
      },
      {
        id: "span-sign-audit",
        name: "sign_audit",
        service: "runner",
        kind: "agent",
        start: 420,
        duration: 180,
        status: "ok",
        attrs: { run: "4818" },
      },
    ],
  },
];

const initialFailures: MonitorFailure[] = [
  {
    id: "fail-1",
    title: "fetch_invoices timed out",
    run: "4812",
    workflow: "nightly-report",
    firstSeen: "11:30:06",
    severity: "high",
    status: "open",
    traceId: "tr-8f2a91",
    error: "TimeoutError: tool fetch_invoices exceeded 1200 ms budget",
    impact: "Nightly report was not delivered.",
    nextStep: "Raise the step timeout to 4000 ms, then retry.",
  },
  {
    id: "fail-2",
    title: "Ledger export rejected",
    run: "4804",
    workflow: "invoice-reconciler",
    firstSeen: "09:58:22",
    severity: "high",
    status: "open",
    traceId: "tr-2a44f0",
    error: "PolicyError: export_ledger requires an approved workspace scope",
    impact: "Invoice reconciliation paused at the export step.",
    nextStep: "Approve the export_ledger scope or use the read-only ledger.",
  },
  {
    id: "fail-3",
    title: "Approval expired before send",
    run: "4809",
    workflow: "onboarding-email",
    firstSeen: "Yesterday 16:40",
    severity: "medium",
    status: "resolved",
    traceId: "tr-3d7c55",
    error: "ApprovalTimeout: send_welcome_email was not approved within 15 min",
    impact: "Welcome email delayed by one retry.",
    nextStep: "No action needed.",
  },
];

const initialRuns: MonitorRun[] = [
  {
    id: "4823",
    workflow: "invoice-reconciler",
    trigger: "Schedule",
    status: "Queued",
    durationMs: 0,
    duration: "—",
    started: "14:34",
  },
  {
    id: "4822",
    workflow: "nightly-report",
    trigger: "Schedule",
    status: "Running",
    durationMs: 900,
    duration: "0.9 s",
    started: "14:33",
  },
  {
    id: "4821",
    workflow: "support-triage",
    trigger: "Webhook",
    status: "Success",
    durationMs: 1800,
    duration: "1.8 s",
    started: "14:31",
    traceId: "tr-7c1e04",
  },
  {
    id: "4820",
    workflow: "release-notes-crawler",
    trigger: "Schedule",
    status: "Success",
    durationMs: 3100,
    duration: "3.1 s",
    started: "14:28",
    traceId: "tr-5b90d2",
  },
  {
    id: "4818",
    workflow: "policy-audit",
    trigger: "Schedule",
    status: "Success",
    durationMs: 600,
    duration: "0.6 s",
    started: "13:45",
    traceId: "tr-6e0b12",
  },
  {
    id: "4815",
    workflow: "support-triage",
    trigger: "Webhook",
    status: "Success",
    durationMs: 2000,
    duration: "2.0 s",
    started: "12:12",
  },
  {
    id: "4812",
    workflow: "nightly-report",
    trigger: "Schedule",
    status: "Failed",
    durationMs: 2400,
    duration: "2.4 s",
    started: "11:30",
    traceId: "tr-8f2a91",
  },
  {
    id: "4809",
    workflow: "onboarding-email",
    trigger: "Schedule",
    status: "Success",
    durationMs: 1100,
    duration: "1.1 s",
    started: "10:15",
    traceId: "tr-3d7c55",
  },
  {
    id: "4804",
    workflow: "invoice-reconciler",
    trigger: "Manual",
    status: "Failed",
    durationMs: 4700,
    duration: "4.7 s",
    started: "09:58",
    traceId: "tr-2a44f0",
  },
];

const rangeOptions: SelectOption<MonitorRange>[] = [
  { value: "1h", label: "Last hour" },
  { value: "24h", label: "Last 24 hours" },
  { value: "7d", label: "Last 7 days" },
];

interface RangeMetric {
  label: string;
  runs: string;
  runsDelta: string;
  success: string;
  successDelta: string;
  successDirection: "up" | "down" | "flat";
  successTone: "success" | "warning" | "danger";
  p95: string;
  p95Delta: string;
  p95Direction: "up" | "down" | "flat";
  p95Tone: "success" | "warning" | "danger";
  chart: ChartDatum[];
  runsSpark: number[];
  successSpark: number[];
  latencySpark: number[];
}

const hourLabels = [
  "13:35",
  "13:40",
  "13:45",
  "13:50",
  "13:55",
  "14:00",
  "14:05",
  "14:10",
  "14:15",
  "14:20",
  "14:25",
  "14:30",
];
const dayLabels = [
  "00:00",
  "01:00",
  "02:00",
  "03:00",
  "04:00",
  "05:00",
  "06:00",
  "07:00",
  "08:00",
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
  "19:00",
  "20:00",
  "21:00",
  "22:00",
  "23:00",
];
const weekLabels = [
  "Mon 16",
  "Tue 17",
  "Wed 18",
  "Thu 19",
  "Fri 20",
  "Sat 21",
  "Sun 22",
];

function chartFrom(labels: string[], values: number[]): ChartDatum[] {
  return labels.map((label, index) => ({
    label,
    value: values[index] ?? 0,
  }));
}

const rangeMetrics: Record<MonitorRange, RangeMetric> = {
  "1h": {
    label: "Last hour",
    runs: "102",
    runsDelta: "+11",
    success: "99.1",
    successDelta: "+0.3 pts",
    successDirection: "up",
    successTone: "success",
    p95: "1.9",
    p95Delta: "-0.2 s",
    p95Direction: "down",
    p95Tone: "success",
    chart: chartFrom(hourLabels, [6, 7, 5, 8, 7, 9, 8, 10, 9, 11, 10, 12]),
    runsSpark: [4, 5, 5, 6, 7, 7, 8, 8, 9, 10, 10, 11],
    successSpark: [
      98, 98.5, 99, 98.8, 99.2, 99.1, 99, 99.3, 99.2, 99.4, 99.1, 99.1,
    ],
    latencySpark: [2.3, 2.2, 2.1, 2, 2.1, 1.9, 2, 1.9, 1.8, 1.9, 1.9, 1.9],
  },
  "24h": {
    label: "Last 24 hours",
    runs: "2,480",
    runsDelta: "+8.4%",
    success: "98.2",
    successDelta: "+0.4 pts",
    successDirection: "up",
    successTone: "success",
    p95: "2.4",
    p95Delta: "-0.1 s",
    p95Direction: "down",
    p95Tone: "success",
    chart: chartFrom(
      dayLabels,
      [
        62, 48, 36, 31, 29, 34, 58, 96, 124, 138, 132, 118, 120, 126, 142, 148,
        136, 128, 152, 164, 142, 124, 98, 94,
      ],
    ),
    runsSpark: [74, 88, 102, 96, 118, 124, 110, 132, 141],
    successSpark: [97.4, 97.8, 98, 97.9, 98.3, 98.1, 98.4, 98.2, 98.2],
    latencySpark: [2.8, 2.7, 2.6, 2.5, 2.6, 2.4, 2.5, 2.4, 2.4],
  },
  "7d": {
    label: "Last 7 days",
    runs: "17,940",
    runsDelta: "+5.1%",
    success: "97.8",
    successDelta: "-0.2 pts",
    successDirection: "down",
    successTone: "warning",
    p95: "2.6",
    p95Delta: "+0.1 s",
    p95Direction: "up",
    p95Tone: "warning",
    chart: chartFrom(weekLabels, [2410, 2680, 2520, 2790, 2910, 2380, 2250]),
    runsSpark: [2380, 2540, 2490, 2710, 2860, 2450, 2250],
    successSpark: [98.1, 98, 97.9, 98.2, 97.7, 97.6, 97.8],
    latencySpark: [2.4, 2.5, 2.5, 2.4, 2.6, 2.7, 2.6],
  },
};

const failureBars: ChartDatum[] = [
  { label: "Invoices", value: 7 },
  { label: "Slack", value: 3 },
  { label: "GitHub", value: 2 },
  { label: "Policy", value: 1 },
];

export function MonitoringTemplate({
  product,
  workspaceName,
}: OperationsTemplateProps) {
  const productName = productLabel(product);
  const [range, setRange] = useState<MonitorRange>("24h");
  const [view, setView] = useState<MonitorView>("logs");
  const [notice, setNotice] = useState<{
    tone: Tone;
    text: string;
  } | null>(null);
  const [logQuery, setLogQuery] = useState("");
  const [logLevel, setLogLevel] = useState<"all" | LogLevel>("all");
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [traceFilter, setTraceFilter] = useState<"all" | TraceStatus>("all");
  const [selectedTraceId, setSelectedTraceId] = useState("tr-8f2a91");
  const [selectedSpanId, setSelectedSpanId] = useState<string | null>(
    "span-invoices",
  );
  const [failures, setFailures] = useState<MonitorFailure[]>(() =>
    initialFailures.map((failure) => ({ ...failure })),
  );
  const [failureFilter, setFailureFilter] = useState<"all" | FailureStatus>(
    "all",
  );
  const [runs, setRuns] = useState<MonitorRun[]>(() =>
    initialRuns.map((run) => ({ ...run })),
  );
  const [runQuery, setRunQuery] = useState("");
  const [runStatusFilter, setRunStatusFilter] = useState<"" | RunStatus>("");
  const [runSort, setRunSort] = useState<Sort<RunKey>>({
    key: "run",
    direction: "desc",
  });

  const meta = rangeMetrics[range];
  const openFailures = failures.filter(
    (failure) => failure.status === "open",
  ).length;

  const logNeedle = logQuery.trim().toLowerCase();
  const filteredLogs = monitorLogs.filter((log) => {
    if (logLevel !== "all" && log.level !== logLevel) return false;
    if (!logNeedle) return true;
    return `${log.time} ${logLevelLabels[log.level]} ${log.service} ${log.message} #${log.run} ${log.traceId ?? ""}`
      .toLowerCase()
      .includes(logNeedle);
  });

  const filteredTraces = monitorTraces.filter(
    (trace) => traceFilter === "all" || trace.status === traceFilter,
  );
  const selectedTrace =
    filteredTraces.find((trace) => trace.id === selectedTraceId) ??
    filteredTraces[0] ??
    null;
  const selectedSpan =
    selectedTrace?.spans.find((span) => span.id === selectedSpanId) ??
    selectedTrace?.spans.find((span) => span.status === "error") ??
    selectedTrace?.spans[0] ??
    null;

  const filteredFailures = failures.filter(
    (failure) => failureFilter === "all" || failure.status === failureFilter,
  );

  const filteredRuns = useMemo(() => {
    const needle = runQuery.trim().toLowerCase();
    let rows = runs.filter((run) => {
      if (runStatusFilter && run.status !== runStatusFilter) return false;
      if (!needle) return true;
      return `${run.id} ${run.workflow} ${run.trigger} ${run.status} ${run.traceId ?? ""}`
        .toLowerCase()
        .includes(needle);
    });
    rows = [...rows].sort((a, b) => {
      let compared = 0;
      if (runSort.key === "run") {
        compared = Number(a.id) - Number(b.id);
      } else if (runSort.key === "duration") {
        compared = a.durationMs - b.durationMs;
      } else if (runSort.key !== "actions") {
        compared = String(a[runSort.key]).localeCompare(
          String(b[runSort.key]),
          "en",
          { numeric: true },
        );
      }
      return runSort.direction === "asc" ? compared : -compared;
    });
    return rows;
  }, [runs, runQuery, runStatusFilter, runSort]);

  function defaultSpanId(trace: MonitorTrace) {
    return (
      trace.spans.find((span) => span.status === "error")?.id ??
      trace.spans[0]?.id ??
      null
    );
  }

  function openTrace(traceId: string) {
    const trace = monitorTraces.find((item) => item.id === traceId);
    if (!trace) return;
    setTraceFilter("all");
    setView("traces");
    setSelectedTraceId(trace.id);
    setSelectedSpanId(defaultSpanId(trace));
    setNotice(null);
  }

  function selectTrace(trace: MonitorTrace) {
    setSelectedTraceId(trace.id);
    setSelectedSpanId(defaultSpanId(trace));
  }

  function changeTraceFilter(next: "all" | TraceStatus) {
    setTraceFilter(next);
    const list = monitorTraces.filter(
      (trace) => next === "all" || trace.status === next,
    );
    if (list.length && !list.some((trace) => trace.id === selectedTraceId)) {
      setSelectedTraceId(list[0].id);
      setSelectedSpanId(defaultSpanId(list[0]));
    }
  }

  function retryFailure(id: string) {
    const failure = failures.find((item) => item.id === id);
    if (!failure || failure.status !== "open") return;
    setFailures((previous) =>
      previous.map((item) =>
        item.id === id ? { ...item, status: "resolved" as const } : item,
      ),
    );
    setRuns((previous) =>
      previous.map((run) =>
        run.id === failure.run
          ? {
              ...run,
              status: "Running" as const,
              trigger: "Retry" as const,
              started: "Just now",
            }
          : run,
      ),
    );
    setNotice({
      tone: "info",
      text: `Retry queued for run #${failure.run} (preview).`,
    });
  }

  function clearRunFilters() {
    setRunQuery("");
    setRunStatusFilter("");
  }

  const runColumns: Column<MonitorRun, RunKey>[] = [
    {
      key: "run",
      label: "Run",
      sortable: true,
      cell: (run) => <span className="tpl-mon-run-id">#{run.id}</span>,
    },
    {
      key: "workflow",
      label: "Workflow",
      sortable: true,
      cell: (run) => (
        <span className="tpl-mon-run-workflow">{run.workflow}</span>
      ),
    },
    {
      key: "trigger",
      label: "Trigger",
      sortable: true,
      cell: (run) => <Text variant="muted">{run.trigger}</Text>,
    },
    {
      key: "status",
      label: "Status",
      sortable: true,
      cell: (run) => (
        <Badge tone={runStatusTone[run.status]}>{run.status}</Badge>
      ),
    },
    {
      key: "duration",
      label: "Duration",
      sortable: true,
      cell: (run) => <span className="tpl-mon-mono">{run.duration}</span>,
    },
    {
      key: "started",
      label: "Started",
      sortable: true,
      cell: (run) => (
        <Text variant="muted" className="tpl-mon-mono">
          {run.started}
        </Text>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      cell: (run) =>
        run.traceId ? (
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Inspect run #${run.id}`}
            onClick={() => openTrace(run.traceId as string)}
          >
            Inspect
          </Button>
        ) : (
          <Text variant="muted">—</Text>
        ),
    },
  ];

  const logsView = (
    <div className="tpl-mon-view">
      <div className="tpl-mon-toolbar">
        <div className="tpl-ops-search">
          <SearchField
            aria-label="Search logs"
            placeholder="Search logs…"
            value={logQuery}
            onChange={setLogQuery}
          />
        </div>
        <SegmentedControl<"all" | LogLevel>
          label="Filter by level"
          size="sm"
          value={logLevel}
          options={logLevelFilters}
          onChange={setLogLevel}
        />
        <Text variant="muted" className="tpl-mon-count">
          {filteredLogs.length} of {monitorLogs.length} entries
        </Text>
      </div>

      {filteredLogs.length ? (
        <ol className="tpl-mon-logs" aria-label="Log entries">
          {filteredLogs.map((log) => {
            const expanded = expandedLogId === log.id;
            const detailId = `tpl-mon-log-${log.id}`;
            const hasTrace = Boolean(
              log.traceId &&
              monitorTraces.some((trace) => trace.id === log.traceId),
            );
            return (
              <li key={log.id} className="tpl-mon-log" data-level={log.level}>
                <button
                  type="button"
                  className="tpl-mon-log-row"
                  aria-expanded={expanded}
                  aria-controls={expanded ? detailId : undefined}
                  onClick={() => setExpandedLogId(expanded ? null : log.id)}
                >
                  <span className="tpl-mon-time">{log.time}</span>
                  <Badge tone={logLevelTone[log.level]}>
                    {logLevelLabels[log.level]}
                  </Badge>
                  <span className="tpl-mon-service">{log.service}</span>
                  <span className="tpl-mon-message">{log.message}</span>
                  <ChevronDown
                    size={14}
                    aria-hidden
                    className="tpl-mon-chevron"
                  />
                </button>
                {expanded ? (
                  <div id={detailId} className="tpl-mon-log-detail">
                    <dl className="tpl-mon-attrs">
                      <div>
                        <dt>Run</dt>
                        <dd>#{log.run}</dd>
                      </div>
                      {log.traceId ? (
                        <div>
                          <dt>Trace</dt>
                          <dd>{log.traceId}</dd>
                        </div>
                      ) : null}
                      {Object.entries(log.attrs).map(([key, value]) => (
                        <div key={key}>
                          <dt>{key}</dt>
                          <dd>{value}</dd>
                        </div>
                      ))}
                    </dl>
                    {hasTrace && log.traceId ? (
                      <div className="tpl-mon-detail-actions">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => openTrace(log.traceId as string)}
                        >
                          View trace
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      ) : (
        <EmptyState
          icon={<Search />}
          tone="neutral"
          title="No log entries"
          description="No entries match this search and level."
          actions={
            <Button
              size="sm"
              onClick={() => {
                setLogQuery("");
                setLogLevel("all");
              }}
            >
              Clear filters
            </Button>
          }
        />
      )}
    </div>
  );

  const tracesView = (
    <div className="tpl-mon-view">
      <div className="tpl-mon-toolbar">
        <SegmentedControl<"all" | TraceStatus>
          label="Filter traces"
          size="sm"
          value={traceFilter}
          options={traceFilters}
          onChange={changeTraceFilter}
        />
        <Text variant="muted" className="tpl-mon-count">
          {filteredTraces.length} of {monitorTraces.length} traces
        </Text>
      </div>

      {filteredTraces.length && selectedTrace ? (
        <div className="tpl-mon-trace-layout">
          <ul className="tpl-mon-trace-list" aria-label="Traces">
            {filteredTraces.map((trace) => (
              <li key={trace.id}>
                <button
                  type="button"
                  className="tpl-mon-trace-item"
                  aria-pressed={selectedTrace.id === trace.id}
                  data-trace={trace.id}
                  onClick={() => selectTrace(trace)}
                >
                  <span className="tpl-mon-trace-name">{trace.name}</span>
                  <Badge tone={traceStatusTone[trace.status]}>
                    {traceStatusLabels[trace.status]}
                  </Badge>
                  <span className="tpl-mon-trace-meta">
                    {trace.id} · {trace.duration} · {trace.spans.length} spans
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <Card className="tpl-mon-trace-detail">
            <div className="tpl-ops-card-head">
              <div>
                <h3>{selectedTrace.name}</h3>
                <Text variant="muted">
                  {selectedTrace.id} · {selectedTrace.started} ·{" "}
                  {selectedTrace.duration} · {selectedTrace.spans.length} spans
                </Text>
              </div>
              <Badge tone={traceStatusTone[selectedTrace.status]}>
                {traceStatusLabels[selectedTrace.status]}
              </Badge>
            </div>

            <ol className="tpl-mon-spans" aria-label="Trace spans">
              {selectedTrace.spans.map((span) => {
                const left = (span.start / selectedTrace.durationMs) * 100;
                const width = Math.max(
                  3,
                  (span.duration / selectedTrace.durationMs) * 100,
                );
                const active = selectedSpan?.id === span.id;
                return (
                  <li key={span.id} className="tpl-mon-span-item">
                    <button
                      type="button"
                      className="tpl-mon-span"
                      aria-pressed={active}
                      aria-label={`${span.name}, ${span.service}, ${span.duration} ms, ${span.status === "error" ? "error" : "ok"}`}
                      onClick={() => setSelectedSpanId(span.id)}
                    >
                      <span className="tpl-mon-span-name">
                        {span.name}
                        <span className="tpl-mon-span-service">
                          {span.service}
                        </span>
                      </span>
                      <span className="tpl-mon-span-track" aria-hidden="true">
                        <span
                          className="tpl-mon-span-bar"
                          data-status={span.status}
                          data-kind={span.kind}
                          style={{
                            marginInlineStart: `${left}%`,
                            width: `${width}%`,
                          }}
                        />
                      </span>
                      <span className="tpl-mon-span-duration">
                        {span.duration} ms
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>

            {selectedSpan ? (
              <div
                className="tpl-mon-span-detail"
                role="region"
                aria-label="Span details"
              >
                <div className="tpl-mon-span-detail-head">
                  <div>
                    <h4 className="tpl-mon-span-title">{selectedSpan.name}</h4>
                    <Text variant="muted">
                      {selectedSpan.service} · {selectedSpan.kind} ·{" "}
                      {selectedSpan.duration} ms
                    </Text>
                  </div>
                  <Badge
                    tone={
                      selectedSpan.status === "error" ? "danger" : "success"
                    }
                  >
                    {selectedSpan.status === "error" ? "Error" : "OK"}
                  </Badge>
                </div>
                <dl className="tpl-mon-attrs">
                  <div>
                    <dt>Start offset</dt>
                    <dd>{selectedSpan.start} ms</dd>
                  </div>
                  {Object.entries(selectedSpan.attrs ?? {}).map(
                    ([key, value]) => (
                      <div key={key}>
                        <dt>{key}</dt>
                        <dd>{value}</dd>
                      </div>
                    ),
                  )}
                </dl>
                {selectedSpan.events?.length ? (
                  <div className="tpl-mon-events-wrap">
                    <Text variant="muted" className="tpl-mon-events-label">
                      Events
                    </Text>
                    <ol className="tpl-mon-events">
                      {selectedSpan.events.map((event) => (
                        <li key={event}>{event}</li>
                      ))}
                    </ol>
                  </div>
                ) : null}
              </div>
            ) : null}
          </Card>
        </div>
      ) : (
        <EmptyState
          icon={<Search />}
          tone="neutral"
          title="No traces"
          description="No traces match this status."
          actions={
            <Button size="sm" onClick={() => changeTraceFilter("all")}>
              Show all traces
            </Button>
          }
        />
      )}
    </div>
  );

  const failuresView = (
    <div className="tpl-mon-view">
      <div className="tpl-mon-toolbar">
        <SegmentedControl<"all" | FailureStatus>
          label="Filter failures"
          size="sm"
          value={failureFilter}
          options={failureFilters}
          onChange={setFailureFilter}
        />
        <Text variant="muted" className="tpl-mon-count">
          {filteredFailures.length} of {failures.length} failures
        </Text>
      </div>

      {filteredFailures.length ? (
        <div className="tpl-mon-failure-list">
          {filteredFailures.map((failure) => (
            <Card
              key={failure.id}
              className="tpl-mon-failure"
              data-failure={failure.id}
            >
              <div className="tpl-ops-card-head">
                <div>
                  <h3>{failure.title}</h3>
                  <Text variant="muted">
                    Run #{failure.run} · {failure.workflow} ·{" "}
                    {failure.firstSeen}
                  </Text>
                </div>
                <div className="tpl-mon-badges">
                  <Badge
                    tone={failure.status === "open" ? "danger" : "success"}
                  >
                    {failure.status === "open" ? "Open" : "Resolved"}
                  </Badge>
                  <Badge
                    tone={failure.severity === "high" ? "danger" : "warning"}
                  >
                    {failure.severity === "high" ? "High" : "Medium"}
                  </Badge>
                </div>
              </div>
              <code className="tpl-mon-error">{failure.error}</code>
              <div className="tpl-mon-failure-copy">
                <p>
                  <strong>Impact:</strong> {failure.impact}
                </p>
                <p>
                  <strong>
                    {failure.status === "open" ? "Next step:" : "Resolution:"}
                  </strong>{" "}
                  {failure.nextStep}
                </p>
              </div>
              <div className="tpl-mon-failure-actions">
                {failure.status === "open" ? (
                  <Button
                    size="sm"
                    variant="primary"
                    aria-label={`Retry run #${failure.run}`}
                    onClick={() => retryFailure(failure.id)}
                  >
                    <RefreshCw size={13} aria-hidden />
                    Retry run
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="secondary"
                  aria-label={`View trace for run #${failure.run}`}
                  onClick={() => openTrace(failure.traceId)}
                >
                  View trace
                </Button>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<CheckCircle2 />}
          tone="success"
          title="No failures here"
          description="Nothing matches this filter."
          actions={
            <Button size="sm" onClick={() => setFailureFilter("all")}>
              Show all failures
            </Button>
          }
        />
      )}
    </div>
  );

  const historyView = (
    <div className="tpl-mon-view">
      <DataTable<MonitorRun, RunKey>
        label="Execution history"
        className="tpl-mon-runs"
        rows={filteredRuns}
        columns={runColumns}
        rowKey={(run) => run.id}
        sort={runSort}
        onSort={setRunSort}
        search={{
          value: runQuery,
          onChange: setRunQuery,
          placeholder: "Search runs…",
          label: "Search execution history",
          clearLabel: "Clear run search",
        }}
        filters={[
          {
            key: "status",
            label: "Status",
            value: runStatusFilter,
            options: [
              { value: "Success", label: "Success" },
              { value: "Failed", label: "Failed" },
              { value: "Running", label: "Running" },
              { value: "Queued", label: "Queued" },
            ],
            onChange: (value) => setRunStatusFilter(value as "" | RunStatus),
            allLabel: "All statuses",
          },
        ]}
        empty={
          <EmptyState
            icon={<Search />}
            tone="neutral"
            title="No runs match"
            description="Try a different search or status."
            actions={
              <Button size="sm" onClick={clearRunFilters}>
                Clear filters
              </Button>
            }
          />
        }
      />
    </div>
  );

  return (
    <div className="tpl-ops-page tpl-mon-page">
      <header className="tpl-ops-head">
        <div className="tpl-ops-head-main">
          <div className="tpl-ops-product">
            <span className="tpl-ops-mark" aria-hidden="true">
              <ProductMark product={product} size={16} />
            </span>
            <span>{productName}</span>
            <span aria-hidden="true">·</span>
            <span>{workspaceName}</span>
          </div>
          <h2>Monitoring</h2>
          <p className="tpl-ops-muted">
            Logs, traces, failures and run history for this workspace.
          </p>
        </div>
        <div className="tpl-ops-tags">
          <Badge tone="success">
            <span className="tpl-ops-live-dot" aria-hidden="true" />
            Live
          </Badge>
          <Badge>Synthetic telemetry</Badge>
        </div>
      </header>

      {notice ? (
        <Callout tone={notice.tone} role="status">
          {notice.text}
        </Callout>
      ) : null}

      <div className="tpl-ops-metric-grid">
        <div className="tpl-ops-metric" data-metric="runs">
          <Metric
            label="Runs"
            value={meta.runs}
            delta={{
              value: meta.runsDelta,
              direction: "up",
              tone: "success",
              label: "vs previous",
            }}
            sparkline={{ data: meta.runsSpark, tone: "accent" }}
          />
        </div>
        <div className="tpl-ops-metric" data-metric="success">
          <Metric
            label="Success rate"
            value={meta.success}
            unit="%"
            delta={{
              value: meta.successDelta,
              direction: meta.successDirection,
              tone: meta.successTone,
              label: "vs previous",
            }}
            sparkline={{ data: meta.successSpark, tone: "success" }}
          />
        </div>
        <div className="tpl-ops-metric" data-metric="latency">
          <Metric
            label="p95 latency"
            value={meta.p95}
            unit="s"
            delta={{
              value: meta.p95Delta,
              direction: meta.p95Direction,
              tone: meta.p95Tone,
              label: "vs previous",
            }}
            sparkline={{ data: meta.latencySpark, tone: "info" }}
          />
        </div>
        <div className="tpl-ops-metric" data-metric="open-failures">
          <Metric
            label="Open failures"
            value={openFailures}
            delta={{
              value: openFailures ? "Needs review" : "Clear",
              direction: "flat",
              label: "current",
            }}
            footer={
              <Text variant="muted">
                {openFailures ? "Oldest open 42 min" : "No open failures"}
              </Text>
            }
          />
        </div>
      </div>

      <div className="tpl-mon-charts">
        <LineChart
          area
          title="Run volume"
          description={`${meta.label} · ${workspaceName}`}
          label="Run volume"
          unit="runs"
          height={196}
          data={meta.chart}
          actions={
            <Select<MonitorRange>
              aria-label="Time range"
              size="sm"
              value={range}
              options={rangeOptions}
              onChange={(next) => setRange(next)}
            />
          }
        />
        <BarChart
          title="Failures by step"
          description="Synthetic failures in this preview"
          label="Failures by step"
          unit="failures"
          height={196}
          data={failureBars}
        />
      </div>

      <Card className="tpl-mon-views">
        <Tabs
          label="Monitoring views"
          className="tpl-mon-tabs"
          value={view}
          onChange={(id) => setView(id as MonitorView)}
          items={[
            { id: "logs", label: "Logs", content: logsView },
            { id: "traces", label: "Traces", content: tracesView },
            { id: "failures", label: "Failures", content: failuresView },
            {
              id: "history",
              label: "Execution history",
              content: historyView,
            },
          ]}
        />
      </Card>
    </div>
  );
}

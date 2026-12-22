import {
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Badge,
  Button,
  Callout,
  Card,
  ConfirmationDialog,
  EmptyState,
  IconButton,
  Modal,
  Progress,
  Radio,
  RadioGroup,
  Select,
  TextField,
  type SelectOption,
} from "@kasitek-labs/design";
import { ApiKeyField } from "@kasitek-labs/design/shell";
import { DataTable, type Column, type Sort } from "@kasitek-labs/design/table";
import {
  ProductMark,
  productBrands,
  type Product,
} from "@kasitek-labs/design/brand";
import {
  ChartNoAxesColumn,
  Download,
  Globe,
  KeyRound,
  Layers,
  Lock,
  Plus,
  Zap,
} from "@kasitek-labs/design/icons";
import "../account-templates.css";

interface AccountTemplateProps {
  product: Product;
  workspaceName: string;
}

interface NoticeState {
  tone: "success" | "info" | "warning";
  text: string;
}

function productNameFor(product: Product) {
  return productBrands.find((brand) => brand.id === product)?.name ?? product;
}

function AccountHeader({
  product,
  workspaceName,
  title,
  description,
  action,
}: {
  product: Product;
  workspaceName: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <header className="tpl-acct-head">
      <div className="tpl-acct-head-main">
        <div className="tpl-acct-product">
          <span className="tpl-acct-mark" aria-hidden="true">
            <ProductMark product={product} size={16} />
          </span>
          <span>{productNameFor(product)}</span>
          <span aria-hidden="true">·</span>
          <span>{workspaceName}</span>
        </div>
        <h2>{title}</h2>
        <p className="tpl-acct-muted">{description}</p>
      </div>
      {action ? <div className="tpl-acct-head-actions">{action}</div> : null}
    </header>
  );
}

function SectionTitle({
  icon,
  title,
  description,
}: {
  icon: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="tpl-acct-card-title">
      <span className="tpl-acct-icon" aria-hidden="true">
        {icon}
      </span>
      <div className="tpl-acct-title-copy">
        <h3>{title}</h3>
        <p className="tpl-acct-muted">{description}</p>
      </div>
    </div>
  );
}

function AccountNotice({ notice }: { notice: NoticeState | null }) {
  if (!notice) return null;
  return (
    <Callout tone={notice.tone} role="status" className="tpl-acct-notice">
      {notice.text}
    </Callout>
  );
}

/* --------------------------------- Billing -------------------------------- */

type PlanId = "starter" | "growth" | "scale";

interface BillingPlan {
  id: PlanId;
  name: string;
  price: number;
  description: string;
}

const BILLING_PLANS: readonly BillingPlan[] = [
  {
    id: "starter",
    name: "Starter",
    price: 0,
    description: "300 credits · 2 seats · 5,000 runs / month",
  },
  {
    id: "growth",
    name: "Growth",
    price: 29,
    description: "1,000 credits · 6 seats · 20,000 runs / month",
  },
  {
    id: "scale",
    name: "Scale",
    price: 79,
    description: "2,000 credits · 10 seats · 50,000 runs / month",
  },
];

const planById = Object.fromEntries(
  BILLING_PLANS.map((plan) => [plan.id, plan]),
) as Record<PlanId, BillingPlan>;

type UsageRange = "7" | "30" | "cycle";

const usageOptions: SelectOption<UsageRange>[] = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "cycle", label: "This cycle" },
];

const USAGE_BY_RANGE: Record<UsageRange, { runs: number; toolCalls: number }> =
  {
    "7": { runs: 3820, toolCalls: 12400 },
    "30": { runs: 14960, toolCalls: 48200 },
    cycle: { runs: 19840, toolCalls: 64800 },
  };

const USAGE_LIMITS = { runs: 50000, toolCalls: 100000, storage: 25 };

type InvoiceStatus = "Paid" | "Refunded";
type InvoiceSortKey = "id" | "date" | "amount" | "status" | "actions";

interface Invoice {
  id: string;
  date: string;
  sortDate: number;
  amount: number;
  status: InvoiceStatus;
}

const INITIAL_INVOICES: readonly Invoice[] = [
  {
    id: "INV-2026-014",
    date: "14 Dec 2026",
    sortDate: 20261214,
    amount: 79,
    status: "Paid",
  },
  {
    id: "INV-2026-013",
    date: "14 Nov 2026",
    sortDate: 20261114,
    amount: 79,
    status: "Paid",
  },
  {
    id: "INV-2026-012",
    date: "14 Oct 2026",
    sortDate: 20261014,
    amount: 79,
    status: "Paid",
  },
  {
    id: "INV-2026-011",
    date: "14 Sep 2026",
    sortDate: 20260914,
    amount: 29,
    status: "Refunded",
  },
];

const numberFormat = new Intl.NumberFormat("en-US");

export function BillingTemplate({
  product,
  workspaceName,
}: AccountTemplateProps) {
  const [currentPlan, setCurrentPlan] = useState<PlanId>("scale");
  const [selectedPlan, setSelectedPlan] = useState<PlanId>("scale");
  const [pendingPlan, setPendingPlan] = useState<PlanId | null>(null);
  const [credits, setCredits] = useState({ remaining: 1240, total: 2000 });
  const [creditDialogOpen, setCreditDialogOpen] = useState(false);
  const [range, setRange] = useState<UsageRange>("30");
  const [invoiceSort, setInvoiceSort] = useState<Sort<InvoiceSortKey>>({
    key: "date",
    direction: "desc",
  });
  const [notice, setNotice] = useState<NoticeState | null>(null);

  const plan = planById[currentPlan];
  const nextPlan = pendingPlan ? planById[pendingPlan] : null;
  const usage = USAGE_BY_RANGE[range];

  const sortedInvoices = useMemo(() => {
    const factor = invoiceSort.direction === "asc" ? 1 : -1;
    return [...INITIAL_INVOICES].sort((left, right) => {
      let compared = 0;
      if (invoiceSort.key === "amount") {
        compared = left.amount - right.amount;
      } else if (invoiceSort.key === "date") {
        compared = left.sortDate - right.sortDate;
      } else {
        compared = left.id.localeCompare(right.id, "en", { numeric: true });
      }
      return compared * factor;
    });
  }, [invoiceSort]);

  const invoiceColumns: Column<Invoice, InvoiceSortKey>[] = [
    {
      key: "id",
      label: "Invoice",
      sortable: true,
      cell: (invoice) => <span className="tpl-acct-mono">{invoice.id}</span>,
    },
    {
      key: "date",
      label: "Date",
      sortable: true,
      cell: (invoice) => <span className="tpl-acct-date">{invoice.date}</span>,
    },
    {
      key: "amount",
      label: "Amount",
      sortable: true,
      align: "end",
      cell: (invoice) => (
        <span className="tpl-acct-amount">${invoice.amount.toFixed(2)}</span>
      ),
    },
    {
      key: "status",
      label: "Status",
      cell: (invoice) => (
        <Badge tone={invoice.status === "Paid" ? "success" : "info"}>
          {invoice.status}
        </Badge>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      align: "end",
      hideable: false,
      cell: (invoice) => (
        <IconButton
          size="sm"
          label={`Download ${invoice.id}`}
          onClick={() =>
            setNotice({
              tone: "info",
              text: `Invoice ${invoice.id} download prepared (preview).`,
            })
          }
        >
          <Download size={14} aria-hidden />
        </IconButton>
      ),
    },
  ];

  const usageMeters = [
    {
      id: "runs",
      label: "Agent runs",
      progressLabel: "Agent runs usage",
      used: usage.runs,
      limit: USAGE_LIMITS.runs,
      value: `${numberFormat.format(usage.runs)} / ${numberFormat.format(USAGE_LIMITS.runs)}`,
    },
    {
      id: "tools",
      label: "Tool calls",
      progressLabel: "Tool calls usage",
      used: usage.toolCalls,
      limit: USAGE_LIMITS.toolCalls,
      value: `${numberFormat.format(usage.toolCalls)} / ${numberFormat.format(USAGE_LIMITS.toolCalls)}`,
    },
    {
      id: "storage",
      label: "Storage",
      progressLabel: "Storage usage",
      used: 18.6,
      limit: USAGE_LIMITS.storage,
      value: `18.6 of ${USAGE_LIMITS.storage} GB`,
    },
  ];

  return (
    <div className="tpl-acct tpl-acct-billing">
      <AccountHeader
        product={product}
        workspaceName={workspaceName}
        title="Billing"
        description={`Plan, credits, usage and invoices for ${workspaceName}.`}
      />
      <AccountNotice notice={notice} />

      <div className="tpl-acct-billing-top">
        <Card className="tpl-acct-card tpl-acct-plan-card">
          <div className="tpl-acct-card-head">
            <SectionTitle
              icon={<Layers size={14} aria-hidden />}
              title="Plan"
              description="Renews 14 Jan 2027 · synthetic preview"
            />
            <Badge tone="success">{plan.name}</Badge>
          </div>

          <div className="tpl-acct-plan-summary">
            <div>
              <span className="tpl-acct-kicker">Current plan</span>
              <strong>{plan.name}</strong>
            </div>
            <div className="tpl-acct-plan-price">
              <strong>${plan.price}</strong>
              <span>/ month</span>
            </div>
          </div>

          <RadioGroup
            label="Choose a plan"
            value={selectedPlan}
            onValueChange={(next) => setSelectedPlan(next as PlanId)}
          >
            {BILLING_PLANS.map((option) => (
              <Radio
                key={option.id}
                value={option.id}
                label={
                  <span className="tpl-acct-plan-option">
                    <span className="tpl-acct-plan-option-name">
                      {option.name}
                    </span>
                    <span className="tpl-acct-plan-option-price">
                      ${option.price}/mo
                    </span>
                  </span>
                }
                description={option.description}
              />
            ))}
          </RadioGroup>

          <div className="tpl-acct-card-foot">
            <span className="tpl-acct-muted">
              Changes apply immediately in this preview.
            </span>
            <Button
              variant="primary"
              className="tpl-acct-primary"
              disabled={selectedPlan === currentPlan}
              onClick={() => setPendingPlan(selectedPlan)}
            >
              Change plan
            </Button>
          </div>
        </Card>

        <Card className="tpl-acct-card tpl-acct-credits-card">
          <div className="tpl-acct-card-head">
            <SectionTitle
              icon={<Zap size={14} aria-hidden />}
              title="Credits"
              description="Shared across the workspace."
            />
          </div>

          <div className="tpl-acct-credit-balance">
            <strong>{numberFormat.format(credits.remaining)}</strong>
            <span>of {numberFormat.format(credits.total)} credits left</span>
          </div>
          <Progress
            label="Credit balance"
            value={credits.remaining}
            max={credits.total}
            tone={
              credits.remaining / credits.total < 0.25 ? "warning" : "accent"
            }
            hideLabel
          />
          <div className="tpl-acct-card-foot">
            <span className="tpl-acct-muted">Top-ups do not expire.</span>
            <Button onClick={() => setCreditDialogOpen(true)}>
              <Plus size={14} aria-hidden />
              Add 500 credits
            </Button>
          </div>
        </Card>
      </div>

      <Card className="tpl-acct-card tpl-acct-usage-card">
        <div className="tpl-acct-card-head">
          <SectionTitle
            icon={<ChartNoAxesColumn size={14} aria-hidden />}
            title="Usage"
            description={`Metered across ${workspaceName}.`}
          />
          <Select<UsageRange>
            className="tpl-acct-select"
            size="sm"
            label="Usage period"
            value={range}
            options={usageOptions}
            onChange={(next) => setRange(next)}
          />
        </div>
        <div className="tpl-acct-usage-grid">
          {usageMeters.map((meter) => (
            <div className="tpl-acct-meter" key={meter.id}>
              <div className="tpl-acct-meter-head">
                <span>{meter.label}</span>
                <strong>{meter.value}</strong>
              </div>
              <Progress
                label={meter.progressLabel}
                value={meter.used}
                max={meter.limit}
                tone={meter.used / meter.limit > 0.85 ? "warning" : "accent"}
                hideLabel
                size="sm"
              />
            </div>
          ))}
        </div>
      </Card>

      <section className="tpl-acct-section" aria-labelledby="tpl-acct-invoices">
        <div className="tpl-acct-section-head">
          <h3 id="tpl-acct-invoices">Invoices</h3>
          <span className="tpl-acct-muted">
            Synthetic billing history · PDF downloads are simulated
          </span>
        </div>
        <DataTable<Invoice, InvoiceSortKey>
          label="Invoices"
          rows={sortedInvoices}
          rowKey={(invoice) => invoice.id}
          sort={invoiceSort}
          onSort={(next) => setInvoiceSort(next)}
          columns={invoiceColumns}
        />
      </section>

      <ConfirmationDialog
        open={pendingPlan !== null}
        onClose={() => setPendingPlan(null)}
        onConfirm={() => {
          if (!nextPlan) return;
          setCurrentPlan(nextPlan.id);
          setNotice({
            tone: "success",
            text: `Plan changed to ${nextPlan.name}.`,
          });
        }}
        title={nextPlan ? `Switch to ${nextPlan.name}?` : "Change plan"}
        description={
          nextPlan
            ? `${workspaceName} moves to ${nextPlan.name} at $${nextPlan.price} per month. Usage limits update immediately in this preview.`
            : undefined
        }
        confirmLabel="Switch plan"
        cancelLabel="Keep current plan"
        initialFocus="cancel"
      />

      <ConfirmationDialog
        open={creditDialogOpen}
        onClose={() => setCreditDialogOpen(false)}
        onConfirm={() => {
          setCredits((previous) => ({
            remaining: previous.remaining + 500,
            total: previous.total + 500,
          }));
          setNotice({ tone: "success", text: "Added 500 credits." });
        }}
        title="Add 500 credits?"
        description={`Adds a synthetic 500-credit top-up to ${workspaceName}. No payment is taken in this preview.`}
        confirmLabel="Add credits"
        cancelLabel="Cancel"
        initialFocus="cancel"
      />
    </div>
  );
}

/* ----------------------------- Developer settings ------------------------- */

type KeyScope = "Read and write" | "Read only";
type TokenAccess = "Read only" | "Read and write" | "Deploy";
type TokenExpiry = "30 days" | "90 days" | "No expiry";
type WebhookEvent =
  "Run completed" | "Run failed" | "Approval requested" | "All events";

interface ApiKeyItem {
  id: string;
  name: string;
  secret: string;
  scope: KeyScope;
  created: string;
  lastUsed: string;
}

interface TokenItem {
  id: string;
  name: string;
  secret: string;
  access: TokenAccess;
  expires: string;
  lastUsed: string;
}

interface WebhookItem {
  id: string;
  url: string;
  events: WebhookEvent[];
  lastDelivery: string;
}

type PendingConfirmation =
  | { kind: "key"; id: string; name: string }
  | { kind: "token"; id: string; name: string }
  | { kind: "webhook"; id: string; url: string };

const keyScopeOptions: SelectOption<KeyScope>[] = [
  { value: "Read and write", label: "Read and write" },
  { value: "Read only", label: "Read only" },
];

const tokenAccessOptions: SelectOption<TokenAccess>[] = [
  { value: "Read only", label: "Read only" },
  { value: "Read and write", label: "Read and write" },
  { value: "Deploy", label: "Deploy" },
];

const tokenExpiryOptions: SelectOption<TokenExpiry>[] = [
  { value: "30 days", label: "30 days" },
  { value: "90 days", label: "90 days" },
  { value: "No expiry", label: "No expiry" },
];

const webhookEventOptions: SelectOption<WebhookEvent>[] = [
  { value: "Run completed", label: "Run completed" },
  { value: "Run failed", label: "Run failed" },
  { value: "Approval requested", label: "Approval requested" },
  { value: "All events", label: "All events" },
];

const TOKEN_EXPIRY_LABELS: Record<TokenExpiry, string> = {
  "30 days": "Expires 21 Jan 2027",
  "90 days": "Expires 22 Mar 2027",
  "No expiry": "No expiry",
};

const INITIAL_KEYS: readonly ApiKeyItem[] = [
  {
    id: "key-1",
    name: "Production API",
    secret: "nx_sim_7f3a9c2e4b1d8f6a5c0e9d7b2a4f6c8e",
    scope: "Read and write",
    created: "12 Nov 2026",
    lastUsed: "2 hr ago",
  },
  {
    id: "key-2",
    name: "CI read-only",
    secret: "nx_sim_4c1e9a7b2d5f8036a9c3e1f7d2b6a4c8",
    scope: "Read only",
    created: "28 Oct 2026",
    lastUsed: "Yesterday",
  },
];

const INITIAL_TOKENS: readonly TokenItem[] = [
  {
    id: "tok-1",
    name: "CLI laptop",
    secret: "nx_tok_sim_91b4c7d2e6f8a305b1c9d4e7f2a6b8c3",
    access: "Read and write",
    expires: "Expires 20 Mar 2027",
    lastUsed: "Today",
  },
  {
    id: "tok-2",
    name: "Release automation",
    secret: "nx_tok_sim_3d8f1a6c9b2e5074d1f8a3c6b9e2f5a7",
    access: "Deploy",
    expires: "No expiry",
    lastUsed: "2 days ago",
  },
];

const INITIAL_WEBHOOKS: readonly WebhookItem[] = [
  {
    id: "wh-1",
    url: "https://hooks.northstar.example/nexus",
    events: ["Run completed", "Run failed"],
    lastDelivery: "2 min ago",
  },
  {
    id: "wh-2",
    url: "https://ci.northstar.example/events",
    events: ["Approval requested"],
    lastDelivery: "Yesterday",
  },
];

function syntheticSecret(prefix: string, sequence: number) {
  const primary = ((sequence * 2654435761) >>> 0).toString(16).padStart(8, "0");
  const secondary = ((sequence * 40503 + 17) >>> 0)
    .toString(16)
    .padStart(8, "0");
  return `${prefix}_sim_${primary}${secondary}${primary}`;
}

function endpointHost(url: string) {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

export function DeveloperTemplate({
  product,
  workspaceName,
}: AccountTemplateProps) {
  const [keys, setKeys] = useState<ApiKeyItem[]>(() =>
    INITIAL_KEYS.map((item) => ({ ...item })),
  );
  const [tokens, setTokens] = useState<TokenItem[]>(() =>
    INITIAL_TOKENS.map((item) => ({ ...item })),
  );
  const [webhooks, setWebhooks] = useState<WebhookItem[]>(() =>
    INITIAL_WEBHOOKS.map((item) => ({ ...item, events: [...item.events] })),
  );
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const [confirm, setConfirm] = useState<PendingConfirmation | null>(null);

  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [keyDraft, setKeyDraft] = useState<{
    name: string;
    scope: KeyScope;
  }>({ name: "", scope: "Read and write" });
  const [keyError, setKeyError] = useState("");

  const [tokenModalOpen, setTokenModalOpen] = useState(false);
  const [tokenDraft, setTokenDraft] = useState<{
    name: string;
    access: TokenAccess;
    expiry: TokenExpiry;
  }>({ name: "", access: "Read only", expiry: "90 days" });
  const [tokenError, setTokenError] = useState("");

  const [webhookModalOpen, setWebhookModalOpen] = useState(false);
  const [webhookDraft, setWebhookDraft] = useState<{
    url: string;
    event: WebhookEvent;
  }>({ url: "", event: "Run completed" });
  const [webhookError, setWebhookError] = useState("");

  const nextId = useRef(10);

  const confirmCopy =
    confirm === null
      ? null
      : confirm.kind === "key"
        ? {
            title: `Revoke ${confirm.name}?`,
            description:
              "Requests using this key stop working immediately. This cannot be undone in the preview.",
            confirmLabel: "Revoke key",
            cancelLabel: "Keep key",
          }
        : confirm.kind === "token"
          ? {
              title: `Revoke ${confirm.name}?`,
              description:
                "Automation using this token loses access immediately. This cannot be undone in the preview.",
              confirmLabel: "Revoke token",
              cancelLabel: "Keep token",
            }
          : {
              title: "Remove webhook?",
              description: `Events stop delivering to ${confirm.url}. This cannot be undone in the preview.`,
              confirmLabel: "Remove webhook",
              cancelLabel: "Keep endpoint",
            };

  function openKeyModal() {
    setKeyDraft({ name: "", scope: "Read and write" });
    setKeyError("");
    setKeyModalOpen(true);
  }

  function closeKeyModal() {
    setKeyModalOpen(false);
    setKeyError("");
  }

  function createKey(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = keyDraft.name.trim();
    if (!name) {
      setKeyError("Enter a key name.");
      return;
    }
    if (keys.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
      setKeyError("A key with this name already exists.");
      return;
    }
    const sequence = ++nextId.current;
    setKeys((previous) => [
      {
        id: `key-${sequence}`,
        name,
        secret: syntheticSecret("nx", sequence),
        scope: keyDraft.scope,
        created: "Just now",
        lastUsed: "Never",
      },
      ...previous,
    ]);
    setNotice({ tone: "success", text: `Created API key “${name}”.` });
    setKeyModalOpen(false);
    setKeyError("");
  }

  function openTokenModal() {
    setTokenDraft({ name: "", access: "Read only", expiry: "90 days" });
    setTokenError("");
    setTokenModalOpen(true);
  }

  function closeTokenModal() {
    setTokenModalOpen(false);
    setTokenError("");
  }

  function createToken(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = tokenDraft.name.trim();
    if (!name) {
      setTokenError("Enter a token name.");
      return;
    }
    if (tokens.some((item) => item.name.toLowerCase() === name.toLowerCase())) {
      setTokenError("A token with this name already exists.");
      return;
    }
    const sequence = ++nextId.current;
    setTokens((previous) => [
      {
        id: `tok-${sequence}`,
        name,
        secret: syntheticSecret("nx_tok", sequence),
        access: tokenDraft.access,
        expires: TOKEN_EXPIRY_LABELS[tokenDraft.expiry],
        lastUsed: "Never",
      },
      ...previous,
    ]);
    setNotice({ tone: "success", text: `Created token “${name}”.` });
    setTokenModalOpen(false);
    setTokenError("");
  }

  function openWebhookModal() {
    setWebhookDraft({ url: "", event: "Run completed" });
    setWebhookError("");
    setWebhookModalOpen(true);
  }

  function closeWebhookModal() {
    setWebhookModalOpen(false);
    setWebhookError("");
  }

  function createWebhook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const url = webhookDraft.url.trim();
    if (!url) {
      setWebhookError("Enter an endpoint URL.");
      return;
    }
    if (!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?::\d+)?(?:\/\S*)?$/i.test(url)) {
      setWebhookError("Enter an https:// endpoint URL.");
      return;
    }
    if (webhooks.some((item) => item.url.toLowerCase() === url.toLowerCase())) {
      setWebhookError("This endpoint is already registered.");
      return;
    }
    const sequence = ++nextId.current;
    setWebhooks((previous) => [
      {
        id: `wh-${sequence}`,
        url,
        events: [webhookDraft.event],
        lastDelivery: "Not delivered yet",
      },
      ...previous,
    ]);
    setNotice({ tone: "success", text: `Added endpoint ${url}.` });
    setWebhookModalOpen(false);
    setWebhookError("");
  }

  function confirmPending() {
    if (!confirm) return;
    if (confirm.kind === "key") {
      setKeys((previous) => previous.filter((item) => item.id !== confirm.id));
      setNotice({
        tone: "success",
        text: `Revoked API key “${confirm.name}”.`,
      });
    } else if (confirm.kind === "token") {
      setTokens((previous) =>
        previous.filter((item) => item.id !== confirm.id),
      );
      setNotice({
        tone: "success",
        text: `Revoked token “${confirm.name}”.`,
      });
    } else {
      setWebhooks((previous) =>
        previous.filter((item) => item.id !== confirm.id),
      );
      setNotice({
        tone: "success",
        text: `Removed endpoint ${confirm.url}.`,
      });
    }
  }

  return (
    <div className="tpl-acct tpl-acct-dev">
      <AccountHeader
        product={product}
        workspaceName={workspaceName}
        title="Developer settings"
        description={`API keys, tokens and webhook endpoints for ${workspaceName}.`}
        action={
          <Button
            variant="primary"
            className="tpl-acct-primary"
            onClick={openKeyModal}
          >
            <Plus size={14} aria-hidden />
            Create API key
          </Button>
        }
      />
      <AccountNotice notice={notice} />

      <div className="tpl-acct-stack">
        <Card className="tpl-acct-card tpl-acct-keys">
          <div className="tpl-acct-card-head">
            <SectionTitle
              icon={<KeyRound size={14} aria-hidden />}
              title="API keys"
              description="Synthetic secrets stay in this preview."
            />
            <Badge tone={keys.length ? "success" : "neutral"}>
              {keys.length} active
            </Badge>
          </div>
          {keys.length === 0 ? (
            <EmptyState
              className="tpl-acct-empty"
              icon={<KeyRound size={18} aria-hidden />}
              tone="neutral"
              title="No API keys"
              description="Create a key to call the preview API."
              headingLevel={4}
            />
          ) : (
            <div className="tpl-acct-list">
              {keys.map((item) => (
                <div className="tpl-acct-resource" key={item.id}>
                  <div className="tpl-acct-resource-head">
                    <div className="tpl-acct-resource-title">
                      <h4>{item.name}</h4>
                      <Badge
                        tone={item.scope === "Read only" ? "neutral" : "info"}
                      >
                        {item.scope}
                      </Badge>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Revoke ${item.name} key`}
                      onClick={() =>
                        setConfirm({
                          kind: "key",
                          id: item.id,
                          name: item.name,
                        })
                      }
                    >
                      Revoke
                    </Button>
                  </div>
                  <ApiKeyField
                    label="Secret key"
                    value={item.secret}
                    hint={`Created ${item.created} · Last used ${item.lastUsed}`}
                    showLabel={`Reveal ${item.name} key`}
                    hideLabel={`Hide ${item.name} key`}
                    copyLabel={`Copy ${item.name} key`}
                    copiedLabel="Copied"
                  />
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="tpl-acct-dev-grid">
          <Card className="tpl-acct-card tpl-acct-tokens">
            <div className="tpl-acct-card-head">
              <SectionTitle
                icon={<Lock size={14} aria-hidden />}
                title="Personal tokens"
                description="For scripts and CI."
              />
              <Button size="sm" onClick={openTokenModal}>
                <Plus size={14} aria-hidden />
                Create token
              </Button>
            </div>
            {tokens.length === 0 ? (
              <EmptyState
                className="tpl-acct-empty"
                icon={<Lock size={18} aria-hidden />}
                tone="neutral"
                title="No tokens"
                description="Create a token for scripts and CI."
                headingLevel={4}
              />
            ) : (
              <div className="tpl-acct-list">
                {tokens.map((item) => (
                  <div className="tpl-acct-resource" key={item.id}>
                    <div className="tpl-acct-resource-head">
                      <div className="tpl-acct-resource-title">
                        <h4>{item.name}</h4>
                        <Badge>{item.access}</Badge>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Revoke ${item.name} token`}
                        onClick={() =>
                          setConfirm({
                            kind: "token",
                            id: item.id,
                            name: item.name,
                          })
                        }
                      >
                        Revoke
                      </Button>
                    </div>
                    <ApiKeyField
                      label="Token value"
                      value={item.secret}
                      hint={`${item.expires} · Last used ${item.lastUsed}`}
                      showLabel={`Reveal ${item.name} token`}
                      hideLabel={`Hide ${item.name} token`}
                      copyLabel={`Copy ${item.name} token`}
                      copiedLabel="Copied"
                    />
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="tpl-acct-card tpl-acct-webhooks">
            <div className="tpl-acct-card-head">
              <SectionTitle
                icon={<Globe size={14} aria-hidden />}
                title="Webhooks"
                description="Outbound events for this workspace."
              />
              <Button size="sm" onClick={openWebhookModal}>
                <Plus size={14} aria-hidden />
                Add endpoint
              </Button>
            </div>
            {webhooks.length === 0 ? (
              <EmptyState
                className="tpl-acct-empty"
                icon={<Globe size={18} aria-hidden />}
                tone="neutral"
                title="No webhooks"
                description="Add an endpoint to receive preview events."
                headingLevel={4}
              />
            ) : (
              <div className="tpl-acct-list">
                {webhooks.map((item) => (
                  <div className="tpl-acct-resource" key={item.id}>
                    <div className="tpl-acct-resource-head">
                      <div className="tpl-acct-resource-title">
                        <h4 className="tpl-acct-resource-url">{item.url}</h4>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Remove endpoint ${endpointHost(item.url)}`}
                        onClick={() =>
                          setConfirm({
                            kind: "webhook",
                            id: item.id,
                            url: item.url,
                          })
                        }
                      >
                        Remove
                      </Button>
                    </div>
                    <div className="tpl-acct-webhook-meta">
                      <div className="tpl-acct-badges">
                        <Badge tone="success">Active</Badge>
                        {item.events.map((event) => (
                          <Badge key={event}>{event}</Badge>
                        ))}
                      </div>
                      <span className="tpl-acct-muted">
                        Last delivery: {item.lastDelivery}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      <Modal open={keyModalOpen} title="Create API key" onClose={closeKeyModal}>
        <form className="tpl-acct-form" noValidate onSubmit={createKey}>
          <TextField
            data-autofocus
            label="Key name"
            placeholder="Local scripts"
            autoComplete="off"
            value={keyDraft.name}
            error={keyError || undefined}
            onChange={(event) => {
              setKeyDraft((previous) => ({
                ...previous,
                name: event.target.value,
              }));
              setKeyError("");
            }}
          />
          <Select<KeyScope>
            label="Scope"
            value={keyDraft.scope}
            options={keyScopeOptions}
            onChange={(next) =>
              setKeyDraft((previous) => ({ ...previous, scope: next }))
            }
          />
          <div className="tpl-acct-dialog-actions">
            <Button onClick={closeKeyModal}>Cancel</Button>
            <Button type="submit" variant="primary">
              Create key
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={tokenModalOpen}
        title="Create personal token"
        onClose={closeTokenModal}
      >
        <form className="tpl-acct-form" noValidate onSubmit={createToken}>
          <TextField
            data-autofocus
            label="Token name"
            placeholder="Build runner"
            autoComplete="off"
            value={tokenDraft.name}
            error={tokenError || undefined}
            onChange={(event) => {
              setTokenDraft((previous) => ({
                ...previous,
                name: event.target.value,
              }));
              setTokenError("");
            }}
          />
          <Select<TokenAccess>
            label="Access"
            value={tokenDraft.access}
            options={tokenAccessOptions}
            onChange={(next) =>
              setTokenDraft((previous) => ({ ...previous, access: next }))
            }
          />
          <Select<TokenExpiry>
            label="Expiry"
            value={tokenDraft.expiry}
            options={tokenExpiryOptions}
            onChange={(next) =>
              setTokenDraft((previous) => ({ ...previous, expiry: next }))
            }
          />
          <div className="tpl-acct-dialog-actions">
            <Button onClick={closeTokenModal}>Cancel</Button>
            <Button type="submit" variant="primary">
              Create token
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={webhookModalOpen}
        title="Add webhook endpoint"
        onClose={closeWebhookModal}
      >
        <form className="tpl-acct-form" noValidate onSubmit={createWebhook}>
          <TextField
            data-autofocus
            label="Endpoint URL"
            type="url"
            inputMode="url"
            placeholder="https://example.com/hooks/nexus"
            autoComplete="off"
            value={webhookDraft.url}
            error={webhookError || undefined}
            onChange={(event) => {
              setWebhookDraft((previous) => ({
                ...previous,
                url: event.target.value,
              }));
              setWebhookError("");
            }}
          />
          <Select<WebhookEvent>
            label="Event"
            value={webhookDraft.event}
            options={webhookEventOptions}
            onChange={(next) =>
              setWebhookDraft((previous) => ({ ...previous, event: next }))
            }
          />
          <div className="tpl-acct-dialog-actions">
            <Button onClick={closeWebhookModal}>Cancel</Button>
            <Button type="submit" variant="primary">
              Add endpoint
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmationDialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        onConfirm={confirmPending}
        title={confirmCopy?.title ?? "Revoke access"}
        description={confirmCopy?.description}
        confirmLabel={confirmCopy?.confirmLabel ?? "Revoke"}
        cancelLabel={confirmCopy?.cancelLabel ?? "Cancel"}
        tone="danger"
        initialFocus="cancel"
      />
    </div>
  );
}

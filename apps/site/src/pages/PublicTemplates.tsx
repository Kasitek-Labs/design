import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  Avatar,
  Badge,
  Button,
  Callout,
  Input,
  Modal,
  Progress,
  Tabs,
  TextField,
} from "@kasitek-labs/design";
import { CodeBlock } from "@kasitek-labs/design/editor";
import {
  ProductMark,
  productBrands,
  type Product,
} from "@kasitek-labs/design/brand";
import {
  ArrowRight,
  Building2,
  CalendarDays,
  ChartNoAxesColumn,
  Check,
  FlaskConical,
  FolderKanban,
  GitBranch,
  Lock,
  MessageSquareText,
  Scale,
  Search,
  Server,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "@kasitek-labs/design/icons";
import "../public-templates.css";

export interface PublicTemplateProps {
  product: Product;
  workspaceName: string;
}

function brandFor(product: Product) {
  return (
    productBrands.find((brand) => brand.id === product) ?? productBrands[0]
  );
}

function slugify(value: string) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "workspace"
  );
}

/* ------------------------------- Landing copy ----------------------------- */

interface LandingMetric {
  label: string;
  value: string;
  note: string;
}

interface LandingFeature {
  icon: LucideIcon;
  title: string;
  body: string;
}

interface LandingStep {
  title: string;
  body: string;
}

interface LandingCopy {
  eyebrow: string;
  headline: string;
  subhead: string;
  primaryCta: string;
  secondaryCta: string;
  trust: string[];
  previewTitle: string;
  metrics: LandingMetric[];
  queueTitle: string;
  queueMeta: string;
  queueItem: string;
  actionLabel: string;
  doneLabel: string;
  doneMessage: string;
  progressLabel: string;
  featuresTitle: string;
  featuresCopy: string;
  features: LandingFeature[];
  workflowTitle: string;
  workflowCopy: string;
  steps: LandingStep[];
  closingTitle: string;
  closingBody: string;
}

const landingCopy: Record<Product, LandingCopy> = {
  nexus: {
    eyebrow: "Agent workspace & control plane",
    headline: "Quiet control for busy agents.",
    subhead: "Run, review and approve agent work from one shared workspace.",
    primaryCta: "Start free",
    secondaryCta: "See the workspace",
    trust: ["Paired local servers", "Tool approvals", "Versioned policies"],
    previewTitle: "Runs this week",
    metrics: [
      { label: "Active runs", value: "24", note: "+6 this week" },
      { label: "Success rate", value: "98.4%", note: "+1.2 pts" },
      { label: "Waiting", value: "3", note: "Oldest 12 min" },
    ],
    queueTitle: "Needs review",
    queueMeta: "Northstar Support Agent · 2 min ago",
    queueItem: "Approve runner timeout fix",
    actionLabel: "Approve run",
    doneLabel: "Approved",
    doneMessage: "Run approved. The next preview step is ready.",
    progressLabel: "Review progress",
    featuresTitle: "Control without the noise.",
    featuresCopy: "The essentials for agent work that stays reviewable.",
    features: [
      {
        icon: ShieldCheck,
        title: "Tool approvals",
        body: "Review high-impact calls before they run.",
      },
      {
        icon: Server,
        title: "Paired servers",
        body: "Keep execution close to your data.",
      },
      {
        icon: GitBranch,
        title: "Versioned policies",
        body: "Change guardrails without guesswork.",
      },
    ],
    workflowTitle: "From request to release, in one place.",
    workflowCopy: "A short loop keeps agents useful and reviewable.",
    steps: [
      {
        title: "Connect a server",
        body: "Pair a local or hosted runner in a few clicks.",
      },
      {
        title: "Describe the task",
        body: "Give the agent a clear goal and the tools it needs.",
      },
      {
        title: "Approve and ship",
        body: "Review the result, approve the call and keep the audit trail.",
      },
    ],
    closingTitle: "Give your agents a calmer workspace.",
    closingBody:
      "Start with one workspace and invite the team when you are ready.",
  },
  spectra: {
    eyebrow: "Evaluations & regression analysis",
    headline: "Measure every model change.",
    subhead: "Compare runs, catch regressions and keep the baseline honest.",
    primaryCta: "Start free",
    secondaryCta: "See a comparison",
    trust: ["Baseline diffs", "Score deltas", "Triage queue"],
    previewTitle: "Latest comparison",
    metrics: [
      { label: "Pass rate", value: "94.2%", note: "+2.1 pts" },
      { label: "Regressions", value: "2", note: "1 new" },
      { label: "Median score", value: "0.86", note: "+0.04" },
    ],
    queueTitle: "Needs review",
    queueMeta: "Support triage suite · Run #4821",
    queueItem: "Review regression in Support triage",
    actionLabel: "Accept baseline",
    doneLabel: "Accepted",
    doneMessage: "Baseline accepted. Deltas now compare against this run.",
    progressLabel: "Triage progress",
    featuresTitle: "Evidence you can compare.",
    featuresCopy: "Keep runs, deltas and decisions in one measured view.",
    features: [
      {
        icon: FlaskConical,
        title: "Baselines",
        body: "Keep one honest reference for every suite.",
      },
      {
        icon: ChartNoAxesColumn,
        title: "Score deltas",
        body: "See what moved, by how much and where.",
      },
      {
        icon: Scale,
        title: "Triage queue",
        body: "Review regressions before they reach production.",
      },
    ],
    workflowTitle: "A measured loop from run to release.",
    workflowCopy:
      "Compare the same task, in the same theme, with the same evidence.",
    steps: [
      {
        title: "Run the suite",
        body: "Capture outputs against a pinned baseline.",
      },
      {
        title: "Inspect the delta",
        body: "Open changed cases and read the score movement.",
      },
      {
        title: "Accept or fix",
        body: "Update the baseline only after a clear review.",
      },
    ],
    closingTitle: "Keep the baseline honest.",
    closingBody:
      "Run a first comparison and invite reviewers to triage with you.",
  },
  ripple: {
    eyebrow: "Growth & campaign workflows",
    headline: "Campaigns without the scramble.",
    subhead: "Plan, draft and publish every sequence from one calm board.",
    primaryCta: "Start free",
    secondaryCta: "See the campaign board",
    trust: ["Campaign board", "Draft sequences", "Audience reach"],
    previewTitle: "December campaign",
    metrics: [
      { label: "Active", value: "12", note: "3 launching" },
      { label: "Reach", value: "48.2k", note: "+12% this week" },
      { label: "Approval", value: "92%", note: "On track" },
    ],
    queueTitle: "Needs review",
    queueMeta: "Product update · 4 channels",
    queueItem: "Approve the December product update",
    actionLabel: "Publish campaign",
    doneLabel: "Scheduled",
    doneMessage: "Campaign scheduled. Drafts are locked for this send.",
    progressLabel: "Campaign readiness",
    featuresTitle: "One board from idea to send.",
    featuresCopy: "Plan, draft and approve campaigns without chasing threads.",
    features: [
      {
        icon: CalendarDays,
        title: "Campaign board",
        body: "See every launch and draft in one view.",
      },
      {
        icon: MessageSquareText,
        title: "Draft sequences",
        body: "Keep copy and channels together as work moves.",
      },
      {
        icon: Users,
        title: "Audience reach",
        body: "Check who receives each message before it sends.",
      },
    ],
    workflowTitle: "From idea to send without the chase.",
    workflowCopy: "One board keeps copy, approvals and timing in step.",
    steps: [
      {
        title: "Plan the campaign",
        body: "Set the goal, audience and channels.",
      },
      {
        title: "Draft the sequence",
        body: "Write once and adapt for each channel.",
      },
      {
        title: "Approve and schedule",
        body: "Review the final copy and pick a send time.",
      },
    ],
    closingTitle: "Ship the next campaign calmly.",
    closingBody: "Start with one campaign and add channels as the team grows.",
  },
  vessel: {
    eyebrow: "Client & agency delivery",
    headline: "Every client, one composed workspace.",
    subhead: "Deliver projects and handoffs under your own brand.",
    primaryCta: "Start free",
    secondaryCta: "See a client workspace",
    trust: ["Client spaces", "Brand controls", "Clean handoffs"],
    previewTitle: "Client deliveries",
    metrics: [
      { label: "Workspaces", value: "8", note: "2 onboarding" },
      { label: "Deliverables", value: "34", note: "6 in review" },
      { label: "On-time", value: "96%", note: "+4 pts" },
    ],
    queueTitle: "Needs review",
    queueMeta: "Brand refresh · Northstar Labs",
    queueItem: "Approve the brand refresh handoff",
    actionLabel: "Approve handoff",
    doneLabel: "Approved",
    doneMessage: "Handoff approved. The client can download the final files.",
    progressLabel: "Handoff progress",
    featuresTitle: "Client work that feels finished.",
    featuresCopy: "Spaces, deliverables and brand controls in one place.",
    features: [
      {
        icon: Building2,
        title: "Client spaces",
        body: "Separate every client without losing the overview.",
      },
      {
        icon: FolderKanban,
        title: "Deliverables",
        body: "Track files, reviews and approvals in one place.",
      },
      {
        icon: Lock,
        title: "Brand controls",
        body: "Present work under your mark and colours.",
      },
    ],
    workflowTitle: "From brief to handoff in one workspace.",
    workflowCopy: "Give clients a clear view while the team keeps control.",
    steps: [
      {
        title: "Open a client space",
        body: "Invite the team and set the client's access.",
      },
      {
        title: "Share deliverables",
        body: "Collect files and feedback in one tidy place.",
      },
      {
        title: "Approve the handoff",
        body: "Lock the final set and share it with confidence.",
      },
    ],
    closingTitle: "Make every handoff feel finished.",
    closingBody:
      "Start with one client space and add the next when you are ready.",
  },
};

/* --------------------------------- Landing -------------------------------- */

export function LandingTemplate({
  product,
  workspaceName,
}: PublicTemplateProps) {
  const brand = brandFor(product);
  const copy = landingCopy[product];
  const baseId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const featuresRef = useRef<HTMLElement>(null);
  const workflowRef = useRef<HTMLElement>(null);

  const [approvedFor, setApprovedFor] = useState<Product | null>(null);
  const approved = approvedFor === product;

  const [ctaOpen, setCtaOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [workspace, setWorkspace] = useState(workspaceName);
  const [errors, setErrors] = useState<{
    email?: string;
    workspace?: string;
  }>({});
  const [submitted, setSubmitted] = useState<{
    email: string;
    workspace: string;
  } | null>(null);

  function scrollTo(target: HTMLElement | null) {
    if (!target) return;
    const reduced =
      (typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) ||
      Boolean(rootRef.current?.closest('[data-motion="reduced"]'));
    target.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      block: "start",
    });
  }

  function openCta() {
    setEmail("");
    setWorkspace(workspaceName);
    setErrors({});
    setSubmitted(null);
    setCtaOpen(true);
  }

  function submitCta(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextEmail = email.trim();
    const nextWorkspace = workspace.trim();
    const nextErrors: { email?: string; workspace?: string } = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail))
      nextErrors.email = "Enter a valid work email.";
    if (!nextWorkspace) nextErrors.workspace = "Enter a workspace name.";
    setErrors(nextErrors);
    if (nextErrors.email || nextErrors.workspace) return;
    setSubmitted({ email: nextEmail, workspace: nextWorkspace });
  }

  const previewUrl = `${product}.example/${slugify(workspaceName)}`;

  return (
    <div
      className="ptpl-root ptpl-landing"
      data-ptpl="landing"
      data-product={product}
      ref={rootRef}
    >
      <header className="ptpl-nav">
        <div className="ptpl-nav-inner">
          <div className="ptpl-brand">
            <ProductMark product={product} size={28} />
            <span className="ptpl-brand-name">{brand.name}</span>
            <span className="ptpl-brand-tag">{brand.tagline}</span>
          </div>
          <nav className="ptpl-nav-links" aria-label="Marketing sections">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => scrollTo(previewRef.current)}
            >
              Product
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => scrollTo(featuresRef.current)}
            >
              Features
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => scrollTo(workflowRef.current)}
            >
              Workflow
            </Button>
          </nav>
          <div className="ptpl-nav-actions">
            <Button size="sm" variant="primary" onClick={openCta}>
              {copy.primaryCta}
            </Button>
          </div>
        </div>
      </header>

      <section className="ptpl-hero" aria-labelledby={`${baseId}-hero`}>
        <div className="ptpl-hero-copy">
          <Badge className="ptpl-eyebrow">{copy.eyebrow}</Badge>
          <h2 id={`${baseId}-hero`} className="ptpl-display">
            {copy.headline}
          </h2>
          <p className="ptpl-lead">{copy.subhead}</p>
          <div className="ptpl-actions">
            <Button size="lg" variant="primary" onClick={openCta}>
              {copy.primaryCta}
              <ArrowRight size={16} aria-hidden="true" />
            </Button>
            <Button size="lg" onClick={() => scrollTo(previewRef.current)}>
              {copy.secondaryCta}
            </Button>
          </div>
          <ul className="ptpl-trust" aria-label="Highlights">
            {copy.trust.map((item) => (
              <li key={item}>
                <Check size={13} aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="ptpl-hero-visual" ref={previewRef}>
          <div className="ptpl-window">
            <div className="ptpl-window-bar">
              <span className="ptpl-dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="ptpl-window-url">{previewUrl}</span>
              <Badge className="ptpl-window-tag">Preview</Badge>
            </div>
            <div className="ptpl-window-body">
              <div className="ptpl-preview-head">
                <div>
                  <span className="ptpl-kicker">{workspaceName}</span>
                  <h3 className="ptpl-preview-title">{copy.previewTitle}</h3>
                </div>
                <ProductMark product={product} size={24} />
              </div>
              <div className="ptpl-metrics">
                {copy.metrics.map((metric) => (
                  <div className="ptpl-metric" key={metric.label}>
                    <span className="ptpl-metric-label">{metric.label}</span>
                    <strong className="ptpl-metric-value">
                      {metric.value}
                    </strong>
                    <span className="ptpl-metric-note">{metric.note}</span>
                  </div>
                ))}
              </div>
              <div className="ptpl-queue">
                <div className="ptpl-queue-head">
                  <span className="ptpl-queue-title">{copy.queueTitle}</span>
                  <Badge tone={approved ? "success" : "warning"}>
                    {approved ? copy.doneLabel : "Pending"}
                  </Badge>
                </div>
                <div className="ptpl-queue-item">
                  <Avatar name="Naledi Mokoena" size="sm" tone="accent" />
                  <div>
                    <strong>{copy.queueItem}</strong>
                    <span className="ptpl-queue-meta">{copy.queueMeta}</span>
                  </div>
                </div>
                <Progress
                  label={copy.progressLabel}
                  hideLabel
                  value={approved ? 100 : 68}
                  size="sm"
                  className="ptpl-progress"
                />
                <div className="ptpl-queue-foot">
                  <span className="ptpl-queue-status" role="status">
                    {approved ? copy.doneMessage : "Waiting for your review."}
                  </span>
                  <Button
                    size="sm"
                    variant={approved ? "secondary" : "primary"}
                    disabled={approved}
                    onClick={() => setApprovedFor(product)}
                  >
                    {approved ? copy.doneLabel : copy.actionLabel}
                  </Button>
                </div>
              </div>
            </div>
          </div>
          <div className="ptpl-window-caption">
            <ProductMark product={product} size={16} />
            <span>{brand.name} · synthetic workspace preview</span>
          </div>
        </div>
      </section>

      <section
        className="ptpl-section"
        aria-labelledby={`${baseId}-features`}
        ref={featuresRef}
      >
        <div className="ptpl-section-head">
          <span className="ptpl-kicker">Capabilities</span>
          <h3 id={`${baseId}-features`} className="ptpl-section-title">
            {copy.featuresTitle}
          </h3>
          <p className="ptpl-section-copy">{copy.featuresCopy}</p>
        </div>
        <div className="ptpl-feature-grid">
          {copy.features.map((feature) => {
            const Icon = feature.icon;
            return (
              <div className="ptpl-feature" key={feature.title}>
                <span className="ptpl-feature-icon" aria-hidden="true">
                  <Icon size={17} />
                </span>
                <h4 className="ptpl-feature-title">{feature.title}</h4>
                <p className="ptpl-feature-body">{feature.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="ptpl-band" ref={workflowRef}>
        <div className="ptpl-section" aria-labelledby={`${baseId}-workflow`}>
          <div className="ptpl-section-head">
            <span className="ptpl-kicker">How it works</span>
            <h3 id={`${baseId}-workflow`} className="ptpl-section-title">
              {copy.workflowTitle}
            </h3>
            <p className="ptpl-section-copy">{copy.workflowCopy}</p>
          </div>
          <ol className="ptpl-steps">
            {copy.steps.map((step, index) => (
              <li className="ptpl-step" key={step.title}>
                <span className="ptpl-step-num">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h4 className="ptpl-step-title">{step.title}</h4>
                <p className="ptpl-step-body">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="ptpl-closing" aria-labelledby={`${baseId}-closing`}>
        <div className="ptpl-closing-inner">
          <div className="ptpl-closing-copy">
            <span className="ptpl-kicker">Ready when you are</span>
            <h3 id={`${baseId}-closing`} className="ptpl-closing-title">
              {copy.closingTitle}
            </h3>
            <p className="ptpl-closing-body">{copy.closingBody}</p>
          </div>
          <div className="ptpl-closing-actions">
            <Button variant="primary" onClick={openCta}>
              {copy.primaryCta}
              <ArrowRight size={15} aria-hidden="true" />
            </Button>
            <Button onClick={() => scrollTo(previewRef.current)}>
              {copy.secondaryCta}
            </Button>
          </div>
        </div>
      </section>

      <footer className="ptpl-footer">
        <div className="ptpl-footer-brand">
          <ProductMark product={product} size={18} />
          <span>{brand.name} by KasiTek Labs</span>
        </div>
        <span className="ptpl-footer-note">
          Offline template preview · synthetic data
        </span>
      </footer>

      <Modal
        open={ctaOpen}
        title={`Start your ${brand.name} workspace`}
        onClose={() => setCtaOpen(false)}
      >
        {submitted ? (
          <div className="ptpl-modal-body">
            <Callout tone="success" role="status">
              Workspace “{submitted.workspace}” is ready for {submitted.email}{" "}
              (preview).
            </Callout>
            <p className="ptpl-modal-copy">
              Nothing left the page. Connect a real workspace when you are
              ready.
            </p>
            <div className="ptpl-modal-actions">
              <Button variant="primary" onClick={() => setCtaOpen(false)}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form className="ptpl-modal-body" noValidate onSubmit={submitCta}>
            <p className="ptpl-modal-copy">
              Start a synthetic {brand.name} workspace. No account or network
              request is used.
            </p>
            <TextField
              label="Work email"
              type="email"
              autoComplete="email"
              data-autofocus
              value={email}
              error={errors.email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (errors.email)
                  setErrors((previous) => ({
                    ...previous,
                    email: undefined,
                  }));
              }}
            />
            <TextField
              label="Workspace name"
              autoComplete="organization"
              value={workspace}
              error={errors.workspace}
              onChange={(event) => {
                setWorkspace(event.target.value);
                if (errors.workspace)
                  setErrors((previous) => ({
                    ...previous,
                    workspace: undefined,
                  }));
              }}
            />
            <div className="ptpl-modal-actions">
              <Button onClick={() => setCtaOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary">
                {copy.primaryCta}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

/* ------------------------------- Documentation ---------------------------- */

type DocsMode = "guides" | "api";

type DocMethod = "GET" | "POST" | "PATCH" | "DELETE";

interface DocCode {
  title: string;
  language: string;
  code: string;
}

interface DocSection {
  heading: string;
  body?: string;
  bullets?: string[];
  code?: DocCode;
}

interface DocEndpoint {
  method: DocMethod;
  path: string;
  description: string;
}

interface DocPage {
  id: string;
  mode: DocsMode;
  title: string;
  summary: string;
  keywords: string;
  updated: string;
  readTime: string;
  endpoints?: DocEndpoint[];
  sections: DocSection[];
}

interface DocCopy {
  client: string;
  tokenEnv: string;
  resource: string;
  resourceSingular: string;
  resourcePlural: string;
  resourceTitle: string;
  inputKey: string;
  sampleInput: string;
  sampleId: string;
  reviewTitle: string;
  reviewSummary: string;
  reviewBody: string;
  reviewBullets: string[];
  reviewNote: string;
  webhookEvent: string;
}

const docCopy: Record<Product, DocCopy> = {
  nexus: {
    client: "NexusClient",
    tokenEnv: "NEXUS_TOKEN",
    resource: "runs",
    resourceSingular: "run",
    resourcePlural: "runs",
    resourceTitle: "Runs",
    inputKey: "task",
    sampleInput: "Summarise the support queue",
    sampleId: "run_4812",
    reviewTitle: "Approve work",
    reviewSummary:
      "Review tool calls and releases before they leave the workspace.",
    reviewBody:
      "High-impact actions wait for a named reviewer. Approvals record who decided and why.",
    reviewBullets: [
      "Approve tool calls before they run.",
      "Pause a run without losing its history.",
      "Keep an audit trail for every decision.",
    ],
    reviewNote: "Checked against the release policy.",
    webhookEvent: "run.completed",
  },
  spectra: {
    client: "SpectraClient",
    tokenEnv: "SPECTRA_TOKEN",
    resource: "evaluations",
    resourceSingular: "evaluation",
    resourcePlural: "evaluations",
    resourceTitle: "Evaluations",
    inputKey: "suite",
    sampleInput: "Support triage baseline",
    sampleId: "eval_2048",
    reviewTitle: "Accept a baseline",
    reviewSummary: "Keep one honest reference and update it only after review.",
    reviewBody:
      "A baseline anchors every comparison. Accept a new run when the change is expected and measured.",
    reviewBullets: [
      "Compare each run against the pinned baseline.",
      "Open changed cases from the triage queue.",
      "Record why the baseline moved.",
    ],
    reviewNote: "Reviewed the support triage delta.",
    webhookEvent: "evaluation.completed",
  },
  ripple: {
    client: "RippleClient",
    tokenEnv: "RIPPLE_TOKEN",
    resource: "campaigns",
    resourceSingular: "campaign",
    resourcePlural: "campaigns",
    resourceTitle: "Campaigns",
    inputKey: "name",
    sampleInput: "December product update",
    sampleId: "cmp_118",
    reviewTitle: "Publish a campaign",
    reviewSummary:
      "Check copy, audience and timing before a campaign is scheduled.",
    reviewBody:
      "A campaign moves from draft to scheduled only after a reviewer signs off on the final copy.",
    reviewBullets: [
      "Confirm the audience and channels.",
      "Preview every draft in the sequence.",
      "Schedule the send and lock the copy.",
    ],
    reviewNote: "Copy and audience checked.",
    webhookEvent: "campaign.scheduled",
  },
  vessel: {
    client: "VesselClient",
    tokenEnv: "VESSEL_TOKEN",
    resource: "projects",
    resourceSingular: "project",
    resourcePlural: "projects",
    resourceTitle: "Projects",
    inputKey: "brief",
    sampleInput: "Brand refresh handoff",
    sampleId: "prj_076",
    reviewTitle: "Approve a handoff",
    reviewSummary:
      "Close a client deliverable with a clear, reviewable handoff.",
    reviewBody:
      "Handoffs collect final files, reviewer notes and client access in one place before release.",
    reviewBullets: [
      "Confirm the final file set.",
      "Check client access and permissions.",
      "Approve the handoff and share the download.",
    ],
    reviewNote: "Final files and access checked.",
    webhookEvent: "handoff.approved",
  },
};

function buildDocs(
  product: Product,
  brandName: string,
  workspaceName: string,
): DocPage[] {
  const cfg = docCopy[product];
  const pkg = `@kasitek-labs/${product}`;
  const baseUrl = `https://api.${product}.example/v1`;
  const workspaceSlug = slugify(workspaceName);
  const workspaceLiteral = JSON.stringify(workspaceName);

  const quickstartCode = `import { ${cfg.client} } from "${pkg}";

const client = new ${cfg.client}({
  workspace: ${workspaceLiteral},
  token: process.env.${cfg.tokenEnv},
});

const ${cfg.resourceSingular} = await client.${cfg.resource}.create({
  ${cfg.inputKey}: ${JSON.stringify(cfg.sampleInput)},
});

console.log(${cfg.resourceSingular}.id); // ${cfg.sampleId}`;

  const workspaceCode = `await client.workspaces.update(${JSON.stringify(workspaceSlug)}, {
  name: ${workspaceLiteral},
  defaultRole: "viewer",
});`;

  const reviewCode = `await client.${cfg.resource}.approve(${JSON.stringify(cfg.sampleId)}, {
  decision: "approved",
  note: ${JSON.stringify(cfg.reviewNote)},
});`;

  const curlCode = `curl ${baseUrl}/${cfg.resource} \\
  -H "Authorization: Bearer $${cfg.tokenEnv}"`;

  const responseCode = JSON.stringify(
    {
      id: cfg.sampleId,
      workspace: workspaceName,
      status: "ready",
      request_id: "req_synthetic_01",
    },
    null,
    2,
  );

  const subscriptionCode = JSON.stringify(
    {
      url: `https://hooks.northstar.example/${product}`,
      events: [cfg.webhookEvent],
    },
    null,
    2,
  );

  const verifyCode = `import { createHmac, timingSafeEqual } from "node:crypto";

export function verify(raw: string, signature: string, secret: string) {
  const expected = createHmac("sha256", secret).update(raw).digest("hex");
  return timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}`;

  return [
    {
      id: "quickstart",
      mode: "guides",
      title: "Quickstart",
      summary: `Connect ${brandName} to ${workspaceName} and create your first ${cfg.resourceSingular} in a few lines.`,
      keywords: "install setup client token first run",
      updated: "18 Dec 2026",
      readTime: "3 min read",
      sections: [
        {
          heading: "Install the client",
          body: `Add the ${brandName} client to a TypeScript project.`,
          code: {
            title: "Terminal",
            language: "bash",
            code: `npm install ${pkg}`,
          },
        },
        {
          heading: "Connect your workspace",
          body: "Keep credentials in environment variables. This template runs offline with synthetic values.",
          code: {
            title: "quickstart.ts",
            language: "ts",
            code: quickstartCode,
          },
        },
        {
          heading: "Next steps",
          bullets: [
            `Invite teammates to ${workspaceName}.`,
            `Review ${cfg.resourcePlural} before release.`,
            "Call the API directly with your workspace token.",
          ],
        },
      ],
    },
    {
      id: "workspaces",
      mode: "guides",
      title: "Workspaces",
      summary: `Organise people, roles and data inside ${workspaceName}.`,
      keywords: "members roles permissions invite guests team",
      updated: "16 Dec 2026",
      readTime: "2 min read",
      sections: [
        {
          heading: "Create a workspace",
          body: `Each workspace keeps its own members, ${cfg.resourcePlural} and audit history.`,
          code: {
            title: "workspace.ts",
            language: "ts",
            code: workspaceCode,
          },
        },
        {
          heading: "Roles",
          bullets: [
            "Owner — billing, members and workspace policy.",
            "Editor — create and review work.",
            "Viewer — read-only access for guests.",
          ],
        },
        {
          heading: "Keep secrets out of code",
          body: `Store ${cfg.tokenEnv} in environment variables and rotate it for each environment.`,
        },
      ],
    },
    {
      id: "reviews",
      mode: "guides",
      title: cfg.reviewTitle,
      summary: cfg.reviewSummary,
      keywords: "review approve release policy audit decision",
      updated: "14 Dec 2026",
      readTime: "2 min read",
      sections: [
        {
          heading: "Before you release",
          body: cfg.reviewBody,
          bullets: cfg.reviewBullets,
        },
        {
          heading: "Record a decision",
          code: {
            title: "review.ts",
            language: "ts",
            code: reviewCode,
          },
        },
        {
          heading: "Audit trail",
          body: `Every decision is timestamped and visible to workspace admins in ${workspaceName}.`,
        },
      ],
    },
    {
      id: "api-overview",
      mode: "api",
      title: "API overview",
      summary: `Authenticate and call the ${brandName} API from your own service.`,
      keywords: "auth token rest base url curl json response headers",
      updated: "19 Dec 2026",
      readTime: "3 min read",
      endpoints: [
        {
          method: "GET",
          path: `/${cfg.resource}`,
          description: `List ${cfg.resourcePlural} in the workspace.`,
        },
        {
          method: "POST",
          path: `/${cfg.resource}`,
          description: `Create a ${cfg.resourceSingular}.`,
        },
        {
          method: "GET",
          path: `/${cfg.resource}/:id`,
          description: `Fetch one ${cfg.resourceSingular}.`,
        },
      ],
      sections: [
        {
          heading: "Base URL",
          body: `All requests use JSON over HTTPS. The synthetic base URL for this template is ${baseUrl}.`,
          code: {
            title: "Request",
            language: "bash",
            code: curlCode,
          },
        },
        {
          heading: "Authentication",
          body: `Send a workspace token as a bearer token. Never expose ${cfg.tokenEnv} in client-side code.`,
        },
        {
          heading: "Response shape",
          body: "Successful requests return the object and a request id.",
          code: {
            title: "Response",
            language: "json",
            code: responseCode,
          },
        },
      ],
    },
    {
      id: "webhooks",
      mode: "api",
      title: "Webhooks",
      summary: `Receive signed events when ${cfg.resourcePlural} change state.`,
      keywords: "events signature payload retries endpoint subscribe",
      updated: "17 Dec 2026",
      readTime: "3 min read",
      endpoints: [
        {
          method: "POST",
          path: "/webhooks",
          description: "Register an HTTPS endpoint.",
        },
        {
          method: "GET",
          path: "/webhooks",
          description: "List registered endpoints.",
        },
      ],
      sections: [
        {
          heading: "Subscribe to events",
          body: "Register an HTTPS endpoint from workspace settings. The preview accepts synthetic endpoints only.",
          code: {
            title: "Subscription",
            language: "json",
            code: subscriptionCode,
          },
        },
        {
          heading: "Verify the signature",
          body: "Compare the X-KasiTek-Signature header with an HMAC of the raw body before processing.",
          code: {
            title: "verify.ts",
            language: "ts",
            code: verifyCode,
          },
        },
        {
          heading: "Retries",
          bullets: [
            "Failed deliveries retry with exponential backoff.",
            "Return 2xx within 5 seconds to acknowledge.",
            "Use the event id to ignore duplicates.",
          ],
        },
      ],
    },
  ];
}

function pageMatches(page: DocPage, query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const haystack = [
    page.title,
    page.summary,
    page.keywords,
    ...(page.endpoints ?? []).flatMap((endpoint) => [
      endpoint.method,
      endpoint.path,
      endpoint.description,
    ]),
    ...page.sections.flatMap((section) => [
      section.heading,
      section.body ?? "",
      ...(section.bullets ?? []),
      section.code?.title ?? "",
      section.code?.code ?? "",
    ]),
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(needle);
}

const methodTone: Record<DocMethod, "info" | "success" | "warning" | "danger"> =
  {
    GET: "info",
    POST: "success",
    PATCH: "warning",
    DELETE: "danger",
  };

function DocFeedback({ pageKey }: { pageKey: string }) {
  const [answer, setAnswer] = useState<"helpful" | "missing" | null>(null);
  return (
    <div className="ptpl-docs-feedback">
      <span className="ptpl-docs-feedback-label">Was this page helpful?</span>
      <Button
        size="sm"
        variant={answer === "helpful" ? "primary" : "secondary"}
        aria-pressed={answer === "helpful"}
        onClick={() => setAnswer("helpful")}
      >
        Helpful
      </Button>
      <Button
        size="sm"
        variant={answer === "missing" ? "primary" : "secondary"}
        aria-pressed={answer === "missing"}
        onClick={() => setAnswer("missing")}
      >
        Not helpful
      </Button>
      <span className="ptpl-docs-feedback-status" role="status">
        {answer === "helpful"
          ? `Thanks — noted for ${pageKey}.`
          : answer === "missing"
            ? "Thanks. Tell us what was missing in the template."
            : ""}
      </span>
    </div>
  );
}

function DocsPanel({
  mode,
  pages,
  selectedId,
  query,
  onOpen,
  workspaceName,
  baseId,
}: {
  mode: DocsMode;
  pages: DocPage[];
  selectedId: string;
  query: string;
  onOpen: (id: string) => void;
  workspaceName: string;
  baseId: string;
}) {
  const trimmed = query.trim();
  const matches = pages.filter((page) => pageMatches(page, trimmed));
  const visiblePages = trimmed ? matches : pages;
  const selectedPage = pages.find((page) => page.id === selectedId) ?? pages[0];
  if (!selectedPage) return null;
  const headingId = `${baseId}-${selectedPage.id}-title`;
  const modeLabel = mode === "guides" ? "Guides" : "API";

  return (
    <div className="ptpl-docs-grid">
      <aside className="ptpl-docs-side" aria-label={`${modeLabel} navigation`}>
        <div className="ptpl-docs-side-group">
          <span className="ptpl-docs-side-label">{modeLabel}</span>
          {visiblePages.length ? (
            visiblePages.map((page) => (
              <Button
                key={page.id}
                size="sm"
                variant="ghost"
                className="ptpl-docs-nav-btn"
                aria-current={
                  !trimmed && selectedPage.id === page.id ? "page" : undefined
                }
                onClick={() => onOpen(page.id)}
              >
                {page.title}
              </Button>
            ))
          ) : (
            <p className="ptpl-docs-empty-side">No pages match.</p>
          )}
        </div>
        <div className="ptpl-docs-side-note">
          <span className="ptpl-kicker">Workspace</span>
          <strong>{workspaceName}</strong>
          <span>v1.0 · offline preview</span>
        </div>
      </aside>

      <div className="ptpl-docs-main">
        {trimmed ? (
          <section
            className="ptpl-docs-article ptpl-docs-results"
            aria-label="Search results"
          >
            <div className="ptpl-docs-results-head">
              <h2 className="ptpl-docs-results-title">Search results</h2>
              <span className="ptpl-docs-result-count" role="status">
                {matches.length} {matches.length === 1 ? "page" : "pages"} for “
                {trimmed}”
              </span>
            </div>
            {matches.length ? (
              <ul className="ptpl-docs-result-list">
                {matches.map((page) => (
                  <li key={page.id}>
                    <Button
                      variant="secondary"
                      className="ptpl-docs-result"
                      onClick={() => onOpen(page.id)}
                    >
                      <span className="ptpl-docs-result-kind">{modeLabel}</span>
                      <span className="ptpl-docs-result-title">
                        {page.title}
                      </span>
                      <span className="ptpl-docs-result-summary">
                        {page.summary}
                      </span>
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <Callout tone="info" role="status">
                No pages match “{trimmed}”. Try a shorter term or clear the
                search.
              </Callout>
            )}
            <div className="ptpl-docs-results-actions">
              <Button size="sm" onClick={() => onOpen(selectedPage.id)}>
                Clear search
              </Button>
            </div>
          </section>
        ) : (
          <article className="ptpl-docs-article" aria-labelledby={headingId}>
            <div className="ptpl-docs-crumb">
              <span>Docs</span>
              <span aria-hidden="true">/</span>
              <span>{modeLabel}</span>
              <span aria-hidden="true">/</span>
              <strong>{selectedPage.title}</strong>
            </div>
            <h2 id={headingId} className="ptpl-docs-title">
              {selectedPage.title}
            </h2>
            <p className="ptpl-docs-summary">{selectedPage.summary}</p>
            <div className="ptpl-docs-meta">
              <span>Updated {selectedPage.updated}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedPage.readTime}</span>
              <span aria-hidden="true">·</span>
              <span>{workspaceName}</span>
            </div>

            {selectedPage.endpoints?.length ? (
              <div className="ptpl-docs-endpoints" aria-label="Endpoints">
                {selectedPage.endpoints.map((endpoint) => (
                  <div
                    className="ptpl-docs-endpoint"
                    key={`${endpoint.method}-${endpoint.path}`}
                  >
                    <Badge
                      tone={methodTone[endpoint.method]}
                      className="ptpl-docs-method"
                    >
                      {endpoint.method}
                    </Badge>
                    <span className="ptpl-docs-path">{endpoint.path}</span>
                    <span className="ptpl-docs-endpoint-desc">
                      {endpoint.description}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}

            {selectedPage.sections.map((section) => (
              <section className="ptpl-docs-section" key={section.heading}>
                <h3 className="ptpl-docs-section-title">{section.heading}</h3>
                {section.body ? (
                  <p className="ptpl-docs-prose">{section.body}</p>
                ) : null}
                {section.bullets ? (
                  <ul className="ptpl-docs-list">
                    {section.bullets.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ) : null}
                {section.code ? (
                  <CodeBlock
                    className="ptpl-docs-code"
                    code={section.code.code}
                    language={section.code.language}
                    title={section.code.title}
                  />
                ) : null}
              </section>
            ))}

            <DocFeedback
              key={`${baseId}-${selectedPage.id}`}
              pageKey={selectedPage.title}
            />
          </article>
        )}
      </div>
    </div>
  );
}

export function DocumentationTemplate({
  product,
  workspaceName,
}: PublicTemplateProps) {
  const brand = brandFor(product);
  const baseId = useId();
  const [mode, setMode] = useState<DocsMode>("guides");
  const [selected, setSelected] = useState<Record<DocsMode, string>>({
    guides: "quickstart",
    api: "api-overview",
  });
  const [query, setQuery] = useState("");

  useEffect(() => {
    setQuery("");
  }, [product]);

  const pages = useMemo(
    () => buildDocs(product, brand.name, workspaceName),
    [product, brand.name, workspaceName],
  );
  const guidePages = pages.filter((page) => page.mode === "guides");
  const apiPages = pages.filter((page) => page.mode === "api");

  function openPage(nextMode: DocsMode, id: string) {
    setSelected((previous) => ({ ...previous, [nextMode]: id }));
    setQuery("");
  }

  const tabs = [
    {
      id: "guides",
      label: "Guides",
      content: (
        <DocsPanel
          mode="guides"
          pages={guidePages}
          selectedId={selected.guides}
          query={query}
          onOpen={(id) => openPage("guides", id)}
          workspaceName={workspaceName}
          baseId={`${baseId}-guides`}
        />
      ),
    },
    {
      id: "api",
      label: "API",
      content: (
        <DocsPanel
          mode="api"
          pages={apiPages}
          selectedId={selected.api}
          query={query}
          onOpen={(id) => openPage("api", id)}
          workspaceName={workspaceName}
          baseId={`${baseId}-api`}
        />
      ),
    },
  ];

  return (
    <div
      className="ptpl-root ptpl-docs"
      data-ptpl="documentation"
      data-product={product}
    >
      <header className="ptpl-docs-top">
        <div className="ptpl-brand">
          <ProductMark product={product} size={24} />
          <span className="ptpl-brand-name">{brand.name}</span>
          <Badge className="ptpl-docs-badge">Docs</Badge>
        </div>
        <div className="ptpl-docs-search">
          <Search size={15} aria-hidden="true" />
          <Input
            type="search"
            aria-label="Search documentation"
            placeholder={`Search ${mode === "guides" ? "guides" : "API"}…`}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="ptpl-docs-input"
          />
          {query ? (
            <Button size="sm" variant="ghost" onClick={() => setQuery("")}>
              Clear
            </Button>
          ) : null}
        </div>
        <Badge className="ptpl-docs-version">v1.0</Badge>
      </header>

      <div className="ptpl-docs-body">
        <Tabs
          label="Documentation section"
          className="ptpl-docs-tabs"
          panelClassName="ptpl-docs-panel"
          value={mode}
          onChange={(id) => {
            setMode(id as DocsMode);
            setQuery("");
          }}
          items={tabs}
        />
      </div>
    </div>
  );
}

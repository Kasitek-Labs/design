import { useState } from "react";
import {
  Badge,
  Button,
  Callout,
  Card,
  Switch,
  Text,
} from "@kasitek-labs/design";
import { DataTable } from "@kasitek-labs/design/table";
import { ProductMark } from "@kasitek-labs/design/brand";
import {
  CircleCheck,
  Lock,
  Monitor,
  Smartphone,
} from "@kasitek-labs/design/icons";
import { Snippet } from "../components/DocParts";

const principles = [
  {
    name: "Clarity",
    rule: "One primary action per section; unambiguous labels.",
    check: "Can a reviewer name the main action in two seconds?",
  },
  {
    name: "Precision",
    rule: "Aligned grids, Geist typography and 1.7px Lucide icons.",
    check: "Do spacing, heights and borders match tokens?",
  },
  {
    name: "Restraint",
    rule: "Quiet chrome; colour reserved for focus, active nav and status.",
    check: "Remove any banner, badge or subtitle that repeats the heading.",
  },
  {
    name: "Productivity",
    rule: "Compact density, keyboard shortcuts and direct access.",
    check: "Are frequent actions reachable without extra clicks?",
  },
  {
    name: "Consistency",
    rule: "One component library and shared terminology across products.",
    check: "Does it reuse @kasitek-labs/design before adding custom CSS?",
  },
  {
    name: "Confidence",
    rule: "Preserve live warnings, accessible names and destructive confirms.",
    check: "Are errors actionable and confirmations explicit?",
  },
];

export function PrinciplesPage() {
  const [checked, setChecked] = useState<boolean[]>(() =>
    principles.map((_, i) => i < 3),
  );
  const done = checked.filter(Boolean).length;

  return (
    <div className="stack">
      <div className="pair-grid">
        {principles.map((p) => (
          <Card key={p.name} className="stack-xs">
            <h2>{p.name}</h2>
            <Text variant="ui">{p.rule}</Text>
            <Text variant="muted">{p.check}</Text>
          </Card>
        ))}
      </div>

      <Card className="stack">
        <div className="row">
          <h2>Review rubric</h2>
          <Badge tone={done === principles.length ? "success" : "info"}>
            {done} / {principles.length} ready
          </Badge>
        </div>
        <div className="rubric-list">
          {principles.map((p, i) => (
            <Switch
              key={p.name}
              label={`${p.name} — ${p.check}`}
              checked={checked[i]}
              onChange={(e) => {
                const next = [...checked];
                next[i] = e.target.checked;
                setChecked(next);
              }}
            />
          ))}
        </div>
      </Card>
    </div>
  );
}

type Tier = "Required" | "Configurable" | "Product-owned";

interface PolicyRow {
  token: string;
  tier: Tier;
  scope: string;
}

const policies: PolicyRow[] = [
  {
    token: "Status colours",
    tier: "Required",
    scope: "Success, warning, danger, info meanings stay fixed.",
  },
  {
    token: "Focus ring",
    tier: "Required",
    scope: "2px visible outline using accent or safe contrast.",
  },
  {
    token: "Typography floor",
    tier: "Required",
    scope: "Captions and badges never drop below 11px.",
  },
  {
    token: "Core primitives",
    tier: "Required",
    scope: "Buttons, fields, modals and tables reuse the library.",
  },
  {
    token: "Product accent",
    tier: "Configurable",
    scope: "teal, nexus, spectra, ripple, vessel.",
  },
  {
    token: "Colour mode",
    tier: "Configurable",
    scope: "system, light or dark per user.",
  },
  {
    token: "Density",
    tier: "Configurable",
    scope: "comfortable or compact spacing.",
  },
  {
    token: "Text size scales",
    tier: "Configurable",
    scope: "Independent uiSize, contentSize and codeSize.",
  },
  {
    token: "Data & routing",
    tier: "Product-owned",
    scope: "Products own queries, URLs and state.",
  },
  {
    token: "Permissions",
    tier: "Product-owned",
    scope: "Roles, identity and approval workflows.",
  },
  {
    token: "Navigation tree",
    tier: "Product-owned",
    scope: "Domain routes and sidebar groups.",
  },
];

const tierTone = {
  Required: "danger",
  Configurable: "info",
  "Product-owned": "neutral",
} as const;

export function CustomisationPage() {
  const [filter, setFilter] = useState<"All" | Tier>("All");
  const rows =
    filter === "All" ? policies : policies.filter((p) => p.tier === filter);

  return (
    <div className="stack">
      <div className="row">
        <div
          className="row start filter-bar"
          role="group"
          aria-label="Filter customisation tiers"
        >
          {(["All", "Required", "Configurable", "Product-owned"] as const).map(
            (item) => (
              <Button
                key={item}
                size="sm"
                variant={filter === item ? "primary" : "secondary"}
                aria-pressed={filter === item}
                onClick={() => setFilter(item)}
              >
                {item}
              </Button>
            ),
          )}
        </div>
        <Text variant="muted">{rows.length} rules</Text>
      </div>

      <DataTable
        label="Customisation matrix"
        rows={rows}
        rowKey={(row) => row.token}
        columns={[
          {
            key: "token",
            label: "Area",
            cell: (row) => <strong>{row.token}</strong>,
          },
          {
            key: "tier",
            label: "Tier",
            cell: (row) => <Badge tone={tierTone[row.tier]}>{row.tier}</Badge>,
          },
          { key: "scope", label: "Boundary", cell: (row) => row.scope },
        ]}
      />

      <div className="pair-grid">
        <Card className="stack">
          <div className="row">
            <h2>Allowed override</h2>
            <Badge tone="success">Approved</Badge>
          </div>
          <div className="row start">
            <ProductMark product="vessel" size={20} />
            <Text variant="ui">Vessel tenant accent + compact density.</Text>
          </div>
          <Callout tone="danger">
            <span className="row start">
              <CircleCheck size={16} />
              Destructive status stays red regardless of tenant brand.
            </span>
          </Callout>
        </Card>
        <Card className="stack">
          <div className="row">
            <h2>Rejected override</h2>
            <Badge tone="danger">Blocked</Badge>
          </div>
          <Text variant="ui">
            Replacing danger red with tenant purple or removing `:focus-visible`
            outlines fails review (#35).
          </Text>
          <Text variant="muted">
            Exceptions require an owner, written reason and expiry date.
          </Text>
        </Card>
      </div>
    </div>
  );
}

const breakpoints = [
  {
    width: "320 px",
    mode: "Mobile narrow",
    rule: "Single column, drawer nav, tables scroll inside .kt-scroll.",
  },
  {
    width: "640 px",
    mode: "200% zoom",
    rule: "Matches 1280px at 200% browser zoom; zero cut-off headings.",
  },
  {
    width: "768 px",
    mode: "Tablet",
    rule: "Collapsible sidebar drawer; stacked card pairs when needed.",
  },
  {
    width: "1440 px",
    mode: "Desktop",
    rule: "Sticky sidebar rail, framed canvas and 2-column content grids.",
  },
];

export function ResponsivePage() {
  return (
    <div className="stack">
      <DataTable
        label="Viewport breakpoints"
        rows={breakpoints}
        rowKey={(row) => row.width}
        columns={[
          {
            key: "width",
            label: "Viewport",
            cell: (row) => (
              <span className="row start">
                {row.width === "1440 px" ? (
                  <Monitor size={15} strokeWidth={1.7} />
                ) : (
                  <Smartphone size={15} strokeWidth={1.7} />
                )}
                <Text variant="code">{row.width}</Text>
              </span>
            ),
          },
          { key: "mode", label: "Target", cell: (row) => row.mode },
          { key: "rule", label: "Requirement", cell: (row) => row.rule },
        ]}
      />

      <div className="pair-grid">
        <Card className="stack">
          <h2>Keyboard &amp; focus</h2>
          <ul className="plain-list">
            <li>Every action is reachable via Tab and Space/Enter.</li>
            <li>
              Modals trap focus, dismiss on Escape and restore trigger focus.
            </li>
            <li>Table sorting exposes `aria-sort` on headers.</li>
            <li>No hover-only or drag-only critical workflows.</li>
          </ul>
        </Card>
        <Card className="stack">
          <h2>Overflow &amp; motion</h2>
          <ul className="plain-list">
            <li>No page-level horizontal scroll at 320px or 200% zoom.</li>
            <li>
              Wide tables and code live in keyboard-focusable `.kt-scroll`.
            </li>
            <li>Respect `prefers-reduced-motion: reduce` on spinners.</li>
            <li>
              Independent text sizes allow rows and buttons to grow cleanly.
            </li>
          </ul>
        </Card>
      </div>
    </div>
  );
}

const aiRules = `# KasiTek UI Rules (for coding agents)
1. Import components from @kasitek-labs/design and its subpaths (/table, /chat, /brand, /icons).
2. Import @kasitek-labs/design/styles.css once at the app root. Never style bare host elements.
3. Wrap views in <DesignProvider mode accent density uiSize contentSize codeSize>.
4. Keep copy quiet: if the heading and button explain the task, omit helper paragraphs.
5. Never override focus outlines, status tones or the 11px minimum text floor.
6. Run npm test before completing UI changes (site + consumer isolation checks).`;

const checks = [
  {
    name: "Site suite",
    cmd: "node tests/site.mjs",
    covers: "All routes × 5 widths × 2 themes, keyboard, sizes, brand matrix",
  },
  {
    name: "Consumer suite",
    cmd: "node tests/consumer.mjs",
    covers: "npm pack, .kt-* CSS isolation, clean-room Vite build",
  },
  {
    name: "Build check",
    cmd: "npm run build",
    covers: "TypeScript declarations, asset bundling and site build",
  },
];

export function GovernancePage() {
  return (
    <div className="stack">
      <Card className="stack">
        <div className="row">
          <h2>Private-by-default hosting</h2>
          <Badge tone="warning">
            <span className="row start">
              <Lock size={13} />
              noindex, nofollow
            </span>
          </Badge>
        </div>
        <Text variant="ui">
          This hub ships with robots disallow and noindex headers. Deploy
          design.kasitek.co.za behind KasiTek Identity or Cloudflare Access so
          internal brand masters, roadmap status and AI rules stay private.
        </Text>
      </Card>

      <Snippet title="AI agent instructions (#22)" code={aiRules} />

      <section className="stack-tight">
        <h2>Automated checks (#25, #38)</h2>
        <DataTable
          label="Automated compliance checks"
          rows={checks}
          rowKey={(row) => row.name}
          columns={[
            {
              key: "name",
              label: "Suite",
              cell: (row) => <strong>{row.name}</strong>,
            },
            {
              key: "cmd",
              label: "Command",
              cell: (row) => <Text variant="code">{row.cmd}</Text>,
            },
            { key: "covers", label: "Coverage", cell: (row) => row.covers },
          ]}
        />
      </section>

      <Card className="stack">
        <h2>Versioning &amp; release policy (#24)</h2>
        <ul className="plain-list">
          <li>
            Alpha builds validate APIs inside Nexus and Spectra before 1.0.
          </li>
          <li>
            Every visual token or component exception needs an owner and expiry.
          </li>
          <li>
            Registry publishing and live domain deployment require explicit
            approval.
          </li>
        </ul>
      </Card>
    </div>
  );
}

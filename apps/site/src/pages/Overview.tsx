import { useState } from "react";
import { Badge, Button, Card, Text } from "@kasitek-labs/design";
import { DataTable } from "@kasitek-labs/design/table";
import {
  ArrowRight,
  BookOpen,
  Boxes,
  Compass,
  FolderKanban,
  Scale,
  Sparkles,
} from "@kasitek-labs/design/icons";
import logo from "../kasitek.png";

type PhaseStatus = "Active" | "Ready" | "Planned";

interface PhaseRow {
  phase: string;
  title: string;
  issues: string;
  status: PhaseStatus;
  href?: string;
  linkLabel?: string;
}

const phases: PhaseRow[] = [
  {
    phase: "01",
    title: "Discovery and audit",
    issues: "#2–#3",
    status: "Planned",
  },
  {
    phase: "02",
    title: "Principles & visual direction",
    issues: "#4–#5, #35–#36",
    status: "Active",
    href: "#/standards/principles",
    linkLabel: "Principles",
  },
  {
    phase: "03",
    title: "Brand identity & asset masters",
    issues: "#6, #8, #39",
    status: "Active",
    href: "#/brand/identity",
    linkLabel: "Brand",
  },
  {
    phase: "04",
    title: "Library architecture & isolation",
    issues: "#7, #11",
    status: "Ready",
    href: "#/guide/getting-started",
    linkLabel: "Quick start",
  },
  {
    phase: "05",
    title: "Tokens, themes & responsive rules",
    issues: "#9–#10, #37",
    status: "Active",
    href: "#/foundations/appearance",
    linkLabel: "Foundations",
  },
  {
    phase: "06",
    title: "Core React primitives",
    issues: "#12–#14",
    status: "Active",
    href: "#/components",
    linkLabel: "Components",
  },
  {
    phase: "07",
    title: "Advanced controls & shell",
    issues: "#15–#19",
    status: "Active",
    href: "#/components/app-shell",
    linkLabel: "App shell",
  },
  {
    phase: "08",
    title: "Brand & design hub site",
    issues: "#20–#21",
    status: "Active",
    href: "#/patterns/playground",
    linkLabel: "Playground",
  },
  {
    phase: "09",
    title: "AI coding workflows",
    issues: "#22–#23",
    status: "Active",
    href: "#/standards/governance",
    linkLabel: "Governance",
  },
  {
    phase: "10",
    title: "Product pilots & rollout",
    issues: "#26–#31",
    status: "Planned",
    href: "#/guide/getting-started",
    linkLabel: "Rollout",
  },
  {
    phase: "11",
    title: "Public brand templates",
    issues: "#32–#33",
    status: "Active",
    href: "#/brand/templates",
    linkLabel: "Templates",
  },
  {
    phase: "12",
    title: "Governance & releases",
    issues: "#24–#25, #34, #38",
    status: "Active",
    href: "#/standards/governance",
    linkLabel: "Checks",
  },
];

const statusTone = {
  Active: "info",
  Ready: "success",
  Planned: "neutral",
} as const;

const hubs = [
  {
    title: "Brand",
    href: "#/brand/identity",
    icon: Sparkles,
    meta: "Marks, assets, voice, templates",
  },
  {
    title: "Standards",
    href: "#/standards/principles",
    icon: Scale,
    meta: "Principles, policy, responsive, AI rules",
  },
  {
    title: "Foundations",
    href: "#/foundations/appearance",
    icon: Compass,
    meta: "Appearance, colour, type, icons",
  },
  {
    title: "Components",
    href: "#/components",
    icon: Boxes,
    meta: "Live @kasitek-labs/design registry",
  },
  {
    title: "Playground",
    href: "#/patterns/playground",
    icon: FolderKanban,
    meta: "Cross-product workspace preview",
  },
  {
    title: "Getting started",
    href: "#/guide/getting-started",
    icon: BookOpen,
    meta: "Install, exports, hosting & rollout",
  },
];

export function OverviewPage() {
  const [filter, setFilter] = useState<"All" | PhaseStatus>("All");
  const visible =
    filter === "All" ? phases : phases.filter((p) => p.status === filter);

  return (
    <div className="stack">
      <Card className="hero-card">
        <div className="row start hero-head">
          <img src={logo} alt="KasiTek Labs" className="hero-logo" />
          <div className="stack-xs">
            <div className="row start meta-row">
              <Badge tone="warning">Internal · Private by default</Badge>
              <Badge>@kasitek-labs/design@0.1.0-alpha.0</Badge>
            </div>
            <Text variant="content">
              Single source of truth for KasiTek brand assets, standards,
              foundations and live React components.
            </Text>
          </div>
        </div>
      </Card>

      <div className="hub-grid">
        {hubs.map(({ title, href, icon: Icon, meta }) => (
          <a key={href} href={href} className="hub-tile">
            <div className="row">
              <span className="row start">
                <Icon size={16} strokeWidth={1.7} />
                <strong>{title}</strong>
              </span>
              <ArrowRight size={14} strokeWidth={1.7} />
            </div>
            <Text variant="muted">{meta}</Text>
          </a>
        ))}
      </div>

      <section className="stack-tight">
        <div className="row">
          <h2>12-phase plan tracker</h2>
          <div
            className="row start filter-bar"
            role="group"
            aria-label="Filter phases"
          >
            {(["All", "Active", "Ready", "Planned"] as const).map((item) => (
              <Button
                key={item}
                size="sm"
                variant={filter === item ? "primary" : "secondary"}
                aria-pressed={filter === item}
                onClick={() => setFilter(item)}
              >
                {item}
              </Button>
            ))}
          </div>
        </div>
        <DataTable
          label="12-phase plan tracker"
          rows={visible}
          rowKey={(row) => row.phase}
          columns={[
            {
              key: "phase",
              label: "Phase",
              cell: (row) => <Text variant="code">{row.phase}</Text>,
            },
            { key: "title", label: "Workstream", cell: (row) => row.title },
            {
              key: "issues",
              label: "Issues",
              cell: (row) => (
                <Text variant="code" className="kt-muted">
                  {row.issues}
                </Text>
              ),
            },
            {
              key: "status",
              label: "Status",
              cell: (row) => (
                <Badge tone={statusTone[row.status]}>{row.status}</Badge>
              ),
            },
            {
              key: "href",
              label: "Section",
              cell: (row) =>
                row.href ? (
                  <a className="table-link" href={row.href}>
                    {row.linkLabel}
                  </a>
                ) : (
                  <Text variant="muted">—</Text>
                ),
            },
          ]}
        />
      </section>
    </div>
  );
}

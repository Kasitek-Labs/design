import { useState } from "react";
import {
  Badge,
  Button,
  Callout,
  Card,
  Text,
  type Appearance,
} from "@kasitek-labs/design";
import { DataTable } from "@kasitek-labs/design/table";
import {
  ProductMark,
  productBrands,
  type Product,
} from "@kasitek-labs/design/brand";
import { Lock } from "@kasitek-labs/design/icons";

import { Snippet } from "../components/DocParts";
import { ChatDemo, ProjectsDemo } from "../examples";

const presetSummary: Record<Product, string> = {
  nexus: "Active agent runs, tool policies and paired local servers.",
  spectra: "Evaluation suites, score deltas and regression checks.",
  ripple: "Campaign pipelines, draft sequences and audience reach.",
  vessel: "Client workspaces, deliverables and white-label isolation.",
};

export function PlaygroundPage({
  prefs,
  setPrefs,
}: {
  prefs: Appearance;
  setPrefs: (next: Appearance) => void;
}) {
  const activeProduct: Product =
    prefs.accent === "teal" ? "nexus" : prefs.accent;

  return (
    <div className="stack">
      <Card className="row">
        <div className="row start">
          <ProductMark product={activeProduct} size={24} />
          <div className="stack-xs">
            <strong style={{ textTransform: "capitalize" }}>
              {activeProduct} workspace preset
            </strong>
            <Text variant="muted">{presetSummary[activeProduct]}</Text>
          </div>
        </div>
        <div
          className="row start filter-bar"
          role="group"
          aria-label="Product preset"
        >
          {productBrands.map((brand) => (
            <Button
              key={brand.id}
              size="sm"
              variant={prefs.accent === brand.id ? "primary" : "secondary"}
              aria-pressed={prefs.accent === brand.id}
              onClick={() => setPrefs({ ...prefs, accent: brand.id })}
            >
              {brand.name}
            </Button>
          ))}
        </div>
      </Card>

      <div className="stat-grid">
        <Card className="stack-xs">
          <Text variant="muted">Active projects</Text>
          <div className="stat-num">12</div>
        </Card>
        <Card className="stack-xs">
          <Text variant="muted">Density</Text>
          <div className="stat-num" style={{ textTransform: "capitalize" }}>
            {prefs.density}
          </div>
        </Card>
        <Card className="stack-xs">
          <Text variant="muted">UI / Content / Code</Text>
          <div className="stat-num stat-sizes">
            {prefs.uiSize} / {prefs.contentSize} / {prefs.codeSize}
          </div>
        </Card>
      </div>

      <div className="layout">
        <ProjectsDemo search />
        <ChatDemo />
      </div>
    </div>
  );
}

const installCode = `import { DesignProvider, Button, TextField } from '@kasitek-labs/design'
import '@kasitek-labs/design/styles.css'

export function App() {
  return (
    <DesignProvider mode="system" accent="nexus" uiSize={14} contentSize={15} codeSize={13}>
      <TextField label="Project name" required />
      <Button variant="primary" type="submit">Save</Button>
    </DesignProvider>
  )
}`;

const exportsList = [
  {
    entry: "@kasitek-labs/design",
    contents: "Theming, controls, identity, feedback, navigation and overlays",
  },
  {
    entry: "@kasitek-labs/design/editor",
    contents: "Markdown, CodeBlock, SplitPane, Editor and FileUpload",
  },
  {
    entry: "@kasitek-labs/design/shell",
    contents: "AppShell, Sidebar, menus, switchers and SettingsLayout",
  },
  {
    entry: "@kasitek-labs/design/charts",
    contents:
      "LineChart, BarChart, Sparkline, Metric, Timeline and ActivityFeed",
  },
  {
    entry: "@kasitek-labs/design/table",
    contents: "DataTable with controlled sorting",
  },
  {
    entry: "@kasitek-labs/design/chat",
    contents: "Composers, pickers, messages, approvals and conversations",
  },
  {
    entry: "@kasitek-labs/design/brand",
    contents: "ProductMark, productBrands, productMarkSvg",
  },
  {
    entry: "@kasitek-labs/design/integrations",
    contents: "ProviderIcon, ToolIcon and available names",
  },
  {
    entry: "@kasitek-labs/design/icons",
    contents: "Re-exported Lucide icon set (1.7px stroke)",
  },
  {
    entry: "@kasitek-labs/design/styles.css",
    contents: "Scoped .kt-* styles, tokens & embedded Geist fonts",
  },
];

const rollout = [
  { order: "1", product: "Nexus", scope: "Interactive agent workflows (#26)" },
  {
    order: "2",
    product: "Spectra",
    scope: "Dense evaluation & regression tables (#27)",
  },
  { order: "3", product: "Ripple", scope: "Campaign workflows (#29)" },
  { order: "4", product: "Vessel", scope: "White-label isolation check (#30)" },
  { order: "5", product: "Console", scope: "Admin & remaining surfaces (#31)" },
];

export function GettingStartedPage() {
  return (
    <div className="stack">
      <Snippet title="Quick start" code={installCode} />

      <section className="stack-tight">
        <h2>Package exports</h2>
        <DataTable
          label="Package exports"
          rows={exportsList}
          rowKey={(row) => row.entry}
          columns={[
            {
              key: "entry",
              label: "Entry point",
              cell: (row) => <Text variant="code">{row.entry}</Text>,
            },
            { key: "contents", label: "Exports", cell: (row) => row.contents },
          ]}
        />
      </section>

      <div className="pair-grid">
        <Card className="stack">
          <div className="row">
            <h2>Hosting &amp; privacy</h2>
            <Badge tone="warning">
              <span className="row start">
                <Lock size={13} />
                design.kasitek.co.za
              </span>
            </Badge>
          </div>
          <ul className="plain-list">
            <li>
              Default build outputs a single offline file
              (apps/site/dist/index.html).
            </li>
            <li>Set VITE_SPLIT=1 for standard multi-asset static hosting.</li>
            <li>
              Gate production behind KasiTek Identity or Cloudflare Access.
            </li>
            <li>
              Keep noindex and robots.txt disallow until a public subset splits
              out.
            </li>
          </ul>
        </Card>
        <Card className="stack">
          <h2>Rollout sequence</h2>
          <DataTable
            label="Rollout sequence"
            rows={rollout}
            rowKey={(row) => row.order}
            columns={[
              {
                key: "order",
                label: "#",
                cell: (row) => <Text variant="code">{row.order}</Text>,
              },
              {
                key: "product",
                label: "Product",
                cell: (row) => <strong>{row.product}</strong>,
              },
              { key: "scope", label: "Scope", cell: (row) => row.scope },
            ]}
          />
        </Card>
      </div>

      <Callout tone="info">
        All library styles are strictly scoped to .kt-design / .kt-* — verified
        in every npm test run via tests/consumer.mjs.
      </Callout>
    </div>
  );
}

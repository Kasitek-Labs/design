import { useState, useEffect } from "react";
import {
  AppearanceSettings,
  Badge,
  Button,
  Card,
  Input,
  Text,
  accents,
  type Accent,
  type Appearance,
} from "@kasitek-labs/design";
import { DataTable } from "@kasitek-labs/design/table";
import { ProductMark, productBrands } from "@kasitek-labs/design/brand";
import * as Icons from "@kasitek-labs/design/icons";
import { ChatDemo, ProjectsDemo } from "../examples";

export function AppearancePage({
  prefs,
  setPrefs,
  resetTo,
}: {
  prefs: Appearance;
  setPrefs: (next: Appearance) => void;
  resetTo: Appearance;
}) {
  return (
    <div className="layout">
      <Card className="stack">
        <h2>Preferences</h2>
        <AppearanceSettings
          value={prefs}
          onChange={setPrefs}
          resetTo={resetTo}
        />
      </Card>
      <div className="stack">
        <ChatDemo />
        <ProjectsDemo />
      </div>
    </div>
  );
}

const coreSwatches = [
  {
    name: "--kt-bg",
    role: "Shell / rail",
    value: "light-dark(#f4f5f6, #141416)",
  },
  {
    name: "--kt-canvas",
    role: "Main canvas",
    value: "light-dark(#ffffff, #1c1c1f)",
  },
  {
    name: "--kt-surface",
    role: "Cards & controls",
    value: "light-dark(#ffffff, #212124)",
  },
  {
    name: "--kt-hover",
    role: "Hover tint",
    value: "light-dark(#eceef0, #2c2c30)",
  },
  {
    name: "--kt-line",
    role: "Default border",
    value: "light-dark(#e1e3e6, #35353a)",
  },
  {
    name: "--kt-strong",
    role: "Control border",
    value: "light-dark(#bfc3cb, #515159)",
  },
  {
    name: "--kt-ink",
    role: "Primary text",
    value: "light-dark(#202228, #f2f2f4)",
  },
  {
    name: "--kt-muted",
    role: "Secondary text",
    value: "light-dark(#616773, #aaaab4)",
  },
];

const accentMeta: Record<
  Accent,
  { label: string; light: string; dark: string }
> = {
  teal: { label: "Teal (KasiTek)", light: "#006f5b", dark: "#47d5b2" },
  nexus: { label: "Nexus", light: "#6b3fd1", dark: "#bea0ff" },
  spectra: { label: "Spectra", light: "#5a6400", dark: "#e9fa37" },
  ripple: { label: "Ripple", light: "#be3217", dark: "#ff927b" },
  vessel: { label: "Vessel", light: "#176b4b", dark: "#bce8c9" },
};

export function ColoursPage({
  prefs,
  setPrefs,
}: {
  prefs: Appearance;
  setPrefs: (next: Appearance) => void;
}) {
  return (
    <div className="stack">
      <section className="stack-tight">
        <h2>Product accents</h2>
        <div className="swatch-grid">
          {accents.map((accent) => {
            const meta = accentMeta[accent];
            const active = prefs.accent === accent;
            const product = productBrands.find((b) => b.id === accent);
            return (
              <button
                key={accent}
                type="button"
                className={active ? "swatch-card is-active" : "swatch-card"}
                aria-pressed={active}
                onClick={() => setPrefs({ ...prefs, accent })}
              >
                <div className="row">
                  <span
                    className="swatch-dot"
                    style={{
                      background: `light-dark(${meta.light}, ${meta.dark})`,
                    }}
                    aria-hidden
                  />
                  {product && <ProductMark product={product.id} size={18} />}
                  {active && <Badge tone="success">Active</Badge>}
                </div>
                <strong>{meta.label}</strong>
                <Text variant="code" className="kt-muted">
                  {meta.light} / {meta.dark}
                </Text>
              </button>
            );
          })}
        </div>
      </section>

      <section className="stack-tight">
        <h2>Surfaces, borders &amp; ink</h2>
        <div className="swatch-grid">
          {coreSwatches.map((s) => (
            <Card key={s.name} className="stack-xs">
              <div
                className="swatch-bar"
                style={{ background: `var(${s.name})` }}
                aria-hidden
              />
              <Text variant="code">{s.name}</Text>
              <Text variant="muted">{s.role}</Text>
            </Card>
          ))}
        </div>
      </section>

      <section className="stack-tight">
        <h2>Semantic tones</h2>
        <Card className="row start">
          <Badge tone="neutral">Neutral</Badge>
          <Badge tone="success">Success</Badge>
          <Badge tone="info">Info</Badge>
          <Badge tone="warning">Warning</Badge>
          <Badge tone="danger">Danger</Badge>
        </Card>
      </section>
    </div>
  );
}

export function TypographyPage({ prefs }: { prefs: Appearance }) {
  const tokens = [
    {
      token: "--kt-ui",
      value: `${prefs.uiSize} px`,
      use: "Navigation, labels, controls, tables",
    },
    {
      token: "--kt-sm",
      value: `${Math.max(11, Math.round(prefs.uiSize * 0.92857))} px`,
      use: "Buttons, table cells, secondary UI (11px floor)",
    },
    {
      token: "--kt-caption",
      value: `${Math.max(11, Math.round(prefs.uiSize * 0.85714))} px`,
      use: "Badges, captions, timestamps (11px floor)",
    },
    {
      token: "--kt-content",
      value: `${prefs.contentSize} px`,
      use: "Chat messages, composer, prose",
    },
    {
      token: "--kt-code",
      value: `${prefs.codeSize} px`,
      use: "Code blocks, logs, commands",
    },
  ];

  const densityRows = [
    {
      token: "--kt-control",
      comfortable: "uiSize × 2.57 (~36px)",
      compact: "uiSize × 2.23 (~31px)",
    },
    { token: "--kt-inset", comfortable: "12px", compact: "8px" },
    { token: "--kt-pad", comfortable: "16px", compact: "12px" },
  ];

  return (
    <div className="stack">
      <Card className="stack">
        <h2>Live Geist specimens</h2>
        <div className="specimen-row">
          <Text variant="muted">Interface · {prefs.uiSize} px</Text>
          <Text variant="ui">
            Workspace navigation, form controls and table cells.
          </Text>
        </div>
        <div className="specimen-row">
          <Text variant="muted">Content · {prefs.contentSize} px</Text>
          <Text variant="content">
            Reading text scales independently for conversations, reports and
            product guidance.
          </Text>
        </div>
        <div className="specimen-row">
          <Text variant="muted">Code · {prefs.codeSize} px</Text>
          <pre>
            <Text variant="code">
              npm run build --workspace @kasitek-labs/design
            </Text>
          </pre>
        </div>
      </Card>

      <section className="stack-tight">
        <h2>Type tokens</h2>
        <DataTable
          label="Typography tokens"
          rows={tokens}
          rowKey={(row) => row.token}
          columns={[
            {
              key: "token",
              label: "Token",
              cell: (row) => <Text variant="code">{row.token}</Text>,
            },
            { key: "value", label: "Current", cell: (row) => row.value },
            { key: "use", label: "Role", cell: (row) => row.use },
          ]}
        />
      </section>

      <section className="stack-tight">
        <h2>Density scale</h2>
        <DataTable
          label="Density scale"
          rows={densityRows}
          rowKey={(row) => row.token}
          columns={[
            {
              key: "token",
              label: "Token",
              cell: (row) => <Text variant="code">{row.token}</Text>,
            },
            {
              key: "comfortable",
              label: "Comfortable",
              cell: (row) => row.comfortable,
            },
            { key: "compact", label: "Compact", cell: (row) => row.compact },
          ]}
        />
      </section>
    </div>
  );
}

const iconEntries = Object.entries(Icons)
  .filter(
    ([, value]) => typeof value === "function" || typeof value === "object",
  )
  .sort(([a], [b]) => a.localeCompare(b)) as Array<[string, Icons.LucideIcon]>;

export function IconsPage() {
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(null), 1500);
    return () => window.clearTimeout(id);
  }, [copied]);

  const filtered = iconEntries.filter(([name]) =>
    name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  async function copyImport(name: string) {
    try {
      await navigator.clipboard.writeText(
        `import { ${name} } from '@kasitek-labs/design/icons'`,
      );
    } catch {
      /* Clipboard may be unavailable on file URLs. */
    }
    setCopied(name);
  }

  return (
    <div className="stack">
      <div className="row">
        <div className="search-wrap">
          <Input
            type="search"
            aria-label="Search icons"
            placeholder="Search icons…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <Text variant="muted">
          {filtered.length} icons · Lucide · 1.7px stroke
        </Text>
      </div>

      <a href="#/components/integrations">Provider & tool icons</a>
      <div className="icon-grid">
        {filtered.map(([name, Icon]) => (
          <Button
            key={name}
            variant="secondary"
            className="icon-tile"
            aria-label={`Copy ${name} import`}
            onClick={() => copyImport(name)}
          >
            <Icon size={20} strokeWidth={1.7} aria-hidden />
            <span className="icon-name">
              {copied === name ? "Copied" : name}
            </span>
          </Button>
        ))}
      </div>
      {filtered.length === 0 && (
        <Card>
          <Text variant="muted">No icons match “{query}”.</Text>
        </Card>
      )}
    </div>
  );
}

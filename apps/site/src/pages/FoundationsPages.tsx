import { useState, useEffect } from "react";
import {
  AppearanceSettings,
  Badge,
  Button,
  Card,
  DesignProvider,
  Input,
  Modal,
  Select,
  Text,
  accents,
  type Accent,
  type Appearance,
  type Contrast,
  type Motion,
  type TenantBrand,
} from "@kasitek-labs/design";
import { DataTable } from "@kasitek-labs/design/table";
import { ProductMark, productBrands } from "@kasitek-labs/design/brand";
import * as Icons from "@kasitek-labs/design/icons";
import { ChatDemo, ProjectsDemo } from "../examples";

const validTenantBrand: TenantBrand = {
  accent: { light: "#0f5f8f", dark: "#8fd3ff" },
};
const invalidTenantBrand: TenantBrand = {
  accent: { light: "#ffff00", dark: "#050505" },
};

function TenantPreview({ prefs }: { prefs: Appearance }) {
  const [hex, setHex] = useState("#0f5f8f");
  const [tenantBrand, setTenantBrand] = useState<TenantBrand | undefined>();
  const [contrast, setContrast] = useState<Contrast>("system");
  const [motion, setMotion] = useState<Motion>("system");
  const [mode, setMode] = useState<"light" | "dark">("light");
  const [dialogOpen, setDialogOpen] = useState(false);
  return (
    <Card className="stack">
      <div className="row">
        <h2>Vessel tenant preview</h2>
        <Badge tone="info">Constrained white-label</Badge>
      </div>
      <Text variant="muted">
        Only the accent is brandable, and only for Vessel. Low-contrast
        candidates fall back per colour mode; focus, status tones and typography
        stay fixed.
      </Text>
      <DesignProvider
        data-demo="tenant-preview"
        mode={mode}
        accent="vessel"
        density={prefs.density}
        uiSize={prefs.uiSize}
        contentSize={prefs.contentSize}
        codeSize={prefs.codeSize}
        contrast={contrast}
        motion={motion}
        tenantBrand={tenantBrand}
        className="kt-card stack"
      >
        <div className="row start">
          <div className="search-wrap">
            <Input
              aria-label="Tenant brand hex"
              value={hex}
              placeholder="#0f5f8f"
              onChange={(event) => setHex(event.target.value)}
            />
          </div>
          <Button size="sm" onClick={() => setTenantBrand({ accent: hex })}>
            Apply tenant hex
          </Button>
          <Button size="sm" onClick={() => setTenantBrand(validTenantBrand)}>
            Apply valid tenant brand
          </Button>
          <Button size="sm" onClick={() => setTenantBrand(invalidTenantBrand)}>
            Apply invalid tenant brand
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setTenantBrand(undefined);
              setHex("#0f5f8f");
            }}
          >
            Clear tenant brand
          </Button>
        </div>
        <div className="row start">
          <div style={{ flex: "1 1 10rem", maxWidth: "15rem", minWidth: 0 }}>
            <Select
              label="Preview scheme"
              value={mode}
              options={[
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
              ]}
              onChange={(next) => setMode(next)}
            />
          </div>
          <div style={{ flex: "1 1 10rem", maxWidth: "15rem", minWidth: 0 }}>
            <Select
              label="Preview rendering"
              value={contrast}
              options={[
                { value: "system", label: "System" },
                { value: "normal", label: "Normal" },
                { value: "high", label: "High" },
              ]}
              onChange={(next) => setContrast(next)}
            />
          </div>
          <div style={{ flex: "1 1 10rem", maxWidth: "15rem", minWidth: 0 }}>
            <Select
              label="Preview animation"
              value={motion}
              options={[
                { value: "system", label: "System" },
                { value: "reduce", label: "Reduced" },
              ]}
              onChange={(next) => setMotion(next)}
            />
          </div>
        </div>
        <div className="row start">
          <Button variant="primary">Save changes</Button>
          <Button>Cancel</Button>
          <Button loading>Saving</Button>
        </div>
        <div className="row start">
          <Badge tone="success">Success</Badge>
          <Badge tone="warning">Warning</Badge>
          <Badge tone="danger">Danger stays red</Badge>
        </div>
        <Input
          aria-label="Preview workspace name"
          defaultValue="Vessel workspace"
        />
        <div className="row start">
          <div style={{ flex: "1 1 10rem", maxWidth: "16rem", minWidth: 0 }}>
            <Select
              label="Preview role"
              defaultValue="editor"
              options={[
                { value: "viewer", label: "Viewer" },
                { value: "editor", label: "Editor" },
                { value: "admin", label: "Admin" },
              ]}
            />
          </div>
          <Button
            size="sm"
            onClick={() => setDialogOpen(true)}
            aria-haspopup="dialog"
          >
            Open tenant dialog
          </Button>
        </div>
        <Text variant="content">
          Content uses {prefs.contentSize} px while interface chrome uses{" "}
          {prefs.uiSize} px and code uses {prefs.codeSize} px.
        </Text>
        <pre style={{ margin: 0, overflowX: "auto" }}>
          <Text variant="code">
            vessel --ui={prefs.uiSize} --code={prefs.codeSize}
          </Text>
        </pre>
        <Modal
          open={dialogOpen}
          title="Tenant dialog"
          onClose={() => setDialogOpen(false)}
        >
          <Input
            data-autofocus
            aria-label="Dialog note"
            defaultValue="Inherits the preview provider"
          />
          <Button onClick={() => setDialogOpen(false)}>
            Close preview dialog
          </Button>
        </Modal>
      </DesignProvider>
    </Card>
  );
}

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
    <div className="stack">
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
      <TenantPreview prefs={prefs} />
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

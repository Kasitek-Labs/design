import { useState } from "react";
import {
  Badge,
  Button,
  Callout,
  Card,
  Select,
  Text,
} from "@kasitek-labs/design";
import { DataTable } from "@kasitek-labs/design/table";
import {
  ProductMark,
  productBrands,
  productMarkSvg,
  type ExportSurface,
  type Product,
} from "@kasitek-labs/design/brand";
import { Check, Copy, Download, Terminal } from "@kasitek-labs/design/icons";
import logo from "../kasitek.png";
import { Snippet } from "../components/DocParts";

const infraSystems = [
  {
    name: "Runtime",
    slug: "@kasitek-labs/runtime",
    role: "Agent execution engine",
  },
  {
    name: "Memory",
    slug: "@kasitek-labs/memory",
    role: "Persistent knowledge layer",
  },
  {
    name: "Execution",
    slug: "@kasitek-labs/execution",
    role: "Sandboxed tool runner",
  },
];

export function BrandIdentityPage() {
  return (
    <div className="stack">
      <Card className="stack">
        <div className="row">
          <h2>Parent mark</h2>
          <Badge>KasiTek Labs</Badge>
        </div>
        <div className="surface-pair">
          <div className="tile-dark mark-hero">
            <img
              src={logo}
              alt="KasiTek Labs mark on dark"
              width={48}
              height={48}
            />
            <span className="mark-label-dark">KasiTek Labs</span>
          </div>
          <div className="tile-light mark-hero">
            <img
              src={logo}
              alt="KasiTek Labs mark on light"
              width={48}
              height={48}
            />
            <span className="mark-label-light">KasiTek Labs</span>
          </div>
        </div>
      </Card>

      <section className="stack-tight">
        <h2>Product family · 16, 24 &amp; 48 px</h2>
        <div className="identity-grid">
          {productBrands.map((brand) => (
            <Card key={brand.id} className="stack">
              <div className="row">
                <div>
                  <h2>{brand.name}</h2>
                  <Text variant="muted">{brand.tagline}</Text>
                </div>
                <Text variant="code" className="kt-muted">
                  {brand.darkHex}
                </Text>
              </div>
              <div className="size-matrix">
                <div className="matrix-tile tile-dark">
                  <div className="matrix-row">
                    {[16, 24, 48].map((sz) => (
                      <ProductMark
                        key={sz}
                        product={brand.id}
                        size={sz}
                        surface="dark"
                      />
                    ))}
                  </div>
                  <span className="tile-caption-dark">
                    Dark · {brand.darkHex}
                  </span>
                </div>
                <div className="matrix-tile tile-light">
                  <div className="matrix-row">
                    {[16, 24, 48].map((sz) => (
                      <ProductMark
                        key={sz}
                        product={brand.id}
                        size={sz}
                        surface="light"
                      />
                    ))}
                  </div>
                  <span className="tile-caption-light">
                    Light · {brand.lightHex}
                  </span>
                </div>
                <div className="matrix-tile tile-dark">
                  <div className="matrix-row mono-dark">
                    {[16, 24, 48].map((sz) => (
                      <ProductMark
                        key={sz}
                        product={brand.id}
                        size={sz}
                        surface="mono"
                      />
                    ))}
                  </div>
                  <span className="tile-caption-dark">Mono · currentColor</span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <section className="stack-tight">
        <h2>Infrastructure systems</h2>
        <DataTable
          label="Infrastructure systems"
          rows={infraSystems}
          rowKey={(row) => row.name}
          columns={[
            {
              key: "name",
              label: "System",
              cell: (row) => (
                <span className="row start">
                  <Terminal size={15} strokeWidth={1.7} />
                  <strong>{row.name}</strong>
                </span>
              ),
            },
            {
              key: "slug",
              label: "Package",
              cell: (row) => <Text variant="code">{row.slug}</Text>,
            },
            { key: "role", label: "Role", cell: (row) => row.role },
            {
              key: "treatment",
              label: "Mark status",
              cell: () => <Badge>Neutral wordmark</Badge>,
            },
          ]}
        />
      </section>

      <Card className="stack">
        <h2>Usage rules</h2>
        <ul className="plain-list">
          <li>Keep clear space equal to half the mark width on all sides.</li>
          <li>
            Use the dark or light hex variant matched to background contrast.
          </li>
          <li>
            Never apply glows, gradients, or recolour marks to status tones.
          </li>
          <li>Minimum rendered size is 16 px in tables and navigation.</li>
        </ul>
      </Card>
    </div>
  );
}

interface AssetRow {
  id: string;
  label: string;
  kind: "Color" | "Monochrome" | "Parent";
  format: "SVG" | "PNG";
  product?: Product;
  surface?: ExportSurface;
  file: string;
  viewBox: string;
}

const assetRows: AssetRow[] = [
  {
    id: "kasitek-parent",
    label: "KasiTek Labs · parent mark",
    kind: "Parent",
    format: "PNG",
    file: "kasitek.png",
    viewBox: "Master PNG",
  },
  ...productBrands.flatMap((brand): AssetRow[] => [
    {
      id: `${brand.id}-dark`,
      label: `${brand.name} · on dark`,
      kind: "Color",
      format: "SVG",
      product: brand.id,
      surface: "dark",
      file: `${brand.id}-mark-on-dark.svg`,
      viewBox: brand.viewBox,
    },
    {
      id: `${brand.id}-light`,
      label: `${brand.name} · on light`,
      kind: "Color",
      format: "SVG",
      product: brand.id,
      surface: "light",
      file: `${brand.id}-mark-on-light.svg`,
      viewBox: brand.viewBox,
    },
    {
      id: `${brand.id}-mono-dark`,
      label: `${brand.name} · mono light`,
      kind: "Monochrome",
      format: "SVG",
      product: brand.id,
      surface: "mono-dark",
      file: `${brand.id}-mark-mono-light.svg`,
      viewBox: brand.viewBox,
    },
    {
      id: `${brand.id}-mono-light`,
      label: `${brand.name} · mono dark`,
      kind: "Monochrome",
      format: "SVG",
      product: brand.id,
      surface: "mono-light",
      file: `${brand.id}-mark-mono-dark.svg`,
      viewBox: brand.viewBox,
    },
  ]),
];

function downloadAsset(row: AssetRow) {
  if (row.product && row.surface) {
    const svg = productMarkSvg(row.product, row.surface);
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = row.file;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const link = document.createElement("a");
  link.href = logo;
  link.download = row.file;
  link.click();
}

export function BrandAssetsPage() {
  const [filter, setFilter] = useState<
    "All" | "Color" | "Monochrome" | "Parent"
  >("All");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visible =
    filter === "All"
      ? assetRows
      : assetRows.filter((item) => item.kind === filter);

  async function copySvg(row: AssetRow) {
    if (!row.product || !row.surface) return;
    try {
      await navigator.clipboard.writeText(
        productMarkSvg(row.product, row.surface),
      );
    } catch {
      /* Clipboard may be restricted on file URLs. */
    }
    setCopiedId(row.id);
    window.setTimeout(
      () => setCopiedId((prev) => (prev === row.id ? null : prev)),
      1600,
    );
  }

  return (
    <div className="stack">
      <div className="row">
        <div
          className="row start filter-bar"
          role="group"
          aria-label="Filter assets"
        >
          {(["All", "Color", "Monochrome", "Parent"] as const).map((item) => (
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
        <Text variant="muted">{visible.length} assets</Text>
      </div>

      <DataTable
        label="Brand assets"
        rows={visible}
        rowKey={(row) => row.id}
        columns={[
          {
            key: "preview",
            label: "Preview",
            cell: (row) => (
              <span
                className={
                  row.surface === "light" || row.surface === "mono-light"
                    ? "asset-chip tile-light"
                    : "asset-chip tile-dark"
                }
              >
                {row.product ? (
                  <ProductMark
                    product={row.product}
                    size={20}
                    surface={
                      row.surface === "mono-dark"
                        ? "mono"
                        : row.surface === "mono-light"
                          ? "mono"
                          : row.surface
                    }
                  />
                ) : (
                  <img src={logo} alt="" width={20} height={20} />
                )}
              </span>
            ),
          },
          { key: "label", label: "Asset", cell: (row) => row.label },
          {
            key: "format",
            label: "Format",
            cell: (row) => <Badge>{row.format}</Badge>,
          },
          {
            key: "viewBox",
            label: "ViewBox",
            cell: (row) => (
              <Text variant="code" className="kt-muted">
                {row.viewBox}
              </Text>
            ),
          },
          {
            key: "actions",
            label: "Actions",
            cell: (row) => (
              <div className="row start action-group">
                <Button size="sm" onClick={() => downloadAsset(row)}>
                  <Download />
                  Download
                </Button>
                {row.product && row.surface && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => copySvg(row)}
                  >
                    {copiedId === row.id ? <Check /> : <Copy />}
                    {copiedId === row.id ? "Copied" : "Copy SVG"}
                  </Button>
                )}
              </div>
            ),
          },
        ]}
      />

      <Callout tone="info">
        Masters live in @kasitek-labs/design. Retired variants are removed
        before packaging (#39).
      </Callout>
    </div>
  );
}

const glossary = [
  {
    term: "Workspace",
    use: "Shared boundary for members, projects and billing.",
  },
  { term: "Agent", use: "Configured autonomous unit with tools and memory." },
  { term: "Draft", use: "Unpublished change that does not affect live runs." },
  { term: "Deployment", use: "Versioned release serving live requests." },
  {
    term: "Evaluation",
    use: "Repeatable benchmark suite measuring regressions.",
  },
  {
    term: "Run",
    use: "Single execution trace with inputs, tools and outcome.",
  },
  { term: "Server", use: "Connected local or hosted Nexus runtime." },
];
const glossaryOptions = [
  { value: "", label: "All terms" },
  ...glossary.map((item) => ({ value: item.term, label: item.term })),
];

const rewrites = [
  {
    area: "Access required",
    before:
      "You don't have permission to view this resource. Ask a workspace admin to grant you Viewer access to Nexus · Production so you can inspect settings.",
    afterTitle: "Access required",
    afterBody: "You need the Viewer role for Nexus · Production.",
  },
  {
    area: "Empty state",
    before:
      "There are currently no projects in this workspace yet. Projects help you organize your agents, evaluations and deployments.",
    afterTitle: "No projects",
    afterBody: "Create a project to get started.",
  },
  {
    area: "Validation error",
    before:
      "Oops! It looks like the email address you entered isn't formatted correctly. Please double-check and try again.",
    afterTitle: "Email",
    afterBody: "Enter a valid email address.",
  },
  {
    area: "Destructive confirm",
    before:
      "Are you absolutely sure you want to delete this workspace? This action cannot be undone and will permanently remove everything.",
    afterTitle: "Delete workspace?",
    afterBody: "Removes Acme Support and its local data.",
  },
];

export function BrandWritingPage() {
  const [filter, setFilter] = useState("");
  const rows = glossary.filter((item) =>
    (item.term + " " + item.use).toLowerCase().includes(filter.toLowerCase()),
  );

  return (
    <div className="stack">
      <Callout tone="info">
        If the heading and action already communicate the task, omit the
        description.
      </Callout>

      <section className="stack-tight">
        <h2>Before &amp; after</h2>
        <div className="pair-grid">
          {rewrites.map((item) => (
            <Card key={item.area} className="stack">
              <div className="row">
                <h2>{item.area}</h2>
                <Badge tone="danger">Avoid</Badge>
              </div>
              <Text variant="muted" className="strike-note">
                {item.before}
              </Text>
              <div className="divider-top stack-xs">
                <Badge tone="success">Use</Badge>
                <strong>{item.afterTitle}</strong>
                <Text variant="ui">{item.afterBody}</Text>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <section className="stack-tight">
        <div className="row">
          <h2>Glossary</h2>
          <Select
            aria-label="Filter glossary"
            value={filter}
            options={glossaryOptions}
            onChange={(next) => setFilter(next)}
          />
        </div>
        <DataTable
          label="Terminology glossary"
          rows={rows}
          rowKey={(row) => row.term}
          columns={[
            {
              key: "term",
              label: "Term",
              cell: (row) => <strong>{row.term}</strong>,
            },
            { key: "use", label: "Usage", cell: (row) => row.use },
          ]}
        />
      </section>
    </div>
  );
}

const repoTemplates = {
  evals: {
    label: "Evals",
    pkg: "Kasitek-Labs/evals",
    title: "Regression evaluation for agents",
    accent: "#E9FA37",
    lightAccent: "#5A6400",
    product: "spectra" as Product,
    cmd: "npm run eval -- --suite core",
  },
  agents: {
    label: "Agents",
    pkg: "Kasitek-Labs/agents",
    title: "Production agent orchestration",
    accent: "#AE68FA",
    lightAccent: "#7032BC",
    product: "nexus" as Product,
    cmd: "npx @kasitek-labs/agents start",
  },
  runtime: {
    label: "Runtime",
    pkg: "Kasitek-Labs/runtime",
    title: "Deterministic agent execution engine",
    accent: "#47D5B2",
    lightAccent: "#006F5B",
    product: undefined,
    cmd: "cargo run --release",
  },
  memory: {
    label: "Memory",
    pkg: "Kasitek-Labs/memory",
    title: "Structured memory & retrieval",
    accent: "#79B3FC",
    lightAccent: "#275CA8",
    product: undefined,
    cmd: "npm test --workspace memory",
  },
  execution: {
    label: "Execution",
    pkg: "Kasitek-Labs/execution",
    title: "Isolated tool execution sandbox",
    accent: "#EDB865",
    lightAccent: "#875000",
    product: undefined,
    cmd: "npm run sandbox -- --check",
  },
};

type TemplateKey = keyof typeof repoTemplates;

export function BrandTemplatesPage() {
  const [repo, setRepo] = useState<TemplateKey>("evals");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const item = repoTemplates[repo];
  const readme = `<p align="left">
  <img src="./assets/${repo}-social-${theme}.png" alt="${item.pkg}" width="640" />
</p>

# ${item.label}

${item.title}.

\`\`\`bash
${item.cmd}
\`\`\``;

  return (
    <div className="stack">
      <div className="row">
        <div
          className="row start filter-bar"
          role="group"
          aria-label="Select repository"
        >
          {(Object.keys(repoTemplates) as TemplateKey[]).map((key) => (
            <Button
              key={key}
              size="sm"
              variant={repo === key ? "primary" : "secondary"}
              aria-pressed={repo === key}
              onClick={() => setRepo(key)}
            >
              {repoTemplates[key].label}
            </Button>
          ))}
        </div>
        <div
          className="row start filter-bar"
          role="group"
          aria-label="Preview framing"
        >
          <Button
            size="sm"
            variant={theme === "dark" ? "primary" : "secondary"}
            aria-pressed={theme === "dark"}
            onClick={() => setTheme("dark")}
          >
            GitHub Dark
          </Button>
          <Button
            size="sm"
            variant={theme === "light" ? "primary" : "secondary"}
            aria-pressed={theme === "light"}
            onClick={() => setTheme("light")}
          >
            GitHub Light
          </Button>
        </div>
      </div>

      <div
        className={
          theme === "dark" ? "social-frame is-dark" : "social-frame is-light"
        }
        role="img"
        aria-label={`${item.label} social preview (${theme})`}
      >
        <div className="social-top">
          <span className="row start">
            {item.product ? (
              <ProductMark product={item.product} size={28} surface={theme} />
            ) : (
              <img src={logo} alt="" width={28} height={28} />
            )}
            <span className="social-pkg">{item.pkg}</span>
          </span>
          <span
            className="social-pill"
            style={{
              borderColor: theme === "dark" ? item.accent : item.lightAccent,
              color: theme === "dark" ? item.accent : item.lightAccent,
            }}
          >
            1280 × 640
          </span>
        </div>
        <div className="social-body">
          <div className="social-title">{item.title}</div>
          <code className="social-cmd">$ {item.cmd}</code>
        </div>
      </div>

      <div className="layout examples">
        <Snippet title="README snippet" code={readme} />
        <Card className="stack">
          <h2>10–20s demo checklist</h2>
          <ul className="plain-list">
            <li>Synthetic fixtures only — zero live credentials.</li>
            <li>Record at 1280 × 720, 30 fps, crisp dark or light surface.</li>
            <li>Open on the result, run one action, show output.</li>
            <li>Label hosted features separately from local CLI steps.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}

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
import logo from "../kasitek.png?inline";
import { Snippet } from "../components/DocParts";
import "../brand-kit.css";

import brandHandbook from "../../../../brand/README.md?raw";
import brandInventory from "../../../../brand/INVENTORY.md?raw";
import brandProvenance from "../../../../brand/PROVENANCE.md?raw";
import brandGuidelines from "../../../../brand/GUIDELINES.md?raw";
import brandUsage from "../../../../brand/USAGE.md?raw";
import brandVersioning from "../../../../brand/VERSIONING.md?raw";
import brandApprovals from "../../../../brand/APPROVALS.md?raw";

import readmeTemplate from "../../../../brand/templates/README-template.md?raw";
import socialCopyTemplate from "../../../../brand/templates/social-copy.md?raw";
import demoScriptTemplate from "../../../../brand/templates/demo-script.md?raw";
import marketingTemplate from "../../../../brand/templates/marketing-one-pager.md?raw";
import emailTemplate from "../../../../brand/templates/email-announcement.html?raw";
import presentationTemplate from "../../../../brand/templates/presentation.html?raw";
import onboardingTemplate from "../../../../brand/templates/onboarding-checklist.md?raw";
import releaseTemplate from "../../../../brand/templates/release-notes.md?raw";
import docsPageTemplate from "../../../../brand/templates/docs-page.md?raw";

import faviconSvgUrl from "../../../../brand/exports/parent/favicon.svg?url";
import faviconIcoUrl from "../../../../brand/exports/parent/favicon.ico?url";
import favicon16Url from "../../../../brand/exports/parent/favicon-16.png?url";
import favicon32Url from "../../../../brand/exports/parent/favicon-32.png?url";
import favicon48Url from "../../../../brand/exports/parent/favicon-48.png?url";
import appleTouchUrl from "../../../../brand/exports/parent/apple-touch-icon.png?url";
import icon192Url from "../../../../brand/exports/parent/icon-192.png?url";
import icon512Url from "../../../../brand/exports/parent/icon-512.png?url";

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

function downloadTextFile(
  filename: string,
  content: string,
  mime = "text/plain;charset=utf-8",
) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function DownloadTextButton({
  filename,
  content,
  mime,
  label = "Download",
}: {
  filename: string;
  content: string;
  mime?: string;
  label?: string;
}) {
  return (
    <Button size="sm" onClick={() => downloadTextFile(filename, content, mime)}>
      <Download />
      {label}
    </Button>
  );
}

function DownloadLink({
  href,
  filename,
  children,
}: {
  href: string;
  filename: string;
  children: string;
}) {
  return (
    <a
      className="kt-btn kt-secondary brand-download"
      href={href}
      download={filename}
    >
      <Download />
      {children}
    </a>
  );
}

function CopyButton({
  value,
  label = "Copy",
}: {
  value: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      /* Clipboard may be restricted on file URLs. */
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <Button size="sm" variant="ghost" onClick={copy}>
      {copied ? <Check /> : <Copy />}
      {copied ? "Copied" : label}
    </Button>
  );
}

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
        <Text variant="muted">
          KasiTek Labs is the parent identity. The genuine stacked-tile mark
          lives in apps/site/src/kasitek.png; product marks keep their own
          geometry and accents, and Runtime, Memory and Execution stay neutral
          wordmarks. Do not redraw or generate replacement marks.
        </Text>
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

      <section className="stack-tight">
        <h2>Typography &amp; graphic guidance</h2>
        <div className="pair-grid">
          <Card className="stack">
            <div className="row">
              <h2>Typography</h2>
              <Badge>Geist · Geist Mono</Badge>
            </div>
            <div className="brand-type-sample">
              <p className="kt-content brand-type-heading">
                Clear outcomes, quietly stated.
              </p>
              <p className="kt-ui">
                Interface 14 · navigation, controls, labels and tables.
              </p>
              <p className="kt-code">$ content 15 · code 13 · 11 px floor</p>
            </div>
            <ul className="plain-list">
              <li>
                Use Geist for interface and content; reserve Geist Mono for
                code, commands and version strings.
              </li>
              <li>
                Use relative sizes, sentence-case headings and tight tracking
                only on large headings. Preserve zoom and the 11 px floor.
              </li>
              <li>
                Avoid all-caps paragraphs, stretched type and text baked into
                images when real text is possible.
              </li>
            </ul>
          </Card>
          <Card className="stack">
            <div className="row">
              <h2>Graphic system</h2>
              <Badge>Existing tokens</Badge>
            </div>
            <div className="brand-swatch-row">
              {[
                ["Teal", "#006f5b", "#47d5b2"],
                ["Nexus", "#7032BC", "#AE68FA"],
                ["Spectra", "#5A6400", "#E9FA37"],
                ["Ripple", "#C32E12", "#FF492A"],
                ["Vessel", "#246448", "#BCE8C9"],
              ].map(([name, light, dark]) => (
                <span className="brand-swatch" key={name}>
                  <i
                    aria-hidden
                    style={{ background: `light-dark(${light}, ${dark})` }}
                  />
                  {name}
                </span>
              ))}
            </div>
            <ul className="plain-list">
              <li>
                Keep clear space of half the mark width; minimum 16 px in
                navigation and tables. Never add glows, gradients, outlines or
                status recolouring.
              </li>
              <li>
                Use the matched light/dark hex or monochrome variant; do not
                crop, rotate or rearrange product geometry.
              </li>
              <li>
                Keep layouts calm and left-aligned with 1 px borders, restrained
                radii and one primary action per view.
              </li>
            </ul>
          </Card>
        </div>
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
          <li>
            Full guidelines, provenance and approval status live in the Brand
            kit docs on Assets &amp; downloads. No owner approval is recorded in
            this checkout.
          </li>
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

const brandDocs = [
  {
    id: "handbook",
    title: "Brand kit handbook",
    filename: "kasiTek-brand-README.md",
    summary: "Contents, quick start and current limitations.",
    body: brandHandbook,
  },
  {
    id: "inventory",
    title: "Asset inventory",
    filename: "kasiTek-brand-INVENTORY.md",
    summary: "Marks, favicons, social exports, templates and status.",
    body: brandInventory,
  },
  {
    id: "provenance",
    title: "Provenance & notices",
    filename: "kasiTek-brand-PROVENANCE.md",
    summary: "Repository masters, third-party notices and explicit non-claims.",
    body: brandProvenance,
  },
  {
    id: "guidelines",
    title: "Identity, typography & graphics",
    filename: "kasiTek-brand-GUIDELINES.md",
    summary: "Parent/product family, type roles and graphic rules.",
    body: brandGuidelines,
  },
  {
    id: "usage",
    title: "Usage & approval guidance",
    filename: "kasiTek-brand-USAGE.md",
    summary: "Scope, approval workflow and review checklist.",
    body: brandUsage,
  },
  {
    id: "versioning",
    title: "Versioning & releases",
    filename: "kasiTek-brand-VERSIONING.md",
    summary: "Version model, reproducible exports and release checklist.",
    body: brandVersioning,
  },
  {
    id: "approvals",
    title: "Approval register",
    filename: "kasiTek-brand-APPROVALS.md",
    summary: "Pending status; no approvals recorded.",
    body: brandApprovals,
  },
];

const parentInventory = [
  {
    name: "Parent mark",
    detail: "kasitek.png · 500 × 500 RGBA master",
    status: "Existing master",
  },
  {
    name: "Product marks",
    detail: "Nexus, Spectra, Ripple, Vessel · 4 surfaces each",
    status: "Existing geometry",
  },
  {
    name: "Favicons",
    detail: "SVG, ICO (16/32/48), PNG 16/32/48/180/192/512",
    status: "Generated",
  },
  {
    name: "Social previews",
    detail: "5 repositories · dark & light 1280 × 640 SVG",
    status: "Generated",
  },
  {
    name: "Templates",
    detail: "9 categories · Markdown & HTML with placeholders",
    status: "Alpha templates",
  },
];

const parentFavicons = [
  { url: favicon16Url, file: "favicon-16.png", label: "16 px PNG" },
  { url: favicon32Url, file: "favicon-32.png", label: "32 px PNG" },
  { url: favicon48Url, file: "favicon-48.png", label: "48 px PNG" },
  { url: faviconSvgUrl, file: "favicon.svg", label: "SVG favicon" },
  { url: faviconIcoUrl, file: "favicon.ico", label: "ICO (16/32/48)" },
  {
    url: appleTouchUrl,
    file: "apple-touch-icon.png",
    label: "Apple touch 180",
  },
  { url: icon192Url, file: "icon-192.png", label: "Icon 192" },
  { url: icon512Url, file: "icon-512.png", label: "Icon 512" },
];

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
        Masters remain in @kasitek-labs/design and apps/site/src. Generated
        exports, provenance and approval records live in brand/; no owner
        approval is recorded in this checkout.
      </Callout>

      <section className="stack-tight">
        <div className="row">
          <h2>Parent favicons &amp; app icons</h2>
          <Badge>Reproducible exports</Badge>
        </div>
        <Card className="stack">
          <div className="row start brand-favicon-row">
            <span className="brand-favicon-preview tile-dark">
              <img
                src={logo}
                alt="KasiTek Labs icon on dark"
                width={32}
                height={32}
              />
            </span>
            <span className="brand-favicon-preview tile-light">
              <img
                src={logo}
                alt="KasiTek Labs icon on light"
                width={32}
                height={32}
              />
            </span>
            <Text variant="muted">
              Resampled from the genuine 500 × 500 parent PNG by
              brand/export.mjs; SVG favicon keeps the original pixels.
            </Text>
          </div>
          <div className="row start brand-download-grid">
            {parentFavicons.map((item) => (
              <DownloadLink
                key={item.file}
                href={item.url}
                filename={item.file}
              >
                {item.label}
              </DownloadLink>
            ))}
          </div>
        </Card>
      </section>

      <section className="stack-tight">
        <h2>Asset inventory &amp; release status</h2>
        <div className="pair-grid">
          <Card className="stack">
            <div className="row">
              <h2>Inventory</h2>
              <Badge tone="neutral">0.1.0-alpha.0</Badge>
            </div>
            <div className="brand-inventory-list">
              {parentInventory.map((item) => (
                <div className="brand-inventory-row" key={item.name}>
                  <div className="stack-xs brand-inventory-copy">
                    <strong>{item.name}</strong>
                    <Text variant="muted">{item.detail}</Text>
                  </div>
                  <Badge>{item.status}</Badge>
                </div>
              ))}
            </div>
          </Card>
          <Card className="stack">
            <div className="row">
              <h2>Approval &amp; versioning</h2>
              <Badge tone="warning">Pending</Badge>
            </div>
            <Callout tone="warning">
              No brand-owner approval or licence claim is recorded. Record
              decisions in the approval register before external publishing;
              registry publication, deployment and product repo changes need
              separate release approval.
            </Callout>
            <ul className="plain-list">
              <li>
                Regenerate with{" "}
                <Text variant="code">node brand/export.mjs</Text>; manifest
                schema 1 records source and file SHA-256 hashes without
                timestamps.
              </li>
              <li>
                Product marks come from @kasitek-labs/design/brand; parent PNG
                and product geometry are existing repository masters.
              </li>
              <li>
                Patch copy/typos, minor additive assets, major geometry/colour
                or filename changes — see Versioning &amp; releases.
              </li>
            </ul>
          </Card>
        </div>
      </section>

      <section className="stack-tight">
        <div className="row">
          <h2>Brand docs, usage &amp; provenance</h2>
          <Text variant="muted">Markdown downloads</Text>
        </div>
        <Card className="stack">
          <div className="brand-doc-list">
            {brandDocs.map((doc) => (
              <div className="brand-doc-row" key={doc.id}>
                <div className="stack-xs">
                  <strong>{doc.title}</strong>
                  <Text variant="muted">{doc.summary}</Text>
                  <Text variant="code" className="kt-muted">
                    {doc.filename}
                  </Text>
                </div>
                <div className="row start action-group">
                  <DownloadTextButton
                    filename={doc.filename}
                    content={doc.body}
                    mime="text/markdown;charset=utf-8"
                  />
                  <CopyButton value={doc.body} label="Copy doc" />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </section>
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

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function buildSocialSvg(
  repo: TemplateKey,
  item: (typeof repoTemplates)[TemplateKey],
  theme: "dark" | "light",
) {
  const dark = theme === "dark";
  const bg = dark ? "#141416" : "#ffffff";
  const ink = dark ? "#f2f2f4" : "#202228";
  const muted = dark ? "#aaaab4" : "#616773";
  const border = dark ? "#35353a" : "#d3d6db";
  const accent = dark ? item.accent : item.lightAccent;
  const command = `$ ${item.cmd}`;
  const pillWidth = Math.ceil(48 + command.length * 14.4);
  const markHref = item.product
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(productMarkSvg(item.product, theme))}`
    : logo;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="640" viewBox="0 0 1280 640" role="img" aria-label="${escapeXml(`${item.pkg} (${repo}) social preview (${theme})`)}"><title>${escapeXml(item.pkg)}</title><rect x="1" y="1" width="1278" height="638" rx="24" fill="${bg}" stroke="${border}" stroke-width="2"/><image x="80" y="72" width="48" height="48" href="${escapeXml(markHref)}"/><text x="146" y="104" fill="${muted}" font-family="Geist Mono, ui-monospace, monospace" font-size="28">${escapeXml(item.pkg)}</text><rect x="${1200 - pillWidth}" y="72" width="${pillWidth}" height="44" rx="22" fill="none" stroke="${accent}" stroke-width="1.5"/><text x="${1200 - pillWidth / 2}" y="101" text-anchor="middle" fill="${accent}" font-family="Geist Mono, ui-monospace, monospace" font-size="20">1280 × 640</text><text x="80" y="320" fill="${ink}" font-family="Geist, system-ui, sans-serif" font-size="52" font-weight="600" letter-spacing="-1.8">${escapeXml(item.title)}</text><rect x="80" y="408" width="${pillWidth}" height="72" rx="12" fill="${accent}" fill-opacity="0.12"/><text x="112" y="454" fill="${ink}" font-family="Geist Mono, ui-monospace, monospace" font-size="24">${escapeXml(command)}</text><text x="1200" y="582" text-anchor="end" fill="${muted}" font-family="Geist, system-ui, sans-serif" font-size="22" font-weight="500">KasiTek Labs</text></svg>\n`;
}

interface BandTemplate {
  key: string;
  label: string;
  title: string;
  filename: string;
  format: "Markdown" | "HTML";
  description: string;
  body: string;
  usesMark?: boolean;
}

const bandTemplates: BandTemplate[] = [
  {
    key: "readme",
    label: "README",
    title: "Repository README template",
    filename: "README-template.md",
    format: "Markdown",
    description:
      "Outcome-first repository README with social preview, quick start, security note and no implied licence.",
    body: readmeTemplate,
  },
  {
    key: "social",
    label: "Social",
    title: "Social preview & launch copy",
    filename: "social-copy.md",
    format: "Markdown",
    description:
      "1280 × 640 card guidance, alt text, long and short launch post skeletons.",
    body: socialCopyTemplate,
  },
  {
    key: "demo",
    label: "Demo",
    title: "10–20 second demo script",
    filename: "demo-script.md",
    format: "Markdown",
    description:
      "Recording checklist and storyboard with synthetic-fixture and hosted/local rules.",
    body: demoScriptTemplate,
  },
  {
    key: "marketing",
    label: "Marketing",
    title: "Marketing one-pager",
    filename: "marketing-one-pager.md",
    format: "Markdown",
    description:
      "Hero, audience, capability proof table, product family and CTA placeholders.",
    body: marketingTemplate,
  },
  {
    key: "email",
    label: "Email",
    title: "Email announcement",
    filename: "email-announcement.html",
    format: "HTML",
    description:
      "Responsive inline-styled announcement with preheader, genuine mark placeholder and plain fallback.",
    body: emailTemplate,
    usesMark: true,
  },
  {
    key: "presentation",
    label: "Presentation",
    title: "Presentation deck",
    filename: "presentation.html",
    format: "HTML",
    description:
      "Self-contained six-slide deck with keyboard navigation, focus styles and print layout.",
    body: presentationTemplate,
    usesMark: true,
  },
  {
    key: "onboarding",
    label: "Onboarding",
    title: "Onboarding checklist",
    filename: "onboarding-checklist.md",
    format: "Markdown",
    description:
      "Team induction and customer workspace onboarding steps with accessibility checks.",
    body: onboardingTemplate,
  },
  {
    key: "release",
    label: "Release",
    title: "Release notes",
    filename: "release-notes.md",
    format: "Markdown",
    description:
      "Highlights, breaking changes, upgrade, verification and known-issues template.",
    body: releaseTemplate,
  },
  {
    key: "docs",
    label: "Docs",
    title: "Documentation page",
    filename: "docs-page.md",
    format: "Markdown",
    description:
      "Task-led docs skeleton with prerequisites, steps, options, accessibility and troubleshooting.",
    body: docsPageTemplate,
  },
];

function resolveTemplate(entry: BandTemplate) {
  return entry.usesMark
    ? entry.body.replaceAll("{{MARK_DATA_URI}}", logo)
    : entry.body;
}

export function BrandTemplatesPage() {
  const [repo, setRepo] = useState<TemplateKey>("evals");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [category, setCategory] = useState(bandTemplates[0].key);
  const item = repoTemplates[repo];
  const template =
    bandTemplates.find((entry) => entry.key === category) ?? bandTemplates[0];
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

      <div className="row start brand-template-actions">
        <DownloadTextButton
          filename={`${repo}-README.md`}
          content={`${readme}\n`}
          label="Download repo README"
        />
        <DownloadTextButton
          filename={`${repo}-social-${theme}.svg`}
          content={buildSocialSvg(repo, item, theme)}
          mime="image/svg+xml;charset=utf-8"
          label="Download social SVG"
        />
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

      <section className="stack-tight">
        <div className="row">
          <h2>Brand template library</h2>
          <Text variant="muted">
            Replace placeholders; check facts and approvals before publishing
          </Text>
        </div>
        <div
          className="row start filter-bar"
          role="group"
          aria-label="Template category"
        >
          {bandTemplates.map((entry) => (
            <Button
              key={entry.key}
              size="sm"
              variant={category === entry.key ? "primary" : "secondary"}
              aria-pressed={category === entry.key}
              onClick={() => setCategory(entry.key)}
            >
              {entry.label}
            </Button>
          ))}
        </div>
        <Card className="stack">
          <div className="row">
            <div className="stack-xs">
              <h2>{template.title}</h2>
              <Text variant="muted">{template.description}</Text>
            </div>
            <div className="row start action-group">
              <Badge>{template.format}</Badge>
              <Text variant="code" className="kt-muted">
                {template.filename}
              </Text>
            </div>
          </div>
          <pre className="brand-template-preview">
            <Text variant="code">{template.body}</Text>
          </pre>
          {template.usesMark && (
            <Text variant="muted">
              Download replaces {"{{MARK_DATA_URI}}"} with the hub's genuine
              parent mark.
            </Text>
          )}
          <div className="row start action-group">
            <DownloadTextButton
              filename={template.filename}
              content={resolveTemplate(template)}
              mime={
                template.format === "HTML"
                  ? "text/html;charset=utf-8"
                  : "text/markdown;charset=utf-8"
              }
              label="Download template"
            />
            <CopyButton value={template.body} label="Copy template" />
          </div>
        </Card>
      </section>

      <Card className="stack">
        <div className="row">
          <h2>Brand docs &amp; governance</h2>
          <Badge tone="warning">Approval pending</Badge>
        </div>
        <Text variant="muted">
          Brand handbook, asset inventory, provenance, usage/approval guidance
          and versioning are downloadable on Assets &amp; downloads. No owner
          approval or licence claim is recorded in this checkout.
        </Text>
      </Card>
    </div>
  );
}

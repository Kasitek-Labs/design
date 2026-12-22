import { layoutSpecs } from "./layout";
import { fieldsSpecs } from "./fields";
import { advancedTableSpecs } from "./advancedTable";
import { analyticsSpecs } from "./analytics";
import { resourcesSpecs } from "./resources";
import { TemplatesPage } from "./pages/Templates";
import { conversationSpecs } from "./conversation";
import { chartsSpecs } from "./charts";
import { shellSpecs } from "./shell";
import { editorSpecs } from "./editor";
import { navigationSpecs } from "./navigation";
import { controlsSpecs } from "./controls";
import { datetimeSpecs } from "./datetime";
import type { ReactNode } from "react";
import type { Appearance } from "@kasitek-labs/design";
import {
  BookOpen,
  Boxes,
  CalendarDays,
  Compass,
  FileText,
  FolderKanban,
  LayoutGrid,
  LayoutTemplate,
  MessageSquare,
  Palette,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Table2,
  Type,
  Layers,
  type LucideIcon,
} from "@kasitek-labs/design/icons";
import { ComponentPageLayout, type ComponentSpec } from "./components/DocParts";
import {
  BrandMarkDemo,
  ButtonsDemo,
  ChatDemo,
  FeedbackDemo,
  FormsDemo,
  ModalDemo,
  ProjectsDemo,
  SurfaceDemo,
} from "./examples";
import { ComponentsIndexPage, previews } from "./pages/Gallery";
import { OverviewPage } from "./pages/Overview";
import {
  BrandAssetsPage,
  BrandIdentityPage,
  BrandTemplatesPage,
  BrandWritingPage,
} from "./pages/BrandPages";
import {
  CustomisationPage,
  GovernancePage,
  PrinciplesPage,
  ResponsivePage,
} from "./pages/StandardsPages";
import {
  AppearancePage,
  ColoursPage,
  IconsPage,
  TypographyPage,
} from "./pages/FoundationsPages";
import { GettingStartedPage, PlaygroundPage } from "./pages/PatternsPages";

import { integrationsSpecs } from "./integrations";
export const componentRegistry: ComponentSpec[] = [
  {
    id: "button",
    previews: previews.button,
    title: "Button & IconButton",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary: "Action triggers with loading and disabled states.",
    demo: ButtonsDemo,
    props: [
      {
        name: "variant",
        type: "'primary' | 'secondary' | 'ghost' | 'danger'",
        defaultValue: "'secondary'",
        notes: "Visual emphasis",
      },
      {
        name: "size",
        type: "'sm' | 'md' | 'lg'",
        defaultValue: "'md'",
        notes: "Scales with --kt-ui",
      },
      {
        name: "loading",
        type: "boolean",
        defaultValue: "false",
        notes: "Disables and sets aria-busy",
      },
      {
        name: "label",
        type: "string",
        defaultValue: "—",
        notes: "Required accessible name for IconButton",
      },
    ],
    accessibility: [
      "IconButton maps label to both aria-label and title.",
      "Loading keeps the button disabled and announces aria-busy='true'.",
      "Visible 2px focus ring respects accent contrast.",
    ],
    code: `import { Button, IconButton } from '@kasitek-labs/design'
import { Plus } from '@kasitek-labs/design/icons'

<Button variant="primary">Save</Button>
<IconButton label="Add item"><Plus /></IconButton>`,
  },
  {
    id: "feedback",
    previews: previews.feedback,
    title: "Badge & Callout",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary: "Status indicators and inline notices.",
    demo: FeedbackDemo,
    props: [
      {
        name: "tone",
        type: "'neutral' | 'success' | 'warning' | 'danger' | 'info'",
        defaultValue: "'neutral' / 'info'",
        notes: "Semantic hue independent of accent",
      },
      {
        name: "role",
        type: "string",
        defaultValue: "—",
        notes: "Use 'status' or 'alert' for dynamic notices",
      },
    ],
    accessibility: [
      "Semantic status hues remain fixed across tenant themes.",
      "Badges clamp to the 11px minimum legibility floor.",
    ],
    code: `import { Badge, Callout } from '@kasitek-labs/design'

<Badge tone="success">Live</Badge>
<Callout tone="warning" role="status">Rate limit approaching.</Callout>`,
  },
  {
    id: "surface",
    previews: previews.surface,
    title: "Card & Text",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary: "Scoped surface containers and role-based type.",
    demo: SurfaceDemo,
    props: [
      {
        name: "variant",
        type: "'ui' | 'content' | 'code' | 'muted'",
        defaultValue: "'ui'",
        notes: "Follows independent size preferences",
      },
      {
        name: "className",
        type: "string",
        defaultValue: "—",
        notes: "Composed alongside .kt-card / .kt-text",
      },
    ],
    accessibility: [
      "Content and code text scale separately from chrome.",
      "High-contrast ink pairs adapt via light-dark().",
    ],
    code: `import { Card, Text } from '@kasitek-labs/design'

<Card>
  <Text variant="content">Reading text adapts independently.</Text>
</Card>`,
  },
  {
    id: "forms",
    previews: previews.forms,
    title: "Forms & PasswordField",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary: "Inputs, validation wiring, switches and password reveal.",
    demo: FormsDemo,
    props: [
      {
        name: "label",
        type: "string",
        defaultValue: "—",
        notes: "Associated via htmlFor / id",
      },
      {
        name: "error",
        type: "string",
        defaultValue: "—",
        notes: "Sets aria-invalid and role='alert' note",
      },
      {
        name: "hint",
        type: "string",
        defaultValue: "—",
        notes: "Linked via aria-describedby",
      },
      {
        name: "disabled",
        type: "boolean",
        defaultValue: "false",
        notes: "Preserves legible disabled styling",
      },
    ],
    accessibility: [
      "Errors automatically wire aria-invalid and aria-describedby.",
      "PasswordField toggle exposes aria-controls and dynamic label.",
      "Switch supports Space and click toggling with forced-colors fallback.",
    ],
    code: `import { TextField, PasswordField, Switch } from '@kasitek-labs/design'

<TextField type="email" label="Email" required error={error} />
<PasswordField label="Password" />
<Switch label="Send welcome message" defaultChecked />`,
  },
  {
    id: "modal",
    previews: previews.modal,
    title: "Modal",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design",
    summary: "Native top-layer dialog with focus restoration.",
    demo: ModalDemo,
    props: [
      {
        name: "open",
        type: "boolean",
        defaultValue: "—",
        notes: "Opens native <dialog> via showModal()",
      },
      {
        name: "title",
        type: "string",
        defaultValue: "—",
        notes: "Bound via aria-labelledby",
      },
      {
        name: "onClose",
        type: "() => void",
        defaultValue: "—",
        notes: "Invoked on Escape, close or backdrop",
      },
      {
        name: "footer",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Optional footer action row",
      },
    ],
    accessibility: [
      "Native top layer keeps background inert and preserves CSS tokens.",
      "Supports [data-autofocus] and restores trigger focus on close.",
      "Scrolls safely within 90dvh at 200% zoom.",
    ],
    code: `import { Modal, Button } from '@kasitek-labs/design'

<Modal open={open} title="New project" onClose={() => setOpen(false)}>
  <Button variant="primary" onClick={() => setOpen(false)}>Done</Button>
</Modal>`,
  },
  {
    id: "table",
    previews: previews.table,
    title: "DataTable",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/table",
    summary: "Controlled sorting inside an accessible scroll region.",
    demo: () => <ProjectsDemo search />,
    props: [
      {
        name: "label",
        type: "string",
        defaultValue: "—",
        notes: "Applied to both region and table",
      },
      {
        name: "rows",
        type: "readonly Row[]",
        defaultValue: "—",
        notes: "Consumer supplies filtered/sorted data",
      },
      {
        name: "columns",
        type: "readonly Column<Row>[]",
        defaultValue: "—",
        notes: "Column config with optional sortable",
      },
      {
        name: "sort / onSort",
        type: "Sort / callback",
        defaultValue: "—",
        notes: "Drives aria-sort and direction icon",
      },
    ],
    accessibility: [
      "Wrapped in a focusable role='region' so wide tables scroll cleanly.",
      "Sortable headers expose aria-sort='ascending' | 'descending'.",
    ],
    code: `import { DataTable } from '@kasitek-labs/design/table'

<DataTable
  label="Products"
  rows={rows}
  rowKey={(row) => row.id}
  columns={[{ key: 'name', label: 'Name', sortable: true, cell: (r) => r.name }]}
/>`,
  },
  {
    id: "chat",
    previews: previews.chat,
    title: "ChatComposer",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/chat",
    summary: "Auto-growing message composer with streaming stop.",
    demo: ChatDemo,
    props: [
      {
        name: "value / onChange",
        type: "string / callback",
        defaultValue: "—",
        notes: "Controlled draft text",
      },
      {
        name: "onSend",
        type: "(message: string) => void",
        defaultValue: "—",
        notes: "Fired on Enter or button click",
      },
      {
        name: "streaming",
        type: "boolean",
        defaultValue: "false",
        notes: "Swaps Send for Stop and preserves Enter newline",
      },
      {
        name: "tools",
        type: "ReactNode",
        defaultValue: "—",
        notes: "Optional slot for model/tool controls",
      },
    ],
    accessibility: [
      "Respects IME composition before treating Enter as send.",
      "Auto-resizes cleanly as text wraps or font size increases.",
    ],
    code: `import { ChatComposer } from '@kasitek-labs/design/chat'

<ChatComposer
  value={draft}
  onChange={setDraft}
  onSend={send}
  streaming={busy}
  onStop={stop}
/>`,
  },
  {
    id: "brand",
    previews: previews.brand,
    title: "ProductMark",
    group: "Components",
    status: "Implemented",
    exportPath: "@kasitek-labs/design/brand",
    summary: "Surface-aware SVG marks and export helpers.",
    demo: BrandMarkDemo,
    props: [
      {
        name: "product",
        type: "'nexus' | 'spectra' | 'ripple' | 'vessel'",
        defaultValue: "—",
        notes: "Selects official brand geometry",
      },
      {
        name: "size",
        type: "number",
        defaultValue: "20",
        notes: "Rendered width & height in px",
      },
      {
        name: "surface",
        type: "'auto' | 'dark' | 'light' | 'mono'",
        defaultValue: "'auto'",
        notes: "Uses light-dark() or static hex / currentColor",
      },
    ],
    accessibility: [
      "SVG exposes role='img' and the product's aria-label.",
      "Use productMarkSvg() for standalone downloads with static fills.",
    ],
    code: `import { ProductMark, productMarkSvg } from '@kasitek-labs/design/brand'

<ProductMark product="nexus" size={24} surface="auto" />
const svg = productMarkSvg('nexus', 'dark')`,
  },
  ...controlsSpecs,
  ...datetimeSpecs,
  ...fieldsSpecs,
  ...layoutSpecs,
  ...advancedTableSpecs,
  ...analyticsSpecs,
  ...resourcesSpecs,
  ...navigationSpecs,
  ...editorSpecs,
  ...shellSpecs,
  ...chartsSpecs,
  ...conversationSpecs,
  ...integrationsSpecs,
];

export interface HubPage {
  id: string;
  group: string;
  title: string;
  icon: LucideIcon;
  keywords?: string;
  render: (ctx: {
    prefs: Appearance;
    setPrefs: (next: Appearance) => void;
    resetTo: Appearance;
  }) => ReactNode;
}

export const navPages: HubPage[] = [
  {
    id: "overview",
    group: "Overview",
    title: "Hub overview",
    icon: LayoutGrid,
    keywords: "roadmap tracker plan issues phases",
    render: () => <OverviewPage />,
  },
  {
    id: "brand/identity",
    group: "Brand",
    title: "Identity & marks",
    icon: Sparkles,
    keywords: "logo nexus spectra ripple vessel runtime memory execution",
    render: () => <BrandIdentityPage />,
  },
  {
    id: "brand/assets",
    group: "Brand",
    title: "Assets & downloads",
    icon: Layers,
    keywords: "svg png download copy master favicon",
    render: () => <BrandAssetsPage />,
  },
  {
    id: "brand/writing",
    group: "Brand",
    title: "Voice & writing",
    icon: FileText,
    keywords: "copy glossary tone quiet ui before after",
    render: () => <BrandWritingPage />,
  },
  {
    id: "brand/templates",
    group: "Brand",
    title: "Templates",
    icon: LayoutTemplate,
    keywords: "readme social preview 1280 640 github demo",
    render: () => <BrandTemplatesPage />,
  },
  {
    id: "standards/principles",
    group: "Standards",
    title: "Principles & rubric",
    icon: Scale,
    keywords: "clarity precision restraint review checklist",
    render: () => <PrinciplesPage />,
  },
  {
    id: "standards/customisation",
    group: "Standards",
    title: "Customisation policy",
    icon: ShieldCheck,
    keywords: "required configurable product tenant white label",
    render: () => <CustomisationPage />,
  },
  {
    id: "standards/responsive",
    group: "Standards",
    title: "Responsive & motion",
    icon: Smartphone,
    keywords: "breakpoints 320 zoom keyboard focus reduced motion",
    render: () => <ResponsivePage />,
  },
  {
    id: "standards/governance",
    group: "Standards",
    title: "AI rules & governance",
    icon: BookOpen,
    keywords: "agent instructions private hosting checks versioning",
    render: () => <GovernancePage />,
  },
  {
    id: "foundations/appearance",
    group: "Foundations",
    title: "Appearance",
    icon: SlidersHorizontal,
    keywords: "theme dark light system density text size",
    render: ({ prefs, setPrefs, resetTo }) => (
      <AppearancePage prefs={prefs} setPrefs={setPrefs} resetTo={resetTo} />
    ),
  },
  {
    id: "foundations/colours",
    group: "Foundations",
    title: "Colours & accents",
    icon: Palette,
    keywords: "tokens palette semantic surface border",
    render: ({ prefs, setPrefs }) => (
      <ColoursPage prefs={prefs} setPrefs={setPrefs} />
    ),
  },
  {
    id: "foundations/typography",
    group: "Foundations",
    title: "Typography & density",
    icon: Type,
    keywords: "geist font scale floor 11px spacing",
    render: ({ prefs }) => <TypographyPage prefs={prefs} />,
  },
  {
    id: "foundations/icons",
    group: "Foundations",
    title: "Icons",
    icon: Compass,
    keywords: "lucide stroke import search",
    render: () => <IconsPage />,
  },
  {
    id: "components",
    group: "Components",
    title: "All components",
    icon: Boxes,
    keywords: "registry index status implemented planned",
    render: () => <ComponentsIndexPage components={componentRegistry} />,
  },
  ...componentRegistry.map((entry): HubPage => ({
    id: `components/${entry.id}`,
    group: "Components",
    title: entry.title,
    icon:
      entry.id === "table"
        ? Table2
        : entry.id === "chat"
          ? MessageSquare
          : entry.id === "forms"
            ? Type
            : entry.id === "brand"
              ? Sparkles
              : entry.id === "calendar" ||
                  entry.id === "date-picker" ||
                  entry.id === "date-range-picker"
                ? CalendarDays
                : Layers,
    keywords: `${entry.exportPath} ${entry.summary} ${entry.previews.map((item) => item.name + " " + (item.keywords ?? "")).join(" ")}`,
    render: ({ prefs }) => <ComponentPageLayout entry={entry} prefs={prefs} />,
  })),
  {
    id: "patterns/templates",
    group: "Patterns & Guide",
    title: "Page templates",
    icon: LayoutTemplate,
    keywords: "auth dashboard analytics chat resources settings templates",
    render: () => <TemplatesPage />,
  },
  {
    id: "patterns/playground",
    group: "Patterns & Guide",
    title: "Product playground",
    icon: FolderKanban,
    keywords: "workspace nexus spectra ripple vessel preset",
    render: ({ prefs, setPrefs }) => (
      <PlaygroundPage prefs={prefs} setPrefs={setPrefs} />
    ),
  },
  {
    id: "guide/getting-started",
    group: "Patterns & Guide",
    title: "Getting started",
    icon: BookOpen,
    keywords: "install quickstart exports rollout hosting design.kasitek.co.za",
    render: () => <GettingStartedPage />,
  },
];

export const legacyHashes: Record<string, string> = {
  appearance: "foundations/appearance",
  actions: "components/button",
  forms: "components/forms",
  table: "components/table",
  chat: "components/chat",
};

export function resolvePage(hash: string): HubPage {
  const clean = hash.replace(/^#\/?/, "");
  const mapped = legacyHashes[clean] ?? clean;
  return navPages.find((page) => page.id === mapped) ?? navPages[0];
}

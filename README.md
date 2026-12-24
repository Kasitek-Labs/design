# KasiTek Design System

Shared brand identity, design standards, themes and accessible components for Nexus, Spectra, Ripple, Vessel and the wider KasiTek family.

**Status** — Early alpha (`0.1.0-alpha.0`), published privately to **GitHub Packages** under the `@kasitek-labs` scope (`alpha` tag, restricted access). The library also builds, packs and installs from a tarball, and the **KasiTek Brand & Design Hub** (`apps/site`) consumes it as a real dependency. The hub is not deployed yet and product repositories have not been migrated.

- [Master implementation plan](IMPLEMENTATION_PLAN.md)
- [Live checklist for all 12 phases](https://github.com/Kasitek-Labs/design/issues/1)

## Workspace

| Path              | Purpose                                                                                                                   |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `packages/design` | The `@kasitek-labs/design` package: source, compiled output, fonts and styles                                             |
| `apps/site`       | Canonical **KasiTek Brand & Design Hub** (`@kasitek-labs/design-site`) importing the built package through public exports |
| `tests`           | Chromium checks for the hub (`tests/site.mjs`) and a clean-room consumer install (`tests/consumer.mjs`)                   |

Requires Node 20.19+ (Vite 7) and npm.

## Brand & Design Hub (`apps/site`)

The hub consolidates everything from the implementation plan in one private-by-default app (`noindex, nofollow` + `public/robots.txt` `Disallow: /`, intended to sit behind KasiTek Identity or Cloudflare Access on `design.kasitek.co.za`):

- **Overview** — internal status, quick links and a filterable 12-phase plan tracker (`#1`–`#39`).
- **Brand** — parent & product mark matrix (`16`, `24`, `48` px on light/dark/mono), downloadable SVG assets, voice & writing guide (Before/After + glossary), and `1280×640` README/social preview templates.
- **Standards** — design principles & interactive review rubric, customisation policy matrix, responsive/interaction standards, AI agent rules and release governance.
- **Foundations** — live appearance controls (independent UI/content/code sizes, density, themes, product accents), colour tokens, Geist typography specimens, and a searchable Lucide icon catalogue.
- **Components & Patterns** — registry-driven component pages (live demos, props tables, accessibility notes, copyable snippets), cross-product playground and getting started / rollout guide.
- **Global chrome** — Quick Find (`Ctrl+K`), global Appearance modal accessible from every route, and light/dark switching persisted in `localStorage`.

Build output defaults to a single offline file (`apps/site/dist/index.html`). Set `VITE_SPLIT=1` for standard multi-asset static hosting.

## Quick start

Install from the private GitHub Packages registry (pin the exact prerelease version; the token needs `read:packages` and the consuming repository needs read access to the package):

```ini
# .npmrc
@kasitek-labs:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
```

```bash
npm install @kasitek-labs/design@0.1.0-alpha.0
```

```tsx
import { DesignProvider, Button, TextField } from "@kasitek-labs/design";
import "@kasitek-labs/design/styles.css";

export function SaveForm() {
  return (
    <DesignProvider
      mode="system"
      accent="nexus"
      uiSize={14}
      contentSize={15}
      codeSize={13}
    >
      <TextField label="Project name" required />
      <Button variant="primary" type="submit">
        Save
      </Button>
    </DesignProvider>
  );
}
```

`DesignProvider` accepts `mode` (`system`, `light`, `dark`), `accent` (`teal`, `nexus`, `spectra`, `ripple`, `vessel`), `density` (`comfortable`, `compact`) and independent `uiSize`, `contentSize` and `codeSize` values. Sizes are converted to `rem`, so browser zoom and a user's root font size are respected. Derived label sizes never drop below 11px.

### Exports

| Entry point                                    | Contents                                                                                                                                                                                                                                                                                                                             |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@kasitek-labs/design`                         | `DesignProvider`, `AppearanceSettings`, `Button`, `IconButton`, `Input`, `Select` (custom top-layer listbox), `NativeSelect` (native escape hatch), `Textarea`, `TextField`, `PasswordField`, `Switch`, `Badge`, `Callout`, `Card`, `Text`, `Modal`, defaults and types                                                              |
| `@kasitek-labs/design` (identity & selection)  | `Avatar`, `AvatarGroup`, `Presence`, `Status`, `Count`, `Checkbox`, `Radio`, `RadioGroup`, `Combobox`                                                                                                                                                                                                                                |
| `@kasitek-labs/design` (dates)                 | `Calendar`, `DatePicker`, `DateRangePicker` with top-layer calendar dialogs, typed entry, presets and keyboard grid navigation                                                                                                                                                                                                       |
| `@kasitek-labs/design` (layout & fields)       | `Page`, `PageHeader`, `Container`, `Stack`, `Grid`, `Panel`, `Heading`, `Divider`, `ButtonGroup`, `SplitButton`, `Accordion`, `SegmentedControl`, `KeyboardShortcut`, `FieldGroup`, `SearchField`, `ValidatedField`, `MultiSelect`, `TagInput`, `NumberInput`, `Slider`, `ColorPicker`, `TimePicker`, `DateTimePicker` and `Stepper` |
| `@kasitek-labs/design` (feedback)              | `Toast`, `ToastRegion`, `useToasts`, `Skeleton`, `Spinner`, `Progress`, `EmptyState`, `ErrorState`, `PermissionDenied`                                                                                                                                                                                                               |
| `@kasitek-labs/design` (navigation & overlays) | `Tabs`, `Breadcrumbs`, `Pagination`, `Popover`, `DropdownMenu`, `Tooltip`, `Drawer`, `ConfirmationDialog`, `CommandPalette`                                                                                                                                                                                                          |
| `@kasitek-labs/design/editor`                  | `Markdown`, `CodeBlock` (with syntax highlighting), `CodeDiff`, `Editor` (Markdown formatting toolbar), `SplitPane`, `TreeView`, `ResourcePicker`, `FileUpload` (progress and cancel) and `formatBytes`. The host handles file transfers; Markdown skips raw HTML and remote images.                                                 |
| `@kasitek-labs/design/shell`                   | `AppShell` (with skip link), `Sidebar`, `WorkspaceSwitcher`, `ProductSwitcher`, `ServerSwitcher`, `AccountMenu`, `SettingsLayout`, `ContextMenu`, `NotificationCentre` (`NotificationCenter` alias), `ApiKeyField`, `OfflineState` and `useKeyboardShortcut`                                                                         |
| `@kasitek-labs/design/charts`                  | `LineChart`, `BarChart`, `MultiSeriesChart`, `Sparkline`, `Metric`, `ChartDataTable`, `Timeline` and `ActivityFeed`                                                                                                                                                                                                                  |
| `@kasitek-labs/design/table`                   | `DataTable` with consumer-controlled sort, search, filters, selection, bulk actions, column visibility, pagination, density, loading/error/partial-failure states and mobile scrolling                                                                                                                                               |
| `@kasitek-labs/design/chat`                    | `ChatComposer`, `ConversationComposer`, `ModelPicker`, `ContextPicker`, `AttachmentChip`, `AttachmentList`, `VoiceInput`, `MessageBubble`, `ToolCall`, `ToolApproval`, `Conversation` (opt-in scroll anchoring), `ExecutionTrace` and `ExecutionLog`                                                                                 |
| `@kasitek-labs/design/brand`                   | `ProductMark` (with `surface`: `auto`, `dark`, `light`, `mono`), `productBrands` and `productMarkSvg`                                                                                                                                                                                                                                |
| `@kasitek-labs/design/integrations`            | `ProviderIcon`, `ToolIcon`, `providerNames`, `toolNames` and offline marks. See [asset notices](packages/design/marks/NOTICE.txt).                                                                                                                                                                                                   |
| `@kasitek-labs/design/icons`                   | Re-exported Lucide icons used across the library and hub                                                                                                                                                                                                                                                                             |
| `@kasitek-labs/design/styles.css`              | Theme tokens, fonts and component styles scoped to `.kt-design` / `.kt-*`                                                                                                                                                                                                                                                            |

The Chat demos simulate voice and streaming locally. The host application supplies model calls, recording, file transfers, tool execution and persistence through callbacks.

## Commands

```bash
npm install
npm run build     # compile the package and the hub site
npm test          # build, then run the hub and consumer suites in Chromium
npm run dev       # build the package and serve the hub with Vite
npm run format    # format sources with Prettier
```

Quality gates live in `scripts/quality` and are available as `npm run quality`, `quality:fixtures`, `quality:package`, `quality:budgets`, `quality:a11y`, `quality:visual`, `quality:skill-fixture`, `quality:catalogue` and `quality:rehearse`. See [docs/quality/README.md](docs/quality/README.md), [docs/themes.md](docs/themes.md) and the reusable [KasiTek design skill](skills/kasitek-design/SKILL.md) ([AGENTS.md](AGENTS.md) for coding agents).

`npm test` runs these suites:

- **Layout and fields** — responsive layout primitives, grouped actions, accordions, segmented controls, advanced inputs, async validation, pickers and multi-step forms.
- **Advanced tables** — search, filters, selection, bulk actions, column visibility, density, client/server pagination and rich loading/error states.
- **Analytics and execution** — multi-series charts with table equivalents, execution trace/log views, streamed responses and opt-in chat scroll anchoring.
- **Resources** — tree views, resource pickers, code diffs, syntax highlighting, Markdown formatting, upload progress, menus, notification centre, API keys, offline states, keyboard shortcuts and skip links.
- **Themes** — portable tokens, high contrast, reduced motion, constrained tenant branding, scoped portals, SSR and CSS-only use.
- **Navigation and shell** — focus management, keyboard navigation, overlays, mobile layouts, controlled switchers and provider inheritance for portaled menus.
- **Editor and charts** — Markdown rendering, JSON validation, file selection, pane resizing, chart data and keyboard interaction.
- **Conversation** — composers, model and context pickers, message editing, branches, approvals and feedback.
- **Controls and dates** — keyboard selection, mixed checkboxes, combobox and select interaction, toasts, loading/recovery states, calendars, date pickers and ranges.
- **Templates, brand kit and adoption** — sixteen interactive page templates (auth, dashboard, settings, chat, resources, analytics, billing, developer settings, onboarding, team management, integrations, monitoring, full-screen chat, system pages, marketing and documentation), template downloads, brand asset exports and synthetic adoption fixtures. Component review evidence lives in [`docs/review`](docs/review).

- **Hub (`tests/site.mjs`)**: every registered route at `1320`, `768`, `640`, `390` and `320` px in both themes; 11px legibility floor; independent type sizes and density; persistence and corrupt-storage fallback; system colour scheme; global Appearance modal and `Ctrl+K` Quick Find; Brand matrix/assets/templates; Standards rubric/policy; Icons search; Product Playground; modal focus, form validation, table sorting, chat streaming/stop and mobile drawer.
- **Consumer (`tests/consumer.mjs`)**: packs `@kasitek-labs/design`, checks tarball contents and `.kt-*` CSS scoping, installs into an empty project outside the workspace, type-checks and builds with Vite, and verifies host CSS isolation, bundled fonts, tokens and component interactions in Chromium.

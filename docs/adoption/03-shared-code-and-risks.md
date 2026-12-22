# #3 — Shared code, duplicate components and migration risks

Read-only audit of `@kasitek-labs/design`, `@kasitek-labs/ui` and the product-local UI code in the
KasiTek checkouts. See [01-interface-inventory.md](01-interface-inventory.md) for checkout
revisions and [verification-log.md](verification-log.md) for the commands behind counts.

## 1. What exists today

### `@kasitek-labs/design` (design repo)

- **Package state:** `packages/design/package.json` is `private: true`, version `0.1.0-alpha.0`,
  ESM, React peer `^18.3.1 || ^19.0.0`; dependencies `lucide-react@0.577.0` and `react-markdown`.
- **Entrypoints:** root exports `DesignProvider`, `AppearanceSettings`, primitives, modal, controls,
  navigation and datetime. Subpaths export `./chat` (ChatComposer + conversation family), `./table`,
  `./editor` (Markdown, CodeBlock, Editor, SplitPane, FileUpload), `./shell` (AppShell, Sidebar,
  WorkspaceSwitcher, ProductSwitcher, ServerSwitcher, AccountMenu, SettingsLayout), `./charts`
  (LineChart, BarChart, Sparkline, Metric, Timeline, ActivityFeed), `./brand`, `./integrations`,
  `./icons` and `./styles.css`.
- **Tokens/isolation:** `styles.css` defines `@font-face` `KTGeist`/`KTMono` and scopes tokens and
  rules to `.kt-design` / `.kt-*`. Accents are `teal`, `nexus`, `spectra`, `ripple`, `vessel`;
  `DesignProvider` writes `data-mode`, `data-accent`, `data-density` and `--kt-ui/content/code`.
  `light-dark()` drives mode-aware colours. Consumer test enforces that every selector starts with
  a `.kt-*` class and that host elements are not styled bare.
- **Brand marks:** `brand.tsx` contains product mark geometry for Nexus/Spectra/Ripple/Vessel with
  light/dark/mono exports; `marks/` holds provider and tool icons plus `NOTICE.txt`.
- **Verification:** 9 Chromium-only suites, including clean-room tarball consumer install, CSS
  scoping, keyboard/pointer behavior, 320px checks and theme/density/size behavior. No automated
  visual snapshot baseline, no Firefox/WebKit coverage, no axe/automated accessibility scan found.

### `@kasitek-labs/ui` (kastek `packages/ui`)

- **Package state:** private, ESM, React peer `^19.2.3`, Tailwind-based CSS (`theme.css`,
  `agent.css`, `assistant.css`). It is not the same contract as `@kasitek-labs/design`.
- **Controls:** button, input, textarea, dialog, alert-dialog, confirmation-provider, sonner,
  skeleton, card, badge, table, tabs, select, dropdown-menu, sheet, avatar, checkbox, switch,
  tooltip, scroll-area, progress, radio-group, appearance, app-switcher, utils, billing-allowance.
- **Product-specific shared features already in it:** `@kasitek-labs/ui/agent` (conversation
  rendering, composer, execution view, subagent modal, scroll, runtime presentation),
  `agent-memory`, `agent-model-picker`.
- **Theme/appearance divergence:** `theme.css` (252 lines) uses `--canvas/--surface/--brand/--ink-*`
  and Tailwind variable aliases; appearance accents are `blue/indigo/violet/cyan/emerald/rose` and
  storage keys are `kasitek-theme`, `kasitek-accent`, `kasitek-density`,
  `kasitek-pref-reduce-motion`, etc. This conflicts with design's product accents
  (`teal/nexus/spectra/ripple/vessel`) and with each product's own storage keys.

### Product-local duplicates (verified counts)

| Product | Local UI location | Count | Notes |
| --- | --- | ---: | --- |
| Vessel (`products/agency/web`) | `src/components/ui/` | 58 files | Full local shadcn/Radix-style implementations (`button.tsx`, `dialog.tsx`, `sidebar.tsx` 727 lines, `chart.tsx` 367 lines using Recharts, etc.). Only `@kasitek-labs/ui/agent*` and `app-switcher` are imported from the shared package. |
| Ripple (`products/growth/web`) | `src/components/ui/` | 26 files | 22 are one-line `export * from "@kasitek-labs/ui/..."`; local implementations remain for `command.tsx`, `interface-icons.tsx`, `motion-reveal.tsx`, `page-header.tsx`. |
| Agents (`products/agents/web`) | `src/components/ui/` | 10 files | 9 are one-line re-exports; `sonner.tsx` wraps shared Toaster for mobile positioning. |
| Admin (`apps/admin-site`) | `src/components/ui/` | 16 files | Local Tailwind controls (`button`, `dialog`, `table`, `form-field`, etc.); only one shared `@kasitek-labs/ui` import in a conversation page. |
| Console (`apps/console`) | inline in `src/console/` | — | Uses `@kasitek-labs/ui` Avatar/Skeleton/Toaster/dialog primitives plus local console-specific screens and `styles.css`. |
| Nexus (`products/cloud/web`) | `src/nexus-ui/` | — | Local `shell.tsx` (705 lines), `primitives.tsx` (285), `controls`/features; hand-written CSS and local `NexusMark`, provider/tool icons. No `@kasitek-labs/ui` or design dependency. |
| Spectra (`products/spectra/web`) | `src/components/` | 8 files | Local `ui.tsx` (164 lines: mark, Brand, StatusPill, RolePill, banners, EmptyState, Loading, Modal, CopyField), `workflow.tsx` (476), run/trajectory/verification components; local `icons.ts` (68 lines, Lucide path subset). No shared UI dependency. |

### Duplicated brand, icon, font and CSS assets

- **Brand marks:** Product SVGs are repeated in `products/cloud/web/public/nexus/svg/*`,
  `products/spectra/web/public/spectra/svg/*`, `products/growth/web/public/ripple/svg/*`,
  `products/agency/web/public/vessel/svg/*` and again under `apps/docs/public/{nexus,ripple,vessel,spectra}/*`.
  Console has its own `apps/console/src/marks/{nexus,ripple,spectra,vessel}.svg` and Kasitek mark.
  Nexus also has inline `NexusMark`; Spectra has inline `SpectraMark`; design has canonical
  `ProductMark`/`productBrands`/`productMarkSvg`. These are five-plus sources for the same marks.
- **Provider/tool icons:** Nexus keeps `src/nexus-ui/provider-icons/` (26 files) and
  `tool-icons/` (24 files) plus `ProviderIcon.tsx`/`ToolIcon.tsx`; design ships equivalent
  `marks/provider-icons/` and `marks/tool-icons/` with `NOTICE.txt`. Vessel/Agents use `react-icons`
  and Hugeicons/Phosphor; Growth uses Hugeicons, `react-icons` and Lucide; Spectra uses a local
  Lucide path subset.
- **Fonts:** Design bundles `geist.woff2`/`geist-mono.woff2` and declares `KTGeist`/`KTMono`.
  Products load `@fontsource` Geist/Geist Mono or `@fontsource-variable` packages; Nexus also
  ships a local `nexus-ui/styles/fonts/geist-latin.woff2`. Bundling design alongside existing fonts
  can duplicate downloads or change font-family resolution if scopes are not isolated.
- **CSS/tokens:** Product CSS is large and independent: Nexus `app.css` 6,053 lines + chat 1,672;
  Spectra `styles.css` 2,804; Ripple `globals.css` 392 + many CSS modules; Vessel `app.css` 678 +
  landing 545; Agents `styles/app.css` 230 + 19 platform CSS files; Labs `globals.css` 5,705;
  Admin `globals.css` 346; Console `styles.css` 129; `@kasitek-labs/ui` `theme.css` 252.
- **Storage/theme keys:** Nexus `kasitek-cloud:theme` and `kasitek-console-theme`; `@kasitek-labs/ui`
  `kasitek-theme`/`kasitek-accent`/`kasitek-density`; design hub `kasitek-design:site:v1`; Vessel
  `src/lib/appearance.ts` storage keys plus tenant inline CSS variables; Console `color-scheme:
  dark` fixed. Theme switching will not be unified by importing design alone.

## 2. Duplicate component and capability matrix

Legend: **D** = `@kasitek-labs/design`; **U** = `@kasitek-labs/ui`; **L** = product-local.
"Gap" means design does not yet provide an equivalent with matching behavior.

| Capability | D | U | Product-local evidence | Migration risk / gap |
| --- | --- | --- | --- | --- |
| Button / IconButton | `Button`, `IconButton` (`primitives.tsx`) | `button` | Nexus `.btn`; Spectra `.btn`; Vessel `ui/button.tsx`; Growth/Agents re-exports; Admin local `button.tsx` | Variant names/sizes differ; CSS specificity and `asChild` behavior must be checked. |
| Text input / field / textarea / password | `Input`, `TextField`, `PasswordField`, `Textarea` | `input`, `textarea` | All products use native inputs with local classes; Nexus/Vessel/Console forms | Design field error/hint semantics need parity mapping; password toggle behavior in Console/Nexus. |
| Select / combobox | `Select` (top-layer listbox), `NativeSelect`, `Combobox` | `select` (Radix) | Spectra native `<select>`; Nexus custom pickers; Vessel Radix Select | Design custom listbox uses top layer; ensure mobile/focus/portal behavior in product roots. |
| Dialog / modal / confirmation | `Modal`, `ConfirmationDialog` | `dialog`, `alert-dialog`, `confirmation-provider` | Spectra `ui.tsx` Modal; Vessel `ui/dialog.tsx`, `confirmation-provider.tsx`; Nexus local dialogs; Console dialogs | U has context provider API; D is controlled component API. Need a product-level adapter; avoid double focus traps/portals. |
| Toast / feedback | `Toast`, `ToastRegion`, `useToasts` | `sonner` | Growth/Vessel/Agents use Sonner; Nexus local toasts; Spectra banners | U/design toast APIs differ; stacking/z-index and `aria-live` behavior need parity tests. |
| Table / DataTable | `DataTable` (sort only, consumer-controlled) | `table` (presentational) | Spectra hand-written `.data-table`; Nexus tables; Vessel `ui/table.tsx`; Admin local table | **Gap:** no pagination, row selection, sticky headers, density prop, virtualisation or column controls in D. Spectra dense lists need this (#15/#27). |
| Tabs / breadcrumbs / pagination | `Tabs`, `Breadcrumbs`, `Pagination` | `tabs` | Nexus subtabs; Spectra tabs; Vessel Radix tabs | URL/state ownership stays in product; focus/keyboard parity required. |
| Navigation / shell / switchers | `AppShell`, `Sidebar`, `WorkspaceSwitcher`, `ProductSwitcher`, `ServerSwitcher`, `AccountMenu`, `SettingsLayout` | `app-switcher` | Nexus local `shell.tsx` (workspace/server/product switcher); Spectra local sidebars; Vessel `agency-shell.tsx`; Console local sidebar; Admin sidebar | D shell is close to Nexus/Spectra needs but API differs from Nexus `AppShell` (`brand`, `server`, `theme`, `toast` props). Product routing/session ownership must remain; `AppSwitcher` has no direct D equivalent (D has ProductSwitcher/WorkspaceSwitcher). |
| Chat / conversation | `ChatComposer`, `ConversationComposer`, `ModelPicker`, `ContextPicker`, `MessageBubble`, `ToolCall`, `ToolApproval`, `Conversation`, `ProviderIcon` | `agent` (`AgentMessage`, `AgentComposer`, `AgentExecutionView`, `AgentSubagentModal`, `AgentConversationScroll`, `agentRuntimePresentation`), `agent-model-picker` | Nexus `AgentChat.tsx` (1,969 lines), Growth/Agents/Vessel use U agent surfaces | **Gap:** design has no `AgentExecutionView`/subagent modal/scroll helper; Nexus persistent chat history, draft/live switch and SSE reconnect are product-specific. U agent module has richer execution semantics; do not duplicate or silently replace it in Vessel/Agents/Ripple. |
| Markdown / code / editor / file upload | `Markdown`, `CodeBlock`, `Editor`, `SplitPane`, `FileUpload` | — (U relies on product) | Nexus `MarkdownContent.tsx` (240 lines) with react-markdown; Spectra trajectory JSON preview; Growth/Agents editors | Design Markdown must match security behavior (raw HTML skipped, safe links/images); compare Nexus `playground-markdown` tests. |
| Charts / metrics / timeline | `LineChart`, `BarChart`, `Sparkline`, `Metric`, `Timeline`, `ActivityFeed` | — | Vessel `ui/chart.tsx` (Recharts); Nexus overview bars/distribution; Spectra stat cards/no charts; Growth analytics | **Gap:** charts are single-series `ChartDatum[]`; no multi-series, paired baseline/candidate comparison, delta/diff chart, or shared tooltip/legend for regression analysis (#17/#27). Vessel's Recharts wrappers need a migration decision. |
| Date/time | `Calendar`, `DatePicker`, `DateRangePicker` | — | Vessel `ui/calendar.tsx` (react-day-picker); Admin/other inputs | Check timezone/locale/format parity and `Date`/string boundaries. |
| Appearance / preferences | `DesignProvider`, `AppearanceSettings` (`mode`, `accent`, `density`, `uiSize/contentSize/codeSize`) | `appearance` (`theme`, `accent`, `density`, `interface`), `AppSwitcher` | Product-specific `appearance.ts` in Vessel; Nexus theme keys; Spectra no theme toggle | **Gap/conflict:** two incompatible accent vocabularies, storage keys and preference lifecycles. Need a documented mapping/preservation policy; do not reset user preferences on pilot switch. |
| Brand marks | `ProductMark`, `productBrands`, `productMarkSvg` | — | Repeated public SVG assets in every product + Console marks + inline NexusMark/SpectraMark | Visual direction #5 not approved; design mark hex values differ from some product CSS accent values. Single source of truth requires #6/#8/#39. |
| Provider/tool icons | `@kasitek-labs/design/integrations` | — | Nexus local provider/tool icons (50 files); Vessel/Agents `react-icons`; Growth Hugeicons | Asset duplication/licensing; map provider/tool names to design marks and keep host-specific logos out of generic icons. |
| Agent memory / billing allowance / app switcher | — | `agent-memory`, `billing-allowance`, `app-switcher` | Nexus MemoryScreen; Vessel agency shell; Growth billing | No D equivalents yet; don't claim full replacement of `@kasitek-labs/ui`. |

## 3. Migration risk register

Severity reflects potential user impact or rollout cost. "Verified" risks are based on source
inspection; "manual" risks need runtime confirmation.

| ID | Risk | Evidence | Severity / likelihood | Mitigation and pilot handling | Rollback implication |
| --- | --- | --- | --- | --- | --- |
| R-01 | **Unapproved visual direction / unstable API.** | README states early alpha and design repo README says current Console colours/Geist are candidates until #5; `IMPLEMENTATION_PLAN.md` requires #5 before visual foundations and #28 before broader adoption. | High / high | Treat #26/#27 as controlled pilots after #5/#25/#28 gates; keep flags off by default; do not advertise stable install. | Revert dependency/imports; previous artifact stays deployable. |
| R-02 | **Package is private/alpha and distribution is unconfirmed.** | `packages/design/package.json`: `"private": true`, `0.1.0-alpha.0`; #7/#11/#24 not closed; only tarball consumer test exists. | High / high | Decide local tarball vs workspace vs registry before pilot; pin exact version/tarball and record integrity; #7/#11 must pass in clean room. | Remove dependency and rebuild; no data impact. |
| R-03 | **Two overlapping shared UI packages.** | `@kasitek-labs/ui` and `@kasitek-labs/design` duplicate controls/appearance; kastek has 0 design references and uses `@kasitek-labs/ui` in Growth/Vessel/Agents/Console/Admin. | High / high | Publish an explicit coexistence/mapping decision in #28/#35; avoid importing both for the same primitive in one screen; plan eventual consolidation or clear ownership boundary (design = presentation, ui = existing agent/business surfaces until migrated). | Keep `@kasitek-labs/ui` untouched; flag off restores old imports. |
| R-04 | **Theme/preference conflicts and reset.** | U accents blue/indigo/violet/cyan/emerald/rose with `kasitek-*` keys; D accents teal/nexus/spectra/ripple/vessel with `.kt-design` `data-*`; Nexus uses `data-theme` + `kasitek-cloud:theme`; Vessel has its own appearance + tenant vars. | High / high | Define a compatibility bridge in pilot: preserve stored mode/accent/density where valid, map unknown accents to documented defaults, keep product theme keys until migration completes, test reload/switch/tenant change. | Flag off restores existing theme bootstrap; user prefs remain in original keys. |
| R-05 | **CSS cascade / Tailwind / z-index / portal regressions.** | D CSS scoped to `.kt-design`/`.kt-*` with top-layer/floating logic (`floating.ts`, `MenuSurface`); products have global Tailwind/base CSS and local overlays; design `DesignProvider` adds a wrapper div. | High / high | Import compiled `styles.css` once; verify host CSS isolation and no bare selectors; test modals/menus/toasts inside product roots and top layer; check layout height/flex/scroll containers. | Remove stylesheet import and wrapper; old CSS still present during flag phase. |
| R-06 | **DataTable capability gap blocks dense analytical screens.** | At inspected HEAD, `packages/design/src/table.tsx` had only `rows`, `columns`, `sort`, `onSort`, `empty`; Spectra has dense `.data-table` lists and needs sorting/filtering/pagination/selection/sticky/detail views. Concurrent working-tree changes (e.g. `advancedTable.tsx`, `table.css`) must be re-checked. | High / high | Complete #15 (or explicitly scope pilot to simple tables and keep local tables for complex ones); add acceptance tests for 250 rows, keyboard, 320px, horizontal scroll containment. | Keep existing table markup for affected screens; no data shape change. |
| R-07 | **Charts gap for regression comparisons.** | At inspected HEAD, `charts.tsx` `ChartDatum {label,value}` was single-series; Spectra has no charts yet and needs baseline/candidate, pass-rate, coverage, latency/cost comparison; Vessel uses Recharts. Concurrent chart working-tree changes must be re-checked. | High / high | Complete #17 with comparison semantics or agree a documented multi-chart composition; don't fake comparison with a single aggregate; include accessible tabular fallback. | Keep existing stat cards/table representation. |
| R-08 | **Chat/execution parity gap.** | D has chat/conversation/tool approval but no `AgentExecutionView`/subagent modal/scroll helper or persistent chat history; U `agent` has these and Vessel/Agents/Ripple already use them. Nexus `AgentChat.tsx` is product-specific (1,969 lines). | High / high | Scope Nexus pilot to transcript/composer/tool approval with product adapters for history/SSE; do not replace U agent surfaces in Vessel/Agents/Ripple without a separate plan; add parity tests for streaming, stop/retry, reconnect, ownership/revoked states, Markdown safety. | Flag off restores current `AgentChat`; backend/persistence untouched. |
| R-09 | **Behavior/test-selector regression.** | Existing product tests assert labels/roles such as `Chat history`, `New chat`, `Publish revision`, `Validation passed · 3 planned trials`, `Resolve run ID for Sample: support replies`, `Sample agent (good)`. Design components may change accessible names/roles. | High / medium | Build behavior parity matrix per fixture workflow; assert user-visible labels/roles, not CSS classes; run old and new suites in parallel during flag period; keep old routes/markup intact for rollback. | Switch flag off; old components still shipped in same artifact. |
| R-10 | **Security/authorization boundary erosion.** | Nexus handles Ory/DPoP pairing with credentials in memory; Spectra direct/managed DPoP and viewer read-only; Vessel tenant host/branding; Console fail-closed OIDC. Design components are presentational and must not fetch/store secrets. | High / medium | Keep data/auth/transport in products; pass sanitized props/callbacks; never put tokens/secrets in fixtures or DOM; rerun pairing/security tests (Nexus `nexus-transport`, pairing browser; Spectra `direct`, `pairing-session`, `https`; Console config tests). | Revert UI; auth/transport code unchanged. |
| R-11 | **Tenant white-label isolation break.** | Vessel `tenant-context.ts` applies arbitrary tenant `primaryColor`/`secondaryColor` to `--accent`/`--sidebar-accent`; design provider has fixed product accents and `.kt-design` tokens. Tenant switching/domain isolation is security-sensitive. | High / medium | In #30, map tenant branding through a narrow, validated layer that preserves contrast/focus/status tokens; test two tenants with overlapping IDs and custom domains; clear caches/selection on scope change; no tenant A branding leaking into tenant B. | Flag off restores existing tenant variable path; no tenant data/schema change. |
| R-12 | **Brand asset/icon/font duplication and licensing.** | Repeated product SVGs in 5+ locations; Nexus 50 local provider/tool icon files vs design marks; multiple icon libraries; design bundles fonts. | Medium / medium | Consolidate only after #6/#8/#39; verify licenses/NOTICE; ensure no duplicate font downloads and no missing marks; compare visual output in both themes. | Keep existing public SVG assets until consolidated; design marks are additive. |
| R-13 | **Bundle size / performance regression.** | Design package has ~19.6k source lines, `lucide-react` + `react-markdown`, bundled fonts; products already have large bundles/CSS; existing Nexus console baseline budgets in agents docs (historical) are strict. | Medium / medium | Use selective subpath imports; avoid importing whole library/root; measure initial JS/CSS gzip, request count and first-usable time before/after per pilot; set budgets in #25. | Remove package/imports and rebuild; compare artifact hashes. |
| R-14 | **Cross-browser/accessibility gaps unverified.** | Design tests are Chromium-only; no automated visual snapshots/axe; products have their own accessibility tests (Spectra `accessibility.spec.ts`, Agents specs). | Medium / high | #25 must add automated a11y/visual/package regression; manually check keyboard, focus return, 200% zoom, 320px, screen-reader names, both themes/densities, text size independence. | No runtime impact from reverting UI. |
| R-15 | **CI/deployment workflow does not cover all pilots.** | `monorepo.yml` lacks cloud/console groups; `deploy-frontends.yml` lacks Nexus/Spectra/Console; `staging-web` watch paths omit them; hosting cutover deferred. | Medium / high | Add pilot build/test job and explicit artifact path for each pilot app before enabling flag; confirm hosting environment approval; do not rely on existing matrix. | Deploy previous artifact / disable flag; no schema migration. |
| R-16 | **Wrong checkout / duplicate snapshot.** | `kastek-marketing-local` is a separate shallow `main` clone with older `apps/evals/web`; `kastek` is on `feat/nexus-persistent-chat`; `agents` UI is retired. | Medium / medium | Record canonical paths and branch in PRs; use `git rev-parse` check; don't edit marketing-local; confirm `main` state before implementation. | Revert branch; no cross-checkout changes. |
| R-17 | **Product-specific feature gaps not covered by design.** | Design has no Memory/agent-memory, billing allowance, app switcher, trajectory/diff/capture wizard, workflow node editor, or provider/tool binding logic; Nexus/Spectra have large feature screens. | Medium / high | Keep pilot scope narrow (shell/chat/approvals/activity for Nexus; shell/dense tables/triage/baseline/charts for Spectra); list deferred screens explicitly in #28; don't claim full migration. | Old screens remain in place behind flag. |
| R-18 | **Fixtures accidentally contain real data/secrets or external calls.** | Historical docs warn no credentials/customer records; product tests use env-gated real services; existing fixture code includes local test secrets and example emails. | Medium / medium | Use only `docs/adoption/fixtures/*.json` synthetic data; validator rejects external URLs/non-test emails/secret patterns; run tests against local fixture servers only; never commit `.env`/tokens. | Delete/ignore fixture changes; no production effect. |

## 4. Rollback and migration constraints

- **No backend/schema changes in any pilot.** All design adoption is frontend-only. Do not change
  APIs, auth, pairing, persistence schemas, tenant data or feature policy semantics as part of a UI
  pilot. Any product behavior change must be separately reviewed.
- **Reversible mechanism:** ship old and new UI in the same artifact behind a documented build-time
  or route-level flag (for example `VITE_*_DESIGN_PILOT=1` or a route-level toggle), default off;
  preserve old routes/components and existing CSS/theme bootstrap until acceptance passes. Rollback
  is flag-off/revert-imports + rebuild/redeploy previous artifact; no data migration.
- **Preference compatibility:** never delete or rewrite existing user theme/accent/density keys
  during pilot. Read legacy keys, map valid values into design appearance, and keep the old key
  untouched so flag-off restores prior UI.
- **Evidence before/after:** capture screenshots and behavior results with synthetic fixtures only,
  in both themes/densities, at 320/390/640/768/1320 widths and 200% zoom, plus keyboard/focus/ARIA
  checks. Record artifact size and console/network cleanliness.
- **Exit criteria:** every fixture workflow passes, existing product suites pass, no external
  network requests/console errors, no secrets in storage/DOM, and rollback has been rehearsed.

## Outstanding manual checks for #3

- [ ] Decide the long-term relationship between `@kasitek-labs/design` and `@kasitek-labs/ui`
      (ownership, deprecation, or coexistence). This is a product/architecture decision, not
      something to infer from code.
- [ ] Confirm visual direction #5 and customisation policy #35 before pilot UI review; compare
      design accents/marks against product current values.
- [ ] Confirm distribution/versioning (#7/#11/#24) and whether pilots consume a local tarball or
      workspace package.
- [ ] Run accessibility tooling (axe or equivalent), Firefox/WebKit smoke checks and visual
      snapshot tooling (#25); none were available in this pass.
- [ ] Validate CSS isolation inside each product's real root layout (Tailwind reset, global body
      styles, portal/overlay stacking, full-height shell).
- [ ] Confirm Vessel tenant color normalization/contrast policy and test with real tenant
      configuration in a non-production environment.
- [ ] Measure bundle size and performance on each product's actual build before/after adoption.
- [ ] Confirm whether `@kasitek-labs/ui/agent` remains the canonical shared execution/chat module
      or is superseded by design chat components.

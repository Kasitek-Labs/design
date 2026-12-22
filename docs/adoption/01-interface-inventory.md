# #2 — Existing interface inventory and active entrypoints

Read-only inventory of the interfaces that could adopt `@kasitek-labs/design`. Counts and paths were
verified in the checkouts listed in [README.md](README.md); see
[verification-log.md](verification-log.md) for commands. No product was built or started in this
pass.

## Active product and consumer surfaces

| Surface | Checkout path | Framework and verified entrypoint | Styling / theme ownership | Data and state ownership | Existing verification and delivery workflow | Status |
| --- | --- | --- | --- | --- | --- | --- |
| **Nexus** (AI agents platform) | `kastek/products/cloud/web` | React 19.2.3, Vite 7, React Router 7. `index.html` → `src/main.tsx` → `CloudProvider` + `CloudApp` (`src/app/CloudApp.tsx`). Shared workspace routes live under `src/nexus-ui/` and are mounted at `/settings/connections/:hostId/workspace/*`. | Hand-written CSS: `src/nexus-ui/styles/app.css` (6,053 lines), `playground-chat.css` (1,672), `src/styles/cloud.css` (640), landing/auth/preview CSS. Root theme attribute `data-theme`; theme key `kasitek-cloud:theme` (`src/app/session.tsx`) and workspace store theme key `kasitek-console-theme` (`src/nexus-ui/store.tsx`). | Cloud API (`@kasitek/cloud-api`) + direct/proxy transport to paired Agent Server. Ory sign-in, DPoP pairing, browser memory credentials, persisted chat threads. | Unit tests `tests/*.test.ts` (9 files); browser tests `tests/browser/*.browser.test.mjs` (chat, hosted Nexus, pairing, playground) with fixtures under `tests/fixtures/`; package scripts `typecheck`, `test`, `test:browser`, `build`. **Workflow gap verified:** not selected in `monorepo.yml` products matrix or `deploy-frontends.yml`. | Active primary pilot (#26) |
| **Spectra** (evaluations and regression analysis) | `kastek/products/spectra/web` | React 19.2.3, Vite 7, React Router 7. `index.html` → `src/main.tsx` → `SpectraProvider` + `WorkflowProvider` + `App` (`src/App.tsx`). Managed routes (`/overview`, `/runs`, `/baselines`, `/triage`, `/suites`, `/profiles`, `/plans`, `/library`, `/targets`, `/connections`, `/captures`, `/servers`, `/settings`) and direct self-hosted routes (`/direct/*`). | Hand-written CSS: `src/styles.css` (2,804 lines), `landing.css` (270), `spectra-auth.css` (266). Dark-only console palette (`color-scheme: dark`), Geist fonts loaded from local CSS/font packages. | Managed API (`@kasitek/spectra-api`) or direct self-hosted server (DPoP-paired, tokens in memory); vendored `@kasitek/evals-*` packages under `products/spectra/vendor/`. | Unit tests `tests/*.test.ts` (7 files); Playwright suites under `tests/browser/` (managed, direct, accessibility, rehearsal, upgrade, HTTPS, Ory, private runner, typography) with in-memory fixture server `direct-fixture.ts`; `test`, `test:browser`, `typecheck`, `build`. `monorepo.yml` selects Spectra and runs typechecks/tests; `browser-e2e.yml` has a Spectra job. | Active primary pilot (#27) |
| **Ripple** (growth/campaigns, formerly Growth) | `kastek/products/growth/web` | React 19.2.3, React Router 7.18.5 in SPA mode (`react-router.config.ts`: `appDirectory: "src"`, `ssr: false`, prerender `/`). Entry `src/root.tsx`; 54 route `page.tsx` files under `src/app/`. | Tailwind CSS 4, `@kasitek-labs/ui/theme.css` + `assistant.css`, `src/app/globals.css` (392 lines), plus product/workspace CSS modules (e.g. campaign-create.css 492 lines). Appearance storage keys come from `packages/ui/src/appearance.ts`. | Core API (`@kasitek/growth-core`), React Query, product sessions/auth; campaign/contact/content/inbox domains. | Playwright configs for campaigns, contacts, communications, inbox, design, migration, OAuth, shared agent UI, PWA; `scripts/*.test.mjs`; `test:frontend`, `check:routes`, `typecheck`, `build`. `monorepo.yml` growth group, `browser-e2e.yml` growth job, `deploy-frontends.yml` growth. | Active migration target (#29) |
| **Vessel** (agency/white-label, formerly Agency) | `kastek/products/agency/web` | React 19.2.3, Vite 7, React Router 7, Tailwind 4. `index.html` → `src/main.tsx` → `Providers` + `AgencyRoutes` (`src/routes.tsx`). 29 screens under `src/screens/`, lazy-loaded via `import.meta.glob`. | Tailwind 4, `@kasitek-labs/ui/agent.css`, `src/styles/app.css` (678 lines, `--canvas`, `--brand`, `--ink-*`, status/chart/radius/motion tokens), `agency-landing.css` (545). Separate appearance preferences (`src/lib/appearance.ts`) and tenant branding overrides (`src/lib/tenant-context.ts` sets `--accent` / `--sidebar-accent` from tenant colors). | Tenant API (`@kasitek/agency-tenants`) + `@workspace/api-client-react`; per-tenant host/domain and session; white-label branding context. | `test:server` (`tests/portal-server.test.mjs`), typecheck/build scripts; `monorepo.yml` agency group and `deploy-frontends.yml` agency. No broad browser E2E suite found for portal screens in this checkout. | Active migration target (#30) |
| **Agents** (standalone customer-service agents product) | `kastek/products/agents/web` | React 19.2.3, Vite 7, React Router 7. `index.html` → `src/main.tsx` → `ConfirmationProvider` + `RouterProvider` + `Toaster`; active product code in `src/platform/` (132 files), router in `src/routes/router.tsx`. | Tailwind 4, `@kasitek-labs/ui/theme.css` + `assistant.css`; `src/styles/app.css` (230 lines) plus platform CSS; local `components/ui/*` are mostly one-line re-exports of `@kasitek-labs/ui/*`. | Agents API (`@kasitek/agents`), product session, channels, inbox, knowledge, customer records, billing; Hugeicons for navigation and Phosphor in shared controls. | 76 Playwright specs under `test/`, Playwright configs (`playwright.config.ts`, `playwright.ci.config.ts`, `playwright.activity.config.ts`), package scripts `typecheck`, `lint`, `build`, `test:browser`, `test:ci`; `monorepo.yml` agents group, `browser-e2e.yml` agents job, `deploy-frontends.yml` agents. | Active; later consumer (#31) |
| **Console** (customer access console) | `kastek/apps/console` | React 19.2.3, Vite 7. `index.html` → `src/main.tsx`; demo mode dynamically imports `src/demo/DemoApp.tsx`, otherwise `src/App.tsx`; 11 destinations (General, Members, Products & access, Connected servers, API keys, Subscriptions, Usage, Invoices, Sessions, Audit log, My account). | `src/styles.css` (129 lines), dark Geist console tokens; imports `@kasitek-labs/ui` primitives. | Demo state persists in `localStorage` key `kasitek.console.demo.v1`; production fails closed without OIDC config and shows `Console data unavailable` (no console API exists). | `test/*.test.mjs` (4 files), `test/e2e.mjs` Playwright; scripts `typecheck`, `test`, `build`, `test:e2e`. Not in `monorepo.yml`/`deploy-frontends.yml`. | Active local/demo; production gated; #31 |
| **Admin site** | `kastek/apps/admin-site` | Next.js 16.3.1 (App Router). 47 dashboard `page.tsx` routes under `src/app/(dashboard)/`, 101 API route handlers under `src/app/api/`; dashboard layout `src/app/(dashboard)/layout.tsx` with `Sidebar` + `Header`. | Tailwind 4 + `src/app/globals.css` (346 lines); local `src/components/ui` (16 files); one `@kasitek-labs/ui` import in conversations detail. | Admin session (`next-auth`/local auth), rewrites to Core/Tenants APIs, billing/operations/leads/agencies/reports domains. | `tests/admin-proxy-policy.test.ts`, `tests/admin-report-format.test.ts`, scripts `admin-commercial.test.ts`; `monorepo.yml` admin-site group, `deploy-frontends.yml` admin. | Active; #31 |
| **Labs marketing site** | `kastek/apps/labs-site` | Next.js 16.3.1 App Router; 11 page routes under `src/app/`; custom components under `src/components/landing/`. | Tailwind 4 + large custom CSS: `src/app/globals.css` (5,705 lines), landing CSS modules/styles (`homepage.module.css` 626, `showcase.css` 392, etc.). | Static content + local API routes for quote requests/waitlist; no shared design package import. | `scripts/navigation.test.mjs`; `monorepo.yml` labs-site group, `deploy-frontends.yml` labs. | Active marketing surface; brand-only / later #31 |
| **Docs** | `kastek/apps/docs` | Astro 7.5.2 + Starlight 0.43.3; `astro.config.mjs` defines sidebar for Nexus, Ripple, Vessel, Spectra and Platform; 64 content files under `src/content/docs/`. | Starlight theme + `src/styles/custom.css` (325 lines); brand SVG assets under `public/{nexus,ripple,vessel,spectra}`. | Static content; redirects via `src/lib/redirects.mjs`; public docs help resolver shared through `@kasitek-labs/docs-help`. | `scripts/verify-docs.mjs`; `docs.yml` workflow; `deploy-frontends.yml` docs. | Active docs surface; brand-only / later #31 |
| **Brand & Design Hub** (design repo) | `design/apps/site` | React 19 + Vite; `apps/site/src/main.tsx`; consumes `@kasitek-labs/design` via public exports. | `apps/site/src/site.css` + package CSS; appearance persisted under `kasitek-design:site:v1`. | Static local state, no backend; internal/noindex. | `tests/site.mjs` plus component suites (9 Chromium suites total) and `tests/consumer.mjs` clean-room tarball install. | Internal proof surface; not a product pilot |

### Entrypoint verification notes

- **Nexus** `main.tsx` imports `@/nexus-ui/styles/app.css` and `./styles/cloud.css`; `CloudApp.tsx`
  owns the auth/landing routes (`/`, `/pricing`, `/get-started`, `/login`), workspace routes
  (`/overview`, `/deployments`, `/usage`, `/settings`, `/settings/connections*`), and the nested
  `HostWorkspacePage` route regex
  `^/settings/connections/([^/]+)/workspace(?:/.*)?$`. The workspace screen router is
  `src/nexus-ui/routes.tsx` with cases for `overview`, `agents`, `approvals`, `tools`/`applications`,
  `providers`, `knowledge`, `workflows`, `memory`, `activity`, `operations`, `evaluations`,
  `usage`, `developers`, `settings`.
- **Spectra** `App.tsx` defines separate `ManagedShell` and `DirectShell` sidebars, both with
  workspace/server context, `Cmd/Ctrl+K` search, dirty-edit confirmation, and route tables for
  managed and `/direct/*` paths. `state/session.tsx` + `state/workflow.tsx` own session and workflow
  data.
- **Ripple** entrypoint is React Router's `src/root.tsx` with `src/app` file routes; root build
  script chains `pnpm --filter @kasitek-labs/ui build && react-router build`.
- **Vessel** `src/main.tsx` calls `bootstrapAppearance()` and `initializeAppearance()` before
  rendering `AgencyRoutes`; tenant branding is fetched by `tenant-context.ts` and applied as inline
  CSS variables (`--accent`, `--sidebar-accent`) from `primaryColor`/`secondaryColor`.
- **Agents** `src/main.tsx` bootstraps appearance and mounts the router; `src/components/ui/*` mostly
  re-export `@kasitek-labs/ui/*`, confirming it is already a shared-UI consumer.
- **Console** `src/main.tsx` only dynamically imports `DemoApp` in Vite `--mode demo`; the docs
  state production builds do not emit the demo chunk and fail closed without `VITE_OIDC_*`.
- **Admin** uses Next.js App Router; `next.config.ts` rewrites `/api/core/*` and `/api/tenants/*` to
  local backend defaults. No shared design package dependency.

## Shared packages and design-system assets

| Package | Path | Exports verified | Current consumers | Notes |
| --- | --- | --- | --- | --- |
| `@kasitek-labs/design` | `design/packages/design` | Root (`provider`, `primitives`, `modal`, `appearance`, `controls`, `navigation`, `datetime`); subpaths `./chat`, `./table`, `./editor`, `./shell`, `./charts`, `./brand`, `./integrations`, `./icons`, `./styles.css`. | Only `design/apps/site` (0 references in `kastek`). | `private: true`, version `0.1.0-alpha.0`; 27 source files / ~19.6k lines; CSS scoped to `.kt-*` inside `.kt-design`; bundled fonts `geist.woff2` / `geist-mono.woff2`; provider marks under `packages/design/marks/` with `NOTICE.txt`. |
| `@kasitek-labs/ui` | `kastek/packages/ui` | Root plus subpaths for button, input, textarea, dialog, alert-dialog, confirmation-provider, sonner, skeleton, card, badge, table, tabs, select, dropdown-menu, sheet, avatar, checkbox, switch, tooltip, scroll-area, progress, radio-group, appearance, app-switcher, utils, billing-allowance, agent, agent-memory, agent-model-picker, and CSS `theme.css`, `agent.css`, `assistant.css`. | Growth, Vessel (agent/app-switcher only), Agents, Console, Admin (one import). | Tailwind-based; 252-line `theme.css`; accents `blue/indigo/violet/cyan/emerald/rose`; storage keys `kasitek-theme`, `kasitek-accent`, `kasitek-density`, etc.; has shared `agent` conversation/execution modules and `AppSwitcher`. |
| `@kasitek-labs/contracts`, `server-support`, `docs-help` | `kastek/packages/*` | Contracts, backend support, docs URLs | Product APIs/web | Not visual; remain separate from the design library. |

## Non-active, duplicate and out-of-scope checkouts

| Checkout | Verified state | Disposition |
| --- | --- | --- |
| `kastek-marketing-local` | Separate shallow clone on `main` at `efe418045311` (2026-12-14) with an older layout including `apps/evals/web`; not a worktree of `kastek`. | **Duplicate/legacy snapshot.** Do not edit or treat as active; flag as a wrong-checkout hazard during migration. |
| `agents` repository | `docs/verification/ui-retirement.md` states the bundled server console and `@kasitek/agents-ui` were retired on 2026-12-19; no `.tsx`/`.html`/`.css` frontend files found. | Headless API/SDK; no design-system adoption target. |
| `evals` repository | Packages are headless CLI/server/core/host/contracts/targets/environments; no `.tsx`/`.html` frontend files found. | Headless engine; Spectra consumes vendored tarballs under `kastek/products/spectra/vendor/`. |
| `execution` repository | Rust engine serves a vanilla HTML/JS/CSS run inspector at `crates/kasitek-execution-server/ui/index.html` (`app.js`, `styles.css`). | Developer diagnostic UI, not a customer product; defer unless explicitly brought into scope later. |
| `kasitek-bench-lab` | Private lab with vanilla `ui/public/{index.html,runs.html,app.js,runs.js,*.css}` and local server. | Private benchmark cockpit; out of customer adoption scope. |
| `memory`, `runtime`, `engineering`, `iamenochchirima` | No frontend UI files found in the inspected paths. | Docs/backend/profile only; not consumers. |

## Verified coverage and delivery gaps

- **Design repository tests:** 9 Chromium suites (`tests/site.mjs`, `consumer.mjs`, `controls.mjs`,
  `datetime.mjs`, `navigation.mjs`, `editor.mjs`, `shell.mjs`, `charts.mjs`, `conversation.mjs`).
  They include 320px responsive checks, keyboard interaction, CSS isolation and tarball
  installation. No Firefox/WebKit run, no automated visual snapshot comparison and no axe/automated
  accessibility audit were found in `package.json` or `tests/`.
- **Kastek workflow coverage (verified static):**
  - `monorepo.yml` change selector groups: `growth`, `agents`, `agency`, `analytics`, `billing`,
    `labs-site`, `admin-site`, `spectra`. `cloud` and `console` are absent; shared changes trigger
    the shared job only.
  - `browser-e2e.yml` jobs: Growth, Agents web, Spectra. Nexus browser tests are package scripts
    and are not invoked by this workflow.
  - `deploy-frontends.yml` matrix: Growth, Agency, Agents, Admin, Labs, Docs. Nexus, Spectra and
    Console are not in that frontend matrix (their own deployment configuration exists under
    product folders/Railway configs, but hosted cutover is recorded as deferred in
    `docs/operations/hosting-cutover.md`).
  - `deployment-images.mjs` `staging-web` watch paths cover Growth, Agency, Agents and `/packages/**`,
    not `products/cloud`, `products/spectra` or `apps/console`.

## Outstanding manual checks for #2

- [ ] Re-run this inventory against `kastek` `main` after the feature branch is merged; confirm no
      route/file drift, especially Nexus persistent chat and Spectra pairing.
- [ ] Execute each product's existing test suite on the pilot branch and record fresh results
      (none were run in this read-only pass).
- [ ] Confirm which KasiTek GitHub repository is canonical for deployment and whether the local
      `kastek` remote (`iamenochchirima/kastek`) mirrors `Kasitek-Labs/kastek`.
- [ ] Confirm hosted deployment coverage/artifact path for Nexus, Spectra and Console, and whether
      CI selection gaps are intentional.
- [ ] Confirm with product owners whether `products/agents/web` (Agents customer-service product)
      and the embedded Execution/Bench UIs belong in #31 or are explicitly deferred.
- [ ] Verify whether `kastek-marketing-local` is still referenced by any local script or deployment;
      archive/quarantine it if not.

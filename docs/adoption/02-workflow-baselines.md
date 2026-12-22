# #2 — Workflow baselines and synthetic data sources

Baseline workflows captured from the checked-out source, existing tests and fixture code. These are
**current-state references**, not a requirement to preserve every current visual detail. The
acceptance fixtures under [fixtures/](fixtures/) define the target behavior for the pilots.

## Nexus — agent workflows (#26)

**Routes and primary workflows (verified in `products/cloud/web/src/app/CloudApp.tsx`,
`src/nexus-ui/routes.tsx`, `README.md`):**

| Baseline ID | Workflow | Current route / implementation evidence | Existing synthetic coverage |
| --- | --- | --- | --- |
| NX-SHELL | Sign-in/landing → workspace overview; workspace and server context; command palette (`Ctrl/Cmd+K`); sidebar collapse; product switcher; theme toggle. | `CloudApp.tsx` (`AppShell`, `CommandPalette`, `ProductSwitcher`), `src/nexus-ui/shell.tsx`, `workspaceNav.tsx`. | `tests/navigation.test.ts` covers workspace nav and server switching; `tests/browser/hosted-nexus.browser.test.mjs` covers sign-in, server switcher persistence, menu/product switcher (requires hosted services/env; skipped without them). |
| NX-CONNECT | Connect a local or remote Agent Server by pairing code; verify health; switch server; disconnect/revoke; offline recovery. | `src/features/ConnectHostPage.tsx`, `HostDetailPage.tsx`, `src/app/nexusPairing.ts`, `hostVerification.ts`, `nexusTransport.ts`. | `tests/nexus-transport.test.ts` (transport, DPoP, routing, revocation categories); `tests/browser/pairing.browser.test.mjs` (requires `PAIRING_E2E_PG_ADMIN_URL`); hosted Nexus test (requires local/remote test servers). |
| NX-CHAT | Open agent chat (draft/live target switch); persistent chat history with new/rename/archive/restore/delete/search; send/stream/stop/retry; reload and reconnect; model picker per chat; Markdown tables/code/click-to-load images. | `src/nexus-ui/features/AgentChat.tsx` (1,969 lines), `playgroundChat.ts`, `PlaygroundModelPicker.tsx`, `MarkdownContent.tsx`; fixture agent in `tests/fixtures/chat/main.tsx`. | `tests/playground-chat.test.ts` (thread isolation, draft/live, context bounds, restore); `tests/playground-markdown.test.ts` (sanitization); `tests/playground-model-picker.test.ts`; `tests/browser/chat.browser.test.mjs` (6 tests, real isolated server + Postgres required); `tests/browser/playground.browser.test.mjs` (7 tests, fixture server). |
| NX-APPROVALS | Review pending approvals; filter by status; inspect action detail/impact; approve/deny with confirmation; policy/eligibility states. | `src/nexus-ui/features/ApprovalsScreen.tsx` (736 lines). | No dedicated browser test found; backend/API behavior covered in `agents` repository tests (`test/interactions.test.ts`, approval suites). |
| NX-ACTIVITY | Filter runs by status/agent; inspect run timeline, redacted tool payload, approval waits, recovery/next steps; operations health/dead jobs/incidents. | `src/nexus-ui/features/ActivityScreen.tsx` (1,171 lines) with `ActivityScreen`, `RunInspector`, `OperationsScreen`. | No dedicated browser test found; fixture data in `tests/fixtures/chat/main.tsx` only covers chat. |
| NX-AGENTS | Agent directory search/filter; create agent; agent overview; draft/live configuration; versions/deploy/rollback. | `AgentsDirectory.tsx`, `AgentDetail.tsx` (2,615 lines), `OverviewScreen.tsx`, `ApplicationsScreen.tsx`, `ResourceScreens.tsx`. | Existing unit/browser suites above exercise chat/transport; directory/deploy flows rely on hosted Agent Server fixtures. |
| NX-SETTINGS | Account/workspace/theme; providers/model connections; tools/applications; knowledge/memory/workflows/evaluations/usage/developers. | `SettingsScreen.tsx`, `ProvidersScreen.tsx`, `ResourceScreens.tsx`, `MemoryScreen.tsx`, `DevelopersScreen.tsx`. | `tests/tool-bindings.test.ts`, `tests/provider-picker.test.ts`, `tests/platform-inference.test.ts` cover normalization/payload logic. |

**Baseline synthetic data sources (already in repo, no real records):**
`tests/fixtures/chat/main.tsx` (one fixture agent `agent-e2e`, principal/tenant strings, empty runs),
`tests/fixtures/playground/main.tsx` (SSE fixture with delayed chunks/tool events), and the
`agents` repository's historical `console-baseline.md` fixture inventory (five agents, two
projects, applications, pending approvals, `run_8492`, 250-agent large fixture). The historical
document is superseded for UI location but useful for state coverage.

**Baseline user-visible hooks verified in source (not a target API):** accessible labels such as
`Chat history`, `New chat`, `Search chats`, `Chat mode`, `Message`, `Assistant`, `Draft v…`,
`Approvals` filter group, `Activity` filter by status/agent, `Correlation ID`.

## Spectra — regression analysis (#27)

**Routes and primary workflows (verified in `products/spectra/web/src/App.tsx` and pages):**

| Baseline ID | Workflow | Current route / implementation evidence | Existing synthetic coverage |
| --- | --- | --- | --- |
| SP-SHELL | Managed workspace or direct server context; sidebar groups Evaluate/Author/Infrastructure; workspace switch; `Ctrl/Cmd+K` palette; unsaved-edit guard; mobile drawer. | `src/App.tsx` (`ManagedShell`, `DirectShell`), `components/workflow.tsx` (`SearchPalette`, `ConfirmDialog`). | `tests/browser/managed.spec.ts` (palette, deep link reload), `direct.spec.ts`, `accessibility.spec.ts`, `direct-switch.spec.ts`. |
| SP-OVERVIEW | Run the sample suite against a target; see workspace usage/stat cards and recent runs. | `pages/Overview.tsx`; default sample suite/target resolved from `sample` flags. | `managed.spec.ts` and `direct.spec.ts` journeys; API seed in `products/spectra/api/src/seed.ts`. |
| SP-SUITES | View suite; validate; edit/publish revision; revision history; restore/revert; stale-edit conflict recovery. | `pages/Suites.tsx` (1,580 lines). | `managed.spec.ts` explicitly validates `Validation passed · 3 planned trials`, publish v2, restore v1 → v3, stale edit → reload. |
| SP-TARGETS | Create fixture or HTTP-JSON target; test target; use in run; persist. | `pages/Targets.tsx` (1,216 lines). | `managed.spec.ts` creates `Browser fixture target`, tests it, opens New run preselected. |
| SP-PROFILES | Create/validate/publish/diff/dirty-guard/link/export/duplicate/archive agent profiles. | `pages/workflows/Profiles.tsx` (939 lines). | `managed.spec.ts` profile journey; `tests/workflow.test.ts` normalizers. |
| SP-PLANS/RUNS | Plan preview/execution, run stream reconnect, run detail, trial inspection, trajectory/verification evidence. | `pages/workflows/Plans.tsx`, `pages/Runs.tsx`, `components/run-inspection.tsx`, `trial-trajectory.tsx`, `trial-verification.tsx`. | `managed.spec.ts` plan/baseline/regression journey and stream reconnect test; `tests/trajectory.test.ts`, `verification.test.ts`, `runs-ledger.test.ts`. |
| SP-BASELINES | Resolve baseline for a run; check blockers/suggestions; approve with label/reason; history; rollback. | `pages/Baselines.tsx` (397 lines). | `managed.spec.ts`, `direct.spec.ts`, `rehearsal.spec.ts` (baseline → regression → fix → rerun → resolve → promote/rollback). |
| SP-TRIAGE | Search/filter regressions; sync from run (managed); detail transitions assign/confirm/note/resolve/waive/reopen. | `pages/workflows/Triage.tsx` (432 lines). | `managed.spec.ts`, `direct.spec.ts`, `rehearsal.spec.ts`; `direct-fixture.ts` seed regression `reg-1`. |
| SP-CAPTURES/LIBRARY | Capture/evidence review; library datasets/graders; connection/runner boundaries. | `pages/workflows/Captures.tsx`, `Library.tsx`, `Connections.tsx`, `Integrations.tsx`, `private-runner.spec.ts`. | `managed.spec.ts` journey; `private-runner.spec.ts`; `tests/browser/direct-fixture.ts` in-memory datasets/connections. |
| SP-DENSE | Dense runs/regression/suite tables; sorting/filtering; small viewport and keyboard access. | Tables are hand-written `<table className="data-table">` across pages. | `accessibility.spec.ts` checks responsive/keyboard/naming at mobile/tablet/desktop; no 250-row performance fixture found for Spectra. |

**Baseline synthetic data sources (verified):**
- `products/spectra/api/src/seed.ts`: suite `Sample: support replies` with cases `greeting`,
  `refund-window`, `support-hours`; targets `Sample agent (good)` and
  `Sample agent (broken variant)` whose only difference is refund answer `30 days` → `14 days`.
- `products/spectra/web/tests/browser/direct-fixture.ts`: self-contained stateful API fixture with
  the same three tasks, `fixture-good` / `fixture-wrong` targets, in-memory suites, runs,
  baselines, baseline events, profiles, plans, executions, datasets, regressions, connections and
  DPoP pairing state.
- `products/spectra/web/tests/browser/managed.spec.ts` creates unique emails/timestamps and
  synthetic profile drafts; `rehearsal.spec.ts` covers the fix/rerun/promote/rollback loop.
- `evals` repository has synthetic reference suites (`suites/references/ref-*.yaml`,
  `suites/smoke/smoke.yaml`, `profiles/ref-*.json`) and deterministic fixture target
  (`targets/fixture.yaml`); these are engine-level references, not a UI fixture.

**Baseline limitations found:** no chart/metric component usage in `pages/Overview.tsx`,
`pages/Runs.tsx` or `Triage.tsx`; stat cards are plain markup. This is why #17 charts plus a
comparison representation are a real pilot prerequisite.

## Ripple — campaign workflows (#29)

**Verified routes and components:**
- `/campaigns` (`src/app/(dashboard)/campaigns/page.tsx`,
  `components/dashboard/campaigns/campaigns-page-client.tsx`),
  `/campaigns/create` (`campaign-create-form.tsx`, 1,115 lines; `campaign-create-utils.ts`),
  `/campaigns/[id]` (`campaign-detail-page-client.tsx`).
- Adjacent workflows: `/contacts` and `/contacts/[id]`, `/content` and `/content/posts/[id]`,
  `/inbox`, `/analytics`, `/workspace/*`, `/connections`, `/developers/*`.
- 54 route pages total; shared controls are `@kasitek-labs/ui` re-exported through
  `src/components/ui/*` (22 of 26 files are one-line re-exports), plus local `command.tsx`,
  `interface-icons.tsx`, `motion-reveal.tsx`, `page-header.tsx`.
- Existing browser coverage: `playwright.campaigns.config.ts`, `playwright.contacts.config.ts`,
  `playwright.communications.config.ts`, `playwright.inbox.config.ts`,
  `playwright.design.config.ts`, `playwright.shared-agent-ui.config.ts`, plus unit scripts for
  campaign schedule/content library/route checks. `monorepo.yml` runs `typecheck`, `check:routes`,
  workspace-bootstrap test, `lint`, `test:frontend`; `browser-e2e.yml` runs PWA, migration and
  agents browser suites (not the campaigns config in that workflow).

**Synthetic baseline:** no single checked-in campaign fixture file was found; existing Playwright
configs likely seed or intercept API responses. `fixtures/ripple-campaigns.json` supplies a
deterministic synthetic campaign/contact/content dataset and acceptance steps so the pilot does not
depend on local database seeds.

## Vessel — white-label portal (#30)

**Verified routes and components:**
- Routes in `products/agency/web/src/routes.tsx`: `/`, `/login`, `/register`, `/onboarding`,
  `/app/businesses`, `/app/businesses/:id`, `/portal/:slug`, `/clients/:id`,
  `/clients/:id/agent`, `/client/conversations/:id`, `/client/conversations`, `/setup`,
  `/activate`, `/clients`, `/leads`, `/content`, `/reporting`, `/nurturing`, `/aeo`, `/voice`,
  `/reviews`, `/adcreative`, `/settings`, `/billing`, `/client`, `/client/leads`,
  `/client/conversations`, `/app/appearance`, `*`.
- Shell: `components/agency-shell.tsx` uses `@kasitek-labs/ui/app-switcher`; local `components/ui`
  contains 58 shadcn/Radix-style implementations. `screens/client-agent.tsx` uses
  `@kasitek-labs/ui/agent` (`AgentComposer`, `AgentExecutionView`, `AgentMessage`, etc.).
- Branding: `lib/tenant-context.ts` loads `branding` (`displayName`, `primaryColor`,
  `secondaryColor`, `logoUrl`, `widgetConfig`, `customDomain`) and applies inline CSS variables;
  `lib/appearance.ts` persists user theme/accent/density preferences separately; `theme-script.tsx`
  applies bootstrap theme before React render.
- Existing verification: `tests/portal-server.test.mjs` and package scripts; no broad portal
  browser suite found. Tenant isolation and contrast are outstanding manual checks.

**Synthetic baseline:** `fixtures/vessel-whitelabel.json` defines two tenants with different
branding, overlapping local IDs and acceptance steps for isolation, branding contrast, preference
separation and rollback.

## Console, Admin, Labs, Docs and Agents interface (#31)

| Surface | Verified workflow baseline | Existing coverage | Synthetic fixture |
| --- | --- | --- | --- |
| Console | Demo mode labelled `Local demo`: products/access cards, manage-access dialog, by-member matrix, invite validation, org rename validation, reset confirmation, search, navigation, localStorage persistence; production fail-closed OIDC/unavailable states. | `apps/console/test/*.test.mjs` (config/model/safety), `test/e2e.mjs` (demo/production preview/OIDC gate). | `fixtures/console-admin.json` |
| Admin | Next.js dashboard: agencies, customers, leads, billing, invoices, operations, reports, settings; local UI components. | `tests/admin-proxy-policy.test.ts`, `tests/admin-report-format.test.ts`, `scripts/admin-commercial.test.ts`. | `fixtures/console-admin.json` |
| Agents interface | `/app/overview`, `/app/agents`, agent tabs, inbox, customers, knowledge, connections, automations, tasks, settings, `/chat/:deploymentId`; shared `@kasitek-labs/ui/agent` components. | 76 Playwright specs under `products/agents/web/test/`; `playwright.ci.config.ts`. | Reuse Nexus chat fixture shape; included in `fixtures/console-admin.json` as later-scope notes. |
| Labs site | Landing/product pages, quote/waitlist/contact, 11 routes, custom CSS. | `scripts/navigation.test.mjs`; build workflow. | Brand-only checks in `fixtures/console-admin.json` |
| Docs | Starlight multi-product docs; redirects, search, brand assets. | `scripts/verify-docs.mjs`; docs workflow. | Brand-only checks in `fixtures/console-admin.json` |

## Outstanding manual checks for workflow baselines

- [ ] Run the existing Nexus, Spectra, Ripple, Vessel, Console, Admin and Agents browser/unit suites
      and attach fresh output (many require local Postgres/Redis/Ory/fixture servers).
- [ ] Capture baseline screenshots (light/dark, 1320/768/640/390/320, 200% zoom) for the workflows
      in the fixtures before any pilot UI change, so before/after evidence is comparable.
- [ ] Confirm current test selectors/labels for Nexus approvals/activity and Vessel portal flows
      (no dedicated browser tests found).
- [ ] Confirm which synthetic fixture servers are approved for local pilot runs and that no fixture
      touches hosted data or external providers.
- [ ] Verify campaign Playwright fixtures in Ripple and existing portal test coverage in Vessel.

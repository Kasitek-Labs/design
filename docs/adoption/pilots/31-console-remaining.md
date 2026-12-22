# #31 — Reversible migration plan: Console, administration and remaining consumers

**Status:** planned, blocked on #29 and #30; no product edits made.
**Targets:** `kastek/apps/console`, `kastek/apps/admin-site`, `kastek/apps/labs-site`,
`kastek/apps/docs`, `kastek/products/agents/web` (Agents interface) and remaining small consumers.
**Primary fixture:** [fixtures/console-admin.json](../fixtures/console-admin.json)
**Acceptance workflow IDs:** `CS-CONSOLE-01`, `CS-CONSOLE-02`, `CS-ADMIN-01`, `CS-AGENTS-01`,
`CS-LABS-DOCS-01`, `CS-EXEC-BENCH-01`.

## Goal and scope

Unify the customer Console, central administration, public sites/docs brand surfaces and the
remaining Agents interface on the approved design version, in small reversible increments. The
pilot scope is staged by risk:

1. **Console** (`apps/console`): small, already uses `@kasitek-labs/ui` primitives; migrate shell,
   cards, dialogs, forms, feedback and tables. Preserve demo-mode boundary, fail-closed OIDC gate
   and `Console data unavailable` state.
2. **Admin** (`apps/admin-site`): migrate shell/layout and representative shared controls/tables on
   low-risk dashboard screens first; keep Next.js server/client boundaries and API routes intact.
3. **Agents interface** (`products/agents/web`): already a `@kasitek-labs/ui` consumer; migrate
   shared controls/shell and then selected agent surfaces only after #28 decides the relationship
   with `@kasitek-labs/ui/agent`. Do not attempt all 132 platform files at once.
4. **Labs site and Docs**: brand assets/identity and design tokens only where safe; marketing/docs
   layouts can keep their scoped visual treatment until a separate design review.
5. **Remaining consumers:** record embedded Execution run inspector (`execution/.../ui`) and Bench
   Lab cockpit (`kasitek-bench-lab/ui`) as deferred developer tools unless product owners bring
   them into scope. Do not migrate them in this issue.

**Explicit non-goals:** no changes to Console's missing console API, OIDC/auth behavior, Admin API
routes/auth, Agents API/product data, Labs/Docs content/deployment, or any database/schema.
No registry publication or live brand rollout (separate approvals).

## Prerequisites

| Gate | Requirement |
| --- | --- |
| #29 and #30 | Completed/reviewed so remaining consumers inherit proven patterns and known exceptions. |
| #28 | Stable API/version and design-vs-`@kasitek-labs/ui` boundary. |
| #25 | Regression/accessibility/visual checks available and wired. |
| CI/deploy | Console is absent from current monorepo/deploy matrices; add explicit test/build artifact path before enabling. Admin/Labs/Docs/Agents are covered by existing workflows, verify design dependency watch paths. |
| Baseline | Fresh baseline of Console tests/E2E, Admin tests, Agents browser suite (76 specs), Labs nav test, Docs verify command using local/synthetic data. |

## Implementation stages

1. **Baseline capture.** Run Console unit/E2E (demo/production preview/OIDC gate), Admin tests,
   Agents `typecheck`/`test:ci` (local fixtures), Labs navigation test and Docs verify script in
   isolated local environments. Capture before screenshots and record current pass/fail.
2. **Console first.** Add pinned design dependency and default-off flag (suggested
   `VITE_CONSOLE_DESIGN_PILOT=1`). Mount provider around demo/production UI; map console dark
   tokens; replace local controls/shell/dialogs/feedback with design equivalents while keeping
   demo state reducer/storage and production fail-closed gate untouched. Confirm demo chunk remains
   excluded from production build.
3. **Admin second.** Add default-off flag (suggested `VITE_ADMIN_DESIGN_PILOT=1` or equivalent for
   Next.js). Start with dashboard layout/sidebar/header and a few low-risk list/detail screens;
   keep server components/auth/API route handlers untouched. Verify Tailwind + design CSS layering.
4. **Agents third.** Add default-off flag scoped to selected shell/shared controls. Keep
   `@kasitek-labs/ui/agent` for conversation/execution unless #28 explicitly approves design
   replacement; preserve Hugeicons/Phosphor mapping and platform-specific CSS. Do not change API
   contracts or session/auth logic.
5. **Labs/Docs brand-only.** Consume design brand marks/tokens/assets where approved (#6/#8/#39),
   keep existing marketing/docs layouts and Starlight theme boundaries; verify redirects, search,
   in-app help URLs and no external requests.
6. **Deferred tools.** Record Execution/Bench UIs in the deferred list with owner/reason; no edits.
7. **Acceptance and rollout.** Run fixture acceptance + existing suites, capture after evidence,
   rehearse rollback per app, update risk register and hand off for stable-release review (#34).

## Acceptance fixtures and verification

Fixture `console-admin.json` supplies synthetic organisations, people/roles, product access,
connected servers, API-key metadata (no secret values), billing/usage/invoices/audit events, admin
agencies/customers/leads/reports, and brand-only notes. Serve via local/mock data only.

Required assertions:

- **CS-CONSOLE-01:** demo mode labelled `Local demo`; products/access cards; manage-access dialog;
  by-member matrix; invite validation; org rename validation; reset confirmation; search/nav;
  localStorage persistence/reset; mobile drawer; no native dialogs/injection sinks.
- **CS-CONSOLE-02:** production build without OIDC config shows sign-in unavailable and no sample
  data; configured OIDC gate behaves fail-closed; production build does not emit demo chunk;
  `Console data unavailable` for signed-in session without console API; product URL config
  validation.
- **CS-ADMIN-01:** dashboard shell/nav, representative list/detail screens with synthetic data,
  loading/error/empty states, keyboard/focus, responsive layout, theme; existing admin tests pass.
- **CS-AGENTS-01:** selected Agents shared shell/control surfaces with synthetic fixture; existing
  agent browser fixtures still pass; `@kasitek-labs/ui/agent` boundary respected; no product data
  changes.
- **CS-LABS-DOCS-01:** brand marks/fonts/tokens render correctly on Labs landing/product pages and
  Docs header/sidebar; redirects/search/in-app help still work; no external requests.
- **CS-EXEC-BENCH-01:** explicitly deferred/unchanged (no edits); record owner and decision.

Run existing suites before/after: Console `typecheck`/`test`/`build`/`test:e2e`; Admin tests;
Agents `typecheck`/`lint`/`build`/`test:ci` with local fixtures; Labs `test`; Docs `verify` (and
`pnpm --filter @kasitek/docs build` if approved locally). Confirm no API/schema/auth changes.

## Reversible rollout and rollback

- **Per-app flags:** default off for Console, Admin and Agents; Labs/Docs changes limited to
  brand assets/tokens behind reviewed commits and previous artifact retained.
- **Staged enablement:** one app/slice at a time with local synthetic data, then internal preview,
  then approved cohort. No live branding/public rollout (separate issue #32).
- **Rollback triggers:** Console fail-closed/demo boundary regression, Admin auth/API route
  regression, Agents fixture failure, Docs/Labs broken links/search/branding, external request,
  accessibility/perf failure.
- **Rollback:** flag off or revert per-app dependency/imports, rebuild/redeploy previous artifact.
  No database/API migrations; Console demo storage and product data untouched.

## Evidence to close #31

- [ ] Per-app before/after screenshots and acceptance results, both themes/viewports/zoom where
      applicable, synthetic data only.
- [ ] Fresh outputs for Console/Admin/Agents/Labs/Docs existing suites and #25 checks.
- [ ] Confirmation Console production build excludes demo data; OIDC fail-closed states verified.
- [ ] Per-app bundle/performance comparison and artifact digests.
- [ ] Deferred consumers list (Execution/Bench, any unmigrated screens) with owners.
- [ ] Rollback rehearsals per app.

## Outstanding manual checks

- [ ] Confirm #29/#30/#28 decisions and approved API version.
- [ ] Decide whether Agents interface keeps `@kasitek-labs/ui/agent` and whether embedded
      Execution/Bench UIs are deferred.
- [ ] Establish local OIDC/fixture setup for Console production gate tests and Admin/Agents
      browser baselines without external services.
- [ ] Confirm CI/artifact/deployment coverage for Console and design dependency watch paths for all
      apps.
- [ ] Confirm brand asset changes for Labs/Docs are approved under #6/#8/#39 and do not trigger
      public rollout (#32).

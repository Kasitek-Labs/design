# #29 — Reversible migration plan: Ripple campaign workflows

**Status:** planned, blocked on #28; no product edits made.
**Target:** `kastek/products/growth/web` (`client`, Ripple), active React Router 7 SPA.
**Primary fixture:** [fixtures/ripple-campaigns.json](../fixtures/ripple-campaigns.json)
**Acceptance workflow IDs:** `RP-CAMPAIGN-01`, `RP-CAMPAIGN-02`, `RP-CAMPAIGN-03`, `RP-CONTACTS-01`,
`RP-CONTENT-01`, `RP-SHELL-01`.

## Goal and scope

Migrate Ripple's campaign workflow surfaces to the approved design system version while preserving
Ripple's Core API, React Query data layer, auth/session, permissions, routing and Tailwind/product
CSS. Start with campaigns and their supporting contacts/content list/detail patterns; leave the rest
of Ripple's 54 routes for later increments.

Pilot surface:

1. Campaigns list/search/filter and status presentation (`/campaigns`).
2. Campaign create form validation, schedule/audience steps and confirmation (`/campaigns/create`).
3. Campaign detail/status/analytics presentation (`/campaigns/[id]`).
4. Supporting contacts list/detail and content list/post slices as needed to prove list/form
   patterns.
5. Shared shell/navigation, feedback and table primitives; keep Ripple's existing route contract
   and `check:routes`.

**Explicit non-goals:** no changes to `products/growth/api`, `database`, Core API contracts,
migrations, billing, inbox, calls, agents, developer tooling or live branding. Do not migrate every
Ripple page in #29; record later increments under #31/remaining consumers.

## Prerequisites

| Gate | Requirement |
| --- | --- |
| #28 | Approved design API/version, exceptions and `@kasitek-labs/ui` relationship. |
| Distribution | Pinned package consumption and build chain updated; Ripple currently builds `@kasitek-labs/ui` first. |
| CI/deploy | Growth is covered by `monorepo.yml`, `browser-e2e.yml` and `deploy-frontends.yml`; add design package watch/build coverage as needed. |
| #25 | Regression/accessibility/visual checks available. |
| Baseline | Fresh capture of campaign/contacts/content Playwright suites and screenshots with synthetic data. |

## Implementation stages

1. **Baseline.** Run existing Ripple frontend checks (`typecheck`, `check:routes`, `lint`,
   `test:frontend`, campaign/contacts/communications Playwright configs with local test setup) and
   capture before screenshots/evidence. Confirm no production env is used.
2. **Coexistence strategy.** Ripple already imports `@kasitek-labs/ui/theme.css` + Tailwind. Add
   design stylesheet once and a default-off flag (suggested `VITE_RIPPLE_DESIGN_PILOT=1`) scoped to
   pilot routes/components. Do not remove `@kasitek-labs/ui` or Tailwind reset; document layer
   order and ensure design `.kt-*` rules do not leak into Tailwind screens.
3. **Preference bridge.** Read existing `kasitek-theme`, `kasitek-accent`, `kasitek-density` values
   and map to design `DesignProvider`; preserve old keys for flag-off. Decide how non-design accent
   ids (blue/indigo/etc.) map without resetting the user's choice.
4. **Campaign list.** Use design shell/table/cards/status/empty/error/loading; keep filtering,
   search, query params, navigation and mutations in Ripple. Preserve canonical route checks.
5. **Campaign create.** Use design form controls/validation/feedback/confirmation; keep form state,
   validation schema, schedule/audience behavior and submit idempotency in Ripple. Test validation
   errors, unsaved navigation, server rejection and success state.
6. **Campaign detail/analytics.** Use design metrics/charts/tables/timeline only where approved
   API supports the data; keep real API values, missing/unavailable states and no fabricated
   metrics. Do not introduce external tracking.
7. **Contacts/content slice.** Apply same patterns to list/detail/editor where it proves reuse;
   keep existing route/data behavior.
8. **Acceptance and handoff.** Run fixture acceptance + existing suites, capture after evidence,
   rehearse rollback, record gaps, and leave flag default off until rollout approval.

## Acceptance fixtures and verification

Fixture `ripple-campaigns.json` provides synthetic workspace, contacts, campaigns (draft/scheduled/
active), content post, template and analytics samples. All API calls in tests must hit local fixture
or mocked responses; no real contacts/emails/providers.

Required assertions:

- **RP-CAMPAIGN-01:** list search/filter, statuses, empty/loading/error, canonical route, keyboard
  table/list access, mobile layout.
- **RP-CAMPAIGN-02:** create form validation, schedule/audience selection, unsaved-edit warning,
  submit loading/success/error and confirmation; no duplicate submission.
- **RP-CAMPAIGN-03:** detail status, metrics/analytics with synthetic values and missing-data
  labeling; navigation back preserves filters; no fabricated values.
- **RP-CONTACTS-01:** contact list/detail with synthetic records, search and empty/error states.
- **RP-CONTENT-01:** content list/post detail with synthetic text/media refs, safe Markdown and
  no external fetch.
- **RP-SHELL-01:** navigation/shell/feedback, theme preference preservation, 320px/200% zoom,
  focus return and no CSS leakage between design and Tailwind screens.

Run existing Ripple suites before/after, including `pnpm --filter client typecheck`,
`pnpm --filter client check:routes`, `pnpm --filter client lint`, `pnpm --filter client
test:frontend`, and the campaign/contacts/communications Playwright configs in an isolated local
setup. Verify no backend/database changes.

## Reversible rollout and rollback

- **Flag:** `VITE_RIPPLE_DESIGN_PILOT` (or equivalent), default off; old campaign components remain
  in the artifact. Route-level scoping so non-pilot routes are untouched.
- **Staged enablement:** local fixture → internal preview with synthetic workspace → approved
  cohort after #28. No live campaign sending/real contacts.
- **Rollback triggers:** route contract failure, form validation/submit regression, CSS conflict,
  preference loss, missing-data fabrication, external request, accessibility/perf failure.
- **Rollback:** flag off or revert imports/dependency, rebuild, redeploy previous artifact. No
  database or API migration; no campaign data changes.

## Evidence to close #29

- [ ] Before/after screenshots and acceptance results for all fixture workflows, both themes and
      required viewports/zoom, synthetic data only.
- [ ] Fresh output of Ripple typecheck/route/lint/frontend and relevant Playwright suites.
- [ ] Bundle/CSS size and performance comparison; artifact digest.
- [ ] Documented list of deferred Ripple screens.
- [ ] Confirmation that Core API/database/campaign delivery behavior is unchanged.
- [ ] Rollback rehearsal evidence.

## Outstanding manual checks

- [ ] Confirm #28 decision and approved API/version.
- [ ] Run existing campaign/contacts/communications Playwright suites locally with their intended
      fixture/server setup and record fresh baseline.
- [ ] Confirm Tailwind 4 + `@kasitek-labs/ui/theme.css` + design CSS coexistence and preference
      mapping in a real local build.
- [ ] Confirm campaign create/schedule flow does not send real messages/emails in fixture mode.
- [ ] Confirm design chart/table coverage for campaign analytics or defer analytics visuals.

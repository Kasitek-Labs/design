# #27 — Reversible pilot plan: Spectra regression analysis

**Status:** planned, blocked on prerequisites; no product edits made.
**Target:** `kastek/products/spectra/web` (`@kasitek/spectra-web`), managed and direct shells.
**Primary fixture:** [fixtures/spectra-regression.json](../fixtures/spectra-regression.json)
**Acceptance workflow IDs:** `SP-SHELL-01`, `SP-OVERVIEW-01`, `SP-BASELINE-01`, `SP-TRIAGE-01`,
`SP-COMPARE-01`, `SP-DENSE-01`, `SP-VERIFY-01`, `SP-DIRECT-01`.

## Goal and scope

Prove that `@kasitek-labs/design` can present Spectra's dense analytical workflows — overview,
runs, baseline resolution/rollback, regression triage and evidence inspection — while Spectra keeps
all evaluation ownership, API/transport, DPoP pairing, role checks, baseline CAS and data models.

Pilot surface:

1. Shell/navigation for managed and direct contexts (sidebar groups, workspace/server context,
   search palette, dirty-edit confirmation, mobile drawer).
2. Overview/run summary presentation (metrics/stat cards, recent runs table, status/feedback).
3. Baselines and regression triage tables/detail panels with status, filters, transitions and
   confirmation dialogs.
4. Comparison/evidence presentation: pass rate, denominators/coverage, missing pairs, delta,
   verification statuses (passed/failed/inconclusive/error/unavailable), trial/trajectory detail
   using design tables/charts/timeline/code/markdown where capabilities exist.
5. Read-only viewer role states and direct/self-hosted shell parity.

**Explicit non-goals:** no changes to `products/spectra/api`, `products/spectra/worker`, vendored
evals packages, schemas, runner/worker protocols, pairing/auth, baseline/triage semantics or hosted
deployment. Do not migrate the full authoring suite (plan builder, profile editor, library, captures
wizard) in this pilot; keep existing screens for those routes.

## Prerequisites and gate conditions

| Gate | Status / requirement |
| --- | --- |
| #5 visual direction | Approved direction required before visual review; Spectra currently dark-only with a distinct lime accent. |
| #16 Shell/switchers | Design shell must support managed workspace + direct server context and dirty-edit confirmation. |
| #17 Charts/metrics/timeline | **Gap at inspected HEAD:** design charts were single-series; regression comparison needs paired baseline/candidate, coverage, delta and latency/cost views (or an agreed accessible composition). Complete/re-check #17 or explicitly scope which analytical views are deferred. |
| #25 Regression checks | Accessibility/visual/package regression automation required before/after evidence. |
| #7/#11/#24 distribution | Pin package distribution/version for the pilot. |
| #27 CI/artifact | Spectra is in `monorepo.yml` and `browser-e2e.yml`; confirm artifact/deployment path and browser fixture server availability. |

If #17 or #25 is incomplete, keep the flag off; a table-only slice can be spiked locally but cannot
claim pilot completion.

## Implementation stages (after prerequisites)

1. **Baseline capture.** Run existing Spectra suites (`managed.spec.ts`, `direct.spec.ts`,
   `accessibility.spec.ts`, `rehearsal.spec.ts`) with local fixture servers and capture before
   screenshots/behavior at 1360/768/390/320, both themes if applicable, and 200% zoom. Record
   current pass rates and bundle size.
2. **Dependency and flag.** Add pinned design dependency/stylesheet and a default-off build flag
   (suggested `VITE_SPECTRA_DESIGN_PILOT=1`) with route/component boundaries. Keep current
   `App.tsx` shells and pages reachable unchanged when off.
3. **Theme bridge.** Spectra is dark-only today; pilot must not force a light-mode regression or
   reset user preferences. Map Spectra dark palette/accent to `DesignProvider` with
   `mode="dark"`/`accent="spectra"` initially; if light mode is introduced it requires explicit
   design approval. Preserve focus rings and status meanings (passed/failed/inconclusive/warning).
4. **Shell slice.** Adapter maps managed/direct navigation, workspace/server switcher, `Cmd/Ctrl+K`
   palette, unsaved-edit guard and mobile drawer to design shell/navigation components while
   keeping routes, loaders, session and dirty-state logic in Spectra.
5. **Dense table slice.** Replace only the target tables (runs, baselines, regressions) with
   design `DataTable` or agreed #15 extension. Ensure sort state, search/filter controls, row links,
   status pills/text (not color alone), empty/loading/error states, keyboard access and horizontal
   scroll containment work. Do not render all 250+ rows without a performance decision if #15 adds
   pagination/virtualisation; measure before/after.
6. **Comparison/chart slice.** Build baseline-vs-candidate and coverage/delta views using #17
   components only after the comparison contract exists. Always pair visuals with text/table
   values and denominators; never show a green aggregate when coverage is incomplete or mandatory
   checks are missing.
7. **Baseline and triage slices.** Map resolve/approve/rollback and triage transitions to design
   modals/confirmation/forms/feedback; keep API calls, optimistic concurrency (`expectedActiveId`),
   role checks and error/stale handling in Spectra. Preserve `missing_baseline`, `incompatible`,
   `stale` and `viewer` states.
8. **Evidence slice.** Use design `Timeline`, `ActivityFeed`, `CodeBlock`/`Markdown`/`SplitPane`
   for run inspection/verification where parity holds; keep trajectory/evidence data mapping and
   redaction in Spectra.
9. **Acceptance and review.** Run fixture acceptance + existing unit/browser suites with isolated
   fixture servers; compare evidence and hand off to #28. Keep flag off until sign-off.

## Acceptance fixtures and verification

Fixture `spectra-regression.json` provides a synthetic workspace, suite, good/broken targets, runs,
baseline history, regression, verifications, capture and expected behavior. Use the in-memory API
or `tests/browser/direct-fixture.ts` style local fixture; no external providers or production data.

Required assertions (details in fixture):

- **SP-SHELL-01:** managed and direct shell navigation, workspace/server switch, search palette,
  dirty-edit confirm, mobile drawer, focus return, active route and no horizontal overflow.
- **SP-OVERVIEW-01:** run synthetic suite/target, loading/running/completed states, usage/stat
  cards, recent runs table; no fabricated values on error/empty.
- **SP-BASELINE-01:** resolve baseline (resolved/missing/incompatible/blockers/suggestions), approve
  with reason/expected active id, conflict/stale rejection, history and rollback.
- **SP-TRIAGE-01:** search/status filter, sync from run, detail transitions (assign/confirm/note/
  resolve/waive/reopen), stale/read-only errors and audit note; status text + color.
- **SP-COMPARE-01:** baseline vs candidate pass rate, denominators/coverage, missing pairs, hard
  failures, delta and latency/cost; incomplete/inconclusive cases never look fully passing.
- **SP-DENSE-01:** dense table sorting/filtering/keyboard/small viewport/200% zoom; horizontal
  scrolling confined to table; 250-row synthetic performance check; empty/error states.
- **SP-VERIFY-01:** passed/failed/inconclusive/error/unavailable evidence statuses and evidence
  refs; no conflating unavailable evidence with behavioral failure.
- **SP-DIRECT-01:** direct self-hosted shell and read-only viewer role; DPoP/token stays in memory;
  no hosted fallback for unsupported direct capabilities.

**Existing suites to run before/after (local isolated fixture/API only):**

```sh
pnpm --filter @kasitek/spectra-web typecheck
pnpm --filter @kasitek/spectra-web test
pnpm --filter @kasitek/spectra-web build
pnpm --filter @kasitek/spectra-web test:browser   # uses local Ory test server/API/web servers; isolate from real env
```

Also run `pnpm test:spectra` for API/worker tests only if needed to prove no regression; the pilot
should not modify backend code.

## Reversible rollout and rollback

- **Flag:** `VITE_SPECTRA_DESIGN_PILOT` (or equivalent), default off; old shells/pages remain in
  the artifact during pilot.
- **Staged enablement:** local fixture → internal preview with synthetic workspace → reviewer
  cohort after #28. No live workspace data or external providers.
- **Rollback triggers:** any fixture/accessibility regression, wrong baseline/triage semantics,
  viewer permission leak, console/network error, coverage/value misrepresentation, or bundle/perf
  budget breach.
- **Rollback procedure:** flag off or revert dependency/imports, rebuild, redeploy previous
  verified artifact. No backend/schema/data migration; preserve browser storage and existing
  workspace selection.

## Evidence required to close #27

- [ ] Before/after screenshots and behavior results for every fixture workflow, including 320px and
      200% zoom, dark/light (or documented dark-only scope), synthetic data only.
- [ ] Fresh output from Spectra unit/browser suites and #25 regression checks.
- [ ] Bundle/performance comparison and artifact digest.
- [ ] Documented list of deferred authoring screens and any #15/#17 gaps.
- [ ] Confirmation that API/worker/vendor/evals/pairing/role/baseline semantics are unchanged.
- [ ] Rollback rehearsal evidence.

## Outstanding manual checks

- [ ] Product owner approval of visual direction (#5), accent usage and whether Spectra remains
      dark-only during/after pilot.
- [ ] Decide #17 chart scope: paired baseline/candidate chart vs multi-chart composition vs
      table-first with accessible metric visuals.
- [ ] Confirm Spectra browser fixture servers and Ory test server run locally without external
      calls; run existing `managed.spec.ts`/`direct.spec.ts`/`rehearsal.spec.ts` baseline.
- [ ] Confirm deployment/artifact path for `products/spectra/web` and preview environment.
- [ ] Confirm baseline/regression API contract remains unchanged and existing CAS/blocker behavior
      is preserved in UI.

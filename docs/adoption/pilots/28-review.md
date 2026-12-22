# #28 — Review both pilots and agree the stable API

**Status:** review plan; requires completed #26 and #27 evidence. No implementation or API freeze
is made in this document.

## Purpose

Decide whether the shared API is stable enough for broader adoption, based on the same artifact and
the same regression checks (#25) applied to both Nexus and Spectra. Record explicit decisions,
accepted gaps, versioning/distribution terms and follow-up work before #29/#30/#31 start.

## Entry criteria

- #26 and #27 pilot implementations exist behind default-off flags and have rollback rehearsals.
- #25 automation is available and run on both pilot artifacts; #5 visual direction is approved.
- Both pilots used synthetic fixtures only; no backend/schema/auth/pairing/tenant changes.
- Evidence bundles from both pilots are available for review.

## Review inputs

| Input | Source |
| --- | --- |
| Nexus pilot evidence | #26 acceptance results against `fixtures/nexus-agent-workflows.json` |
| Spectra pilot evidence | #27 acceptance results against `fixtures/spectra-regression.json` |
| Component/API usage diff | List of design exports used, props/callbacks, product adapters and any local patches |
| Known gaps/deferrals | #15/#16/#17/#18 gaps, deferred screens, browser/accessibility findings |
| Package artifact evidence | Packed version, clean-room install, CSS isolation, bundle sizes, browser support |
| Rollback evidence | Flag-off and previous-artifact restoration results |
| Open risk register | Updated [03-shared-code-and-risks.md](../03-shared-code-and-risks.md) risks and owners |

## Review checklist

### Behavior and accessibility

- [ ] Every fixture workflow in #26 and #27 passes with the same design artifact.
- [ ] Keyboard navigation, focus return, visible focus, labels/roles, status announcements and
      error states pass on both products.
- [ ] 320px, 200% zoom, light/dark (or approved dark-only scope), compact/comfortable density and
      independent UI/content/code size checks pass; actions remain reachable; no unintended
      horizontal scroll.
- [ ] No console errors, page errors, external network requests or secrets in browser storage/DOM.
- [ ] Markdown/XSS, tool approval, streaming/reconnect/stop/retry, and viewer/read-only states pass.

### Visual and brand

- [ ] Visual direction #5 and customisation policy #35 are applied consistently; product accents
      preserve focus/status semantics.
- [ ] Product marks, provider/tool icons and fonts are correct in both themes and surfaces; no
      missing/duplicated assets or licensing issues.
- [ ] Vessel tenant branding and other customisation requirements are understood before #30.

### API contract and versioning

- [ ] Decide whether the public API is **stable**, **stable with documented exceptions**, or
      **not yet stable**; list each exported component/prop/type reviewed.
- [ ] Resolve or explicitly defer: DataTable pagination/selection/virtualisation (#15), chart
      comparison/multi-series (#17), chat/execution-view parity (#18), shell API parity,
      toast/confirmation provider patterns, appearance/preference bridge and design-vs-
      `@kasitek-labs/ui` ownership.
- [ ] Confirm semantic versioning, deprecation policy, package distribution/registry plan and
      supported React/browser matrix (#7/#11/#24).
- [ ] Confirm CSS isolation contract (`.kt-*`, provider wrapper, portals/top layer, fonts) and
      document any host responsibilities.
- [ ] Confirm no product-specific logic/credentials/data leaked into shared components.

### Delivery and operations

- [ ] Both pilot artifacts are built/tested by CI and have documented deployment/rollback paths.
- [ ] #25 checks are wired into local/CI workflow with budgets and exception process.
- [ ] Risk register updated with owners/expiry dates for accepted exceptions.

## Decisions to record

Create a decision record in the design repo (or link an ADR) containing:

1. **Decision:** stable API / conditional stable / not stable, with rationale and date.
2. **Approved exports:** component/subpath list, required props/behavior and version.
3. **Documented exceptions:** gaps allowed for #29–#31 with owner, expiry and follow-up issue.
4. **Shared package ownership:** relationship between `@kasitek-labs/design` and
   `@kasitek-labs/ui`, including which agent/execution surfaces remain with `@kasitek-labs/ui`.
5. **Adoption order and flags:** #29 Ripple → #30 Vessel → #31 Console/admin/remaining, with
   per-product default-off flags and rollback artifacts.
6. **Evidence archive:** links/paths to before/after screenshots, test logs, bundle metrics and
   rollback rehearsal records (synthetic only).
7. **Sign-off:** product owners for Nexus/Spectra, design-system owner, accessibility reviewer and
   engineering owner.

## Exit criteria

- [ ] A signed decision record exists with approved API and exceptions.
- [ ] Any blocker is fixed in the shared package and both pilots are re-run on the same artifact.
- [ ] #29/#30/#31 plans reference the approved API/version and have their prerequisites mapped.
- [ ] Stable release decision remains separate from adoption completion; no registry publication
      or live branding is approved by this review alone.

## Rollback of the review outcome

If review rejects stability, keep pilot flags off, retain both products' existing UIs, and convert
open findings into design-system issues. No product data/backend rollback is required.

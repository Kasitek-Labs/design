# Adoption audits and pilot plans

Read-only discovery deliverables for the KasiTek Design System rollout. They implement issues
[#2](https://github.com/Kasitek-Labs/design/issues/2) and
[#3](https://github.com/Kasitek-Labs/design/issues/3), and prepare reversible pilot plans for
[#26](https://github.com/Kasitek-Labs/design/issues/26) through
[#31](https://github.com/Kasitek-Labs/design/issues/31).

The audit used read-only inspection of the product source trees. The pilot plans use
synthetic acceptance fixtures. No product code, databases or live branding changed.

## Deliverables

| Issue | Deliverable | File |
| --- | --- | --- |
| #2 | Active interface inventory and entrypoint verification | [01-interface-inventory.md](01-interface-inventory.md) |
| #2 | Workflow baselines and synthetic data sources | [02-workflow-baselines.md](02-workflow-baselines.md) |
| #3 | Shared-code audit, duplicate components and migration risks | [03-shared-code-and-risks.md](03-shared-code-and-risks.md) |
| #26 | Reversible Nexus agent-workflow pilot plan | [pilots/26-nexus.md](pilots/26-nexus.md) |
| #27 | Reversible Spectra regression-analysis pilot plan | [pilots/27-spectra.md](pilots/27-spectra.md) |
| #28 | Review both pilots and agree the stable API | [pilots/28-review.md](pilots/28-review.md) |
| #29 | Reversible Ripple campaign-workflow migration plan | [pilots/29-ripple.md](pilots/29-ripple.md) |
| #30 | Reversible Vessel and white-label isolation migration plan | [pilots/30-vessel.md](pilots/30-vessel.md) |
| #31 | Console, administration and remaining-consumer plan | [pilots/31-console-remaining.md](pilots/31-console-remaining.md) |
| — | Synthetic fixtures, acceptance contracts and validator | [fixtures/](fixtures/) |
| — | Reproducible read-only verification log | [verification-log.md](verification-log.md) |

## Evidence convention

Each statement is one of:

- **Verified (read-only):** directly observed in the named file, command output or existing test
  source in this pass. See [verification-log.md](verification-log.md) for the source revisions and
  commands.
- **Outstanding manual check:** requires a running product, hosted environment, human review or
  approval that was not available or allowed in this read-only pass. These are listed explicitly in
  every deliverable and must be closed before claiming a pilot passed.

No test suite was executed against a product, no hosted environment was contacted, and no claim is
made that a checked-in test currently passes. Checked-in tests are cited as **existing baseline
coverage**, not as fresh results.

## Source revisions inspected

| Repository / checkout | Branch | HEAD | Role in this audit |
| --- | --- | --- | --- |
| `design` | `main` | `3de3e0ab585b` | Design system package, hub and tests |
| `kasitek-labs/kastek` | `feat/nexus-persistent-chat` | `28b9ed4b9184` | Active product monorepo (Nexus, Spectra, Ripple, Vessel, Agents, Console, Admin, Labs, Docs) |
| `kasitek-labs/kastek-marketing-local` | `main` | `efe418045311` | Older shallow duplicate checkout; not an adoption target |
| `kasitek-labs/agents` | `main` | `b5642e58ed8f` | Headless Agents server/API/SDK; UI retired |
| `kasitek-labs/evals` | `main` | `e995391c1276` | Headless Evals engine consumed by Spectra |
| `kasitek-labs/execution` | `main` | `47855deda661` | Rust engine with embedded developer run inspector |
| `kasitek-labs/kasitek-bench-lab` | `main` | `f2faa8b7d1bd` | Private benchmark cockpit; out of customer scope |
| `kasitek-labs/memory`, `runtime`, `engineering` | `main` | see log | No customer frontend found |

The KasiTek monorepo checkout is on a feature branch. Findings reflect that checkout; confirm
against `main` before opening implementation PRs.

During this pass other work appeared in the shared `design` working tree outside `docs/adoption/`
(for example modified `packages/design/src/*` and new `docs/themes.md` / `layout` / `advancedTable`
files). This audit is based on the inspected source/HEAD `3de3e0ab585b` plus the files read at that
time; it does not claim the final working tree is unchanged. Re-check component capabilities
(especially #15/#17) against the final artifact before implementing pilots.

## Executive findings

1. **Five active product interfaces plus shared Console/Admin/sites and the Agents interface.**
   Nexus (`products/cloud/web`), Spectra (`products/spectra/web`), Ripple
   (`products/growth/web`), Vessel (`products/agency/web`), Agents (`products/agents/web`),
   Console (`apps/console`), Admin (`apps/admin-site`), Labs (`apps/labs-site`) and Docs
   (`apps/docs`) are all present. `@kasitek-labs/design` has **zero** references in the KasiTek
   monorepo today.
2. **There are two shared UI systems, not one.** `@kasitek-labs/design` (design repo) and
   `@kasitek-labs/ui` (kastek `packages/ui`) overlap on buttons, inputs, dialogs, tables, tabs,
   selects, badges, cards, avatars, checkboxes, switches, tooltips, progress, radio groups and
   appearance. Their appearance models, storage keys, accent vocabularies and theming mechanisms
   differ. Vessel additionally keeps **58 local UI implementation files**; Growth keeps 26 (22
   one-line re-exports), Agents 10 (9 re-exports), and Admin 16.
3. **Nexus and Spectra are the right first pilots but have different missing capabilities.**
   Nexus needs the shell, chat/conversation, approvals and activity primitives; design's chat
   family covers a large part but not the full persistent-chat sidebar/draft-live workflow.
   Spectra needs dense tables and comparison analytics; design's `DataTable` supports consumer
   sorting only and charts are single-series, so #17/#15 work is a real prerequisite, not a
   formality.
4. **Several prerequisites are still open.** The visual direction (#5), stable package contract and
   distribution (#7/#11/#24), and automated accessibility/visual/package regression checks (#25)
   are not closed in the README. The package is `private: true` at `0.1.0-alpha.0` and is consumed
   only by its own hub. Pilot plans therefore start behind reversible flags after those gates, and
   record what can be prepared now versus what is blocked.
5. **Deployment/CI coverage is uneven.** In the inspected kastek workflows, `monorepo.yml` selects
   Growth, Agents, Agency, Analytics, Billing, Labs, Admin and Spectra, but not Nexus (`cloud`) or
   Console; `deploy-frontends.yml` covers Growth, Agency, Agents, Admin, Labs and Docs, not Nexus,
   Spectra or Console. Hosting cutover is explicitly deferred. Any pilot rollout must define its
   build artifact, flag and rollback path rather than assume existing CD covers it.
6. **The biggest rollback advantage is that all pilots are UI-only.** Product backends, schemas,
   sessions, pairing, permissions and tenant data remain authoritative and unchanged. Rollback can
   be a dependency/import revert plus redeploy of the previous frontend artifact; no data migration
   is required.

## Fixture use

All synthetic fixtures are in [fixtures/](fixtures/). They contain deterministic IDs, `.test` email
addresses, loopback endpoints or `fixture://` references, and no credentials or customer records.
Validate them locally with:

```sh
node docs/adoption/fixtures/validate.mjs
```

Each fixture declares the pilot issue, the workflows to accept, expected observable outcomes, the
accessibility/responsive matrix to run, and the rollback trigger. Product teams must still supply
local test servers or existing in-memory/fixture backends; the fixtures never instruct a test to
call a real service.

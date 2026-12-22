# #30 — Reversible migration plan: Vessel and white-label isolation

**Status:** planned, blocked on #28; no product edits made.
**Target:** `kastek/products/agency/web` (`tenant-portal`, Vessel), React 19 + Vite + Tailwind.
**Primary fixture:** [fixtures/vessel-whitelabel.json](../fixtures/vessel-whitelabel.json)
**Acceptance workflow IDs:** `VS-BRAND-01`, `VS-ISOLATION-01`, `VS-AGENT-01`, `VS-PREFS-01`,
`VS-ROLLBACK-01`.

## Goal and scope

Migrate Vessel portal surfaces to the approved design system while proving tenant white-label
isolation is preserved or improved. Vessel has 58 local UI implementation files, a Tailwind/Radix
stack, separate user appearance preferences and tenant branding applied as inline CSS variables.
The pilot must keep tenant API, host/domain resolution, auth, permissions and client data untouched.

Pilot surface:

1. Agency shell/navigation for partner and tenant portal contexts (desktop/mobile, account,
   app switcher, settings appearance route).
2. Tenant-branded portal header/theme layer: display name, logo, primary/secondary colors mapped
   safely into design tokens while preserving contrast/focus/status meanings.
3. Client-agent conversation surfaces that already consume `@kasitek-labs/ui/agent` (only if #28
   approves design equivalents; otherwise keep `@kasitek-labs/ui/agent` and migrate shell/controls
   around it).
4. Representative shared controls used by clients/leads/conversations (buttons, forms, cards,
   badges, dialogs, empty/error states, tables) replacing local `components/ui` copies where
   parity is proven.

**Explicit non-goals:** no changes to `products/agency/api`, `api-client`, database/migrations,
tenant domain/auth logic, permissions, branding data model or live tenant branding. Do not delete
the 58 local UI files until a screen-by-screen replacement passes; leave unused ones for later #31.

## Prerequisites

| Gate | Requirement |
| --- | --- |
| #28 | Approved API/version and relationship with `@kasitek-labs/ui/agent`. |
| #35 | Customisation policy defining tenant accent/logo constraints and contrast rules. |
| #25 | Accessibility/visual regression automation including contrast/focus checks. |
| Distribution | Pinned package consumption; Vessel build chain currently builds `@kasitek-labs/ui`. |
| Baseline | Tenant isolation test plan + fresh baseline of `test:server` and portal flows; currently no broad portal browser suite found. |

## Implementation stages

1. **Baseline and isolation matrix.** With synthetic tenants (two different brands, overlapping
   local IDs), capture before screenshots/flows for partner portal, tenant portal, client
   conversation and appearance. Record current `test:server` and build output. Document tenant
   host/domain switching behavior and storage/cache keys.
2. **Flag and dependency.** Add pinned design dependency/stylesheet and default-off flag (suggested
   `VITE_VESSEL_DESIGN_PILOT=1`) scoped to pilot shell/branding/controls. Keep existing local UI
   and `@kasitek-labs/ui/agent` imports intact when off.
3. **Branding adapter.** Build a narrow adapter that maps tenant branding (`displayName`,
   `logoUrl`/fixture ref, validated `primaryColor`/`secondaryColor`) to design CSS custom
   properties/tokens without overriding semantic status/danger/focus tokens. Validate colors
   (reject unsafe values, ensure readable contrast for text/focus/primary states); keep tenant
   branding separate from user appearance preferences. Never let tenant A values persist into
   tenant B on scope/domain switch.
4. **Shell/navigation.** Migrate agency shell to design `AppShell`/`Sidebar`/switchers while
   keeping tenant host context, partner/client navigation, role visibility, mobile drawer and
   sign-out in Vessel. Ensure branding header/logo renders correctly in both themes.
5. **Shared controls.** Replace local button/input/card/badge/dialog/feedback controls on pilot
   screens only, mapping variants and `asChild`/form behavior. Verify focus trap/return, portal
   stacking, validation errors and disabled/loading states.
6. **Agent surfaces.** If design chat/execution is approved for Vessel, map via adapter and test
   conversation/composer/execution/approval; otherwise retain `@kasitek-labs/ui/agent` and record
   the coexistence boundary in #28. Do not duplicate agent execution logic.
7. **Isolation and acceptance.** Run fixture isolation matrix, existing server test, build and
   acceptance workflows; compare evidence, rehearse rollback, hand off.

## Acceptance fixtures and verification

Fixture `vessel-whitelabel.json` defines two synthetic tenants with distinct brands and identical
local IDs, partner/client users, clients, agents and conversations. Serve branding/logo via local
fixture data (`fixture://` refs or inline data), never external URLs or real tenant data.

Required assertions:

- **VS-BRAND-01:** tenant A/B branding (name/logo/colors) applies to their own portal; primary/
      secondary colors preserve readable contrast, focus ring, hover and status meanings; both
      themes; logo fallback when missing; no tenant color overrides danger/success semantics.
- **VS-ISOLATION-01:** switching tenant/domain/user clears incompatible selections/caches; tenant A
      cannot see tenant B clients/conversations/agents with overlapping IDs; browser storage/state
      contains no tenant B data after switch; denied/deep-link states reveal no restricted names.
- **VS-AGENT-01:** client-agent conversation/composer/execution view renders authorized synthetic
      data; read-only/denied states; no credentials in DOM/storage; no external calls.
- **VS-PREFS-01:** user appearance preferences (theme/accent/density) remain separate from tenant
      branding, persist correctly, and survive flag toggling/rollback without reset.
- **VS-ROLLBACK-01:** flag off restores legacy UI with tenant branding and data unchanged.

Run existing Vessel `test:server`, typecheck/build, and any local portal browser checks added for
the pilot; confirm no API/schema/migration changes.

## Reversible rollout and rollback

- **Flag:** `VITE_VESSEL_DESIGN_PILOT` (or equivalent), default off; old local UI and
  `@kasitek-labs/ui/agent` remain in artifact.
- **Staged enablement:** local synthetic tenants → internal preview → approved pilot tenant(s)
  only after #28/#35. No live tenant branding changes without separate approval.
- **Rollback triggers:** any cross-tenant data/branding leak, contrast/focus failure, preference
  loss, auth/domain regression, console/network error, or build/perf regression.
- **Rollback:** flag off or revert imports/dependency, rebuild, redeploy previous artifact. Tenant
  data/branding model and database untouched; user preference keys preserved.

## Evidence to close #30

- [ ] Before/after screenshots and interaction results for both synthetic tenants, both themes,
      320px/200% zoom and mobile drawer, synthetic data only.
- [ ] Isolation matrix results proving no cross-tenant visibility/state/branding leakage.
- [ ] Contrast/focus/status color validation evidence for tenant brand combinations.
- [ ] Fresh output of Vessel test/build and #25 checks; bundle/performance comparison.
- [ ] Confirmation of no API/database/tenant model changes.
- [ ] Rollback rehearsal with flag off.

## Outstanding manual checks

- [ ] Confirm #28 decision and whether Vessel keeps `@kasitek-labs/ui/agent` for execution views.
- [ ] Confirm tenant branding policy (#35): allowed color formats, contrast requirements, logo
      constraints, fallback behavior and custom-domain implications.
- [ ] Establish an isolated local Vessel test environment with synthetic tenants and verify host/
      domain routing; existing automated coverage is limited to server tests.
- [ ] Confirm storage/cache behavior across tenant domain switches (browser origin/storage keys).
- [ ] Confirm pilot tenant selection and approval for preview only; no live branding change.

# AGENTS.md — KasiTek Design

Instructions for coding agents working in this repository and in any product
repository that consumes `@kasitek-labs/design`. Read the reusable skill at
[`skills/kasitek-design/SKILL.md`](skills/kasitek-design/SKILL.md) before
changing UI code.

## Version discovery and imports

- Discover the installed version before coding: run
  `npm ls @kasitek-labs/design --depth=0` and read
  `node_modules/@kasitek-labs/design/package.json` (`version` and `exports`).
  The package is currently an unpublished alpha; do not guess a registry version.
- Import UI only from public entries: `@kasitek-labs/design` and documented
  subpaths (`/table`, `/chat`, `/editor`, `/brand`, `/integrations`, `/shell`,
  `/charts`, `/icons`). Never import `/src`, `/dist/*` or a local duplicate.
- Import `@kasitek-labs/design/styles.css` once at the application root. Wrap
  views in `DesignProvider`; let it supply mode, accent, density and sizes.

## Design rules

- Reuse the shared component before adding CSS or a local component. For a
  missing capability, open a proposal in `Kasitek-Labs/design` with a keyboard
  example and tests instead of maintaining a fork.
- Never use raw colour literals, named CSS colours, global element selectors,
  `.kt-*` internal overrides or redefinitions of `--kt-*` tokens in consumer code.
  Use `--kt-*` tokens (for example `var(--kt-surface)`, `var(--kt-ink)`) and
  provider props. Status tones, the visible focus ring and the 11px text floor
  are required and cannot be overridden.
- Keep domain behaviour local: data fetching, routing, identity, permissions,
  storage, secrets, network calls and record changes belong to the product.
  Shared components emit callbacks and controlled state.
- Make destructive actions explicit (`ConfirmationDialog` with `tone="danger"`,
  specific action label and safe initial focus). Keep accessible names on all
  controls, including icon-only `IconButton`s. Check 320px reflow and enlarged
  text; confine wide scrolling to the library's scroll regions.
- Follow [`docs/design-direction.md`](docs/design-direction.md) and the
  customisation matrix on the hub Standards page. Quiet copy, sentence case,
  specific labels and actionable errors.

## Compliance and exceptions

Run the local compliance check for consumer code:

```bash
node scripts/quality/check-design.mjs
```

From another repository, point at your consumer paths using the checker from
the design repository:

```bash
node <design-repo>/scripts/quality/check-design.mjs \
  --root . \
  --config <design-repo>/scripts/quality/compliance.config.json \
  --path src
```

Diagnostics include `file:line:column`, the rule, a source snippet, a fix and a
docs link. New violations must be fixed; do not add them to the baseline.
Existing debt lives in [`docs/quality/compliance-baseline.json`](docs/quality/compliance-baseline.json)
and is refreshed only after review. Deviations need a scoped entry in
[`docs/quality/exceptions.json`](docs/quality/exceptions.json) with `owner`,
`reason`, `paths`, `rule`, `expires` and a tracking issue. Expired or malformed
exceptions fail the check. See
[`docs/quality/compliance.md`](docs/quality/compliance.md).

## Verification before finishing UI changes

1. `npm run build` (package declarations, assets and hub).
2. `npm test` (hub, consumer, controls, dates, navigation, editor, shell, charts
   and conversation suites) when working in this repository.
3. `node scripts/quality/check-design.mjs` and
   `node scripts/quality/test-compliance.mjs`.
4. `node scripts/quality/verify-package.mjs`,
   `node scripts/quality/check-budgets.mjs` and
   `node scripts/quality/check-selective.mjs` for package or export changes.
5. `node scripts/quality/check-a11y.mjs` and
   `node scripts/quality/check-visual.mjs` when the hub changes. Update visual
   baselines only locally with `--update-baselines` after visual review; never in
   CI. Complete the manual review in
   [`docs/quality/accessibility-review.md`](docs/quality/accessibility-review.md).
6. For release preparation, run `node scripts/quality/rehearse-release.mjs`
   offline. Never publish, deploy or change product repositories from this
   work without separate approval. See
   [`docs/quality/versioning-and-distribution.md`](docs/quality/versioning-and-distribution.md)
   and [`docs/quality/release-rehearsal.md`](docs/quality/release-rehearsal.md).

Fixtures must use synthetic data only. Never commit credentials, customer
records or private source into tests, screenshots or the read-only catalogue.

## Repository ownership notes

- `packages/design/` is the source of truth for tokens, components and assets.
- `apps/site/` is the private Brand & Design Hub consumer; its legacy debt is
  baselined and exceptions expire.
- `scripts/quality/` owns local quality checks and fixtures; `.github/workflows/`
  owns CI; `docs/quality/` owns policies and evidence; `skills/kasitek-design/`
  owns the portable agent skill.
- Do not edit generated or shared `dist/` output by hand; rebuild from source.

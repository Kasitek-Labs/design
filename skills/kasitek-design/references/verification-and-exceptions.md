# Verification and exceptions

## Local checks

From the design repository root:

```bash
npm run build
npm test
node scripts/quality/check-design.mjs
node scripts/quality/test-compliance.mjs
node scripts/quality/verify-package.mjs
node scripts/quality/check-budgets.mjs
node scripts/quality/check-selective.mjs
node scripts/quality/check-a11y.mjs
node scripts/quality/check-visual.mjs
node scripts/quality/rehearse-release.mjs
```

In a consumer repository run the checker from the design checkout against your
source paths:

```bash
node <design-repo>/scripts/quality/check-design.mjs \
  --root . \
  --config <design-repo>/scripts/quality/compliance.config.json \
  --path src
```

The check reports raw colours, unsupported `.kt-*`/`--kt-*` overrides,
deprecated/private import paths and duplicate primitives with file, line,
column, snippet, fix and docs link. Token definitions and generated assets are
excluded by config; consumer code is the target.

## Exceptions

New violations must be fixed. If a documented deviation is truly needed, add an
entry to your consumer exception file (same schema as
`docs/quality/exceptions.json`):

```json
{
  "id": "unique-id",
  "rule": "no-raw-colour",
  "paths": ["src/some/file.tsx"],
  "owner": "Named owner or team",
  "reason": "Why the deviation is required and how it will be removed.",
  "expires": "2027-03-31",
  "issue": "https://github.com/Kasitek-Labs/design/issues/38"
}
```

Rules for exceptions:

- Required: unique `id`, valid `rule`, at least one scoped `paths` glob, named
  `owner`, written `reason`, valid `expires` (`YYYY-MM-DD`). Valid through the
  expiry date; fails the day after.
- Keep them narrow; `*` path globs and missing owners/expiry fail validation.
- Expired exceptions fail CI with the owner and date. Renew only after review.
- Existing debt in the design repo is tracked separately in
  `docs/quality/compliance-baseline.json`; refreshing the baseline requires
  review and must not hide new violations.

## Manual accessibility review (WCAG 2.2 AA)

Automated checks cover accessible names, labels, alt text, duplicate ids and
aria references, but not everything. For user-facing changes also complete the
checklist in `docs/quality/accessibility-review.md`: keyboard order, visible
focus, overlay focus trap and restore, contrast, 200% zoom/320px reflow, reduced
motion, form errors and assistive technology (VoiceOver/NVDA). Record browser,
theme, viewport and any exception owner/expiry.

## Visual regression policy

`check-visual.mjs` compares deterministic Chromium screenshots of the built hub
against reviewed baselines in `scripts/quality/visual-baselines/`. CI is
compare-only. To update after a reviewed visual change, run locally:

```bash
node scripts/quality/check-visual.mjs --update-baselines
```

Review the changed PNGs, document why in the PR and commit them with the code
change. CI refuses baseline updates; failures upload `artifacts/visual/` actual,
expected and diff images. Browser and font versions are pinned by the lockfile
and CI environment.

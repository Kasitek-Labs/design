# Quality policies and evidence

Local and CI guardrails for issues #22, #23, #24, #25, #38, with preparation
for #7, #11 and #34. Nothing here publishes, deploys or edits product repos;
CI workflows request read-only repository permissions.

- [`compliance.md`](compliance.md) — design compliance rules, diagnostics,
  scoped exceptions (`exceptions.json`), baseline debt
  (`compliance-baseline.json`) and fixture tests (#38).
- [`visual-regression.md`](visual-regression.md) — pinned browser/font inputs,
  deterministic screenshot views, failure artifacts and baseline update policy.
- [`accessibility-review.md`](accessibility-review.md) — manual WCAG 2.2 AA
  checklist, record template and current review status.
- [`versioning-and-distribution.md`](versioning-and-distribution.md) — review
  roles, licensing, semver/token deprecation, registry access and upgrade/rollback
  policy (#24).
- [`package-contract.md`](package-contract.md) — package boundaries, exports,
  frozen install/types/packed consumer/selective budgets and open #11 work.
- [`release-rehearsal.md`](release-rehearsal.md) — safe offline release
  rehearsal script/workflow and release decision hold (#34).
- [`read-only-catalogue-evaluation.md`](read-only-catalogue-evaluation.md) —
  #23 prototype, comparison, costs and defer decision; manifest prototype is
  `catalogue-manifest.prototype.json`.
- [`skill-fixture-review.md`](skill-fixture-review.md) — #22 skill/AGENTS
  deliverables and API-key fixture verification.
- [`../AGENTS.md`](../AGENTS.md) / `skills/kasitek-design/` — reusable agent
  guidance.

## Commands

```bash
npm run build
npm test
node scripts/quality/check-design.mjs
node scripts/quality/test-compliance.mjs
node scripts/quality/verify-package.mjs
node scripts/quality/check-budgets.mjs
node scripts/quality/check-selective.mjs
node scripts/quality/evaluate-catalogue.mjs
node scripts/quality/check-a11y.mjs
node scripts/quality/test-quality.mjs
node scripts/quality/test-skill-fixture.mjs
node scripts/quality/check-visual.mjs
node scripts/quality/rehearse-release.mjs
```

Suggested package scripts for the parent to add (not edited by this work):
`quality`, `quality:fixtures`, `quality:package`, `quality:budgets`,
`quality:a11y`, `quality:visual`, `quality:rehearse` invoking the corresponding
`node scripts/quality/...` commands above.

## CI workflows

- `.github/workflows/quality.yml` — frozen `npm ci`, pinned Node/Chromium/font
  version log, build, compliance + fixtures, packed consumer/types, budgets,
  selective imports, catalogue validation, existing suites, a11y, quality
  fixtures, skill fixture, visual regression compare and artifact upload.
- `.github/workflows/release-rehearsal.yml` — manual `workflow_dispatch` only;
  warms cache, runs the offline rehearsal script, uploads candidate/report;
  no publish step and read-only permissions.

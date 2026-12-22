# Design system compliance checks (#38)

`scripts/quality/check-design.mjs` is the local and CI guardrail for consumer
code. It runs without network or a build and turns each deviation into an
actionable diagnostic: `file:line:column`, rule, source line, fix and docs link.

```bash
node scripts/quality/check-design.mjs            # human diagnostics
node scripts/quality/check-design.mjs --json     # CI/machine output
node scripts/quality/check-design.mjs --help     # options
```

Run it from the repository root or point `--root`/`--path` at a consumer
repository. Token definitions (`packages/design/src/**`) and generated assets
(`generated-marks.ts`, marks, images/fonts) are excluded by default; the
default scope in this repository is the hub consumer `apps/site/src`.

## Rules

| Rule | Catches | Required replacement |
| --- | --- | --- |
| `no-raw-colour` | Hex, `rgb()/hsl()/hwb()/lab()/lch()/oklab()/oklch()/color()` literals and common named CSS colours in consumer CSS/TSX style contexts. Comments are ignored. | `var(--kt-*)` tokens or `DesignProvider` accent/mode props. |
| `no-unsupported-override` | Selectors targeting `.kt-*` runtimes and declarations redefining `--kt-*` tokens in consumer CSS/TSX. | Public component props; own wrapper classes for layout; provider props for appearance. |
| `no-deprecated-import` | Import/export paths matching configured legacy patterns (`@kasitek-labs/design/dist*`, `/src*`, unscoped `kasitek-design*`). | Public `@kasitek-labs/design` subpaths. |
| `no-duplicate-primitive` | Local declarations or non-design imports of known primitive names (`Button`, `Modal`, `DataTable`, `ChatComposer`, …). | The shared `@kasitek-labs/design` entry listed in the diagnostic. |

The rules are configured in [`scripts/quality/compliance.config.json`](../../scripts/quality/compliance.config.json);
`rules` entries can add release-specific deprecated paths or extend the
primitive map without changing code. `--path <dir>` (repeatable) overrides the
configured roots for product repositories while reusing the same rule set:

```bash
node <design-repo>/scripts/quality/check-design.mjs \
  --root . \
  --config <design-repo>/scripts/quality/compliance.config.json \
  --path src
```

Diagnostics are deterministic: each violation has a fingerprint derived from
rule + relative file + normalized source line. Line numbers are shown for
action, while fingerprints keep a moved line matched to its baseline entry.

## Existing debt vs. expiring exceptions

The repository had legacy site debt before the checks existed. It is tracked
separately so new violations fail immediately without blocking unrelated work:

- **Baseline** — [`docs/quality/compliance-baseline.json`](compliance-baseline.json)
  contains `{rule, file, fingerprint, count, sample}` entries grouped by owner
  and `reviewBy` date. Entries suppress only that exact count. An expired
  `reviewBy` fails the check and stops suppressing anything. Refresh only after
  review:

  ```bash
  node scripts/quality/check-design.mjs \
    --write-baseline --owner "KasiTek Design maintainers" --review-by 2027-06-30
  ```

  The refreshed file is deliberately a reviewed diff; add no new debt just to
  make CI green. Prefer fixing or a scoped exception.
- **Exceptions** — [`docs/quality/exceptions.json`](exceptions.json) documents
  intentional deviations. Every entry requires `id`, `rule`, non-empty scoped
  `paths`, named `owner`, written `reason`, valid `expires` (`YYYY-MM-DD`
  inclusive) and preferably an `issue`. Unknown rules, duplicate ids, missing
  owners/reasons, wildcard empty paths, malformed or expired dates fail
  validation. Expiry reports the owner and date. Active entries that match
  nothing produce a warning so the register stays accurate.
- **Exit codes** — `0` only when there are no new violations and no config
  errors; `1` for new violations, expired/malformed exceptions, expired
  baselines or malformed config. Warnings do not fail.

Current active exception:
`docs-colour-reference-pages` covers the raw colour values printed as data on
the Brand and Foundations reference pages; owned by KasiTek Design maintainers,
expires `2027-03-31`.

## Fixtures and verification

`node scripts/quality/test-compliance.mjs` runs static fixtures in
`scripts/quality/fixtures/compliance/`:

- `passing` — clean imports, provider, tokens and comment-only colour; exits 0.
- `failing` — every rule in both CSS and TSX, verifies line/column, hints,
  fingerprints and human diagnostics (`src/BadStyles.css:2:17 error no-raw-colour`).
- `scope` — token definitions and generated files inside excluded folders are
  skipped.
- `exceptions` — future exception suppresses through its expiry date; expired
  exception fails with owner/date; missing owner, invalid date, unknown rule
  and wrong-scope entries are rejected; stale exceptions warn.
- `baseline` — tracked debt suppresses; a new violation still fails; expired
  baseline reports the owner; `--write-baseline` works in a temporary copy.
- Repository self-check — passes at the recorded review date with debt tracked
  and the active exception applied.

CI runs the live check (real date, so expiry is enforced) and these fixtures in
`.github/workflows/quality.yml`. Consumer changes fail on new violations; check
before requesting review to see the exact source line and replacement.

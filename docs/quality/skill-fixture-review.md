# Reusable skill and API-key fixture review (#22)

Deliverables:

- [`AGENTS.md`](../../AGENTS.md) — repository and consumer agent instructions:
  version discovery, public imports, design rules, local compliance check,
  exception ownership/expiry, verification and boundaries.
- [`skills/kasitek-design/SKILL.md`](../../skills/kasitek-design/SKILL.md) —
  portable skill with references for component selection, appearance/tokens and
  verification/exceptions.
- Clean fixture under `scripts/quality/fixtures/api-key-screen/` built from the
  skill/installed docs using only `@kasitek-labs/design` public entries and
  `react`, with synthetic data and no credentials.

## Fixture behaviour

- API key list uses shared `DataTable` with controlled sorting; create action
  opens a focus-trapped `Modal` with a labelled `TextField` and validation error.
- Successful creation reveals a synthetic one-time key in a `PasswordField`
  (masked input, one-time warning); the fixture never generates or stores real
  secrets.
- Revoke uses `ConfirmationDialog` with `tone="danger"`, object-specific title
  and action label, consequence text and `initialFocus="cancel"`. Cancel keeps
  the row; confirm removes it and announces via `ToastRegion`.
- Layout CSS is `.api-keys-*` only with `--kt-*` tokens; no raw colours, no
  `.kt-*` selector overrides, no local duplicate primitives.

## Verification (`node scripts/quality/test-skill-fixture.mjs`)

The test script:

1. Runs `check-design.mjs` on the fixture (0 violations) and statically checks
   imports/composition (only public package entries, no raw `<button>/<input>`,
   styles imported once at root).
2. Packs `@kasitek-labs/design` into a clean temporary consumer (no workspace
   aliases), type-checks the fixture with `tsc` against packed declarations and
   builds it with Vite from the packed tarball.
3. Runs `check-a11y.mjs` on the built fixture (no missing accessible names).
4. Drives the workflow in Chromium: create validation → one-time reveal → row
   added; cancel revoke keeps the row and initial focus is `Keep key`; confirm
   revoke removes the row and shows the toast; 320px viewport + 200% text has no
   horizontal page overflow; no console errors/external requests.
5. All 8 checks pass at the recorded checkpoint.

Limitations: this is a clean single-page fixture, not a product migration. It
does not prove integration with product auth/storage or a real assistive
technology session; see `accessibility-review.md` for manual AT review.

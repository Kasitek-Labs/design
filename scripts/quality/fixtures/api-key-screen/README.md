# API key screen skill fixture (#22)

A clean-room fixture built from `skills/kasitek-design/SKILL.md` and the installed
documentation. Synthetic data only; it never contains real credentials.

- UI imports come only from `@kasitek-labs/design` and its public subpaths.
- Layout CSS uses `.api-keys-*` classes and `--kt-*` tokens only.
- Creation uses `Modal` + labelled `TextField`; one-time key reveal uses
  `Modal` + `PasswordField`; revocation uses `ConfirmationDialog` in `danger`
  tone with initial focus on the safe action.
- `scripts/quality/test-skill-fixture.mjs` packs the package, type-checks and
  builds this fixture, then drives it in Chromium at desktop and 320px widths.

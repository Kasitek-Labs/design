---
name: kasitek-design
description: Use when building or reviewing KasiTek product interfaces with @kasitek-labs/design. Covers version discovery, public imports, component selection, appearance tokens, exceptions, accessibility and local verification.
---

# KasiTek Design

Use this skill to build UI with the shared `@kasitek-labs/design` package and
the current docs hub instead of inventing primitives or colour.

## 1. Discover the installed version

Before writing imports, confirm what is actually installed:

```bash
npm ls @kasitek-labs/design --depth=0
node -p "require('./node_modules/@kasitek-labs/design/package.json').version"
```

Read the installed `package.json` `exports` map for available subpaths. The
current line is an unpublished `0.1.0-alpha.0`; consumers install a local
tarball or a version pinned in their lockfile. Never guess a newer version or
import from `/src`, `/dist/*` or a prototype package name such as
`kasitek-design` — those imports are deprecated and fail compliance.

## 2. Set up the provider and styles

```tsx
import { DesignProvider, Button, TextField } from "@kasitek-labs/design";
import "@kasitek-labs/design/styles.css";

export function SaveForm() {
  return (
    <DesignProvider mode="system" accent="nexus" density="compact">
      <TextField label="Project name" required />
      <Button variant="primary" type="submit">Save</Button>
    </DesignProvider>
  );
}
```

- Import `@kasitek-labs/design/styles.css` once at the app root, before host CSS
  overrides for layout only.
- `DesignProvider` owns mode (`system`/`light`/`dark`), accent
  (`teal`/`nexus`/`spectra`/`ripple`/`vessel`), density, and independent
  `uiSize`, `contentSize` and `codeSize`. Products supply persisted preferences.
- Library styles are scoped to `.kt-design` and `.kt-*`. Never target `.kt-*`
  internals, define global element styles from the library, or redefine
  `--kt-*` tokens in consumer code.

## 3. Select shared components

Use public entries; keep business logic local.

| Need | Use |
| --- | --- |
| Actions, forms, cards, badges, modals, core feedback | `@kasitek-labs/design` (`Button`, `IconButton`, `TextField`, `PasswordField`, `Select`, `Switch`, `Badge`, `Callout`, `Card`, `Modal`, `ConfirmationDialog`, toasts, states) |
| Sortable/controlled data tables | `@kasitek-labs/design/table` `DataTable` |
| Chat composer and conversation UI | `@kasitek-labs/design/chat` |
| Markdown, code, editor, upload and split panes | `@kasitek-labs/design/editor` |
| Product marks and brand SVG helpers | `@kasitek-labs/design/brand` |
| Provider/tool integration marks | `@kasitek-labs/design/integrations` |
| Application shell, sidebar, switchers, settings | `@kasitek-labs/design/shell` |
| Single-series metrics/charts | `@kasitek-labs/design/charts` |
| Lucide icons re-exported by the library | `@kasitek-labs/design/icons` |

See [references/components.md](references/components.md) for common props and
accessibility notes. Read the documentation hub (`apps/site` in the design repo)
or the installed package's declarations for the full API. The optional
read-only catalogue prototype in `docs/quality/catalogue-manifest.prototype.json`
is an experiment, not a substitute for installed docs.

### Reuse, extend, propose

1. Reuse a shared component. Configure it with props, not selector overrides.
2. If a shared state is missing across products, propose extending the shared
   component in `Kasitek-Labs/design`.
3. Propose a new primitive with a keyboard path, accessibility notes, examples
   and tests when the interaction is genuinely new. Do not fork a local Button,
   Modal, TextField or Table.
4. Keep domain data, routing, permissions, identity, storage, external actions
   and secret handling in the consumer. Shared components emit callbacks and
   controlled values.

## 4. Handle appearance and exceptions

Use `--kt-*` CSS variables for layout-adjacent styling (`var(--kt-pad)`,
`var(--kt-surface)`, `var(--kt-line)`). Do not use raw hex/rgb/hsl or named
colours. Status meanings, the visible `:focus-visible` ring and the 11px text
floor are required; see [references/appearance-and-tokens.md](references/appearance-and-tokens.md).

If a deviation is unavoidable, add a scoped entry to the consumer's exception
register (pattern in `docs/quality/exceptions.json`) with `owner`, `reason`,
`rule`, `paths`, `expires` (ISO date) and an `issue`. Exceptions expire and are
checked by CI; never widen scope or rewrite the baseline to hide new debt.

## 5. Verify

Run the local compliance checker from your repository using the design repo's
checker and config (or `node scripts/quality/check-design.mjs` inside the design
repo):

```bash
node <design-repo>/scripts/quality/check-design.mjs \
  --root . \
  --config <design-repo>/scripts/quality/compliance.config.json \
  --path src
```

Diagnostics report `file:line:column`, rule, snippet, fix and docs path. Fix
violations rather than suppressing them.

Then verify:

- Build/typecheck and the product's test suite; in the design repo run
  `npm test`.
- Exercise the primary flow with the keyboard, Escape to dismiss overlays, focus
  restoration and a destructive confirmation. Check 320px/reflow and 200% text.
- Check labels and icon-only `IconButton` labels; no placeholder-only fields.
- Use the manual WCAG 2.2 AA checklist in
  `docs/quality/accessibility-review.md` for user-facing changes.
- If the design hub changed, compare visuals with
  `node scripts/quality/check-visual.mjs`; update baselines only locally after
  review, never in CI.

References:
- [components.md](references/components.md)
- [appearance-and-tokens.md](references/appearance-and-tokens.md)
- [verification-and-exceptions.md](references/verification-and-exceptions.md)

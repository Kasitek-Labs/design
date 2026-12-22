# Appearance, tokens and responsive rules

## Ownership matrix (from #35)

| Tier | Areas | Rule |
| --- | --- | --- |
| Required | Status colours, focus ring, 11px text floor, core primitives, confirmation semantics | Preserve exactly; every deviation needs a scoped, expiring exception. |
| Configurable | Product accent (`teal`, `nexus`, `spectra`, `ripple`, `vessel`), colour mode, density, independent `uiSize` / `contentSize` / `codeSize` | Use `DesignProvider` props or `tenantBrand` when documented; never hand-edit `.kt-*` CSS. |
| Product-owned | Data, routing, permissions, navigation destinations, identity, storage, side effects | Keep in the consuming application. |

## Tokens

Use CSS variables exposed on `.kt-design` rather than raw colours:

- Surfaces/ink: `--kt-bg`, `--kt-canvas`, `--kt-surface`, `--kt-hover`,
  `--kt-line`, `--kt-strong`, `--kt-ink`, `--kt-muted`, `--kt-green`,
  `--kt-red`, `--kt-on-accent`, `--kt-accent`, `--kt-soft`.
- Sizing: `--kt-ui`, `--kt-content`, `--kt-code`, `--kt-sm`, `--kt-caption`,
  `--kt-control`, `--kt-inset`, `--kt-pad`, `--kt-radius`, `--kt-mono`.
- Use `var(--kt-*)` in your own layout classes; do not declare `--kt-*` in
  consumer CSS or inline styles. Token definitions live in
  `packages/design/src/styles.css` and are excluded from consumer scans.

## Typography and density

Sizes are in `rem` so browser zoom and user root font size work. Defaults are
UI 14, content 15 and code 13; changing one does not change the others.
Density (`compact`/`comfortable`) adjusts spacing/control height independently.
Respect the 11px minimum and allow rows, buttons and labels to wrap or grow.

## Layout and motion

- Design at 320px, 390px, 768px, 1280px and 200% zoom; avoid page-level
  horizontal scroll. Confine wide content scrolling to `.kt-scroll` or content
  that legitimately requires it (tables, code, diffs).
- Keep touch/click targets at least 24px (library controls are larger).
- Respect `prefers-reduced-motion: reduce`; never rely on motion to convey state.
- Test both themes and at least one product accent when changing shared chrome.
- Writing: sentence case, verb-led actions, specific errors with recovery and
  no redundant helper paragraphs. Follow `docs/design-direction.md`.

## Tenant branding

Products may supply a contrast-checked tenant accent through the documented
`tenantBrand` provider path when available. Tenant colour cannot replace status
meanings, remove focus rings, lower contrast, or become a global CSS override.

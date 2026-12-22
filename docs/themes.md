# Themes, tokens and responsive foundations

This document covers the portable foundation tokens (#9), `DesignProvider`
and tenant-safe themes (#10), and the responsive/interaction rules (#37).
Existing `Appearance` values, CSS variable names and defaults are unchanged;
new preferences are additive and optional for persisted v1 objects.

## DesignProvider

```tsx
import { DesignProvider, Button } from "@kasitek-labs/design";
import "@kasitek-labs/design/styles.css";

<DesignProvider
  mode="system" // system | light | dark
  accent="vessel" // teal | nexus | spectra | ripple | vessel
  density="comfortable" // comfortable | compact
  uiSize={14}
  contentSize={15}
  codeSize={13}
  contrast="system" // system | normal | high
  motion="system" // system | reduce
  tenantBrand={{ accent: { light: "#0f5f8f", dark: "#8fd3ff" } }}
>
  <Button variant="primary">Save</Button>
</DesignProvider>;
```

`mode`, `accent`, `density`, `uiSize`, `contentSize`, `codeSize` retain their
existing defaults (`system`, `teal`, `comfortable`, `14`, `15`, `13`).
`contrast` and `motion` are optional on `Appearance` so previously persisted
objects remain valid; when omitted they resolve to `system`.

Sizes are CSS pixels at the default 16px root converted to `rem`
(`uiSize` 14 → `--kt-ui: 0.875rem`). They scale with browser zoom and a
user's root font-size preference, never with viewport breakpoints, and each
role stays independent:

- `--kt-ui` drives navigation, controls, labels, tables and the derived
  `--kt-sm` / `--kt-caption` roles (with an 11px floor at the default root).
- `--kt-content` drives messages, composers and reading text.
- `--kt-code` drives code, diffs and logs.

Density independently changes control height and spacing (`--kt-control`,
`--kt-inset`, `--kt-pad`). Changing one role must not change the others.

### SSR and CSS-only use

`DesignProvider` is a pure render with no browser globals, effects or random
IDs. Its tokens are inline custom properties and its state is expressed with
`data-*` attributes, so `renderToString` / streaming SSR matches the client
markup. Switching `mode`, `accent`, `contrast`, `motion` or tenant brand
updates attributes in place without flashes or remounting children.

CSS-only consumers can use the stylesheet without React:

```html
<div
  class="kt-design"
  data-mode="light"
  data-accent="vessel"
  data-contrast="high"
  data-motion="reduce"
  style="--kt-ui: 0.875rem; --kt-content: 0.9375rem; --kt-code: 0.8125rem"
>
  <button class="kt-btn kt-primary">Save</button>
</div>
```

`data-mode`, `data-accent` and `data-density` always render. `data-contrast`
is only emitted for `normal`/`high` and `data-motion` only for `reduce`; the
default `system` values are represented by the absence of the attribute, so
existing DOM snapshots and CSS-only `.kt-design` markup keep their defaults.
OS `prefers-color-scheme`, `prefers-contrast: more`, `prefers-reduced-motion:
reduce` and `forced-colors: active` continue to work. Setting
`data-contrast="normal"` opts out of the OS high-contrast token override;
`data-contrast="high"` and `data-motion="reduce"` force those choices on.

Persist preferences in product storage, validate untrusted values before
passing them back, and merge with `defaults`:

```ts
const prefs = { ...defaults, ...savedPrefs };
```

`AppearanceSettings` emits the new `contrast` and `motion` fields and falls
back to defaults when given an older `Appearance` object. Its reset action
merges `defaults` under `resetTo` so missing fields return to `system`.

## Constrained Vessel tenant brand overrides

Tenant branding is intentionally narrow:

- It only applies when `accent="vessel"`. For `teal`, `nexus`, `spectra` or
  `ripple` the `tenantBrand` prop is ignored and no `--kt-accent` inline token
  or `data-tenant-accent` attribute is emitted.
- Only the accent is configurable. Status tones (`--kt-green`, `--kt-red`,
  `--kt-warning`, `--kt-info`), focus behaviour, typography, spacing, density,
  surfaces and component semantics are not overridable.
- Accent values must be opaque 3- or 6-digit hex (`#rgb` / `#rrggbb`). Any
  other string (named colours, `rgb()`, `var()`, `url()`, malformed input) is
  rejected.
- Each candidate is checked for WCAG AA contrast (`>= 4.5:1`) against every
  light or dark surface token (`--kt-canvas`, `--kt-bg`, `--kt-hover`,
  `--kt-surface`) and against the 10% accent tint used by `--kt-soft`.
  Failing candidates fall back to the built-in Vessel accent for that colour
  mode: `#176b4b` in light, `#bce8c9` in dark.

`tenantBrand.accent` accepts either one hex string (checked independently in
light and dark mode) or `{ light, dark }` for a brand pair:

```tsx
<DesignProvider
  accent="vessel"
  tenantBrand={{ id: "acme", accent: { light: "#0f5f8f", dark: "#8fd3ff" } }}
/>
```

Because a single mid-tone colour rarely clears 4.5:1 against both white and
dark surfaces, supplying a light/dark pair is recommended. `data-tenant-accent`
reports the result for diagnostics: `custom` (both modes accepted), `partial`
(one mode accepted, the other fell back) or `fallback` (both fell back).
`tenantBrand.id` is metadata only and is never inserted into CSS.

CSS-only users keep the built-in accents. Arbitrary CSS-only `--kt-accent`
overrides bypass provider validation and are therefore outside the tenant
safety contract (#35).

## Portals

Floating layers (`Select`, `Combobox`, `DatePicker`, `Popover`,
`DropdownMenu`, `Tooltip`) use the internal `usePortalContainer` helper to
portal into the nearest `.kt-design` provider (or an open dialog), so they
inherit that provider's mode, accent, tenant accent, contrast/motion
attributes, density and independent size tokens. Native `<dialog>` based
`Modal` stays in the provider DOM; the browser top layer keeps nearest
provider inheritance. Nested providers keep their portals scoped to the
nearest provider rather than leaking to `document.body`.

The shell's portal surfaces (`MenuSurface`, `ContextMenu` and
`NotificationCentre`) portal to `document.body` with their own `.kt-design`
copy. They copy `mode`/`accent`/`density`, `data-contrast`/`data-motion` and
inline `--kt-*` tokens (so validated tenant accent tokens and explicit
high-contrast or reduced-motion choices travel with them). OS-level media
preferences and forced-colors still apply.

## Portable tokens

All tokens are namespaced under `.kt-design`; no rule styles bare host
elements or `:root`.

| Group             | Tokens                                                                                                                                                                                       |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Surfaces          | `--kt-bg`, `--kt-canvas`, `--kt-surface`, `--kt-hover`, `--kt-line`, `--kt-strong`                                                                                                           |
| Ink               | `--kt-ink`, `--kt-muted`                                                                                                                                                                     |
| Semantic tones    | `--kt-green` (success), `--kt-red` (danger), `--kt-warning`, `--kt-info`, `--kt-on-accent`                                                                                                   |
| Accent            | `--kt-accent`, `--kt-soft`; product accents via `data-accent`                                                                                                                                |
| Typography        | `--kt-font-sans`, `--kt-mono` / `--kt-font-mono`, `--kt-ui`, `--kt-sm`, `--kt-caption`, `--kt-content`, `--kt-code`, `--kt-heading-1..3`, unitless line heights                              |
| Density & spacing | `--kt-control`, `--kt-inset`, `--kt-pad`, `--kt-space-1..4`, `--kt-target-min`                                                                                                               |
| Shape & elevation | `--kt-radius`, `--kt-shadow-1..3`                                                                                                                                                            |
| Focus             | `--kt-focus-width`, `--kt-focus-offset`; focus ring stays accent/2px (3px in high contrast)                                                                                                  |
| Motion            | `--kt-motion-fast` 120ms, `--kt-motion-base` 160ms, `--kt-motion-slow` 240ms, `--kt-motion-ease`                                                                                             |
| Breakpoints       | `--kt-breakpoint-sm` 40rem, `--kt-breakpoint-md` 48rem, `--kt-breakpoint-lg` 64rem, `--kt-breakpoint-xl` 80rem (content-driven reference values; media queries use equivalent `rem` queries) |

High contrast (`data-contrast="high"` or OS `prefers-contrast: more`) raises
ink/muted/border/status contrast, strengthens the accent tint, uses a 3px
focus outline, and retains the same semantic meanings. Motion preference
`reduce` disables animations, transitions and smooth scrolling inside that
provider without touching layout or state. `prefers-reduced-motion` remains
supported for system mode.

## Responsive and interaction rules (#37)

- Reference breakpoints: 320px (narrow mobile), 640px (200% zoom of a 1280px
  layout), 768px (tablet / drawer navigation), 1440px (desktop). Rules are
  content-driven and should be expressed in `rem` where possible.
- Independent type sizes must remain independent at every viewport; rows,
  controls, toolbars and dialogs wrap or grow rather than clip labels.
  Base primitives use `min-width: 0`, wrapping buttons/rows, and dialog widths
  bounded by the viewport; `.kt-preference` controls can flex to full width on
  narrow screens.
- Horizontal scrolling is confined to content that needs it (`.kt-scroll`,
  wide tables and code blocks, which are keyboard focusable). Page-level
  horizontal scrolling is not allowed at 320px or 200% zoom.
- Keyboard, touch and pointer all expose the same actions. Focus order follows
  DOM order, dialogs trap/restore focus in their owning components, and no
  critical workflow depends on hover or dragging. Reduced motion alternatives
  remove transitions/spinners without hiding status.
- At the minimum size/density, control targets retain at least the WCAG 2.2
  minimum target size; comfortable mode and larger type grow controls because
  heights use relative sizes and padding.

## Verification

`tests/themes.mjs` covers SSR output, CSS-only high contrast/motion/zoom,
provider contrast fallback and tenant constraints, scoped portals, nested
dialogs with invalid tenant palettes, the `#/foundations/appearance`
interactive preview, and 320px/zoom responsive layout. Run it after
`npm run build`. Existing `tests/site.mjs`, `tests/consumer.mjs` and component
suites remain the regression baseline.

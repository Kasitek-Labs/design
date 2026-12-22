# Primitives, modal, appearance, layout, integrations and brand review

Date: 2026-12-22
Base: `main` at `701db9f` plus only the owned files listed below.

## Method

Reviewed the rendered hub in Chromium from an isolated copy of `HEAD` plus this
change: light and dark modes, comfortable and compact density, 1320/640/320 px
widths, 11–24 px independent text sizes, and hover, focus, disabled, error and
keyboard states where applicable. Checked computed styles, DOM/ARIA wiring,
target sizes, overflow and screenshots. All fixtures are synthetic.

## Per-component evidence

### Primitives (`packages/design/src/primitives.tsx`, `styles.css`)

- **Button / IconButton** — reviewed primary/secondary/ghost/danger, three
  sizes, loading, disabled, hover and focus in both themes. Loading disables
  the button and exposes `aria-busy`; IconButton keeps `label` as both title and
  accessible name. Small controls are clamped to the 24px target floor
  (`--kt-target-min`) when the interface size is 11px.
- **Input / NativeSelect / Textarea / TextField** — reviewed labels, hints,
  errors, disabled fields and 320px/enlarged text. Field labels are associated
  and errors wire `aria-invalid`, `aria-describedby` and `role="alert"`.
  **Fixed:** a focused invalid field previously had no visible focus change
  (red border before and after focus, `outline: none`). Invalid fields now keep
  the red border and gain an accent shadow ring using `--kt-focus-width`; valid
  fields keep the single accent border. Forced-colors mode restores an explicit
  `Highlight` outline so inputs do not lose focus visibility.
- **PasswordField** — reveal/hide switches the input type, changes the button
  name between “Show password” and “Hide password”, and keeps `aria-controls`
  on the input. The reveal button now keeps a ≥24px target at compact/11px.
- **Switch** — Space toggles, disabled state disables the input, and
  forced-colors falls back to a native checkbox. **Fixed:** the visible input
  was only about 32.5×19.6px at default text size (17.5px at 11px) and the label
  still showed a pointer cursor when disabled. The switch now scales from the
  24px target floor with the same proportions, and disabled labels use muted
  colour and `not-allowed`.
- **Badge / Callout** — reviewed all five tones in light/dark and high-contrast
  tokens; semantic tones stay independent of accent and text remains above the
  11px floor. No visual change needed.
- **Card / Text** — reviewed surface/background contrast, padding, wrapping and
  independent `ui`/`content`/`code` sizing at 320px and enlarged text. Code
  wraps inside preformatted containers; no change needed.
- **Forms demo (`apps/site/src/examples.tsx`)** — “Message” and “Project name”
  used plain wrapping labels with 14px/400 typography while other fields used
  the shared 13px/520 field label. They now use the shared `.kt-field` /
  `TextField` structure.

### Modal (`packages/design/src/modal.tsx`, `styles.css`)

Reviewed open/close with `[data-autofocus]`, Escape, backdrop click, Cancel,
invalid submit and valid submit, focus restoration, accessible title wiring
and 320px enlarged text (measured 274×258px, no overflow). Native validation
keeps the dialog open after an empty submit; valid submit closes and restores
the trigger. No component change was required; added a regression test.

### Appearance settings (`packages/design/src/appearance.tsx`, `styles.css`)

- **Fixed label semantics:** text-size rows used a `<label for>` pointing at a
  non-labelable `<output>`. Rows are now named groups (`Interface`, `Content`,
  `Code`) with the output linked by `aria-labelledby`.
- **Fixed bounds/normalization:** size steps are clamped to 11–24px, and every
  emitted value merges `defaults` under the current `Appearance` so older
  persisted objects without `contrast`/`motion` emit those fields as `system`.
- **Fixed narrow/large-text clipping:** at 320px/24px select values such as
  “Comfortable” were ellipsized. Preference selects now reserve a wider basis
  under 40rem and allow their value to wrap instead of clipping.
- Verified all five selects by keyboard, reset-to-defaults, stepper disabled
  boundaries and the nested provider preview in light/dark and compact modes.

### Layout (`packages/design/src/layout.tsx`, `layout.css`)

- **Page / Container / Stack / Heading / PageHeader** — verified widths
  `sm`–`full`, gutters, wrapping actions, heading levels/sizes, long content
  and 320px/enlarged text in both themes. No regressions; no component changes.
- **Grid** — verified auto and capped column counts at 1320/640/320px.
  Non-finite numeric column values now fall back to auto instead of emitting
  invalid CSS.
- **Panel** — verified region naming, heading levels, description/action/footer
  wrapping, padded/unpadded bodies and switch controls at 320px enlarged text.
- **Divider** — verified horizontal/vertical separators, labels, spacing,
  `aria-orientation`, labelled-by wiring and decorative role handling.
- **ButtonGroup** — verified attached borders/radii, 30rem separation,
  vertical orientation behavior and group naming.
- **SplitButton** — verified menu open/close, arrow/Home/End keyboard support,
  focus return, disabled halves and loading lockout; no duplicate submit fired.
- **Accordion** — verified single/multiple open, non-collapsible filtering,
  disabled item skipping, Enter/Space and arrow/Home/End navigation, panel
  regions and `aria-expanded`/`aria-controls`.
- **SegmentedControl** — verified roving tab stop, arrow wrapping, disabled
  skipping, click selection and focus outline. **Fixed:** small and medium
  segments dropped below 24px in compact density or at 11px text; both now clamp
  their minimum height to `--kt-target-min`.
- **KeyboardShortcut** — verified string/array keys, keycap sizes, spoken labels
  and 320px wrapping. In the hub demo the visible row label is now hidden from
  assistive tech because the shortcut's own `role="img"` label already includes
  the action and keys, avoiding “Quick find Quick find: Ctrl + K”.

### Integrations (`packages/design/src/integrations.tsx`, `apps/site/src/integrations.tsx`)

Reviewed all 51 provider/tool marks offline (all data URIs decode), 26px and
30px sizing, search/filter/no-match status, and both themes. Demo tiles keep
empty alt text because the visible name is adjacent; the gallery preview
examples previously rendered standalone marks with no accessible name. Their
`label` prop now exposes Google/DeepSeek/Mistral/Anthropic and
Slack/Linear/Gmail/Stripe. The white rounded mark tile is retained because the
monochrome `currentColor` marks otherwise disappear on dark surfaces.

### Brand (`packages/design/src/brand.tsx`, `apps/site/src/examples.tsx`)

Reviewed `ProductMark` in auto/light/dark/mono, 16–48px sizes and interactive
surface/size controls: auto resolves `light-dark()` per mode, mono follows
inherited `currentColor`, and every SVG keeps its product `aria-label`.
`productMarkSvg` and `productBrands` remain unchanged so the deterministic
brand manifest hashes stay intact (`brandKit` passes). In the interactive demo
the visible captions are now hidden from assistive tech so each mark is
announced once instead of twice.

## Regression tests added (`tests/layout.mjs`)

1. Forms labels, error focus ring, valid focus, password reveal and switch
   target/keyboard/disabled behavior.
2. Modal autofocus, label wiring, invalid-submit lock, Escape/backdrop dismiss
   and focus restoration.
3. AppearanceSettings group semantics, size bounds, legacy preference
   normalization and reset.
4. Appearance select legibility and demo containment at 320px/24px text.
5. 24px control targets across compact and compact/11px layouts.
6. Integration tile/search behavior and gallery preview labels; brand surface
   colours, size and single accessible naming.

## Verification (isolated copy: `HEAD` + only owned changes)

- `npm run build` — passed (package declarations/assets and hub).
- `npm test` — passed: adoption validation, site 12/12, consumer 16, controls
  11/11, datetime 6/6, layout 20/20, fields 12/12, advanced table 8/8,
  analytics 10/10, navigation 12/12, editor 9/9, resources 15/15, shell 12/12,
  charts 11/11, conversation 9/9, templates 11/11, themes 5/5, brand kit 7/7.
- `check-design` — 0 new violations (127 baselined/excepted, unchanged).
- `test-compliance` — 11/11; `verify-package` — 4/4; `check-budgets` — 7/7;
  `check-selective` — 5/5; `check-a11y` — 111 pages passed.
- `check-visual` — 3/4 unchanged; `forms-dark-1320` differs as expected from
  the corrected field labels and switch target. The visual baseline was not
  updated because baseline assets are outside the owned files.

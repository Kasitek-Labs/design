# Navigation, overlays and shell review

Reviewed the navigation, overlay and shell component set from `HEAD` (`701db9f`)
plus only the owned files for this review:

- `packages/design/src/{navigation,shell}.{css,tsx}` and `floating.ts`
- `apps/site/src/{navigation,shell}.tsx`
- `tests/{navigation,shell}.mjs`
- `docs/review/navigation.md`

Nexus remains the default preview accent; no redesigns, product changes,
commits or shared builds were made. Verification ran in an isolated copy of
`HEAD` containing only these files.

## Review matrix

Rendered and inspected every component demo (including the shell resource
demos on the hub `resources` pages) at:

- light and dark mode, comfortable and compact density
- 1320px, 768px, 640px, 390px and 320px viewports
- enlarged interface text (`uiSize: 18`) at 320px
- hover, keyboard focus, disabled and error states where the component exposes
  them
- keyboard paths: Tab/Shift+Tab, arrow keys, Home/End, Enter/Space, type-ahead,
  Escape and focus return

Automated smoke coverage also passed: `tests/site.mjs`, `tests/navigation.mjs`,
`tests/shell.mjs`, `tests/resources.mjs`, `tests/templates.mjs` and the full
`npm test` suite; `check-design`, `test-compliance`, `verify-package`,
`check-budgets`, `check-selective`, `check-a11y` (111 pages) and `check-visual`
(4 baselines) all passed in the isolated copy.

## Component evidence

### Navigation

- **Tabs** — Verified 4-tab wrapping at 320px/enlarged text, disabled tab
  skipping, roving focus, automatic/manual activation and vertical CSS.
  Fixed long tab sets (16 tabs) to use a single horizontal scroll strip
  (`data-overflow="true"` plus `.kt-scroll`), preserving the underline baseline
  and keeping the active tab visible on initial render, click, arrow/Home/End
  navigation, controlled selection changes and resize. Added a 16-tab
  "Release channels" demo (`data-demo="tabs-overflow"`) and a regression test
  covering desktop scroll geometry, initial last-tab visibility and 320px
  enlarged text without page overflow.
- **Breadcrumbs** — Verified collapsed trail, separators, current page
  `aria-current`, long-label wrapping and 320px layout. Fixed keyboard
  expansion so activating "Show all breadcrumbs" moves focus to the first
  revealed focusable level instead of dropping focus to the document. Added a
  keyboard focus regression test.
- **Pagination** — Verified windowing, edge disabled states, keyboard Enter,
  status live region, compact control height and 320px wrapping. Fixed the
  current page losing its selected styling on hover (`:hover:enabled` now
  excludes `aria-current="page"`); added a hover-style regression assertion.
- **Popover** — Verified flip/clamp positioning at 1320px and 320px compact
  enlarged text, Switch interaction, apply/cancel, outside pointer and Escape
  dismissal, focus entry and trigger focus return. No visual regression found;
  inherited the modal/floating Escape isolation fix in `floating.ts`.
- **DropdownMenu** — Verified keyboard open on ArrowDown/ArrowUp, wrapping,
  Home/End, type-ahead, disabled skip, checkbox toggle, danger hue, outside
  click and Tab/Escape focus behavior across light/dark and 320px compact.
  No additional issue found.
- **Tooltip** — Verified hover and focus triggers, placement flip, viewport
  clamping in light/dark, `aria-describedby` only while visible and pointer
  pass-through. Fixed Escape so a hover-only tooltip dismisses even when focus
  is elsewhere (document capture listener), without dismissing an enclosing
  dialog. Added a hover-only Escape regression test.
- **Drawer** — Verified native modal sheet from the right, focus trap
  (Shift+Tab/Tab wrap), scroll lock, Escape/backdrop/Cancel/Save close paths,
  focus return and 320px full-width layout with enlarged text. No visual
  regression found; modal initial focus now falls back to the first focusable
  control if a preferred target is missing or disabled.
- **ConfirmationDialog** — Verified safe initial Cancel focus, danger tone,
  pending spinner, disabled actions, Escape/backdrop ignored while pending,
  async completion, focus return and 320px enlarged dialog layout. Shared modal
  focus fallback also handles a disabled `initialFocus="confirm"` safely.
- **CommandPalette** — Verified light/dark, 320px compact enlarged dialog
  bounds, filtering, highlighting, disabled option skip, empty state,
  Arrow/Home/End/Enter/Tab/Escape and focus return. Fixed the 320px/enlarged
  option layout so descriptions and metadata wrap beneath the option label
  instead of crushing labels like "Overview" and "Components"; verified the
  active option scrolls into view. Added a mobile layout/active-visibility
  regression test.

### Shell and overlays

- **AppShell** — Verified wide/narrow layouts, skip link, header menu trigger,
  sidebar collapse, scrim, drawer focus entry/trap, Escape/selection/close
  focus restoration and 320px enlarged drawer. Fixed Escape layering so an open
  menu or portaled overlay closes before the mobile drawer, and guarded the Tab
  trap so it does not steal focus from a portaled overlay or dialog. Added a
  regression test for menu Escape inside the mobile drawer.
- **Sidebar** — Verified active `aria-current`, controlled navigation, collapse
  rail, visually hidden labels with `title` hints, footer slots, disabled nav
  styling and narrow drawer composition. No additional visual issue found.
- **WorkspaceSwitcher** — Verified controlled selection, checked radio state,
  create action, disabled state, light/dark, compact enlarged 320px menu clamp
  and focus return. Fixed ArrowUp to open on the last enabled item (click still
  opens on the first and resets the target), with Escape closing only the menu.
- **ProductSwitcher** — Verified labeled and icon-only triggers, accessible
  names/titles, checked state, disabled options, alignment/clamping and focus
  return. Inherits the ArrowUp-last and Escape-layering fixes from `MenuSurface`.
- **AccountMenu** — Verified avatar initials, profile summary, role/email,
  danger action hue, arrow navigation, selection and focus return. Fixed
  danger menu icons to use the semantic red token for consistency with
  DropdownMenu, and matched ArrowUp-last behavior.
- **ServerSwitcher** — Verified online/connecting/offline labels, status dots,
  manage action, keyboard selection and 320px enlarged menu clamp. Replaced
  hard-coded connecting/warning colours with `--kt-warning` so high-contrast
  tokens apply consistently.
- **SettingsLayout** — Verified controlled tabs, roving focus, wrap at 320px
  and enlarged text, disabled tab skipping, preserved drafts, saved/actions
  slots and panel semantics. Fixed the all-disabled fallback so a disabled tab
  panel is not rendered when no enabled tab exists, and corrected the demo
  summary to describe responsive wrapping.
- **ContextMenu** — Verified right-click, Context Menu/Shift+F10, arrow/Home/End
  navigation, disabled skip, danger icon/text, viewport clamping, focus return
  and provider token inheritance. Fixed internal list scrolling closing the
  menu (scroll events originating inside the menu are ignored while page scroll
  still closes it) and added `overscroll-behavior: contain`. Added a short
  viewport regression test that ends on the last item while scrolling.
- **NotificationCentre** — Verified unread badge count/label, panel clamp at
  320px compact enlarged text, mark read, mark all read, dismiss, focus trap,
  Escape/outside close and trigger focus return. Fixed focus being dropped to
  the document after "Mark all read" disables its button or dismissing removes
  the focused item; focus now stays inside the panel. Added unread hover
  feedback and replaced hard-coded warning/badge colours with semantic tokens
  (`--kt-warning`, `--kt-on-accent`) for high contrast. Added a focus-retention
  regression test.
- **ApiKeyField** — Verified masked/revealed value, reveal `aria-pressed`,
  copy label/status, clipboard fallback selection, disabled controls, hint and
  error `aria-describedby`/`role="alert"`, rotation reset and 320px enlarged
  layout. No additional visual issue found.
- **OfflineState** — Verified offline/disconnected copy, retry pending state,
  `aria-busy`, polite status, red semantic border/icon, compact variant,
  reduced-motion spin and 320px enlarged text. No additional issue found.
- **useKeyboardShortcut** — Verified mod/ctrl matching, editable target guard,
  enable/disable toggling, repeat/preventDefault/stopPropagation options and
  cleanup. No additional issue found.

## Notes

- The four resource-shell demos (`ContextMenu`, `NotificationCentre`,
  `ApiKeyField`, `OfflineState`) retain their existing pages in
  `apps/site/src/resources.tsx`; only the owned component implementation and
  styles were changed.
- Existing test selectors, roles, labels, demo ids and public props were
  preserved. New regression assertions live in `tests/navigation.mjs` and
  `tests/shell.mjs`.

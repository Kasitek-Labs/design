# Manual accessibility review — WCAG 2.2 AA (#25)

Automated Chromium smoke checks (`scripts/quality/check-a11y.mjs`) catch
missing accessible names, unlabeled controls, missing image alts, duplicate ids,
broken `aria-labelledby` references and missing document language across the
hub routes and fixtures. They **do not** replace this manual review for
user-facing changes or stable release.

## Required manual test matrix

Run the same synthetic task in both themes (and one product accent when chrome
changes), both densities, at 320px, 390px, 1320px and 200% browser zoom.
Record the build/commit, browser/OS, assistive technology and reviewer.

### Keyboard and focus

- [ ] Every action is reachable with Tab/Shift+Tab; activation uses Enter/Space.
- [ ] Focus order matches visual order; focus is never trapped behind an
      overlay except inside an open modal/dialog.
- [ ] `:focus-visible` ring is visible (2px accent, offset 2) and not obscured
      by sticky headers/footers (WCAG 2.2 Focus Not Obscured).
- [ ] Modals/drawers/menus trap focus, close on Escape, and restore focus to
      the trigger; dialogs have an accessible name/description.
- [ ] No keyboard trap; no hover-only or drag-only critical workflow (pointer
      alternatives exist); destructive confirmations start on cancel and name
      the object and consequence.

### Contrast and visual perception

- [ ] Text contrast ≥ 4.5:1 normal and ≥ 3:1 large text in light/dark and
      tenant accents; UI boundaries, focus rings, icons and status indicators
      ≥ 3:1 (check token mixes, disabled opacity and selected states).
- [ ] Colour is not the only carrier of status/selection; labels/icons remain.
- [ ] Text resizes independently (ui/content/code) without clipping, overlap or
      losing controls; captions/badges never drop below the 11px floor.

### Reflow, zoom and target size

- [ ] At 320px CSS width and 200%/400% zoom, no page-level horizontal scroll;
      content reflows vertically and wide tables/code scroll in their own
      keyboard-focusable region.
- [ ] Controls/targets are at least 24×24 CSS px (library controls are larger)
      with adequate spacing; touch interactions work without hover.
- [ ] Sticky/overlay elements do not hide focused controls at narrow widths.

### Motion, forms and feedback

- [ ] `prefers-reduced-motion: reduce` disables non-essential animation
      (spinners, transitions, entrance); no flashing over 3 Hz.
- [ ] Every input has a persistent visible label (not placeholder-only),
      required/invalid state is programmatically associated, and errors explain
      recovery near the field.
- [ ] Loading, empty, error and permission-denied states are distinguishable
      by text/role, not colour alone; toasts/status announcements are not lost.
- [ ] Destructive actions cannot be triggered accidentally; after failure the
      user can recover without losing input.

### WCAG 2.2 additions

- [ ] Dragging movements have a single-pointer alternative (e.g. split pane
      keyboard/resizer or numeric control).
- [ ] Consistent help/controls appear in consistent relative order.
- [ ] Previously entered information is not requested again unnecessarily;
      authentication does not rely on a cognitive function test without an
      alternative (synthetic fixtures never use real credentials).

### Assistive technology

- [ ] Spot-check the primary flow with VoiceOver (macOS/iOS) or NVDA (Windows),
      or document which AT was unavailable; verify landmarks/headings, table
      headers/`aria-sort`, dialog announcements and form errors.
- [ ] Icons are `aria-hidden` when decorative; icon-only `IconButton`s announce
      their label; brand marks have appropriate accessible names.

## Record template

```
Review: <build/PR> · <date> · Reviewer: <name>
Browser/OS: <Chromium/Firefox/Safari versions> · AT: <VoiceOver/NVDA or N/A>
Surfaces: <routes/components> · Themes/densities/viewports: <...>
Result: PASS / PASS WITH EXCEPTIONS / FAIL
Exceptions: <id, owner, expiry, issue>  (must match docs/quality/exceptions.json if source deviation)
Notes / evidence: <screenshots, recordings, commands>
```

## Current status

Automated check passes on the built hub at the recorded checkpoint (all routes
scanned for accessible-name/label/alt/duplicate-id/language issues). **Manual
review is not yet signed off** for the stable release; schedule it with the #28
pilot review and attach this template to the release/pilot issue.

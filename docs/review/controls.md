# Controls, fields and datetime review

## Scope and method

Reviewed every exported component in `controls`, `fields` and `datetime` using the rendered hub demos. The working tree was copied to an isolated directory from `HEAD` plus only the owned changes; builds and verification ran there, not in a shared workspace. No product repositories, exports, dependencies, tokens or raw colours were changed.

Evidence inspected in Chromium:

- Light and dark themes at 1320, 640 and 320 px.
- Comfortable and compact density.
- Enlarged compact text (`uiSize: 20`, `contentSize: 22`, `codeSize: 18`) with open top-layer pickers and menus.
- Hover, keyboard focus, disabled, invalid/error, read-only, clear and disabled-option states where applicable.
- Keyboard arrows, Home/End, PageUp/PageDown, type-ahead, Enter/Space, Escape, Tab/outside dismissal and focus return.
- Existing regression suites plus targeted assertions for each fixed issue below.

Palette, status tones, the visible focus ring and the 11px text floor are unchanged.

## Fixes made

| Area | Real issue found | Fix |
| --- | --- | --- |
| Toast (`controls`) | Focus pause was lost when the pointer left a focused toast, so the timer resumed while focus was still inside. | Track hover and focus pause separately. |
| MultiSelect (`fields`) | Removing a selected chip destroyed the focused button and dropped focus to `body`. | Return focus to the trigger after chip removal. |
| ValidatedField (`fields`) | With enlarged text, the validating spinner plus clear button overlapped the input text area. | Reserve width for both actions when both are present. |
| TimePicker (`fields`) | Required empty drafts gave no blur error; popup hour/minute picks ignored `min`/`max`. | Report “Enter a time.” on blur; validate popup drafts with the same bounds message as typed entry. |
| DatePicker / Calendar (`datetime`) | Deleting a date and blurring left the hidden value stale; ArrowDown after typing a date in another month opened the old month; month/year jumps could leave `min`/`max` bounds; keyboard month moves in DateRangePicker remounted calendars and lost focus. | Commit/clear drafts on blur, commit typed dates before opening, clamp month navigation to bounds, keep stable calendar instances and restore focus on the target day. |
| Narrow enlarged text (`fields` / `datetime`) | Calendar month labels truncated and long menu option labels split mid-word at 320px with enlarged text. | Tighten caption spacing/icon sizing and option spacing below 420px; descriptions remain readable without horizontal overflow. |
| Read-only fields (`fields`) | Read-only SearchField, ValidatedField and TagInput still rendered inert clear buttons. | Hide/guard clear controls while read-only. |

## Per-component evidence

### Controls

| Component | Rendered and interaction evidence | Status |
| --- | --- | --- |
| Avatar | Initials, image, missing-name fallback, xs–xl sizes and all tones in both themes; labels exposed. | Pass |
| AvatarGroup | 4-up and compact 2-up groups, `+N` overflow chip label, responsive wrapping at 320px. | Pass |
| Presence | Online/away/offline dots on avatars and accessible labels; decorative mode and light/dark colours. | Pass |
| Status | Solid and pill tones, pulse animation with reduced-motion fallback, wrapping at narrow widths. | Pass |
| Count | Neutral/tone pills, `max` clamping (`99+`), tabular numerals and descriptive `aria-label`. | Pass |
| Checkbox | Checked, unchecked, indeterminate/mixed, disabled checked and keyboard Space toggle. | Pass |
| Radio | Plain and card variants, selected/disabled states, focus ring on the whole card, arrow-key roving via group. | Pass |
| RadioGroup | Fieldset/legend, hint and error wiring, card/plain groups, controlled and uncontrolled values. | Pass |
| Combobox | Open/filter/empty list, disabled option, keyboard wrap/Home/End/Enter/Escape, outside click and hidden input. | Pass |
| Select | Top-layer listbox, groups, descriptions, compact/disabled triggers, arrow/type-ahead/Escape/Tab focus return, disabled options. | Pass |
| Toast | Inline tones, stacking, action, close, hover pause, focus pause after pointer leave, timeout, light/dark surfaces. | Pass (fixed) |
| ToastRegion / useToasts | Persistent polite live region, alert role for danger, queue add/dismiss and focusable close buttons. | Pass |
| Skeleton | Line/circle/rect shapes, loading preview reload swap, reduced-motion and shimmer. | Pass |
| Spinner | sm/md/lg, inline text, accessible labels/status role and enlarged scaling. | Pass |
| Progress | Determinate values, clamping, `showValue`, indeterminate slide and tone variants at narrow width. | Pass |
| EmptyState | Icon/tone/title/description/action rows, heading levels, 320px and enlarged-text wrapping. | Pass |
| ErrorState | Danger icon, description, mono error code (when supplied), retry/status recovery actions. | Pass |
| PermissionDenied | Lock icon, labelled heading, description, actions and meta separators; recovery state updates. | Pass |

### Fields

| Component | Rendered and interaction evidence | Status |
| --- | --- | --- |
| FieldGroup | Fieldset legend, description, 2/3-column container queries, 320px single column and hint/error note wiring. | Pass |
| SearchField | Search icon, loading spinner, clear/Escape/Enter, busy/live status and clear focus return. | Pass (read-only guard) |
| ValidatedField | Async validation, stale-response discard, required/error/valid notes, clear focus return, no action overlap at enlarged text. | Pass (fixed) |
| MultiSelect | Chips, max limit, disabled-by-limit option, footer count/Clear, keyboard toggling, Escape focus return and chip-remove focus return. | Pass (fixed) |
| TagInput | Enter/comma add, duplicates/limits/custom validation, suggestions, Backspace, paste splitting and clear/remove focus. | Pass (read-only guard) |
| NumberInput | Step buttons, keyboard step/Page/Home/End, clamp on blur, invalid draft retention, Escape restore and hidden input. | Pass |
| Slider | Filled track, value readout, marks at edges/center, keyboard arrow/Home/End, disabled and reduced motion. | Pass |
| ColorPicker | Top-layer dialog, roving swatch radio group, custom hex validation/apply, clear, Escape/outside close and focus return. | Pass |
| TimePicker | Typed 12/24-hour entry, bounds, required blur error, popup hour/minute/period/seconds selects respecting bounds, Now/Clear/Done and focus return. | Pass (fixed) |
| DateTimePicker | Date + time composition, default time, clearing date clears time, typed time without date defaults today, hidden local ISO value, 320px stacking. | Pass |
| Stepper | Horizontal/vertical states, completed/current/upcoming, optional labels, reachable step buttons and multi-step focus/draft preservation. | Pass |

### Datetime

| Component | Rendered and interaction evidence | Status |
| --- | --- | --- |
| Calendar | Month/year selects, prev/next bounds, grid roving focus, arrows/Home/End/PageUp/PageDown, disabled days, ranges, week-start change and large-text caption fit. | Pass (fixed) |
| DatePicker | Top-layer dialog, Today/Clear, typed formats, bounds/unavailable errors, delete-and-blur clearing, ArrowDown typed month sync, Escape/outside focus rules and disabled field. | Pass (fixed) |
| DateRangePicker | Two and one month layouts, presets, hover preview, reversed range sorting, clear, PageUp/PageDown window movement with retained focus, 320px and enlarged dialogs. | Pass (fixed) |

## Verification (isolated copy)

- `npm test` — build passed; adoption fixtures 9/9, site 12/12, consumer 16/16, controls 11/11, datetime 6/6, layout 14/14, fields 12/12, advancedTable 8/8, analytics 10/10, navigation 12/12, editor 9/9, resources 15/15, shell 12/12, charts 11/11, conversation 9/9, templates 11/11, themes 5/5, brandKit 7/7.
- `node scripts/quality/check-design.mjs` — pass, 0 new violations (97 baselined, 30 excepted).
- `node scripts/quality/test-compliance.mjs` — 11/11 checks passed.
- `node scripts/quality/check-a11y.mjs` — 111 pages checked, no missing names/labels/alt text/duplicate ids.
- `node scripts/quality/check-visual.mjs` — 4/4 baselines matched.
- `node scripts/quality/verify-package.mjs` — 4/4 packed-package checks passed.
- `node scripts/quality/check-budgets.mjs` — 7/7 budgets within limits.
- `node scripts/quality/check-selective.mjs` — 5/5 selective-import cases within budget.
- Prettier check on all changed owned files — pass.

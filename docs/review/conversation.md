# Chat, conversation and editor component review

Scope: `packages/design/src/chat.tsx`, `conversation.{tsx,css}`,
`editor.{tsx,css}`, the conversation/editor/resource demos in
`apps/site/src/{conversation,editor,resources}.tsx`, and
`tests/{conversation,editor}.mjs`. Verification used an isolated copy of HEAD
plus only these files; no shared build output or product repository was used.

Method: rendered the built hub in Chromium in light and dark themes, compact
and comfortable density, at 1320, 390 and 320 px, with enlarged text
(18/20/16), and exercised keyboard, hover, focus, disabled, error, loading,
streaming and approval states. Existing previews and interactive demos were
inspected alongside the interaction states.

## Per-component evidence

| Component | Review evidence and outcome |
| --- | --- |
| `ChatComposer` | Auto-grow, Enter send, Shift+Enter newline while streaming, Stop/Send labels and 320px enlarged layout checked. Added disabled surface/text styling, a danger-tinted streaming Stop state and a `ResizeObserver` guard. |
| `ModelPicker` | Trigger, search, Arrow/Home/End/Enter, Escape, empty state, outside click and focus return checked in both themes and at 320px enlarged. Model names now use the full 126px budget instead of clipping at 86/102px. |
| `ContextPicker` | Trigger, filtering, mouse and keyboard selection, Escape focus return, outside click and inline `@` insertion checked. No visual regression found. |
| `AttachmentChip` / `AttachmentList` | Image preview, file chips, removal focus return and wrapping checked at 320px enlarged. Raised mobile filename width from 104px to 140px, added filename title text and a textarea focus fallback when no attach button exists. |
| `VoiceInput` | Simulated label, timer, waveform, Cancel/Insert, 320px wrap and reduced motion checked. Recording start now focuses the labelled group; Cancel returns focus to the microphone and Insert returns focus to the message input. Added a visible focus ring on the group. |
| `ConversationComposer` | Standard, agent, minimal and inline variants; attachments, pickers, tools, permissions, voice, error/retry/dismiss and disabled states checked at 320px enlarged. Permission labels no longer clip, the tools trigger exposes `aria-controls`, error dismissal returns focus to the input and disabled controls stay visually distinct. |
| `MessageBubble` | User/assistant bubbles, Markdown, copy, edit validation, Escape cancel, focus return, retry/regeneration, feedback toggle and branch action checked in both themes and at 320px enlarged. No new defects found. |
| `ToolCall` | Disclosure via summary/Enter, statuses, input/result, 320px narrow and enlarged layouts checked. Summary now wraps as items, keeping long tool names intact and right-aligning status/chevron; preformatted bodies wrap explicitly outside the hub stylesheet. |
| `ToolApproval` | Pending, approved and denied states, focus moved to the result status, reset and dark/light contrast checked. No regressions found. |
| `Conversation` | Branch switching, approval isolation, feedback, copy, retry, edit, nested tools/approvals, 320px enlarged layout and scroll-anchor behaviour checked. Tool calls now stay readable inside the narrow message column. |
| `ExecutionLog` | Levels, counts, filters, no-match status, focusable log region, live announcements and 320px enlarged wrapping checked. Status colours now use `--kt-info`/`--kt-warning` tokens instead of raw hex values. |
| `ExecutionTrace` | Steps, retry/in-flight state, focus preservation, approval slot, live/sandbox badges and 320px enlarged layout checked. Narrow containers now use a two-row step grid (copy above meta) so names/descriptions no longer collapse into a single narrow column. Newly failed steps expand automatically; steps without detail no longer expose an empty disclosure. |
| `Markdown` | Safe rendering, raw HTML skipping, blocked links, external link rel/target, image placeholder and fenced code reuse checked. No new defects found. |
| `CodeBlock` | Copy, status announcement, focusable scroll region, syntax highlighting toggle and 320px horizontal scrolling checked. No regressions found. |
| `SplitPane` | Handle width, separator semantics, arrow/Shift/Home/End/Enter/Space keys, pointer drag, double-click reset, focus ring and stacked 320px layout checked. No regressions found. |
| `Editor` | Markdown/JSON tabs, roving tabindex, live preview, JSON validation, toolbar formatting and shortcuts, split reset, hint visibility, dark/light and 320px stacking checked. No new defects found. |
| `FileUpload` | Choose, drag/drop, validation errors, progress states, remove focus return, disabled styling, 320px enlarged layout and cancellation checked. Cancel upload now uses a distinct circle-x glyph instead of the info/alert glyph, and focus moves to that file's Remove button after cancellation. File names expose a title. |
| `TreeView` | Selection, expansion, keyboard navigation, Enter/Space/arrows, double-click open, disabled rows, 320px enlarged layout and preview handoff checked. No new defects found. |
| `ResourcePicker` | Search, multi-select, limit notice, clear selection, loading/error/retry, disabled retry, keyboard navigation and 320px enlarged layout checked. Options now reflow metadata beneath the copy column at narrow widths instead of squeezing names mid-word; search references its listbox; Retry respects `disabled`. |
| `CodeDiff` | Added/removed rows, gap rows, stats, accessible line labels, copy patch, empty state and 320px horizontal scrolling checked. Gap-row font now uses `--kt-font-sans`. |
| Site demos (`conversation.tsx`, `editor.tsx`, `resources.tsx`) | Demos exercised with the components above. Fixed the ResourcePicker demo so a pending refresh timer cannot overwrite a subsequent error state. |

## Regression tests added

- `tests/conversation.mjs`: narrow enlarged composer labels/tools/voice focus
  and error-dismiss focus; Conversation tool-name wrapping at 320px; ExecutionTrace
  narrow layout, token status colours and live error expansion; ChatComposer
  auto-grow at 320px enlarged text.
- `tests/editor.mjs`: enlarged compact 320px pass across all editor pages;
  ResourcePicker narrow option reflow and stale refresh-timer clearing;
  FileUpload cancel glyph and focus handoff to Remove.

## Verification

Run from the isolated copy after `npm run build`:

- `node tests/conversation.mjs` — 13/13 passed.
- `node tests/editor.mjs` — 12/12 passed.
- `node tests/resources.mjs` — 15/15 passed.
- `node tests/analytics.mjs` — 10/10 passed.
- `node scripts/quality/check-design.mjs` — passed.

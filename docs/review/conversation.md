# Chat, conversation and editor component review

## Shared chat adoption (#40)

Import from `@kasitek/design/chat` inside the existing DesignProvider. Keep
`ChatComposer` for a text-only prompt. Use `ConversationComposer` for
standard, agent, minimal or inline surfaces. Existing standalone pickers,
message cards, traces and branch controls remain usable separately.

For a new chat, put the editor in the `composer` prop of
`ConversationLayout`. Set `active` from the presence of messages and keep
the layout and composer mounted as the first message arrives. Use
`embedded` in a narrow inspector or modal. Use a plain `Conversation`
without its header inside the layout so there is one scrolling transcript.
Give the enclosing application pane a bounded height. Leave scroll following
to one owner. A reader who scrolls up should be able to finish reading
before choosing Jump to latest.

### Host responsibilities

- Pass draft text in `value` and apply `onChange` immediately. Accept a
  message in `onSend`, clear the draft only after acceptance and retain it
  on failure. Set `sending` while awaiting acceptance, then `streaming`
  during generation. Use `onStop` and `stopping` for cancellation. Supply
  `error` and `onRetry` for recoverable send errors.
- Supply `models`, `model`, `onModelChange` and, where supported,
  `effort` and `onEffortChange`. Populate each model’s `efforts` from
  its actual capabilities. Omit unsupported controls. The host owns
  pagination, account permissions, fetching and model persistence.
- Handle file selection, drop and paste in `onAttach`. Validate files
  before upload, keep stable IDs in `attachments`, update progress and
  handle cancel, retry and removal. Opt in to `allowAttachmentOnly` only
  if the destination supports it. Release preview URLs when unused.
- Supply `voice` only when available. The host requests permission, records,
  stops, transcribes and inserts the transcript into the current draft.
  The Hub simulates this locally. It never opens the microphone.
- Use stable message and step IDs. Apply each incoming event to the same
  turn, deduplicate replays before rendering and pass only sanitized
  public summaries to `ExecutionActivity`. Use `parentId` for nested work.
  Chat shows actions and status. It ignores step inputs, outputs, metadata
  and diagnostic logs. Render findings in the assistant message and reserve
  sanitized payload inspection for `ExecutionTrace`.
  Supply elapsed time only when measured. Keep the live status short,
  announcing changes of phase rather than every partial token.
- Provide `ToolApproval` with the requested action, context and explicit
  approve and deny callbacks. The host enforces authorization, controls
  pending and failure states and reconciles retries before resuming.

### Hub walkthrough

Open Components → Conversation. Automatic mode uses local examples. Try
“Hi” for a direct reply, “Summarize the reports” for a collapsible activity
summary, and “Check the calendar” for a read-only lookup. For an action,
choose “Prepare a handoff” and add a second line with
Shift+Enter, attach an image under 5 MB, and wait for the local progress
indicator. Expand and collapse the editor. Choose a model and a supported
effort, then send. Check the same editor docks below the conversation.
Approve the handoff and watch the text arrive. Try Deny on a second turn.
Select Tool failure and retry, then Interruption and resume. Each recovery
should finish the same turn. Reset clears the local session.

Try Narrow and In dialog. On desktop, Enter sends, Shift+Enter inserts a
line and composition keys must finish input before submission. On a touch
keyboard use Send explicitly. Escape closes the innermost picker before
collapsing the expanded editor. Check that the last model result remains
reachable and that input focus survives the transition.

## Earlier review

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

## Issue #40 visual evidence

Captured from the standard composer and Conversation simulation in dark mode.

| Viewport | Original composer | Updated composer | Empty chat |
| --- | --- | --- | --- |
| Desktop | [Before](chat-40/before-1320.png) | [After](chat-40/after-1320.png) | [New chat](chat-40/chat-1320.png) |
| Mobile | [Before](chat-40/before-390.png) | [After](chat-40/after-390.png) | [New chat](chat-40/chat-390.png) |

The focused Chromium checks cover the composer variants, touch emulation,
expanded editing, dialog clipping, reasoning selection, replay and scroll
following. The Hub fit 320, 390, 768, 1320 and 1440 CSS pixels. Physical
mobile keyboards and screen reader output still need manual review.

Verification on source 316f2f9 used the package and Hub build, design compliance,
and the conversation browser suite with focused reruns of changed assertions.
All 18 behavior checks passed across those runs. They cover existing variants,
IME, touch Enter, expanded editor selection and file preservation, reasoning
keyboard selection, model sheet reachability in a short dialog, replay
approval/denial/retry/resume, and reading position while output grows.
The added reasoning test initially selected GPT-5 mini through a broad search;
the corrected search selects GPT-5.1 before checking its advertised effort.

Broad unrelated suites, package budgets and automated accessibility baselines
were not rerun. Physical mobile keyboards, screen reader announcements and
200% browser zoom remain unverified. Issue #40 keeps those combined acceptance
items open. Screenshots illustrate the implementation, not device certification.

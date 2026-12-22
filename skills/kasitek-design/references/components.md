# Components and patterns

This is a quick selection guide, not a replacement for the installed
declarations or the documentation hub. All components below import from the
public package; never import from `/src` or `/dist`.

## Root entry: `@kasitek-labs/design`

- **Provider and settings:** `DesignProvider`, `AppearanceSettings`, `defaults`,
  `accents`, types `Appearance`, `Accent`. Pass persisted preferences from the
  product; `AppearanceSettings` emits a complete new `Appearance`.
- **Actions and layout:** `Button` (`variant` primary/secondary/ghost/danger,
  `size`, `loading`), `IconButton` (requires `label`), `LinkButton` if present in
  the installed types, `Card`, `Callout`, `Badge`, `Text` (`variant` ui, content,
  code, muted), `Divider` and layout helpers when exported.
- **Forms:** `TextField`, `PasswordField`, `Textarea`, `Input`, `NativeSelect`,
  `Select` (custom top-layer listbox), `Switch`, `Checkbox`, `Radio`,
  `RadioGroup`, `Combobox`. Every control needs a visible label (or `label` prop
  where provided); errors go in `error` and hints in `hint`.
- **Overlays and feedback:** `Modal`, `ConfirmationDialog` (`tone="danger"`,
  specific `confirmLabel`, `initialFocus="cancel"` for destructive actions),
  `Drawer`, `Popover`, `Tooltip`, `DropdownMenu`, `Toast`/`ToastRegion`/
  `useToasts`, `EmptyState`, `ErrorState`, `PermissionDenied`, `Skeleton`,
  `Spinner`, `Progress`.
- **Selection and navigation:** `Tabs`, `Breadcrumbs`, `Pagination`, `Calendar`,
  `DatePicker`, `DateRangePicker`, `CommandPalette`, `Avatar`, `AvatarGroup`,
  `Presence`, `Status`, `Count`.

Check the installed `.d.ts` or hub pages before relying on optional props; the
alpha API is still changing.

## Subpaths

- **`@kasitek-labs/design/table`** — `DataTable` with consumer-controlled
  `sort`/`onSort`, `rows`, `columns`, `rowKey`, `label` and `empty`. Fetching,
  paging and mutations stay in the product.
- **`@kasitek-labs/design/chat`** — `ChatComposer`, `ConversationComposer`,
  `ModelPicker`, `ContextPicker`, `AttachmentChip`, `AttachmentList`,
  `VoiceInput`, `MessageBubble`, `ToolCall`, `ToolApproval`, `Conversation`.
  The host supplies streaming, recording, uploads, approvals and tool execution.
- **`@kasitek-labs/design/editor`** — `Markdown` (raw HTML skipped, remote
  images replaced), `CodeBlock`, `Editor`, `SplitPane`, `FileUpload`,
  `formatBytes`. Transfers are host-owned.
- **`@kasitek-labs/design/brand`** — `ProductMark`, `productBrands`,
  `productMarkSvg`. Use `surface` for light/dark/mono contexts.
- **`@kasitek-labs/design/integrations`** — `ProviderIcon`, `ToolIcon`,
  `providerNames`, `toolNames`. Offline packaged marks; see asset notices.
- **`@kasitek-labs/design/shell`** — `AppShell`, `Sidebar`, `WorkspaceSwitcher`,
  `ProductSwitcher`, `ServerSwitcher`, `AccountMenu`, `SettingsLayout`. Routing
  and destination content remain product-owned.
- **`@kasitek-labs/design/charts`** — single-series `LineChart`, `BarChart`,
  `Sparkline`, `Metric`, `Timeline`, `ActivityFeed`.
- **`@kasitek-labs/design/icons`** — re-exported Lucide icons. Mark decorative
  icons `aria-hidden`; icon-only triggers still need an accessible label.

## Accessible composition rules

- Prefer a labelled `<Button>` with visible text; icon-only buttons use
  `IconButton label="…"`.
- Use `ConfirmationDialog` for irreversible or broad actions: name the object,
  state the consequence, use a verb label such as “Revoke key” and put initial
  focus on cancel.
- Never remove `:focus-visible` outlines or substitute hover-only interactions.
- Keep tables in the library's keyboard-focusable scroll region; do not force
  page-level horizontal scrolling.
- Show secrets once in a `PasswordField` with a clear one-time warning; the host
  owns generation and storage and fixtures use synthetic placeholder values.

# #26 — Reversible pilot plan: Nexus agent workflows

**Status:** planned, blocked on prerequisites; no product edits made.
**Target:** `kastek/products/cloud/web` (`@kasitek/cloud-web`), active Nexus client.
**Primary fixture:** [fixtures/nexus-agent-workflows.json](../fixtures/nexus-agent-workflows.json)
**Acceptance workflow IDs:** `NX-SHELL-01`, `NX-CHAT-01`, `NX-CHAT-02`, `NX-APPROVAL-01`,
`NX-ACTIVITY-01`, `NX-DEPLOY-01`.

## Goal and scope

Prove that `@kasitek-labs/design` can present Nexus's interactive agent workflows without changing
Nexus's backend, authentication, pairing transport, persistence, permissions or Agent Server
contract. Pilot surface is limited to:

1. Shell/navigation context (app shell, sidebar, workspace/server/product switchers, command
   palette, account menu, settings layout) for the hosted workspace.
2. Agent chat presentation (conversation transcript, composer, model/context pickers, Markdown,
   tool call/approval presentation) using Nexus's existing chat store/transport adapters.
3. Approvals and Activity presentation (filters, tables, run inspector timeline, status/feedback
   states).
4. A small deploy/draft-live status and confirmation slice to prove status/feedback components.

**Explicit non-goals:** no changes to `products/cloud/api`, pairing/DPoP, Ory sign-in, Agent Server
API/SDK, browser storage semantics, hosted deployment or live branding. Do not migrate the full
Nexus feature set (providers, knowledge, memory, workflows, applications, developers) in this
pilot; keep existing screens for those routes.

## Prerequisites and gate conditions

| Gate | Status / requirement |
| --- | --- |
| #5 visual direction | Must be approved before presenting pilot visuals to product owners. Current design accent/mark values are candidates only. |
| #15 DataTable | Needed for activity/approvals lists; verify sorting/keyboard/empty states. At inspected HEAD the design table was sort-only; re-check concurrent #15 work. |
| #16 Shell/switchers | Available in `@kasitek-labs/design/shell`; verify parity with Nexus `AppShell` (server context, theme, toasts, mobile drawer). |
| #18 Chat/Markdown/execution | `ChatComposer`, `Conversation`, `MessageBubble`, `ToolCall`, `ToolApproval`, `Markdown` exist; verify parity for streaming, stop/retry, reconnect and tool status. |
| #25 Regression checks | Must exist for accessibility, visual, package isolation and before/after evidence. |
| #7/#11/#24 distribution | Resolve how the pilot consumes the private alpha package (local tarball/workspace) and pin it. |
| #26 CI/artifact | Add an explicit build/test job and rollback artifact path for `products/cloud/web`; current kastek workflow matrix does not include cloud. |

If #15/#16/#18/#25 are not complete, keep the flag off and limit work to a local spike branch; do
not merge partial UI behind a default-on path.

## Implementation stages (after prerequisites)

1. **Baseline capture.** With existing Nexus + fixture server (`tests/fixtures/chat/main.tsx` or a
   local isolated Agent Server), capture screenshots and interaction evidence for every acceptance
   workflow at 1320/768/640/390/320, light/dark, and 200% zoom. Record current test results.
2. **Dependency and flag.** Add the pinned design package dependency and stylesheet import in a
   single entrypoint. Add a build-time flag (suggested `VITE_NEXUS_DESIGN_PILOT=1`) and a narrow
   route/component boundary so existing `AgentChat`, shell, approvals and activity remain untouched
   when the flag is off. Default off in all environments.
3. **Provider and theme bridge.** Mount one `DesignProvider` around the pilot subtree with
   `accent="nexus"` and mapped mode/density/sizes. Read existing `kasitek-cloud:theme` /
   `kasitek-console-theme` values without deleting or rewriting them. Ensure modals/menus/toasts
   portal into the provider scope and retain focus return.
4. **Shell slice.** Replace only the pilot shell wrapper with design `AppShell`/`Sidebar` and
   switchers while keeping Nexus `nexusNavigation`, route titles, server selection, product
   switcher and command actions as product callbacks. Verify mobile drawer, collapsed sidebar,
   active route, pending approvals count and account actions.
5. **Chat slice.** Map Nexus chat state to design `Conversation`, `MessageBubble`,
   `ConversationComposer`, `ModelPicker`, `Markdown`, `ToolCall` and `ToolApproval` through an
   adapter. Keep history sidebar, draft/live target switch, streaming/reconnect/stop/retry and
   ownership/reset behavior in Nexus state; do not move credentials or session IDs into design
   components. Keep existing `AgentChat.tsx` reachable behind the flag.
6. **Approvals and Activity slice.** Map synthetic fixture records to design `Tabs`, `Badge`,
   `DataTable`, `Timeline`, `ActivityFeed`, `Callout`/`ErrorState`/`EmptyState`,
   `ConfirmationDialog` and `Toast`. Keep approval decision API calls and stale/denied handling in
   Nexus.
7. **Deploy/status slice.** Use design status/callout/confirmation primitives for draft-vs-live
   status and deploy/rollback confirmation; do not change deploy APIs or state transitions.
8. **Acceptance and review.** Run fixture acceptance + existing Nexus unit/browser tests (isolated
   services only), compare evidence, record gaps and pass to #28. Keep flag off until #28 sign-off.

## Acceptance fixtures and verification

Fixture `nexus-agent-workflows.json` provides synthetic workspaces, agents, chats, approvals, runs
and expected behavior. It must be served by a local fixture server or in-memory test adapter; it
must not call real services.

Required assertions (details in fixture):

- **NX-SHELL-01:** shell/nav/command palette/workspace-server switching; mobile drawer; focus
  return; active route; no horizontal overflow; theme/size/density independence.
- **NX-CHAT-01:** new chat, send, stream, stop, retry, reload/reconnect, rename/archive/restore/
  delete, draft/live switch, Markdown tables/code/click-to-load image, XSS-safe rendering.
- **NX-CHAT-02:** per-chat model picker search/pagination/keyboard selection/reset; small dark
  viewport bounds; no external requests.
- **NX-APPROVAL-01:** filter, inspect action, approve/deny confirmation, stale/already-decided and
  read-only states; keyboard focus and status announcement.
- **NX-ACTIVITY-01:** status/agent filters, run inspector timeline, redacted tool payload, approval
  wait and recovery/next steps; empty/error/loading states.
- **NX-DEPLOY-01:** draft/live status, deploy review/confirmation and rollback presentation using
  synthetic records; no real deployment call.

**Existing suites to run before/after (local isolated dependencies only):**

```sh
pnpm --filter @kasitek/cloud-web typecheck
pnpm --filter @kasitek/cloud-web test
pnpm --filter @kasitek/cloud-web build
# Browser tests require isolated fixture/Agent Server/Postgres per package README; run only locally
# with synthetic data and no production env. Do not run pairing/hosted tests against hosted services.
```

Also verify CSS isolation and no external network requests in the pilot page; run #25 checks when
available.

## Reversible rollout and rollback

- **Flag:** `VITE_NEXUS_DESIGN_PILOT` (or equivalent documented build flag), default off; old
  components remain compiled in the same artifact during the pilot.
- **Staged enablement:** local fixture → internal preview with synthetic workspace → opt-in
  reviewer cohort (if approved) → broader adoption only after #28. No live branding or deployment
  change is part of this issue.
- **Rollback triggers:** any acceptance failure, new console/page error, external request, secret
  in storage/DOM, focus/keyboard regression, auth/pairing regression, or bundle/performance budget
  breach.
- **Rollback procedure:** set flag off (or revert the pilot imports/dependency), rebuild the
  frontend, and redeploy the previous verified artifact. No database/API/schema rollback is needed;
  preserve user theme keys and Nexus browser storage.

## Evidence required to close #26

- [ ] Before/after screenshots and interaction results for every fixture workflow in both themes
      and required viewports/zoom, using only synthetic data.
- [ ] Fresh output from existing Nexus unit/browser suites and #25 regression checks.
- [ ] Bundle size/performance comparison and artifact digest.
- [ ] List of deferred Nexus screens/capabilities and known gaps.
- [ ] Confirmation that no backend, auth, pairing, storage schema or live branding changed.
- [ ] Recorded rollback rehearsal (flag off restores previous UI with existing data intact).

## Outstanding manual checks

- [ ] Product owner approval of visual direction (#5) and pilot scope.
- [ ] Confirm design shell API parity with Nexus `AppShell` (server switcher, theme toggle, toast,
      brand mark, mobile behavior) against a running local Nexus.
- [ ] Confirm existing Nexus chat browser suite can run with local isolated Agent Server/Postgres
      and no production credentials.
- [ ] Confirm CI/artifact coverage for `products/cloud/web` and hosting environment for preview.
- [ ] Confirm whether `@kasitek-labs/ui` or design is the long-term canonical chat/execution API
      before touching `AgentChat`.

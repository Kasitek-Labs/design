# KasiTek Design System

A developer should be able to install one versioned package, select a product theme and build an accessible page without choosing typography, spacing, colours or interaction conventions from scratch.

[Live tracker](https://github.com/Kasitek-Labs/design/issues/1) · [Implementation issues](https://github.com/Kasitek-Labs/design/issues)

[Implementation status](docs/status.md) · [Selected direction and review examples](docs/design-direction.md)

## Delivery sequence

Phase numbers group related work. Follow the prerequisites in the issue index for execution order.

1. **Start with two audits.** Capture real workflows in [#2](https://github.com/Kasitek-Labs/design/issues/2) and trace reusable code in [#3](https://github.com/Kasitek-Labs/design/issues/3). Identify the active frontend for each product before changing anything.
2. **Choose the identity.** Compare three directions on identical fixtures. Record the product owner’s choice in #5. The current Console colours and Geist fonts are candidates until approved. Package scaffolding and governance can proceed alongside visual exploration.
3. **Prove installation.** Pack a local preview and build a page from documented imports outside the workspace. Verify CSS isolation, accessible themes, tenant switching and selective imports. Start the explorer with the first primitives and add stories as features land.
4. **Validate with two products.** Nexus tests interactive agent workflows. Spectra tests dense analytical data. Both must pass the regression checks in #25 on the same artifact before #28 approves broader adoption.
5. **Expand and rehearse.** Migrate Ripple and Vessel, then remaining consumers. Prepare public templates alongside adoption. Rehearse a stable release in #34. Optional catalogue research in #23 can finish independently.

## Shared design rules

- **Reuse first.** Use the shared component when it supports the workflow. Propose missing capabilities before duplicating a primitive.
- **One source of truth.** This repository owns colours, type, spacing, icons and brand masters. Consumers import versioned exports.
- **Controlled customisation.** Follow the matrix in #35. Product accents and tenant branding must preserve interaction, focus and status meanings.
- **Visual approval.** Record the selected direction in #5 before implementing visual foundations. Apply the writing guide in #36 and responsive rules in #37.
- **Automated checks.** Run #38 locally and in CI. Track existing debt separately and document each exception with an owner and expiry.
- **AI contributions.** Every coding agent working on KasiTek interfaces follows the same rules. Use the installed version’s documentation and the instructions in #22.

## Package and ownership

The proposed entry point is `@kasitek-labs/design`. Import the compiled stylesheet once, choose the product through `DesignProvider` and import React components by name. Expose CSS variables and assets for non-React consumers. Keep icons, brand assets, integrations, the shell and expensive data or editor features separately importable. Confirm distribution and compatibility in #7 before promising an install command.

The library owns presentation, accessibility and reusable interactions. Products supply data, routing, permissions, identity, storage and external actions. A table can expose sort state while the application fetches records. A chat composer can emit a message while Nexus decides whether to run it. Tenant branding must preserve legibility, status meanings and isolation.

## Completion policy

Use the linked issues for status. Close each with a deliverable, verification results and any remaining limitations. Record exceptions with an owner and review date. Consumer migrations need a reversible path and before-and-after evidence with synthetic data. Never include credentials or customer records in fixtures.

The stable release decision is separate from completion of the full rollout. Close the master tracker once every issue is resolved or explicitly deferred with a reason and follow-up. Registry publication, deployment and changes to live branding require separate release approval.

## Implementation index

### 1. Discovery and audit

| Deliverable | Requires |
| --- | --- |
| [#2](https://github.com/Kasitek-Labs/design/issues/2) Inventory existing interfaces and capture workflow baselines | Ready |
| [#3](https://github.com/Kasitek-Labs/design/issues/3) Audit shared code, duplicate components and migration risks | Ready |

### 2. Principles and visual exploration

| Deliverable | Requires |
| --- | --- |
| [#4](https://github.com/Kasitek-Labs/design/issues/4) Write the principles, content rules and review rubric | [#2](https://github.com/Kasitek-Labs/design/issues/2) |
| [#5](https://github.com/Kasitek-Labs/design/issues/5) Compare three visual directions and record the selected design | [#4](https://github.com/Kasitek-Labs/design/issues/4), [#35](https://github.com/Kasitek-Labs/design/issues/35), [#36](https://github.com/Kasitek-Labs/design/issues/36) |
| [#35](https://github.com/Kasitek-Labs/design/issues/35) Define the design consistency and customisation policy | [#3](https://github.com/Kasitek-Labs/design/issues/3), [#4](https://github.com/Kasitek-Labs/design/issues/4) |
| [#36](https://github.com/Kasitek-Labs/design/issues/36) Establish UX writing guidelines and brand voice | [#4](https://github.com/Kasitek-Labs/design/issues/4) |

### 3. Brand identity

| Deliverable | Requires |
| --- | --- |
| [#6](https://github.com/Kasitek-Labs/design/issues/6) Define the parent identity and product family | [#5](https://github.com/Kasitek-Labs/design/issues/5) |
| [#8](https://github.com/Kasitek-Labs/design/issues/8) Package brand assets and a consistent icon library | [#6](https://github.com/Kasitek-Labs/design/issues/6), [#7](https://github.com/Kasitek-Labs/design/issues/7), [#39](https://github.com/Kasitek-Labs/design/issues/39) |
| [#39](https://github.com/Kasitek-Labs/design/issues/39) Manage brand asset masters, exports and releases | [#6](https://github.com/Kasitek-Labs/design/issues/6) |

### 4. Library architecture and distribution

| Deliverable | Requires |
| --- | --- |
| [#7](https://github.com/Kasitek-Labs/design/issues/7) Scaffold the workspace and define the public package contract | [#3](https://github.com/Kasitek-Labs/design/issues/3) |
| [#11](https://github.com/Kasitek-Labs/design/issues/11) Verify package installation and CSS isolation | [#7](https://github.com/Kasitek-Labs/design/issues/7), [#10](https://github.com/Kasitek-Labs/design/issues/10) |

### 5. Foundations and themes

| Deliverable | Requires |
| --- | --- |
| [#9](https://github.com/Kasitek-Labs/design/issues/9) Define portable design tokens and typography | [#5](https://github.com/Kasitek-Labs/design/issues/5), [#7](https://github.com/Kasitek-Labs/design/issues/7), [#37](https://github.com/Kasitek-Labs/design/issues/37) |
| [#10](https://github.com/Kasitek-Labs/design/issues/10) Implement DesignProvider and tenant-safe themes | [#6](https://github.com/Kasitek-Labs/design/issues/6), [#9](https://github.com/Kasitek-Labs/design/issues/9) |
| [#37](https://github.com/Kasitek-Labs/design/issues/37) Define responsive layout and interaction standards | [#5](https://github.com/Kasitek-Labs/design/issues/5), [#35](https://github.com/Kasitek-Labs/design/issues/35) |

#### Adjustable typography and density

Let users enlarge a conversation while keeping the surrounding controls compact. The following sizes are starting points for the catalogue, given a 16px browser default.

| Setting | Proposed base | Applies to |
| --- | --- | --- |
| Interface | 14px | Navigation, controls, form labels and tables |
| Content | 15px | Messages, composer text, articles and reports |
| Code | 13px | Code blocks, editors, diffs and logs |

- [ ] **Tokens (#9).** Derive headings, labels and supporting text from their roles. Use relative sizes and unitless line heights. Preserve the browser's root size and zoom.
- [ ] **Provider (#10).** Accept independent size and density preferences at runtime. Apply them within each provider, including its menus, dialogs and toasts. Let products supply saved preferences. Preserve those choices when switching themes, products or tenant branding.
- [ ] **Layout (#37).** Compact and comfortable modes adjust spacing independently of type size. Allow rows, controls and toolbars to grow or wrap as text increases.
- [ ] **Appearance controls.** Offer a live preview and reset to defaults. Changing a size must preserve drafts, selections and keyboard focus.
- [ ] **Verification (#25).** Change each size independently and check the others stay fixed. Test enlarged text, 200% browser zoom and a 320px viewport in both themes and densities. Keep actions reachable and labels legible. Confine horizontal scrolling to content that needs it, such as wide tables and code blocks.

### 6. Core React components

| Deliverable | Requires |
| --- | --- |
| [#12](https://github.com/Kasitek-Labs/design/issues/12) Build layout, typography and action primitives | [#10](https://github.com/Kasitek-Labs/design/issues/10) |
| [#13](https://github.com/Kasitek-Labs/design/issues/13) Build form controls and validation patterns | [#12](https://github.com/Kasitek-Labs/design/issues/12) |
| [#14](https://github.com/Kasitek-Labs/design/issues/14) Standardise navigation, overlays and feedback | [#12](https://github.com/Kasitek-Labs/design/issues/12) |

### 7. Advanced components and application shell

| Deliverable | Requires |
| --- | --- |
| [#15](https://github.com/Kasitek-Labs/design/issues/15) Ship Table and DataTable with controlled data operations | [#13](https://github.com/Kasitek-Labs/design/issues/13), [#14](https://github.com/Kasitek-Labs/design/issues/14) |
| [#16](https://github.com/Kasitek-Labs/design/issues/16) Build the application shell and switchers | [#8](https://github.com/Kasitek-Labs/design/issues/8), [#13](https://github.com/Kasitek-Labs/design/issues/13), [#14](https://github.com/Kasitek-Labs/design/issues/14) |
| [#17](https://github.com/Kasitek-Labs/design/issues/17) Deliver charts, metrics, timelines and audit views | [#15](https://github.com/Kasitek-Labs/design/issues/15) |
| [#18](https://github.com/Kasitek-Labs/design/issues/18) Build chat, Markdown and execution views | [#14](https://github.com/Kasitek-Labs/design/issues/14) |
| [#19](https://github.com/Kasitek-Labs/design/issues/19) Provide optional editing, upload and resource controls | [#13](https://github.com/Kasitek-Labs/design/issues/13), [#14](https://github.com/Kasitek-Labs/design/issues/14) |

### 8. Documentation and playground

| Deliverable | Requires |
| --- | --- |
| [#20](https://github.com/Kasitek-Labs/design/issues/20) Create the component explorer and product playground | [#7](https://github.com/Kasitek-Labs/design/issues/7), [#12](https://github.com/Kasitek-Labs/design/issues/12) |
| [#21](https://github.com/Kasitek-Labs/design/issues/21) Build the design documentation site and quick start | [#11](https://github.com/Kasitek-Labs/design/issues/11), [#20](https://github.com/Kasitek-Labs/design/issues/20), [#35](https://github.com/Kasitek-Labs/design/issues/35), [#36](https://github.com/Kasitek-Labs/design/issues/36), [#37](https://github.com/Kasitek-Labs/design/issues/37), [#39](https://github.com/Kasitek-Labs/design/issues/39) |

### 9. AI coding workflows

| Deliverable | Requires |
| --- | --- |
| [#22](https://github.com/Kasitek-Labs/design/issues/22) Create the KasiTek design skill and agent instructions | [#21](https://github.com/Kasitek-Labs/design/issues/21), [#38](https://github.com/Kasitek-Labs/design/issues/38) |
| [#23](https://github.com/Kasitek-Labs/design/issues/23) Evaluate a read-only component catalogue for AI tools | [#22](https://github.com/Kasitek-Labs/design/issues/22) |

### 10. Product adoption

| Deliverable | Requires |
| --- | --- |
| [#26](https://github.com/Kasitek-Labs/design/issues/26) Pilot Nexus agent workflows | [#15](https://github.com/Kasitek-Labs/design/issues/15), [#16](https://github.com/Kasitek-Labs/design/issues/16), [#18](https://github.com/Kasitek-Labs/design/issues/18), [#25](https://github.com/Kasitek-Labs/design/issues/25) |
| [#27](https://github.com/Kasitek-Labs/design/issues/27) Pilot Spectra regression analysis | [#16](https://github.com/Kasitek-Labs/design/issues/16), [#17](https://github.com/Kasitek-Labs/design/issues/17), [#25](https://github.com/Kasitek-Labs/design/issues/25) |
| [#28](https://github.com/Kasitek-Labs/design/issues/28) Review both pilots and agree the stable API | [#21](https://github.com/Kasitek-Labs/design/issues/21), [#26](https://github.com/Kasitek-Labs/design/issues/26), [#27](https://github.com/Kasitek-Labs/design/issues/27) |
| [#29](https://github.com/Kasitek-Labs/design/issues/29) Migrate Ripple campaign workflows | [#28](https://github.com/Kasitek-Labs/design/issues/28) |
| [#30](https://github.com/Kasitek-Labs/design/issues/30) Migrate Vessel and validate white-label isolation | [#28](https://github.com/Kasitek-Labs/design/issues/28) |
| [#31](https://github.com/Kasitek-Labs/design/issues/31) Unify Console, administration and remaining consumers | [#29](https://github.com/Kasitek-Labs/design/issues/29), [#30](https://github.com/Kasitek-Labs/design/issues/30) |

### 11. Public brand rollout

| Deliverable | Requires |
| --- | --- |
| [#32](https://github.com/Kasitek-Labs/design/issues/32) Apply the identity to sites, docs and communications | [#6](https://github.com/Kasitek-Labs/design/issues/6), [#10](https://github.com/Kasitek-Labs/design/issues/10), [#21](https://github.com/Kasitek-Labs/design/issues/21), [#28](https://github.com/Kasitek-Labs/design/issues/28) |
| [#33](https://github.com/Kasitek-Labs/design/issues/33) Create README, demo and social preview templates | [#6](https://github.com/Kasitek-Labs/design/issues/6), [#28](https://github.com/Kasitek-Labs/design/issues/28) |

### 12. Governance and releases

| Deliverable | Requires |
| --- | --- |
| [#24](https://github.com/Kasitek-Labs/design/issues/24) Define governance, versioning and distribution policy | [#7](https://github.com/Kasitek-Labs/design/issues/7) |
| [#25](https://github.com/Kasitek-Labs/design/issues/25) Automate accessibility, visual and package regression checks | [#11](https://github.com/Kasitek-Labs/design/issues/11), [#20](https://github.com/Kasitek-Labs/design/issues/20), [#38](https://github.com/Kasitek-Labs/design/issues/38) |
| [#34](https://github.com/Kasitek-Labs/design/issues/34) Rehearse the first stable release | [#22](https://github.com/Kasitek-Labs/design/issues/22), [#24](https://github.com/Kasitek-Labs/design/issues/24), [#25](https://github.com/Kasitek-Labs/design/issues/25), [#28](https://github.com/Kasitek-Labs/design/issues/28) |
| [#38](https://github.com/Kasitek-Labs/design/issues/38) Automate design system compliance checks | [#12](https://github.com/Kasitek-Labs/design/issues/12), [#35](https://github.com/Kasitek-Labs/design/issues/35) |

# KasiTek design direction

The selected starting point is Precision with the Nexus visual treatment. The owner preferred the existing Nexus controls and identified that changing only the accent did too little to differentiate the early experiments. The React hub is the reference for subsequent work. The full cross-product comparison requested in [#5](https://github.com/Kasitek-Labs/design/issues/5) still lacks comparable screenshots and scores. The decision covers the direction, not approval of every asset or a release.

## How to review a screen

Use the same synthetic task in both themes, with a keyboard and at narrow width. Record a pass or a specific failure for each row. A missing warning, obscured action or inaccessible control blocks acceptance regardless of the other results.

| Principle | Observable test |
| --- | --- |
| Clarity | Identify the current workspace, state and next action without reading instructions. |
| Precision | Check label baselines, control heights and alignment at both densities and larger text sizes. |
| Restraint | Remove each banner or badge in turn. Keep it if its absence changes a decision. |
| Productivity | Complete the primary flow without a pointer. Escape dismisses overlays and restores focus. |
| Consistency | Shared actions use the same controls, names and keyboard behaviour across products. |
| Confidence | Before an action, identify its scope and consequence. After failure, find a recovery action without losing input. |

## Review examples

| Screen | Remove or replace | Keep |
| --- | --- | --- |
| Nexus Playground | Repeated sandbox explanation, test-session subtitle and duplicate draft version | One target selector, visible sandbox status and a warning before a real external action |
| Nexus Configure | Empty knowledge counts, repeated model metadata and a permanent autosave explanation | Selected model, failed save with Retry, advanced options on demand |
| Nexus Versions | Permanent explanation of immutable versions | At confirmation, “Roll back production to v3? Your draft stays unchanged.” and “Roll back” |
| Spectra comparison | A zero-regressions badge before a baseline exists | “Choose a baseline” if missing. Show “0 regressions” after a completed comparison because it affects the decision. |
| Restricted workspace | Account details, repeated role, status code and request ID | “You need the Viewer role for Nexus · Production.” and “Request access” |

Keep the accessible name when replacing a text button with an icon. Use sentence case, verb-led labels and counts with singular and plural forms. Treat a draft as editable work, a deployment as a released version and an evaluation as a measured run. Preserve the difference between an empty result and a failed request.

## Ownership and exceptions

Typography roles, spacing, focus, semantic feedback, input behaviour and shell interactions are shared. Users can adjust theme, density and text sizes. Products own destinations, data, permissions and workflows.

| Consumer | Allowed | Reject |
| --- | --- | --- |
| Nexus | Agent tools and approvals inside the shared conversation | Replacing keyboard focus with a hover effect |
| Spectra | Dense comparison rows with accessible values | Using the product yellow to mean both warning and selection |
| Vessel | Tenant mark and contrast-checked accent within the tenant provider | Changing global styles or replacing error colour with a tenant colour |

Reuse a public component when it supports the task. Extend it for a missing state shared by multiple products. Propose a new primitive with a keyboard example and tests when the interaction differs. Keep domain logic in the consumer. Record exceptions with a named owner, reason, affected screens, review date and removal condition.

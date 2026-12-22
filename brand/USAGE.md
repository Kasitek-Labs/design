# Usage and approval guidance

This is a process recommendation for KasiTek teams, not legal advice and not a licence grant. When in doubt, ask the brand owner before publishing.

## Scope

| Use | Guidance | Approval |
| --- | --- | --- |
| Internal hub, design docs, repository READMEs | Follow [GUIDELINES.md](GUIDELINES.md) and keep source links accurate | Normal repository review; no separate brand approval is recorded by this kit |
| Product UI, onboarding and release communications | Use package tokens/marks and templates with real, reviewed copy | Product owner review as part of the normal release process |
| Public websites, docs sites, marketing campaigns, email sends | Check copy, facts, accessibility, contrast and asset hashes | Record brand-owner approval before publishing |
| Paid media, co-branded partner material, events, merchandise | Confirm trademark, partner and production requirements | Written brand-owner approval plus any legal/partner review required |
| Third-party provider/tool marks | Use only as identifiers with the existing notice | Follow the mark owner's guidelines; do not imply endorsement |

## Approval workflow

1. Identify the exact assets by path and, for generated exports, by SHA-256 in `exports/manifest.json`.
2. Describe the intended use, audience, channels, launch date and owner in the relevant design issue or release record.
3. Check the content: factual claims, placeholder cleanup, alt text, contrast in both themes, responsive layout at 320 px, and no customer data or credentials.
4. Obtain a recorded decision from the accountable brand/product owner. A chat message or assumption is not a recorded approval.
5. Add a row to [APPROVALS.md](APPROVALS.md) with date, scope, asset/version/hash, decision owner, outcome and any conditions or expiry.
6. For public release, follow the separate deployment/registry approval process. Do not publish from this kit by default.

## Review checklist

- [ ] Genuine parent/product mark used from masters or generated exports (no redraw, recolour or generated substitute).
- [ ] Correct surface variant and clear space; minimum size respected.
- [ ] Typography uses Geist/Geist Mono roles and stays at or above the 11 px floor.
- [ ] Light and dark surfaces checked; contrast and focus states pass.
- [ ] Copy is concise, specific and free of unverified claims; placeholders replaced.
- [ ] All images have appropriate alt text or are marked decorative.
- [ ] Template/social preview renders at 320 px without overflow and at 1280×640 for previews.
- [ ] Version, export hash and approval record are linked.

## Current status

No approvals are recorded in this checkout. All marks, palettes and templates are the current implementation baseline and remain subject to the owner decisions tracked in the design issues (including visual direction #5). Do not describe them as “approved” until a record exists in [APPROVALS.md](APPROVALS.md).

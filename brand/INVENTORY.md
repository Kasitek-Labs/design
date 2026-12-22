# Brand asset inventory

Status values describe repository state, not legal clearance or owner approval. Current package baseline: `0.1.0-alpha.0`.

## Marks and icons

| ID | Asset | Master / source | Packaged exports | Status |
| --- | --- | --- | --- | --- |
| `parent-mark` | KasiTek Labs parent mark (stacked tiles) | `apps/site/src/kasitek.png` (500×500 RGBA PNG) | `exports/parent/kasitek-mark-500.png`, `exports/parent/favicon.svg` | Existing repository master; approval not recorded |
| `parent-favicons` | Parent favicons and app icons | Generated from `apps/site/src/kasitek.png` | `exports/parent/favicon.ico` (16/32/48), `favicon-{16,32,48}.png`, `apple-touch-icon.png` (180), `icon-{192,512}.png` | Generated; deterministic via `brand/export.mjs` |
| `product-nexus` | Nexus product mark | `packages/design/src/brand.tsx` geometry | `exports/products/nexus-mark-{on-dark,on-light,mono-light,mono-dark}.svg` | Existing repository master; approval not recorded |
| `product-spectra` | Spectra product mark | `packages/design/src/brand.tsx` geometry | `exports/products/spectra-mark-{on-dark,on-light,mono-light,mono-dark}.svg` | Existing repository master; approval not recorded |
| `product-ripple` | Ripple product mark | `packages/design/src/brand.tsx` geometry | `exports/products/ripple-mark-{on-dark,on-light,mono-light,mono-dark}.svg` | Existing repository master; approval not recorded |
| `product-vessel` | Vessel product mark | `packages/design/src/brand.tsx` geometry | `exports/products/vessel-mark-{on-dark,on-light,mono-light,mono-dark}.svg` | Existing repository master; approval not recorded |
| `infra-wordmarks` | Runtime, Memory, Execution | Neutral wordmarks; no separate pictorial marks | Not exported as marks | Descriptive labels only |
| `integrations` | Provider and tool marks | `packages/design/marks/provider-icons/`, `packages/design/marks/tool-icons/`, `packages/design/marks/NOTICE.txt` | Existing `@kasitek-labs/design/integrations` package export | Third-party/identifier marks; see notice and owners' guidelines |
| `ui-icons` | Shared UI icon set | `packages/design/src/icons.ts` (Lucide re-exports) | Existing `@kasitek-labs/design/icons` package export | Existing library dependency; not KasiTek marks |

## Typography and foundations

| ID | Asset | Master / source | Exports / docs | Status |
| --- | --- | --- | --- | --- |
| `type-geist` | Geist variable sans | Copied from `@fontsource-variable/geist` by `packages/design/assets.mjs` | `packages/design/dist/geist.woff2`, licence text alongside | Existing package asset; see PROVENANCE.md |
| `type-geist-mono` | Geist Mono | Copied from `@fontsource/geist-mono` by `packages/design/assets.mjs` | `packages/design/dist/geist-mono.woff2`, licence text alongside | Existing package asset; see PROVENANCE.md |
| `tokens` | Colour, spacing, type and state tokens | `packages/design/src/styles.css` and supporting CSS | `@kasitek-labs/design/styles.css` | Existing package baseline; visual direction approval is tracked separately in issue #5 |

## Social exports

| Repositories | Export files | Source | Status |
| --- | --- | --- | --- |
| Evals, Agents, Runtime, Memory, Execution | `exports/social/{evals,agents,runtime,memory,execution}-social-{dark,light}.svg` (1280×640) | `brand/export.mjs` using repo preview data and genuine marks | Generated templates; replace placeholder copy only as needed |

## Communication templates and docs

| Category | Files | Notes |
| --- | --- | --- |
| Brand docs | `README.md`, `INVENTORY.md`, `PROVENANCE.md`, `GUIDELINES.md`, `USAGE.md`, `VERSIONING.md`, `APPROVALS.md` | Internal guidance; approval status is explicitly pending |
| README | `templates/README-template.md` | Repository README skeleton with placeholder links and commands |
| Social | `templates/social-copy.md` + social SVG exports | 1280×640 preview and launch copy guidance |
| Demo | `templates/demo-script.md` | 10–20s demo checklist and storyboard |
| Marketing | `templates/marketing-one-pager.md` | Positioning one-pager skeleton |
| Email | `templates/email-announcement.html` | Responsive HTML email announcement skeleton |
| Presentation | `templates/presentation.html` | Self-contained keyboard-accessible slide template |
| Onboarding | `templates/onboarding-checklist.md` | Team and customer onboarding checklist |
| Release | `templates/release-notes.md` | Release notes and verification template |
| Docs | `templates/docs-page.md` | Documentation page skeleton |

## Machine-readable manifest

`exports/manifest.json` records the exporter schema, package version, source hashes, generated file paths, formats/dimensions and SHA-256 checksums. It records `approval: "not-recorded"` by design.

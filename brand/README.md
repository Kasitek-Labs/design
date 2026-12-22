# KasiTek Brand Kit

Working brand master guidance, exports and communication templates for the KasiTek Labs family. This kit reuses the genuine parent mark and product marks already in this repository; it does not redraw or replace them.

**Status:** alpha baseline (`@kasitek-labs/design` `0.1.0-alpha.0`). No owner sign-off, trademark clearance or external release approval is recorded in this checkout. Treat colours, marks and templates as the current implementation baseline until the approval register is updated. See [APPROVALS.md](APPROVALS.md).

## Contents

| Path | Purpose |
| --- | --- |
| [INVENTORY.md](INVENTORY.md) | Asset and document inventory with masters, exports and status |
| [PROVENANCE.md](PROVENANCE.md) | Where each asset came from and what this kit does not claim |
| [GUIDELINES.md](GUIDELINES.md) | Parent identity, product family, typography and graphic guidance |
| [USAGE.md](USAGE.md) | Usage scope, approval workflow and review checklist |
| [VERSIONING.md](VERSIONING.md) | Versioning, release and reproducible export process |
| [APPROVALS.md](APPROVALS.md) | Approval register and pending status (no approvals recorded) |
| [templates/](templates/) | README, social, demo, marketing, email, presentation, onboarding, release and docs templates |
| [exports/](exports/) | Generated SVG, PNG, ICO, social previews and manifest |
| [export.mjs](export.mjs) | Reproducible exporter (Node.js built-ins only) |

## Quick start

1. Use the masters or generated files in [exports/](exports/). Do not trace, redraw or generate replacement marks.
2. For product code, import from `@kasitek-labs/design/brand` (`ProductMark`, `productBrands`, `productMarkSvg`) and use the hub Brand pages for downloads and snippets.
3. For websites and docs, use the favicons in `exports/parent/` and product SVGs in `exports/products/`. The parent favicon set includes SVG, ICO (16/32/48) and PNG sizes (16, 32, 48, 180, 192, 512).
4. Regenerate exports after changing a master:

   ```bash
   node brand/export.mjs
   ```

   The exporter reads `apps/site/src/kasitek.png` and the product geometry in `packages/design/src/brand.tsx`, then writes deterministic files plus `exports/manifest.json`. It does not modify package `dist` output or any product repository.

5. Verify the kit in isolation without rebuilding shared output:

   ```bash
   node tests/brandKit.mjs
   ```

## Current limitations

- The parent mark master is a 500×500 raster PNG; there is no vector parent master in this repository. Favicons are resampled from that PNG by `export.mjs`.
- Product marks are vector geometry in source; favicons for products use the SVG exports. PNG product favicons are not generated because the exporter avoids a rasterisation dependency.
- Social preview exports are SVG templates with a font stack; text is not outlined. Install/use Geist and Geist Mono for exact rendering, or treat the text metrics as a starting point.
- Templates use placeholders such as `{{product_name}}`, `{{cta_url}}` and `{{MARK_DATA_URI}}`. Replace them and review copy before use.
- No registry publication, website deployment, product repository migration, legal review or owner approval is performed by this kit.

# Versioning, exports and releases

## Version model

Brand assets are versioned alongside the design package and explicit export manifests:

- **Package version:** currently `0.1.0-alpha.0` in `packages/design/package.json`.
- **Manifest schema:** `exports/manifest.json` uses `schema: 1` and records source hashes and per-file SHA-256 checksums.
- **Kit changes:** treat mark geometry, colours, names or filenames as versioned brand changes; treat copy/template edits as ordinary reviewed changes.

Suggested change levels for future releases (confirm in the governance issue before publishing):

| Change | Suggested level |
| --- | --- |
| Typo/copy fix in a template or doc, no filename/geometry/colour change | Patch |
| New template, additive export or new surface variant | Minor |
| Mark geometry, product naming, colour pair or breaking file path/API change | Major |

## Reproducible exports

1. Edit masters only in their owned locations (`apps/site/src/kasitek.png` for the parent raster, `packages/design/src/brand.tsx` for product geometry) with the appropriate review.
2. Run:

   ```bash
   node brand/export.mjs
   ```

   Use `--out <dir>` to write to an isolated directory for comparison. The exporter uses only Node.js built-ins, never uses timestamps in output, and never writes to `packages/design/dist` or product repositories.
3. Review the diff in `brand/exports/`, especially `manifest.json` hashes and any changed SVG geometry.
4. Run `node tests/brandKit.mjs` and the repository's existing test/build suites in an isolated copy or normal CI.
5. Commit masters, regenerated exports and manifest together. Never hand-edit generated files under `brand/exports/`.

## Release checklist

- [ ] Every changed asset has a provenance entry and appears in `INVENTORY.md`.
- [ ] `exports/manifest.json` regenerated; source hashes and file hashes reviewed.
- [ ] Favicons and app icons regenerated (SVG, ICO 16/32/48, PNG 16/32/48/180/192/512) and visually checked at 16 px.
- [ ] Product and parent SVG downloads match the package/hub variants.
- [ ] Social SVG templates and copy checked for placeholders and overflow.
- [ ] Approval record added to [APPROVALS.md](APPROVALS.md) or explicitly marked pending.
- [ ] Registry publication, deployment and consumer repository changes handled under separate release approval (not by this kit).

## Deprecation and filenames

Keep existing filenames stable where consumers may link to them. If a mark, colour or filename must be retired, document the replacement and keep the previous export for at least one minor release cycle where practical, with a note in the inventory. Version favicon URLs or add a cache-busting query when replacing cached icons in production.

## Current release status

No published brand-kit release is recorded. `brand/exports/manifest.json` is an alpha baseline with `approval: "not-recorded"`.

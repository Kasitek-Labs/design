# Visual regression and pinned inputs (#25)

`scripts/quality/check-visual.mjs` captures deterministic Chromium screenshots
of the built Design Hub for four reviewed views:

| View | Route | Viewport | Theme / density |
| --- | --- | --- | --- |
| `overview-light-1320` | `#/overview` | 1320×900 | light, teal, comfortable |
| `forms-dark-1320` | `#/components/forms` | 1320×900 | dark, nexus, compact |
| `playground-dark-390` | `#/patterns/playground` | 390×844 | dark, spectra, compact |
| `governance-light-390` | `#/standards/governance` | 390×844 | light, teal, comfortable |

Baselines are the reviewed PNGs in `scripts/quality/visual-baselines/`.
Run `npm run build` first; the script reads `apps/site/dist/index.html` and
never builds or modifies shared `dist/` itself.

```bash
node scripts/quality/check-visual.mjs                     # compare in CI/local
node scripts/quality/check-visual.mjs --only <view>       # debug one view
node scripts/quality/check-visual.mjs --update-baselines  # local review only
```

## Determinism and pinned inputs

- **Browser:** Playwright is pinned to `1.62.1` in `package.json`/lockfile;
  `browsers.json` selects the Chromium revision (currently revision `1234`,
  Chrome for Testing `151.0.7922.34`). CI installs exactly that browser with
  `npx playwright install chromium` on pinned `ubuntu-24.04` and Node `20.19.0`.
- **Fonts:** the hub bundles `geist.woff2` and `geist-mono.woff2` from
  `@fontsource-variable/geist` / `@fontsource/geist-mono`, versions pinned in
  `package-lock.json`; the build copies those files into the package and the
  single-file hub embeds them. Screenshots wait for `document.fonts.ready`,
  disable animations/caret, pin locale `en-US`, UTC timezone, device scale 1,
  reduced-motion and seed `DesignProvider` preferences before load.
- CI logs the resolved Playwright/Chromium/font versions. Updating the browser
  or font lockfile is a visual-input change: review screenshot diffs in that PR.

## Failure handling and intentional baseline updates

On a mismatch the script writes `artifacts/visual/<view>.actual.png`,
`<view>.expected.png` and a red-highlighted `<view>.diff.png` with changed pixel
count/percentage and bounding box; CI uploads these artifacts. A failure means
review the visual change (light/dark, desktop/mobile, font loading, spacing,
clipped text), not automatically re-baseline.

Intentional update policy:

1. Run the hub locally and compare the affected views before/after.
2. Obtain visual/design review (attach before/after or diff evidence in the PR)
   and update accessibility/visual notes in the issue.
3. Run `node scripts/quality/check-visual.mjs --update-baselines` **locally**;
   commit the changed PNGs with the explaining PR.
4. CI refuses `--update-baselines`; `--force-update` is only for an explicit
   release-owner override and is never used by the workflow.

## Fixture evidence

`scripts/quality/test-quality.mjs` proves the checker works without touching
the real hub: it captures a temporary fixture baseline, verifies an unchanged
fixture passes, changes the fixture background and verifies a failure with
pixel diff/bounding box artifacts, and verifies CI rejects baseline updates.

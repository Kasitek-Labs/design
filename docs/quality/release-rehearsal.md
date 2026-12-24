# Offline release rehearsal (#34 preparation)

Status: **candidate build preparation only — stable release remains on hold**.
Nothing in this workflow publishes, deploys or uses registry credentials.
Prerequisites #22, #24, #25 and #28 (pilot/API review) are not all closed, so the
rehearsal produces evidence for a later release decision, not a release. (A
public alpha `0.1.0-alpha.0` was published to npm on 2026-12-24 through
[`.github/workflows/publish.yml`](../../.github/workflows/publish.yml) — publish
run `51584775257`, verification run `51585298267`; the offline rehearsal below
remains read-only and makes no registry calls.)

## Command

```bash
# default: export HEAD into a temp workspace, offline frozen install, build,
# pack and verify a candidate; writes artifacts/release-rehearsal/<version>/
node scripts/quality/rehearse-release.mjs

# explicit ref/out, or allow a controlled network install if cache is cold:
node scripts/quality/rehearse-release.mjs --ref HEAD --out /tmp/rehearsal
node scripts/quality/rehearse-release.mjs --ref <tag-or-sha> --network-install
```

The script never runs `npm publish`, never changes the shared checkout and never
writes shared `dist/`; all building happens in a temporary directory created by
`git archive <ref>`. CI also exposes a manual, read-only
`.github/workflows/release-rehearsal.yml` (`workflow_dispatch` only) that warms
the npm cache with `npm ci`, runs the rehearsal offline and uploads the report
without publish permissions or tokens.

## What the rehearsal does

1. **Clean source export** — `git archive --format=tar <ref>` extracted to a
   temporary workspace, avoiding workspace aliases and local `dist/` artifacts.
2. **Frozen offline install** — `npm ci --ignore-scripts --no-audit --no-fund
   --offline` in the temp workspace. If the cache is cold the script fails with
   instructions; `--network-install` is explicit and opt-in.
3. **Build** — `npm run build -w @kasitek/design` in the clean workspace.
4. **Pack and verify** — packs with `--ignore-scripts` and runs the same
   verification as `verify-package.mjs` (tarball contents, export targets,
   runtime imports of every entry, type tests against packed declarations).
5. **Candidate artifacts** written under `--out`:
   - `<name>-<version>.tgz`
   - `checksums.sha256` (tarball + every packed file)
   - `RELEASE_NOTES.md` (compatibility, install instructions, changelog draft,
     rollback preparation, verification checklist, approval hold)
   - `REHEARSAL.json` (machine record: ref/SHA, tarball hash/size, checks,
     limitations)

Example result on this checkout (run in an isolated copy):
`kasitek-labs-design-0.1.0-alpha.0.tgz`, clean tarball export targets verified,
consumer type tests compiled, and checksums recorded. The candidate is **not**
published.

## Upgrade and rollback rehearsal status

- Candidate clean-install smoke is automated (above).
- Real upgrade/rollback across Nexus and Spectra pilots and reproduction of a
  reference page from public imports require pilot repositories and a previous
  released tarball; neither exists yet in this workspace. Record them as
  outstanding before closing #34:
  1. Install previous released version in a clean consumer; capture lockfile and
     smoke result.
  2. Install the candidate tarball; run consumer build/typecheck and visual/a11y
     review; capture diff/checksum.
  3. Rollback by restoring the previous `package.json`/lockfile (or previous
     tarball) and repeat the smoke checks.
- Never publish as part of a rehearsal; publication needs explicit release-owner
  approval and the role sign-offs in `versioning-and-distribution.md`.

## Release decision record (to complete at approval time)

- Decision: **HOLD** for stable — public alpha published 2026-12-24
  (`@kasitek/design@0.1.0-alpha.0`, public npm, MIT, signed provenance,
  `alpha`/`latest` tags); outstanding risks: #28 pilot/API sign-off, manual WCAG
  review record, security/privacy sign-off, real upgrade/rollback evidence.
- Approval roles: brand owner, API/compatibility reviewer, accessibility
  reviewer, release owner, security/privacy reviewer (see policy table).
- Review schedule: revisit after #28; review exceptions/baseline by their
  recorded dates (`2027-03-31` exception, `2027-06-30` baseline at the time of
  writing). Record any change in the release issue with artifact checksum.

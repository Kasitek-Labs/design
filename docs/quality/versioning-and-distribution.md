# Governance, versioning and distribution (#24)

Status: **private alpha published; stable release on hold**.
`@kasitek-labs/design@0.1.0-alpha.0` was published on 2026-12-24 to the private
GitHub Packages npm registry (`https://npm.pkg.github.com`, `@kasitek-labs`
scope, `alpha` dist-tag, restricted access) from commit `688d8b9` by
[`.github/workflows/publish.yml`](../../.github/workflows/publish.yml) (run
`51576590350`) using the workflow `GITHUB_TOKEN`. No domain deployment has
happened and product repositories have not been migrated. The package remains
installable from the workspace or a local tarball.

## Review roles

| Role | Owns | Current holder / status |
| --- | --- | --- |
| Brand owner | Product marks, brand masters, writing guide and visual direction (#5/#6/#36). | Product owner; record approval per brand/asset change. |
| API & compatibility reviewer | Public export map, TypeScript contract, semver/breaking classification, consumer build compatibility. | Design maintainers; required on any `package.json`, declaration or component API change. |
| Accessibility reviewer | WCAG 2.2 AA manual review, focus, contrast, motion and assistive-technology evidence. | Named reviewer per release/pilot; checklist sign-off required before stable. |
| Release owner | Version bump, lockfile/package checks, candidate rehearsal evidence, publication approval and rollback instructions. | KasiTek Design maintainers; must use protected release environment. |
| Security/privacy reviewer | Secrets, tenant isolation, provenance, dependency licences and asset notices. | Required before stable release; not yet signed off (the private alpha is restricted to the organisation). |

Every approval is recorded in the release issue/PR with commit SHA, artifact
checksum, date and outstanding risks. No single person should approve and
publish a stable release without the checklist evidence.

## Licensing and third-party inputs

- The root and package now declare `"license": "UNLICENSED"` with proprietary
  `LICENSE` files (added 2026-12-24 for the private alpha). The owner should
  confirm the long-term licence before stable or wider distribution.
- Bundled fonts ship with their upstream licences (`dist/geist-LICENSE.txt`,
  `dist/geist-mono-LICENSE.txt`). Brand/integration marks carry
  `dist/marks-NOTICE.txt` and `packages/design/marks/NOTICE.txt`; those notices
  must remain in every artifact and package update.
- Fixtures, screenshots and docs use synthetic data only. Do not add
  customer records, API responses, credentials or private source to packages,
  tests, catalogue manifests or screenshots.

## Semantic versioning for APIs and tokens

- **0.x alpha (current):** APIs may change; still record every breaking change
  in the changelog and provide a migration note. Pinned consumers should use an
  exact version/lockfile entry and test upgrades before merge.
- **1.0+ releases:** standard `MAJOR.MINOR.PATCH`.
  - **Major:** remove/rename an export or subpath, change required props or
    callback signatures, remove/rename a CSS token, remove an icon/brand mark,
    change browser/runtime support.
  - **Minor:** add components/props/subpaths, add tokens, deprecate without
    removal, or intentional visual updates that keep API compatibility.
  - **Patch:** bug, accessibility or contrast fixes without contract changes.
- **Token changes:** add tokens compatibly when possible. Rename/remove only in
  a major with an alias/deprecation window. Changing status meanings, focus
  rings or the 11px floor violates the required tier and needs an expiring
  exception even before 1.0.
- **Deprecation window:** announce in release notes, docs and (when feasible) a
  JSDoc `@deprecated` marker; keep the old export for at least one minor release
  and remove no sooner than the next major (or after two alpha/beta cycles
  pre-1.0). The compliance config's deprecated-import patterns are updated when
  a path is retired.

## Exceptions

Exceptions follow [`compliance.md`](compliance.md): scoped paths, named owner,
written reason, expiry inclusive date and tracking issue. They are reviewed at
least each baseline/exception review date; expired entries fail CI. Brand,
focus or status overrides require an accessibility/brand owner, not only a
consumer team.

## Distribution and registry access plan

- **Current alpha channel:** private GitHub Packages registry plus local
  `npm pack` tarball and workspace consumption. Offline install is verified by
  `tests/consumer.mjs` and `scripts/quality/rehearse-release.mjs` (see
  [`release-rehearsal.md`](release-rehearsal.md)). Consumers configure
  `@kasitek-labs:registry=https://npm.pkg.github.com` and authenticate with a
  token carrying `read:packages` (in Actions, `GITHUB_TOKEN` with
  `packages: read` and repository access to the package).
- **Registry (confirmed):** GitHub Packages npm registry under the
  `Kasitek-Labs` organisation, package `@kasitek-labs/design`, restricted
  visibility. Repository access is controlled through GitHub package settings;
  consuming repositories such as `kastek` must be granted read access.
- **Access and publishing:** CI reads use read-only tokens. Publishing runs
  through `.github/workflows/publish.yml` (`workflow_dispatch` only,
  `packages: write`, protected `release` environment) with the short-lived
  workflow `GITHUB_TOKEN`; no long-lived publish token is committed. Local
  publication requires an organisation member token with `write:packages`.
- **Published versions:** `0.1.0-alpha.0` published 2026-12-24 with `--tag alpha`
  and restricted access. Future prereleases must publish under `alpha`/`beta`
  tags (never `latest`), after the quality workflow is green and the packed
  artifact is verified; record the version, tag, run and commit in the release
  issue. `latest` and stable releases remain gated by the approval status below.
- **Public boundary:** brand masters/internal roadmap stay in the private hub;
  only approved `package` files and public docs/templates leave the boundary.
  Do not include the hub `apps/site` content or internal status in the package.

## Changelog and upgrade PRs

- Maintain release notes from merged commits using the rehearsal draft as a
  starting point; group breaking changes, additions, fixes, deprecations and
  token changes. Attach the candidate tarball checksum and compatibility notes.
- Consumer upgrade PRs: bump the exact version/lockfile, run consumer
  typecheck/build and tests, run the design compliance check, compare affected
  visuals and complete manual accessibility review when UI changed. Keep a
  reversible rollback: previous lockfile/tarball and rollback instructions in
  the PR.
- Rollback to the previous pinned version restores the known artifact; if a
  release is bad, deprecate/unpublish only through the release owner and record
  the decision.

## Approval status for stable release

Stable release remains **on hold** until #28 pilot/API review, accessibility
manual review evidence, long-term licence confirmation, consumer access review
and the owner role sign-offs are recorded. Registry scope (GitHub Packages
under `Kasitek-Labs`) is confirmed. See
[`release-rehearsal.md`](release-rehearsal.md) for the offline rehearsal and
approval schedule.

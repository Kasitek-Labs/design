# Governance, versioning and distribution (#24)

Status: **public alpha published; stable release on hold**.
`@kasitek/design@0.1.0-alpha.0` was published on 2026-12-24 to the public npm
registry (`https://registry.npmjs.org`, `@kasitek` scope, MIT licence, public
access, `alpha` and `latest` dist-tags, signed npm provenance) from commit
`ec0e6d7` by [`.github/workflows/publish.yml`](../../.github/workflows/publish.yml)
(publish run `51584775257`; idempotent verification run `51585298267`). A clean
install from npm was verified without any `.npmrc` override or token. The
earlier private `@kasitek-labs/design@0.1.0-alpha.0` GitHub Packages version
(run `51576590350`) is superseded and will not be updated. No domain deployment
has happened and product repositories have not been migrated. The package
remains installable from the workspace or a local tarball.

## Review roles

| Role | Owns | Current holder / status |
| --- | --- | --- |
| Brand owner | Product marks, brand masters, writing guide and visual direction (#5/#6/#36). | Product owner; record approval per brand/asset change. |
| API & compatibility reviewer | Public export map, TypeScript contract, semver/breaking classification, consumer build compatibility. | Design maintainers; required on any `package.json`, declaration or component API change. |
| Accessibility reviewer | WCAG 2.2 AA manual review, focus, contrast, motion and assistive-technology evidence. | Named reviewer per release/pilot; checklist sign-off required before stable. |
| Release owner | Version bump, lockfile/package checks, candidate rehearsal evidence, publication approval and rollback instructions. | KasiTek Design maintainers; must use protected release environment. |
| Security/privacy reviewer | Secrets, tenant isolation, provenance, dependency licences and asset notices. | Required before stable release; not yet signed off (the public alpha carries npm provenance). |

Every approval is recorded in the release issue/PR with commit SHA, artifact
checksum, date and outstanding risks. No single person should approve and
publish a stable release without the checklist evidence.

## Licensing and third-party inputs

- The published package uses the **MIT** licence (`packages/design/LICENSE`);
  the root `LICENSE` keeps the rest of the repository proprietary and records
  that exception. The owner may revisit the licence before stable, but MIT is
  the approved licence for the public alpha.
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

- **Current alpha channel:** public npm registry plus local `npm pack` tarball
  and workspace consumption. Consumers need no registry override or token.
  Offline install is verified by `tests/consumer.mjs` and
  `scripts/quality/rehearse-release.mjs` (see
  [`release-rehearsal.md`](release-rehearsal.md)).
- **Registry (confirmed):** public npm (`https://registry.npmjs.org`), scope
  `@kasitek`, package `@kasitek/design`, `access: "public"`. The source
  repository `Kasitek-Labs/design` is public so GitHub Actions can publish with
  the organisation `NPM_TOKEN` secret (org secrets only reach public repos on
  the current plan) and attach npm provenance.
- **Access and publishing:** publishing runs through
  `.github/workflows/publish.yml` (`workflow_dispatch` only, protected
  `release` environment, `id-token: write` for provenance) with the
  organisation `NPM_TOKEN` secret; no publish token is stored in the
  repository. The job skips the publish step when the package version already
  exists, then verifies the registry entry. Local publication requires a
  valid npm login/token.
- **Published versions:** `0.1.0-alpha.0` published 2026-12-24 under MIT with
  `--tag alpha` and npm provenance; because it was the first version, npm also
  set `latest` to it. npm's asynchronous first-publish processing created a
  temporary `0.0.0-stage` placeholder before the real version appeared — that
  placeholder is not a release. Future prereleases publish under `alpha`/`beta`
  tags (never `latest`), after the quality workflow is green and the packed
  artifact is verified; record the version, tag, run and commit in the release
  issue. Stable releases remain gated by the approval status below.
- **Public boundary:** the npm tarball ships only the built package files
  (`dist`, `LICENSE`, `package.json`). Do not include the hub `apps/site`
  content, fixtures or internal status in the package.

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
manual review evidence, security/privacy sign-off and the owner role sign-offs
are recorded. Registry scope (public npm under `@kasitek`), the MIT licence and
publication of the `0.1.0-alpha.0` public alpha are confirmed. See
[`release-rehearsal.md`](release-rehearsal.md) for the offline rehearsal and
approval schedule.

# Governance, versioning and distribution (#24)

Status: **policy defined, publication not approved**. The package is
`@kasitek-labs/design@0.1.0-alpha.0` with `"private": true`, installed only from
the workspace or a local tarball. No registry publication, domain deployment or
credential use has happened.

## Review roles

| Role | Owns | Current holder / status |
| --- | --- | --- |
| Brand owner | Product marks, brand masters, writing guide and visual direction (#5/#6/#36). | Product owner; record approval per brand/asset change. |
| API & compatibility reviewer | Public export map, TypeScript contract, semver/breaking classification, consumer build compatibility. | Design maintainers; required on any `package.json`, declaration or component API change. |
| Accessibility reviewer | WCAG 2.2 AA manual review, focus, contrast, motion and assistive-technology evidence. | Named reviewer per release/pilot; checklist sign-off required before stable. |
| Release owner | Version bump, lockfile/package checks, candidate rehearsal evidence, publication approval and rollback instructions. | KasiTek Design maintainers; must use protected release environment. |
| Security/privacy reviewer | Secrets, tenant isolation, provenance, dependency licences and asset notices. | Required before any registry publication; not yet signed off. |

Every approval is recorded in the release issue/PR with commit SHA, artifact
checksum, date and outstanding risks. No single person should approve and
publish a stable release without the checklist evidence.

## Licensing and third-party inputs

- The root/package currently declares no `license` field and there is no root
  `LICENSE` file. **Resolve this before publishing**: the owner must choose an
  SPDX licence or explicitly document private/proprietary distribution and add
  the corresponding root/package metadata.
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

- **Current alpha channel:** local `npm pack` tarball and workspace consumption;
  offline install verified by `tests/consumer.mjs` and
  `scripts/quality/rehearse-release.mjs` (see
  [`release-rehearsal.md`](release-rehearsal.md)).
- **Proposed restricted registry:** publish under the `@kasitek-labs` scope to a
  private registry/package (preferred: GitHub Packages linked to the
  organisation, or npm private scope). Scope ownership, billing/access and
  organisation permissions must be confirmed by organisation owners first; this
  was not verified against the registry from this environment.
- **Access:** read access limited to the design and product engineering teams;
  CI uses a read token with no publish rights. Publish uses OIDC/provenance
  from a protected GitHub environment (`release`) with required reviewers and
  branch protection on `main`. No long-lived publish token is committed.
- **Publication (not yet approved):** build from a clean tag, run CI, verify
  the tarball checksum and contents, publish with provenance/restricted access,
  record the exact version and checksum in the release issue. Do not publish
  `0.1.0-alpha.0` automatically.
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
manual review evidence, licence decision, registry scope/access confirmation
and the owner role sign-offs are recorded. See
[`release-rehearsal.md`](release-rehearsal.md) for the offline rehearsal and
approval schedule.

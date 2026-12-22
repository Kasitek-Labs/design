# Read-only component catalogue evaluation (#23)

**Decision: defer building an MCP/read-only catalogue service now.** Keep the
versioned manifest prototype at
`docs/quality/catalogue-manifest.prototype.json` and the validator/lookup script
`scripts/quality/evaluate-catalogue.mjs` as a low-cost experiment to revisit
after the stable API decision (#28). This experiment does not block adoption.

## Prototype

- Versioned manifest with `schemaVersion: 1`, `package`, exact
  `packageVersion`, entries (subpath + import specifier), components with props
  and public examples, deprecations and links. It contains 9 entries and 16
  representative components in ~8.5 KiB, compared with README (~10.5 KiB) and
  the built single-file hub (~1.07 MiB).
- `evaluate-catalogue.mjs` validates the manifest against
  `packages/design/package.json` exports and the built modules before use:
  unknown subpaths, renamed/missing components, stale examples, version drift
  and disallowed sensitive fields fail closed. `--version` rejects unknown
  versions with the exact available version; `--lookup <Component>` returns
  import path, props and example locally without network.
- Provenance is public-only: `package.json` exports, built declarations/examples
  and README/hub docs. The validator rejects keys such as `credentials`,
  `secrets`, `password`, `apiKey`, `accessToken`, `privateKey`, `privateSource`
  and never echoes their values.
- Files: `docs/quality/catalogue-manifest.prototype.json`,
  `scripts/quality/evaluate-catalogue.mjs`; fixture tests in
  `scripts/quality/test-quality.mjs`.

## Comparison on identical tasks

These are structural/local outcomes, not a paid model benchmark (limitation
below). Both paths used the same installed version `0.1.0-alpha.0`.

| Task | Documentation alone (README + hub) | Local read-only manifest |
| --- | --- | --- |
| Find Button import path, variants and safe usage | Accurate; requires reading README/hub or searching 1.07 MiB built HTML; examples manual. | Single lookup returns `@kasitek-labs/design`, props (`variant`, `size`, `loading`, …) and example; ~8.5 KiB scan. |
| Choose controlled table sorting | Hub page explains `sort`/`onSort`; must locate declarations for exact required props. | Entry lists `DataTable` required props and a controlled-sort example directly. |
| Detect old import names / unknown version | Documentation explains exports, but stale snippets can persist; unknown version needs manual package.json check. | Exact version check rejects unknown; deprecated modules are listed; validator fails stale examples against built exports. |
| Compose API key screen (create, one-time reveal, revoke) | Possible by reading several hub pages; no machine-checkable output. | Manifest gives a quick path only; it is not exhaustive (16 components, missing many props/states such as ConfirmationDialog details), so docs remain the fallback. |

Measured local cost: manifest 8.5 KiB; validation/lookup script runs offline in
under a second with zero model/API cost. Not measured: live agent task success,
latency or token cost with/without an MCP server.

## Build or defer decision

**Defer.** Reasons:

- The package is private/alpha and has no registry; a served catalogue or MCP
  server would add auth, versioning, deployment and monitoring cost for a
  surface that is still changing.
- Documentation and TypeScript declarations already cover discovery; the
  prototype shows a generated read-only JSON is feasible later, but manual
  maintenance is a staleness risk unless generated from declarations.
- The prototype already provides most discovery value as a checked-in JSON file
  + local lookup, without running a server.
- Revisit after #28 stabilises the API and pilots exist: generate the manifest
  from declarations/docs during release, publish as a read-only artifact, and
  only add an MCP wrapper if measured agent tasks justify it. Estimated build
  cost if revisited: 2–4 developer days plus generation tests; ongoing cost
  mainly release-time validation, which this validator can reuse.

## Risks / limitations

- Manual manifest content can lag new components; validator catches nonexistent
  exports/version drift in CI, not missing-but-unlisted props.
- No live LLM/MCP A/B trial was run; cost/outcome comparison is structural and
  should be repeated if an MCP server is proposed.
- Do not add private source, credentials or unpublished internal docs to a
  future catalogue; keep it derived from public package exports and examples.

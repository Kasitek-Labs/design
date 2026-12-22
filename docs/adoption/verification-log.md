# Read-only verification log

**Date:** 2026-12-22
**Scope:** documentation and synthetic fixtures under `design/docs/adoption/` only.
**Method:** local static inspection and local fixture validation. No network calls, no product
builds/tests executed, no product files or databases changed.

## Checkout state observed

```text
design                        3de3e0ab585b  main
kasitek-labs/kastek           28b9ed4b9184  feat/nexus-persistent-chat
kasitek-labs/kastek-marketing-local  efe418045311  main (separate shallow clone)
kasitek-labs/agents           b5642e58ed8f  main
kasitek-labs/evals            e995391c1276  main
kasitek-labs/execution        47855deda661  main
kasitek-labs/memory           bbe7d56f02ae  main
kasitek-labs/runtime          6f07dd2d2357  main
kasitek-labs/kasitek-bench-lab f2faa8b7d1bd main
kasitek-labs/engineering      b3dce4c20739  main
```

The design working tree included changes after the reference commit. Recheck component
capabilities against the exact package selected for the pilots.

## Evidence gathered

| Check | Result |
| --- | --- |
| `@kasitek-labs/design` references in `kastek` products/apps/packages | 0 matches |
| Design package source | 27 files, 19,620 lines across `src/*.{ts,tsx,css}`; `private: true`, `0.1.0-alpha.0` |
| Design tests | 9 Chromium suites in `tests/*.mjs`; no Firefox/WebKit/axe/visual-snapshot tooling found |
| Local UI file counts in `kastek` | Vessel 58; Growth 26 (22 one-line `@kasitek-labs/ui` re-exports); Agents 10 (9 re-exports); Admin 16 |
| Active route/page counts | Growth 54 `page.tsx`; Vessel 29 screens; Agents 132 `platform/` files; Admin 47 dashboard pages + 101 API route handlers; Labs 11 pages; Docs 64 content files; Console 11 destinations |
| Nexus entrypoint | `products/cloud/web/src/main.tsx` → `CloudProvider` + `CloudApp`; workspace route regex and `nexus-ui/routes.tsx` cases verified |
| Spectra entrypoint | `products/spectra/web/src/main.tsx` → `SpectraProvider` + `WorkflowProvider` + `App`; managed and `/direct/*` route tables verified |
| Ripple entrypoint | `products/growth/web/react-router.config.ts` (`ssr: false`, prerender `/`) and `src/root.tsx`; campaign routes/components verified |
| Vessel entrypoint | `products/agency/web/src/main.tsx` → `Providers` + `AgencyRoutes`; `tenant-context.ts` branding/`--accent` overrides verified |
| Agents entrypoint | `products/agents/web/src/main.tsx` → `ConfirmationProvider` + `RouterProvider` + `Toaster`; `platform/` and router verified |
| Console entrypoint | `apps/console/src/main.tsx` dynamic demo import in `--mode demo`; 11 destinations and docs fail-closed behavior verified |
| Admin/Labs/Docs entrypoints | Next.js layouts/routes and Astro config verified |
| CI/deploy workflow gaps | `monorepo.yml` groups omit cloud/console; `browser-e2e.yml` omits cloud; `deploy-frontends.yml` apps omit cloud/spectra/console; `deployment-images.mjs` `staging-web` watch paths omit cloud/spectra/console |
| Duplicate assets | Product SVGs repeated under 4 product `public/` trees + `apps/docs/public/` + Console marks + design brand marks; Nexus local provider/tool icons (50 files) vs design marks; multiple font/icon packages |
| Non-active/out-of-scope checkouts | `kastek-marketing-local` older separate clone; `agents` UI retired per `docs/verification/ui-retirement.md`; `evals`/`memory`/`runtime`/`engineering` no frontend; `execution` and `kasitek-bench-lab` vanilla developer UIs |
| Fixture validation | `node docs/adoption/fixtures/validate.mjs` → 9 checks passed; 5 fixture files, 31 workflows total (Nexus 6, Spectra 8, Ripple 6, Vessel 5, Console/Admin 6) |

## Fixture validation output

```text
  ok console-admin.json: 6 workflows, 3799 data bytes, synthetic and local-only
  ok nexus-agent-workflows.json: 6 workflows, 6483 data bytes, synthetic and local-only
  ok ripple-campaigns.json: 6 workflows, 3189 data bytes, synthetic and local-only
  ok spectra-regression.json: 8 workflows, 11286 data bytes, synthetic and local-only
  ok vessel-whitelabel.json: 5 workflows, 3462 data bytes, synthetic and local-only
  ok spectra-regression.json: cross-references and coverage edge states valid
  ok vessel-whitelabel.json: overlapping synthetic IDs intentionally present across tenants
  ok vessel-whitelabel.json: tenant references and overlapping-ID isolation fixture valid
  ok nexus-agent-workflows.json: workspace/host/agent/chat references valid

Validated 9 fixture checks; all synthetic, local-only and structurally valid.
```

## Not executed / outstanding manual checks

- No product build, typecheck, unit test or browser suite was executed; cited product tests are
  existing checked-in coverage only.
- No hosted service, Ory instance, Agent Server, database, provider API or external URL was
  contacted.
- No screenshots were captured; baseline/after visual evidence must be captured by each pilot in a
  local isolated environment.
- No accessibility tooling (axe/screen reader), cross-browser (Firefox/WebKit) or visual-regression
  tooling was run; #25 must establish this automation.
- Visual direction #5, package distribution #7/#11/#24, customisation policy #35 and stable API #28
  decisions require human approval and were not assumed.
- Product owners must confirm active branch/main parity, CI/deployment artifact paths and pilot
  environments before implementation.

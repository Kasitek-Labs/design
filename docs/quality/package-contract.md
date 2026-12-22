# Package contract and installation verification (#7, #11)

This records the public package boundary and the verification preparation for
the installation/isolation work. It does not publish anything or promise a
stable install command before `#28`/`#34` approval.

## Boundaries and public contract

- Package: `@kasitek-labs/design` (`0.1.0-alpha.0`, private until approved),
  ESM-only `"type": "module"`, TypeScript declarations emitted beside JS.
- Peer dependencies: `react` and `react-dom` `^18.3.1 || ^19.0.0`. The library
  must not bundle a second React; consumers provide one copy.
- Runtime dependencies stay limited to `lucide-react` (pinned exact) and
  `react-markdown`; fonts are bundled `woff2` assets with licences copied to
  `dist/`. Optional features are split across subpaths so importing root
  primitives does not pull charts, editor, chat, shell or brand marks.
- Node support: package build and tooling require Node `20.19+` (Vite 7
  requirement) and npm with lockfile v3 (`npm ci`); pnpm is **not currently
  configured or verified** — the repository uses `package-lock.json` and npm
  scripts. If a consumer requires pnpm, add a dedicated fixture/lockfile and
  verify `pnpm pack`/install before claiming support.
- Framework-neutral outputs: compiled JS, `.d.ts` files, `dist/styles.css`
  (scoped to `.kt-*` selectors), font files, mark assets/notices and the export
  map in `packages/design/package.json`. Consumers can use React with any
  bundler that honours `exports`; CSS-only usage imports `styles.css` and the
  `--kt-*` tokens/classes.
- Browser target: ES2022 output; uses modern platform features (top-layer
  dialogs/popover where supported, `light-dark()`/`color-mix()` with graceful
  browser handling in CSS). Validate target browsers in consumer CI before
  claiming support.
- App-owned concerns: routing, identity, permissions, tenant data/queries,
  storage, secret generation, network/streaming, file transfers and side
  effects. Components accept controlled values/callbacks and never contain
  product API credentials.

## Public entrypoints (contract)

`packages/design/package.json` `exports` is the source of truth. Current JS
entries: root `.`, `./table`, `./chat`, `./editor`, `./brand`, `./integrations`,
`./shell`, `./charts`, `./icons`, plus `./styles.css`. Deep imports into `/src`
or `/dist/*` are unsupported and rejected by the compliance checker. New
entrypoints must update exports, manifest/docs and budgets.

## Verified today

- Frozen install in CI: `.github/workflows/quality.yml` runs `npm ci` before
  build/checks; lockfile is committed.
- Declarations/types: `npm run build` runs `tsc` with declarations;
  `scripts/quality/verify-package.mjs` packs with `--ignore-scripts`, extracts
  into a clean temporary consumer without workspace aliases, imports every
  public JS entry by package specifier and compiles positive/negative type
  tests in `scripts/quality/fixtures/types/` against the packed `.d.ts` files.
  A missing export target fails with file/target diagnostics (fixture
  `scripts/quality/fixtures/broken-package/`).
- CSS isolation: `tests/consumer.mjs` installs the tarball in an empty project
  outside the workspace with real npm/Vite, checks `.kt-*` selector scoping and
  host CSS isolation in Chromium. `tests/site.mjs` checks the hub consumer.
- Selective imports: `scripts/quality/check-selective.mjs` builds isolated
  imports from the packed tarball with Vite and asserts unrelated feature
  markers are absent (root primitives exclude charts/editor/chat/shell/table;
  icons/table/charts/editor exclude each other as configured). Compressed
  budgets live in `scripts/quality/budgets.json` and are enforced by
  `check-budgets.mjs` / `check-selective.mjs`.

### In progress / not yet done for #11

- Add dedicated server-rendered React and CSS-only fixtures consuming the
  tarball (currently the clean consumer is Vite/client + Chromium; Node SSR
  hydration and a CSS-only page need explicit fixtures).
- Tailwind isolation comparison (with and without Tailwind preflight/reset) has
  not been built; add it alongside the CSS-only fixture.
- Confirm registry scope ownership and access (see
  [`versioning-and-distribution.md`](versioning-and-distribution.md)); scope was
  not checked online. No publish command is enabled in CI.

## Local workflow

```bash
npm ci                       # frozen install from lockfile
npm run build                # compile declarations/assets and hub
node scripts/quality/verify-package.mjs
node scripts/quality/check-budgets.mjs
node scripts/quality/check-selective.mjs
npm test                     # existing browser + packed consumer suites
# local tarball without publishing:
(cd packages/design && npm pack --ignore-scripts --pack-destination /tmp)
```

`scripts/quality/package-harness.mjs` packs and extracts a clean consumer using
read-only symlinks to workspace dependencies, keeping type/selective checks
offline and avoiding modifications to the shared `dist/` while validating.

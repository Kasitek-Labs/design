# KasiTek Design System

Shared themes, brand assets and accessible components for Nexus, Spectra, Ripple, Vessel and the wider KasiTek family.

**Status** — Early alpha (`0.1.0-alpha.0`). The library builds, packs and installs from a tarball, and the catalogue consumes it as a real dependency. It is not published to a registry yet, and product repositories have not been migrated.

- [Master implementation plan](IMPLEMENTATION_PLAN.md)
- [Live checklist for all 12 phases](https://github.com/Kasitek-Labs/design/issues/1)

## Workspace

| Path | Purpose |
| --- | --- |
| `packages/design` | The `@kasitek-labs/design` package: source, compiled output, fonts and styles |
| `apps/catalogue` | React catalogue that imports the built package through its public exports |
| `tests` | Chromium checks for the catalogue and a clean-room consumer install |

Requires Node 20.19+ (Vite 7) and npm.

## Quick start

```tsx
import { DesignProvider, Button, TextField } from '@kasitek-labs/design'
import '@kasitek-labs/design/styles.css'

export function SaveForm() {
  return (
    <DesignProvider mode="system" accent="nexus" uiSize={14} contentSize={15} codeSize={13}>
      <TextField label="Project name" required />
      <Button variant="primary" type="submit">
        Save
      </Button>
    </DesignProvider>
  )
}
```

`DesignProvider` accepts `mode` (`system`, `light`, `dark`), `accent` (`teal`, `nexus`, `spectra`, `ripple`, `vessel`), `density` (`comfortable`, `compact`) and independent `uiSize`, `contentSize` and `codeSize` values. Sizes are converted to `rem`, so browser zoom and a user's root font size are respected. Derived label sizes never drop below 11px.

### Exports

| Entry point | Contents |
| --- | --- |
| `@kasitek-labs/design` | `DesignProvider`, `AppearanceSettings`, `Button`, `IconButton`, `Input`, `Select`, `Textarea`, `TextField`, `PasswordField`, `Switch`, `Badge`, `Callout`, `Card`, `Text`, `Modal`, defaults and types |
| `@kasitek-labs/design/table` | `DataTable` with consumer-controlled sorting |
| `@kasitek-labs/design/chat` | `ChatComposer` with auto-grow, Enter to send, Shift+Enter for a new line, streaming and stop |
| `@kasitek-labs/design/brand` | `ProductMark` for Nexus, Spectra, Ripple and Vessel |
| `@kasitek-labs/design/icons` | Re-exported Lucide icons used across the library |
| `@kasitek-labs/design/styles.css` | Theme tokens, fonts and component styles scoped to `.kt-design` / `.kt-*` |

## Commands

```bash
npm install
npm run build     # compile the package and the catalogue
npm test          # build, then run the catalogue and consumer suites in Chromium
npm run dev       # build the package and serve the catalogue with Vite
npm run format    # format sources with Prettier
```

`npm test` runs two suites:

- **Catalogue** (`tests/catalogue.mjs`): every page at 1320, 768, 640, 390 and 320px in both themes; independent type sizes and density; persistence and fallback for stored preferences; the 11px minimum; system colour scheme; modal focus handling; form validation and ARIA wiring; table sorting by mouse and keyboard; chat send, streaming, stop, multiline and auto-grow; the mobile drawer; and enlarged-text / 200% zoom (640px) layouts.
- **Consumer** (`tests/consumer.mjs`): packs `@kasitek-labs/design`, checks the tarball contents and CSS scoping, installs it into an empty project outside the workspace, type-checks and builds that project with Vite, and verifies host CSS isolation, bundled fonts, provider tokens and component interactions in Chromium.

## Scope and next steps

This first slice covers the provider, appearance controls, core primitives, overlays, a sortable table, the chat composer, brand marks and icons. Publishing, tenant branding and product migrations are intentionally out of scope; see the [implementation plan](IMPLEMENTATION_PLAN.md) for the full rollout, including the remaining component families, documentation and adoption phases.

The `design-experiments` HTML studies in the workspace are earlier visual prototypes; this repository is now the source of truth for the React library.

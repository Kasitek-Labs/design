# Identity, typography and graphic guidance

This guidance extends the Identity and Assets pages in the KasiTek Brand & Design Hub. Use genuine masters from `brand/exports/` or `@kasitek-labs/design/brand`; never trace, redraw or generate replacement marks.

## Identity architecture

- **KasiTek Labs** is the parent identity. Use the existing stacked-tile parent mark and the “KasiTek Labs” name; do not invent a new parent symbol or lockup.
- **Nexus, Spectra, Ripple and Vessel** are product marks with their own geometry, taglines and light/dark accent pairs. Keep each product's mark paired with its own name.
- **Runtime, Memory and Execution** are infrastructure systems shown as neutral wordmarks. Do not invent pictorial marks for them without a recorded design decision.
- Keep product references in title case (Nexus, Spectra, Ripple, Vessel). Keep package and command strings in code style.

## Mark usage

- Use the supplied dark/light hex variant matched to the surface, or the monochrome variant where colour is unavailable. Do not recolour marks to status colours or apply glows, gradients, shadows, outlines or rotation.
- Keep clear space of at least half the mark width on all sides. Do not crop, stretch or rearrange the parent mark's stacked tiles.
- Minimum rendered size is 16 px for product and parent marks in interface chrome. Favicons are supplied at 16, 32 and 48 px plus app-icon sizes.
- Place marks on calm, sufficient-contrast surfaces. For photos or busy backgrounds, provide a solid surface from the design tokens rather than placing a mark directly on detail.
- Keep the parent mark separate from product marks unless a layout explicitly presents the family; do not merge or redraw them into a combined emblem.

### Product colour roles

| Product | Light surface (`lightHex`) | Dark surface (`darkHex`) |
| --- | --- | --- |
| Nexus | `#7032BC` | `#AE68FA` |
| Spectra | `#5A6400` | `#E9FA37` |
| Ripple | `#C32E12` | `#FF492A` |
| Vessel | `#246448` | `#BCE8C9` |
| KasiTek teal accent | `#006F5B` | `#47D5B2` |

These values come from the existing `@kasitek-labs/design` baseline. Changing them is a brand master change, not a one-off template tweak.

## Typography

- **Geist** is the interface and content family. Use the package's bundled variable font and system fallback (`KTGeist, system-ui, sans-serif`).
- **Geist Mono** is for code, commands, versions, keys and tabular technical strings (`KTMono, ui-monospace, monospace`).
- Use relative `rem` sizes derived from roles; keep the 11 px legibility floor and preserve browser zoom. Proposed defaults are 14 px interface, 15 px content and 13 px code.
- Headings are compact and confident: semibold, slightly tightened tracking (`-0.02em` to `-0.03em` for large headings), and sentence case. Body copy uses comfortable line height (about 1.5–1.6) and short paragraphs.
- Do not use all-caps for long labels, do not stretch or artificially condense type, and do not place text in images when real HTML/SVG text is available.

## Graphic language

- Surfaces, lines and text use the shared tokens (`--kt-bg`, `--kt-canvas`, `--kt-surface`, `--kt-line`, `--kt-strong`, `--kt-ink`, `--kt-muted`). Keep light/dark pairs legible and check both themes.
- Corners are restrained: about 7 px for controls, 10 px for cards, full pill for badges. Borders are 1 px and quiet; hierarchy comes from spacing and weight rather than heavy decoration.
- Use generous whitespace, clear left alignment and a single primary action per view. The stacked rounded-tile motif belongs to the genuine parent mark, not decorative rebuilds.
- UI icons use the shared Lucide set (typically 15–20 px, ~1.7 stroke width). Provider and tool icons are third-party identifiers; follow their notice and guidelines.
- Keep marketing and social layouts simple: mark + name + one-line promise + one concrete command or call to action. Use real screenshots or clearly labelled synthetic demos instead of invented product UI.

## Accessibility and responsive behaviour

- Check both light and dark themes, 320 px width, 200% zoom and keyboard-only navigation.
- Provide useful alt text for informative marks/images; mark decorative instances empty (`alt=""`) or `aria-hidden`.
- Keep contrast at WCAG AA or better for text and controls; never rely on accent colour alone to carry status.
- Write direct, quiet copy as described on the hub's Voice & writing page.

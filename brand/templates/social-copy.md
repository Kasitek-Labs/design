# Social preview and launch copy template

Use the genuine mark exports in `brand/exports/` and the 1280×640 social SVGs in `brand/exports/social/`. Replacing the mark with a redrawn or generated symbol is not allowed.

## Image card

- Size: **1280 × 640** (1.91:1); keep text and mark inside 80 px safe margins.
- Structure: mark + repository/package name, one-line outcome, one concrete command, small “KasiTek Labs” sign-off.
- Themes: GitHub Dark and GitHub Light variants are generated for Evals, Agents, Runtime, Memory and Execution.
- Fonts: Geist and Geist Mono; SVG exports use a font stack, so check rendering if fonts are not installed.
- Alt text: describe the product and the promise, for example `{{product_name}} social preview: {{one_line_promise}}`.

## Launch post (edit before publishing)

> **{{headline}}**
>
> {{one_sentence_problem}}. {{product_name}} helps {{audience}} {{outcome}}.
>
> Included in this release:
> - {{highlight_one}}
> - {{highlight_two}}
> - {{highlight_three}}
>
> Try it: `{{command}}`
>
> Docs: {{docs_url}}

## Short variant

> {{product_name}} — {{one_line_promise}}. `{{command}}` · {{docs_url}}

## Review before posting

- [ ] Claims, numbers and links are real and current.
- [ ] Placeholder text removed; no customer names or data unless permitted.
- [ ] Image renders in both themes and remains legible at feed size.
- [ ] Copy follows the Voice & writing guide; alt text added.
- [ ] Public-channel approval recorded in `brand/APPROVALS.md` if required.

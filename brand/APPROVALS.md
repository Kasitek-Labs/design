# Approval register

Record brand-owner decisions here before external use. This file currently records **no approvals**. Do not mark a row approved unless the accountable owner has actually recorded that decision with a date and scope.

| Date | Scope / channel | Asset or version / manifest hash | Requested by | Decision owner | Outcome | Conditions / expiry |
| --- | --- | --- | --- | --- | --- | --- |
| — | Current alpha baseline | `@kasitek-labs/design` `0.1.0-alpha.0`, manifest schema 1 | — | — | **Pending — no approval recorded** | Review with the design/brand owner (including visual direction #5) before external publication |

## How to add a decision

1. Copy the pending row into a new row and keep the history.
2. Replace the asset entry with the exact file paths and SHA-256 values from `brand/exports/manifest.json`.
3. State the channel and scope precisely (for example: “public site launch”, “GitHub README header”, “customer email”).
4. Record the accountable decision owner and date; conditions, expiry and required changes belong in the last column.
5. If an approval expires or is withdrawn, add a new row rather than deleting the old record.

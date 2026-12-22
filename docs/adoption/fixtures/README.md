# Synthetic acceptance fixtures

Deterministic, synthetic acceptance data for pilot plans #26–#31. **Do not add real customer data,
credentials, tokens, production endpoints or external URLs to these files.**

## Files

| File | Pilot | Product | Contents |
| --- | --- | --- | --- |
| `nexus-agent-workflows.json` | #26 | Nexus | Synthetic account, workspaces, paired hosts, agents, chats/streaming fixture, approvals, runs/activity, model catalog and 6 workflows (`NX-*`) |
| `spectra-regression.json` | #27 | Spectra | Synthetic workspace, suite, targets, baseline/candidate/partial runs, baselines/history, regressions, capture, dataset and 8 workflows (`SP-*`) |
| `ripple-campaigns.json` | #29 | Ripple | Synthetic workspace, contacts, templates, campaigns, analytics, content posts, inbox and 6 workflows (`RP-*`) |
| `vessel-whitelabel.json` | #30 | Vessel | Two synthetic tenants with distinct brands and overlapping local IDs, users/clients/leads/conversations/agents, appearance prefs and 5 workflows (`VS-*`) |
| `console-admin.json` | #31 | Console/Admin/Labs/Docs/Agents | Synthetic Console org/people/products/servers/key metadata/billing/audit, Admin records, Agents slice, brand surfaces and 6 workflows (`CS-*`) |

## Validation

```sh
node docs/adoption/fixtures/validate.mjs
```

The validator is local-only and checks:

- JSON syntax and required `meta` fields (`synthetic: true`, no real data/secrets, no external calls
  required, pilot issue/product, required matrices including 320px and 200% zoom);
- required data sections and workflow shape (unique IDs, steps with action/target/expect, evidence
  and rollback trigger);
- synthetic-only strings: email domains must be `.test`/`.example`/`.invalid`, URLs must be loopback
  or `.test`/`.example`/`.invalid` (or `fixture://`), and common credential/JWT/private-key patterns
  are rejected;
- cross-references for Nexus, Spectra and Vessel fixtures (including Spectra partial coverage edge
  states and Vessel overlapping-ID isolation).

## How to use

1. Serve the fixture through a local in-memory adapter or local fixture server; never point a test
   at a hosted service or external provider.
2. Run each workflow against the old UI (baseline) and the flagged pilot UI on the same artifact,
   capturing screenshots/assertions listed under `evidence`.
3. Record results per workflow ID with viewport/theme/density/zoom matrix, console/network logs and
   bundle metrics. Treat any `rollbackTrigger` as a stop condition.
4. Do not edit fixtures to make a failing acceptance pass; change the implementation or record an
   explicit exception with owner/expiry in #28.

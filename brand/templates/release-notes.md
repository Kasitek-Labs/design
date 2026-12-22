# Release notes template

## {{product_name}} {{version}}

**Released:** {{release_date}} · **Channel:** {{alpha_beta_stable}} · **Compare:** {{compare_url}}

{{one_paragraph_summary_of_the_release}}.

### Highlights

- **{{highlight_title}}** — {{what_changed}} ([{{reference}}]({{reference_url}}))
- **{{highlight_title}}** — {{what_changed}} ([{{reference}}]({{reference_url}}))
- **{{highlight_title}}** — {{what_changed}} ([{{reference}}]({{reference_url}}))

### Breaking changes and deprecations

- {{breaking_change_or_none}}. Migration: `{{migration_step_or_command}}`.

### Upgrade

```bash
{{upgrade_command}}
```

### Verification

- [ ] `{{test_or_verification_command}}` passes with synthetic fixtures.
- [ ] Accessibility check: keyboard, focus, 320 px and both themes.
- [ ] Docs and screenshots updated; placeholders removed.
- [ ] Security notes reviewed; no credentials or customer data in evidence.

### Known issues

- {{known_issue_and_workaround}}

### Links

- Docs: {{docs_url}}
- Changelog: {{changelog_url}}
- Support: {{support_url}}

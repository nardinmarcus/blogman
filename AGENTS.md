## Agent skills

### Issue tracker

Work lives in GitHub Issues for `nardinmarcus/blogman`; pass `--repo nardinmarcus/blogman` to every `gh` command (this checkout also has an `upstream` remote). Conventions: `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: each label equals its role name (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`).

### Verification

`npm run verify:quick` runs lint, types, tests (minus the long migration suite) and a build.

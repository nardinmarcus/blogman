## Agent skills

### Issue tracker

Work lives in canonical GitHub Issues for `nardinmarcus/blogman`; always pass `--repo nardinmarcus/blogman` to `gh`. Use GitHub native dependencies and sub-issues for active work. Before selecting or creating a task, see `docs/agents/issue-tracker.md`.

### Triage labels

Use the default Matt Pocock triage vocabulary. See `docs/agents/triage-labels.md`.

### Domain docs

Use a single-context `CONTEXT.md` and repository-level `docs/adr/`. See `docs/agents/domain.md`.

### Local verification

Run `WRANGLER_SEND_METRICS=false npm run verify:quick` locally. With Wrangler telemetry on, every Wrangler CLI call costs about 3–4 s instead of under 1 s, and the real-D1 suites (`tests/integration/request-*.test.ts`, `tests/scripts/rollout-safety.test.ts`, and others) hit their per-test timeouts.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# PR: SCRUM-12 `stories show <ID> --json`, delivered through the Agentic SDLC pipeline

## Summary
Adds an optional `--json` flag to `stories show <ID>` so scripts can read the normalized story as one JSON document on stdout, without parsing the human-readable text (SCRUM-12). The story was taken through the full pipeline (requirements, architecture, design review, plan, implementation, code review, verification, doc sync), with a human approving each gate in a real terminal. This branch is also the first PR against `main`, so it carries the whole Agentic SDLC project (agents, prompts, skills, hook guardrail, CLI) built in earlier commits.

## Changes Made
**SCRUM-12 feature (this story)**
- `src/cli.ts` — `--json` flag on `stories show`: one `deps.out` call with 2-space JSON; each string value is redacted before serialization; `--json <value>` is rejected first with exit 2; `USAGE` updated. Errors, exit codes and the default output are unchanged.
- `tests/unit/cli.test.ts` (new) — 19 tests: golden default output captured before the change, JSON happy path, argument order, Not Found / invalid ID / config failure with `--json`, and redaction of secrets containing a quote, backslash, newline or leading `n`, in arrays and nested `metadata`.
- `README.md` — `--json` example. `CHANGELOG.md` — SCRUM-12 entry and a Security note.
- `docs/requirements.md`, `architecture.md`, `design-review.md`, `impl-plan.md`, `code-review.md`, `verification-report.md`, `traceability-matrix.md` — SCRUM-12 sections (REQ-F-010..014, REQ-N-006/007, DR-S12-001..005, CR-S12-001..006), appended to the existing documents.
- `docs/approvals.json` — approval ledger entries for gates requirements, architecture, plan and doc-changes, bound to artifact SHA-256.
- `package-lock.json` — `npm audit fix` bumped two transitive dev packages (`cross-spawn` 7.0.6 to 7.1.2, `minimatch` 11.0.9 to 11.0.10) to clear a critical and a low advisory. `package.json` is unchanged.

**PR Publisher workflow tightening (follow-up to SCRUM-11)**
- `.github/agents/pr-publisher.agent.md`, `orchestrator.agent.md`, `.github/prompts/pr.prompt.md`, `.github/skills/prepare-pr/SKILL.md`, `tests/unit/agents.test.ts` — the publisher now runs only after the `pr` gate is approved and the `pull-request` stage is complete, in addition to the QA verdict.

**Already committed on this branch (earlier commits, not part of the SCRUM-12 diff)**
- `.github/` agents, prompts, skills, instructions and `hooks/`; `src/` (config and redaction, story sources, workflow with approval ledger, `docs check`); `tests/unit/*`; `demo/jira/*.json`; `.env.example`, `package.json`, `tsconfig*.json`, `eslint.config.js`, `vitest.config.ts`.

**Left out on purpose (untracked, unrelated to this story):** `docs/codemie/`, `docs/demo-guide.md`.

## Test Evidence
Real runs on 2026-12-07, Windows, Node v22.18.0 (full table in `docs/verification-report.md`, SCRUM-12 section):
- `npm run typecheck` — exit 0 · `npm run lint` — exit 0 · `npm run build` — exit 0
- `npm test` — `Test Files 7 passed (7)`, `Tests 154 passed (154)` (19 in `tests/unit/cli.test.ts`)
- `npm audit` — first run `2 vulnerabilities (1 low, 1 critical)`; after `npm audit fix`, `found 0 vulnerabilities`; checks re-run and pass
- `stories show DEMO-101 --json` — exit 0, stderr empty, `JSON.parse` succeeds, has `id, title, description, acceptanceCriteria, source, metadata`
- `stories show DEMO-999 --json` — exit 1, stdout empty, `Error [NOT_FOUND]: Story DEMO-999 was not found.`
- `STORY_SOURCE=jira` with no credentials and `--json` — exit 3, stdout empty, `Error [CONFIG]`
- `stories show --json DEMO-101` — exit 2, `--json takes no value; put it after the story ID.`
- `npm run cli -- docs check` — `Requirements: 21 | traced: 21 | missing: 0`
- `npm run cli -- workflow verify` — `OK requirements`, `OK architecture`, `OK plan`, `OK doc-changes`
- Independent code review (`docs/code-review.md`): no Critical or High findings; two Medium test-quality findings fixed (a vacuous backslash test, and redaction only tested on `description`).

## Known Limitations
- Object keys in the `--json` output are not redacted (accepted limit; story field names are fixed, `metadata` keys come from the source).
- `stories list --json` is ignored, not rejected (out of scope, Q9); the README says `--json` applies to `show` only.
- `docs/architecture.md` coverage rows for REQ-F-011 and REQ-N-006 still mention `say()`; the implementation uses `deps.out` with a per-value replacer (CR-S12-004, deferred because editing the file would invalidate the approved `architecture` gate).
- The live Jira path was not re-run for SCRUM-12 (BLOCKED, not mandatory): `--json` runs after `source.get` and does not depend on the source. Jira get-by-key was verified live earlier; auth and network failure paths are mocked only.
- Hooks are guardrails, not a security boundary. No CI workflow in this PR.
- Early-story gates for the original DEMO-101 pipeline were approved in chat, so the ledger has no entries for them.

## Reviewer Checklist
- [ ] `npm install && npm test` passes locally (154 tests)
- [ ] `STORY_SOURCE=demo npm run cli -- stories show DEMO-101 --json` prints one valid JSON document and nothing else
- [ ] Same command without `--json` prints the usual text output
- [ ] `stories show DEMO-999 --json` exits 1 with the error on stderr and nothing on stdout
- [ ] `npm run cli -- docs check` reports 21 of 21 requirements traced
- [ ] `package-lock.json` change is limited to `cross-spawn` and `minimatch`; `package.json` is unchanged
- [ ] No secrets in the diff; `.env` is ignored, `.env.example` has placeholders only
- [ ] Known limitations above are acceptable
- [ ] A human decides whether to merge (agents never merge)

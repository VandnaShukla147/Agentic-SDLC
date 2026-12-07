# Code Review

Independent review by a separate Copilot `code-review` agent (read-only) on `src/**`, `.github/hooks/guard.cjs` and `tests/**`, against `docs/requirements.md`. Checklist areas: correctness, security, error handling, test coverage, clarity, DRY, dependency safety.

| ID | Severity | Finding | Resolution |
|---|---|---|---|
| CR-1 | High | Hook missed shell writes with no space before `>` (`echo x>docs/approvals.json`) | Fixed: protected paths are matched across the whole command; regression test in `guard.test.ts` |
| CR-2 | High | `git.exe commit`, `git -C "dir with spaces" commit`, `gh -R x pr create` bypassed the block | Fixed: quotes stripped, `.exe` and options tolerated; regression test |
| CR-3 | Medium | `workflow "approve"` (quoted verb) bypassed the approval block | Fixed (quote stripping); regression test |
| CR-4 | Medium | `JIRA_ACCEPTANCE_CRITERIA_FIELD` was read but unused | Fixed in `jiraStorySource.ts` |
| CR-5 | Medium | ADF inline runs were split into separate lines | Fixed: inline text joined, newlines only between blocks |
| CR-6 | Medium | A committed ledger could satisfy a new run / another story | Fixed: approvals carry `storyId`, must match the current story and exactly the gate's artifacts; regression test in `workflow.test.ts` |

Remaining (documented, not fixed): the hook cannot stop interpreter-based bypasses (`node -e`, `python -c`) — it is a guardrail, not a security boundary (see `docs/agent-architecture.md`); `git pull` is not blocked; Jira listing is not implemented (get-by-key only). No Critical/High findings remain open.

---

# Addendum — SCRUM-12 code review (`stories show <ID> --json`)

Independent review by a separate read-only review agent on `git diff src/cli.ts README.md`, `tests/unit/cli.test.ts` and `src/configuration/redact.ts`, against the SCRUM-12 requirements (REQ-F-010..014, REQ-N-006, REQ-N-007) and the design review (DR-S12-001..005). A first reviewer run stalled and was discarded; this is the second run. The reviewer checked code and tests, not claims, and exercised the real CLI with `--json --foo`, `--foo --json`, `--json --json` and `stories list --json`.

| ID | Severity | Area | File | Finding | Resolution |
|---|---|---|---|---|---|
| CR-S12-001 | Medium | Test coverage | `tests/unit/cli.test.ts` | The "backslash" redaction case used `'abc\def-secret'`, where `\d` is just `d`, so the secret held no backslash and the case was vacuous. | **Fixed:** uses `String.raw` so the secret contains a real backslash; added a real-newline case and a guard that each secret is longer than 8 characters. Verified by reading the file: `String.raw\`abc\def-secret\``. |
| CR-S12-002 | Medium | Test coverage | `tests/unit/cli.test.ts` | Redaction was tested only on the top-level `description`. A refactor that redacts only that field would pass every test and leak secrets. | **Fixed:** new test places a secret (quote plus backslash) in `acceptanceCriteria`, `dependencies`, `metadata.labels` and a nested `metadata` object; asserts masked values and that numbers, booleans and null pass through unchanged. |
| CR-S12-003 | Low | Correctness | `src/cli.ts` (`stories list`) | `stories list --json` is accepted and prints plain text with exit 0. | **Mitigated:** README now states `--json` applies to `show` only. In scope per the architecture (unknown flags are ignored; `list` out of scope, Q9). |
| CR-S12-004 | Low | Clarity | `docs/architecture.md` rows REQ-F-011 and REQ-N-006 | Coverage table still says `say(JSON.stringify(...))` and "`say()` applies `redact()`"; the implementation and S12.2/S12.3 use `deps.out` with a per-value replacer. | **Deferred, not fixed:** editing `architecture.md` would invalidate the approved `architecture` gate and every later gate. Wording only; the design text in S12.2 and S12.3 is correct. Needs a human decision: re-approve, or leave and track here. |
| CR-S12-005 | Low | Security | `src/cli.ts` | Object keys are not redacted; `metadata` keys can come from external Jira custom fields. | **Accepted limit** (recorded as DR-S12-002 accepted limit). |
| CR-S12-006 | Low | DRY | `src/cli.ts` | The redaction replacer repeats the `redact(x, deps.env)` closure that `say` already has. | **Not changed:** cosmetic; a shared helper would add code for one use. |

## Acceptance criteria check (reviewer, confirmed against code and tests)
- AC1 flag accepted: PASS. USAGE updated; `--json` after the ID works; a stray value gives exit 2.
- AC2 one valid JSON document and nothing else on stdout: PASS. One `deps.out(JSON.stringify(...))` call; test asserts `out.length === 1`, `JSON.parse` succeeds, `err` empty.
- AC3 default output unchanged: PASS. `formatStory` path untouched; golden test captured before the change.
- AC4 errors on stderr with the same exit codes: PASS. Not Found and invalid ID exit 1, config failure exit 3, stdout empty, plus a parity test against the non-JSON run.
- AC5 JSON includes id, title, description, acceptanceCriteria, source, metadata: PASS. Full `Story` serialized.
- DR-S12-001..005: honored in code. No dependency added (`package.json` unchanged).

## Not verified
Real Jira output shapes (only the demo source was exercised), behavior with a real `.env`, and the reviewer did not run the full suite (the main session did: typecheck, lint and tests pass).

## Result
No Critical or High findings. Two Medium findings fixed, two Low mitigated or accepted, one Low deferred (CR-S12-004, documentation wording, needs a gate decision).

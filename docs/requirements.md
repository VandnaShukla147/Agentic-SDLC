# Requirements — Automated Documentation Sync

**Status:** APPROVED (Gate 1: Requirements) by the human in Copilot chat, 2026-11-26 — all open questions Q1–Q6 resolved as below
**Source story:** DEMO-101 "Import and Analyze User Stories" (source: `demo`, `demo/jira/stories.json`), part of DEMO-EPIC-001
**Approval record:** Approved by repository owner (VandnaShukla147) via chat on 2026-11-26. Decisions: Q1 required fields = `id`, `title`, `description`, non-empty `acceptanceCriteria`; Q2 DEMO-101 = import + normalize + validate only; Q3/Q4/Q6 proposed defaults accepted; Q5 = ingestion for DEMO-101 plus a minimal documentation analysis/sync/audit engine (supports brief 10.3–10.5 and demo steps 17–20).

> Derived only from the story text and the master brief (sections 4, 10.1). Anything not stated there is listed under Ambiguities, not invented.

## 1. Functional requirements

| ID | Requirement | Traces to (story AC) |
|---|---|---|
| REQ-F-001 | The system shall retrieve a single user story by its unique ID from the configured story source. | DEMO-101 AC1 |
| REQ-F-002 | The system shall return a normalized story containing title, description, acceptance criteria and metadata, regardless of source. | DEMO-101 AC2; brief 4.3, 10.1 |
| REQ-F-003 | The system shall validate required fields of a story and report each missing or malformed field by name. | DEMO-101 AC3; brief 4.2 |
| REQ-F-004 | For an unknown story ID the system shall return an explicit Not Found result (not an exception or empty value). | DEMO-101 AC4 |
| REQ-F-005 | The system shall work with locally stored demo stories without Jira credentials or network access. Demo mode is the default. | DEMO-101 AC5; brief 4.1–4.2 |
| REQ-F-006 | Every normalized story shall record its source (`demo` or `jira`). | DEMO-101 AC6 |
| REQ-F-007 | The system shall list available stories and handle an empty collection and malformed story data without crashing. | Brief 4.2 |
| REQ-F-008 | The story source shall be selected by configuration (`STORY_SOURCE=demo\|jira`); `jira` shall never be activated automatically and a Jira failure shall be reported, not silently replaced by demo data. | Brief 4.2 |
| REQ-F-009 | Consumers of stories shall depend on a `UserStorySource` abstraction with `LocalDemoStorySource` and `JiraStorySource` implementations returning the same structure. | Brief 4.3 |

## 2. Non-functional requirements (supported by the source/brief)

| ID | Requirement | Basis |
|---|---|---|
| REQ-N-001 | Credentials come from environment variables only and shall never be logged or included in error output. | Brief 3.7, 11 |
| REQ-N-002 | Story IDs and file contents are untrusted input and shall be validated (format, no path traversal). | Brief 2.5, 7 (security review) |
| REQ-N-003 | Errors shall be structured (typed error codes) and failures reported clearly. | Brief 2.5 |
| REQ-N-004 | Jira integration shall be isolated behind the abstraction; adding it must not change agent/orchestration code. | Brief 4.3 |
| REQ-N-005 | Behavior shall be covered by automated tests (happy path, Not Found, missing fields, invalid input, empty data, malformed data, integration failure). | Brief 7 Stage 6–7 |

Quantitative NFRs (performance, availability, etc.) are **not supplied** — see Q3.

## 3. Acceptance criteria (preserved verbatim from DEMO-101)

1. Retrieve a story by its unique ID.
2. Extract title, description, acceptance criteria, and metadata.
3. Report missing required fields.
4. Return a meaningful Not Found result for invalid IDs.
5. Support local demo stories without Jira credentials.
6. Record the source of the story.

## 4. Constraints and dependencies

- Stack: TypeScript, Node 22, npm, Vitest, no database, no LLM API in the app (confirmed by human).
- Story dependencies: DEMO-101 has none; DEMO-102..105 depend on it in sequence.
- Jira/Confluence are not available (no project, no credentials) — Jira path cannot be verified live.

## 5. Out of scope (proposed, needs confirmation)

Live Jira calls, Confluence ingestion, Word-document ingestion, writing stories back to Jira, and DEMO-102..105 features (requirements generation, doc analysis/sync, audit UI) beyond what the pipeline needs to run end to end.

## 6. Ambiguities and clarification questions

| ID | Ambiguity | Proposed default (needs your answer) |
|---|---|---|
| Q1 | "Required fields" are not defined. | Required: `id`, `title`, `description`, `acceptanceCriteria` (non-empty). Optional: `priority`, `dependencies`, `metadata`, `epicId`. |
| Q2 | Is "analyze" in DEMO-101 more than import/normalize? | No: DEMO-101 = import + normalize + validate. Requirement extraction belongs to DEMO-102. |
| Q3 | Any NFR numbers (performance, supported OS)? | None specified; Windows + Node 22 only, no performance targets. |
| Q4 | Should one story be processed at a time? | Yes, the pipeline runs on one selected story (DEMO-101 for the demo). |
| Q5 | Scope of the end-to-end demo: does the app implement all of DEMO-101..105, or only DEMO-101 end to end through the SDLC? | The SDLC pipeline processes DEMO-101; the documentation sync engine (103/104/105 behavior) is implemented minimally to satisfy brief section 10.3–10.5 and the demo steps 17–20. **This needs your decision.** |
| Q6 | Story ID format. | `^[A-Z][A-Z0-9]*-[A-Z0-9-]*\d+$`-style (e.g. `DEMO-101`, `DEMO-EPIC-001`); anything else is invalid input. |

---

# Addendum — SCRUM-12 "Add --json output to the stories show command"

**Status:** DRAFT, awaiting human approval of gate `requirements`
**Source story:** SCRUM-12 (source: `jira`, epic SCRUM-5, priority Medium). Created for the end-to-end pipeline test; handoff `.sdlc/inputs/SCRUM-12.md`.
**Story:** As a developer integrating the CLI into scripts, I want `stories show <ID> --json` to print the normalized story as JSON so that other tools can consume it without parsing human-readable text.

## S12.1 Functional requirements

| ID | Requirement | Traces to (story AC) |
|---|---|---|
| REQ-F-010 | `stories show <ID>` shall accept an optional `--json` flag. | SCRUM-12 AC1 |
| REQ-F-011 | With `--json`, the command shall write the normalized story to stdout as exactly one valid JSON document and nothing else on stdout. | SCRUM-12 AC2 |
| REQ-F-012 | Without `--json`, the human-readable output shall be byte-for-byte unchanged. | SCRUM-12 AC3 |
| REQ-F-013 | With `--json`, any error (Not Found, invalid ID, configuration or source failure) shall be written to stderr in the existing format and the process shall exit with the same non-zero code as without `--json`; stdout shall stay empty. | SCRUM-12 AC4 |
| REQ-F-014 | The JSON document shall contain at least `id`, `title`, `description`, `acceptanceCriteria`, `source` and `metadata`. | SCRUM-12 AC5 |

## S12.2 Non-functional requirements

| ID | Requirement | Basis |
|---|---|---|
| REQ-N-006 | The JSON output shall pass through the existing secret redaction so credentials can never appear in it. | Existing REQ-N-001 |
| REQ-N-007 | The change shall be covered by automated tests for the happy path, the unchanged default output, and the error path with `--json`. | Existing REQ-N-005 |

## S12.3 Acceptance criteria (verbatim from SCRUM-12)

1. stories show accepts an optional --json flag.
2. With --json the command prints the normalized story as a single valid JSON document and nothing else on stdout.
3. Without --json the existing human-readable output is unchanged.
4. A Not Found or other error with --json still prints the error to stderr and exits with the same non-zero exit code as today.
5. The JSON output includes id, title, description, acceptanceCriteria, source and metadata.

## S12.4 Constraints, dependencies, out of scope

- Same stack as above (TypeScript, Node 22, Vitest, no new dependencies). No story dependencies.
- Out of scope: `--json` for `stories list`, other commands, or any other output format; changing the story schema.

## S12.5 Ambiguities (proposed defaults — confirm by approving this gate)

| ID | Ambiguity | Proposed default |
|---|---|---|
| Q7 | "includes ..." lists six fields; are the other normalized fields (`type`, `priority`, `status`, `epicId`, `dependencies`) allowed? | Yes: print the full normalized `Story` object, which is a superset of the six required fields. |
| Q8 | Pretty-printed or compact JSON? | Pretty-printed with 2-space indent (still one valid JSON document). |
| Q9 | Behavior of `--json` on `stories list`? | Not in scope; unchanged. |

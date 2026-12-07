---
description: Stage 8 - prepare the PR package for human approval; the PR Publisher raises it only after the pr gate is approved and the pull-request stage is complete
agent: Orchestrator
---
Follow the `prepare-pr` skill to draft `docs/pr-description.md` with Summary, Changes Made, Test Evidence, Known Limitations and Reviewer Checklist, plus a CHANGELOG entry proposal. Show the package to the human and wait for approval of the `pr` gate. Do not delegate to PR Publisher from this prompt. The Orchestrator may delegate to PR Publisher only after the human approves the `pr` gate, `workflow complete pull-request` succeeds, and `docs/verification-report.md` contains `Final verdict: APPROVED`. Otherwise stop without publishing. Do not merge.

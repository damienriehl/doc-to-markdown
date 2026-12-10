---
title: Keep Edits Made During a Save Unsaved - Plan
type: fix
date: 2026-12-10
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Keep Edits Made During a Save Unsaved - Plan

## Goal Capsule

Keep edits made during a save visible as unsaved and warn before leaving them. The task and repository instructions govern this local implementation. The orchestrator owns publication.

## Product Contract

### Summary

Show Saved and clear the navigation guard when the open book and chapters match the revision in IndexedDB.

### Problem Frame

On `origin/main` at `5031f70`, the hook memoizes dirty state from book and chapter changes alone. Save completion writes a snapshot to a ref and sets the badge to Saved even when newer edits are on screen.

### Requirements

- R1. Save the revision captured at save start in the existing record-and-blob transaction. Keep newer edits Unsaved and guarded until a later save commits them.
- R2. A failed transaction leaves pending edits in memory and preserves the previous saved revision.
- R3. An earlier save may finish after a workspace switch while the new workspace retains its identity, dirty state, and save status.

## Planning Contract

- KTD1. Store the last committed snapshot in React state and compare it with the memoized snapshot of current edits. Derive the save badge from that comparison, pending save state, and the save error. Reuse `buildSnapshot` so its existing content comparison still applies.
- KTD2. Capture the workspace generation with the save and check it before applying the result to the active workspace. Advance the generation when replacing the workspace through load, new project, or deletion of the active project.

## Implementation Units

### U1. Reproduce the race and correct the hook

- Covers R1–R3. Edit `src/__tests__/useProjectStore.test.js` first, then `src/useProjectStore.js`.
- Defer `putProjectWithFiles` in the hook tests and use the real fake-IndexedDB transaction for successful writes. Keep the optional server probe stubbed.
- Check the saved record and the `beforeunload` and project switch guards after a late edit, then check that a second save clears the guards. Exercise a rollback with edits pending and a save that finishes after a workspace switch.
- Confirm the regressions on the unmodified hook before applying KTD1 and KTD2. Run the focused and full suites after the fix.

## Verification Contract

- Focused suite with installed Node 22 dependencies via `node node_modules/vitest/vitest.mjs run --maxWorkers=2 src/__tests__/useProjectStore.test.js src/__tests__/projectDb.test.js`.
- Full documented suite with `npx vitest run` or the equivalent installed Vitest entry point before every commit. Compare any unexpected failures with the base.

## Definition of Done

The new tests exercise intermediate and committed states and the documented suite passes within the offline environment. Commit only the plan, hook, and regression tests. Remove temporary dependency links and record the test and commit evidence in `WORKER-REPORT.md`.

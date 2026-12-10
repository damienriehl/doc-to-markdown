---
title: Save project records and source files together - Plan
type: fix
date: 2026-12-10
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Save project records and source files together - Plan

## Goal Capsule

Keep the last complete saved project available if a source write fails, and show a ZIP import only after all of its source files are saved. Use one Dexie transaction per Save or import. The task brief governs scope. The worker verifies and commits locally, then hands the commits to the orchestrator for delivery.

## Summary

Add one shared database write for Save and ZIP import. Prepare the complete record and source files before calling it.

## Product Contract

### Problem Frame

On `origin/main` at `635edbe`, Save and import persist metadata separately from source files. A failed blob write can leave updated metadata or an incomplete imported project in IndexedDB.

### Requirements

- R1. A failed Save preserves the previously persisted record and source files. Save can be retried.
- R2. A failed ZIP import leaves no visible project or partial source files. Retry creates one complete project with fresh project, chapter, and blob IDs.
- R3. Preserve the storage-full message and start server sync only after a successful local commit.

## Planning Contract

### Key Technical Decisions

- KTD1. Use one read-write transaction that includes `projects` and `files`. Let failed writes reject the transaction and translate quota errors after abort, including quota failures carried by Dexie's bulk write error. Reuse the existing file record shape and keep metadata-only writes available for rename. Governs R1–R3.
- KTD2. Extract sources and assign their remapped IDs before opening the write transaction. Keep existing import naming and the ID isolation documented in [the blob ID collision fix](../solutions/2026-07-07-import-blobid-collision-data-loss.md). Governs R2.

## Implementation Units

### U1. Reproduce rollback and retry failures

Exercise Save through the hook and invoke ZIP import with a synthetic full archive in `src/__tests__/useProjectStore.test.js` and `src/__tests__/exportImport.test.js`. Inject a failure on a later file write in fake IndexedDB so the tests can detect partial writes. Assert the pre-existing project and blob bytes, the absence of a failed import, and successful retry. Cover quota messaging and server sync ordering. Verify the expected failures against the original production code.

### U2. Commit both stores together

Implement KTD1 in `src/projectDb.js`. Switch Save and ZIP import in `src/useProjectStore.js` to that write. Keep ZIP extraction ahead of the transaction and server sync behind it. Run the regression tests and existing persistence coverage.

## Verification Contract

Run the three named persistence test files with Vitest and `--maxWorkers=2`. Run the complete `npm test` suite before each commit using the installed offline environment. Compare unexpected failures with `635edbe`.

## Definition of Done

The focused and full results, any base failures, the local commit SHAs, and the orchestrator's remaining checks are recorded in the untracked worker report.

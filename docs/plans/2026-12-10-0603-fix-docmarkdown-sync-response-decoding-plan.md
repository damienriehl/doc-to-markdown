---
title: Keep project sync response errors local - Plan
type: fix
date: 2026-12-10
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Keep project sync response errors local - Plan

## Goal Capsule

**Objective** Project saves, renames, and deletes can finish locally when the optional server sends an unreadable success response.

**Means** Await body decoding inside each sync helper's error handler boundary (KTD1). The task and repository instructions govern execution. Deliver local commits and a verification report for the orchestrator.

## Product Contract

### Problem Frame

In `src/serverApi.js`, save, rename, and delete return the promise from `res.json()` inside a `try`. A later rejection skips the existing warning and escapes the sync helper. `src/useProjectStore.js` invokes these helpers as optional filesystem sync after local persistence.

### Requirements

- R1. If an HTTP-success response body fails to decode during save, rename, or delete, resolve to `null` and issue the operation's existing fetch-error warning with the original error.
- R2. Preserve valid project replies, HTTP-error and fetch-error handling, and the converter's rejection on an unreadable success response.

## Planning Contract

- KTD1. Await `res.json()` within each sync helper's existing `try` so the same `catch` handles transport and body failures. Keep the scope to the three sync helpers and their tests.

## Implementation Units

### U1. Contain decoding failures in project sync

- **Goal and requirements** Cover R1 and R2 through the public functions in the client module.
- **Files** `src/serverApi.js` and `src/__tests__/serverApi.test.js`.
- **Execution note** Add the mocked rejection cases first and run them against the existing client. After confirming the three regressions, apply KTD1 and rerun.
- **Test scenarios** Mock a success response whose `json()` rejects for save, rename, and delete. Assert that each resolves to `null` and warns once with its existing operation-specific message and the original error. Give `convertViaServer` the same kind of response and assert that it rejects with that error.
- **Verification** Run the affected Vitest file and check the diff for scope and whitespace before committing.

## Verification Contract

Symlink the installed dependencies into the worktree and use Node 22 with cache writes disabled. Run `node node_modules/vitest/vitest.mjs run --configLoader native --no-cache src/__tests__/serverApi.test.js` before each commit. Record counts and exit statuses, including the test-first comparison against the base client.

## Definition of Done

The three sync regressions and converter test pass with the existing client tests. Commits contain the plan and the scoped fix with its tests. Remove the temporary dependency symlink and leave the worker report untracked.

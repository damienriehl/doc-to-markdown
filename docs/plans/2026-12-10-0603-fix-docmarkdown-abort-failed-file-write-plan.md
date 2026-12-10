---
title: Release Failed Doc to Markdown File Writes - Plan
type: fix
date: 2026-12-10
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Release Failed Doc to Markdown File Writes - Plan

## Goal Capsule

- **Objective** Preserve the original save error and release the writable stream when a Markdown or ZIP write fails.
- **Authority and delivery** Follow the worker contract and repository instructions. Commit the plan and verified fix on the assigned branch and hand delivery to the orchestrator. Stop if the fix already exists on `origin/main`.

## Product Contract

### Summary

Markdown and ZIP saves should abort an opened stream after a failed write. Cancelling the picker should remain silent.

### Problem Frame

Both picker paths in `src/fileSaver.js` open, write, and close a stream with no cleanup when the write fails. Their broad cancellation handlers can also swallow a stream error named `AbortError`.

### Requirements

- R1. Abort the opened stream after a write failure and reject with the original error even if abort also fails.
- R2. Treat only a picker `AbortError` as a silent cancellation.
- R3. Close the stream once on success. Preserve picker options, directory memory, and download fallbacks.

## Planning Contract

### Key Technical Decisions

- KTD1. Share picker cancellation handling across both save paths and keep its error boundary around the picker call.
- KTD2. Share the writable lifecycle across both save paths. Await abort after a write failure, preserve the original exception, and close only after a successful write. Closing commits the staged file. [File System Standard](https://fs.spec.whatwg.org/#api-filesystemfilehandle-createwritable)

## Implementation Units

### U1. Cover and clean up failed picker writes

- **Requirements** R1–R3.
- **Files** `src/__tests__/fileSaver.test.js` and `src/fileSaver.js`.
- **Execution note** Add the regressions and demonstrate the failures before changing the implementation.
- **Test scenarios**
  - A rejected write on each path aborts once, skips close, and propagates the original exception.
  - If the ZIP write raises `AbortError` and abort also rejects, the write error still reaches the caller.
  - A picker cancellation resolves silently without opening a stream or downloading.
  - A successful Markdown or ZIP save writes its payload and closes once without aborting.
- **Verification** Use the existing fake picker and writable tests to check control flow. They exercise the application’s lifecycle without depending on the browser’s native picker.

## Verification Contract

Run the affected `fileSaver.test.js` Vitest suite before each commit under Node 22 with the installed dependencies. Compare unexpected failures against the base. Record exact commands, counts, and exit codes in the worker report.

## Definition of Done

Both save paths pass the regression cases, the plan and fix are committed locally, and the worker report records the verification and handoff.

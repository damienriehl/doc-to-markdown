---
title: Project Storage Diagnostics
type: feat
date: 2026-12-10
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Project Storage Diagnostics

## Goal Capsule

Help people decide when to export or remove saved projects before browser storage fills, and show them how to recover when Save runs out of room. This plan covers the storage diagnostics slice of `doct-4`. The worker verifies and commits locally in the assigned worktree. The orchestrator owns delivery. A wrapper stop request halts the affected work.

## Product Contract

### Problem Frame

The app stores sources in IndexedDB. Projects shows saved files by count, and the Save button leaves storage write errors to an unhandled promise. People cannot see how much space the active project's sources occupy or how close the site is to its estimated quota.

### Requirements

- R1. Show the browser's estimated site usage and quota in Projects alongside the active project's saved source size.
- R2. Use a clear unavailable state for unsupported, rejected, or incomplete estimates. Keep the saved source size visible when available.
- R3. Warn when the estimate indicates the site is nearing its quota. Keep the existing export and delete actions in reach.
- R4. Show recovery guidance on a quota-blocked save, keep edits available for retry, and preserve the prior saved project.

## Planning Contract

### Key Technical Decisions

- KTD1. Sum the stored `size` fields for the active project in the `files.projectId` index. Count each stored source owned by the project, including any retained source records, because deleting the project frees them. The browser estimate separately represents the whole site. No schema change is needed (R1–R2).
- KTD2. Read diagnostics when Projects opens and refresh after project changes. The 80% warning is advisory because browser usage and quota are estimates. Ignore late responses from a previous project or panel state (R1–R3).
- KTD3. Keep the existing atomic write and quota detection. Provide actionable error text and display it next to Save. Clear the message on retry or when the current workspace changes (R4).

## Implementation Units

### U1. Report saved sources and browser estimates

- **Requirements** R1–R3.
- **Files** `src/projectDb.js`, `src/useProjectStore.js`, `src/ProjectList.jsx`, `src/App.jsx`, `src/__tests__/projectDb.test.js`, and `src/__tests__/useProjectStore.test.js`.
- **Approach** Apply KTD1–KTD2. Use saved storage records for source totals, independently of StorageManager availability.
- **Test scenarios** Start with fake IndexedDB and mocked StorageManager. Verify project isolation, byte counts for non-ASCII sources, replacement and deletion, empty projects, zero browser usage, missing API, incomplete estimates, and rejected estimates. Exercise the active project's read through the hook before and after changing workspaces.

### U2. Show useful quota failure feedback

- **Requirements** R4.
- **Files** `src/projectDb.js`, `src/useProjectStore.js`, `src/App.jsx`, and `src/__tests__/useProjectStore.test.js`.
- **Approach** Apply KTD3. Extend the existing fake IndexedDB write-failure test before changing production code. Verify the message, retry, and the previously saved byte total after a failed write.

## Verification Contract

Run the targeted command in the task and the documented full `npm test` suite with the installed dependencies. Compare unexpected failures against `73c5c87`. Run the full suite before each local commit. Use offline tests and build verification with no browser launch.

## Definition of Done

The Projects panel shows the storage report and Save displays actionable quota feedback. The regression tests and available offline checks pass. The local commits, exact verification results, and remaining orchestrator actions are recorded in the untracked worker report.

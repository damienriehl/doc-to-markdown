---
title: Preserve folder import entry order
type: fix
date: 2026-12-10
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Preserve folder import entry order

## Goal Capsule

Repeated drops of the same folder return its supported files in depth-first reader order. The worker makes one focused resolver change under the task contract, verifies it locally, and hands the commits to the orchestrator. An upstream fix or an authorized stop request ends dependent work.

## Product Contract

### Problem Frame

Folder entries resolve asynchronously. Siblings append to a shared array in callback completion order, so callback timing can move a later file ahead of an earlier directory's contents.

### Summary

Preserve each reader's entry sequence through nested directories and subsequent batches.

### Requirements

- R1. Return folder files in depth-first reader order across sibling entries, nested directories, and every reader batch.
- R2. Retain current filtering for artifacts and unsupported files, ZIP acceptance, and standalone-file fallback behavior.

## Planning Contract

KTD1. Collect each entry's result independently. Await sibling traversals in parallel and flatten the results in their input order. Keep the existing batch reader and fallback precedence.

## Implementation Units

### U1. Verify and preserve traversal order

- **Goal** Return a stable file sequence while preserving entry filtering and fallback. Covers R1 and R2.
- **Files** `src/inputResolver.js` and `src/__tests__/inputResolver.test.js`.
- **Approach** Apply KTD1 at directory and drop level. Return no files from skipped entries and preserve existing callback error propagation.
- **Execution note** Add the synthetic regression first and observe the order assertion fail against the unmodified resolver.
- **Test scenarios** Drop a synthetic directory with a nested directory, delayed earlier files, an immediately resolving later sibling, and a second batch. Assert the same depth-first file names on repeated drops, including accepted ZIPs and excluding artifacts and unsupported files. Exercise the fallback with a standalone file and an item without an entry.
- **Verification** Run the scoped Vitest command below before and after the fix.

## Verification Contract

Run `scout_js doc-to-markdown src/__tests__/inputResolver.test.js` serially with the installed dependencies before each commit. This is the only test file that imports the resolver. Compare failures with the scout base and report counts and exit codes. The worker test limit applies to broader suites.

## Definition of Done

The synthetic order test fails on the base, then passes with the existing resolver tests. The branch contains the plan and fix, temporary dependency links are removed, and the worker report records the test and commit evidence.

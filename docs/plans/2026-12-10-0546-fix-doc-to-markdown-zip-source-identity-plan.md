---
title: Preserve same-named sources in project ZIPs - Plan
type: fix
date: 2026-12-10
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Preserve same-named sources in project ZIPs - Plan

## Goal Capsule

Every chapter keeps its own original upload after export and import, even if two uploads have the same displayed filename. The task brief and repository instructions govern implementation and local verification.

## Summary

Key ZIP source entries by chapter blob ID. Resolve each source with its archived identity before assigning a fresh ID to the restored copy.

## Product Contract

### Problem Frame

On `origin/main` at `5c1126b`, full ZIP exports write `sources/<fileName>`. JSZip keeps one entry for each path, so a later upload with the same filename replaces the earlier upload's bytes in the archive.

### Requirements

- R1. Full exports preserve each stored source under its chapter blob ID, including sources with matching display names.
- R2. Full imports restore available source bytes under fresh blob IDs and preserve the filenames from `project.json`.
- R3. Imports read filename-keyed source entries from older ZIPs and keep chapters with no archived source.

## Planning Contract

### Key Technical Decisions

- KTD1. Use `sources/<blobId>` for new entries and declare the layout in the archive's `project.json`. Use `sources/<fileName>` for archives without the layout marker. Selecting one lookup for the entire archive keeps a filename that matches another chapter's blob ID from claiming the wrong source. Keep the layout marker in the archive metadata. Governs R1–R3.
- KTD2. Select the source entry before remapping IDs and prepare all source files before calling `putProjectWithFiles`. This preserves the database isolation described in [the blob ID collision fix](../solutions/2026-07-07-import-blobid-collision-data-loss.md) and the atomic import on `5c1126b`. Governs R2–R3.

## Implementation Units

### U1. Preserve source identity through export and import

**Files** `src/useProjectStore.js`, `src/__tests__/exportImport.test.js`, and `README.md`.

**Execution note** Add the regression tests first and observe the duplicate-name failure before changing production code. Apply KTD1 and KTD2 and document the source layout.

**Test scenarios**

- Round-trip two distinct uploads both named `chapter.docx` into the same database. Verify the two archive entries, restored filenames and bytes, fresh blob IDs, and original source bytes.
- Import a legacy archive containing a filename-keyed source with a name that matches another chapter's blob ID. Verify its bytes and displayed name under a fresh blob ID and verify that only the chapter with the archived source gets a file.
- Round-trip a chapter with no saved source whose filename matches another chapter's blob ID. Verify the chapter remains present without a source and the other chapter retains its source.
- Run the existing outputs-only, name collision, and atomic import tests.

## Verification Contract

Run `node node_modules/vitest/vitest.mjs run --maxWorkers=2 src/__tests__/exportImport.test.js` and run the full `npm test` suite before each commit with the installed offline dependencies. Compare unexpected failures with the worktree base.

## Definition of Done

The acceptance cases pass and the local commits include the plan, implementation, tests, and ZIP layout documentation. The untracked worker report records commit SHAs, test results, and any checks pending with the orchestrator.

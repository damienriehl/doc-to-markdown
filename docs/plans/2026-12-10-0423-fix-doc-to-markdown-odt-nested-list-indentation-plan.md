---
title: Preserve nested ODT lists in Markdown
date: 2026-12-10
type: fix
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Preserve nested ODT lists in Markdown

## Goal Capsule

- Preserve the list hierarchy readers see when a browser-converted ODT is rendered as Markdown.
- Use the assigned worker branch and local commits for a single reviewed change. The orchestrator owns the build and browser check.
- Stop if upstream already contains the fix or the worker receives a stop request.

## Product Contract

### Summary

Generate Markdown that keeps child bullets and continuation lines inside the ODT item that owns them.

### Problem Frame

On `origin/main` at `146d2ca`, `src/convertOdt.js` renders every list item with an unindented bullet. Child items appear at the same level as the parent and its following sibling.

### Requirements

- R1. Preserve child list nesting, item order, and ownership of continuation lines.
- R2. Keep the `- ` bullet convention and reproduce the existing simple flat-list output.
- R3. Assert the exact output of synthetic nested and flat ODT archives through `convertOdt`.

### Scope Boundaries

This change covers the browser-side ODT fallback. The existing local API uses Pandoc.

## Planning Contract

### Key Technical Decisions

- KTD1. Render each item with the existing bullet and indent its subsequent lines by the marker width. Recursion adds the same indentation at each deeper level.
- KTD2. Exercise the ZIP and XML path with the installed JSZip and Mammoth's locked `@xmldom/xmldom` parser. Restore the stubbed global after each test.

### Assumptions

- Two spaces per list level match the width of the existing marker. Text following a nested list may need a blank line to resume the parent item.

## Implementation Units

### U1. Cover and preserve ODT list structure

- **Goal** Preserve list hierarchy through the browser converter for R1–R3.
- **Files** `src/convertOdt.js` and `src/__tests__/convertOdt.test.js`.
- **Approach** Reuse the existing XML walker and inline formatting. Apply KTD1 at list item boundaries and ignore XML formatting whitespace between list blocks.
- **Execution note** Add the synthetic ZIP regression first. Confirm the nested case fails for indentation and the flat case passes before editing the converter.
- **Test scenarios**
  - Convert a parent with a continuation line, two child bullets, and a following top-level sibling. Assert the exact Markdown, including the indentation of a child continuation.
  - Convert a flat two-item list and assert the original output verbatim.
- **Verification** The focused suite validates converter output in Node. The orchestrator validates the browser import path.

## Verification Contract

- Run the ODT and RTF tests with installed Vitest and caching disabled.
- Run the full documented Vitest suite before each commit and compare unexpected failures with the base.
- Record command results and the pending host build and browser check in the worker report.

## Definition of Done

- The nested and flat ZIP tests pass and the documented suite has no new failures.
- The plan and fix are committed locally and the worktree dependency symlink is removed.

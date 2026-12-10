---
title: Preserve decimal list markers in ODT conversion
date: 2026-12-10
type: fix
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Preserve decimal list markers in ODT conversion

## Goal Capsule

- Preserve the original item numbers when users convert an ODT to Markdown in the browser.
- Resolve list-level styles and render markers in the existing XML walker (KTD1–KTD2).
- Deliver local commits from the assigned worktree. The orchestrator owns integration. Stop if upstream already has the fix or the wrapper issues a stop request.

## Product Contract

### Summary

Generate ordered Markdown for decimal ODT lists, including a declared starting number and correctly aligned continuation lines.

### Problem Frame

The converter on the assigned base `7a5ecd5` emits a bullet for every list item, so readers lose numbering from the source document.

### Requirements

- R1. Read decimal list levels defined in `content.xml`. Use the level's declared start or default to 1, then increment for each item.
- R2. Align continuation lines with the item text, using the width of the emitted marker and its following space.
- R3. Preserve bullet output and the existing nested-list regression.

### Scope Boundaries

This change covers declared list levels in the browser ODT converter. The local Pandoc path handles richer ODF numbering and styles.

## Planning Contract

### Key Technical Decisions

- KTD1. Resolve the named list style at the current nesting level. An unnamed child list inherits its surrounding style. An explicitly nondecimal level or an unresolved level uses the bullet fallback. [ODF 1.3 §5.3.5 and §19.880.23](https://docs.oasis-open.org/office/OpenDocument/v1.3/OpenDocument-v1.3-part3-schema.html)
- KTD2. Keep the item counter local to each list. Pass each emitted marker to the existing item renderer so continuation and child indentation follow that marker. [ODF 1.3 §19.874.4](https://docs.oasis-open.org/office/OpenDocument/v1.3/OpenDocument-v1.3-part3-schema.html)

### Assumptions

- Treat a numeric level with an omitted number format as decimal. Explicit Roman, alphabetic, and empty formats use the bullet fallback.

## Implementation Units

### U1. Render decimal markers and preserve bullet nesting

- **Goal** Deliver R1–R3 through the existing browser converter.
- **Files** `src/convertOdt.js` and `src/__tests__/convertOdt.test.js`.
- **Approach** Index list styles by name and resolve numbered levels as the XML walker descends. Reuse the existing recursive item renderer.
- **Execution note** Add the ZIP regressions first and confirm the numbering assertions fail against the base converter.
- **Test scenarios**
  - Convert a declared decimal list starting at 9. Assert markers `9.` and `10.` and four spaces before the continuation under item 10.
  - Convert a declared bullet list and assert ordinary Markdown bullets. Keep the existing flat and nested tests.
  - Convert a mixed-level style with bullet parents and a decimal child level. Assert style inheritance, the default start, and the original sibling structure.
- **Verification** Exercise the archive and XML walker through `convertOdt` with the existing DOM parser stub. Run browser verification on the host.

## Verification Contract

Run Vitest for the affected file before each commit using the installed dependencies in the main checkout with caching disabled. Compare unexpected failures with the base. Record the results and pending host checks in the worker report.

## Definition of Done

The synthetic ZIP assertions and existing regressions pass. Commit the plan and fix locally by explicit path. Remove the dependency symlink and leave the worker report untracked.

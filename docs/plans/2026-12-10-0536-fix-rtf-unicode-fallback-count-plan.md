---
title: RTF Unicode Fallback Count - Plan
type: fix
date: 2026-12-10
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# RTF Unicode Fallback Count - Plan

## Goal Capsule

- **Objective** — Browser RTF imports preserve Unicode text and the text that follows its ANSI fallback.
- **Delivery** — Run offline with the existing dependencies and leave local commits and a verification report for the orchestrator.

## Product Contract

### Summary

Honor the RTF fallback width in basic browser conversion.

### Problem Frame

The Unicode token in `src/convertRtf.js` consumes one optional question mark regardless of the declared width. For example, `\uc2 \u233e!clair` yields `ée!clair` and `\uc0 \u233?` loses a visible question mark.

### Requirements

- R1. Default the fallback width to one and inherit the current `\ucN` width into child groups. Restore the parent width when a group closes.
- R2. After emitting `\uN`, consume the declared number of fallback characters, counting a hex byte or escaped literal as one character. Exclude the control word's delimiter space from the count and end a pending skip at a structural brace. [Microsoft RTF specification, Unicode RTF](https://latex2rtf.sourceforge.net/RTF-Spec-1.7.pdf#page=10)
- R3. Preserve existing escape decoding, ignored destinations, paragraph conversion, and Markdown cleanup behavior.

### Scope Boundaries

- The change applies to the basic browser converter and its existing unit tests.

## Planning Contract

### Key Technical Decisions

- KTD1. Extend the existing token scan. Keep inherited width and destination visibility in group state and keep the remaining fallback count in the scan, where braces can clear it before changing scope.
- KTD2. Keep text runs in the tokenizer. Drop only their skipped prefix so a run can hold both fallback and visible text.

## Implementation Units

### U1. Decode Unicode with scoped fallback widths

- **Requirements** — R1–R3.
- **Dependencies** — The installed Node and Vitest dependencies from the main checkout.
- **Files** — `src/convertRtf.js`, `src/__tests__/convertRtf.test.js`.
- **Approach** — Apply KTD1 and KTD2 to `stripRtf`. Test through `convertRtf` using the existing synthetic file helper and exact Markdown output.
- **Execution note** — Add the regressions first and demonstrate the failures on the original parser.

#### Test scenarios

- The default width consumes one literal fallback `e` after a delimiter space and keeps following text.
- Width zero keeps a question mark following a Unicode escape.
- A width-two parent passes its width to a child. A nested width-zero override stays local, and subsequent escapes use the parent's width.
- Width two skips `e!` in a text run, and also skips a hex byte paired with an escaped brace. Following text and literal escapes survive.
- An unfinished skip ends at a structural brace. Existing destination, literal escape, and cleanup tests pass.

## Verification Contract

Run the affected Vitest file before each commit with the installed dependencies and compare failures against the base parser.

## Definition of Done

The new cases fail on the base and pass with the fix. The existing RTF tests pass, and the worktree contains the focused commits and the untracked worker report.

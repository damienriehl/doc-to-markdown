---
title: Preserve Escaped RTF Literals in Browser Conversion
type: fix
date: 2026-12-10
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Preserve Escaped RTF Literals in Browser Conversion

## Goal Capsule

Keep braces and backslashes from RTF body text visible in the Markdown produced by the browser fallback. The task governs local implementation and verification. The orchestrator owns publication.

## Product Contract

### Summary

Preserve RTF literal escapes while continuing to interpret genuine paragraph breaks and return the existing conversion metadata.

### Problem Frame

On `origin/main` at `d7e2ee0`, `src/convertRtf.js` decodes escaped characters between cleanup passes. The later passes remove the decoded braces and can interpret the decoded backslashes as control words. Earlier paragraph handling can also match the second slash of an escaped pair.

### Requirements

- R1. Preserve escaped opening and closing braces and escaped backslashes, including a slash followed by control-word-like text.
- R2. Preserve genuine paragraph breaks adjacent to literals, and continue to discard structural delimiters, control words, and ignored destinations.
- R3. Keep the `convertRtf` result shape and flags used by the basic-quality browser fallback.

## Planning Contract

### Key Technical Decisions

- KTD1. Read escapes and structural tokens from the source in order. Emit decoded literals directly so they only go through whitespace normalization. Use structural group boundaries to discard ignored destinations, since braces escaped within them are part of their contents.
- KTD2. Keep the implementation in the dependency-free browser converter. `src/App.jsx` continues to prefer server conversion and use the existing result flags for the browser path.

## Implementation Units

### U1. Prove and correct literal loss

- Covers R1–R3. Use synthetic in-memory files in `src/__tests__/convertRtf.test.js` and run them against the original converter first.
- Assert exact Markdown for escaped braces inside structural braces, literal backslashes before generic and recognized control names, and real paragraph breaks adjacent to escaped text. Exercise an ignored destination with escaped braces and assert the existing flags on converted output.
- Update `src/convertRtf.js`. Keep the tests and fix in one passing commit.

## Verification Contract

Run `npm test -- src/__tests__/convertRtf.test.js` before and after the implementation and `npm test` before each commit. Compare each unexpected failure with the base under the same offline dependencies.

## Definition of Done

The added fixtures pass through `convertRtf` and the documented full suite is checked. Record commits and verification in the untracked worker report and remove temporary dependency links.

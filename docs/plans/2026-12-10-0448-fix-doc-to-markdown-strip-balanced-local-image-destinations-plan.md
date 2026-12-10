---
title: Strip Complete Local Image Destinations - Plan
type: fix
date: 2026-12-10
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Strip Complete Local Image Destinations - Plan

## Goal Capsule

Converted Markdown shows a placeholder where a local image appeared, with the original text on either side. The worker delivers a tested local commit. The orchestrator runs the build and browser check.

## Product Contract

### Problem Frame

The local image pattern in `src/stripImages.js` stops at the first closing parenthesis. For `![figure](media/figure(1).png)`, the leftover `.png)` becomes part of the converted text. The browser cleanup also unescapes parentheses before it strips images.

### Requirements

- R1. Consume the complete inline `media/` image link for filenames with balanced or escaped parentheses.
- R2. Retain the existing placeholders and preserve surrounding text, adjacent external images, and LaTeX.
- R3. Keep stripping binary data URI embeds.

## Planning Contract

### Key Technical Decisions

- KTD1. Find local image prefixes with the existing alt-text pattern and scan each destination for its closing delimiter. Track nested parentheses and skip escaped characters so the replacement covers the whole link.
- KTD2. Strip images before the browser cleanup unescapes punctuation so the local destination scanner sees the original escape characters.

## Implementation Units

### U1. Fix local image stripping

**Files** · `src/stripImages.js`, `src/cleanMarkdown.js`, and `src/__tests__/stripBinaryContent.test.js`

**Approach** · Implement KTD1 and KTD2 to satisfy R1–R3. Use the existing test file to exercise both the stripper and its browser cleanup caller.

**Execution note** · Add the regression tests first and verify that they expose the truncated destinations.

**Test scenarios**

- A local filename containing balanced parentheses becomes a single placeholder between surrounding words.
- An escaped closing parenthesis in a local filename is consumed by both the stripper and browser cleanup.
- An external image immediately following a local image retains its complete syntax.
- The existing flat-path, binary embed, external image, and LaTeX cases still pass.

## Verification Contract

Run `scout_vitest doc-to-markdown src/__tests__/stripBinaryContent.test.js` when available and run the documented full Vitest suite using the main checkout's installed dependencies. Compare any full-suite failures against the unchanged branch base.

## Definition of Done

The regression cases pass, available suite results and any base failures are recorded, and the commit and pending host checks are listed in the worker report.

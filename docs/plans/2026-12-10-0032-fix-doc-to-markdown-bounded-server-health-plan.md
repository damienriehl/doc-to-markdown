---
title: Bounded Local Server Detection - Plan
type: fix
date: 2026-12-10
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# Bounded Local Server Detection - Plan

## Goal Capsule

Keep conversion moving when the optional local server stalls or returns an unusable response. Use a bounded probe with a shared result (KTD1 and KTD2). The assigned task governs scope and delivery. The worker verifies and commits locally, then hands the branch to the orchestrator for review. Stop if the fix is already on `origin/main` or the wrapper issues a stop request.

## Product Contract

### Problem Frame

`src/App.jsx` awaits server detection before it chooses a conversion route. The current probe drops its deadline at response headers, can accept an unsuccessful HTTP status, and can repopulate the cache after an explicit clear.

### Requirements

- R1. Settle the probe within two seconds, including stalled headers and body parsing. Release the timer on every exit.
- R2. Report the server available only when the HTTP status is successful and the parsed payload has `status: "ok"`, as returned by `server.py`. Report `false` on failures so conversion can follow its browser path.
- R3. Share a single active probe among concurrent callers. Clearing the cache allows an immediate fresh probe and prevents the previous probe from mutating the cache.
- R4. Retain the existing 30-second cache window for completed results, measured from probe start.

## Planning Contract

### Key Technical Decisions

- KTD1. Race the complete fetch and parse against a deadline that also aborts the request. The race can settle even if the underlying operation delays reacting to abort (R1–R2).
- KTD2. Use the in-flight promise identity to authorize cache writes and probe cleanup. Clearing the cache detaches that promise so the next caller can start fresh (R3–R4).

### High-Level Technical Design

A cache miss starts a probe and concurrent misses join it. The fetch or the deadline settles the probe. Only the current probe can publish its result and release the shared slot. A clear empties the cache and slot immediately.

## Implementation Units

### U1. Bound and share the health probe

- **Goal** Make the existing detection call safe to await during conversion.
- **Requirements** R1–R4.
- **Files** `src/serverApi.js` and `src/__tests__/serverApi.test.js`.
- **Approach** Apply KTD1 and KTD2 to the health check. Existing conversion callers consume the same boolean result.
- **Execution note** Run fake-timer and fetch-double tests against the base implementation before writing production code.
- **Test scenarios** Cover stalled headers and body, timer cleanup, valid and invalid responses, concurrent callers, expiry of positive and negative cache entries, and a cache clear while an older probe is pending. Resolve probes in both orders to verify the new probe retains ownership.
- **Verification** Use the focused and full Vitest commands below.

## Verification Contract

Run `node node_modules/vitest/vitest.mjs run --maxWorkers=2 src/__tests__/serverApi.test.js` with the installed dependencies. Run the documented full suite with `npm test` before each commit and compare any failures with the base. Fetch doubles cover this change offline.

## Definition of Done

The regression tests pass, the full-suite result is recorded, and the local commits contain only the plan and the health-check changes. Remove temporary dependency links and record the commit and test evidence in the untracked worker report.

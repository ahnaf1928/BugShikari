# Test Requirement Traceability Matrix (70 Tier-1 Requirements)

- **Artifact:** `tests/e2e_tier1_phase01br.json` (`32 PASS, 38 FAIL`, `exit 1`)
- **Unchanged Passing Requirements (30):** Core navigation, dashboard KPIs, AI chat/speaker/like, theme, export, and `T1-F08-01` (fixed in Phase 04).
- **Expectation Alignment (1 — PASS):** `T1-F01-02` (`sandbox_credentials` vs `credentials` in `tests/e2e_cases.js:462`).
- **Stale / Removed-Feature Selectors (21 — FAIL):** `T1-F01-01`, `T1-F01-04`, `T1-F02-01`..`05`, `T1-F03-01`..`05`, `T1-F04-03`, `T1-F05-01`..`05`, `T1-F06-02`..`04` (kept as `FAIL` rather than silently deleting tests).
- **Removed-Feature Expectations (6 — FAIL):** `T1-F07-01`..`05` (`#workspace-search-input`), `T1-F08-05` (`#notif-btn`).
- **State Mismatches (8 — FAIL):** `T1-F08-04`, `T1-F09-01`, `T1-F09-02`, `T1-F09-05`, `T1-F11-01`, `T1-F11-02`, `T1-F11-04`, `T1-F14-04`.
- **HITL Harness/Mock Mismatches (3 — FAIL):** `T1-F13-02`, `T1-F13-03`, `T1-F13-04`.

## Phase 01F & 01G Decisions
- **Phase 01F (21 stale/removed-feature selectors):** Retained as **FAIL** (`T1-F01-01`, `T1-F01-04`, `T1-F02-01`..`05`, `T1-F03-01`..`05`, `T1-F04-03`, `T1-F05-01`..`05`, `T1-F06-02`..`04`). Fake Google OAuth and browser-generated password-reset OTP are intentionally absent; not disguised as selector fixes.
- **Phase 01G (6 removed-feature expectations):** Retained as **FAIL** (`T1-F07-01`..`05` `#workspace-search-input`, `T1-F08-05` `#notif-btn`). Owner decision required on whether to restore search/notifications or retire those 6 requirements.

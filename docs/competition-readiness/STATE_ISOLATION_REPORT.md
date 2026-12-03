# State Isolation Report

- **`tests/e2e_cdp.js:571-583` (`resetSession`):** Clears `localStorage` and `sessionStorage` and navigates to `url`.
- **`js/store.js:244-277` (`resetDemoData` vs `startFresh`):** `resetDemoData()` reloads the 6-product demo seed (`p1`..`p6`) and persists to `localStorage`; `startFresh()` clears `inventory = []` for empty-business mode.
- **Unresolved State Mismatches (8):** `T1-F08-04`, `T1-F09-01`, `T1-F09-02`, `T1-F09-05`, `T1-F11-01`, `T1-F11-02`, `T1-F11-04`, `T1-F14-04` remain **FAIL** in `tests/e2e_tier1_phase01br.json` because `localStorage.getItem('karbaar_inventory')` is `null` or `Store.inventory` has 4 items instead of 6 after demo login.

## Phase 01D Execution (`tests/e2e_tier1_phase01d.json`)
- **Change:** `tests/e2e_cases.js:169` — added `window.Store.saveToLocalStorage()` guard in `ensureAuthenticated`.
- **Result:** **32/70 PASS, 38/70 FAIL** (`exit 1`, `203384ms`). All 8 target state-mismatch tests (`T1-F08-04`, `T1-F09-01`, `T1-F09-02`, `T1-F09-05`, `T1-F11-01`, `T1-F11-02`, `T1-F11-04`, `T1-F14-04`) remained **FAIL**.
- **Root Cause Blocker:** `window.Store` is not exposed globally, so the harness guard was a no-op; `karbaar_inventory` remains `null` in `localStorage` and demo login renders 4 products instead of 6.

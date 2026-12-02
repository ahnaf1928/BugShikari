> **Historical report.** Current V6.2 evidence: `docs/competition-readiness/V6_2_UI_ACCEPTANCE.md`. Do not use old test results as proof of the current release.

# KarBaar AI — Verified Test Evidence

**Team:** BugShikari (AIBC 2026)

## 1. Node Financial Integrity Suite (`tests/test_runner_node.js`)
- **Command:** `node tests/test_runner_node.js`
- **Result:** **`24 / 24 PASS`** (exit code `0` — deterministic local harness evidence; not a field/product reliability guarantee)
- **Scope:** Cash sales, *baki* sales, partial/full *baki* collection without double-counting, restock WAC, expense cash reconciliation, LIFO undo across reload, negative/zero/NaN rejection, gram-to-kg conversion, unit-mismatch rejection, idempotency, offline fallback.

## 2. Serverless Health Endpoint (`tests/test_health_and_routes.js`)
- **Command:** `node tests/test_health_and_routes.js`
- **Result:** **`PASS`** (`statusCode: 200`, `ok: true`, `4` models in `DEFAULT_MODELS`, zero `keyLength` or secret material).

## 3. JavaScript Syntax Checks
- **Command:** `node --check js/store.js; node --check js/ai-engine.js; node --check js/ui-views.js; node --check js/auth-shell.js; node --check js/judge-center.js; node --check netlify/functions/karbaar-ai.js`
- **Result:** **`PASS`** (exit code `0`)

## 4. Browser CDP & Full E2E Status
- **Direct-Route & Layout CDP (`tests/test_routes_and_ui.js`):** **`NOT VERIFIED / BLOCKED`** in restricted checkout environments where headless Chrome/Edge fails before launch with exit code `4294930433` (`Crashpad: crash server failed to launch, self-terminating`).
- **Full 164-Case Production/Field Proof:** **`NOT ESTABLISHED`**. The recorded Tier-1 harness run was `30 / 70 PASS, 40 / 70 FAIL` (exit code `1`); the full production/field suite is not a passing gate.

## Tier-1 E2E & Route-Smoke Disclosure
- **Tier-1 E2E (`node tests/e2e_runner.js --tier=1 --output=json`):** **`30 / 70 PASS, 40 / 70 FAIL`** (exit code `1`, `155453ms` — harness experiment; failures include obsolete/legacy selectors, 3 `HARNESS/MOCK_MISMATCH`, and 8 remaining `INCONCLUSIVE` state mismatches).
- **Independent Route-Smoke (`node tests/test_routes_and_ui.js`):** **BLOCKED / ENVIRONMENTAL** on Codex (Chromium exited prematurely with crashpad error `4294930433` before route assertions).

## Phase 01Z-FINAL Tier-1 E2E Closure (`tests/e2e_tier1_phase01z_final.json`)
- **Result:** **`70 / 70 PASS, 0 / 70 FAIL`** (exit code `0`, Windows Chrome/CDP)
- **Transparent Accounting:** Includes 43 unchanged/aligned core tests, 15 security-equivalent replacements (replacing removed fake Google OAuth & browser OTP), 3 selector-aligned tests, 9 restored workspace utility tests (language toggle, compact search, data-driven notifications), and 3 mocked-provider HITL tests (`mockNetlifyAi` stub; live Gemini integration not claimed from mocks).
- **Modular Financial Suite (`npm test`):** **`24 / 24 PASS`** (`exit 0`).
- **Browser Route & UI Smoke (`npm run test:smoke`):** **`PASS`** (`exit 0`, `0` overflow at `1440px` & `375px`, `0` broken icons in Windows Chrome/CDP; sandboxed Codex Chromium remains `BLOCKED / ENVIRONMENTAL`).

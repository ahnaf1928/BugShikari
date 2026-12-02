# E2E & Regression Execution Report

- **Timestamp:** `2026-12-03T00:52:00+06:00`
- **Financial Deterministic Suite (`node tests/test_runner_node.js`):** **PASS** (`24/24 PASS`, exit code `0`)
- **Health & Routes (`node tests/test_health_and_routes.js`):** **PASS** (exit code `0`)
- **Browser Route & UI Smoke (`node tests/test_routes_and_ui.js`):** **PASS** in local Windows Chrome/CDP (exit code `0`); **BLOCKED / ENVIRONMENTAL** in sandboxed Codex (Crashpad `4294930433`)
- **JS Syntax Checks (`node --check` on `js/*.js`, `netlify/functions/karbaar-ai.js`, `tests/*.js`):** **PASS** (exit code `0`)
- **Tier-1 E2E (`tests/e2e_tier1_latest.json`):** **FAIL** (`30/70 PASS, 40/70 FAIL`, exit code `1`, `155453ms` — not rerun in this phase)
- **Git Diff Whitespace (`git diff --check`):** Exit code `2` (3 trailing-whitespace lines in `docs/ARCHITECTURE.md:3`, `docs/AUDIT.md:6`, `docs/TEST_RESULTS.md:5`)

## Phase 01B Fresh Tier-1 Execution (`tests/e2e_tier1_phase01b_baseline.json`)
- **Timestamp:** `2026-12-03T00:58:47+06:00`
- **Command:** `node tests/e2e_runner.js --tier=1 --output=json > tests/e2e_tier1_phase01b_baseline.json`
- **Result:** **31/70 PASS, 39/70 FAIL** (`exit 1`, `152551ms`)
- **`T1-F08-01`:** **PASS** (independently verified after Phase 04 `index.html:824` `id="stat-baki-customers"` fix).
- **Reproducible Infrastructure Added:** `package.json` (`npm test`, `npm run test:financial`, `npm run test:health`, `npm run test:smoke`, `npm run test:e2e:tier1`, `npm run test:syntax`) and `.github/workflows/ci.yml` (unexecuted on GitHub).

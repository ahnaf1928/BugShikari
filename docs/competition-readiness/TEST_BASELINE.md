# TEST BASELINE (Phase 00)

Executed in `C:\Users\LAPTOP GADGET BD\.gemini\antigravity\scratch\karbaar-deploy` on `2026-12-02`:

1. **Syntax Check:**
   - Command: `node --check js/auth-shell.js; node --check js/judge-center.js; node --check netlify/functions/karbaar-ai.js`
   - Result: **PASS** (`SYNTAX_CHECK: PASS`)
2. **Health & Route Handler Test:**
   - Command: `node tests/test_health_and_routes.js`
   - Result: **PASS** (`PASS: karbaar-ai GET health handler returned 200 with 4 models and zero secret material.`)
3. **Node Financial Logic Suite:**
   - Command: `node tests/test_runner_node.js`
   - Result: **PASS** (`24/24 PASS` — T01 through T24)
4. **Browser CDP / Route & UI E2E:**
   - Command: `tests/test_routes_and_ui.js` / `tests/e2e_runner.js`
   - Result: **NOT RUN** in Phase 00 (prior environment run **BLOCKED** by Crashpad exit code `4294930433`: `crash server failed to launch, self-terminating`).

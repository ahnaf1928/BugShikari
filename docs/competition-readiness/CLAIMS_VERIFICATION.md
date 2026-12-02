# CLAIMS VERIFICATION

| Claim | Source / Evidence | Status |
|---|---|---|
| 24/24 deterministic financial tests pass | `node tests/test_runner_node.js` | **PASS** |
| `karbaar-ai` GET health returns 200, 4 models, zero secrets | `node tests/test_health_and_routes.js` | **PASS** |
| JS syntax valid (`auth-shell.js`, `judge-center.js`, `karbaar-ai.js`) | `node --check` | **PASS** |
| Team BugShikari has 5 active members (Nishika Sharif removed) | `README.md` | **PASS** |
| Full browser E2E suite passes | `tests/test_routes_and_ui.js` | **NOT RUN** (previously **BLOCKED** by Crashpad `4294930433`) |
| Production-ready / server-side auth / field-validated | N/A | **NOT CLAIMED** (explicitly disclosed as sandbox/pilot-pending) |

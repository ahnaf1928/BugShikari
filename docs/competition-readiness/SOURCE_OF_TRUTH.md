# SOURCE OF TRUTH

**Active Latest Workspace:** `C:\Users\LAPTOP GADGET BD\.gemini\antigravity\scratch\karbaar-deploy`
**Git HEAD:** `6a71540` (`docs: polish sleek rubric-aligned README without model lock-in and add official YouTube demo`)
**Working Tree Status:** Dirty (`6 files changed, 644 insertions(+), 3107 deletions(-)`):
- Modified (tracked): `README.md`, `index.html`, `netlify/functions/karbaar-ai.js`, `tests/generate_tests.py`, `tests/test_results.json`, `tests/test_runner_node.js`
- Untracked: `docs/competition-readiness/`, `full_codebase.txt`, `js/`, `submission/`, `tests/e2e_cases.js`, `tests/e2e_cdp.js`, `tests/e2e_runner.js`, `tests/e2e_server.js`, `tests/test_health_and_routes.js`, `tests/test_routes_and_ui.js`

## Provenance Gap & Preservation Status
- **Git HEAD vs Working Tree vs ZIP:** `HEAD (6a71540)` is an older/incomplete baseline relative to the dirty working tree.
- **ZIP vs Workspace Comparison (Post-Phase-01A-Docs Verified):** `karbaar-final-deploy-v2.zip` (`44` paths) was the pre-documentation verified snapshot. Comparing the current workspace against the extracted ZIP shows SHA-256 differences in **exactly 6 documentation files only**: `README.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/PRD.md`, `docs/TEST_RESULTS.md`, `docs/API.md`. There are **ZERO** common-path differences outside those 6 documentation paths — runtime JS, `index.html`, Netlify function, assets, manifest, and routes retain verified parity with the reference ZIP.
- **Dirty File Classification:** **UNPROVEN** — authorship and timestamp of the dirty changes remain unproven from git alone.
- **Preservation Verification:** **BLOCKED / NOT PROVEN** — resolving ZIP vs workspace delta does not prove preservation of prior uncommitted work or authorize Phase 01B.

## SHA-256 File Hashes (Active Workspace)
- `index.html`: `0D0FE17683F73FE045ACF8B2FF7219EF07822C151ACC15FC118B07DE6128A576`
- `js/auth-shell.js`: `6E45D30B956F5737417BE7CEBA73F130A5CA4BFF90A55F72F495153BA0A52BD6`
- `js/judge-center.js`: `678914EE8F415965F189F1D8AD81464944E6F9258FBFD0B9F4022780D9647651`
- `netlify/functions/karbaar-ai.js`: `D566D24C808E5D16247487ADB95E1EFE3BD244C09FE6EE365A4C686C38DF536A`

## Other Artifacts (Not Source of Truth)
- `C:\Users\LAPTOP GADGET BD\.gemini\antigravity\scratch\karbaar-final-deploy-v2.zip`: Packaged snapshot of `karbaar-deploy/` (44 files, 1,422,318 bytes, SHA-256 `2C7D70322B3CAA2DEAC3E12DEDC6EFDAB2E85A679347ED41350AF92095DE88EE`).
- `C:\Users\LAPTOP GADGET BD\.gemini\antigravity\scratch\FINAL REVIEW\karbaar-final-deploy.zip`: Older reference ZIP (do not treat as latest).
- `https://karbaar.netlify.app/`: Live Netlify deployment (represents earlier deployed build; not updated with latest local `#auth-gate` / `karbaar-ai.js` edits).

# LIVE DEPLOYMENT REMEDIATION RUNBOOK (Phase 29 — NOT EXECUTED)

**Date:** 2026-12-02
**Status:** **NOT EXECUTED** — Awaiting Owner Artifact Freeze & Explicit Deploy Authorization

## 1. P0 Incident Summary (Phase 27–28 Evidence)
- **Live Root Mismatch (`GET https://karbaar.netlify.app/`):** Returned `200`, `299,355` bytes, `SHA-256: 6936B914...64CD72`. Lacks `#auth-gate`, `activeBakiCount`, `#stat-baki-customers`, `js/auth-shell.js`, `js/judge-center.js`, and `Sandbox Demo Access`, and still contains stale `'৪ কাস্টমার'`.
- **Live Function Security/Parity Failure (`GET https://karbaar.netlify.app/.netlify/functions/karbaar-ai`):** Returned `200` with `{ok:true, configured:true, keyLength:53, activeModel:'gemini-3.5-flash-lite'}`. Exposes `keyLength: 53` from an un-audited/stale build.
- **Current Gate:** **P0 LIVE SECURITY / PARITY FAILURE** — blocks any claim that live Netlify is audited or current.

## 2. Owner Artifact-Freeze Prerequisites
- Owner must explicitly select and freeze the exact artifact to deploy:
  - Current audited workspace `karbaar-deploy/` (e.g. `index.html` `SHA-256: A19AF3BF8D6E6B3920D93DFD3B792191159918C2442B8DF3FE93D6F2173D4931`, `netlify/functions/karbaar-ai.js` `SHA-256: D566D24C808E5D16247487ADB95E1EFE3BD244C09FE6EE365A4C686C38DF536A`), **not** the older `karbaar-final-deploy-v2.zip` (`2C7D7032...DE88EE`).
- Record the frozen artifact's exact SHA-256 manifest before deployment.

## 3. Pre-Deploy Local Checks (Must All PASS)
1. `node --check js/auth-shell.js; node --check js/judge-center.js; node --check netlify/functions/karbaar-ai.js` → **PASS**
2. `node tests/test_health_and_routes.js` → **PASS** (`200`, `4` models, zero secret/keyLength material)
3. `node tests/test_runner_node.js` → **PASS (24/24)**
4. Explicit `git diff --stat` & `git status --short` review confirming no unintended runtime/feature changes.

## 4. Deployment Steps Checklist (NOT EXECUTED)
- [ ] **NOT EXECUTED:** Package frozen `karbaar-deploy/` (excluding `.git/`, `tests/`, `full_codebase.txt`) or deploy directly via Netlify CLI / Dashboard.
- [ ] **NOT EXECUTED:** Verify `ALLOWED_ORIGIN` and `GEMINI_API_KEY` environment variables in Netlify Site Settings.
- [ ] **NOT EXECUTED:** Trigger production deploy on Netlify.

## 5. Post-Deploy Acceptance Checks (Mandatory)
- [ ] `GET https://karbaar.netlify.app/` returns `200` and contains `#auth-gate`, `js/auth-shell.js`, `js/judge-center.js`, and **no** stale `'৪ কাস্টমার'`.
- [ ] `GET https://karbaar.netlify.app/.netlify/functions/karbaar-ai` returns `200` with **zero** `keyLength` or secret material.
- [ ] Explicit CORS policy verified (not `'*'`) when `ALLOWED_ORIGIN` is configured.
- [ ] Record live `index.html` / function SHA-256 hashes and UTC/local timestamp in `PROGRESS_TRACKER.md`.

## 6. Rollback Decision Rule
- **No rollback, revert, or history rewrite is authorized** without a verified baseline and explicit owner approval.

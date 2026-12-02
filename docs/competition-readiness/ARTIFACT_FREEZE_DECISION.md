# OWNER ARTIFACT-FREEZE DECISION PACKAGE (Phase 32)

**Date:** 2026-12-02
**Status:** **PENDING OWNER DECISION** — No artifact has been frozen or deployed.

## Candidates

### Candidate A — Current Audited Workspace (`karbaar-deploy/`) **[CONDITIONALLY RECOMMENDED]**
- **Hashes:**
  - `index.html`: `A19AF3BF8D6E6B3920D93DFD3B792191159918C2442B8DF3FE93D6F2173D4931`
  - `js/auth-shell.js`: `6E45D30B956F5737417BE7CEBA73F130A5CA4BFF90A55F72F495153BA0A52BD6`
  - `js/judge-center.js`: `49AA42E1D293C87209FB6A45322C8E2856A1A0641B525F455AD8A599A8937A27`
  - `netlify/functions/karbaar-ai.js`: `D566D24C808E5D16247487ADB95E1EFE3BD244C09FE6EE365A4C686C38DF536A`
  - `README.md`: `78458CFDC2337D8A7B8138E989BF2FE71DB39B7276452D2CF5D7CF9769AE9DD4`
  - `submission/SECURITY_AND_DATA.md`: `46D3B3B86381B6607927CA98E3CA0302DEABBDC0E51D5977C67AC9FD15AB8CDA`
- **Evidence:** `SYNTAX_CHECK: PASS`, `test_health_and_routes.js: PASS` (zero `keyLength`/secret), `test_runner_node.js: 24/24 PASS`, Category A `T1-F08-01` fix applied (`activeBakiCount` + `—` placeholder).
- **Condition:** These hashes are a refreshed candidate snapshot, not an owner freeze; owner review of the dirty working tree diff and explicit freeze authorization remain required before deployment.

### Candidate B — Older `karbaar-final-deploy-v2.zip`
- **Hash:** `2C7D70322B3CAA2DEAC3E12DEDC6EFDAB2E85A679347ED41350AF92095DE88EE` (`44` entries).
- **Limitations:** Predates Phase 01A-Docs security/claim qualifications and Phase 23/24 Category A `T1-F08-01` KPI fix (`index.html` still has static `'৪ কাস্টমার'`).

### Candidate C — Current Live Netlify (`https://karbaar.netlify.app/`) **[REJECTED]**
- **Evidence:** `GET /` (`299,355` bytes, `6936B914...64CD72`) lacks `#auth-gate` and `js/auth-shell.js`; `GET /.netlify/functions/karbaar-ai` leaks `keyLength: 53`. **P0 LIVE SECURITY / PARITY FAILURE.**

## Owner Decision Checklist (Not Executed)
- [ ] Selected artifact & verified SHA-256 manifest
- [ ] Deployment channel (Netlify CLI / Netlify Dashboard)
- [ ] `ALLOWED_ORIGIN` & `GEMINI_API_KEY` verification in Netlify environment
- [ ] Explicit owner authorization to freeze & deploy

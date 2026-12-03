# PHASE 01 REMEDIATION PLAN (Narrowly Scoped)

**Status:** Proposed — **NO automatic changes** until explicitly approved.

1. **Offline Asset Resilience (R-03, R-04):**
   - Add a minimal, safe `sw.js` service worker to cache `index.html`, `js/auth-shell.js`, `js/judge-center.js`, and core icons so the app shell loads offline (without breaking `karbaar-ai.js` network calls).
2. **Live Deployment Sync (R-06):**
   - After explicit owner artifact selection, hash freeze, and deployment authorization, deploy only the selected artifact to Netlify so `https://karbaar.netlify.app/` can be verified against that exact build. **Do not deploy the older `karbaar-final-deploy-v2.zip` blindly.**
3. **Browser Verification (R-05):**
   - Run a real browser smoke/E2E check against the deployed or local server and record actual `PASS`/`FAIL` evidence.
4. **Honest Auth/Pilot Framing (R-01, R-02, R-07):**
   - Keep `rahman` / `karbaar2026` clearly labeled as Sandbox Demo credentials; do not claim server-side auth or completed field pilot unless executed.

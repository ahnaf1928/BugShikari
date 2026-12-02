# KarBaar AI — Final Submission Checklist

**Team:** BugShikari (AIBC 2026)  
**Roster (5):** Mohammad Ahnaf Habib (Lead), Sajib Dutta, Shahriar Pias, Golam Sadat Raihan, Onirban Deb

- [x] **Team Identity & Roster:** Locked to **BugShikari** (5 members confirmed against official registration).
- [x] **Critical Bug Fix:** `karbaar-ai.js` `GET` health uses `DEFAULT_MODELS` (no `MODELS` ReferenceError, no `keyLength` leak).
- [x] **Public Routes & Judge Center:** All 10 routes (`/app`, `/demo-user`, `/demo-admin`, `/admin`, `/data`, `/security`, `/architecture`, `/presentation`, `/pitchdeck`, `/audit`) grouped under 3 top-level choices (`Product`, `Trust & Architecture`, `Audit`).
- [x] **Anonymized Audit Export:** Strips PII and includes honest `PASS` / `NOT VERIFIED` / `NOT RUN` statuses.
- [x] **Node Financial Suite:** `24/24 PASS` (`tests/test_runner_node.js` — deterministic local harness evidence; not a field reliability guarantee).
- [x] **Health & Syntax Checks:** `PASS` (`tests/test_health_and_routes.js` & `node --check`).
- [ ] **Tier-1 E2E & Route-Smoke Disclosure:** Tier-1 E2E (`tests/e2e_runner.js --tier=1`) reported **30/70 PASS, 40/70 FAIL** (exit code `1`; includes obsolete/legacy selectors and 8 remaining `INCONCLUSIVE` state mismatches). Independent Codex route-smoke (`tests/test_routes_and_ui.js`) is **BLOCKED / ENVIRONMENTAL** (Chromium exited before route assertions).
- [ ] **Remaining Blocker 1:** Run `node tests/test_routes_and_ui.js` and `node tests/e2e_runner.js` in an unrestricted browser environment (blocked by Crashpad `4294930433` in restricted sandbox).
- [ ] **Remaining Blocker 2:** Conduct 5–10 merchant field pilot (currently **not yet validated**).
- [ ] **Rehearsal:** Run 90-second live demo rehearsal with all 5 team members using `submission/DEMO_SCRIPT_90_SECONDS.md`.

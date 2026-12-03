> **Historical report.** Current V6 evidence: `verification-v6/READINESS.md`. Do not use old test results as proof of the current release.

# KarBaar AI — Master Readiness Report (V4.0)

- **Project:** KarBaar AI (Team BugShikari — AIBC 2026)
- **Visual Identity:** Preserved `index.html` layout, palette, typography, charts, sidebar, and mobile bottom dock.
- **Verified Suites (Windows Chrome/CDP + Node v26.13.1):**
  - `npm test` (syntax + `24/24` modular financial + health): **PASS** (`exit 0`)
  - `npm run test:security` (`tests/test_api_security.js`): **PASS** (`6/6`, `exit 0`)
  - `npm run test:demandiq` (`tests/test_demandiq.js`): **PASS** (`5` synthetic patterns, leakage-free walk-forward, `exit 0`)
  - `npm run test:smoke` (`tests/test_routes_and_ui.js`): **PASS** (`exit 0`, `0` overflow at `1440px`/`375px`, `0` broken icons)
  - `npm run test:e2e:tier1` (`tests/e2e_tier1_phase01z_final.json`): **70/70 PASS** (`exit 0`, includes `40` unchanged/aligned, `15` security-equivalent, `3` selector-aligned, `9` restored utility, `3` mocked-provider HITL)
- **Release Candidate:** `karbaar-release-v4.zip` (`223,532` bytes, SHA-256 `30D4C23240A6177164029DE138CD2BB6E5DE97F14C6866BB3F8826BF27CEE67C`).
- **Pending Owner Actions:** Live Gemini API test budget/key, real merchant pilot, production Netlify deployment approval.

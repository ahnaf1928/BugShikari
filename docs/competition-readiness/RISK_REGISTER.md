# RISK REGISTER (Phase 00)

| ID | Severity | Risk | Status in Code | Notes |
|---|---|---|---|---|
| R-01 | P0 | Client-side-only authentication (`karbaar_auth_users` in `localStorage`) | **CONFIRMED** | `js/auth-shell.js` validates credentials locally; no server-side session/JWT. |
| R-02 | P0 | Hardcoded demo credentials (`rahman` / `karbaar2026`) | **CONFIRMED** | Present in `js/auth-shell.js` for sandbox demo access. |
| R-03 | P0 | Missing Service Worker (`sw.js`) | **CONFIRMED** | `manifest.webmanifest` exists, but no `sw.js` for offline asset caching. |
| R-04 | P0 | External CDN dependence | **CONFIRMED** | `index.html` loads `cdn.tailwindcss.com`, `fonts.googleapis.com`, `unpkg.com/lucide@latest`, `cdn.jsdelivr.net/npm/chart.js`. |
| R-05 | P0 | Browser E2E / CDP tests not run after final UI edits | **CONFIRMED** | `tests/test_routes_and_ui.js` `NOT RUN` in Phase 00 (prior Crashpad `4294930433` block). |
| R-06 | P1 | Deployed build (`karbaar.netlify.app`) is stale | **CONFIRMED** | Local `karbaar-deploy/` has newer `#auth-gate` and `karbaar-ai.js` fixes. |
| R-07 | P1 | Field pilot (5-10 merchants) not yet conducted | **CONFIRMED** | Documented as unvalidated in `submission/`. |
| R-08 | P2 | `karbaar-ai.js` `keyLength` / `MODELS` / rate-limit | **MITIGATED** | Verified fixed: `DEFAULT_MODELS`, zero `keyLength`, `20 req/min/IP`. |

# Authoritative Runtime-to-Test Traceability Matrix

| Execution Target | Files Executed | Same as Browser Production? | Coverage & Gap |
|---|---|---|---|
| **Browser Production Runtime** | `index.html:1771-4280` (inline `<script>`), `js/auth-shell.js`, `js/judge-center.js` | **YES (Authoritative)** | Exercised by `tests/e2e_runner.js` and `tests/test_routes_and_ui.js` |
| **24 Deterministic Financial Tests (`tests/test_runner_node.js`)** | `js/store.js`, `js/ai-engine.js`, `js/ui-views.js` | **NO** (modular copies, not `index.html` inline script) | 24/24 PASS in Node; does **not** directly execute `index.html`'s inline engine |
| **Health & Route Check (`tests/test_health_and_routes.js`)** | `netlify/functions/karbaar-ai.js` | **YES** (serverless function) | GET health endpoint (200, 4 models, zero secret material) |
| **Browser Route & UI Smoke (`tests/test_routes_and_ui.js`)** | `index.html`, `js/auth-shell.js`, `js/judge-center.js` | **YES** | Direct routes (`/audit`, `/demo-user`), `#/security`, 0 overflow (`1440px`/`375px`), 0 broken icons |

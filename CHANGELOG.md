# Changelog

## [6.4.0] — AIBC 2026 Competition Edition
### Added
- Canonical browser-local state snapshot (`karbaar_state_v1`) with last-50 Undo journal, idempotency registry, and legacy key mirrors.
- `js/demandiq.js` statistical forecasting module with leakage-free walk-forward backtesting (`tests/test_demandiq.js`).
- Server-controlled AI policy, nested request validation, and `23/23` mocked API security regression suite (`tests/test_api_security.js`).
- `24/24` inline runtime VM verification (`tests/test_inline_runtime.js`).
- Compact workspace search (`#workspace-search-input`), `BN <-> EN` language toggle (`#lang-toggle-btn`), data-driven business notifications (`#notif-btn`), and Judge Center (`/audit`) runtime cross-surface consistency checks (`4/4`).
- Reproducible Netlify static build (`scripts/build.js`, `scripts/verify-build.js`) publishing `public/` while keeping `netlify/functions/karbaar-ai.js` outside `public/`.

### Removed
- Obsolete fake Google OAuth picker and browser-generated password-recovery OTP handlers.

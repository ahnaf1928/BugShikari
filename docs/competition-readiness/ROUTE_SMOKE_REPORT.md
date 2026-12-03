# Route & Responsive Smoke Report

- **Command:** `node tests/test_routes_and_ui.js`
- **Local Windows Chrome/CDP Result:** **PASS** (exit code `0`)
- **Verified Scope:**
  - Direct routes (`/audit`, `/demo-user`)
  - Hash route (`#/security`)
  - 3-group Judge Center
  - `0` horizontal overflow at `1440px` and `375px`
  - `0` broken icons
- **Sandboxed Codex Result:** **BLOCKED / ENVIRONMENTAL** (Chromium exited prematurely with Crashpad error `4294930433` before route assertions).

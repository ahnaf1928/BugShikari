# Browser Environment Report

- **OS:** Windows
- **Node.js:** `v26.13.1`
- **Browser Automation Framework:** Native Chrome DevTools Protocol (CDP) over WebSocket (`tests/e2e_cdp.js`, no Playwright/Puppeteer dependency)
- **Browser Executable:** `C:\Program Files\Google\Chrome\Application\chrome.exe` (headless `--headless=new`, isolated `--user-data-dir` per run)
- **Local Windows CDP Status:** **PASS** — `node tests/test_routes_and_ui.js` launches Chrome cleanly and passes all route/layout/icon checks.
- **Sandboxed Codex Environment Status:** **BLOCKED / ENVIRONMENTAL** — Chromium exited prematurely before route assertions with Crashpad error code `4294930433`.
- **Reproducibility:** No `package.json`, lockfile, or CI workflow exists in `karbaar-deploy/`. All tests run directly via `node tests/*.js`.

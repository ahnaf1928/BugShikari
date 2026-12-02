<div align="center">
  <img src="logo.png" alt="KarBaar AI Logo" width="96" />
  <h1>KarBaar AI (কারবার)</h1>
  <p><strong>Bengali-first AI business management and demand intelligence for small retailers.</strong></p>
  <p><em>Your business. Your language.</em></p>

  <p>
    <a href="https://karbaar.netlify.app">Live Application</a> •
    <a href="docs/ARCHITECTURE.md">Technical Documentation</a> •
    <a href="submission/TEST_EVIDENCE.md">Verification Evidence</a> •
    <a href="submission/JUDGE_QUICKSTART.md">Judge Quickstart</a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/version-v6.4.0-6d28d9" alt="Version v6.4.0" />
    <img src="https://img.shields.io/badge/license-MIT-0d9488" alt="MIT License" />
    <img src="https://img.shields.io/badge/competition-AIBC%202026%20%C2%B7%20DemandIQ-1e293b" alt="AIBC 2026 DemandIQ" />
  </p>
</div>

---

## 1. Overview
KarBaar helps small retailers record business transactions in natural Bengali, manage inventory and customer credit (*baki*), and make informed restocking decisions through an integrated financial and demand intelligence workspace.

## 2. Problem Statement
Small retail merchants frequently struggle with manual paper bookkeeping, forgotten customer credit balances, guesswork-based restocking, and complex accounting software that is not designed for natural Bengali workflows.

## 3. Core Capabilities
| Capability | Implementation |
|---|---|
| **Bengali Voice & Text Entry** | Natural-language Bengali/English command parsing with local deterministic fallback |
| **Human-in-the-Loop (HITL)** | Structured action preview, explicit confirmation, cancellation, and duplicate-click protection |
| **Financial Engine** | Cash/credit sales, purchases, expenses, WAC costing, cash drawer reconciliation, and 50-entry LIFO Undo |
| **DemandIQ Forecasting** | `js/demandiq.js` statistical forecasting with completed-day filtering, stockout risk, and restock advice |
| **Canonical Persistence** | Versioned `karbaar_state_v1` browser-local snapshot with legacy key mirrors and JSON export/import |
| **Judge Center (`/audit`)** | Runtime cross-surface consistency checks (`4/4` PASS) and anonymized audit export |

## 4. AI Workflow
```text
Natural-language input -> Cloud AI (Netlify Proxy) or Local Parser -> Structured Action Proposal
  -> Deterministic Business Validation -> Human Confirmation Preview -> Ledger & Stock Mutation -> Undo
```
Example: `"রহিমকে ২ কেজি চাল বাকিতে দিলাম"` → extracts `credit_sale`, validates `p3` stock and customer `রহিম`, displays preview, and mutates stock + receivables only after explicit confirmation.

## 5. DemandIQ
KarBaar's `js/demandiq.js` module is a **statistical demand intelligence engine** (not a deep-learning model). It uses completed Dhaka days, deduplicates transaction IDs, and evaluates walk-forward forecasts against a naive baseline:

| Synthetic Pattern (30 days) | KarBaar WAPE | Naive Baseline WAPE |
|---|---:|---:|
| Stable | `11.89%` | `16.16%` |
| Trending | `8.85%` | `5.38%` |
| Seasonal | `12.61%` | `23.08%` |
| Intermittent | `472.07%` | `200.00%` |
| Zero demand | `N/A` | `N/A` |

## 6. Architecture
```mermaid
flowchart LR
  UI["Browser UI (index.html + js/)"] --> Parser["Cloud AI or Local Parser"]
  Parser --> Val["Deterministic Validation + HITL Preview"]
  Val -->|User Confirms| Engine["Financial & Inventory Engine"]
  Engine --> Store["Canonical LocalStorage (karbaar_state_v1)"]
  UI -->|POST /.netlify/functions/karbaar-ai| Proxy["Netlify Serverless Proxy"]
  Proxy -->|GEMINI_API_KEY| Gemini["Google Gemini API"]
```
> **Note:** `index.html` contains the authoritative inline browser financial runtime; `js/store.js`, `js/ai-engine.js`, and `js/ui-views.js` are modular copies exercised by the Node test suite.

## 7. Technology Stack
- **Frontend:** HTML5, CSS3, Vanilla JavaScript, Tailwind CSS (CDN), Chart.js (CDN), Lucide Icons (CDN), Web Speech API
- **Serverless & AI:** Netlify Functions (`netlify/functions/karbaar-ai.js`), Google Gemini API
- **Persistence:** Browser `localStorage` (`karbaar_state_v1`)
- **Testing & CI:** Node.js, Chrome DevTools Protocol (`tests/e2e_cdp.js`), GitHub Actions

## 8. Testing & Verification (`v6.4.0`)
| Suite | Command | Result | Scope |
|---|---|---|---|
| Financial Module | `npm run test:financial` | **24/24 PASS** | Modular `js/store.js` in Node |
| Inline Runtime VM | `npm run test:inline` | **24/24 PASS** | Authoritative `index.html` script in Node VM |
| API Security | `npm run test:security` | **23/23 PASS** | Mocked provider & schema/origin/payload validation |
| DemandIQ Benchmark | `npm run test:demandiq` | **PASS** | 5 synthetic 30-day patterns, leakage-free |
| Browser Route & UI Smoke | `npm run test:smoke` | **PASS** | Windows Chrome/CDP (`/audit`, `/demo-user`, `#/security`, 0 overflow) |
| Tier-1 Browser E2E | `npm run test:e2e:tier1` | **70/70 PASS** | Windows Chrome/CDP (`122753ms`) |

## 9. Getting Started
```bash
git clone https://github.com/ahnaf1928/BugShikari.git
cd BugShikari
npm ci
npm run test:all-local
npm run build
npm run verify:build
```
> A plain static server does not execute `/.netlify/functions/karbaar-ai`; the app automatically falls back to its local deterministic engine.

## 10. Known Limitations
- **Sandbox Auth:** `#auth-gate` and `/demo-user` are demonstration gates, not production multi-tenant authentication.
- **Browser-Local Storage:** No cloud database or multi-device sync.
- **Live Gemini & Field Pilot:** Live Gemini API calls and real merchant field validation remain `NOT RUN`.
- **Forecasting & Localization:** Intermittent/trending synthetic demand trails the naive baseline; some secondary `EN` labels remain in Bengali.

## 11. Team: BugShikari (AIBC 2026)
- **Mohammad Ahnaf Habib** — Team Lead, Full-Stack & AI Systems Engineering
- **Team BugShikari** *(roster and roles subject to official AIBC 2026 registration)*

## 12. License
Licensed under the [MIT License](LICENSE).

# FEATURE INVENTORY (Preservation-First)

All existing features in `karbaar-deploy/` are inventoried below and MUST be preserved:

1. **Authentication Gate (`#auth-gate` in `index.html`, `js/auth-shell.js`):**
   - Asymmetric split-screen login (`#1E123D` / `#FAF9FD`), Bangla headline, 3 feature cards (আয়-ব্যয় ও এক্সপেন্স ট্র্যাকার, স্মার্ট এআই ম্যানেজার, DemandIQ ফোরকাস্টিং).
   - 9-step simulated Voice-to-Business demo (`startSimulatedVoiceDemo()`).
   - `ডেমো ব্যবহার করে দেখুন` CTA + `#btn-sign-out`.
2. **Core Commerce Workspace (`#app-workspace` in `index.html`):**
   - Bangla voice/text command input -> typed action -> validation -> HITL confirmation -> deterministic mutation -> undo.
   - Cash & credit (baki) sales, partial/full baki collection, purchase restocking with Weighted-Average Cost (WAC), operating expense separation, and cash drawer reconciliation.
   - Charts & analytics (Chart.js).
   - DemandIQ inventory intelligence & seasonal demand forecasting.
   - WhatsApp payment reminder link (`wa.me`).
3. **AI & Offline Engine (`netlify/functions/karbaar-ai.js` + inline `localAnswer`):**
   - 4-model Gemini proxy (`DEFAULT_MODELS`), `20 req/min/IP` rate limit, `GET` health endpoint.
   - Local engine fallback while the app is loaded; full offline/app-shell behavior is not independently verified (`Karbaar AI · হিসাব সহকারী (লোকাল ইঞ্জিন)`).
4. **Persistence:**
   - `localStorage` partitions: `karbaar_data_ver`, `karbaar_stats`, `karbaar_transactions`, `karbaar_baki`, `karbaar_inventory`, `karbaar_saleslog`, `karbaar_undo`, `karbaar_idempotency`, `karbaar_auth_users`.

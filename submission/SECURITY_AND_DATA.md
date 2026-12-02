# KarBaar AI — Security & Data Governance

**Team:** BugShikari (AIBC 2026)

## 1. Demo Sandbox vs. Real Authentication
- The entry screen (`#auth-gate`) is a **Sandbox Demo Gate** for evaluation—**not** production authentication.
- `/demo-user` and `/demo-admin` provide passwordless judge access to synthetic data.
- Production deployment requires server-side sessions, OAuth/OIDC, and multi-tenant PostgreSQL Row-Level Security (RLS).

## 2. Data Flow & PII Policy
- **Local-First State:** All sandbox inventory, transactions, *baki*, and undo stacks reside in browser `localStorage`.
- **Pseudonymization Disclosure:** The shop-data snapshot sent to optional cloud advisory calls maps customer names to sequential aliases (e.g., `গ্রাহক-১`). This is **pseudonymization**, not cryptographic masking; store aggregates remain in prompt context. **Important limitation:** the cloud action-extraction path also sends up to 400 characters of the raw spoken/user utterance, which may contain a customer name. Therefore full PII removal from every cloud request is not established. Offline mode sends zero bytes externally.
- **Anonymized Audit Export:** `/audit` exports `karbaar-anonymized-audit.json` with customer names/phones stripped, containing only aggregate metrics, consistency results, test statuses, and limitations.

## 3. Serverless Proxy Controls (`netlify/functions/karbaar-ai.js`)
- `GEMINI_API_KEY` stays strictly in server environment variables.
- Unified rate limit: **20 requests/minute/IP** (`HTTP 429`).
- Payload cap: **50,000 bytes** (`HTTP 413`).
- `GET` health endpoint returns `{ ok, configured, models }` (`DEFAULT_MODELS`) with **zero `keyLength` or secret material**.

## 4. Threat Model & Known Limitations
- Single-device `localStorage` is mutable by the local browser user and not suitable for multi-device production without a backend DB.
- **Sandbox credential limitation:** `js/auth-shell.js` stores demo users, the demo password, and the session in client-side code/`localStorage`; this is an evaluation gate, not password security or tenant isolation.
- **Proxy control limitation:** the client ships `x-karbaar-shop: karbaar-demo-shop-bd-01`, and the function accepts that same static fallback token when `KARBAAR_SHOP_ID` is unset; this is a demo gate, not a credential. The `20 requests/minute/IP` limiter is an in-memory per-function-instance map; distributed enforcement and real tenant authentication are not independently verified.
- **CORS limitation:** when `ALLOWED_ORIGIN` is unset, the function defaults to `Access-Control-Allow-Origin: *`; production deployment must set and verify an explicit origin policy.
- Field pilot validation: **not yet validated**.

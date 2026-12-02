# KarBaar AI — Judge Quickstart (30-Second Entry)

**Team:** BugShikari (AIBC 2026)  
**Members (5):** Mohammad Ahnaf Habib (Lead), Sajib Dutta, Shahriar Pias, Golam Sadat Raihan, Onirban Deb

## 1. 30-Second Entry
1. Open the app root (`/`). You will see a calm entry screen with three choices:
   - **`ডেমো মার্চেন্ট খুলুন`** (`#/demo-user` or `/demo-user`) — Enters the merchant workspace immediately with no password.
   - **`জাজ সেন্টার`** (`#/audit` or `/audit`) — Opens the separated Judge Center.
   - **`Sandbox Demo Access`** — Expandable disclosure & demo credentials (`rahman` / `karbaar2026`, sandbox-only).

## 2. Judge Center Navigation (3 Top-Level Groups)
Inside the Judge Center, all 10 public routes are grouped cleanly:
- **Product:** `/app`, `/demo-user`, `/presentation`, `/pitchdeck`
- **Trust & Architecture:** `/architecture`, `/data`, `/security`
- **Audit:** `/audit`, `/demo-admin`, `/admin`

## 3. Sandbox Disclosure
- This build is a **browser-local sandbox** using synthetic demo data (`localStorage`).
- No real payment rails, real customer PII, or multi-tenant production auth are active.
- Offline deterministic rule-engine fallback operates locally while the app is loaded; full offline/app-shell uptime is not independently verified.

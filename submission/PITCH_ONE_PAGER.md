# KarBaar AI — Pitch One-Pager

**Team:** BugShikari (AIBC 2026)  
**Roster (5):** Mohammad Ahnaf Habib (Lead), Sajib Dutta, Shahriar Pias, Golam Sadat Raihan, Onirban Deb

## Problem
Neighborhood grocery and MSME shopkeepers in Bangladesh track daily sales, stock, and informal credit (*baki*) in paper khatas or memory. During rush hours, typing structured forms is too slow, leading to forgotten *baki*, stockouts, and cash-drawer discrepancies.

## Insight
Shopkeepers already narrate transactions aloud in Bengali. Rather than forcing them to type forms or trusting an unconstrained chatbot with accounting, AI should **only extract structured intent**, while **deterministic rules** govern every ledger and stock mutation.

## Solution
**KarBaar AI** is a voice-first Bengali business operator and digital ledger:
`বাংলায় বলা → Typed Actions → Validation → HITL Confirmation → Deterministic Ledger/Stock/Baki Delta → 1-Tap Undo`

## Why Different
- **Not a generic chatbot:** AI cannot directly write to cash, stock, or *baki*.
- **Bangla unit & dialect guards:** Converts grams to kg (`500g → 0.5kg`), blocks physical unit mismatches (e.g., liters vs kg), and asks for clarification when customer/product is missing.
- **Local fallback while loaded:** The rule engine keeps core bookkeeping operational when cloud access is unavailable; full offline/app-shell uptime is not independently verified.

## Target User
Bangladeshi micro-merchants, *mudir dokan* (neighborhood grocers), and small retail owners.

## Architecture & Safety
Client PWA (`store.js`, `ai-engine.js`, `ui-views.js`, `judge-center.js`) + Netlify serverless Gemini proxy (`karbaar-ai.js` keeping `GEMINI_API_KEY` server-side, `20 req/min/IP` limit, `50KB` cap, no secret/keyLength exposure).

## Measurable Demo Outcomes & Hypotheses
- **Verified in Checkout:** `24/24` deterministic financial integrity tests PASS; `1/1` serverless `GET` health test PASS; JS syntax checks PASS.
- **Field Pilot & Market/ROI:** Field pilot with 5–10 merchants is **not yet validated**; pricing/ROI/market-size figures are presented strictly as **hypotheses**, not measured traction.

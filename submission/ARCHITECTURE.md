# KarBaar AI — System Architecture

**Team:** BugShikari (AIBC 2026)

## 7-Step Deterministic Execution Pipeline
1. **Raw Bengali Utterance:** Spoken (Web Speech API `bn-BD`) or typed natural Bengali/Banglish input.
2. **Typed Action Schema Extraction:** Cloud Gemini proxy (`/.netlify/functions/karbaar-ai`) or local deterministic parser (`js/ai-engine.js`) extracts typed actions (`cash_sale`, `baki_sale`, `baki_collect`, `purchase`, `expense`, `undo_last`).
3. **Validation & Ambiguity Guard:** Enforces positive finite numbers, unit normalization (`500g → 0.5kg`), unit-compatibility checks (rejects liters for kg items), and prompts for clarification if customer or product is missing.
4. **Human-in-the-Loop (HITL) Confirmation:** Displays a structured preview card; nothing is committed until the merchant clicks **নিশ্চিত করুন**.
5. **Idempotent Ledger Mutation:** `js/store.js` commits atomically with duplicate-submission protection.
6. **Stock / Cash / Baki Deltas:** Updates single-source state (`karbaar_inventory`, `karbaar_transactions`, `karbaar_baki`, `karbaar_stats`) and recalculates Weighted Average Cost (WAC) and cash drawer (`totalCashIn - totalCashOut`).
7. **One-Tap LIFO Undo:** `undoLastAction()` reverts stock, WAC, sales, profit, and *baki* balances atomically.

## Offline Fallback & Trust Boundary
- **Offline Fallback:** If `GEMINI_API_KEY` is unconfigured or network is unavailable, `ai-engine.js` seamlessly runs the local rule engine with zero external calls.
- **Trust Boundary:** The LLM is untrusted for accounting; only `js/store.js` executes validated mutations.

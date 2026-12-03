# KarBaar AI — 90-Second Judge Demo Script

**Team:** BugShikari (AIBC 2026)

## 0:00 – 0:15 | Hook & Passwordless Entry
- **Say:** *"Bangladeshi micro-merchants lose cash and credit visibility because typing Bengali forms during rush hours is too slow. KarBaar AI turns spoken Bengali into verified ledger entries."*
- **Action:** Click **`ডেমো মার্চেন্ট খুলুন`** (`/demo-user`).

## 0:15 – 0:50 | Voice-to-Ledger + HITL Confirmation
- **Action:** Open **KarBaar AI** (`#tab-ai-advisor`). Speak or type:
  > `রহিমকে ২ কেজি চাল বাকিতে দিলাম`
- **Point out:**
  1. **Typed Action Extraction:** Parses customer (`রহিম`), product (`চাল`), quantity (`২ কেজি`), and type (`baki_sale`).
  2. **HITL Boundary:** AI never mutates money or stock autonomously—it presents a confirmation card.
  3. **Deterministic Commit:** Click **নিশ্চিত করুন** → stock decreases by `2 kg`, sales and *baki* update deterministically.

## 0:50 – 1:10 | Atomic Undo & Offline Resilience
- **Action:** Type `ভুল হয়েছে, শেষ এন্ট্রি বাতিল করো` (or click **Undo**).
- **Point out:** Atomic LIFO rollback restores stock, sales, and *baki* to their exact prior state. The local deterministic rule engine continues core bookkeeping while the app is loaded and cloud access is unavailable; full offline/app-shell uptime is not independently verified.

## 1:10 – 1:30 | Judge Center & Anonymized Audit
- **Action:** Open **`/audit`**.
- **Point out:** Runtime single-source consistency checks (`Cash Drawer == CashIn - CashOut`, `Stats Baki == Sum(Open Baki)`) and **One-Click Anonymized Audit Export**. If the runtime contract is unavailable, the Judge Center visibly discloses that these are not live product evidence in that session.

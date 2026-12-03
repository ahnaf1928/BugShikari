# KarBaar AI — Judge FAQ

**Team:** BugShikari (AIBC 2026)

**Q1: Can the AI autonomously change cash or inventory?**  
No. The LLM/parser only proposes typed actions. Every mutation requires explicit **Human-in-the-Loop (HITL)** confirmation, and `js/store.js` enforces deterministic bounds.

**Q2: What if the merchant speaks a wrong entry or makes a mistake?**  
One-tap **LIFO Undo** (via button or voice `"ভুল হয়েছে, শেষ এন্ট্রি বাতিল করো"`) atomically restores stock, Weighted Average Cost, sales, profit, and *baki* balances.

**Q3: Does it work without internet or if Gemini API is down?**  
Yes. `js/ai-engine.js` automatically uses the local deterministic rule engine for Bengali parsing and accounting with zero external dependency.

**Q4: How do you handle Bengali dialects and unit variations?**  
The parser normalizes Bengali numerals, handles common honorifics/suffixes (`-কে`), converts grams to kg (`500g → 0.5kg`), and blocks mismatched units (e.g., oil in kg) with clear Bengali clarification prompts.

**Q5: Is the login screen production-secure authentication?**  
No—it is explicitly disclosed as a **Sandbox Demo Gate** for evaluation. Production requires server-side auth (OAuth/OIDC) and PostgreSQL RLS.

**Q6: Have you validated this with real shopkeepers?**  
Not yet in a formal field pilot. Currently we provide `24/24` passing financial integrity tests and synthetic Bengali evaluation cases; field validation with 5–10 merchants is a post-Congress milestone.

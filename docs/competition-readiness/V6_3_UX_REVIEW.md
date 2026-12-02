# KarBaar V6.3 — UX review and KPI interactions

## Scope and evidence
Baseline: V6.2 source and deployment ZIPs. Reviewed the seven user-supplied screenshots (sidebar, settings, advice, AI, Baki, transactions, inventory), prior dashboard screenshots, and current source. Implemented only the explicitly authorized KPI interactions. All other UI recommendations are proposals; no profile/settings relocation or feature removal has been performed.

## Implemented
- Four KPI cards are native buttons with their original IDs, layout, subtle hover, focus-visible and reduced-motion support. Sales and sales count navigate to transactions filtered to sales (including credit sales, excluding collections and expenses); net profit navigates to the existing shared ledger and shows known gross profit, operating expenses, known net result, unknown-cost count and per-sale known profit. Total Baki navigates to existing customer ledger.
- Read-only detail panel separates stored dashboard aggregates from available detailed records. Legacy demo aggregates do not reconcile with the few seeded transactions; no fabricated rows or financial state changes. The current-month badge is informational, not a global date filter. The detail view uses all stored records to avoid suggesting a nonexistent selected period.
- Original receipt indexes retained in filtered rows, user-supplied strings escaped, clear-filter restores complete ledger, ordinary navigation clears filter. Localized detail labels and accessible labels provided. Existing finance, forecasting, serverless function, assets and all non-KPI views remain unchanged.

## Recommendations — not implemented
| Area | Recommendation | Priority |
|---|---|---|
| Settings and Info | Rename merchant view Settings. Keep storage/privacy disclosure, connection test, backup and destructive reset in clearly separate sections. | High |
| Profile | Make existing avatar/name open a single profile editor, move existing name, owner and address fields there without duplicating state, preserve Rahman Bhai and store name. | High |
| Technical info | Move architecture diagram, RAG/LLM explanation, technology stack, future scalability and competition branding to existing Judge Center (/audit), retain truthful current vs proposed distinction and link from Settings. Do not remove audit evidence. | High |
| Dashboard | Current month badge is not a filter: clarify or implement real period filtering only after approval. Demo KPI summary and detailed seed records do not reconcile: label summary/partial records clearly or build consistent synthetic fixtures; do not fabricate actual sales. Keep existing analytics and feature density. | High |
| Sidebar | Existing transactions and income/expense routes render the same table. Differentiate via real filtered views or consolidate after owner approval. Keep existing AI launch CTA, reduce duplicate promotion only if needed. | Medium |
| Inventory | Replace technical method codes (mean28-intermittent) in merchant-facing text with readable Bengali; keep technical detail in audit. Explicitly label insufficient data/heuristic forecast. | High |
| Baki | Preserve balance/collection controls; age of balance is not due-date-based overdue status. Use clear terminology and confirmation for collection. | Medium |
| Transactions | Preserve receipts and Undo; show credit collections vs sales and stock purchase vs operating expense accurately. | High |
| AI chat | Keep quick prompts and voice. Compact offline status, show current AI mode truthfully. Ensure chat scroll/input on mobile. | Medium |
| Business advice | Keep priority cards; distinguish current computed advice from illustrative seasonal suggestions, avoid urgent labels or precise forecasts unsupported by data. | Medium |
| Backup | Top header export and Settings JSON backup call the same exportDataJSON; retain convenient quick access, use consistent labels, do not add duplicated export engines. | Low |

## Verification
- `npm run test:all-local`: exit 0. Existing syntax/health, 24 financial, 23 API security (mocked), five synthetic forecast scenarios, 24 inline VM, 13 dashboard VM checks pass; new `test:kpi` 14/14 (four markup checks and ten VM checks).
- `npm run test:kpi:browser`: attempted with Chromium and no-sandbox test flag; exit 1 at local navigation with ERR_BLOCKED_BY_ADMINISTRATOR. No browser click, font rendering, viewport or new full 70-case E2E claim. Fresh Windows acceptance required: `npm run test:all-local`, `npm run test:kpi:browser`, `npm run test:smoke`, `npm run test:e2e:tier1`. Historical V6.1 pass is not V6.3 evidence.
- Live Gemini and deployment not executed. No authentication architecture change. Sandbox and browser-local storage limitations remain. No guarantee of faultlessness or judge score.

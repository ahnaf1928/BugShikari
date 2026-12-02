# KarBaar V6.4 — Final UI/UX refinement and verification

Baseline: V6.3. Owner approved all ten proposed changes and requested removal of the sidebar footer `KarBaar V6.3 · Sandbox demo`.

## Changes implemented

- Removed the visible version footer from both desktop and mobile sidebars. Kept the honest demo banner, local-only storage and privacy disclosures in appropriate locations.
- Preserved original branding, dashboard cards, four clickable KPI cards, original color scheme and all existing HTML IDs.
- Header avatar and sidebar store cards open a separate Profile view. Existing owner/store/address values, save function and storage key are retained. Associated field labels, validation, save error reporting and persistence checks added.
- Settings now groups language/theme, AI connection, data backup, privacy and confirmed reset actions. Profile editing is no longer embedded in the settings form.
- Added About KarBaar navigation on desktop/mobile. Moved architecture and scalability material into the existing Judge Center architecture route, explicitly labeled future roadmap. Added statistical method explanation there; retained public audit/security links.
- Sales and receipts filters actual sale records; income/expense view retains full ledger. Purchases, collections, credit and cash sales have distinct labels. Receipts continue to reference original indices. An expense entered from Sales switches to full ledger. KPI clear opens full ledger.
- Forecast method codes are not shown on merchant inventory cards. Estimates remain qualified; seasonal guidance is labeled general advice, and credit age is labeled as record age, not an actual missed due date.
- Reused the existing small vector mascot in the AI chat header; kept actual cloud/local status and connection details. Settings also receives connection status detail.
- Seed demo totals are reconciled to the actual synthetic sample ledger: sales BDT 17,600, 3 sales records, known synthetic gross profit BDT 2,640 minus BDT 850 operating expense = BDT 1,790, dues BDT 5,800 and collected BDT 0. Synthetic profits are explicit fixture assumptions, not measured merchant data. Existing saved ledgers and aggregates are not migrated or rewritten; when detailed records and aggregates differ, a legacy-summary notice appears. Resetting demo explicitly loads the new consistent seed; no reset is automatically executed. The separate illustrative chart remains read-only and labeled.
- Focus visibility, reduced motion, wrapping, input font sizes, Bengali wording and new English label mappings reviewed. Full translation and actual font rendering are not independently verified.

## Evidence

`npm run test:all-local` exited 0 on the modified source. Financial 24/24, mocked API security 23/23, inline runtime 24/24, dashboard 13/13, KPI 14/14, final UX 19/19. Syntax, health, and 5-pattern DemandIQ benchmark executed successfully. Forecast accuracy limitations remain.

Static parsed markup: 191 unique IDs, zero duplicated IDs, zero previously existing IDs removed, zero nested buttons, 94 direct callback references resolved to existing functions (34 distinct names). Four additional button event handlers are wired in auth-shell.js. This is a source-level audit, not evidence every UI interaction works in a browser.

Updated historical E2E expectations only where the product contract changed: Profile is now accessed from avatar, purchase/expense tests use full ledger, reset demo expects the reconciled seed. Prior V6.1 70/70 evidence remains historical.

`npm run test:smoke` failed to start Chromium as root. Retried with the test-only `KARBAAR_TEST_NO_SANDBOX=1`; actual browser navigation failed with `net::ERR_BLOCKED_BY_ADMINISTRATOR`. Browser E2E, actual mobile fit, rendered typography and visual parity are therefore NOT VERIFIED for V6.4. Live Gemini and merchant pilot not run.

## Release

Deployment ZIP: `karbaar-v6.4-netlify.zip` (1,394,221 bytes). SHA-256 `be637c3cb8bec2621fd697d3003a00cfabd6e48adfbe1d14baf5ce8fbdaf9a68`. All 25 files checked; exactly three production files differ from V6.3: index.html, auth-shell.js, judge-center.js. All nine original branding assets, API function, DemandIQ module and deployment configuration remain byte-identical. Financial transaction, snapshot, idempotency and undo core code were not changed; only seed and presentation/navigation changes. No actual credentials added. Archive integrity verified; deployment not executed.

Use the full-source archive for local tests and the separate Netlify archive for deployment. Before production, run `npm run test:all-local`, `npm run test:smoke`, `npm run test:kpi:browser`, `npm run test:e2e:tier1` on Windows and verify Profile, Settings, About, Judge Center return, Bengali fonts and mobile layout. Draft deployment only before live verification and owner approval. Sandbox demo is not genuine commercial production auth.

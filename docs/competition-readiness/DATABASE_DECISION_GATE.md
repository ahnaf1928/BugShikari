# DATABASE DECISION GATE

**Current State:** 100% client-side `localStorage` persistence (`karbaar_data_ver`, `karbaar_stats`, `karbaar_transactions`, `karbaar_baki`, `karbaar_inventory`, `karbaar_saleslog`, `karbaar_undo`, `karbaar_idempotency`, `karbaar_auth_users`).

**Phase 00 Decision:** **NO-GO** on adding Supabase, Firebase, or PostgreSQL in Phase 00/01 unless explicitly approved as a separate post-remediation milestone.
- **Reason:** Preservation-first contract; current deterministic ledger and 24/24 Node financial tests rely on synchronous `localStorage` state.
- **Competition Disclosure:** Clearly state in judge materials that persistence is local-first (`localStorage`) for zero-latency offline shopkeeper use, with cloud sync scoped as a future production milestone.

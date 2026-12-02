# Contributing to KarBaar AI

1. Fork or branch from `main`.
2. Preserve all deterministic financial invariants (cash vs. credit separation, WAC costing, HITL confirmation before mutation, and Undo).
3. Never commit real API keys, `.env` files, or real merchant data.
4. Run `npm run test:all-local`, `npm run build`, and `npm run verify:build` before opening a pull request.

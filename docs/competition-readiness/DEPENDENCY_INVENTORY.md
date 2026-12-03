# DEPENDENCY INVENTORY

## External Runtime CDNs (`index.html`)
- `https://cdn.tailwindcss.com` (Tailwind CSS Play CDN)
- `https://fonts.googleapis.com` / `https://fonts.gstatic.com` (Hind Siliguri, Inter, Noto Sans Bengali, Plus Jakarta Sans, Tiro Bangla)
- `https://unpkg.com/lucide@latest` (Lucide Icons)
- `https://cdn.jsdelivr.net/npm/chart.js` (Chart.js)
- `https://wa.me/` (WhatsApp deep-link for baki reminders)

## Backend / Serverless
- Netlify Functions runtime (`netlify/functions/karbaar-ai.js`) using native `fetch` to Gemini API.

## Local / Dev
- Node.js (for `tests/test_runner_node.js`, `tests/test_health_and_routes.js`, and `node --check`).
- No `package.json` / `node_modules` bundler required for static deployment.

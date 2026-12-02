# Security Policy

## Supported Version
- `v6.4.0` (AIBC 2026 Competition Prototype)

## Reporting a Vulnerability
Please report security issues privately via GitHub Security Advisories on `ahnaf1928/BugShikari` rather than opening a public issue.

## Known Security Boundaries
- **Sandbox Authentication:** `#auth-gate` and `/demo-user` are demonstration-only access gates using browser-local storage, not production multi-tenant authentication.
- **API Proxy:** `GEMINI_API_KEY` is stored server-side in Netlify environment variables and never sent to the browser. Rate limiting (`20` req/min/IP) is instance-local.

---
title: Authentication & Authorization
concept: auth-and-authz
status: active
updated: 2026-12-19
---

# Authentication & Authorization

- **Authentication:** Mocked seeded demo users (`alice@demo.com`, `bob@demo.com`, `carol@demo.com`) verified against `scrypt` password hashes; session stored in an HMAC-SHA256 signed `httpOnly` cookie (`ajaia_session`).
- **Centralized Authorization (`src/lib/authz.ts`):**
  - Unauthenticated caller -> `401 Unauthorized`.
  - Document missing or caller is neither owner nor shared -> `404 Not Found` (never leak existence with `403`).
  - Caller is `viewer` attempting `PATCH`, `DELETE`, or share mutation -> `403 Forbidden`.
  - Caller is `editor` attempting `DELETE` or share mutation -> `403 Forbidden`.
  - Only `owner` may delete a document or manage shares.

# Architecture Note

## Overview

Ajaia Docs uses a thin-handler, service-layered Next.js App Router architecture backed by Drizzle ORM and libSQL.

```
src/
├── app/
│   ├── page.tsx                  # Dashboard (Server Component)
│   ├── login/page.tsx            # Login page with demo credentials
│   ├── docs/[id]/page.tsx        # Document editor page (Server Component)
│   └── api/
│       ├── auth/*                # login, logout, me
│       └── docs/*                # CRUD, shares, file import
├── components/                   # Client UI (DashboardClient, DocumentEditor, ShareModal)
├── db/
│   ├── schema.ts                 # users, documents, document_shares
│   ├── index.ts                  # libSQL + Drizzle singleton
│   └── seed.ts                   # Idempotent demo seed
└── lib/
    ├── auth.ts                   # scrypt password check + HMAC-SHA256 httpOnly cookie
    ├── authz.ts                  # Single authorization gateway
    ├── docs-service.ts           # Document & share business logic
    ├── import-service.ts         # .txt / .md / .docx conversion + validation
    ├── sanitize.ts               # sanitize-html strict allowlist
    └── http.ts                   # ApiError & consistent JSON error formatting
```

## Key Design Decisions

1. **Centralized Authorization (`src/lib/authz.ts`):**
   Every document read, edit, delete, and share operation flows through `requireDocReadAccess`, `requireDocEditAccess`, or `requireDocOwnerAccess`. Callers with no read access receive `404` (avoiding resource enumeration), while `viewer` write attempts or non-owner share/delete attempts receive `403`.

2. **Sanitized HTML Storage (`src/lib/sanitize.ts`):**
   TipTap content is stored as strictly sanitized HTML (`p, h1, h2, h3, strong, b, em, i, u, ul, ol, li, br, code, pre, blockquote` with all attributes stripped). This eliminates `jsdom` serverless bundling issues on Vercel while preventing XSS from imported `.md`/`.docx` files or direct API payloads.

3. **Concurrency Policy (Last-Write-Wins):**
   `DocumentEditor` debounces edits (`700ms`) and serializes in-flight `PATCH` requests with a single trailing resave flag (`inFlightRef` / `pendingResaveRef`) so edits made during a save are never dropped. Server updates use last-write-wins via `updated_at`; real-time CRDT/OT multi-cursor sync is intentionally out of scope for this MVP.

4. **Mocked Auth (`src/lib/auth.ts`):**
   Seeded users authenticate via `scryptSync` + `timingSafeEqual` and receive an HMAC-SHA256 signed `httpOnly` cookie (`ajaia_session`). No external auth provider is required for reviewers.

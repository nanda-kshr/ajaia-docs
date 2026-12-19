---
title: Architecture Overview
concept: architecture
status: active
updated: 2026-12-19
---

# Architecture Overview

- **Framework:** Next.js App Router (TypeScript + Tailwind CSS).
- **Database:** Drizzle ORM over `@libsql/client` (`file:local.db` locally, Turso `libsql://` in production).
- **Layering:**
  - `src/app/api/**`: Thin route handlers validating inputs with `zod` and delegating to service modules.
  - `src/lib/authz.ts`: Single source of truth for document access control.
  - `src/lib/docs-service.ts`: Document CRUD, share management, and HTML sanitization.
  - `src/lib/import-service.ts`: `.txt`, `.md`, and `.docx` conversion to sanitized HTML.
- **Concurrency policy:** Last-write-wins via debounced autosave updating `updated_at`.

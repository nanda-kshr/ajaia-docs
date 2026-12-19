# Ajaia Docs

A lightweight collaborative rich-text document editor built with Next.js (App Router), TypeScript, Tailwind CSS, TipTap, Drizzle ORM, and libSQL (local SQLite in dev, Turso in production).

- **Live URL:** https://ajaia-docs-beastuserbots-projects.vercel.app/
- **Walkthrough Video:** https://youtu.be/c-YGZmrrt6U

## Quick Start (3 Commands)

```bash
npm install
npm run db:seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

> `npm run db:seed` pushes the Drizzle schema to `local.db` (`file:local.db` by default) and seeds 3 demo users plus sample documents. No `.env` setup is required for local development (see `.env.example` for production overrides).

## Demo Credentials

Displayed directly on the `/login` page with one-click fill:

- `alice@demo.com` (Alice Chen)
- `bob@demo.com` (Bob Rivera)
- `carol@demo.com` (Carol Patel)
- Shared password: `password123`

## Features

- **Rich-Text Editor (TipTap):** Bold, italic, underline, headings (H1–H3), bulleted lists, numbered lists, document rename, and debounced autosave with visible `Saving…`, `Saved`, and `Error` (with Retry) indicators.
- **Persistence:** Documents and sharing permissions are persisted in libSQL via Drizzle ORM and survive page refresh and redeploy.
- **Sharing & Access Control:**
  - Single owner per document.
  - Owner can share by email as `viewer` or `editor`, change roles, or revoke access.
  - Dashboard separates **Owned by me** and **Shared with me** with owner and role badges.
  - Viewers receive a read-only editor in the UI and `403 Forbidden` on write attempts in the API. Non-members receive `404 Not Found`.
- **File Import:**
  - Supported types: **`.txt`**, **`.md`**, **`.docx`**
  - Maximum file size: **2 MB** (`2 * 1024 * 1024` bytes)
  - Converts uploaded files server-side (`marked` for Markdown, `mammoth` for `.docx`), sanitizes HTML with `sanitize-html`, and creates a new editable document.
  - Rejects unsupported formats, empty files, corrupt `.docx` archives, and oversized files with clear error messages.

## Scripts

- `npm run dev` — Start Next.js development server
- `npm run db:seed` — Push schema and seed demo users & sample documents
- `npm test` — Run Vitest suite (`auth`, `authz`, `import-service`)
- `npm run build` — Build production bundle

## Deploying to Vercel + Turso (Free Tier)

1. Create a free Turso database and token:
   ```bash
   turso db create ajaia-docs
   turso db show ajaia-docs --url
   turso db tokens create ajaia-docs
   ```
2. Push schema & seed the Turso database:
   ```bash
   DATABASE_URL="libsql://..." DATABASE_AUTH_TOKEN="..." npm run db:seed
   ```
3. Deploy to Vercel with environment variables:
   - `DATABASE_URL`
   - `DATABASE_AUTH_TOKEN`
   - `AUTH_SECRET` (random 32+ character secret)

# AI Engineering Log

Chronological log of AI-assisted work, design decisions, bugs caught, and manual adjustments during the build.

---

## M1 — Scaffold, Database Schema & Seed

- **Architecture & planning:** AI proposed the vertical-slice milestone plan (Next.js App Router, TipTap storing sanitized HTML, Drizzle + libSQL, HMAC-SHA256 `httpOnly` cookie auth, Zod validation, Vitest).
- **Tradeoff made:** Chose **sanitized HTML** (`sanitize-html` with a strict allowlist matching TipTap extensions) rather than running `jsdom` + `@tiptap/html` on Vercel serverless functions, avoiding heavy DOM polyfill bundling issues while still defending against XSS on `.md`/`.docx` imports.
- **Google OKF docs:** Initialized `docs/okf/` concept files with YAML frontmatter to keep requirements, authz rules, and policies synchronized with code.
- **3-command DX verification:** Confirmed `npm run db:seed` (`drizzle-kit push --force && tsx src/db/seed.ts`) works with default `file:local.db` fallback even before copying `.env.example` to `.env`.

## M2 — Authentication & Centralized Authorization

- **Auth design:** Implemented `src/lib/auth.ts` with `scryptSync` + `timingSafeEqual` password verification and HMAC-SHA256 signed `httpOnly` session cookie (`ajaia_session`).
- **Centralized authz:** Consolidated all document permission checks into `src/lib/authz.ts` (`requireDocReadAccess`, `requireDocEditAccess`, `requireDocOwnerAccess`), returning `404` when a caller cannot read a document and `403` when a viewer attempts to edit or a non-owner attempts to share/delete.

## M3 & M4 — Core Editor, Autosave & Sharing

- **TipTap SSR fix:** Configured `useEditor({ immediatelyRender: false })` in `src/components/DocumentEditor.tsx` to prevent Next.js App Router hydration mismatches.
- **Autosave race & empty-title edge case:** Added `inFlightRef` + `pendingResaveRef` queue in `DocumentEditor` so rapid edits during an in-flight `PATCH` trigger one clean trailing save instead of dropping changes; normalized blank titles on blur/save to `"Untitled document"` while keeping strict `min(1)` Zod validation on the API.
- **Sharing UI & server enforcement:** Added `ShareModal` (invite by email, switch role between `viewer`/`editor`, revoke) and separated dashboard sections ("Owned by me" vs "Shared with me" with owner + role badges).

## M5 — File Upload Import (`.txt`, `.md`, `.docx`)

- **Pipeline:** Built `src/lib/import-service.ts` + `POST /api/docs/import` enforcing extension allowlist (`.txt`, `.md`, `.docx`), non-empty check, and `2 MB` size limit (`413` on oversize, `400` on invalid/corrupt files), converting via `marked` / `mammoth` and sanitizing with `sanitizeDocHtml`.

## M6 — Automated Tests & End-to-End Verification

- **Tests written:** Added `src/lib/auth.test.ts` (3 tests), `src/lib/authz.test.ts` (5 tests against an isolated in-memory libSQL DB), and `src/lib/import-service.test.ts` (5 tests including an in-memory PKZIP `.docx` fixture for `mammoth` and XSS stripping checks).
- **Verification:** `npx tsc --noEmit`, `npm run build`, `npm test` (13/13 passing), and live HTTP smoke checks against `next start` covering login, create/patch/persist, share to Bob (editor) & Carol (viewer), viewer `403`, stranger `404`, `.md` import, and `.pdf` rejection.

## M7 — Vercel Deployment Bug Caught & Fixed

- **Bug caught on live Vercel deploy:** `/login` and `/api/auth/login` worked, while `/` and `/api/docs` crashed with `500` at module load time on Vercel.
- **Root cause:** `sanitize-html@^2.15.0` resolved to `2.19.0`, which requires Node `>=22.12.0` (`require('htmlparser2')` on ESM `htmlparser2@12.0.0`), failing on Vercel's Node runtime (`ERR_REQUIRE_ESM`).
- **Fix & verification:** Pinned `sanitize-html` to `2.14.0` (`htmlparser2@^8.0.0`, CJS-compatible) and removed `"sanitize-html"` from `serverExternalPackages` in `next.config.ts`, then re-ran `npm test` and `npm run build` before pushing to trigger Vercel redeploy.
- **Live URL verification:** Verified `https://ajaia-docs-beastuserbots-projects.vercel.app/` with both live API smoke checks and a fresh-browser Playwright E2E walkthrough across Alice, Bob (editor), and Carol (viewer), confirming persistence across reload and server-side access control.
- **UX & offline resilience fixes:** Fixed `ShareModal` role `<select>` overflow with custom `ChevronDown` + responsive layout; added `TopProgressBar` and loading skeletons (`src/app/loading.tsx`, `src/app/docs/[id]/loading.tsx`); added `localStorage` draft buffering + `online` auto-sync + conflict banner in `DocumentEditor.tsx` so offline edits survive refresh and sync on reconnect.

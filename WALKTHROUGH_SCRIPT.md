# 3–5 Minute Walkthrough Script Outline

## 1. Setup & Main Flow (0:00 – 1:45)
- Show the 3-command local startup (`npm install`, `npm run db:seed`, `npm run dev`) or live URL.
- Open `/login`: highlight the seeded demo credentials (`alice@demo.com`, `bob@demo.com`, `carol@demo.com`) and sign in as Alice.
- Dashboard: point out **Owned by me** vs **Shared with me** and the import limits (`.txt, .md, .docx · Max 2 MB`).
- Click **New document**, rename the title, apply formatting (Heading 1, **bold**, *italic*, underline, bullet list), observe `Saving…` -> `Saved`, and hard-refresh to prove persistence.

## 2. File Import & Validation (1:45 – 2:30)
- Upload a `.md` file and a `.docx` file from the dashboard -> each becomes a new editable document with formatting preserved and HTML sanitized.
- Upload an unsupported `.pdf` file -> show the clear validation error.

## 3. Sharing & Server-Side Access Control (2:30 – 3:30)
- On Alice's document, open **Share**, invite `bob@demo.com` as **Editor** and `carol@demo.com` as **Viewer**.
- Switch to Bob: show the doc in **Shared with me** with `Owner: Alice Chen` and `Editor` badge; edit and save.
- Switch to Carol: show `Viewer` badge, read-only banner, disabled editing in UI, and note that `PATCH /api/docs/[id]` also enforces `403 Forbidden` server-side (while unshared users get `404`).

## 4. Architecture, Tradeoffs & How AI Helped (3:30 – 4:30)
- **What I cut:** Real-time multi-cursor CRDT sync and stretch features (export/version history) to protect core reliability, security, and tests within the 3.5h cap.
- **Key decisions:** Centralized authz module (`src/lib/authz.ts`), sanitized HTML storage via `sanitize-html` (serverless-safe XSS protection), and last-write-wins autosave with a trailing resave queue.
- **How AI helped:** Plan-first vertical slices, `docs/okf/` concept specs, fast API/UI scaffolding, and Vitest tests including in-memory libSQL authz checks and `.docx` parsing tests (`npm test`: 13/13 passing).

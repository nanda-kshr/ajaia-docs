# AI Workflow Summary

*(Built from [`AI_LOG.md`](./AI_LOG.md))*

## How We Worked with AI

1. **Plan-First Vertical Slices (`agent.md`):**
   Before writing code, we locked the stack, schema, API routes, and 7 time-boxed milestones with explicit cut priorities (never cut authz, persistence, upload, tests, deployment, or docs).

2. **Spec-Driven Context (`docs/okf/`):**
   We maintained Google OKF concept files (`architecture.md`, `auth-and-authz.md`, `documents-and-editor.md`, `sharing.md`, `file-import.md`) with YAML frontmatter so requirements and edge-case policies stayed consistent across backend and frontend changes.

3. **Where AI Sped Up Delivery:**
   - Rapidly scaffolded Drizzle schema, idempotent seeding, and typed Zod API route handlers.
   - Built TipTap editor + debounced autosave state machine (`Saving…` / `Saved` / `Error` + Retry) and Share modal UI in one cohesive pass.
   - Generated unit and service-level tests, including an in-memory PKZIP `.docx` builder to exercise `mammoth` without extra test dependencies.

4. **Engineering Judgment & Catching Edge Cases:**
   - **Vercel serverless compatibility:** Chose pure-JS `sanitize-html` over `@tiptap/html` + `jsdom` to avoid serverless DOM-polyfill issues while still blocking `<script>` and event-handler XSS.
   - **TipTap SSR hydration:** Enabled `immediatelyRender: false` to prevent App Router hydration warnings.
   - **Autosave race condition:** Added an in-flight queue (`pendingResaveRef`) so edits typed while a `PATCH` request is still pending trigger a follow-up save.
   - **Verification discipline:** Every milestone was verified by running `drizzle-kit push` + seed, `next build`, `vitest run` (13/13 tests), and live HTTP smoke tests against `next start`.

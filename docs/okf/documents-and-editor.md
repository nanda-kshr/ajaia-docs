---
title: Documents & Rich-Text Editor
concept: documents-and-editor
status: active
updated: 2026-12-19
---

# Documents & Rich-Text Editor

- **Editor:** TipTap (`StarterKit` + `Underline`) supporting bold, italic, underline, headings (H1–H3), bulleted lists, and numbered lists.
- **Persistence:** Document `content` is stored as strictly sanitized HTML (`p, h1, h2, h3, strong, em, u, ul, ol, li, br`).
- **Autosave:** Debounced save (~800ms) on title or body changes with visible indicator states: `Saving…`, `Saved`, and `Error` (with retry).
- **Read-only mode:** Viewers receive `editable: false` in TipTap and disabled title input, backed by server-side `403` enforcement.

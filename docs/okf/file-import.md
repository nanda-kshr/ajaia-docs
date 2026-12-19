---
title: File Upload Import
concept: file-import
status: active
updated: 2026-12-19
---

# File Upload Import

- **Supported types:** `.txt`, `.md`, `.docx`.
- **Size limit:** `2 MB` (`2 * 1024 * 1024` bytes).
- **Behavior:** Converts uploaded file server-side into sanitized HTML and creates a **new editable document** owned by the uploader.
- **Validation:** Unsupported extensions, empty files, corrupt `.docx` archives, or oversized files are rejected with clear `400` / `413` error messages in both UI and API.

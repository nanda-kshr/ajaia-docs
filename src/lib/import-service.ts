import path from "node:path";
import mammoth from "mammoth";
import { marked } from "marked";
import {
  ALLOWED_IMPORT_EXTENSIONS,
  MAX_TITLE_LENGTH,
  MAX_UPLOAD_BYTES,
} from "./constants";
import { ApiError } from "./http";
import { sanitizeDocHtml } from "./sanitize";

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function deriveTitleFromFilename(filename: string): string {
  const base = path.basename(filename, path.extname(filename)).trim();
  const title = base.length > 0 ? base : "Imported document";
  return title.slice(0, MAX_TITLE_LENGTH);
}

export function getValidatedImportExtension(
  filename: string,
): (typeof ALLOWED_IMPORT_EXTENSIONS)[number] {
  const ext = path.extname(filename).toLowerCase();
  if (
    !ALLOWED_IMPORT_EXTENSIONS.includes(
      ext as (typeof ALLOWED_IMPORT_EXTENSIONS)[number],
    )
  ) {
    throw new ApiError(
      400,
      `Unsupported file type "${ext || "unknown"}". Supported types: ${ALLOWED_IMPORT_EXTENSIONS.join(", ")}.`,
      "UNSUPPORTED_FILE_TYPE",
    );
  }
  return ext as (typeof ALLOWED_IMPORT_EXTENSIONS)[number];
}

export function convertTextToHtml(text: string): string {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return "<p></p>";

  const blocks = normalized.split(/\n{2,}/);
  const html = blocks
    .map((block) => {
      const lines = block.split("\n").map(escapeHtml).join("<br>");
      return `<p>${lines}</p>`;
    })
    .join("");

  return sanitizeDocHtml(html);
}

export async function convertUploadedFileToHtml(input: {
  filename: string;
  size: number;
  buffer: Buffer;
}): Promise<{ title: string; content: string }> {
  if (input.size <= 0 || input.buffer.byteLength <= 0) {
    throw new ApiError(400, "Uploaded file is empty", "EMPTY_FILE");
  }
  if (input.size > MAX_UPLOAD_BYTES || input.buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw new ApiError(
      413,
      "File exceeds the 2 MB maximum upload size limit",
      "FILE_TOO_LARGE",
    );
  }

  const ext = getValidatedImportExtension(input.filename);
  const title = deriveTitleFromFilename(input.filename);

  if (ext === ".txt") {
    const text = input.buffer.toString("utf8");
    return { title, content: convertTextToHtml(text) };
  }

  if (ext === ".md") {
    const markdown = input.buffer.toString("utf8");
    const rendered = marked.parse(markdown, {
      async: false,
      gfm: true,
      breaks: true,
    }) as string;
    return { title, content: sanitizeDocHtml(rendered) };
  }

  // .docx
  try {
    const result = await mammoth.convertToHtml({ buffer: input.buffer });
    return { title, content: sanitizeDocHtml(result.value) };
  } catch {
    throw new ApiError(
      400,
      "Could not parse .docx file. Please upload a valid .docx document.",
      "CORRUPT_DOCX",
    );
  }
}

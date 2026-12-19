"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ChangeEvent } from "react";
import {
  FilePlus2,
  FileText,
  Loader2,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { TopProgressBar } from "./TopProgressBar";
import type { DocListItem } from "@/lib/docs-service";
import {
  ALLOWED_IMPORT_EXTENSIONS,
  MAX_UPLOAD_BYTES,
} from "@/lib/constants";

interface DashboardClientProps {
  initialOwned: DocListItem[];
  initialShared: DocListItem[];
}

export function DashboardClient({
  initialOwned,
  initialShared,
}: DashboardClientProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [owned, setOwned] = useState<DocListItem[]>(initialOwned);
  const [shared] = useState<DocListItem[]>(initialShared);
  const [creating, setCreating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [openingDocId, setOpeningDocId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleCreateDoc() {
    setError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/docs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Untitled document" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Failed to create document");
        setCreating(false);
        return;
      }
      router.push(`/docs/${data.document.id}`);
    } catch {
      setError("Network error while creating document");
      setCreating(false);
    }
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError(null);

    const lower = file.name.toLowerCase();
    const validExt = ALLOWED_IMPORT_EXTENSIONS.some((ext) =>
      lower.endsWith(ext),
    );
    if (!validExt) {
      setError(
        `Unsupported file type. Please upload ${ALLOWED_IMPORT_EXTENSIONS.join(", ")} (max 2 MB).`,
      );
      return;
    }

    if (file.size === 0) {
      setError("Uploaded file is empty.");
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setError("File exceeds the 2 MB maximum upload size limit.");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/docs/import", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Failed to import file");
        setUploading(false);
        return;
      }
      router.push(`/docs/${data.document.id}`);
    } catch {
      setError("Network error while importing file");
      setUploading(false);
    }
  }

  async function handleDeleteDoc(docId: string, title: string) {
    if (!window.confirm(`Delete "${title}"? This cannot be undone.`)) {
      return;
    }
    setError(null);
    try {
      const res = await fetch(`/api/docs/${docId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Failed to delete document");
        return;
      }
      setOwned((prev) => prev.filter((d) => d.id !== docId));
    } catch {
      setError("Network error while deleting document");
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {(creating || uploading || openingDocId !== null) && <TopProgressBar />}
      {/* Action Bar */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Your Documents</h1>
          <p className="mt-1 text-xs text-slate-500">
            Import supported files:{" "}
            <span className="font-medium text-slate-700">
              .txt, .md, .docx
            </span>{" "}
            · Max size:{" "}
            <span className="font-medium text-slate-700">2 MB</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.docx"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Upload document file"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <Upload className="h-4 w-4" />
            <span>{uploading ? "Importing..." : "Import file"}</span>
          </button>

          <button
            type="button"
            onClick={handleCreateDoc}
            disabled={creating}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-60"
          >
            <FilePlus2 className="h-4 w-4" />
            <span>{creating ? "Creating..." : "New document"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Owned by me */}
      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Owned by me ({owned.length})
          </h2>
        </div>

        {owned.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            You haven&apos;t created any documents yet. Click{" "}
            <strong>New document</strong> or <strong>Import file</strong> to
            get started.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {owned.map((doc) => (
              <div
                key={doc.id}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-blue-300"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/docs/${doc.id}`}
                      onClick={() => setOpeningDocId(doc.id)}
                      className="flex items-start gap-2 text-base font-semibold text-slate-900 hover:text-blue-600"
                    >
                      {openingDocId === doc.id ? (
                        <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-blue-600" />
                      ) : (
                        <FileText className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                      )}
                      <span className="line-clamp-2">{doc.title}</span>
                    </Link>
                    <span className="shrink-0 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                      Owner
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <div className="flex items-center gap-2">
                    <span>
                      Updated {new Date(doc.updatedAt).toLocaleDateString()}
                    </span>
                    {(doc.shareCount ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-1 text-slate-600">
                        <Users className="h-3 w-3" />
                        {doc.shareCount}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteDoc(doc.id, doc.title)}
                    aria-label={`Delete ${doc.title}`}
                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Shared with me */}
      <section className="mt-10">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Shared with me ({shared.length})
          </h2>
        </div>

        {shared.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No documents have been shared with you yet.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shared.map((doc) => (
              <Link
                key={doc.id}
                href={`/docs/${doc.id}`}
                onClick={() => setOpeningDocId(doc.id)}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-blue-300"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 text-base font-semibold text-slate-900">
                      {openingDocId === doc.id ? (
                        <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-blue-600" />
                      ) : (
                        <FileText className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                      )}
                      <span className="line-clamp-2">{doc.title}</span>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${
                        doc.role === "editor"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-slate-300 bg-slate-100 text-slate-700"
                      }`}
                    >
                      {doc.role}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-600">
                    Owner: <span className="font-medium">{doc.ownerName}</span>{" "}
                    <span className="text-slate-400">({doc.ownerEmail})</span>
                  </p>
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  Updated {new Date(doc.updatedAt).toLocaleDateString()}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

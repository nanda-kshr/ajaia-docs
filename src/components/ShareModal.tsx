"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ChevronDown, Trash2, UserPlus, X } from "lucide-react";
import type { ShareRole } from "@/db/schema";

interface ShareEntry {
  userId: string;
  email: string;
  name: string;
  role: ShareRole;
  createdAt: number;
}

interface ShareModalProps {
  documentId: string;
  documentTitle: string;
  open: boolean;
  onClose: () => void;
}

export function ShareModal({
  documentId,
  documentTitle,
  open,
  onClose,
}: ShareModalProps) {
  const [shares, setShares] = useState<ShareEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShareRole>("viewer");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadShares = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/docs/${documentId}/shares`);
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Could not load shares");
        return;
      }
      setShares(data.shares ?? []);
    } catch {
      setError("Network error while loading collaborators");
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  useEffect(() => {
    if (open) {
      void loadShares();
    }
  }, [open, loadShares]);

  if (!open) return null;

  async function handleShareSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/docs/${documentId}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Could not share document");
        return;
      }
      setEmail("");
      await loadShares();
    } catch {
      setError("Network error while sharing document");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRoleChange(targetEmail: string, nextRole: ShareRole) {
    setError(null);
    try {
      const res = await fetch(`/api/docs/${documentId}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, role: nextRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Could not update role");
        return;
      }
      setShares((prev) =>
        prev.map((s) =>
          s.email === targetEmail ? { ...s, role: nextRole } : s,
        ),
      );
    } catch {
      setError("Network error while updating role");
    }
  }

  async function handleRevoke(userId: string) {
    setError(null);
    try {
      const res = await fetch(`/api/docs/${documentId}/shares/${userId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Could not revoke access");
        return;
      }
      setShares((prev) => prev.filter((s) => s.userId !== userId));
    } catch {
      setError("Network error while revoking access");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h2
              id="share-modal-title"
              className="break-words text-lg font-semibold text-slate-900"
            >
              Share &ldquo;{documentTitle}&rdquo;
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Invite seeded users (alice@demo.com, bob@demo.com, carol@demo.com)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleShareSubmit}
          className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center"
        >
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="teammate@demo.com"
            className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 sm:flex-1"
          />
          <div className="flex items-center gap-2 sm:shrink-0">
            <div className="relative flex-1 sm:flex-initial">
              <select
                aria-label="Permission role"
                value={role}
                onChange={(e) => setRole(e.target.value as ShareRole)}
                className="w-full appearance-none rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-8 text-sm text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                <option value="viewer">Viewer</option>
                <option value="editor">Editor</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" />
              <span>{submitting ? "Sharing..." : "Share"}</span>
            </button>
          </div>
        </form>

        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          <span>Quick fill:</span>
          {["alice@demo.com", "bob@demo.com", "carol@demo.com"].map((demoEmail) => (
            <button
              key={demoEmail}
              type="button"
              onClick={() => {
                setEmail(demoEmail);
                setError(null);
              }}
              className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-700 hover:border-blue-300 hover:bg-blue-50"
            >
              {demoEmail}
            </button>
          ))}
        </div>

        {error && (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            {error}
          </div>
        )}

        <div className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            People with access
          </h3>

          {loading ? (
            <p className="mt-3 text-sm text-slate-500">Loading collaborators...</p>
          ) : shares.length === 0 ? (
            <p className="mt-3 rounded-lg border border-dashed border-slate-200 py-4 text-center text-sm text-slate-500">
              Not shared with anyone yet.
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
              {shares.map((s) => (
                <li
                  key={s.userId}
                  className="flex items-center justify-between gap-3 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">
                      {s.name}
                    </p>
                    <p className="truncate text-xs text-slate-500">{s.email}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <div className="relative">
                      <select
                        aria-label={`Role for ${s.email}`}
                        value={s.role}
                        onChange={(e) =>
                          handleRoleChange(s.email, e.target.value as ShareRole)
                        }
                        className="appearance-none rounded-md border border-slate-300 bg-white py-1 pl-2.5 pr-7 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
                      >
                        <option value="viewer">Viewer</option>
                        <option value="editor">Editor</option>
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRevoke(s.userId)}
                      aria-label={`Revoke access for ${s.email}`}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import {
  AlertCircle,
  ArrowLeft,
  Bold,
  CheckCircle2,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Loader2,
  Lock,
  Share2,
  Underline as UnderlineIcon,
} from "lucide-react";
import type { EffectiveRole } from "@/lib/authz";
import { ShareModal } from "./ShareModal";

type SaveStatus = "saved" | "saving" | "error" | "readonly";

interface DocumentEditorProps {
  initialDoc: {
    id: string;
    title: string;
    content: string;
    updatedAt: number;
  };
  role: EffectiveRole;
  owner: {
    name: string;
    email: string;
  };
}

export function DocumentEditor({
  initialDoc,
  role,
  owner,
}: DocumentEditorProps) {
  const isViewer = role === "viewer";
  const isOwner = role === "owner";

  const [title, setTitle] = useState(initialDoc.title);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>(
    isViewer ? "readonly" : "saved",
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<number>(initialDoc.updatedAt);
  const [shareOpen, setShareOpen] = useState(false);

  const latestTitleRef = useRef(initialDoc.title);
  const latestContentRef = useRef(initialDoc.content);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightRef = useRef(false);
  const pendingResaveRef = useRef(false);

  const persistChanges = useCallback(async () => {
    if (isViewer) return;

    if (inFlightRef.current) {
      pendingResaveRef.current = true;
      return;
    }

    inFlightRef.current = true;
    setSaveStatus("saving");
    setSaveError(null);

    const payload = {
      title: latestTitleRef.current.trim() || "Untitled document",
      content: latestContentRef.current,
    };

    try {
      const res = await fetch(`/api/docs/${initialDoc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveStatus("error");
        setSaveError(data?.error?.message ?? "Failed to save changes");
        return;
      }
      setLastSavedAt(data?.document?.updatedAt ?? Date.now());
      setSaveStatus("saved");
    } catch {
      setSaveStatus("error");
      setSaveError("Network error while saving");
    } finally {
      inFlightRef.current = false;
      if (pendingResaveRef.current) {
        pendingResaveRef.current = false;
        void persistChanges();
      }
    }
  }, [initialDoc.id, isViewer]);

  const scheduleAutosave = useCallback(() => {
    if (isViewer) return;
    setSaveStatus("saving");
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      void persistChanges();
    }, 700);
  }, [isViewer, persistChanges]);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
    ],
    content: initialDoc.content,
    editable: !isViewer,
    immediatelyRender: false,
    onUpdate: ({ editor: activeEditor }) => {
      if (isViewer) return;
      latestContentRef.current = activeEditor.getHTML();
      scheduleAutosave();
    },
  });

  function handleTitleChange(nextTitle: string) {
    if (isViewer) return;
    setTitle(nextTitle);
    latestTitleRef.current = nextTitle;
    scheduleAutosave();
  }

  function handleTitleBlur() {
    if (isViewer) return;
    if (!title.trim()) {
      setTitle("Untitled document");
      latestTitleRef.current = "Untitled document";
      scheduleAutosave();
    }
  }

  const roleBadgeClass =
    role === "owner"
      ? "bg-blue-50 text-blue-700 border-blue-200"
      : role === "editor"
        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
        : "bg-slate-100 text-slate-700 border-slate-300";

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      {/* Top document bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Docs</span>
          </Link>

          <input
            type="text"
            aria-label="Document title"
            value={title}
            readOnly={isViewer}
            onChange={(e) => handleTitleChange(e.target.value)}
            onBlur={handleTitleBlur}
            maxLength={200}
            className={`min-w-0 flex-1 rounded-lg border px-3 py-1.5 text-lg font-semibold text-slate-900 focus:outline-none ${
              isViewer
                ? "cursor-default border-transparent bg-transparent"
                : "border-transparent bg-white hover:border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            }`}
          />
        </div>

        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${roleBadgeClass}`}
          >
            {role}
          </span>

          {/* Save status indicator */}
          {saveStatus === "saving" && (
            <span
              role="status"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600"
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
              <span>Saving…</span>
            </span>
          )}
          {saveStatus === "saved" && (
            <span
              role="status"
              title={`Last saved at ${new Date(lastSavedAt).toLocaleTimeString()}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Saved</span>
            </span>
          )}
          {saveStatus === "error" && (
            <div className="flex items-center gap-2">
              <span
                role="alert"
                className="inline-flex items-center gap-1 text-xs font-medium text-red-600"
              >
                <AlertCircle className="h-3.5 w-3.5" />
                <span>{saveError ?? "Error saving"}</span>
              </span>
              <button
                type="button"
                onClick={() => void persistChanges()}
                className="rounded border border-red-300 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 hover:bg-red-100"
              >
                Retry
              </button>
            </div>
          )}
          {saveStatus === "readonly" && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
              <Lock className="h-3.5 w-3.5" />
              <span>Read-only</span>
            </span>
          )}

          {isOwner && (
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-blue-700"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Share</span>
            </button>
          )}
        </div>
      </div>

      {/* Viewer notice */}
      {isViewer && (
        <div className="mb-4 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-100 px-4 py-2.5 text-xs text-slate-700">
          <span>
            You have <strong>Viewer</strong> access to this document (owned by{" "}
            {owner.name}). Editing is disabled.
          </span>
        </div>
      )}

      {/* Formatting Toolbar + Editor Surface */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {!isViewer && editor && (
          <div
            role="toolbar"
            aria-label="Formatting toolbar"
            className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-slate-50 px-3 py-2"
          >
            <ToolbarButton
              active={editor.isActive("bold")}
              onClick={() => editor.chain().focus().toggleBold().run()}
              label="Bold"
            >
              <Bold className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              active={editor.isActive("italic")}
              onClick={() => editor.chain().focus().toggleItalic().run()}
              label="Italic"
            >
              <Italic className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              active={editor.isActive("underline")}
              onClick={() => editor.chain().focus().toggleUnderline().run()}
              label="Underline"
            >
              <UnderlineIcon className="h-4 w-4" />
            </ToolbarButton>

            <span className="mx-1 h-5 w-px bg-slate-300" />

            <ToolbarButton
              active={editor.isActive("paragraph")}
              onClick={() => editor.chain().focus().setParagraph().run()}
              label="Normal text"
            >
              <span className="px-1 text-xs font-semibold">P</span>
            </ToolbarButton>
            <ToolbarButton
              active={editor.isActive("heading", { level: 1 })}
              onClick={() =>
                editor.chain().focus().toggleHeading({ level: 1 }).run()
              }
              label="Heading 1"
            >
              <Heading1 className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              active={editor.isActive("heading", { level: 2 })}
              onClick={() =>
                editor.chain().focus().toggleHeading({ level: 2 }).run()
              }
              label="Heading 2"
            >
              <Heading2 className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              active={editor.isActive("heading", { level: 3 })}
              onClick={() =>
                editor.chain().focus().toggleHeading({ level: 3 }).run()
              }
              label="Heading 3"
            >
              <Heading3 className="h-4 w-4" />
            </ToolbarButton>

            <span className="mx-1 h-5 w-px bg-slate-300" />

            <ToolbarButton
              active={editor.isActive("bulletList")}
              onClick={() => editor.chain().focus().toggleBulletList().run()}
              label="Bulleted list"
            >
              <List className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              active={editor.isActive("orderedList")}
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
              label="Numbered list"
            >
              <ListOrdered className="h-4 w-4" />
            </ToolbarButton>
          </div>
        )}

        <div className="tiptap-editor px-8 py-6 sm:px-12 sm:py-8">
          {editor ? (
            <EditorContent editor={editor} />
          ) : (
            <div className="space-y-3 py-2" aria-label="Loading editor">
              <div className="h-6 w-1/2 animate-pulse rounded bg-slate-100" />
              <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
              <div className="h-4 w-4/5 animate-pulse rounded bg-slate-100" />
            </div>
          )}
        </div>
      </div>

      {isOwner && (
        <ShareModal
          documentId={initialDoc.id}
          documentTitle={title}
          open={shareOpen}
          onClose={() => setShareOpen(false)}
        />
      )}
    </div>
  );
}

function ToolbarButton({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`inline-flex h-8 min-w-8 items-center justify-center rounded-md px-1.5 text-sm transition ${
        active
          ? "bg-blue-100 text-blue-700"
          : "text-slate-700 hover:bg-slate-200/70"
      }`}
    >
      {children}
    </button>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { getCurrentSession } from "@/lib/auth";
import { getDocumentForUser } from "@/lib/docs-service";
import { ApiError } from "@/lib/http";
import { AppHeader } from "@/components/AppHeader";
import { DocumentEditor } from "@/components/DocumentEditor";

export const dynamic = "force-dynamic";

export default async function DocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/login");
  }

  const { id } = await params;
  let docData: Awaited<ReturnType<typeof getDocumentForUser>> | null = null;

  try {
    docData = await getDocumentForUser(db, session.userId, id);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      docData = null;
    } else {
      throw err;
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader user={{ name: session.name, email: session.email }} />
      <main>
        {docData ? (
          <DocumentEditor
            initialDoc={{
              id: docData.document.id,
              title: docData.document.title,
              content: docData.document.content,
              updatedAt: docData.document.updatedAt,
            }}
            role={docData.role}
            owner={{
              name: docData.owner.name,
              email: docData.owner.email,
            }}
          />
        ) : (
          <div className="mx-auto max-w-lg px-4 py-16 text-center">
            <h1 className="text-xl font-bold text-slate-900">
              Document not found
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              This document does not exist or you do not have permission to view
              it.
            </p>
            <Link
              href="/"
              className="mt-6 inline-block rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Back to dashboard
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}

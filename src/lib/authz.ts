import { and, eq } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import { documents, documentShares, type Document, type ShareRole } from "@/db/schema";
import { ApiError } from "./http";

export type EffectiveRole = "owner" | ShareRole;

export interface DocumentAccess {
  document: Document;
  role: EffectiveRole;
}

export async function resolveDocumentAccess(
  database: AppDatabase,
  userId: string,
  documentId: string,
): Promise<DocumentAccess | null> {
  const [doc] = await database
    .select()
    .from(documents)
    .where(eq(documents.id, documentId))
    .limit(1);

  if (!doc) {
    return null;
  }

  if (doc.ownerId === userId) {
    return { document: doc, role: "owner" };
  }

  const [share] = await database
    .select()
    .from(documentShares)
    .where(
      and(
        eq(documentShares.documentId, documentId),
        eq(documentShares.userId, userId),
      ),
    )
    .limit(1);

  if (!share) {
    return null;
  }

  return { document: doc, role: share.role };
}

/**
 * Single authorization gateway for all document reads and writes.
 * Returns 404 (not 403) if the document does not exist or the user has no access.
 */
export async function requireDocReadAccess(
  database: AppDatabase,
  userId: string,
  documentId: string,
): Promise<DocumentAccess> {
  const access = await resolveDocumentAccess(database, userId, documentId);
  if (!access) {
    throw new ApiError(404, "Document not found", "NOT_FOUND");
  }
  return access;
}

export async function requireDocEditAccess(
  database: AppDatabase,
  userId: string,
  documentId: string,
): Promise<DocumentAccess> {
  const access = await requireDocReadAccess(database, userId, documentId);
  if (access.role === "viewer") {
    throw new ApiError(
      403,
      "Viewers cannot modify this document",
      "FORBIDDEN",
    );
  }
  return access;
}

export async function requireDocOwnerAccess(
  database: AppDatabase,
  userId: string,
  documentId: string,
): Promise<DocumentAccess> {
  const access = await requireDocReadAccess(database, userId, documentId);
  if (access.role !== "owner") {
    throw new ApiError(
      403,
      "Only the document owner can perform this action",
      "FORBIDDEN",
    );
  }
  return access;
}

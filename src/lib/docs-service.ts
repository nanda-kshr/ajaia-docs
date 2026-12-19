import { randomUUID } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import {
  documents,
  documentShares,
  users,
  type ShareRole,
} from "@/db/schema";
import {
  requireDocEditAccess,
  requireDocOwnerAccess,
  requireDocReadAccess,
  type EffectiveRole,
} from "./authz";
import { ApiError } from "./http";
import { sanitizeDocHtml } from "./sanitize";

export interface DocListItem {
  id: string;
  title: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  role: EffectiveRole;
  createdAt: number;
  updatedAt: number;
  shareCount?: number;
}

export interface ShareItem {
  userId: string;
  email: string;
  name: string;
  role: ShareRole;
  createdAt: number;
}

export async function listUserDocuments(
  database: AppDatabase,
  userId: string,
): Promise<{ owned: DocListItem[]; shared: DocListItem[] }> {
  const ownedRows = await database
    .select({
      id: documents.id,
      title: documents.title,
      ownerId: documents.ownerId,
      ownerName: users.name,
      ownerEmail: users.email,
      createdAt: documents.createdAt,
      updatedAt: documents.updatedAt,
      shareCount: sql<number>`(select count(*) from document_shares where document_shares.document_id = ${documents.id})`,
    })
    .from(documents)
    .innerJoin(users, eq(documents.ownerId, users.id))
    .where(eq(documents.ownerId, userId))
    .orderBy(desc(documents.updatedAt));

  const sharedRows = await database
    .select({
      id: documents.id,
      title: documents.title,
      ownerId: documents.ownerId,
      ownerName: users.name,
      ownerEmail: users.email,
      role: documentShares.role,
      createdAt: documents.createdAt,
      updatedAt: documents.updatedAt,
    })
    .from(documentShares)
    .innerJoin(documents, eq(documentShares.documentId, documents.id))
    .innerJoin(users, eq(documents.ownerId, users.id))
    .where(eq(documentShares.userId, userId))
    .orderBy(desc(documents.updatedAt));

  return {
    owned: ownedRows.map((row) => ({
      ...row,
      role: "owner" as const,
      shareCount: Number(row.shareCount ?? 0),
    })),
    shared: sharedRows.map((row) => ({
      ...row,
      role: row.role,
    })),
  };
}

export async function createDocument(
  database: AppDatabase,
  userId: string,
  input: { title?: string; content?: string },
) {
  const now = Date.now();
  const title = input.title?.trim() || "Untitled document";
  const content = sanitizeDocHtml(input.content ?? "<p></p>");
  const id = randomUUID();

  const [created] = await database
    .insert(documents)
    .values({
      id,
      title,
      content,
      ownerId: userId,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  return created;
}

export async function getDocumentForUser(
  database: AppDatabase,
  userId: string,
  docId: string,
) {
  const { document, role } = await requireDocReadAccess(
    database,
    userId,
    docId,
  );

  const [owner] = await database
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
    })
    .from(users)
    .where(eq(users.id, document.ownerId))
    .limit(1);

  return {
    document,
    role,
    owner: owner ?? {
      id: document.ownerId,
      name: "Unknown",
      email: "",
    },
  };
}

export async function updateDocument(
  database: AppDatabase,
  userId: string,
  docId: string,
  patch: { title?: string; content?: string },
) {
  const { document, role } = await requireDocEditAccess(
    database,
    userId,
    docId,
  );

  const nextTitle =
    patch.title !== undefined ? patch.title.trim() : document.title;
  const nextContent =
    patch.content !== undefined
      ? sanitizeDocHtml(patch.content)
      : document.content;
  const now = Date.now();

  const [updated] = await database
    .update(documents)
    .set({
      title: nextTitle,
      content: nextContent,
      updatedAt: now,
    })
    .where(eq(documents.id, docId))
    .returning();

  return { document: updated, role };
}

export async function deleteDocument(
  database: AppDatabase,
  userId: string,
  docId: string,
) {
  await requireDocOwnerAccess(database, userId, docId);
  await database.delete(documents).where(eq(documents.id, docId));
}

export async function listDocumentShares(
  database: AppDatabase,
  userId: string,
  docId: string,
): Promise<ShareItem[]> {
  await requireDocOwnerAccess(database, userId, docId);

  const rows = await database
    .select({
      userId: users.id,
      email: users.email,
      name: users.name,
      role: documentShares.role,
      createdAt: documentShares.createdAt,
    })
    .from(documentShares)
    .innerJoin(users, eq(documentShares.userId, users.id))
    .where(eq(documentShares.documentId, docId))
    .orderBy(documentShares.createdAt);

  return rows;
}

export async function upsertDocumentShare(
  database: AppDatabase,
  ownerId: string,
  docId: string,
  input: { email: string; role: ShareRole },
): Promise<ShareItem> {
  const { document } = await requireDocOwnerAccess(database, ownerId, docId);

  const normalizedEmail = input.email.trim().toLowerCase();
  const [targetUser] = await database
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
    })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (!targetUser) {
    throw new ApiError(
      404,
      `No user found with email ${normalizedEmail}`,
      "USER_NOT_FOUND",
    );
  }

  if (targetUser.id === document.ownerId) {
    throw new ApiError(
      400,
      "Document owner already has full access",
      "CANNOT_SHARE_WITH_OWNER",
    );
  }

  const now = Date.now();
  await database
    .insert(documentShares)
    .values({
      id: randomUUID(),
      documentId: docId,
      userId: targetUser.id,
      role: input.role,
      createdAt: now,
    })
    .onConflictDoUpdate({
      target: [documentShares.documentId, documentShares.userId],
      set: { role: input.role },
    });

  return {
    userId: targetUser.id,
    email: targetUser.email,
    name: targetUser.name,
    role: input.role,
    createdAt: now,
  };
}

export async function revokeDocumentShare(
  database: AppDatabase,
  ownerId: string,
  docId: string,
  targetUserId: string,
) {
  await requireDocOwnerAccess(database, ownerId, docId);

  const deleted = await database
    .delete(documentShares)
    .where(
      and(
        eq(documentShares.documentId, docId),
        eq(documentShares.userId, targetUserId),
      ),
    )
    .returning({ id: documentShares.id });

  if (deleted.length === 0) {
    throw new ApiError(404, "Share entry not found", "SHARE_NOT_FOUND");
  }
}

import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { beforeEach, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import type { AppDatabase } from "@/db";
import {
  requireDocEditAccess,
  requireDocOwnerAccess,
  requireDocReadAccess,
} from "./authz";
import {
  createDocument,
  deleteDocument,
  listUserDocuments,
  revokeDocumentShare,
  updateDocument,
  upsertDocumentShare,
} from "./docs-service";
import { ApiError } from "./http";

async function setupTestDb(): Promise<AppDatabase> {
  const client = createClient({ url: ":memory:" });
  await client.execute("PRAGMA foreign_keys = ON;");
  await client.execute(`
    CREATE TABLE users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
  `);
  await client.execute(`
    CREATE TABLE documents (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '<p></p>',
      owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);
  await client.execute(`
    CREATE TABLE document_shares (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
  `);
  await client.execute(`
    CREATE UNIQUE INDEX document_shares_doc_user_idx
    ON document_shares(document_id, user_id);
  `);

  const testDb = drizzle(client, { schema });
  const now = Date.now();
  await testDb.insert(schema.users).values([
    {
      id: "user-alice",
      email: "alice@demo.com",
      name: "Alice Chen",
      passwordHash: "hash",
      createdAt: now,
    },
    {
      id: "user-bob",
      email: "bob@demo.com",
      name: "Bob Rivera",
      passwordHash: "hash",
      createdAt: now,
    },
    {
      id: "user-carol",
      email: "carol@demo.com",
      name: "Carol Patel",
      passwordHash: "hash",
      createdAt: now,
    },
    {
      id: "user-dave",
      email: "dave@demo.com",
      name: "Dave Outsider",
      passwordHash: "hash",
      createdAt: now,
    },
  ]);

  return testDb;
}

describe("authorization and sharing access control", () => {
  let testDb: AppDatabase;
  let docId: string;

  beforeEach(async () => {
    testDb = await setupTestDb();
    const doc = await createDocument(testDb, "user-alice", {
      title: "Project Spec",
      content: "<p>Initial draft</p>",
    });
    docId = doc.id;
    await upsertDocumentShare(testDb, "user-alice", docId, {
      email: "bob@demo.com",
      role: "editor",
    });
    await upsertDocumentShare(testDb, "user-alice", docId, {
      email: "carol@demo.com",
      role: "viewer",
    });
  });

  it("enforces owner, editor, viewer, and stranger read/edit/owner rules", async () => {
    // Read access
    expect((await requireDocReadAccess(testDb, "user-alice", docId)).role).toBe(
      "owner",
    );
    expect((await requireDocReadAccess(testDb, "user-bob", docId)).role).toBe(
      "editor",
    );
    expect((await requireDocReadAccess(testDb, "user-carol", docId)).role).toBe(
      "viewer",
    );

    // Stranger receives 404 (not 403) so resource existence is not leaked
    await expect(
      requireDocReadAccess(testDb, "user-dave", docId),
    ).rejects.toMatchObject({ status: 404 });

    // Edit access: owner & editor allowed, viewer gets 403, stranger gets 404
    await expect(
      requireDocEditAccess(testDb, "user-alice", docId),
    ).resolves.toMatchObject({ role: "owner" });
    await expect(
      requireDocEditAccess(testDb, "user-bob", docId),
    ).resolves.toMatchObject({ role: "editor" });
    await expect(
      requireDocEditAccess(testDb, "user-carol", docId),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      requireDocEditAccess(testDb, "user-dave", docId),
    ).rejects.toMatchObject({ status: 404 });

    // Owner-only access: editor & viewer get 403
    await expect(
      requireDocOwnerAccess(testDb, "user-bob", docId),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      requireDocOwnerAccess(testDb, "user-carol", docId),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("blocks viewer writes and non-owner shares/deletes at the service layer", async () => {
    await expect(
      updateDocument(testDb, "user-carol", docId, { title: "Hacked" }),
    ).rejects.toBeInstanceOf(ApiError);

    await expect(
      updateDocument(testDb, "user-carol", docId, { title: "Hacked" }),
    ).rejects.toMatchObject({ status: 403 });

    await expect(
      upsertDocumentShare(testDb, "user-bob", docId, {
        email: "dave@demo.com",
        role: "viewer",
      }),
    ).rejects.toMatchObject({ status: 403 });

    await expect(
      deleteDocument(testDb, "user-bob", docId),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("sanitizes XSS payloads on document updates and allows editor edits", async () => {
    const updated = await updateDocument(testDb, "user-bob", docId, {
      title: "  Updated Spec  ",
      content:
        '<h1>Title</h1><p onclick="alert(1)">Hello</p><script>alert("xss")</script>',
    });

    expect(updated.document.title).toBe("Updated Spec");
    expect(updated.document.content).toBe("<h1>Title</h1><p>Hello</p>");
    expect(updated.document.content).not.toContain("<script>");
    expect(updated.document.content).not.toContain("onclick");
  });

  it("lists owned vs shared documents separately and enforces share revocation", async () => {
    const aliceList = await listUserDocuments(testDb, "user-alice");
    expect(aliceList.owned).toHaveLength(1);
    expect(aliceList.shared).toHaveLength(0);
    expect(aliceList.owned[0]?.shareCount).toBe(2);

    const carolList = await listUserDocuments(testDb, "user-carol");
    expect(carolList.owned).toHaveLength(0);
    expect(carolList.shared).toHaveLength(1);
    expect(carolList.shared[0]?.role).toBe("viewer");
    expect(carolList.shared[0]?.ownerEmail).toBe("alice@demo.com");

    await revokeDocumentShare(testDb, "user-alice", docId, "user-carol");

    await expect(
      requireDocReadAccess(testDb, "user-carol", docId),
    ).rejects.toMatchObject({ status: 404 });

    const carolAfter = await listUserDocuments(testDb, "user-carol");
    expect(carolAfter.shared).toHaveLength(0);
  });

  it("rejects sharing with unknown user or document owner", async () => {
    await expect(
      upsertDocumentShare(testDb, "user-alice", docId, {
        email: "nobody@demo.com",
        role: "viewer",
      }),
    ).rejects.toMatchObject({ status: 404 });

    await expect(
      upsertDocumentShare(testDb, "user-alice", docId, {
        email: "alice@demo.com",
        role: "editor",
      }),
    ).rejects.toMatchObject({ status: 400 });
  });
});

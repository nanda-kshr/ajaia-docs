import { randomBytes, scryptSync } from "node:crypto";
import { count } from "drizzle-orm";
import { db } from "./index";
import { documents, documentShares, users } from "./schema";
import { DEMO_PASSWORD, DEMO_USERS } from "../lib/constants";

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

async function seed() {
  const now = Date.now();
  const passwordHash = hashPassword(DEMO_PASSWORD);

  for (const u of DEMO_USERS) {
    await db
      .insert(users)
      .values({
        id: u.id,
        email: u.email,
        name: u.name,
        passwordHash,
        createdAt: now,
      })
      .onConflictDoUpdate({
        target: users.id,
        set: {
          email: u.email,
          name: u.name,
          passwordHash,
        },
      });
  }

  const [{ value: existingDocCount }] = await db
    .select({ value: count() })
    .from(documents);

  if (existingDocCount === 0) {
    await db.insert(documents).values([
      {
        id: "doc-welcome",
        title: "Welcome to Ajaia Docs",
        content:
          "<h1>Welcome to Ajaia Docs</h1><p>This is a lightweight collaborative document editor. You can <strong>bold</strong>, <em>italicize</em>, <u>underline</u>, add headings, and organize ideas with lists:</p><ul><li><p>Create, rename, and autosave documents</p></li><li><p>Share with teammates as <strong>Editor</strong> or <strong>Viewer</strong></p></li><li><p>Import <code>.txt</code>, <code>.md</code>, or <code>.docx</code> files into editable docs</p></li></ul>",
        ownerId: "user-alice",
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "doc-roadmap",
        title: "Q4 Product Notes",
        content:
          "<h2>Q4 Priorities</h2><ol><li><p>Launch collaborative editor MVP</p></li><li><p>Verify role-based sharing permissions</p></li><li><p>Collect team feedback</p></li></ol>",
        ownerId: "user-alice",
        createdAt: now - 60_000,
        updatedAt: now - 60_000,
      },
    ]);

    await db.insert(documentShares).values([
      {
        id: "share-welcome-bob",
        documentId: "doc-welcome",
        userId: "user-bob",
        role: "editor",
        createdAt: now,
      },
      {
        id: "share-welcome-carol",
        documentId: "doc-welcome",
        userId: "user-carol",
        role: "viewer",
        createdAt: now,
      },
    ]);
  }

  console.log("Seeded 3 demo users and initial sample documents.");
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});

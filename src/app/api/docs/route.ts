import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import { MAX_CONTENT_LENGTH, MAX_TITLE_LENGTH } from "@/lib/constants";
import { createDocument, listUserDocuments } from "@/lib/docs-service";
import { handleRouteError } from "@/lib/http";

const createDocSchema = z
  .object({
    title: z
      .string()
      .trim()
      .max(MAX_TITLE_LENGTH, `Title must be at most ${MAX_TITLE_LENGTH} chars`)
      .optional(),
    content: z
      .string()
      .max(MAX_CONTENT_LENGTH, "Document content exceeds size limit")
      .optional(),
  })
  .optional();

export async function GET() {
  try {
    const session = await requireSession();
    const docs = await listUserDocuments(db, session.userId);
    return NextResponse.json(docs);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const rawBody = await req.json().catch(() => ({}));
    const parsed = createDocSchema.parse(rawBody) ?? {};
    const doc = await createDocument(db, session.userId, parsed);
    return NextResponse.json({ document: doc }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}

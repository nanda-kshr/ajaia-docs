import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import { MAX_CONTENT_LENGTH, MAX_TITLE_LENGTH } from "@/lib/constants";
import {
  deleteDocument,
  getDocumentForUser,
  updateDocument,
} from "@/lib/docs-service";
import { ApiError, handleRouteError } from "@/lib/http";

const updateDocSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Document title cannot be empty")
      .max(MAX_TITLE_LENGTH, `Title must be at most ${MAX_TITLE_LENGTH} chars`)
      .optional(),
    content: z
      .string()
      .max(MAX_CONTENT_LENGTH, "Document content exceeds size limit")
      .optional(),
  })
  .refine((data) => data.title !== undefined || data.content !== undefined, {
    message: "At least one of title or content must be provided",
  });

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: Request, context: RouteContext) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const result = await getDocumentForUser(db, session.userId, id);
    return NextResponse.json(result);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(req: Request, context: RouteContext) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const rawBody = await req.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      throw new ApiError(400, "Invalid JSON payload", "INVALID_JSON");
    }
    const parsed = updateDocSchema.parse(rawBody);
    const result = await updateDocument(db, session.userId, id, parsed);
    return NextResponse.json(result);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(_req: Request, context: RouteContext) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    await deleteDocument(db, session.userId, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}

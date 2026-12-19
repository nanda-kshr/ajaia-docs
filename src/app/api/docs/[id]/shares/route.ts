import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { SHARE_ROLES } from "@/db/schema";
import { requireSession } from "@/lib/auth";
import {
  listDocumentShares,
  upsertDocumentShare,
} from "@/lib/docs-service";
import { ApiError, handleRouteError } from "@/lib/http";

const shareSchema = z.object({
  email: z.string().trim().email("Valid user email is required").toLowerCase(),
  role: z.enum(SHARE_ROLES, {
    errorMap: () => ({ message: "Role must be 'viewer' or 'editor'" }),
  }),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: Request, context: RouteContext) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const shares = await listDocumentShares(db, session.userId, id);
    return NextResponse.json({ shares });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: Request, context: RouteContext) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const rawBody = await req.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      throw new ApiError(400, "Invalid JSON payload", "INVALID_JSON");
    }
    const parsed = shareSchema.parse(rawBody);
    const share = await upsertDocumentShare(db, session.userId, id, parsed);
    return NextResponse.json({ share }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}

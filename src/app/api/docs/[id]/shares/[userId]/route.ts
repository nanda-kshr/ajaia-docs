import { NextResponse } from "next/server";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import { revokeDocumentShare } from "@/lib/docs-service";
import { handleRouteError } from "@/lib/http";

type RouteContext = { params: Promise<{ id: string; userId: string }> };

export async function DELETE(_req: Request, context: RouteContext) {
  try {
    const session = await requireSession();
    const { id, userId } = await context.params;
    await revokeDocumentShare(db, session.userId, id, userId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}

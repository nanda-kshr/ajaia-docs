import { NextResponse } from "next/server";
import { db } from "@/db";
import { requireSession } from "@/lib/auth";
import { MAX_UPLOAD_BYTES } from "@/lib/constants";
import { createDocument } from "@/lib/docs-service";
import { ApiError, handleRouteError } from "@/lib/http";
import { convertUploadedFileToHtml } from "@/lib/import-service";

export async function POST(req: Request) {
  try {
    const session = await requireSession();

    const formData = await req.formData().catch(() => null);
    if (!formData) {
      throw new ApiError(
        400,
        "Expected multipart/form-data upload",
        "INVALID_FORM_DATA",
      );
    }

    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new ApiError(400, "No file provided", "MISSING_FILE");
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      throw new ApiError(
        413,
        "File exceeds the 2 MB maximum upload size limit",
        "FILE_TOO_LARGE",
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { title, content } = await convertUploadedFileToHtml({
      filename: file.name,
      size: file.size,
      buffer,
    });

    const document = await createDocument(db, session.userId, {
      title,
      content,
    });

    return NextResponse.json({ document }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}

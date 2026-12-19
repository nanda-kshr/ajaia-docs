import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  sessionCookieOptions,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { ApiError, handleRouteError } from "@/lib/http";

const loginSchema = z.object({
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = loginSchema.parse(body);

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, parsed.email))
      .limit(1);

    if (!user || !verifyPassword(parsed.password, user.passwordHash)) {
      throw new ApiError(401, "Invalid email or password", "INVALID_CREDENTIALS");
    }

    const token = signSessionToken({
      id: user.id,
      email: user.email,
      name: user.name,
    });

    const res = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
    });
    res.cookies.set({
      ...sessionCookieOptions(),
      value: token,
    });
    return res;
  } catch (err) {
    return handleRouteError(err);
  }
}

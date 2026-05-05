import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { attachTokenCookie, hashPassword, signToken } from "@/lib/auth";
import { getDb, initDb } from "@/lib/db";
import { users } from "@/lib/schema";

export async function POST(request) {
  try {
    await initDb();

    const body = await request.json();
    const name = body.name?.trim();
    const email = body.email?.trim().toLowerCase();
    const password = body.password;
    const role = body.role === "ADMIN" ? "ADMIN" : "MEMBER";

    if (!name || !email || !password || password.length < 6) {
      return NextResponse.json(
        { error: "Name, email, and password are required" },
        { status: 400 }
      );
    }

    const db = getDb();
    const existingUser = await db.query.users.findFirst({
      where: eq(users.email, email),
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "User already exists" },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const [createdUser] = await db
      .insert(users)
      .values({ name, email, passwordHash, role })
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
      });

    const token = signToken(createdUser);
    const response = NextResponse.json(
      { token, user: createdUser },
      { status: 201 }
    );

    return attachTokenCookie(response, token);
  } catch (error) {
    return NextResponse.json(
      { error: error.message || "Signup failed" },
      { status: 500 }
    );
  }
}

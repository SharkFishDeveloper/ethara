import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";



import { attachTokenCookie, signToken, verifyPassword } from "../../../../lib/auth";
import { users } from "../../../../lib/schema"
import { getDb, initDb } from "../../../../lib/db";

export async function POST(request) {
  try {
    await initDb();

    const body = await request.json();
    const email = body.email?.trim().toLowerCase();
    const password = body.password;

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 }
      );
    }

    const db = getDb();
    const existingUser = await db.query.users.findFirst({
      where: eq(users.email, email),
    });

    if (!existingUser) {
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 }
      );
    }

    const validPassword = await verifyPassword(
      password,
      existingUser.passwordHash
    );

    if (!validPassword) {
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 }
      );
    }

    const user = {
      id: existingUser.id,
      name: existingUser.name,
      email: existingUser.email,
      role: existingUser.role,
    };
    const token = signToken(user);
    const response = NextResponse.json({ token, user });

    return attachTokenCookie(response, token);
  } catch (error) {
    return NextResponse.json(
      { error: error.message || "Login failed" },
      { status: 500 }
    );
  }
}

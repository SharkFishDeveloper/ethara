import { asc } from "drizzle-orm";
import { NextResponse } from "next/server";

import { requireAuth } from "@/lib/auth";
import { getDb, initDb } from "@/lib/db";
import { users } from "@/lib/schema";

export async function GET(request) {
  try {
    await initDb();

    const auth = await requireAuth(request);
    if (auth.error) return auth.error;

    const db = getDb();
    const allUsers = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
      })
      .from(users)
      .orderBy(asc(users.name));

    return NextResponse.json({ users: allUsers });
  } catch (error) {
    return NextResponse.json(
      { error: error.message || "Failed to load users" },
      { status: 500 }
    );
  }
}

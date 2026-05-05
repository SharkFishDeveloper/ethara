import { asc } from "drizzle-orm";
import { NextResponse } from "next/server";

import { requireAuth } from "@/lib/auth";
import { getDb, initDb } from "@/lib/db";
import { projects } from "@/lib/schema";

export async function GET(request) {
  try {
    await initDb();

    const auth = await requireAuth(request);
    if (auth.error) return auth.error;

    const db = getDb();
    const allProjects = await db
      .select({
        id: projects.id,
        name: projects.name,
        description: projects.description,
        ownerId: projects.ownerId,
        createdAt: projects.createdAt,
      })
      .from(projects)
      .orderBy(asc(projects.name));

    return NextResponse.json({ projects: allProjects });
  } catch (error) {
    return NextResponse.json(
      { error: error.message || "Failed to load projects" },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    await initDb();

    const auth = await requireAuth(request, { roles: ["ADMIN"] });
    if (auth.error) return auth.error;

    const body = await request.json();
    const name = body.name?.trim();
    const description = body.description?.trim() || "";

    if (!name) {
      return NextResponse.json(
        { error: "Project name is required" },
        { status: 400 }
      );
    }

    const db = getDb();
    const [project] = await db
      .insert(projects)
      .values({
        name,
        description,
        ownerId: auth.user.id,
      })
      .returning();

    return NextResponse.json({ project }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error.message || "Failed to create project" },
      { status: 500 }
    );
  }
}

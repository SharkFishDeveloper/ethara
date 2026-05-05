import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { requireAuth } from "@/lib/auth";
import { getDb, initDb } from "@/lib/db";
import { projects, tasks, users } from "@/lib/schema";

export async function GET(request) {
  try {
    await initDb();

    const auth = await requireAuth(request);
    if (auth.error) return auth.error;

    const db = getDb();
    const taskRows = await db
      .select({
        id: tasks.id,
        title: tasks.title,
        description: tasks.description,
        status: tasks.status,
        dueDate: tasks.dueDate,
        projectId: tasks.projectId,
        assigneeId: tasks.assigneeId,
        projectName: projects.name,
        assigneeName: users.name,
      })
      .from(tasks)
      .leftJoin(projects, eq(tasks.projectId, projects.id))
      .leftJoin(users, eq(tasks.assigneeId, users.id))
      .orderBy(asc(tasks.createdAt));

    return NextResponse.json({ tasks: taskRows });
  } catch (error) {
    return NextResponse.json(
      { error: error.message || "Failed to load tasks" },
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
    const title = body.title?.trim();
    const description = body.description?.trim() || "";
    const projectId = Number(body.projectId);
    const assigneeId = Number(body.assigneeId);
    const dueDate = body.dueDate ? new Date(body.dueDate) : null;

    if (!title || !projectId || !assigneeId) {
      return NextResponse.json(
        { error: "Title, project, and assignee are required" },
        { status: 400 }
      );
    }

    const db = getDb();
    const project = await db.query.projects.findFirst({
      where: eq(projects.id, projectId),
    });
    const assignee = await db.query.users.findFirst({
      where: eq(users.id, assigneeId),
    });

    if (!project || !assignee) {
      return NextResponse.json(
        { error: "Project or assignee not found" },
        { status: 404 }
      );
    }

    const [task] = await db
      .insert(tasks)
      .values({
        title,
        description,
        projectId,
        assigneeId,
        createdById: auth.user.id,
        dueDate:
          dueDate && !Number.isNaN(dueDate.getTime()) ? dueDate : null,
      })
      .returning();

    return NextResponse.json({ task }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error.message || "Failed to create task" },
      { status: 500 }
    );
  }
}

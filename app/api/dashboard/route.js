import { and, asc, eq, lt, ne } from "drizzle-orm";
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
    const taskFilter =
      auth.user.role === "ADMIN"
        ? undefined
        : eq(tasks.assigneeId, Number(auth.user.id));
    const overdueFilterBase =
      auth.user.role === "ADMIN"
        ? ne(tasks.status, "DONE")
        : and(eq(tasks.assigneeId, Number(auth.user.id)), ne(tasks.status, "DONE"));

    const [taskRows, overdueRows] = await Promise.all([
      db
        .select({
          id: tasks.id,
          title: tasks.title,
          description: tasks.description,
          status: tasks.status,
          dueDate: tasks.dueDate,
          assigneeId: tasks.assigneeId,
          projectId: tasks.projectId,
          projectName: projects.name,
          assigneeName: users.name,
        })
        .from(tasks)
        .leftJoin(projects, eq(tasks.projectId, projects.id))
        .leftJoin(users, eq(tasks.assigneeId, users.id))
        .where(taskFilter)
        .orderBy(asc(tasks.createdAt)),
      db
        .select({ id: tasks.id })
        .from(tasks)
        .where(and(overdueFilterBase, lt(tasks.dueDate, new Date()))),
    ]);

    return NextResponse.json({
      overdue: overdueRows.length,
      tasks: taskRows,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error.message || "Failed to load dashboard" },
      { status: 500 }
    );
  }
}

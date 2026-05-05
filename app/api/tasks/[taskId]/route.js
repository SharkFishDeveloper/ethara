import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

import { requireAuth } from "@/lib/auth";
import { getDb, initDb } from "@/lib/db";
import { tasks } from "@/lib/schema";

export async function PUT(request, context) {
  try {

    await initDb();

    const auth = await requireAuth(request);

    if (auth.error) return auth.error;

    // ✅ params must be awaited
    const params = await context.params;

    const taskId = params.taskId;
    const id = Number(taskId);


    // ✅ parse body safely
    let body = {};
    try {
      body = await request.json();
    } catch {
    }

    const status = body.status;

    // ✅ normalize status (supports your dropdown + real values)
    const normalizedStatus = (() => {
      const s = String(status).toUpperCase();

      if (s === "COMPLETED") return "DONE";
      if (s === "ACTIVE") return "TODO";

      return s;
    })();


    // ✅ validation
    const validStatuses = ["TODO", "IN_PROGRESS", "DONE"];

    const isInvalid =
      Number.isNaN(id) ||
      id <= 0 ||
      !validStatuses.includes(normalizedStatus);


    if (isInvalid) {

      return NextResponse.json(
        {
          error: "Valid task ID and status are required",
          debug: {
            taskId,
            parsedId: id,
            status,
            normalizedStatus,
          },
        },
        { status: 400 }
      );
    }

    const db = getDb();

    const task = await db.query.tasks.findFirst({
      where: eq(tasks.id, id),
    });


    if (!task) {
      return NextResponse.json(
        { error: "Task not found" },
        { status: 404 }
      );
    }

    const canUpdate =
      auth.user.role === "ADMIN" ||
      Number(task.assigneeId) === auth.user.id;


    if (!canUpdate) {
      return NextResponse.json(
        { error: "Forbidden" },
        { status: 403 }
      );
    }


    const [updatedTask] = await db
      .update(tasks)
      .set({ status: normalizedStatus })
      .where(eq(tasks.id, id))
      .returning();


    return NextResponse.json({ task: updatedTask });

  } catch (error) {

    return NextResponse.json(
      { error: error.message || "Failed to update task" },
      { status: 500 }
    );
  }
}
import { NextResponse } from "next/server";
import { eq, asc, and } from "drizzle-orm";
import { db } from "@/db";
import { tasks, taskSteps, taskReports } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const { id } = await params;
  const [task] = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, id), eq(tasks.userId, user.id)))
    .limit(1);
  if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  const steps = await db.select().from(taskSteps).where(eq(taskSteps.taskId, id)).orderBy(asc(taskSteps.idx));
  const [report] = await db.select().from(taskReports).where(eq(taskReports.taskId, id)).limit(1);

  return NextResponse.json({ task, steps, report: report ?? null });
}

export const runtime = "nodejs";

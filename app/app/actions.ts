"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { tasks, taskSteps, taskReports, taskToolCalls } from "@/db/schema";
import { eq, inArray, and } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

export async function createTaskAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const goal = String(formData.get("goal") ?? "").trim();
  if (goal.length < 5 || goal.length > 2000) {
    redirect("/app?error=" + encodeURIComponent("Describe the task in a few words (max 2000 characters)."));
  }

  const [task] = await db.insert(tasks).values({ userId: user.id, goal, status: "queued" }).returning();

  // The agent runs server-side after the response; the run page streams the database.
  import("@/lib/agent").then(({ runTask }) => runTask(task.id, goal).catch(() => {}));

  redirect(`/app/tasks/${task.id}`);
}

export async function deleteTaskAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const id = String(formData.get("id") ?? "");
  const [task] = await db
    .select({ id: tasks.id })
    .from(tasks)
    .where(and(eq(tasks.id, id), eq(tasks.userId, user.id)))
    .limit(1);
  if (!task) redirect("/app");

  const steps = await db.select({ id: taskSteps.id }).from(taskSteps).where(eq(taskSteps.taskId, id));
  if (steps.length > 0) {
    await db.delete(taskToolCalls).where(inArray(taskToolCalls.stepId, steps.map((s) => s.id)));
  }
  await db.delete(taskSteps).where(eq(taskSteps.taskId, id));
  await db.delete(taskReports).where(eq(taskReports.taskId, id));
  await db.delete(tasks).where(eq(tasks.id, id));

  revalidatePath("/app");
  redirect("/app");
}

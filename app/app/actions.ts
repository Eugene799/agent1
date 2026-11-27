"use server";

import { redirect } from "next/navigation";
import { db } from "@/db";
import { tasks } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function createTaskAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const goal = String(formData.get("goal") ?? "").trim();
  if (goal.length < 5 || goal.length > 2000) {
    redirect("/app?error=" + encodeURIComponent("Describe the task in a few words (max 2000 characters)."));
  }

  const [task] = await db.insert(tasks).values({ userId: user.id, goal, status: "queued" }).returning();

  // The agent runs server-side after the response; the task page polls the database.
  import("@/lib/agent").then(({ runTask }) => runTask(task.id, goal).catch(() => {}));

  redirect(`/app/tasks/${task.id}`);
}

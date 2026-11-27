import { NextResponse, after } from "next/server";
import { db } from "@/db";
import { tasks } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { runTask } from "@/lib/agent";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  let body: { goal?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const goal = body.goal?.trim();
  if (!goal || goal.length < 5) {
    return NextResponse.json({ error: "Describe the task in at least a few words" }, { status: 400 });
  }
  if (goal.length > 2000) {
    return NextResponse.json({ error: "Goal is too long (max 2000 characters)" }, { status: 400 });
  }

  const [task] = await db.insert(tasks).values({ userId: user.id, goal, status: "queued" }).returning();

  // Run the agent in the background; the client follows progress via the task page polling the DB.
  // after() keeps the function alive on serverless hosts (Vercel) until the run finishes.
  after(() => runTask(task.id, goal).catch(() => {}));

  return NextResponse.json({ id: task.id });
}

export const runtime = "nodejs";

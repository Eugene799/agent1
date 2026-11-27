import { eq, asc, and, inArray } from "drizzle-orm";
import { db } from "@/db";
import { tasks, taskSteps, taskReports, taskToolCalls } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Not signed in", { status: 401 });

  const { id } = await params;
  const [task] = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, id), eq(tasks.userId, user.id)))
    .limit(1);
  if (!task) return new Response("Task not found", { status: 404 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      const send = (payload: unknown) => {
        if (closed) return;
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      const tick = async () => {
        const [t] = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1);
        if (!t) return null;
        const steps = await db
          .select()
          .from(taskSteps)
          .where(eq(taskSteps.taskId, id))
          .orderBy(asc(taskSteps.idx));
        const [report] = await db.select().from(taskReports).where(eq(taskReports.taskId, id)).limit(1);

        const toolCalls: Record<string, Array<{ id: string; name: string; input: string; output: string }>> = {};
        if (steps.length > 0) {
          const rows = await db
            .select()
            .from(taskToolCalls)
            .where(inArray(taskToolCalls.stepId, steps.map((s) => s.id)))
            .orderBy(asc(taskToolCalls.createdAt));
          for (const row of rows) {
            (toolCalls[row.stepId] ??= []).push({
              id: row.id,
              name: row.name,
              input: row.input,
              output: row.output,
            });
          }
        }

        send({ task: t, steps, report: report ?? null, toolCalls });
        return t.status;
      };

      const finished = (status?: string | null) => status === "done" || status === "error";

      try {
        let status = await tick();
        const deadline = Date.now() + 10 * 60 * 1000;
        while (!finished(status) && !closed && Date.now() < deadline) {
          await new Promise((r) => setTimeout(r, 1500));
          status = await tick();
        }
      } catch {
        // client disconnected or DB hiccup: close the stream
      } finally {
        closed = true;
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

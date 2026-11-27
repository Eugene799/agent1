import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { tasks, taskReports } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { createTaskAction, deleteTaskAction } from "./actions";
import LogoutButton from "./logout-button";

export const metadata = { title: "Your tasks — TaskPilot" };

export default async function AppPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { error } = await searchParams;
  const runs = await db
    .select({
      id: tasks.id,
      goal: tasks.goal,
      status: tasks.status,
      createdAt: tasks.createdAt,
    })
    .from(tasks)
    .where(eq(tasks.userId, user.id))
    .orderBy(desc(tasks.createdAt))
    .limit(50);

  return (
    <div>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "20px 24px" }}>
        <span style={{ fontFamily: "var(--font-mono)", fontWeight: 700 }}>TaskPilot</span>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
          <span className="badge">{user.email}</span>
          <LogoutButton />
        </div>
      </header>
      <main>
        <h1 style={{ fontSize: 28 }}>New task</h1>
        <form action={createTaskAction} style={{ display: "grid", gap: "var(--space-3)" }}>
          <textarea
            className="field"
            name="goal"
            rows={3}
            placeholder="Describe your goal — e.g. “Research the 3 best project management tools for a 5-person design studio and write a recommendation.”"
            required
          />
          <button className="btn" style={{ justifySelf: "start" }}>
            Run agent
          </button>
        </form>
        {error && <p className="error-text">{error}</p>}
        <h2 style={{ fontSize: 20, marginTop: "var(--space-8)" }}>Your runs</h2>
        {runs.length === 0 ? (
          <p style={{ color: "var(--muted)" }}>
            No runs yet. Describe a goal above — for example, “Compare three note-taking apps for a small team and recommend one.”
          </p>
        ) : (
          <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "var(--space-3)" }}>
            {runs.map((run) => (
              <li
                key={run.id}
                className="card"
                style={{ padding: "var(--space-4) var(--space-6)" }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-3)" }}>
                  <a
                    href={`/app/tasks/${run.id}`}
                    style={{ display: "flex", gap: "var(--space-3)", alignItems: "center", flex: 1, minWidth: 0 }}
                  >
                    <span className={`badge badge-${run.status}`}>{run.status}</span>
                    <time style={{ color: "var(--muted)", fontSize: 13 }} dateTime={run.createdAt.toISOString()}>
                      {run.createdAt.toISOString().replace("T", " ").slice(0, 16)} UTC
                    </time>
                  </a>
                  <form action={deleteTaskAction}>
                    <input type="hidden" name="id" value={run.id} />
                    <button
                      type="submit"
                      style={{
                        background: "none",
                        border: "none",
                        color: "var(--muted)",
                        cursor: "pointer",
                        fontSize: 13,
                        padding: 0,
                      }}
                      aria-label={`Delete run: ${run.goal}`}
                    >
                      Delete
                    </button>
                  </form>
                </div>
                <a href={`/app/tasks/${run.id}`}>
                  <p style={{ margin: "8px 0 0", color: "var(--text)" }}>{run.goal}</p>
                </a>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

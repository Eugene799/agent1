"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Markdown } from "@/lib/markdown";

type ToolCall = { id: string; name: string; input: string; output: string };
type Step = { id: string; idx: number; title: string; output: string; status: string };
type TaskData = {
  task: { id: string; goal: string; status: string };
  steps: Step[];
  report: { summary: string } | null;
  toolCalls?: Record<string, ToolCall[]>;
};

export default function TaskPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<TaskData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const live = data ? data.task.status === "running" || data.task.status === "queued" : true;

  useEffect(() => {
    if (data && !live) return;
    let firstFrame = false;
    const source = new EventSource(`/api/tasks/${params.id}/stream`);
    source.onmessage = (event) => {
      firstFrame = true;
      try {
        const parsed = JSON.parse(event.data) as TaskData;
        setData(parsed);
        if (parsed.task.status === "done" || parsed.task.status === "error") source.close();
      } catch {
        // ignore malformed frame; next frame supersedes it
      }
    };
    source.onerror = () => {
      // EventSource reconnects on its own; only give up if nothing ever arrived
      // and the server rejected the connection outright.
      if (!firstFrame && !data) {
        fetch(`/api/tasks/${params.id}`)
          .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
          .then((json: TaskData & { toolCalls: never[] }) => {
            setData({ ...json, toolCalls: {} });
          })
          .catch(() => setError("Lost connection to the run stream. Refresh the page."));
      }
    };
    return () => source.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id, live]);

  if (notFound) return <main><p style={{ color: "var(--muted)" }}>Task not found. <Link href="/app">Back to your tasks</Link></p></main>;
  if (error) return <main><p className="error-text">{error}</p><Link href="/app">Back to your tasks</Link></main>;
  if (!data) return <main><div className="card" style={{ height: 120 }} aria-busy="true" /></main>;

  const { task, steps, report, toolCalls } = data;

  return (
    <main>
      <p><Link href="/app">← Your tasks</Link></p>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
        <h1 style={{ fontSize: 22, marginBottom: 0 }}>Goal</h1>
        <span className={`badge badge-${task.status}`}>{task.status}</span>
        {live && <span style={{ color: "var(--muted)", fontSize: 13 }}>streaming…</span>}
      </div>
      <p style={{ fontSize: 17 }}>{task.goal}</p>

      <h2 style={{ fontSize: 18, marginTop: "var(--space-8)" }}>Steps</h2>
      {steps.length === 0 ? (
        <p style={{ color: "var(--muted)" }}>The agent is planning the first steps…</p>
      ) : (
        <ol style={{ listStyle: "none", padding: 0, display: "grid", gap: "var(--space-3)" }}>
          {steps.map((step) => (
            <li key={step.id} className="card" style={{ padding: "var(--space-4) var(--space-6)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
                <span className={`badge badge-${step.status}`}>{step.status}</span>
                <strong>{step.title}</strong>
              </div>
              {step.output && (
                <div style={{ marginTop: "var(--space-3)", color: "var(--text)" }}>
                  <Markdown text={step.output} />
                </div>
              )}
              {(() => {
                const trace = toolCalls?.[step.id] ?? [];
                if (trace.length === 0) return null;
                return (
                <details style={{ marginTop: "var(--space-3)" }}>
                  <summary style={{ cursor: "pointer", color: "var(--muted)", fontSize: 13 }}>
                    Tool trace ({trace.length} call{trace.length === 1 ? "" : "s"})
                  </summary>
                  {trace.map((tc) => (
                    <div
                      key={tc.id}
                      style={{
                        marginTop: "var(--space-2)",
                        padding: "var(--space-2) var(--space-3)",
                        border: "1px solid var(--border, #ddd)",
                        borderRadius: 6,
                        fontSize: 13,
                        overflowX: "hidden",
                      }}
                    >
                      <strong style={{ fontFamily: "monospace" }}>{tc.name}</strong>
                      <div style={{ marginTop: "var(--space-1)", color: "var(--muted)", fontSize: 12, lineHeight: 1.5 }}>
                        <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-word", overflowWrap: "anywhere" }}>
                          {"in: " + tc.input}
                        </div>
                        <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-word", overflowWrap: "anywhere" }}>
                          {"out: " + tc.output}
                        </div>
                      </div>
                    </div>
                  ))}
                </details>
                );
              })()}
            </li>
          ))}
        </ol>
      )}

      {report && (
        <>
          <h2 style={{ fontSize: 18, marginTop: "var(--space-8)" }}>Report</h2>
          <div className="card" style={{ borderColor: "var(--accent)" }}>
            <Markdown text={report.summary} />
          </div>
        </>
      )}
    </main>
  );
}

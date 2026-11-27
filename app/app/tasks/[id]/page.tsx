"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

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

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;

    async function poll() {
      try {
        const res = await fetch(`/api/tasks/${params.id}`);
        if (res.status === 404) { setNotFound(true); return; }
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "Failed to load task");
        if (stop) return;
        setData(json);
        if (json.task.status === "running" || json.task.status === "queued") {
          timer = setTimeout(poll, 2500);
        }
      } catch (err) {
        if (!stop) setError(err instanceof Error ? err.message : "Failed to load task");
      }
    }

    poll();
    return () => { stop = true; clearTimeout(timer); };
  }, [params.id]);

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
                <p style={{ whiteSpace: "pre-wrap", color: "var(--text)", marginBottom: 0, marginTop: "var(--space-3)" }}>
                  {step.output}
                </p>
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
                      }}
                    >
                      <strong style={{ fontFamily: "monospace" }}>{tc.name}</strong>
                      <pre style={{ whiteSpace: "pre-wrap", margin: "var(--space-1) 0 0", fontSize: 12, color: "var(--muted)" }}>
                        in: {tc.input}
                        {"\n"}out: {tc.output}
                      </pre>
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
          <h2 style={{ fontSize: 18, marginTop: "var(--space-8)" }}>Final report</h2>
          <div className="card" style={{ borderColor: "var(--accent)" }}>
            <p style={{ whiteSpace: "pre-wrap", margin: 0 }}>{report.summary}</p>
          </div>
        </>
      )}
    </main>
  );
}

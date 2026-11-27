"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function NewTaskForm() {
  const router = useRouter();
  const [goal, setGoal] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const goal = String(new FormData(e.currentTarget).get("goal") ?? "");
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong");
      router.push(`/app/tasks/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} style={{ display: "grid", gap: "var(--space-3)" }}>
      <textarea
        className="field"
        name="goal"
        rows={3}
        placeholder="Describe your goal — e.g. “Research the 3 best project management tools for a 5-person design studio and write a recommendation.”"
        value={goal}
        onChange={(e) => setGoal(e.target.value)}
        required
      />
      <button className="btn" disabled={busy || goal.trim().length < 5} style={{ justifySelf: "start" }}>
        {busy ? "Starting agent…" : "Run agent"}
      </button>
      {error && <p className="error-text">{error}</p>}
    </form>
  );
}

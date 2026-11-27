import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";

export const metadata = {
  title: "TaskPilot — an AI agent for your goals",
  description: "Give a goal in plain language. TaskPilot plans the steps, executes them and reports back.",
};

export default async function Home() {
  const user = await getCurrentUser();
  if (user) redirect("/app");

  return (
    <div>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "20px 24px" }}>
        <span style={{ fontFamily: "var(--font-mono)", fontWeight: 700 }}>TaskPilot</span>
        <Link className="btn btn-ghost" href="/login">Sign in</Link>
      </header>
      <main style={{ paddingTop: "8vh" }}>
        <p style={{ fontFamily: "var(--font-mono)", color: "var(--accent)", margin: 0 }}>AI task agent</p>
        <h1 style={{ fontSize: "clamp(34px, 6vw, 54px)" }}>
          Give it a goal.<br />It plans, works and reports.
        </h1>
        <p style={{ color: "var(--muted)", maxWidth: "52ch", fontSize: 18 }}>
          Describe what you need in plain language — research a market, draft a
          brief, analyse a problem. TaskPilot breaks it into steps, executes each
          one with a real model and saves every run so you can revisit it.
        </p>
        <Link className="btn" href="/login" style={{ marginTop: 16 }}>
          Start your first task
        </Link>
      </main>
    </div>
  );
}

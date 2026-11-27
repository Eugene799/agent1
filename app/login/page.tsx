import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { signupAction, loginAction } from "./actions";

export const metadata = { title: "Sign in — TaskPilot" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; error?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) redirect("/app");

  const { mode: modeParam, error } = await searchParams;
  const mode = modeParam === "login" ? "login" : "signup";

  return (
    <main style={{ display: "grid", placeItems: "center", minHeight: "80vh" }}>
      <div className="card" style={{ width: "100%", maxWidth: 400 }}>
        <h1 style={{ fontSize: 24 }}>{mode === "signup" ? "Create your account" : "Welcome back"}</h1>
        <form action={mode === "signup" ? signupAction : loginAction} style={{ display: "grid", gap: "var(--space-3)" }}>
          <input
            className="field"
            type="email"
            name="email"
            placeholder="you@example.com"
            autoComplete="email"
            required
          />
          <input
            className="field"
            type="password"
            name="password"
            placeholder={mode === "signup" ? "Password (8+ characters)" : "Password"}
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            required
          />
          <button className="btn">{mode === "signup" ? "Create account" : "Sign in"}</button>
        </form>
        {error && <p className="error-text">{error}</p>}
        <p style={{ color: "var(--muted)", marginBottom: 0 }}>
          {mode === "signup" ? "Already have an account?" : "New to TaskPilot?"}{" "}
          <Link href={`/login?mode=${mode === "signup" ? "login" : "signup"}`}>
            {mode === "signup" ? "Sign in" : "Create one"}
          </Link>
        </p>
      </div>
    </main>
  );
}

"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createSession, hashPassword, verifyPassword } from "@/lib/auth";

export async function signupAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    redirect("/login?mode=signup&error=" + encodeURIComponent("Enter a valid email"));
  }
  if (password.length < 8) {
    redirect("/login?mode=signup&error=" + encodeURIComponent("Password must be at least 8 characters"));
  }

  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing.length > 0) {
    redirect("/login?mode=signup&error=" + encodeURIComponent("An account with this email already exists. Sign in instead."));
  }

  const [user] = await db.insert(users).values({ email, passwordHash: hashPassword(password) }).returning();
  await createSession(user.id);
  redirect("/app");
}

export async function loginAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    redirect("/login?mode=login&error=" + encodeURIComponent("Wrong email or password"));
  }

  await createSession(user.id);
  redirect("/app");
}

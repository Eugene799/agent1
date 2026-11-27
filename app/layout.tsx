import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TaskPilot — an AI agent for your goals",
  description:
    "Give a goal in plain language. TaskPilot plans the steps, executes them with a real AI model and saves every run.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

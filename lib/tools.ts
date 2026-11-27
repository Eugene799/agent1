import { tool } from "ai";
import { z } from "zod";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const MAX_OUTPUT_CHARS = 8000;

function truncate(s: string, max = MAX_OUTPUT_CHARS): string {
  if (s.length <= max) return s;
  return s.slice(0, max) + `\n...[truncated, ${s.length - max} more characters]`;
}

export const webSearch = tool({
  description:
    "Search the public web and return the top results with title, URL and a short snippet. " +
    "Use it for anything that needs current or external information, and cite the URLs in your answer.",
  inputSchema: z.object({
    query: z.string().min(1).max(400).describe("The web search query"),
  }),
  execute: async ({ query }) => {
    const apiKey = process.env.EXA_API_KEY;
    if (!apiKey) {
      return {
        error:
          "Web search is not configured. Set EXA_API_KEY in the environment to enable it.",
      };
    }
    try {
      const res = await fetch("https://api.exa.ai/search", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": apiKey,
        },
        body: JSON.stringify({
          query,
          numResults: 5,
          contents: { text: { maxCharacters: 1000 } },
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        return { error: `Web search failed with HTTP ${res.status}: ${truncate(body, 500)}` };
      }
      const data = (await res.json()) as {
        results?: Array<{ title?: string; url?: string; text?: string }>;
      };
      const results = (data.results ?? []).map((r) => ({
        title: r.title ?? "",
        url: r.url ?? "",
        snippet: truncate(r.text ?? "", 600),
      }));
      return { query, results };
    } catch (err) {
      return { error: `Web search failed: ${err instanceof Error ? err.message : String(err)}` };
    }
  },
});

export const runCode = tool({
  description:
    "Execute a short JavaScript program (CommonJS, Node.js) and return stdout, stderr and the exit code. " +
    "Use it for calculations, data transformation, parsing text you already have, or generating structured output. " +
    "The program runs in an isolated temp directory with a 15 second timeout and no network guarantee.",
  inputSchema: z.object({
    code: z.string().min(1).max(20000).describe("JavaScript source code to run"),
  }),
  execute: async ({ code }) => {
    const cwd = await mkdtemp(join(tmpdir(), "taskpilot-run-"));
    const scriptPath = join(cwd, "program.cjs");
    await writeFile(scriptPath, code, "utf8");
    try {
      const result = await new Promise<{ stdout: string; stderr: string; exitCode: number | null }>(
        (resolve) => {
          const bin = process.execPath;
          const args = [scriptPath];
          const child: ChildProcess = spawn(bin, args, {
            cwd,
            timeout: 15000,
            env: {
              PATH: process.env.PATH ?? "/usr/bin:/bin",
              HOME: cwd,
              NODE_ENV: process.env.NODE_ENV,
              NODE_OPTIONS: "--disable-warning=ExperimentalWarning",
            },
          });
          let stdout = "";
          let stderr = "";
          child.stdout?.on("data", (d: Buffer) => {
            stdout += d.toString();
          });
          child.stderr?.on("data", (d: Buffer) => {
            stderr += d.toString();
          });
          child.on("error", (err) => {
            resolve({ stdout: "", stderr: `spawn failed: ${err.message}`, exitCode: null });
          });
          child.on("close", (exitCode) => {
            resolve({ stdout, stderr, exitCode });
          });
        },
      );
      return {
        stdout: truncate(result.stdout),
        stderr: truncate(result.stderr),
        exitCode: result.exitCode,
      };
    } finally {
      await rm(cwd, { recursive: true, force: true }).catch(() => {});
    }
  },
});

export const agentTools = { web_search: webSearch, run_code: runCode };

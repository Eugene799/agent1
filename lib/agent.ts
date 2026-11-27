import { generateText, stepCountIs } from "ai";
import { db } from "@/db";
import { tasks as tasksTable, taskSteps, taskReports, taskToolCalls } from "@/db/schema";
import { eq, asc } from "drizzle-orm";
import { agentTools } from "@/lib/tools";
import { ollamaConfigured, ollamaModel } from "@/lib/ollama";

const MODEL = ollamaConfigured()
  ? ollamaModel()
  : process.env.AI_MODEL ?? "openai/gpt-4o-mini";

const TOOL_NOTES = [
  "You have tools available:",
  "- web_search: search the public web for current or external information; cite the URLs you used.",
  "- run_code: execute a short JavaScript (Node.js) program for calculations, parsing or data transformation.",
  "Use a tool whenever it makes the step's result more accurate or concrete.",
].join("\n");

function stringifyToolValue(value: unknown): string {
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value, null, 2) ?? String(value);
  } catch {
    return String(value);
  }
}

async function executeStepWithTools(system: string, prompt: string, stepId: string): Promise<string> {
  const { text } = await generateText({
    model: MODEL,
    system,
    prompt,
    tools: agentTools,
    stopWhen: stepCountIs(8),
    onStepFinish: async (step) => {
      for (const result of step.toolResults) {
        const r = result as {
          toolName: string;
          input: unknown;
          output?: unknown;
          error?: unknown;
        };
        const output =
          "error" in r && r.error !== undefined
            ? `ERROR: ${stringifyToolValue(r.error)}`
            : stringifyToolValue(r.output);
        await db.insert(taskToolCalls).values({
          stepId,
          name: r.toolName,
          input: stringifyToolValue(r.input).slice(0, 20000),
          output: output.slice(0, 20000),
        });
      }
    },
  });
  return text;
}

function aiConfigured() {
  return (
    ollamaConfigured() ||
    Boolean(process.env.AI_GATEWAY_API_KEY || process.env.OPENAI_API_KEY || process.env.AI_API_KEY)
  );
}

async function callModel(system: string, prompt: string): Promise<string> {
  const { text } = await generateText({ model: MODEL, system, prompt });
  return text;
}

export async function planSteps(goal: string): Promise<string[]> {
  const text = await callModel(
    "You are a task planner. Break the user's goal into 3 to 5 concrete, sequential steps. Reply with ONLY the steps, one per line, numbered like '1. ...'. No other text.",
    goal,
  );
  const steps = text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => /^\d+\./.test(l))
    .map((l) => l.replace(/^\d+\.\s*/, ""));
  if (steps.length === 0) throw new Error("Planner returned no steps");
  return steps.slice(0, 5);
}

export async function runTask(taskId: string, goal: string) {
  if (!aiConfigured()) {
    await db.update(tasksTable).set({ status: "error" }).where(eq(tasksTable.id, taskId));
    throw new Error("AI is not configured. Set OLLAMA_API_KEY, AI_GATEWAY_API_KEY or OPENAI_API_KEY.");
  }

  try {
    await db.update(tasksTable).set({ status: "running" }).where(eq(tasksTable.id, taskId));

    const titles = await planSteps(goal);
    await db.insert(taskSteps).values(
      titles.map((title, i) => ({ taskId, idx: i, title, output: "", status: "pending" })),
    );

    const results: string[] = [];
    for (const [i, title] of titles.entries()) {
      const stepRow = (await db.select().from(taskSteps).where(eq(taskSteps.taskId, taskId)))[i];
      await db.update(taskSteps).set({ status: "running" }).where(eq(taskSteps.id, stepRow.id));

      const prior = results.map((r, j) => `Step ${j + 1} (${titles[j]}):\n${r}`).join("\n\n");
      const prompt = [
        `Goal: ${goal}`,
        prior ? `\nWork done so far:\n${prior}` : "",
        `\nNow perform step ${i + 1}: ${title}`,
        "Write the result of this step in clear markdown. If it is research or analysis, be concrete and specific.",
      ].join("\n");

      try {
        const output = await executeStepWithTools(
          `You are an autonomous task agent executing one step of a plan. Be thorough but concise.\n${TOOL_NOTES}`,
          prompt,
          stepRow.id,
        );
        results.push(output);
        await db.update(taskSteps).set({ status: "done", output }).where(eq(taskSteps.id, stepRow.id));
      } catch (err) {
        const message = err instanceof Error ? err.message : "Step failed";
        await db.update(taskSteps).set({ status: "error", output: message }).where(eq(taskSteps.id, stepRow.id));
        throw err;
      }
    }

    const summary = await callModel(
      "You are an autonomous task agent. Write a short final report (a 3-6 sentence summary plus key bullet points) answering the user's goal, based on the step outputs.",
      `Goal: ${goal}\n\nStep outputs:\n${results.map((r, j) => `--- Step ${j + 1}: ${titles[j]} ---\n${r}`).join("\n\n")}`,
    );
    await db.insert(taskReports).values({ taskId, summary });
    await db.update(tasksTable).set({ status: "done" }).where(eq(tasksTable.id, taskId));
  } catch (err) {
    await db.update(tasksTable).set({ status: "error" }).where(eq(tasksTable.id, taskId));
    throw err;
  }
}

export async function getSteps(taskId: string) {
  return db.select().from(taskSteps).where(eq(taskSteps.taskId, taskId)).orderBy(asc(taskSteps.idx));
}

export async function getReport(taskId: string) {
  const rows = await db.select().from(taskReports).where(eq(taskReports.taskId, taskId)).limit(1);
  return rows[0] ?? null;
}

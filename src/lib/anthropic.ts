import "server-only";
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// Cheapest current model — swap to "claude-opus-5" for better breakdown
// quality once cost isn't a concern. Haiku doesn't support the `effort`
// param (errors if set), so it's omitted from both calls below.
const MODEL = "claude-haiku-4-5";

export type StepDraft = { title: string; estimateMinutes: number };
export type BreakdownResult = { steps: StepDraft[]; assumption: string };

const BREAKDOWN_SCHEMA = {
  type: "object",
  properties: {
    steps: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          estimateMinutes: { type: "integer" },
        },
        required: ["title", "estimateMinutes"],
        additionalProperties: false,
      },
    },
    assumption: { type: "string" },
  },
  required: ["steps", "assumption"],
  additionalProperties: false,
} as const;

function firstText(content: Anthropic.ContentBlock[]): string {
  const block = content.find(
    (b): b is Anthropic.TextBlock => b.type === "text",
  );
  if (!block) throw new Error("No text response from model");
  return block.text;
}

/**
 * Breaks a task down into 3-7 concrete steps, with a small friction-free
 * first step. Runs server-side only — never call this from client code.
 */
export async function breakDownTask(
  title: string,
  context: string,
  deadline: string | null,
): Promise<BreakdownResult> {
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 1500,
    output_config: {
      format: { type: "json_schema", schema: BREAKDOWN_SCHEMA },
    },
    system: `You break down a busy person's task into a short, momentum-building sequence of concrete steps. This person has little spare time, so steps must be genuinely specific to what they described, not generic filler like "gather materials" or "review your work". Use any context or deadline given to shape the steps' real content.

Rules:
- 3 to 7 steps.
- The FIRST step must be small (5-10 minutes) and nearly friction-free, to make starting easy.
- Steps should follow a logical order.
- estimateMinutes should be realistic, in multiples of 5.
- Never ask a question back. If something is ambiguous, make the most sensible assumption and note it in "assumption" (empty string if no assumption was needed).`,
    messages: [
      {
        role: "user",
        content: `Task: ${title}\nContext given: ${context || "none given"}\nDeadline: ${deadline || "none given"}`,
      },
    ],
  });

  if (response.stop_reason === "refusal") {
    throw new Error("Model declined to break down this task");
  }

  const parsed = JSON.parse(firstText(response.content)) as BreakdownResult;
  const steps = (parsed.steps ?? []).slice(0, 7);
  if (steps.length === 0) {
    throw new Error("Model returned no steps");
  }

  return { steps, assumption: parsed.assumption ?? "" };
}

export type PlanCandidate = {
  id: string;
  taskTitle: string;
  stepTitle: string;
  estimateMinutes: number;
  status: "overdue" | "stalled" | "active";
};

export type PlanPick = { id: string; reason: string };

const PLAN_SCHEMA = {
  type: "object",
  properties: {
    plan: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          reason: { type: "string" },
        },
        required: ["id", "reason"],
        additionalProperties: false,
      },
    },
  },
  required: ["plan"],
  additionalProperties: false,
} as const;

/**
 * Picks and orders a realistic subset of pending steps that fits the given
 * time budget, prioritizing overdue and stalled tasks. Server-side only.
 */
export async function pickTodaysPlan(
  candidates: PlanCandidate[],
  availableMinutes: number,
): Promise<PlanPick[]> {
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 1500,
    output_config: {
      format: { type: "json_schema", schema: PLAN_SCHEMA },
    },
    system: `You are a daily planning assistant for someone with limited free time. Given a pool of pending task-steps (each tagged with whether its parent task is overdue, stalled, or active) and a total number of minutes available today, choose and order a realistic subset that fits within the time budget.

Prioritize, in this order: overdue tasks, stalled tasks (to rebuild momentum), then small quick wins, then everything else. Don't overpack the day — leave a little slack. Copy the "id" field of each chosen step exactly as given.`,
    messages: [
      {
        role: "user",
        content: `Available minutes today: ${availableMinutes}\nCandidate steps (JSON):\n${JSON.stringify(candidates)}`,
      },
    ],
  });

  if (response.stop_reason === "refusal") {
    throw new Error("Model declined to build a plan");
  }

  const parsed = JSON.parse(firstText(response.content)) as {
    plan: PlanPick[];
  };
  return parsed.plan ?? [];
}

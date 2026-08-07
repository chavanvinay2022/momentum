"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { breakDownTask, pickTodaysPlan, type PlanCandidate } from "@/lib/anthropic";
import { taskStatus } from "@/lib/task-status";
import type { TaskRow } from "@/lib/types";

export type ActionState = { error: string | null };

export async function addTask(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const title = String(formData.get("title") ?? "").trim();
  const context = String(formData.get("context") ?? "").trim();
  const deadline = String(formData.get("deadline") ?? "").trim();

  if (!title) return { error: "Give the task a title." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You've been signed out — refresh and sign in again." };

  let breakdown;
  try {
    breakdown = await breakDownTask(title, context, deadline || null);
  } catch (err) {
    console.error(
      "[addTask] breakDownTask threw:",
      err instanceof Error ? err.message : err,
      err instanceof Error ? err.stack : undefined,
    );
    return { error: "Couldn't break this down right now. Try again in a moment." };
  }

  const { data: task, error: taskError } = await supabase
    .from("tasks")
    .insert({
      user_id: user.id,
      title,
      notes: context || null,
      deadline: deadline || null,
      assumption: breakdown.assumption || null,
    })
    .select("id")
    .single();

  if (taskError || !task) {
    console.error("[addTask] tasks insert failed:", taskError);
    return { error: "Couldn't save the task. Try again." };
  }

  const stepRows = breakdown.steps.map((s, i) => ({
    task_id: task.id,
    user_id: user.id,
    title: s.title,
    order_index: i,
    estimated_minutes: s.estimateMinutes,
  }));

  const { error: stepsError } = await supabase.from("steps").insert(stepRows);
  if (stepsError) {
    console.error("[addTask] steps insert failed:", stepsError);
    return { error: "Task saved, but its steps failed to save. Try refreshing." };
  }

  revalidatePath("/");
  return { error: null };
}

export async function toggleStep(stepId: string) {
  const supabase = await createClient();
  const { data: step } = await supabase
    .from("steps")
    .select("status")
    .eq("id", stepId)
    .single();
  if (!step) return;

  const nextStatus = step.status === "done" ? "pending" : "done";
  await supabase
    .from("steps")
    .update({
      status: nextStatus,
      completed_at: nextStatus === "done" ? new Date().toISOString() : null,
    })
    .eq("id", stepId);

  revalidatePath("/");
}

export async function deleteTask(taskId: string) {
  const supabase = await createClient();
  await supabase.from("tasks").delete().eq("id", taskId);
  revalidatePath("/");
}

export async function setTaskPriority(
  taskId: string,
  status: "active" | "backlog",
) {
  const supabase = await createClient();
  await supabase.from("tasks").update({ status }).eq("id", taskId);
  revalidatePath("/");
}

export async function addStep(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const taskId = String(formData.get("taskId") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const estimateRaw = String(formData.get("estimateMinutes") ?? "").trim();
  const estimateMinutes = estimateRaw ? Number(estimateRaw) : null;

  if (!title) return { error: "Give the step a title." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You've been signed out — refresh and sign in again." };

  // RLS's `with check` on insert only validates the new row's own user_id —
  // it can't verify the client-supplied taskId belongs to this user, so
  // that has to be checked explicitly before inserting.
  const { data: task } = await supabase
    .from("tasks")
    .select("id")
    .eq("id", taskId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!task) return { error: "Task not found." };

  const { data: lastStep } = await supabase
    .from("steps")
    .select("order_index")
    .eq("task_id", taskId)
    .order("order_index", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await supabase.from("steps").insert({
    task_id: taskId,
    user_id: user.id,
    title,
    order_index: (lastStep?.order_index ?? -1) + 1,
    estimated_minutes: estimateMinutes,
  });

  if (error) {
    console.error("[addStep] insert failed:", error);
    return { error: "Couldn't add the step. Try again." };
  }

  revalidatePath("/");
  return { error: null };
}

export async function moveStep(stepId: string, direction: "up" | "down") {
  const supabase = await createClient();
  const { error } = await supabase.rpc("move_step", {
    step_id: stepId,
    move_direction: direction,
  });
  if (error) {
    console.error("[moveStep] rpc failed:", error);
  }
  revalidatePath("/");
}

export async function generatePlan(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const minutes = Number(formData.get("minutes") ?? 0);
  if (!minutes || minutes < 5) {
    return { error: "Enter how many minutes you have today." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You've been signed out — refresh and sign in again." };

  const { data: tasks } = await supabase
    .from("tasks")
    .select(
      "id, title, deadline, status, last_activity_at, steps(id, title, status, estimated_minutes)",
    )
    .eq("user_id", user.id)
    .eq("status", "active")
    .returns<TaskRow[]>();

  type Candidate = PlanCandidate & { stepId: string };
  const candidates: Candidate[] = [];
  for (const t of tasks ?? []) {
    const status = taskStatus(t);
    // Query is already scoped to status: "active" tasks, so "backlog" is
    // unreachable here — excluded anyway to satisfy PlanCandidate's type.
    if (status === "done" || status === "backlog") continue;
    for (const s of t.steps) {
      if (s.status === "done") continue;
      candidates.push({
        id: `${t.id}::${s.id}`,
        stepId: s.id,
        taskTitle: t.title,
        stepTitle: s.title,
        estimateMinutes: s.estimated_minutes ?? 15,
        status,
      });
    }
  }

  if (candidates.length === 0) {
    return { error: "No pending steps yet — add a task first." };
  }

  let picks;
  try {
    picks = await pickTodaysPlan(
      candidates.map(({ id, taskTitle, stepTitle, estimateMinutes, status }) => ({
        id,
        taskTitle,
        stepTitle,
        estimateMinutes,
        status,
      })),
      minutes,
    );
  } catch (err) {
    console.error(
      "[generatePlan] pickTodaysPlan threw:",
      err instanceof Error ? err.message : err,
      err instanceof Error ? err.stack : undefined,
    );
    return { error: "Couldn't build a plan right now. Try again in a moment." };
  }

  const chosen = picks
    .map((p, i) => {
      const c = candidates.find((x) => x.id === p.id);
      return c ? { ...c, reason: p.reason, orderIndex: i } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const today = new Date().toISOString().slice(0, 10);

  const { data: plan, error: planError } = await supabase
    .from("daily_plans")
    .upsert(
      { user_id: user.id, plan_date: today, available_minutes: minutes },
      { onConflict: "user_id,plan_date" },
    )
    .select("id")
    .single();

  if (planError || !plan) {
    console.error("[generatePlan] daily_plans upsert failed:", planError);
    return { error: "Couldn't save the plan. Try again." };
  }

  await supabase.from("plan_items").delete().eq("plan_id", plan.id);

  if (chosen.length > 0) {
    const { error: itemsError } = await supabase.from("plan_items").insert(
      chosen.map((c) => ({
        plan_id: plan.id,
        step_id: c.stepId,
        user_id: user.id,
        reason: c.reason,
        order_index: c.orderIndex,
      })),
    );
    if (itemsError) {
      console.error("[generatePlan] plan_items insert failed:", itemsError);
      return { error: "Plan built, but couldn't save its steps. Try refreshing." };
    }
  }

  revalidatePath("/");
  return { error: null };
}

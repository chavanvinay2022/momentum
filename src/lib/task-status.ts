import type { DerivedTaskStatus, TaskRow } from "@/lib/types";

const DAY_MS = 24 * 60 * 60 * 1000;

export function daysSince(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / DAY_MS);
}

/**
 * Task status is derived, not stored: a task is "done" once every step is
 * checked off, "overdue" once its deadline has passed, and "stalled" once
 * 3+ days have gone by with no activity on it or its steps.
 */
export function taskStatus(
  task: Pick<TaskRow, "status" | "deadline" | "last_activity_at" | "steps">,
): DerivedTaskStatus {
  const pending = task.steps.filter((s) => s.status !== "done");
  if (pending.length === 0) return "done";
  if (task.status === "backlog") return "backlog";
  if (task.deadline && new Date(task.deadline).getTime() < Date.now()) {
    return "overdue";
  }
  if (daysSince(task.last_activity_at) >= 3) return "stalled";
  return "active";
}

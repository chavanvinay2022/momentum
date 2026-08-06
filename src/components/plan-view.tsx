"use client";

import { CalendarDays, CheckCircle2, Circle, Loader2, RotateCcw } from "lucide-react";
import type { DailyPlan } from "@/lib/types";

export function PlanView({
  plan,
  planAction,
  planPending,
  planError,
  hasTasks,
  onTogglePlanItem,
}: {
  plan: DailyPlan | null;
  planAction: (formData: FormData) => void;
  planPending: boolean;
  planError: string | null;
  hasTasks: boolean;
  onTogglePlanItem: (stepId: string) => void;
}) {
  const items = plan?.items.filter((it) => it.step !== null) ?? [];
  const totalMinutes = items.reduce(
    (n, it) => n + (it.step?.estimated_minutes ?? 0),
    0,
  );

  return (
    <div>
      <form action={planAction} className="m-plan-setup">
        <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
          Minutes free today:
        </span>
        <input
          type="number"
          name="minutes"
          min="5"
          step="5"
          defaultValue={plan?.available_minutes ?? 90}
        />
        <button className="m-add-btn" disabled={planPending || !hasTasks} type="submit">
          {planPending ? (
            <>
              <Loader2 className="spin" size={16} /> Building…
            </>
          ) : (
            <>
              <RotateCcw size={15} /> {plan ? "Regenerate plan" : "Generate plan"}
            </>
          )}
        </button>
      </form>
      {planError && (
        <div className="m-error-text" style={{ marginBottom: 12 }}>
          {planError}
        </div>
      )}

      {!plan && !planPending && (
        <div className="m-empty">
          <CalendarDays size={28} />
          <div>
            Tell it how much time you have today, and it&apos;ll pick the
            right steps across all your tasks.
          </div>
        </div>
      )}

      {plan && (
        <div>
          <div className="m-plan-summary">
            <span>{items.length} steps chosen</span>
            <span>
              {totalMinutes} of {plan.available_minutes} min used
            </span>
          </div>
          {items.map((it) => {
            const step = it.step!;
            const done = step.status === "done";
            return (
              <button
                className="m-plan-item"
                key={it.id}
                onClick={() => onTogglePlanItem(step.id)}
              >
                {done ? (
                  <CheckCircle2 size={18} color="var(--teal)" />
                ) : (
                  <Circle size={18} color="var(--text-dim)" />
                )}
                <div className="m-plan-item-main">
                  <div className="m-plan-item-task">
                    {it.step?.task?.title ?? ""}
                  </div>
                  <div className={"m-plan-item-step" + (done ? " done" : "")}>
                    {step.title}
                  </div>
                </div>
                <span className="m-step-time">{step.estimated_minutes}m</span>
                {it.reason && <span className="m-plan-reason">{it.reason}</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

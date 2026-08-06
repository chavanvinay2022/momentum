"use client";

import { CheckCircle2, Circle, ListTodo, Plus, Trash2 } from "lucide-react";
import { taskStatus } from "@/lib/task-status";
import type { DerivedTaskStatus, TaskRow } from "@/lib/types";

function TaskChain({ steps }: { steps: TaskRow["steps"] }) {
  const nextIdx = steps.findIndex((s) => s.status !== "done");
  return (
    <div className="m-chain">
      {steps.map((s, i) => {
        const cls = s.status === "done" ? "done" : i === nextIdx ? "next" : "";
        return <div key={s.id} className={"m-chain-node " + cls} />;
      })}
    </div>
  );
}

const STATUS_ORDER: Record<DerivedTaskStatus, number> = {
  overdue: 0,
  stalled: 1,
  active: 2,
  done: 3,
};

export function TaskList({
  tasks,
  onToggleStep,
  onDelete,
  onAdd,
}: {
  tasks: TaskRow[];
  onToggleStep: (stepId: string) => void;
  onDelete: (taskId: string) => void;
  onAdd: () => void;
}) {
  if (tasks.length === 0) {
    return (
      <div className="m-empty">
        <ListTodo size={28} />
        <div style={{ marginBottom: 12 }}>Nothing here yet.</div>
        <button className="m-add-btn" onClick={onAdd}>
          <Plus size={16} /> Add a task
        </button>
      </div>
    );
  }

  const sorted = [...tasks].sort(
    (a, b) => STATUS_ORDER[taskStatus(a)] - STATUS_ORDER[taskStatus(b)],
  );

  return (
    <div>
      {sorted.map((t) => {
        const status = taskStatus(t);
        return (
          <div className="m-task" key={t.id}>
            <div className="m-task-top">
              <div>
                <div className="m-task-title">{t.title}</div>
                <div className="m-task-meta">
                  {status !== "active" && status !== "done" && (
                    <span className={"m-badge " + status}>{status}</span>
                  )}
                  {t.deadline && (
                    <span className="m-step-time">
                      due {t.deadline.slice(0, 10)}
                    </span>
                  )}
                </div>
              </div>
              <button className="m-task-del" onClick={() => onDelete(t.id)}>
                <Trash2 size={15} />
              </button>
            </div>
            <TaskChain steps={t.steps} />
            <div className="m-steps">
              {t.steps.map((s) => (
                <button
                  className="m-step"
                  key={s.id}
                  onClick={() => onToggleStep(s.id)}
                >
                  {s.status === "done" ? (
                    <CheckCircle2 size={17} color="var(--teal)" />
                  ) : (
                    <Circle size={17} color="var(--text-dim)" />
                  )}
                  <span
                    className={
                      "m-step-title" + (s.status === "done" ? " done" : "")
                    }
                  >
                    {s.title}
                  </span>
                  <span className="m-step-time">{s.estimated_minutes}m</span>
                </button>
              ))}
            </div>
            {t.assumption && (
              <div className="m-assumption">Assumed: {t.assumption}</div>
            )}
          </div>
        );
      })}
    </div>
  );
}

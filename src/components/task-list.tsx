"use client";

import {
  Archive,
  ArrowUpFromLine,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  ListTodo,
  Plus,
  Trash2,
} from "lucide-react";
import { taskStatus } from "@/lib/task-status";
import type { DerivedTaskStatus, TaskRow } from "@/lib/types";
import { AddStepForm } from "@/components/add-step-form";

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
  backlog: 4,
};

export function TaskList({
  tasks,
  onToggleStep,
  onDelete,
  onAdd,
  onMoveStep,
  onSetPriority,
  variant = "active",
}: {
  tasks: TaskRow[];
  onToggleStep: (stepId: string) => void;
  onDelete: (taskId: string) => void;
  onAdd: () => void;
  onMoveStep: (stepId: string, direction: "up" | "down") => void;
  onSetPriority: (taskId: string, status: "active" | "backlog") => void;
  variant?: "active" | "backlog" | "archive";
}) {
  if (tasks.length === 0) {
    if (variant === "backlog") {
      return (
        <div className="m-empty">
          <Archive size={28} />
          <div>Nothing backlogged. Tasks you deprioritize show up here.</div>
        </div>
      );
    }
    if (variant === "archive") {
      return (
        <div className="m-empty">
          <CheckCheck size={28} />
          <div>Nothing archived yet. Finish a task and it lands here.</div>
        </div>
      );
    }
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
        const isDone = status === "done";
        return (
          <div className={"m-task" + (isDone ? " archived" : "")} key={t.id}>
            <div className="m-task-top">
              <div>
                <div className="m-task-title">{t.title}</div>
                <div className="m-task-meta">
                  {(status === "overdue" ||
                    status === "stalled" ||
                    status === "done") && (
                    <span className={"m-badge " + status}>{status}</span>
                  )}
                  {t.deadline && (
                    <span className="m-step-time">
                      due {t.deadline.slice(0, 10)}
                    </span>
                  )}
                </div>
              </div>
              <div style={{ display: "flex", gap: 4 }}>
                {!isDone && (
                  <button
                    className="m-task-priority"
                    onClick={() =>
                      onSetPriority(
                        t.id,
                        t.status === "backlog" ? "active" : "backlog",
                      )
                    }
                    aria-label={
                      t.status === "backlog" ? "Move to active" : "Move to backlog"
                    }
                    title={
                      t.status === "backlog" ? "Move to active" : "Move to backlog"
                    }
                  >
                    {t.status === "backlog" ? (
                      <ArrowUpFromLine size={15} />
                    ) : (
                      <Archive size={15} />
                    )}
                  </button>
                )}
                <button className="m-task-del" onClick={() => onDelete(t.id)}>
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
            <TaskChain steps={t.steps} />
            <div className="m-steps">
              {t.steps.map((s, i) => (
                <div className="m-step" key={s.id}>
                  <span className="m-step-num">{i + 1}</span>
                  <button
                    className="m-step-toggle"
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
                  {!isDone && (
                    <div className="m-step-arrows">
                      <button
                        className="m-step-arrow"
                        onClick={() => onMoveStep(s.id, "up")}
                        disabled={i === 0}
                        aria-label="Move step up"
                      >
                        <ChevronUp size={13} />
                      </button>
                      <button
                        className="m-step-arrow"
                        onClick={() => onMoveStep(s.id, "down")}
                        disabled={i === t.steps.length - 1}
                        aria-label="Move step down"
                      >
                        <ChevronDown size={13} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            {!isDone && <AddStepForm taskId={t.id} />}
            {t.assumption && (
              <div className="m-assumption">Assumed: {t.assumption}</div>
            )}
          </div>
        );
      })}
    </div>
  );
}

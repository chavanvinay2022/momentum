"use client";

import {
  useActionState,
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  Archive,
  CalendarDays,
  CheckCheck,
  LayoutDashboard,
  ListTodo,
  Plus,
} from "lucide-react";
import {
  addTask,
  deleteTask,
  generatePlan,
  moveStep,
  setTaskPriority,
  toggleStep,
  type ActionState,
} from "@/app/actions";
import { signOut } from "@/app/login/actions";
import { taskStatus } from "@/lib/task-status";
import { computeMetrics } from "@/lib/metrics";
import type { DailyPlan, TaskRow } from "@/lib/types";
import { Dashboard } from "@/components/dashboard";
import { TaskList } from "@/components/task-list";
import { PlanView } from "@/components/plan-view";
import { AddTaskModal } from "@/components/add-task-modal";
import { MetricsSidebar } from "@/components/metrics-sidebar";
import { MotivationBanner } from "@/components/motivation-banner";

type Tab = "dashboard" | "tasks" | "backlog" | "archive" | "plan";

const EMPTY_STATE: ActionState = { error: null };

type TaskEdit =
  | { type: "toggle"; stepId: string }
  | { type: "remove"; taskId: string }
  | { type: "move"; stepId: string; direction: "up" | "down" }
  | { type: "priority"; taskId: string; status: "active" | "backlog" };

function toggleStepStatus(status: "pending" | "done") {
  return status === "done" ? "pending" : "done";
}

function optimisticToggleInTasks(state: TaskRow[], stepId: string): TaskRow[] {
  return state.map((t) => ({
    ...t,
    steps: t.steps.map((s) =>
      s.id === stepId ? { ...s, status: toggleStepStatus(s.status) } : s,
    ),
  }));
}

function optimisticToggleInPlan(
  state: DailyPlan | null,
  stepId: string,
): DailyPlan | null {
  if (!state) return state;
  return {
    ...state,
    items: state.items.map((it) =>
      it.step?.id === stepId
        ? { ...it, step: { ...it.step, status: toggleStepStatus(it.step.status) } }
        : it,
    ),
  };
}

function optimisticRemoveTask(state: TaskRow[], taskId: string): TaskRow[] {
  return state.filter((t) => t.id !== taskId);
}

function optimisticMoveStep(
  state: TaskRow[],
  stepId: string,
  direction: "up" | "down",
): TaskRow[] {
  return state.map((t) => {
    const idx = t.steps.findIndex((s) => s.id === stepId);
    if (idx === -1) return t;
    const swapIdx = direction === "up" ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= t.steps.length) return t;
    const steps = [...t.steps];
    [steps[idx], steps[swapIdx]] = [steps[swapIdx], steps[idx]];
    return { ...t, steps };
  });
}

function optimisticSetPriority(
  state: TaskRow[],
  taskId: string,
  status: "active" | "backlog",
): TaskRow[] {
  return state.map((t) => (t.id === taskId ? { ...t, status } : t));
}

function applyTaskEdit(state: TaskRow[], edit: TaskEdit): TaskRow[] {
  switch (edit.type) {
    case "toggle":
      return optimisticToggleInTasks(state, edit.stepId);
    case "remove":
      return optimisticRemoveTask(state, edit.taskId);
    case "move":
      return optimisticMoveStep(state, edit.stepId, edit.direction);
    case "priority":
      return optimisticSetPriority(state, edit.taskId, edit.status);
  }
}

export function MomentumApp({
  userEmail,
  tasks,
  plan,
  completedAtTimestamps,
}: {
  userEmail: string;
  tasks: TaskRow[];
  plan: DailyPlan | null;
  completedAtTimestamps: string[];
}) {
  const [tab, setTab] = useState<Tab>("dashboard");
  const [showAdd, setShowAdd] = useState(false);
  const [, startTransition] = useTransition();

  const [optimisticTasks, applyOptimisticTaskEdit] = useOptimistic(
    tasks,
    applyTaskEdit,
  );
  const [optimisticPlan, applyOptimisticPlanToggle] = useOptimistic(
    plan,
    optimisticToggleInPlan,
  );

  const metrics = useMemo(
    () => computeMetrics(completedAtTimestamps),
    [completedAtTimestamps],
  );

  const addFormRef = useRef<HTMLFormElement>(null);
  const [addState, addAction, addPending] = useActionState(
    addTask,
    EMPTY_STATE,
  );
  const wasAddPending = useRef(false);
  useEffect(() => {
    if (wasAddPending.current && !addPending && !addState.error) {
      setShowAdd(false);
      addFormRef.current?.reset();
    }
    wasAddPending.current = addPending;
  }, [addPending, addState]);

  const [planState, planAction, planPending] = useActionState(
    generatePlan,
    EMPTY_STATE,
  );
  const wasPlanPending = useRef(false);
  useEffect(() => {
    if (wasPlanPending.current && !planPending && !planState.error) {
      setTab("plan");
    }
    wasPlanPending.current = planPending;
  }, [planPending, planState]);

  const { activeTasks, overdue, stalled, totalPendingSteps } = useMemo(() => {
    const active = optimisticTasks.filter(
      (t) => t.status !== "backlog" && taskStatus(t) !== "done",
    );
    return {
      activeTasks: active,
      overdue: active.filter((t) => taskStatus(t) === "overdue"),
      stalled: active.filter((t) => taskStatus(t) === "stalled"),
      totalPendingSteps: active.reduce(
        (n, t) => n + t.steps.filter((s) => s.status !== "done").length,
        0,
      ),
    };
  }, [optimisticTasks]);

  const tasksTabTasks = useMemo(
    () =>
      optimisticTasks.filter(
        (t) => t.status !== "backlog" && taskStatus(t) !== "done",
      ),
    [optimisticTasks],
  );
  const backlogTabTasks = useMemo(
    () =>
      optimisticTasks.filter(
        (t) => t.status === "backlog" && taskStatus(t) !== "done",
      ),
    [optimisticTasks],
  );
  const archiveTabTasks = useMemo(
    () => optimisticTasks.filter((t) => taskStatus(t) === "done"),
    [optimisticTasks],
  );

  function handleToggleStep(stepId: string) {
    startTransition(async () => {
      applyOptimisticTaskEdit({ type: "toggle", stepId });
      applyOptimisticPlanToggle(stepId);
      await toggleStep(stepId);
    });
  }

  function handleDeleteTask(taskId: string) {
    startTransition(async () => {
      applyOptimisticTaskEdit({ type: "remove", taskId });
      await deleteTask(taskId);
    });
  }

  function handleMoveStep(stepId: string, direction: "up" | "down") {
    startTransition(async () => {
      applyOptimisticTaskEdit({ type: "move", stepId, direction });
      await moveStep(stepId, direction);
    });
  }

  function handleSetPriority(taskId: string, status: "active" | "backlog") {
    startTransition(async () => {
      applyOptimisticTaskEdit({ type: "priority", taskId, status });
      await setTaskPriority(taskId, status);
    });
  }

  return (
    <div className="momentum-app">
      <div className="m-layout">
        <div className="m-wrap">
          <MotivationBanner show={metrics.betterThanYesterday} />

          <div className="m-header">
            <div>
              <h1 className="m-title">
                momentum<span>.</span>
              </h1>
              <div className="m-sub">
                Say what you need to do. Get moving in one step.
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <button className="m-add-btn" onClick={() => setShowAdd(true)}>
                <Plus size={16} /> New task
              </button>
              <form action={signOut}>
                <button
                  type="submit"
                  style={{
                    background: "none",
                    border: "none",
                    color: "var(--text-dim)",
                    fontSize: 12,
                    cursor: "pointer",
                    fontFamily: "inherit",
                  }}
                  title={userEmail}
                >
                  Sign out
                </button>
              </form>
            </div>
          </div>

          <div className="m-tabs">
            <button
              className={"m-tab" + (tab === "dashboard" ? " active" : "")}
              onClick={() => setTab("dashboard")}
            >
              <LayoutDashboard size={15} /> Dashboard
            </button>
            <button
              className={"m-tab" + (tab === "tasks" ? " active" : "")}
              onClick={() => setTab("tasks")}
            >
              <ListTodo size={15} /> Tasks
            </button>
            <button
              className={"m-tab" + (tab === "backlog" ? " active" : "")}
              onClick={() => setTab("backlog")}
            >
              <Archive size={15} /> Backlog
            </button>
            <button
              className={"m-tab" + (tab === "archive" ? " active" : "")}
              onClick={() => setTab("archive")}
            >
              <CheckCheck size={15} /> Archive
            </button>
            <button
              className={"m-tab" + (tab === "plan" ? " active" : "")}
              onClick={() => setTab("plan")}
            >
              <CalendarDays size={15} /> Today&apos;s Plan
            </button>
          </div>

          {tab === "dashboard" && (
            <Dashboard
              hasTasks={tasksTabTasks.length > 0}
              activeCount={activeTasks.length}
              totalPendingSteps={totalPendingSteps}
              overdue={overdue}
              stalled={stalled}
              onOpenTasks={() => setTab("tasks")}
              onOpenPlan={() => setTab("plan")}
            />
          )}

          {tab === "tasks" && (
            <TaskList
              tasks={tasksTabTasks}
              onToggleStep={handleToggleStep}
              onDelete={handleDeleteTask}
              onAdd={() => setShowAdd(true)}
              onMoveStep={handleMoveStep}
              onSetPriority={handleSetPriority}
            />
          )}

          {tab === "backlog" && (
            <TaskList
              tasks={backlogTabTasks}
              onToggleStep={handleToggleStep}
              onDelete={handleDeleteTask}
              onAdd={() => setShowAdd(true)}
              onMoveStep={handleMoveStep}
              onSetPriority={handleSetPriority}
              variant="backlog"
            />
          )}

          {tab === "archive" && (
            <TaskList
              tasks={archiveTabTasks}
              onToggleStep={handleToggleStep}
              onDelete={handleDeleteTask}
              onAdd={() => setShowAdd(true)}
              onMoveStep={handleMoveStep}
              onSetPriority={handleSetPriority}
              variant="archive"
            />
          )}

          {tab === "plan" && (
            <PlanView
              plan={optimisticPlan}
              planAction={planAction}
              planPending={planPending}
              planError={planState.error}
              hasTasks={activeTasks.length > 0}
              onTogglePlanItem={handleToggleStep}
            />
          )}
        </div>

        <MetricsSidebar metrics={metrics} />
      </div>

      {showAdd && (
        <AddTaskModal
          formRef={addFormRef}
          action={addAction}
          pending={addPending}
          error={addState.error}
          onClose={() => setShowAdd(false)}
        />
      )}
    </div>
  );
}

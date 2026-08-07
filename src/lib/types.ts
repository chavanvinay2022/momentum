export type StepStatus = "pending" | "done";

export type Step = {
  id: string;
  title: string;
  order_index: number;
  estimated_minutes: number | null;
  status: StepStatus;
  completed_at: string | null;
};

export type TaskRow = {
  id: string;
  title: string;
  notes: string | null;
  deadline: string | null;
  assumption: string | null;
  status: "active" | "done" | "archived" | "backlog";
  created_at: string;
  last_activity_at: string;
  steps: Step[];
};

export type DerivedTaskStatus =
  | "active"
  | "overdue"
  | "stalled"
  | "done"
  | "backlog";

export type PlanItemRow = {
  id: string;
  reason: string | null;
  order_index: number;
  step: {
    id: string;
    title: string;
    status: StepStatus;
    estimated_minutes: number | null;
    task: { id: string; title: string } | null;
  } | null;
};

export type DailyPlan = {
  id: string;
  plan_date: string;
  available_minutes: number;
  items: PlanItemRow[];
};

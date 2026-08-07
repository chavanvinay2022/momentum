import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { MomentumApp } from "@/components/momentum-app";
import type { DailyPlan, PlanItemRow, TaskRow } from "@/lib/types";

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: tasks } = await supabase
    .from("tasks")
    .select(
      "id, title, notes, deadline, assumption, status, created_at, last_activity_at, steps(id, title, order_index, estimated_minutes, status, completed_at)",
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .order("order_index", { referencedTable: "steps", ascending: true })
    .returns<TaskRow[]>();

  const today = new Date().toISOString().slice(0, 10);
  const { data: planRow } = await supabase
    .from("daily_plans")
    .select("id, plan_date, available_minutes")
    .eq("user_id", user.id)
    .eq("plan_date", today)
    .maybeSingle();

  let plan: DailyPlan | null = null;
  if (planRow) {
    const { data: items } = await supabase
      .from("plan_items")
      .select(
        "id, reason, order_index, step:steps(id, title, status, estimated_minutes, task:tasks(id, title))",
      )
      .eq("plan_id", planRow.id)
      .order("order_index")
      .returns<PlanItemRow[]>();
    plan = { ...planRow, items: items ?? [] };
  }

  const oneYearAgo = new Date();
  oneYearAgo.setDate(oneYearAgo.getDate() - 365);
  const oneYearAgoIso = oneYearAgo.toISOString();
  const { data: completedSteps } = await supabase
    .from("steps")
    .select("completed_at")
    .eq("user_id", user.id)
    .eq("status", "done")
    .not("completed_at", "is", null)
    .gte("completed_at", oneYearAgoIso);

  const completedAtTimestamps = (completedSteps ?? []).map(
    (s) => s.completed_at!,
  );

  return (
    <MomentumApp
      userEmail={user.email ?? ""}
      tasks={tasks ?? []}
      plan={plan}
      completedAtTimestamps={completedAtTimestamps}
    />
  );
}

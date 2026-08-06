-- Momentum schema: tasks + steps, scoped per-user via Supabase Auth + RLS.
-- Run this in the Supabase SQL editor (or `supabase db push` once you have
-- the CLI linked to your project).

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- tasks
-- ---------------------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  notes text,
  deadline timestamptz,
  -- The AI breakdown's stated assumption when the task/context was
  -- ambiguous (empty when none was needed).
  assumption text,
  status text not null default 'active' check (status in ('active', 'done', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Bumped whenever the task or any of its steps change. Drives the
  -- "stalled 3+ days without activity" dashboard metric.
  last_activity_at timestamptz not null default now()
);

create index if not exists tasks_user_id_status_idx on public.tasks (user_id, status);
create index if not exists tasks_user_id_deadline_idx on public.tasks (user_id, deadline);

alter table public.tasks enable row level security;

create policy "tasks_select_own" on public.tasks
  for select using (auth.uid() = user_id);
create policy "tasks_insert_own" on public.tasks
  for insert with check (auth.uid() = user_id);
create policy "tasks_update_own" on public.tasks
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "tasks_delete_own" on public.tasks
  for delete using (auth.uid() = user_id);

create or replace function public.touch_task()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  new.last_activity_at := now();
  return new;
end;
$$;

drop trigger if exists tasks_touch on public.tasks;
create trigger tasks_touch
  before update on public.tasks
  for each row
  execute function public.touch_task();

-- ---------------------------------------------------------------------------
-- steps
-- ---------------------------------------------------------------------------
create table if not exists public.steps (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  -- Denormalized so Today's Plan can query every pending step for a user
  -- across all tasks in one indexed query, without joining tasks for RLS.
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  order_index int not null,
  estimated_minutes int,
  status text not null default 'pending' check (status in ('pending', 'done')),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists steps_task_id_idx on public.steps (task_id, order_index);
create index if not exists steps_user_id_status_idx on public.steps (user_id, status);

alter table public.steps enable row level security;

create policy "steps_select_own" on public.steps
  for select using (auth.uid() = user_id);
create policy "steps_insert_own" on public.steps
  for insert with check (auth.uid() = user_id);
create policy "steps_update_own" on public.steps
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "steps_delete_own" on public.steps
  for delete using (auth.uid() = user_id);

-- Completing/adding a step counts as activity on the parent task.
create or replace function public.touch_task_on_step_change()
returns trigger
language plpgsql
as $$
begin
  update public.tasks
  set last_activity_at = now()
  where id = coalesce(new.task_id, old.task_id);
  return coalesce(new, old);
end;
$$;

drop trigger if exists steps_touch_task on public.steps;
create trigger steps_touch_task
  after insert or update or delete on public.steps
  for each row
  execute function public.touch_task_on_step_change();

-- ---------------------------------------------------------------------------
-- daily_plans + plan_items — Today's Plan, persisted so it's the same on
-- every device. One plan per user per calendar date; regenerating replaces
-- its items.
-- ---------------------------------------------------------------------------
create table if not exists public.daily_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_date date not null,
  available_minutes int not null,
  created_at timestamptz not null default now(),
  unique (user_id, plan_date)
);

alter table public.daily_plans enable row level security;

create policy "daily_plans_select_own" on public.daily_plans
  for select using (auth.uid() = user_id);
create policy "daily_plans_insert_own" on public.daily_plans
  for insert with check (auth.uid() = user_id);
create policy "daily_plans_update_own" on public.daily_plans
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "daily_plans_delete_own" on public.daily_plans
  for delete using (auth.uid() = user_id);

create table if not exists public.plan_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.daily_plans (id) on delete cascade,
  step_id uuid not null references public.steps (id) on delete cascade,
  -- Denormalized for RLS, same rationale as steps.user_id above.
  user_id uuid not null references auth.users (id) on delete cascade,
  reason text,
  order_index int not null,
  created_at timestamptz not null default now()
);

create index if not exists plan_items_plan_id_idx on public.plan_items (plan_id, order_index);

alter table public.plan_items enable row level security;

create policy "plan_items_select_own" on public.plan_items
  for select using (auth.uid() = user_id);
create policy "plan_items_insert_own" on public.plan_items
  for insert with check (auth.uid() = user_id);
create policy "plan_items_update_own" on public.plan_items
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "plan_items_delete_own" on public.plan_items
  for delete using (auth.uid() = user_id);

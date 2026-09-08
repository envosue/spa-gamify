-- ============================================
-- Migration 007: Activity Logging & Timing
-- Track start/end times for tasks and subtasks,
-- activity log table, admin-only analytics support
-- ============================================

-- 1. Add started_at to daily_task_instances for timing
alter table public.daily_task_instances
  add column if not exists started_at timestamptz;

-- 2. ACTIVITY LOGS table — comprehensive audit trail
create table if not exists public.activity_logs (
  id uuid default gen_random_uuid() primary key,
  actor_id uuid references public.profiles on delete set null,
  action text not null check (action in (
    'task_started', 'task_completed', 'task_verified',
    'subtask_completed', 'subtask_uncompleted',
    'bonus_submitted', 'bonus_verified'
  )),
  daily_instance_id uuid references public.daily_task_instances on delete set null,
  task_id uuid references public.tasks on delete set null,
  subtask_id uuid references public.task_subtasks on delete set null,
  task_title text,
  subtask_title text,
  time_slot text,
  duration_seconds integer, -- time from start to complete (tasks only)
  metadata jsonb default '{}',
  created_at timestamptz not null default now()
);

create index if not exists idx_activity_logs_created_at on public.activity_logs(created_at desc);
create index if not exists idx_activity_logs_actor on public.activity_logs(actor_id);
create index if not exists idx_activity_logs_action on public.activity_logs(action);
create index if not exists idx_activity_logs_task on public.activity_logs(task_id);
create index if not exists idx_activity_logs_instance on public.activity_logs(daily_instance_id);

alter table public.activity_logs enable row level security;

-- Admin-only read access
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'activity_logs' and policyname = 'Admins can view activity logs') then
    create policy "Admins can view activity logs"
      on public.activity_logs for select
      using (
        exists (
          select 1 from public.profiles
          where id = auth.uid() and role = 'admin'
        )
      );
  end if;
end $$;

-- Allow inserts via security definer functions
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'activity_logs' and policyname = 'System can insert activity logs') then
    create policy "System can insert activity logs"
      on public.activity_logs for insert
      with check (true);
  end if;
end $$;

-- 3. FUNCTION: Start a daily task (records started_at + logs it)
create or replace function public.start_daily_task(
  instance_id uuid,
  starter_id uuid
)
returns void as $$
declare
  v_task_title text;
  v_task_id uuid;
  v_time_slot text;
begin
  -- Get task info
  select t.title, dti.task_id, dti.time_slot
  into v_task_title, v_task_id, v_time_slot
  from public.daily_task_instances dti
  join public.tasks t on t.id = dti.task_id
  where dti.id = instance_id
    and dti.status = 'open'
    and dti.started_at is null;

  if v_task_id is null then
    raise exception 'Task not available to start';
  end if;

  -- Set started_at and claim
  update public.daily_task_instances
  set started_at = now(),
      status = 'claimed',
      completed_by = starter_id
  where id = instance_id;

  -- Log the start
  insert into public.activity_logs (actor_id, action, daily_instance_id, task_id, task_title, time_slot)
  values (starter_id, 'task_started', instance_id, v_task_id, v_task_title, v_time_slot);
end;
$$ language plpgsql security definer;

-- 4. Update complete_daily_task to calculate duration and log
create or replace function public.complete_daily_task(
  instance_id uuid,
  completer_id uuid,
  completion_note text default null
)
returns void as $$
declare
  v_started_at timestamptz;
  v_duration integer;
  v_task_title text;
  v_task_id uuid;
  v_time_slot text;
begin
  -- Get current state
  select dti.started_at, t.title, dti.task_id, dti.time_slot
  into v_started_at, v_task_title, v_task_id, v_time_slot
  from public.daily_task_instances dti
  join public.tasks t on t.id = dti.task_id
  where dti.id = instance_id
    and (dti.status = 'open' or (dti.status = 'claimed' and dti.completed_by = completer_id));

  if v_task_id is null then
    raise exception 'Cannot complete this task';
  end if;

  -- Calculate duration if started
  if v_started_at is not null then
    v_duration := extract(epoch from (now() - v_started_at))::integer;
  end if;

  update public.daily_task_instances
  set status = 'pending_verification',
      completed_by = completer_id,
      completed_at = now(),
      note = completion_note,
      -- Set started_at to now if they never pressed Start
      started_at = coalesce(started_at, now())
  where id = instance_id;

  -- Log the completion
  insert into public.activity_logs (actor_id, action, daily_instance_id, task_id, task_title, time_slot, duration_seconds, metadata)
  values (
    completer_id, 'task_completed', instance_id, v_task_id, v_task_title, v_time_slot,
    v_duration,
    case when completion_note is not null then jsonb_build_object('note', completion_note) else '{}' end
  );
end;
$$ language plpgsql security definer;

-- 5. Update verify_daily_task to also log
create or replace function public.verify_daily_task(
  instance_id uuid,
  verifier_id uuid
)
returns void as $$
declare
  v_task_points integer;
  v_completed_by uuid;
  v_new_total integer;
  v_new_tier text;
  v_task_title text;
  v_task_id uuid;
  v_time_slot text;
begin
  select t.points, dti.completed_by, t.title, dti.task_id, dti.time_slot
  into v_task_points, v_completed_by, v_task_title, v_task_id, v_time_slot
  from public.daily_task_instances dti
  join public.tasks t on t.id = dti.task_id
  where dti.id = instance_id and dti.status = 'pending_verification';

  if v_completed_by is null then
    raise exception 'Task not found or not pending verification';
  end if;

  if v_completed_by = verifier_id then
    raise exception 'Cannot verify your own task';
  end if;

  update public.daily_task_instances
  set status = 'verified',
      verified_by = verifier_id,
      verified_at = now(),
      points_awarded = v_task_points
  where id = instance_id;

  -- Award points to completer
  update public.profiles
  set total_points = total_points + v_task_points,
      monthly_points = monthly_points + v_task_points,
      all_time_points = all_time_points + v_task_points
  where id = v_completed_by
  returning total_points into v_new_total;

  v_new_tier := case
    when v_new_total >= 1000 then 'platinum'
    when v_new_total >= 500 then 'gold'
    when v_new_total >= 200 then 'silver'
    when v_new_total >= 50 then 'bronze'
    else 'none'
  end;

  update public.profiles
  set badge_tier = v_new_tier
  where id = v_completed_by;

  -- Give 2 bonus points to verifier
  update public.profiles
  set total_points = total_points + 2,
      monthly_points = monthly_points + 2,
      all_time_points = all_time_points + 2
  where id = verifier_id;

  -- Upsert monthly leaderboard for completer
  insert into public.monthly_leaderboards (year, month, profile_id, full_name, points_earned, tasks_completed)
  values (
    extract(year from now())::integer,
    extract(month from now())::integer,
    v_completed_by,
    (select full_name from public.profiles where id = v_completed_by),
    v_task_points,
    1
  )
  on conflict (year, month, profile_id) do update
  set points_earned = monthly_leaderboards.points_earned + v_task_points,
      tasks_completed = monthly_leaderboards.tasks_completed + 1,
      full_name = excluded.full_name;

  -- Upsert monthly leaderboard for verifier
  insert into public.monthly_leaderboards (year, month, profile_id, full_name, points_earned, tasks_verified)
  values (
    extract(year from now())::integer,
    extract(month from now())::integer,
    verifier_id,
    (select full_name from public.profiles where id = verifier_id),
    2,
    1
  )
  on conflict (year, month, profile_id) do update
  set points_earned = monthly_leaderboards.points_earned + 2,
      tasks_verified = monthly_leaderboards.tasks_verified + 1,
      full_name = excluded.full_name;

  -- Log the verification
  insert into public.activity_logs (actor_id, action, daily_instance_id, task_id, task_title, time_slot)
  values (verifier_id, 'task_verified', instance_id, v_task_id, v_task_title, v_time_slot);
end;
$$ language plpgsql security definer;

-- 6. FUNCTION: Log subtask activity (called from client)
create or replace function public.log_subtask_activity(
  p_actor_id uuid,
  p_action text,
  p_daily_instance_id uuid,
  p_subtask_id uuid
)
returns void as $$
declare
  v_task_id uuid;
  v_task_title text;
  v_subtask_title text;
begin
  select dti.task_id, t.title
  into v_task_id, v_task_title
  from public.daily_task_instances dti
  join public.tasks t on t.id = dti.task_id
  where dti.id = p_daily_instance_id;

  select title into v_subtask_title
  from public.task_subtasks where id = p_subtask_id;

  insert into public.activity_logs (actor_id, action, daily_instance_id, task_id, subtask_id, task_title, subtask_title)
  values (p_actor_id, p_action, p_daily_instance_id, v_task_id, p_subtask_id, v_task_title, v_subtask_title);
end;
$$ language plpgsql security definer;

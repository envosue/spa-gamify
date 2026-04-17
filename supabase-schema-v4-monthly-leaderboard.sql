-- ============================================
-- SPA GAMIFY v4 - Monthly Leaderboard Reset & History
-- Run this AFTER v1, v2, and v3 schemas
-- ============================================

-- 1. MONTHLY LEADERBOARD SNAPSHOTS
create table public.monthly_leaderboards (
  id uuid default gen_random_uuid() primary key,
  year integer not null,
  month integer not null, -- 1-12
  profile_id uuid references public.profiles on delete cascade not null,
  full_name text not null, -- snapshot of name at time of recording
  points_earned integer not null default 0,
  tasks_completed integer not null default 0,
  tasks_verified integer not null default 0,
  rank integer, -- calculated when month closes
  badge_tier text, -- tier at end of month
  created_at timestamptz not null default now(),
  -- One entry per user per month
  unique(year, month, profile_id)
);

alter table public.monthly_leaderboards enable row level security;

create policy "Monthly leaderboards viewable by all authenticated"
  on public.monthly_leaderboards for select
  using (auth.role() = 'authenticated');

create policy "System can insert monthly leaderboards"
  on public.monthly_leaderboards for insert
  with check (true);

create policy "System can update monthly leaderboards"
  on public.monthly_leaderboards for update
  using (true);

-- 2. Add monthly_points column to profiles (resets each month)
alter table public.profiles
  add column if not exists monthly_points integer not null default 0,
  add column if not exists all_time_points integer not null default 0;

-- Backfill: set all_time_points to current total_points
update public.profiles
set all_time_points = total_points,
    monthly_points = total_points;

-- 3. FUNCTION: Update verify_task_completion to also track monthly_points
create or replace function public.verify_task_completion(
  completion_id uuid,
  verifier_id uuid
)
returns void as $$
declare
  v_task_points integer;
  v_completed_by uuid;
  v_new_total integer;
  v_new_tier text;
begin
  select t.points, tc.completed_by
  into v_task_points, v_completed_by
  from public.task_completions tc
  join public.tasks t on t.id = tc.task_id
  where tc.id = completion_id and tc.status = 'pending';

  if v_completed_by is null then
    raise exception 'Completion not found or already processed';
  end if;

  if v_completed_by = verifier_id then
    raise exception 'Cannot verify your own task';
  end if;

  update public.task_completions
  set status = 'verified',
      verified_by = verifier_id,
      verified_at = now(),
      points_awarded = v_task_points
  where id = completion_id;

  -- Add points to completer (total, monthly, and all-time)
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

  -- Upsert monthly leaderboard entry for completer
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

  -- Upsert monthly leaderboard entry for verifier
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
end;
$$ language plpgsql security definer;

-- 4. FUNCTION: Update verify_daily_task to also track monthly_points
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
begin
  select t.points, dti.completed_by
  into v_task_points, v_completed_by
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
end;
$$ language plpgsql security definer;

-- 5. FUNCTION: Monthly reset - snapshot final rankings and reset monthly_points
create or replace function public.reset_monthly_leaderboard()
returns void as $$
declare
  v_year integer;
  v_month integer;
  v_record record;
  v_rank integer := 0;
begin
  -- Determine PREVIOUS month (the one we're closing)
  v_year := extract(year from (now() - interval '1 day'))::integer;
  v_month := extract(month from (now() - interval '1 day'))::integer;

  -- If called on Jan 1, close December of previous year
  -- The above logic handles that automatically since (Jan 1 - 1 day) = Dec 31

  -- Update ranks for the closing month based on points_earned
  v_rank := 0;
  for v_record in
    select id
    from public.monthly_leaderboards
    where year = v_year and month = v_month
    order by points_earned desc, tasks_completed desc
  loop
    v_rank := v_rank + 1;
    update public.monthly_leaderboards
    set rank = v_rank,
        badge_tier = (
          select badge_tier from public.profiles
          where id = (select profile_id from public.monthly_leaderboards where id = v_record.id)
        )
    where id = v_record.id;
  end loop;

  -- Reset monthly_points on all profiles for the new month
  update public.profiles
  set monthly_points = 0;

  -- total_points stays as-is (used for badge progression)
  -- all_time_points stays as-is (cumulative forever)
end;
$$ language plpgsql security definer;

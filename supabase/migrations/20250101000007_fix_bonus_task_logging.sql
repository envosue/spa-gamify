-- ============================================
-- Migration 008: Add activity logging to bonus task verification
-- The original activity_logging migration only covered daily tasks.
-- This adds logging to the bonus task verify function too.
-- ============================================

-- Update verify_task_completion to also log to activity_logs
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
  v_task_title text;
  v_task_id uuid;
begin
  select t.points, tc.completed_by, t.title, tc.task_id
  into v_task_points, v_completed_by, v_task_title, v_task_id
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

  -- Log to activity_logs
  insert into public.activity_logs (actor_id, action, task_id, task_title)
  values (v_completed_by, 'bonus_submitted', v_task_id, v_task_title);

  insert into public.activity_logs (actor_id, action, task_id, task_title)
  values (verifier_id, 'bonus_verified', v_task_id, v_task_title);
end;
$$ language plpgsql security definer;

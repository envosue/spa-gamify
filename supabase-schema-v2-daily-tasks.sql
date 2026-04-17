-- ============================================
-- SPA GAMIFY v2 - Daily Recurring Tasks
-- Run this AFTER the initial schema
-- ============================================

-- 1. SCHEDULED TASKS (templates for recurring daily/weekly tasks)
create table public.scheduled_tasks (
  id uuid default gen_random_uuid() primary key,
  task_id uuid references public.tasks on delete cascade not null,
  recurrence text not null default 'daily' check (recurrence in ('daily', 'weekdays', 'weekends', 'weekly', 'monthly')),
  -- For weekly: which days (0=Sun, 1=Mon, ... 6=Sat), stored as comma-separated
  days_of_week text, -- e.g. '1,2,3,4,5' for weekdays
  time_slot text check (time_slot in ('morning', 'midday', 'evening', 'anytime')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.scheduled_tasks enable row level security;

create policy "Scheduled tasks viewable by all authenticated"
  on public.scheduled_tasks for select
  using (auth.role() = 'authenticated');

create policy "Admins can manage scheduled tasks"
  on public.scheduled_tasks for all
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  );

-- 2. DAILY TASK INSTANCES (generated each day from scheduled_tasks)
create table public.daily_task_instances (
  id uuid default gen_random_uuid() primary key,
  scheduled_task_id uuid references public.scheduled_tasks on delete cascade not null,
  task_id uuid references public.tasks on delete cascade not null,
  task_date date not null default current_date,
  time_slot text check (time_slot in ('morning', 'midday', 'evening', 'anytime')),
  completed_by uuid references public.profiles on delete set null,
  verified_by uuid references public.profiles on delete set null,
  status text not null default 'open' check (status in ('open', 'claimed', 'pending_verification', 'verified', 'missed')),
  note text,
  points_awarded integer not null default 0,
  completed_at timestamptz,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  -- Prevent duplicate instances for same scheduled task on same day
  unique(scheduled_task_id, task_date)
);

alter table public.daily_task_instances enable row level security;

create policy "Daily instances viewable by all authenticated"
  on public.daily_task_instances for select
  using (auth.role() = 'authenticated');

create policy "Authenticated users can claim daily tasks"
  on public.daily_task_instances for update
  using (auth.role() = 'authenticated');

-- 3. FUNCTION: Generate daily task instances for today
create or replace function public.generate_daily_tasks(target_date date default current_date)
returns integer as $$
declare
  v_count integer := 0;
  v_dow integer;
  v_record record;
begin
  -- Day of week: 0 = Sunday, 6 = Saturday
  v_dow := extract(dow from target_date);

  for v_record in
    select st.id as scheduled_task_id, st.task_id, st.time_slot, st.recurrence, st.days_of_week
    from public.scheduled_tasks st
    join public.tasks t on t.id = st.task_id
    where st.is_active = true
      and t.is_active = true
      -- Don't re-generate if already exists for this date
      and not exists (
        select 1 from public.daily_task_instances dti
        where dti.scheduled_task_id = st.id and dti.task_date = target_date
      )
  loop
    -- Check if this task should run on this day
    if (
      v_record.recurrence = 'daily'
      or (v_record.recurrence = 'weekdays' and v_dow between 1 and 5)
      or (v_record.recurrence = 'weekends' and v_dow in (0, 6))
      or (v_record.recurrence = 'weekly' and v_record.days_of_week is not null
          and v_dow::text = any(string_to_array(v_record.days_of_week, ',')))
      or (v_record.recurrence = 'monthly' and extract(day from target_date) = 1)
    ) then
      insert into public.daily_task_instances (scheduled_task_id, task_id, task_date, time_slot)
      values (v_record.scheduled_task_id, v_record.task_id, target_date, v_record.time_slot);
      v_count := v_count + 1;
    end if;
  end loop;

  return v_count;
end;
$$ language plpgsql security definer;

-- 4. FUNCTION: Claim a daily task
create or replace function public.claim_daily_task(
  instance_id uuid,
  claimer_id uuid
)
returns void as $$
begin
  update public.daily_task_instances
  set status = 'claimed',
      completed_by = claimer_id
  where id = instance_id
    and status = 'open';

  if not found then
    raise exception 'Task is no longer available';
  end if;
end;
$$ language plpgsql security definer;

-- 5. FUNCTION: Mark daily task as done (pending verification)
create or replace function public.complete_daily_task(
  instance_id uuid,
  completer_id uuid,
  completion_note text default null
)
returns void as $$
begin
  update public.daily_task_instances
  set status = 'pending_verification',
      completed_by = completer_id,
      completed_at = now(),
      note = completion_note
  where id = instance_id
    and (status = 'open' or (status = 'claimed' and completed_by = completer_id));

  if not found then
    raise exception 'Cannot complete this task';
  end if;
end;
$$ language plpgsql security definer;

-- 6. FUNCTION: Verify a daily task (peer verification)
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
  -- Get details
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

  -- Update the instance
  update public.daily_task_instances
  set status = 'verified',
      verified_by = verifier_id,
      verified_at = now(),
      points_awarded = v_task_points
  where id = instance_id;

  -- Award points to completer
  update public.profiles
  set total_points = total_points + v_task_points
  where id = v_completed_by
  returning total_points into v_new_total;

  -- Update badge tier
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
  set total_points = total_points + 2
  where id = verifier_id;
end;
$$ language plpgsql security definer;

-- 7. SEED: Create spa-specific recurring tasks
-- First, add the tasks to the tasks table
insert into public.tasks (title, description, category_id, points, is_active, is_recurring) values
  ('Open Spa - Full Checklist', 'Turn on lights, check HVAC, unlock doors, prep reception, start music, check appointment schedule', (select id from public.task_categories where name = 'Operations'), 15, true, true),
  ('Close Spa - Full Checklist', 'Lock doors, turn off equipment, secure register, set alarm, final walkthrough', (select id from public.task_categories where name = 'Operations'), 15, true, true),
  ('Clean Front Lobby & Reception', 'Vacuum, wipe surfaces, organize magazines, tidy retail display, clean glass doors', (select id from public.task_categories where name = 'Operations'), 10, true, true),
  ('Clean Break Room', 'Wipe counters, clean microwave, empty trash, restock supplies, clean sink', (select id from public.task_categories where name = 'Operations'), 10, true, true),
  ('Verify Supplies in All Rooms', 'Check towels, robes, oils, lotions, candles, and sheets in every treatment room', (select id from public.task_categories where name = 'Operations'), 20, true, true),
  ('Clean & Restock Restrooms', 'Deep clean toilets, sinks, mirrors; restock soap, paper towels, and amenities', (select id from public.task_categories where name = 'Operations'), 10, true, true),
  ('Laundry - Wash & Fold', 'Complete one full cycle: wash, dry, fold towels/robes and restock linen closet', (select id from public.task_categories where name = 'Operations'), 10, true, true),
  ('Midday Room Reset', 'Quick reset of all treatment rooms between morning and afternoon appointments', (select id from public.task_categories where name = 'Operations'), 10, true, true),
  ('Check Retail Inventory', 'Verify retail product stock, note low items, update display', (select id from public.task_categories where name = 'Operations'), 15, true, true),
  ('End-of-Day Equipment Check', 'Turn off steamers, warmers, UV sanitizers; clean and store tools', (select id from public.task_categories where name = 'Operations'), 10, true, true);

-- Now schedule them as daily recurring
insert into public.scheduled_tasks (task_id, recurrence, time_slot) values
  ((select id from public.tasks where title = 'Open Spa - Full Checklist'), 'daily', 'morning'),
  ((select id from public.tasks where title = 'Close Spa - Full Checklist'), 'daily', 'evening'),
  ((select id from public.tasks where title = 'Clean Front Lobby & Reception'), 'daily', 'morning'),
  ((select id from public.tasks where title = 'Clean Break Room'), 'daily', 'midday'),
  ((select id from public.tasks where title = 'Verify Supplies in All Rooms'), 'daily', 'morning'),
  ((select id from public.tasks where title = 'Clean & Restock Restrooms'), 'daily', 'midday'),
  ((select id from public.tasks where title = 'Laundry - Wash & Fold'), 'daily', 'midday'),
  ((select id from public.tasks where title = 'Midday Room Reset'), 'weekdays', 'midday'),
  ((select id from public.tasks where title = 'Check Retail Inventory'), 'weekdays', 'evening'),
  ((select id from public.tasks where title = 'End-of-Day Equipment Check'), 'daily', 'evening');

-- Generate today's instances immediately
select public.generate_daily_tasks(current_date);

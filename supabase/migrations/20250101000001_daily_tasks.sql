-- ============================================
-- Migration 002: Daily Recurring Tasks
-- Scheduled tasks, daily instances, generation/claim/complete functions
-- ============================================

-- 1. SCHEDULED TASKS (templates for recurring daily/weekly tasks)
create table if not exists public.scheduled_tasks (
  id uuid default gen_random_uuid() primary key,
  task_id uuid references public.tasks on delete cascade not null,
  recurrence text not null default 'daily' check (recurrence in ('daily', 'weekdays', 'weekends', 'weekly', 'monthly')),
  days_of_week text,
  time_slot text check (time_slot in ('morning', 'midday', 'evening', 'anytime')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.scheduled_tasks enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'scheduled_tasks' and policyname = 'Scheduled tasks viewable by all authenticated') then
    create policy "Scheduled tasks viewable by all authenticated"
      on public.scheduled_tasks for select
      using (auth.role() = 'authenticated');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'scheduled_tasks' and policyname = 'Admins can manage scheduled tasks') then
    create policy "Admins can manage scheduled tasks"
      on public.scheduled_tasks for all
      using (
        exists (
          select 1 from public.profiles
          where id = auth.uid() and role = 'admin'
        )
      );
  end if;
end $$;

-- 2. DAILY TASK INSTANCES (generated each day from scheduled_tasks)
create table if not exists public.daily_task_instances (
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
  unique(scheduled_task_id, task_date)
);

alter table public.daily_task_instances enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'daily_task_instances' and policyname = 'Daily instances viewable by all authenticated') then
    create policy "Daily instances viewable by all authenticated"
      on public.daily_task_instances for select
      using (auth.role() = 'authenticated');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'daily_task_instances' and policyname = 'Authenticated users can claim daily tasks') then
    create policy "Authenticated users can claim daily tasks"
      on public.daily_task_instances for update
      using (auth.role() = 'authenticated');
  end if;
end $$;

-- 3. FUNCTION: Generate daily task instances
create or replace function public.generate_daily_tasks(target_date date default current_date)
returns integer as $$
declare
  v_count integer := 0;
  v_dow integer;
  v_record record;
begin
  v_dow := extract(dow from target_date);

  for v_record in
    select st.id as scheduled_task_id, st.task_id, st.time_slot, st.recurrence, st.days_of_week
    from public.scheduled_tasks st
    join public.tasks t on t.id = st.task_id
    where st.is_active = true
      and t.is_active = true
      and not exists (
        select 1 from public.daily_task_instances dti
        where dti.scheduled_task_id = st.id and dti.task_date = target_date
      )
  loop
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

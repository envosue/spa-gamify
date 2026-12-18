-- 20250101000009_assigned_daily_tasks.sql
--
-- RECONSTRUCTED 2026-12-17 from the live Supabase database (schema + function
-- definitions). The original file was lost; it was applied by hand, so
-- supabase_migrations.schema_migrations has no stored SQL for it.
-- Safe to re-run (IF NOT EXISTS / CREATE OR REPLACE). Do not expect it to be
-- byte-identical to the original.
--
-- What it does:
--   1. scheduled_tasks.assigned_to: optional default owner of a recurring task.
--   2. generate_daily_tasks: instances for an assigned task are created already
--      'claimed' with completed_by = the owner (otherwise 'open', as before).
--   3. reassign_daily_task: admin/lead moves an open or claimed instance to a
--      named person (sets completed_by and status 'claimed').

-- 1. Default owner on the recurring-task template
alter table public.scheduled_tasks
  add column if not exists assigned_to uuid references public.profiles(id) on delete set null;

-- 2. Generate daily instances, pre-claimed for the assigned owner
create or replace function public.generate_daily_tasks(target_date date default current_date)
returns integer
language plpgsql
security definer
as $function$
declare
  v_count integer := 0;
  v_dow integer;
  v_record record;
begin
  v_dow := extract(dow from target_date);

  for v_record in
    select st.id as scheduled_task_id,
           st.task_id,
           st.time_slot,
           st.recurrence,
           st.days_of_week,
           st.assigned_to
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
      insert into public.daily_task_instances
        (scheduled_task_id, task_id, task_date, time_slot, completed_by, status)
      values (
        v_record.scheduled_task_id,
        v_record.task_id,
        target_date,
        v_record.time_slot,
        v_record.assigned_to,
        case when v_record.assigned_to is not null then 'claimed' else 'open' end
      );
      v_count := v_count + 1;
    end if;
  end loop;

  return v_count;
end;
$function$;

-- 3. Reassign one day's instance to a named person
create or replace function public.reassign_daily_task(instance_id uuid, new_assignee uuid)
returns void
language plpgsql
security definer
as $function$
begin
  update public.daily_task_instances
  set completed_by = new_assignee,
      status = 'claimed'
  where id = instance_id
    and status in ('open', 'claimed');

  if not found then
    raise exception 'Task instance not found or already in progress/completed';
  end if;
end;
$function$;

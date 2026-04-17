-- ============================================
-- Migration 003: Subtasks for Daily Checklists
-- Subtask definitions and per-instance completion tracking
-- ============================================

-- 1. TASK SUBTASKS (checklist items within a task)
create table if not exists public.task_subtasks (
  id uuid default gen_random_uuid() primary key,
  task_id uuid references public.tasks on delete cascade not null,
  title text not null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.task_subtasks enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'task_subtasks' and policyname = 'Subtasks viewable by all authenticated') then
    create policy "Subtasks viewable by all authenticated"
      on public.task_subtasks for select
      using (auth.role() = 'authenticated');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'task_subtasks' and policyname = 'Admins can manage subtasks') then
    create policy "Admins can manage subtasks"
      on public.task_subtasks for all
      using (
        exists (
          select 1 from public.profiles
          where id = auth.uid() and role = 'admin'
        )
      );
  end if;
end $$;

-- 2. DAILY SUBTASK COMPLETIONS
create table if not exists public.daily_subtask_completions (
  id uuid default gen_random_uuid() primary key,
  daily_instance_id uuid references public.daily_task_instances on delete cascade not null,
  subtask_id uuid references public.task_subtasks on delete cascade not null,
  completed_by uuid references public.profiles on delete set null,
  completed_at timestamptz not null default now(),
  unique(daily_instance_id, subtask_id)
);

alter table public.daily_subtask_completions enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'daily_subtask_completions' and policyname = 'Subtask completions viewable by all authenticated') then
    create policy "Subtask completions viewable by all authenticated"
      on public.daily_subtask_completions for select
      using (auth.role() = 'authenticated');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'daily_subtask_completions' and policyname = 'Authenticated users can complete subtasks') then
    create policy "Authenticated users can complete subtasks"
      on public.daily_subtask_completions for insert
      with check (auth.uid() = completed_by);
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'daily_subtask_completions' and policyname = 'Authenticated users can uncomplete subtasks') then
    create policy "Authenticated users can uncomplete subtasks"
      on public.daily_subtask_completions for delete
      using (auth.role() = 'authenticated');
  end if;
end $$;

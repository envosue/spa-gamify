-- ============================================
-- SPA GAMIFY v3 - Subtasks for Daily Checklists
-- Run this AFTER v1 and v2 schemas
-- ============================================

-- 1. TASK SUBTASKS (checklist items within a task)
create table public.task_subtasks (
  id uuid default gen_random_uuid() primary key,
  task_id uuid references public.tasks on delete cascade not null,
  title text not null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.task_subtasks enable row level security;

create policy "Subtasks viewable by all authenticated"
  on public.task_subtasks for select
  using (auth.role() = 'authenticated');

create policy "Admins can manage subtasks"
  on public.task_subtasks for all
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  );

-- 2. DAILY SUBTASK COMPLETIONS (tracks which subtasks are checked for each daily instance)
create table public.daily_subtask_completions (
  id uuid default gen_random_uuid() primary key,
  daily_instance_id uuid references public.daily_task_instances on delete cascade not null,
  subtask_id uuid references public.task_subtasks on delete cascade not null,
  completed_by uuid references public.profiles on delete set null,
  completed_at timestamptz not null default now(),
  -- One check per subtask per daily instance
  unique(daily_instance_id, subtask_id)
);

alter table public.daily_subtask_completions enable row level security;

create policy "Subtask completions viewable by all authenticated"
  on public.daily_subtask_completions for select
  using (auth.role() = 'authenticated');

create policy "Authenticated users can complete subtasks"
  on public.daily_subtask_completions for insert
  with check (auth.uid() = completed_by);

create policy "Authenticated users can uncomplete subtasks"
  on public.daily_subtask_completions for delete
  using (auth.role() = 'authenticated');

-- 3. SEED: Add subtasks for existing spa tasks

-- Open Spa subtasks
insert into public.task_subtasks (task_id, title, sort_order) values
  ((select id from public.tasks where title = 'Open Spa - Full Checklist'), 'Turn on all lights', 1),
  ((select id from public.tasks where title = 'Open Spa - Full Checklist'), 'Check HVAC / thermostat settings', 2),
  ((select id from public.tasks where title = 'Open Spa - Full Checklist'), 'Unlock front doors', 3),
  ((select id from public.tasks where title = 'Open Spa - Full Checklist'), 'Power on reception computer & POS', 4),
  ((select id from public.tasks where title = 'Open Spa - Full Checklist'), 'Start background music', 5),
  ((select id from public.tasks where title = 'Open Spa - Full Checklist'), 'Review today''s appointment schedule', 6),
  ((select id from public.tasks where title = 'Open Spa - Full Checklist'), 'Light candles / turn on diffusers', 7),
  ((select id from public.tasks where title = 'Open Spa - Full Checklist'), 'Check voicemail & messages', 8);

-- Close Spa subtasks
insert into public.task_subtasks (task_id, title, sort_order) values
  ((select id from public.tasks where title = 'Close Spa - Full Checklist'), 'Lock front doors', 1),
  ((select id from public.tasks where title = 'Close Spa - Full Checklist'), 'Turn off all equipment & steamers', 2),
  ((select id from public.tasks where title = 'Close Spa - Full Checklist'), 'Close out register / reconcile POS', 3),
  ((select id from public.tasks where title = 'Close Spa - Full Checklist'), 'Blow out candles / turn off diffusers', 4),
  ((select id from public.tasks where title = 'Close Spa - Full Checklist'), 'Set alarm system', 5),
  ((select id from public.tasks where title = 'Close Spa - Full Checklist'), 'Final walkthrough of all rooms', 6),
  ((select id from public.tasks where title = 'Close Spa - Full Checklist'), 'Turn off lights & HVAC', 7),
  ((select id from public.tasks where title = 'Close Spa - Full Checklist'), 'Lock back door / exit', 8);

-- Clean Front Lobby subtasks
insert into public.task_subtasks (task_id, title, sort_order) values
  ((select id from public.tasks where title = 'Clean Front Lobby & Reception'), 'Vacuum / sweep floors', 1),
  ((select id from public.tasks where title = 'Clean Front Lobby & Reception'), 'Wipe reception desk & surfaces', 2),
  ((select id from public.tasks where title = 'Clean Front Lobby & Reception'), 'Organize magazines & brochures', 3),
  ((select id from public.tasks where title = 'Clean Front Lobby & Reception'), 'Tidy retail product display', 4),
  ((select id from public.tasks where title = 'Clean Front Lobby & Reception'), 'Clean glass doors & windows', 5),
  ((select id from public.tasks where title = 'Clean Front Lobby & Reception'), 'Empty trash cans', 6);

-- Clean Break Room subtasks
insert into public.task_subtasks (task_id, title, sort_order) values
  ((select id from public.tasks where title = 'Clean Break Room'), 'Wipe countertops & table', 1),
  ((select id from public.tasks where title = 'Clean Break Room'), 'Clean microwave inside & out', 2),
  ((select id from public.tasks where title = 'Clean Break Room'), 'Empty trash & replace liner', 3),
  ((select id from public.tasks where title = 'Clean Break Room'), 'Restock paper towels & soap', 4),
  ((select id from public.tasks where title = 'Clean Break Room'), 'Clean sink & faucet', 5),
  ((select id from public.tasks where title = 'Clean Break Room'), 'Wipe fridge handle & check for expired items', 6);

-- Verify Supplies subtasks
insert into public.task_subtasks (task_id, title, sort_order) values
  ((select id from public.tasks where title = 'Verify Supplies in All Rooms'), 'Check towel stock in each room', 1),
  ((select id from public.tasks where title = 'Verify Supplies in All Rooms'), 'Check robe availability', 2),
  ((select id from public.tasks where title = 'Verify Supplies in All Rooms'), 'Verify massage oils & lotions', 3),
  ((select id from public.tasks where title = 'Verify Supplies in All Rooms'), 'Check candle / diffuser supplies', 4),
  ((select id from public.tasks where title = 'Verify Supplies in All Rooms'), 'Verify fresh sheets on beds', 5),
  ((select id from public.tasks where title = 'Verify Supplies in All Rooms'), 'Note any low items on restock list', 6);

-- Clean Restrooms subtasks
insert into public.task_subtasks (task_id, title, sort_order) values
  ((select id from public.tasks where title = 'Clean & Restock Restrooms'), 'Scrub toilets & urinals', 1),
  ((select id from public.tasks where title = 'Clean & Restock Restrooms'), 'Clean sinks & mirrors', 2),
  ((select id from public.tasks where title = 'Clean & Restock Restrooms'), 'Mop floors', 3),
  ((select id from public.tasks where title = 'Clean & Restock Restrooms'), 'Restock toilet paper', 4),
  ((select id from public.tasks where title = 'Clean & Restock Restrooms'), 'Restock hand soap & paper towels', 5),
  ((select id from public.tasks where title = 'Clean & Restock Restrooms'), 'Refill amenities (lotion, mouthwash)', 6);

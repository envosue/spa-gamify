-- ============================================
-- Migration 005: Seed Data
-- Default categories, tasks, badges, rewards, scheduled tasks, subtasks
-- All inserts are idempotent (skip if data exists)
-- ============================================

-- 1. CATEGORIES
insert into public.task_categories (name, icon, color)
select * from (values
  ('Service', 'sparkles', '#8b5cf6'),
  ('Operations', 'wrench', '#f59e0b'),
  ('Client Care', 'heart', '#ec4899'),
  ('Training', 'book-open', '#3b82f6')
) as v(name, icon, color)
where not exists (select 1 from public.task_categories limit 1);

-- 2. BONUS TASKS
insert into public.tasks (title, description, category_id, points, is_recurring)
select v.title, v.description, tc.id, v.points, v.is_recurring
from (values
  ('Complete an upsell', 'Successfully upsell a service or product to a client', 'Service', 15, true),
  ('Restock station supplies', 'Fully restock your station with fresh towels and products', 'Operations', 10, true),
  ('Collect a 5-star review', 'Get a client to leave a 5-star review on Google or Yelp', 'Client Care', 25, true),
  ('Rebook a client', 'Successfully rebook a client for their next appointment', 'Client Care', 20, true),
  ('Deep clean treatment room', 'Full sanitize and deep clean of a treatment room', 'Operations', 15, true),
  ('Complete training module', 'Finish an assigned training video or course', 'Training', 30, false),
  ('Client follow-up call', 'Make a follow-up call to a recent client', 'Client Care', 15, true),
  ('Retail product sale', 'Sell a retail product to a client', 'Service', 20, true)
) as v(title, description, category, points, is_recurring)
join public.task_categories tc on tc.name = v.category
where not exists (select 1 from public.tasks where title = v.title);

-- 3. DAILY TASKS (templates used for scheduling)
insert into public.tasks (title, description, category_id, points, is_active, is_recurring)
select v.title, v.description, tc.id, v.points, true, true
from (values
  ('Open Spa - Full Checklist', 'Turn on lights, check HVAC, unlock doors, prep reception, start music, check appointment schedule', 'Operations', 15),
  ('Close Spa - Full Checklist', 'Lock doors, turn off equipment, secure register, set alarm, final walkthrough', 'Operations', 15),
  ('Clean Front Lobby & Reception', 'Vacuum, wipe surfaces, organize magazines, tidy retail display, clean glass doors', 'Operations', 10),
  ('Clean Break Room', 'Wipe counters, clean microwave, empty trash, restock supplies, clean sink', 'Operations', 10),
  ('Verify Supplies in All Rooms', 'Check towels, robes, oils, lotions, candles, and sheets in every treatment room', 'Operations', 20),
  ('Clean & Restock Restrooms', 'Deep clean toilets, sinks, mirrors; restock soap, paper towels, and amenities', 'Operations', 10),
  ('Laundry - Wash & Fold', 'Complete one full cycle: wash, dry, fold towels/robes and restock linen closet', 'Operations', 10),
  ('Midday Room Reset', 'Quick reset of all treatment rooms between morning and afternoon appointments', 'Operations', 10),
  ('Check Retail Inventory', 'Verify retail product stock, note low items, update display', 'Operations', 15),
  ('End-of-Day Equipment Check', 'Turn off steamers, warmers, UV sanitizers; clean and store tools', 'Operations', 10)
) as v(title, description, category, points)
join public.task_categories tc on tc.name = v.category
where not exists (select 1 from public.tasks where title = v.title);

-- 4. BADGES
insert into public.badges (name, description, tier, points_required, icon)
select * from (values
  ('Rising Star', 'Earned your first 50 points', 'bronze', 50, 'star'),
  ('Team Player', 'Reached 200 points', 'silver', 200, 'users'),
  ('Spa Champion', 'Reached 500 points', 'gold', 500, 'trophy'),
  ('Legendary', 'Reached 1000 points - you are a legend!', 'platinum', 1000, 'crown')
) as v(name, description, tier, points_required, icon)
where not exists (select 1 from public.badges limit 1);

-- 5. REWARDS
insert into public.rewards (title, description, points_cost, icon)
select * from (values
  ('Free Lunch', 'Enjoy a free lunch on us!', 100, 'utensils'),
  ('Half Day Off', 'Take a half day off with pay', 300, 'sun'),
  ('Spa Treatment', 'Get a complimentary spa treatment of your choice', 500, 'sparkles'),
  ('Gift Card $50', '$50 gift card to your favorite store', 250, 'credit-card'),
  ('Parking Spot', 'Reserved premium parking spot for a week', 150, 'car')
) as v(title, description, points_cost, icon)
where not exists (select 1 from public.rewards limit 1);

-- 6. SCHEDULED TASKS (daily recurring)
insert into public.scheduled_tasks (task_id, recurrence, time_slot)
select t.id, v.recurrence, v.time_slot
from (values
  ('Open Spa - Full Checklist', 'daily', 'morning'),
  ('Close Spa - Full Checklist', 'daily', 'evening'),
  ('Clean Front Lobby & Reception', 'daily', 'morning'),
  ('Clean Break Room', 'daily', 'midday'),
  ('Verify Supplies in All Rooms', 'daily', 'morning'),
  ('Clean & Restock Restrooms', 'daily', 'midday'),
  ('Laundry - Wash & Fold', 'daily', 'midday'),
  ('Midday Room Reset', 'weekdays', 'midday'),
  ('Check Retail Inventory', 'weekdays', 'evening'),
  ('End-of-Day Equipment Check', 'daily', 'evening')
) as v(title, recurrence, time_slot)
join public.tasks t on t.title = v.title
where not exists (
  select 1 from public.scheduled_tasks st where st.task_id = t.id
);

-- 7. SUBTASKS
-- Helper: only insert subtasks if none exist for a given task
do $$
declare
  v_task_id uuid;
begin
  -- Open Spa subtasks
  select id into v_task_id from public.tasks where title = 'Open Spa - Full Checklist';
  if v_task_id is not null and not exists (select 1 from public.task_subtasks where task_id = v_task_id) then
    insert into public.task_subtasks (task_id, title, sort_order) values
      (v_task_id, 'Turn on all lights', 1),
      (v_task_id, 'Check HVAC / thermostat settings', 2),
      (v_task_id, 'Unlock front doors', 3),
      (v_task_id, 'Power on reception computer & POS', 4),
      (v_task_id, 'Start background music', 5),
      (v_task_id, 'Review today''s appointment schedule', 6),
      (v_task_id, 'Light candles / turn on diffusers', 7),
      (v_task_id, 'Check voicemail & messages', 8);
  end if;

  -- Close Spa subtasks
  select id into v_task_id from public.tasks where title = 'Close Spa - Full Checklist';
  if v_task_id is not null and not exists (select 1 from public.task_subtasks where task_id = v_task_id) then
    insert into public.task_subtasks (task_id, title, sort_order) values
      (v_task_id, 'Lock front doors', 1),
      (v_task_id, 'Turn off all equipment & steamers', 2),
      (v_task_id, 'Close out register / reconcile POS', 3),
      (v_task_id, 'Blow out candles / turn off diffusers', 4),
      (v_task_id, 'Set alarm system', 5),
      (v_task_id, 'Final walkthrough of all rooms', 6),
      (v_task_id, 'Turn off lights & HVAC', 7),
      (v_task_id, 'Lock back door / exit', 8);
  end if;

  -- Clean Front Lobby subtasks
  select id into v_task_id from public.tasks where title = 'Clean Front Lobby & Reception';
  if v_task_id is not null and not exists (select 1 from public.task_subtasks where task_id = v_task_id) then
    insert into public.task_subtasks (task_id, title, sort_order) values
      (v_task_id, 'Vacuum / sweep floors', 1),
      (v_task_id, 'Wipe reception desk & surfaces', 2),
      (v_task_id, 'Organize magazines & brochures', 3),
      (v_task_id, 'Tidy retail product display', 4),
      (v_task_id, 'Clean glass doors & windows', 5),
      (v_task_id, 'Empty trash cans', 6);
  end if;

  -- Clean Break Room subtasks
  select id into v_task_id from public.tasks where title = 'Clean Break Room';
  if v_task_id is not null and not exists (select 1 from public.task_subtasks where task_id = v_task_id) then
    insert into public.task_subtasks (task_id, title, sort_order) values
      (v_task_id, 'Wipe countertops & table', 1),
      (v_task_id, 'Clean microwave inside & out', 2),
      (v_task_id, 'Empty trash & replace liner', 3),
      (v_task_id, 'Restock paper towels & soap', 4),
      (v_task_id, 'Clean sink & faucet', 5),
      (v_task_id, 'Wipe fridge handle & check for expired items', 6);
  end if;

  -- Verify Supplies subtasks
  select id into v_task_id from public.tasks where title = 'Verify Supplies in All Rooms';
  if v_task_id is not null and not exists (select 1 from public.task_subtasks where task_id = v_task_id) then
    insert into public.task_subtasks (task_id, title, sort_order) values
      (v_task_id, 'Check towel stock in each room', 1),
      (v_task_id, 'Check robe availability', 2),
      (v_task_id, 'Verify massage oils & lotions', 3),
      (v_task_id, 'Check candle / diffuser supplies', 4),
      (v_task_id, 'Verify fresh sheets on beds', 5),
      (v_task_id, 'Note any low items on restock list', 6);
  end if;

  -- Clean Restrooms subtasks
  select id into v_task_id from public.tasks where title = 'Clean & Restock Restrooms';
  if v_task_id is not null and not exists (select 1 from public.task_subtasks where task_id = v_task_id) then
    insert into public.task_subtasks (task_id, title, sort_order) values
      (v_task_id, 'Scrub toilets & urinals', 1),
      (v_task_id, 'Clean sinks & mirrors', 2),
      (v_task_id, 'Mop floors', 3),
      (v_task_id, 'Restock toilet paper', 4),
      (v_task_id, 'Restock hand soap & paper towels', 5),
      (v_task_id, 'Refill amenities (lotion, mouthwash)', 6);
  end if;
end $$;

-- 8. Backfill: sync all_time_points and monthly_points from total_points
-- Only runs if all_time_points is still 0 (first time running migration)
update public.profiles
set all_time_points = total_points,
    monthly_points = total_points
where all_time_points = 0 and total_points > 0;

-- 9. Generate today's daily task instances
select public.generate_daily_tasks(current_date);

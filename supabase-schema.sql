-- ============================================
-- SPA GAMIFY - Database Schema for Supabase
-- Run this in your Supabase SQL Editor
-- ============================================

-- 1. PROFILES (extends Supabase auth.users)
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text not null,
  avatar_url text,
  role text not null default 'employee' check (role in ('employee', 'admin')),
  total_points integer not null default 0,
  current_streak integer not null default 0,
  badge_tier text not null default 'none' check (badge_tier in ('none', 'bronze', 'silver', 'gold', 'platinum')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Profiles are viewable by all authenticated users"
  on public.profiles for select
  using (auth.role() = 'authenticated');

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

create policy "Allow insert for authenticated users"
  on public.profiles for insert
  with check (auth.uid() = id);

-- 2. TASK CATEGORIES
create table public.task_categories (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  icon text not null default 'star',
  color text not null default '#22c55e',
  created_at timestamptz not null default now()
);

alter table public.task_categories enable row level security;

create policy "Categories viewable by all authenticated"
  on public.task_categories for select
  using (auth.role() = 'authenticated');

create policy "Admins can manage categories"
  on public.task_categories for all
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  );

-- 3. TASKS (templates that can be completed)
create table public.tasks (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  description text,
  category_id uuid references public.task_categories on delete set null,
  points integer not null default 10,
  is_active boolean not null default true,
  is_recurring boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.tasks enable row level security;

create policy "Tasks viewable by all authenticated"
  on public.tasks for select
  using (auth.role() = 'authenticated');

create policy "Admins can manage tasks"
  on public.tasks for all
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  );

-- 4. TASK COMPLETIONS (an employee claims they finished a task)
create table public.task_completions (
  id uuid default gen_random_uuid() primary key,
  task_id uuid references public.tasks on delete cascade not null,
  completed_by uuid references public.profiles on delete cascade not null,
  verified_by uuid references public.profiles on delete set null,
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  note text,
  points_awarded integer not null default 0,
  completed_at timestamptz not null default now(),
  verified_at timestamptz
);

alter table public.task_completions enable row level security;

create policy "Completions viewable by all authenticated"
  on public.task_completions for select
  using (auth.role() = 'authenticated');

create policy "Authenticated users can create completions"
  on public.task_completions for insert
  with check (auth.uid() = completed_by);

create policy "Can verify others completions"
  on public.task_completions for update
  using (
    auth.role() = 'authenticated'
    and completed_by != auth.uid()
  );

-- 5. REWARDS (redeemable items)
create table public.rewards (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  description text,
  points_cost integer not null,
  icon text not null default 'gift',
  is_active boolean not null default true,
  quantity_available integer, -- null = unlimited
  created_at timestamptz not null default now()
);

alter table public.rewards enable row level security;

create policy "Rewards viewable by all authenticated"
  on public.rewards for select
  using (auth.role() = 'authenticated');

create policy "Admins can manage rewards"
  on public.rewards for all
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  );

-- 6. REWARD REDEMPTIONS
create table public.redemptions (
  id uuid default gen_random_uuid() primary key,
  reward_id uuid references public.rewards on delete cascade not null,
  redeemed_by uuid references public.profiles on delete cascade not null,
  points_spent integer not null,
  status text not null default 'pending' check (status in ('pending', 'fulfilled', 'cancelled')),
  redeemed_at timestamptz not null default now(),
  fulfilled_at timestamptz
);

alter table public.redemptions enable row level security;

create policy "Users see own redemptions"
  on public.redemptions for select
  using (auth.uid() = redeemed_by);

create policy "Admins see all redemptions"
  on public.redemptions for select
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  );

create policy "Authenticated users can redeem"
  on public.redemptions for insert
  with check (auth.uid() = redeemed_by);

create policy "Admins can update redemptions"
  on public.redemptions for update
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    )
  );

-- 7. BADGE DEFINITIONS
create table public.badges (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  description text,
  tier text not null check (tier in ('bronze', 'silver', 'gold', 'platinum')),
  points_required integer not null,
  icon text not null default 'award',
  created_at timestamptz not null default now()
);

alter table public.badges enable row level security;

create policy "Badges viewable by all authenticated"
  on public.badges for select
  using (auth.role() = 'authenticated');

-- 8. FUNCTION: Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.email),
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 9. FUNCTION: Award points and update badge tier on verification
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
  -- Get task points and who completed it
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

  -- Update the completion
  update public.task_completions
  set status = 'verified',
      verified_by = verifier_id,
      verified_at = now(),
      points_awarded = v_task_points
  where id = completion_id;

  -- Add points to the employee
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

  -- Give 2 bonus points to the verifier for helping
  update public.profiles
  set total_points = total_points + 2
  where id = verifier_id;
end;
$$ language plpgsql security definer;

-- 10. SEED DATA: Default categories
insert into public.task_categories (name, icon, color) values
  ('Service', 'sparkles', '#8b5cf6'),
  ('Operations', 'wrench', '#f59e0b'),
  ('Client Care', 'heart', '#ec4899'),
  ('Training', 'book-open', '#3b82f6');

-- 11. SEED DATA: Sample tasks
insert into public.tasks (title, description, category_id, points, is_recurring) values
  ('Complete an upsell', 'Successfully upsell a service or product to a client', (select id from public.task_categories where name = 'Service'), 15, true),
  ('Restock station supplies', 'Fully restock your station with fresh towels and products', (select id from public.task_categories where name = 'Operations'), 10, true),
  ('Collect a 5-star review', 'Get a client to leave a 5-star review on Google or Yelp', (select id from public.task_categories where name = 'Client Care'), 25, true),
  ('Rebook a client', 'Successfully rebook a client for their next appointment', (select id from public.task_categories where name = 'Client Care'), 20, true),
  ('Deep clean treatment room', 'Full sanitize and deep clean of a treatment room', (select id from public.task_categories where name = 'Operations'), 15, true),
  ('Complete training module', 'Finish an assigned training video or course', (select id from public.task_categories where name = 'Training'), 30, false),
  ('Opening duties', 'Complete all opening checklist items', (select id from public.task_categories where name = 'Operations'), 10, true),
  ('Closing duties', 'Complete all closing checklist items', (select id from public.task_categories where name = 'Operations'), 10, true),
  ('Client follow-up call', 'Make a follow-up call to a recent client', (select id from public.task_categories where name = 'Client Care'), 15, true),
  ('Retail product sale', 'Sell a retail product to a client', (select id from public.task_categories where name = 'Service'), 20, true);

-- 12. SEED DATA: Default badges
insert into public.badges (name, description, tier, points_required, icon) values
  ('Rising Star', 'Earned your first 50 points', 'bronze', 50, 'star'),
  ('Team Player', 'Reached 200 points', 'silver', 200, 'users'),
  ('Spa Champion', 'Reached 500 points', 'gold', 500, 'trophy'),
  ('Legendary', 'Reached 1000 points — you are a legend!', 'platinum', 1000, 'crown');

-- 13. SEED DATA: Sample rewards
insert into public.rewards (title, description, points_cost, icon) values
  ('Free Lunch', 'Enjoy a free lunch on us!', 100, 'utensils'),
  ('Half Day Off', 'Take a half day off with pay', 300, 'sun'),
  ('Spa Treatment', 'Get a complimentary spa treatment of your choice', 500, 'sparkles'),
  ('Gift Card $50', '$50 gift card to your favorite store', 250, 'credit-card'),
  ('Parking Spot', 'Reserved premium parking spot for a week', 150, 'car');

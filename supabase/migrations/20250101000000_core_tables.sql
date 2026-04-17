-- ============================================
-- Migration 001: Core Tables
-- Profiles, categories, tasks, completions, rewards, redemptions, badges
-- ============================================

-- 1. PROFILES (extends Supabase auth.users)
create table if not exists public.profiles (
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

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'profiles' and policyname = 'Profiles are viewable by all authenticated users') then
    create policy "Profiles are viewable by all authenticated users"
      on public.profiles for select
      using (auth.role() = 'authenticated');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'profiles' and policyname = 'Users can update own profile') then
    create policy "Users can update own profile"
      on public.profiles for update
      using (auth.uid() = id);
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'profiles' and policyname = 'Allow insert for authenticated users') then
    create policy "Allow insert for authenticated users"
      on public.profiles for insert
      with check (auth.uid() = id);
  end if;
end $$;

-- 2. TASK CATEGORIES
create table if not exists public.task_categories (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  icon text not null default 'star',
  color text not null default '#22c55e',
  created_at timestamptz not null default now()
);

alter table public.task_categories enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'task_categories' and policyname = 'Categories viewable by all authenticated') then
    create policy "Categories viewable by all authenticated"
      on public.task_categories for select
      using (auth.role() = 'authenticated');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'task_categories' and policyname = 'Admins can manage categories') then
    create policy "Admins can manage categories"
      on public.task_categories for all
      using (
        exists (
          select 1 from public.profiles
          where id = auth.uid() and role = 'admin'
        )
      );
  end if;
end $$;

-- 3. TASKS
create table if not exists public.tasks (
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

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'tasks' and policyname = 'Tasks viewable by all authenticated') then
    create policy "Tasks viewable by all authenticated"
      on public.tasks for select
      using (auth.role() = 'authenticated');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'tasks' and policyname = 'Admins can manage tasks') then
    create policy "Admins can manage tasks"
      on public.tasks for all
      using (
        exists (
          select 1 from public.profiles
          where id = auth.uid() and role = 'admin'
        )
      );
  end if;
end $$;

-- 4. TASK COMPLETIONS
create table if not exists public.task_completions (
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

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'task_completions' and policyname = 'Completions viewable by all authenticated') then
    create policy "Completions viewable by all authenticated"
      on public.task_completions for select
      using (auth.role() = 'authenticated');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'task_completions' and policyname = 'Authenticated users can create completions') then
    create policy "Authenticated users can create completions"
      on public.task_completions for insert
      with check (auth.uid() = completed_by);
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'task_completions' and policyname = 'Can verify others completions') then
    create policy "Can verify others completions"
      on public.task_completions for update
      using (
        auth.role() = 'authenticated'
        and completed_by != auth.uid()
      );
  end if;
end $$;

-- 5. REWARDS
create table if not exists public.rewards (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  description text,
  points_cost integer not null,
  icon text not null default 'gift',
  is_active boolean not null default true,
  quantity_available integer,
  created_at timestamptz not null default now()
);

alter table public.rewards enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'rewards' and policyname = 'Rewards viewable by all authenticated') then
    create policy "Rewards viewable by all authenticated"
      on public.rewards for select
      using (auth.role() = 'authenticated');
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'rewards' and policyname = 'Admins can manage rewards') then
    create policy "Admins can manage rewards"
      on public.rewards for all
      using (
        exists (
          select 1 from public.profiles
          where id = auth.uid() and role = 'admin'
        )
      );
  end if;
end $$;

-- 6. REDEMPTIONS
create table if not exists public.redemptions (
  id uuid default gen_random_uuid() primary key,
  reward_id uuid references public.rewards on delete cascade not null,
  redeemed_by uuid references public.profiles on delete cascade not null,
  points_spent integer not null,
  status text not null default 'pending' check (status in ('pending', 'fulfilled', 'cancelled')),
  redeemed_at timestamptz not null default now(),
  fulfilled_at timestamptz
);

alter table public.redemptions enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'redemptions' and policyname = 'Users see own redemptions') then
    create policy "Users see own redemptions"
      on public.redemptions for select
      using (auth.uid() = redeemed_by);
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'redemptions' and policyname = 'Admins see all redemptions') then
    create policy "Admins see all redemptions"
      on public.redemptions for select
      using (
        exists (
          select 1 from public.profiles
          where id = auth.uid() and role = 'admin'
        )
      );
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'redemptions' and policyname = 'Authenticated users can redeem') then
    create policy "Authenticated users can redeem"
      on public.redemptions for insert
      with check (auth.uid() = redeemed_by);
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'redemptions' and policyname = 'Admins can update redemptions') then
    create policy "Admins can update redemptions"
      on public.redemptions for update
      using (
        exists (
          select 1 from public.profiles
          where id = auth.uid() and role = 'admin'
        )
      );
  end if;
end $$;

-- 7. BADGES
create table if not exists public.badges (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  description text,
  tier text not null check (tier in ('bronze', 'silver', 'gold', 'platinum')),
  points_required integer not null,
  icon text not null default 'award',
  created_at timestamptz not null default now()
);

alter table public.badges enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'badges' and policyname = 'Badges viewable by all authenticated') then
    create policy "Badges viewable by all authenticated"
      on public.badges for select
      using (auth.role() = 'authenticated');
  end if;
end $$;

-- 8. TRIGGER: Auto-create profile on signup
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

-- Drop and recreate trigger (safe to re-run)
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================
-- ONE-TIME SETUP
-- Run this in Supabase SQL Editor before using the migration runner.
-- Only needed if you're NOT using the Supabase CLI (supabase db push).
-- ============================================

-- 1. Allow the migration runner to execute SQL remotely
create or replace function public.exec_sql(query text)
returns void as $$
begin
  execute query;
end;
$$ language plpgsql security definer;

-- 2. Helper to read applied migrations
create or replace function public.get_applied_migrations()
returns table(version text) as $$
begin
  return query select sm.version from supabase_migrations.schema_migrations sm order by sm.version;
end;
$$ language plpgsql security definer;

-- 3. Migration tracking table (same schema the Supabase CLI uses)
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (
  version text not null primary key,
  statements text[],
  name text
);

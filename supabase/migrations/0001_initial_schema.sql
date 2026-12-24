-- TestPilot AI Stage 1 schema
-- Run in Supabase SQL Editor. All user-owned records are scoped to auth.uid().

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.repositories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  full_name text not null,
  provider text not null default 'github' check (provider in ('github')),
  default_branch text not null default 'main',
  github_repo_id bigint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(owner_id, full_name)
);

create table if not exists public.analyses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  repository_id uuid references public.repositories(id) on delete set null,
  pr_number integer,
  head_sha text,
  status text not null default 'queued' check (status in ('queued','running','completed','failed')),
  risk_score integer check (risk_score between 0 and 100),
  summary text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists idx_repositories_owner_created on public.repositories(owner_id, created_at desc);
create index if not exists idx_analyses_owner_created on public.analyses(owner_id, created_at desc);
create index if not exists idx_analyses_repository on public.analyses(repository_id);

alter table public.profiles enable row level security;
alter table public.repositories enable row level security;
alter table public.analyses enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile" on public.profiles for select using (auth.uid() = id);
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Users can manage own repositories" on public.repositories;
create policy "Users can manage own repositories" on public.repositories for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "Users can manage own analyses" on public.analyses;
create policy "Users can manage own analyses" on public.analyses for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- Automatically create a profile row when Supabase Auth creates a user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

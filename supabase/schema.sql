-- Miao AI Database Schema (PostgreSQL / Supabase)
-- Idempotent: safe to run multiple times.

create extension if not exists pgcrypto;

-- 1. user_profile (single-row enforced via singleton boolean)
create table if not exists public.user_profile (
  id uuid primary key default gen_random_uuid(),
  singleton boolean not null default true unique check (singleton),
  user_name text not null default '',
  user_nickname text not null default 'Bảo bối',
  persona_id text not null default 'senior_warm'
    check (persona_id in ('ceo_cold', 'senior_warm', 'puppy_clingy', 'custom')),
  custom_persona_prompt text,
  bot_avatar_url text,
  intimacy_score int not null default 0
    check (intimacy_score >= 0 and intimacy_score <= 1000),
  intimacy_level int not null default 1
    check (intimacy_level >= 1 and intimacy_level <= 5),
  last_user_active_at timestamptz not null default now(),
  last_proactive_sent_at timestamptz,
  onboarding_completed boolean not null default false,
  updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_user_profile_updated_at on public.user_profile;
create trigger trg_user_profile_updated_at
  before update on public.user_profile
  for each row
  execute function public.set_updated_at();

-- 2. conversations (1 per Miao chat day starting at 05:00 Asia/Ho_Chi_Minh)
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  chat_date text not null unique
    check (chat_date ~ '^\d{4}-\d{2}-\d{2}$'),
  summary text,
  created_at timestamptz not null default now()
);
alter table public.conversations add column if not exists greeting_claimed_at timestamptz;

-- 3. messages
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  is_proactive boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_conversation_created_at
  on public.messages (conversation_id, created_at);
create index if not exists idx_messages_created_at_desc
  on public.messages (created_at desc);

-- 4. memories (append-only: NO update or delete allowed)
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  category text not null
    check (category in ('preference', 'personality', 'life_event', 'emotion', 'relationship')),
  fact text not null,
  created_at timestamptz not null default now()
);

create or replace function public.prevent_memory_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'memories table is append-only: updates and deletes are forbidden';
end;
$$;

drop trigger if exists trg_memories_append_only on public.memories;
create trigger trg_memories_append_only
  before update or delete on public.memories
  for each row
  execute function public.prevent_memory_mutation();

-- 5. push_subscriptions
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- Grant API access to service_role (newer Supabase projects do not auto-grant)
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;

-- Row Level Security: enabled with NO policies (service role bypasses; anon locked out)
alter table public.user_profile enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.memories enable row level security;
alter table public.push_subscriptions enable row level security;

-- Seed the single profile row
insert into public.user_profile default values
  on conflict (singleton) do nothing;

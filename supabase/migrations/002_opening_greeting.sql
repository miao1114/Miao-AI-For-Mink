-- Migration 002: Add idempotency lock column for proactive opening greetings
alter table public.conversations add column if not exists greeting_claimed_at timestamptz;

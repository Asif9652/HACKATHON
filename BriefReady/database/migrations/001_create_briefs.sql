create extension if not exists pgcrypto;

create table if not exists public.briefs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  original_request text not null check (char_length(original_request) between 8 and 250000),
  state text not null check (state in ('Ready', 'Needs client input')),
  requirements jsonb not null default '[]'::jsonb,
  checklist jsonb not null default '[]'::jsonb,
  questions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists briefs_user_updated_idx
  on public.briefs (user_id, updated_at desc);

alter table public.briefs enable row level security;

-- This is the legacy-compatible initial schema. It stores brief content as
-- plaintext. Apply 002_encrypt_briefs_per_user.sql only after the backend has
-- been updated to encrypt and decrypt the brief payload.

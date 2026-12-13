-- Private account profile and encrypted chat-history tables.
-- Requires 001_create_briefs.sql and 002_encrypt_briefs_per_user.sql.

begin;

do $$
begin
  if to_regclass('public.user_encryption_keys') is null then
    raise exception 'Run 002_encrypt_briefs_per_user.sql before 003_private_profiles_and_chat_history.sql.';
  end if;
end;
$$;

-- Supabase Auth stores and verifies email/password credentials. This table
-- stores only optional app profile data; never add a password column here.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'Non-secret app profile data keyed by the Supabase Auth user ID. Login credentials remain in Supabase Auth.';

-- Create the profile automatically at sign-up. Keep this security-definer
-- function's search path empty and schema-qualify every table it touches.
create schema if not exists private;
revoke all privileges on schema private from PUBLIC, anon, authenticated, service_role;

create or replace function private.create_profile_for_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    nullif(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists brief_ready_auth_user_profile on auth.users;
create trigger brief_ready_auth_user_profile
  after insert on auth.users
  for each row execute function private.create_profile_for_new_auth_user();

-- A conversation title is encrypted too. Keep only ownership and timestamps
-- searchable in plaintext; all human-readable content is ciphertext.
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  encryption_key_version integer not null check (encryption_key_version > 0),
  title_ciphertext bytea not null check (octet_length(title_ciphertext) > 0),
  title_nonce bytea not null check (octet_length(title_nonce) = 12),
  title_auth_tag bytea not null check (octet_length(title_auth_tag) = 16),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (user_id, encryption_key_version)
    references public.user_encryption_keys (user_id, key_version)
    on delete no action deferrable initially deferred
);

comment on table public.conversations is
  'Encrypted chat title and ownership metadata.';

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  encryption_key_version integer not null check (encryption_key_version > 0),
  role text not null check (role in ('user', 'assistant')),
  content_ciphertext bytea not null check (octet_length(content_ciphertext) > 0),
  content_nonce bytea not null check (octet_length(content_nonce) = 12),
  content_auth_tag bytea not null check (octet_length(content_auth_tag) = 16),
  created_at timestamptz not null default now(),
  foreign key (conversation_id, user_id)
    references public.conversations (id, user_id)
    on delete cascade,
  foreign key (user_id, encryption_key_version)
    references public.user_encryption_keys (user_id, key_version)
    on delete no action deferrable initially deferred,
  unique (user_id, encryption_key_version, content_nonce)
);

comment on table public.chat_messages is
  'Encrypted user and assistant chat messages. No plaintext prompt or response is stored.';

create index if not exists conversations_user_updated_idx
  on public.conversations (user_id, updated_at desc);

create index if not exists chat_messages_user_conversation_created_idx
  on public.chat_messages (user_id, conversation_id, created_at, id);

alter table public.profiles enable row level security;
alter table public.profiles force row level security;
alter table public.conversations enable row level security;
alter table public.conversations force row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_messages force row level security;

drop policy if exists profiles_select_own on public.profiles;
drop policy if exists profiles_update_own on public.profiles;

create policy profiles_select_own on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy profiles_update_own on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists conversations_select_own on public.conversations;
drop policy if exists conversations_insert_own on public.conversations;
drop policy if exists conversations_update_own on public.conversations;
drop policy if exists conversations_delete_own on public.conversations;

create policy conversations_select_own on public.conversations
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy conversations_insert_own on public.conversations
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy conversations_update_own on public.conversations
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy conversations_delete_own on public.conversations
  for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists chat_messages_select_own on public.chat_messages;
drop policy if exists chat_messages_insert_own on public.chat_messages;
drop policy if exists chat_messages_update_own on public.chat_messages;
drop policy if exists chat_messages_delete_own on public.chat_messages;

create policy chat_messages_select_own on public.chat_messages
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy chat_messages_insert_own on public.chat_messages
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.conversations as c
      where c.id = conversation_id
        and c.user_id = (select auth.uid())
    )
  );

create policy chat_messages_update_own on public.chat_messages
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.conversations as c
      where c.id = conversation_id
        and c.user_id = (select auth.uid())
    )
  );

create policy chat_messages_delete_own on public.chat_messages
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Authenticated requests are filtered by auth.uid(); anonymous and elevated
-- service-role clients receive no table grants for these application tables.
revoke all privileges on table public.profiles, public.conversations, public.chat_messages
  from PUBLIC, anon, service_role;

grant usage on schema public to authenticated;
grant select, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.conversations to authenticated;
grant select, insert, update, delete on table public.chat_messages to authenticated;

commit;

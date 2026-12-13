-- Per-user encrypted brief storage for Supabase Postgres.
-- Apply 001_create_briefs.sql first. This migration intentionally stops if
-- plaintext briefs already exist; those rows must be encrypted by the backend
-- with the user's key before enforcing encrypted-only storage.

begin;

do $$
begin
  if to_regclass('public.briefs') is null then
    raise exception 'Run 001_create_briefs.sql before 002_encrypt_briefs_per_user.sql.';
  end if;

  if exists (select 1 from public.briefs limit 1) then
    raise exception 'Plaintext briefs already exist. Back them up and run a backend-assisted encryption migration before enabling encrypted-only storage.';
  end if;
end;
$$;

-- The backend generates a separate random 32-byte data-encryption key (DEK)
-- for each user. Only the AES-256-GCM wrapped DEK is stored here. The wrapping
-- key lives in a managed backend secret/KMS, never in Postgres or the browser.
create table if not exists public.user_encryption_keys (
  user_id uuid not null references auth.users (id) on delete cascade,
  key_version integer not null check (key_version > 0),
  wrapping_key_version text not null check (length(wrapping_key_version) > 0),
  wrapped_key_nonce bytea not null check (octet_length(wrapped_key_nonce) = 12),
  wrapped_key_ciphertext bytea not null check (octet_length(wrapped_key_ciphertext) = 32),
  wrapped_key_auth_tag bytea not null check (octet_length(wrapped_key_auth_tag) = 16),
  created_at timestamptz not null default now(),
  primary key (user_id, key_version),
  unique (wrapping_key_version, wrapped_key_nonce)
);

comment on table public.user_encryption_keys is
  'Stores only per-user DEKs wrapped by a backend-only master key. Never store raw DEKs here.';

-- All brief content is encrypted by the backend before insertion. Nonce and
-- authentication tag are stored separately so AES-GCM ciphertext is unambiguous.
alter table public.briefs
  alter column title drop not null,
  alter column original_request drop not null,
  alter column state drop not null,
  alter column requirements drop not null,
  alter column requirements drop default,
  alter column checklist drop not null,
  alter column checklist drop default,
  alter column questions drop not null,
  alter column questions drop default;

alter table public.briefs
  add column encrypted_payload bytea not null,
  add column encryption_nonce bytea not null check (octet_length(encryption_nonce) = 12),
  add column encryption_auth_tag bytea not null check (octet_length(encryption_auth_tag) = 16),
  add column encryption_key_version integer not null check (encryption_key_version > 0);

alter table public.briefs
  add constraint briefs_no_plaintext_content check (
    title is null
    and original_request is null
    and state is null
    and requirements is null
    and checklist is null
    and questions is null
  );

alter table public.briefs
  add constraint briefs_unique_nonce_per_user_key
  unique (user_id, encryption_key_version, encryption_nonce);

alter table public.briefs
  add constraint briefs_user_encryption_key_fk
  foreign key (user_id, encryption_key_version)
  references public.user_encryption_keys (user_id, key_version)
  on delete no action deferrable initially deferred;

comment on column public.briefs.encrypted_payload is
  'AES-256-GCM ciphertext of the complete brief JSON; only the backend decrypts it.';
comment on column public.briefs.encryption_key_version is
  'Selects this user''s wrapped DEK version from user_encryption_keys.';
comment on column public.briefs.title is
  'Legacy plaintext column; must remain NULL after encrypted storage is enabled.';
comment on column public.briefs.original_request is
  'Legacy plaintext column; must remain NULL after encrypted storage is enabled.';

create index if not exists user_encryption_keys_user_idx
  on public.user_encryption_keys (user_id, key_version desc);

-- RLS protects rows even if an API query forgets to filter by user_id.
alter table public.briefs enable row level security;
alter table public.briefs force row level security;
alter table public.user_encryption_keys enable row level security;
alter table public.user_encryption_keys force row level security;

drop policy if exists briefs_select_own on public.briefs;
drop policy if exists briefs_insert_own on public.briefs;
drop policy if exists briefs_update_own on public.briefs;
drop policy if exists briefs_delete_own on public.briefs;

create policy briefs_select_own on public.briefs
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy briefs_insert_own on public.briefs
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy briefs_update_own on public.briefs
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy briefs_delete_own on public.briefs
  for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists user_encryption_keys_select_own on public.user_encryption_keys;
drop policy if exists user_encryption_keys_insert_own on public.user_encryption_keys;

create policy user_encryption_keys_select_own on public.user_encryption_keys
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy user_encryption_keys_insert_own on public.user_encryption_keys
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- No table grants to anon or service_role. The backend must use the user's
-- verified access token so Postgres evaluates auth.uid() and these RLS policies.
revoke all privileges on table public.briefs, public.user_encryption_keys
  from PUBLIC, anon, service_role;

grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.briefs to authenticated;
grant select, insert on table public.user_encryption_keys to authenticated;

commit;

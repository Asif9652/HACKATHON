-- Automatically preserve the previous encrypted brief payload before edits.
-- Requires migrations 001–003.

begin;

do $$
begin
  if to_regclass('public.briefs') is null
     or to_regclass('public.user_encryption_keys') is null then
    raise exception 'Run migrations 001–003 before 004_brief_revision_history.sql.';
  end if;

  if not exists (select 1 from pg_namespace where nspname = 'private') then
    raise exception 'Run 003_private_profiles_and_chat_history.sql before 004_brief_revision_history.sql.';
  end if;
end;
$$;

-- The composite key lets a revision prove that it belongs to the same owner
-- as its brief, even if an application query omits an ownership condition.
alter table public.briefs
  add constraint briefs_id_user_id_unique unique (id, user_id);

create table public.brief_revisions (
  id uuid primary key default gen_random_uuid(),
  brief_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  brief_updated_at timestamptz not null,
  encryption_key_version integer not null check (encryption_key_version > 0),
  encrypted_payload bytea not null check (octet_length(encrypted_payload) > 0),
  encryption_nonce bytea not null check (octet_length(encryption_nonce) = 12),
  encryption_auth_tag bytea not null check (octet_length(encryption_auth_tag) = 16),
  archived_at timestamptz not null default now(),
  foreign key (brief_id, user_id)
    references public.briefs (id, user_id)
    on delete cascade,
  foreign key (user_id, encryption_key_version)
    references public.user_encryption_keys (user_id, key_version)
    on delete no action deferrable initially deferred
);

comment on table public.brief_revisions is
  'Immutable encrypted snapshots automatically captured before brief payload changes.';
comment on column public.brief_revisions.brief_updated_at is
  'The updated_at value of the brief version stored in this snapshot.';

create index brief_revisions_user_brief_updated_idx
  on public.brief_revisions (user_id, brief_id, brief_updated_at desc, id desc);

alter table public.brief_revisions enable row level security;
alter table public.brief_revisions force row level security;

create policy brief_revisions_select_own on public.brief_revisions
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- The trigger function runs with its owner's privileges so clients can read
-- their history without receiving direct insert/update access to snapshots.
create or replace function private.archive_brief_revision_before_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.encrypted_payload is distinct from new.encrypted_payload
     or old.encryption_nonce is distinct from new.encryption_nonce
     or old.encryption_auth_tag is distinct from new.encryption_auth_tag
     or old.encryption_key_version is distinct from new.encryption_key_version then
    insert into public.brief_revisions (
      brief_id,
      user_id,
      brief_updated_at,
      encryption_key_version,
      encrypted_payload,
      encryption_nonce,
      encryption_auth_tag
    )
    values (
      old.id,
      old.user_id,
      old.updated_at,
      old.encryption_key_version,
      old.encrypted_payload,
      old.encryption_nonce,
      old.encryption_auth_tag
    );
  end if;

  return new;
end;
$$;

revoke all on function private.archive_brief_revision_before_update()
  from public, anon, authenticated, service_role;

create trigger briefs_archive_revision_before_update
  before update on public.briefs
  for each row execute function private.archive_brief_revision_before_update();

revoke all privileges on table public.brief_revisions
  from public, anon, authenticated, service_role;
grant select on table public.brief_revisions to authenticated;

commit;
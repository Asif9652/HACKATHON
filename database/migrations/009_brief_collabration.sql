-- Share individual briefs with editors and viewers.
-- The brief owner remains user_id and continues to own its encryption key.
-- Requires migrations 001–008.

begin;

do $$
begin
  if to_regclass('public.briefs') is null
     or to_regclass('public.brief_revisions') is null
     or to_regclass('public.user_encryption_keys') is null
     or not exists (select 1 from pg_namespace where nspname = 'private') then
    raise exception 'Run migrations 001–008 before 009_brief_collaboration.sql.';
  end if;
end;
$$;

create table public.brief_collaborators (
  brief_id uuid not null,
  owner_user_id uuid not null,
  collaborator_user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('editor', 'viewer')),
  invited_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (brief_id, collaborator_user_id),
  check (owner_user_id <> collaborator_user_id),
  foreign key (brief_id, owner_user_id)
    references public.briefs (id, user_id)
    on delete cascade
);

comment on table public.brief_collaborators is
  'Per-brief sharing grants. The brief owner is implicit; collaborators are editors or viewers.';

create index brief_collaborators_owner_brief_idx
  on public.brief_collaborators (brief_id, owner_user_id);

create index brief_collaborators_user_created_idx
  on public.brief_collaborators (collaborator_user_id, created_at desc);

create index briefs_user_key_version_idx
  on public.briefs (user_id, encryption_key_version);

create index brief_revisions_user_key_version_idx
  on public.brief_revisions (user_id, encryption_key_version);

alter table public.brief_collaborators enable row level security;
alter table public.brief_collaborators force row level security;

create policy brief_collaborators_select_visible on public.brief_collaborators
  for select to authenticated
  using (
    owner_user_id = (select auth.uid())
    or collaborator_user_id = (select auth.uid())
  );

create policy brief_collaborators_insert_owner on public.brief_collaborators
  for insert to authenticated
  with check (
    owner_user_id = (select auth.uid())
    and invited_by = (select auth.uid())
    and role in ('editor', 'viewer')
  );

create policy brief_collaborators_update_owner on public.brief_collaborators
  for update to authenticated
  using (owner_user_id = (select auth.uid()))
  with check (
    owner_user_id = (select auth.uid())
    and role in ('editor', 'viewer')
  );

create policy brief_collaborators_delete_owner_or_leave on public.brief_collaborators
  for delete to authenticated
  using (
    owner_user_id = (select auth.uid())
    or collaborator_user_id = (select auth.uid())
  );

revoke all privileges on table public.brief_collaborators
  from public, anon, authenticated, service_role;
grant select, insert, delete on table public.brief_collaborators to authenticated;
grant update (role) on table public.brief_collaborators to authenticated;

-- Let collaborators read only the wrapped DEK versions used by a brief they
-- can access or its revision history. Only the backend holds the master key.
create policy user_encryption_keys_select_shared_brief_key
  on public.user_encryption_keys
  for select to authenticated
  using (
    exists (
      select 1
      from public.briefs as b
      join public.brief_collaborators as c
        on c.brief_id = b.id
       and c.owner_user_id = b.user_id
      where b.user_id = user_encryption_keys.user_id
        and b.encryption_key_version = user_encryption_keys.key_version
        and c.collaborator_user_id = (select auth.uid())
    )
    or exists (
      select 1
      from public.brief_revisions as r
      join public.brief_collaborators as c
        on c.brief_id = r.brief_id
       and c.owner_user_id = r.user_id
      where r.user_id = user_encryption_keys.user_id
        and r.encryption_key_version = user_encryption_keys.key_version
        and c.collaborator_user_id = (select auth.uid())
    )
  );

drop policy if exists briefs_select_own on public.briefs;
drop policy if exists briefs_update_own on public.briefs;
drop policy if exists briefs_delete_own on public.briefs;

create policy briefs_select_owner_or_collaborator on public.briefs
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1
      from public.brief_collaborators as c
      where c.brief_id = briefs.id
        and c.owner_user_id = briefs.user_id
        and c.collaborator_user_id = (select auth.uid())
    )
  );

create policy briefs_update_owner_or_editor on public.briefs
  for update to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1
      from public.brief_collaborators as c
      where c.brief_id = briefs.id
        and c.owner_user_id = briefs.user_id
        and c.collaborator_user_id = (select auth.uid())
        and c.role = 'editor'
    )
  )
  with check (
    user_id = (select auth.uid())
    or exists (
      select 1
      from public.brief_collaborators as c
      where c.brief_id = briefs.id
        and c.owner_user_id = briefs.user_id
        and c.collaborator_user_id = (select auth.uid())
        and c.role = 'editor'
    )
  );

-- Deleting a shared brief remains an owner-only action.
create policy briefs_delete_owner on public.briefs
  for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists brief_revisions_select_own on public.brief_revisions;

create policy brief_revisions_select_owner_or_collaborator on public.brief_revisions
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1
      from public.brief_collaborators as c
      where c.brief_id = brief_revisions.brief_id
        and c.owner_user_id = brief_revisions.user_id
        and c.collaborator_user_id = (select auth.uid())
    )
  );

-- Keep identity fields fixed so a collaborator cannot change the owner or
-- invalidate the encryption context while editing the encrypted payload.
create or replace function private.prevent_brief_identity_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id
     or new.user_id is distinct from old.user_id then
    raise exception 'A brief ID and owner cannot be changed.';
  end if;

  return new;
end;
$$;

create trigger briefs_prevent_identity_change
  before update on public.briefs
  for each row execute function private.prevent_brief_identity_change();

revoke all on function private.prevent_brief_identity_change()
  from public, anon, authenticated, service_role;

-- Keep private trigger functions inaccessible to application roles.
revoke all on function private.create_profile_for_new_auth_user()
  from public, anon, authenticated, service_role;
revoke all on function private.archive_brief_revision_before_update()
  from public, anon, authenticated, service_role;
revoke all on function private.set_brief_review_timestamps()
  from public, anon, authenticated, service_role;

commit;

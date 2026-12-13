-- Encrypted per-user projects for grouping briefs.
-- Requires migrations 001–004.

begin;

do $$
begin
  if to_regclass('public.briefs') is null
     or to_regclass('public.user_encryption_keys') is null
     or not exists (select 1 from pg_namespace where nspname = 'private') then
    raise exception 'Run migrations 001–004 before 005_projects_and_brief_folders.sql.';
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.briefs'::regclass
      and conname = 'briefs_id_user_id_unique'
  ) then
    raise exception 'Run 004_brief_revision_history.sql before 005_projects_and_brief_folders.sql.';
  end if;
end;
$$;

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  encryption_key_version integer not null check (encryption_key_version > 0),
  name_ciphertext bytea not null check (octet_length(name_ciphertext) > 0),
  name_nonce bytea not null check (octet_length(name_nonce) = 12),
  name_auth_tag bytea not null check (octet_length(name_auth_tag) = 16),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (user_id, encryption_key_version)
    references public.user_encryption_keys (user_id, key_version)
    on delete no action deferrable initially deferred
);

comment on table public.projects is
  'Per-user project folders. Project names are encrypted by the backend.';

alter table public.briefs
  add column project_id uuid,
  add constraint briefs_project_owner_fk
    foreign key (project_id, user_id)
    references public.projects (id, user_id)
    on delete restrict;

create index projects_user_updated_idx
  on public.projects (user_id, updated_at desc);

create index briefs_user_project_updated_idx
  on public.briefs (user_id, project_id, updated_at desc)
  where project_id is not null;

alter table public.projects enable row level security;
alter table public.projects force row level security;

create policy projects_select_own on public.projects
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy projects_insert_own on public.projects
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy projects_update_own on public.projects
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy projects_delete_own on public.projects
  for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all privileges on table public.projects
  from public, anon, service_role;
grant select, insert, update, delete on table public.projects to authenticated;

commit;
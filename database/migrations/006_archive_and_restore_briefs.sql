-- Add soft-archive metadata for briefs.
-- Archive by setting archived_at; restore by setting it back to NULL.
-- Requires migrations 001–005.

begin;

do $$
begin
  if to_regclass('public.briefs') is null
     or to_regclass('public.projects') is null then
    raise exception 'Run migrations 001–005 before 006_archive_and_restore_briefs.sql.';
  end if;
end;
$$;

alter table public.briefs
  add column archived_at timestamptz;

comment on column public.briefs.archived_at is
  'NULL means active; a timestamp means the brief is archived and can be restored.';

-- Supports separate active and archived lists without scanning all user briefs.
create index briefs_user_active_updated_idx
  on public.briefs (user_id, updated_at desc)
  where archived_at is null;

create index briefs_user_archived_at_idx
  on public.briefs (user_id, archived_at desc, updated_at desc)
  where archived_at is not null;

-- Existing owner-only RLS policies on briefs also protect archived records.
-- No rows are changed by this migration; current briefs remain active.

commit;

-- Add a searchable review/approval workflow for briefs.
-- This workflow status is separate from the encrypted brief content state.
-- Requires migrations 001–006.

begin;

do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'briefs'
      and column_name = 'archived_at'
  ) then
    raise exception 'Run 006_archive_and_restore_briefs.sql before 007_brief_review_workflow.sql.';
  end if;
end;
$$;

alter table public.briefs
  add column review_status text not null default 'draft',
  add column review_submitted_at timestamptz,
  add column approved_at timestamptz,
  add column review_status_updated_at timestamptz not null default now(),
  add constraint briefs_review_status_valid check (
    review_status in ('draft', 'in_review', 'approved')
  ),
  add constraint briefs_review_timestamps_consistent check (
    (review_status = 'draft'
      and review_submitted_at is null
      and approved_at is null)
    or (review_status = 'in_review'
      and review_submitted_at is not null
      and approved_at is null)
    or (review_status = 'approved'
      and review_submitted_at is not null
      and approved_at is not null)
  );

comment on column public.briefs.review_status is
  'Plaintext workflow metadata: draft, in_review, or approved. Brief content remains encrypted.';
comment on column public.briefs.review_status_updated_at is
  'Automatically updated when the review_status changes.';

create index briefs_user_review_status_updated_idx
  on public.briefs (user_id, review_status, review_status_updated_at desc)
  where archived_at is null;

create or replace function private.set_brief_review_timestamps()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  status_changed_at timestamptz := clock_timestamp();
begin
  if tg_op = 'INSERT' then
    new.review_status_updated_at := status_changed_at;
  elsif new.review_status is distinct from old.review_status then
    new.review_status_updated_at := status_changed_at;
  else
    return new;
  end if;

  if new.review_status = 'draft' then
    new.review_submitted_at := null;
    new.approved_at := null;
  elsif new.review_status = 'in_review' then
    new.review_submitted_at := status_changed_at;
    new.approved_at := null;
  elsif new.review_status = 'approved' then
    new.review_submitted_at := coalesce(new.review_submitted_at, status_changed_at);
    new.approved_at := status_changed_at;
  end if;

  return new;
end;
$$;

revoke all on function private.set_brief_review_timestamps()
  from public, anon, authenticated, service_role;

create trigger briefs_set_review_timestamps_before_write
  before insert or update on public.briefs
  for each row execute function private.set_brief_review_timestamps();

-- Existing owner-only RLS policies also protect these new workflow columns.
-- Existing briefs receive the safe default status of 'draft'.

commit;
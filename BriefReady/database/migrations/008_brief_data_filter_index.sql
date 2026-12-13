-- Optimize owner-scoped brief date filtering.
-- Requires migrations 001–007.

begin;

do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'briefs'
      and column_name = 'created_at'
  ) then
    raise exception 'Run migrations 001–007 before 008_brief_date_filter_index.sql.';
  end if;
end;
$$;

-- Supports filtering or sorting a user's briefs by creation date,
-- including active and archived records.
create index briefs_user_created_idx
  on public.briefs (user_id, created_at desc);

commit;

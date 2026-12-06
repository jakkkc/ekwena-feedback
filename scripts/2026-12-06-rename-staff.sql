-- Lets management rename a staff member without losing their history: every past response
-- that names them (served by / collected by) is updated to the new name in one step.
-- Run once in the Supabase SQL editor. Renaming is switched off until this has been run.

create or replace function rename_staff(old_name text, new_name text)
returns void
language plpgsql
set search_path = public
as $$
begin
  -- Who collected the response on the tablet
  update feedback
  set collected_by = new_name
  where lower(trim(collected_by)) = lower(trim(old_name));

  -- The joined text, e.g. "Anna, Brian"
  update feedback
  set served_by = array_to_string(array(
        select case when lower(trim(x)) = lower(trim(old_name)) then new_name else trim(x) end
        from unnest(string_to_array(served_by, ',')) with ordinality as t(x, ord)
        order by ord
      ), ', ')
  where served_by is not null
    and exists (
      select 1 from unnest(string_to_array(served_by, ',')) as x
      where lower(trim(x)) = lower(trim(old_name))
    );

  -- The list column, if the "served by list" update has been run
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'feedback' and column_name = 'served_by_list'
  ) then
    execute $q$
      update feedback
      set served_by_list = array(
            select case when lower(trim(x)) = lower(trim($1)) then $2 else x end
            from unnest(served_by_list) with ordinality as t(x, ord)
            order by ord
          )
      where served_by_list is not null
        and exists (
          select 1 from unnest(served_by_list) as x
          where lower(trim(x)) = lower(trim($1))
        )
    $q$ using old_name, new_name;
  end if;
end;
$$;

-- Only the server (service role) may call it.
revoke all on function rename_staff(text, text) from public, anon, authenticated;
grant execute on function rename_staff(text, text) to service_role;

notify pgrst, 'reload schema';

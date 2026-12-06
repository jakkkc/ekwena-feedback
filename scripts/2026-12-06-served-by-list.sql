-- Store each staff member named on a response as a list, so staff can be rated individually.
-- Run once in the Supabase SQL editor. The app keeps working before and after this runs.

alter table feedback add column if not exists served_by_list text[];

-- Fill in old rows from the comma-joined text.
update feedback
set served_by_list = array(
  select trim(x)
  from unnest(string_to_array(served_by, ',')) as x
  where trim(x) <> ''
)
where served_by is not null
  and served_by_list is null;

create index if not exists feedback_served_by_list_idx on feedback using gin (served_by_list);

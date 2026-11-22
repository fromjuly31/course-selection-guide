-- Public, versioned snapshots of the platform's university course catalog.
begin;

create table if not exists public.department_catalog_releases (
  version text primary key check (version ~ '^[0-9]{8}-[1-9][0-9]*$'),
  data jsonb not null,
  created_at timestamptz not null default now(),
  constraint department_catalog_release_shape check ((
    jsonb_typeof(data) = 'object'
    and jsonb_typeof(data->'meta') = 'object'
    and jsonb_typeof(data->'fields') = 'array'
    and jsonb_typeof(data->'departments') = 'array'
    and jsonb_array_length(data->'fields') > 0
    and jsonb_array_length(data->'departments') > 0
    and data #> '{meta,fieldCount}' = to_jsonb(jsonb_array_length(data->'fields'))
    and data #> '{meta,departmentCount}' = to_jsonb(jsonb_array_length(data->'departments'))
  ) is true)
);

alter table public.department_catalog_releases enable row level security;
revoke all privileges on table public.department_catalog_releases from public, anon, authenticated;
grant select on table public.department_catalog_releases to anon, authenticated;

drop policy if exists department_catalog_read on public.department_catalog_releases;
create policy department_catalog_read on public.department_catalog_releases
  for select to anon, authenticated using (true);

commit;

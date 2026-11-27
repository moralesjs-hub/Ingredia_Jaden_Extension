create table public.scans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  image_uri text,
  ingredients text[] not null default array[]::text[],
  source text not null check (source in ('gemini', 'local', 'manual')),
  created_at timestamptz not null default now()
);

create table public.saved_recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  recipe_id text not null,
  saved_at timestamptz not null default now(),
  constraint saved_recipes_user_recipe_unique unique (user_id, recipe_id)
);

create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  checked boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  servings integer not null default 2 check (servings between 1 and 12),
  units text not null default 'imperial' check (units in ('metric', 'imperial')),
  dietary text[] not null default array[]::text[],
  confidence_threshold real not null default 0.15 check (confidence_threshold between 0 and 1),
  updated_at timestamptz not null default now()
);

create index scans_user_created_at_idx
  on public.scans (user_id, created_at desc);
create index saved_recipes_user_saved_at_idx
  on public.saved_recipes (user_id, saved_at desc);
create index shopping_items_user_created_at_idx
  on public.shopping_items (user_id, created_at);

alter table public.scans enable row level security;
alter table public.saved_recipes enable row level security;
alter table public.shopping_items enable row level security;
alter table public.user_settings enable row level security;

revoke all on public.scans, public.saved_recipes, public.shopping_items, public.user_settings
  from public, anon;
grant select, insert, update, delete
  on public.scans, public.saved_recipes, public.shopping_items, public.user_settings
  to authenticated;

create policy scans_select_own on public.scans
  for select to authenticated using ((select auth.uid()) = user_id);
create policy scans_insert_own on public.scans
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy scans_update_own on public.scans
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy scans_delete_own on public.scans
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy saved_recipes_select_own on public.saved_recipes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy saved_recipes_insert_own on public.saved_recipes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy saved_recipes_update_own on public.saved_recipes
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy saved_recipes_delete_own on public.saved_recipes
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy shopping_items_select_own on public.shopping_items
  for select to authenticated using ((select auth.uid()) = user_id);
create policy shopping_items_insert_own on public.shopping_items
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy shopping_items_update_own on public.shopping_items
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy shopping_items_delete_own on public.shopping_items
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy user_settings_select_own on public.user_settings
  for select to authenticated using ((select auth.uid()) = user_id);
create policy user_settings_insert_own on public.user_settings
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy user_settings_update_own on public.user_settings
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy user_settings_delete_own on public.user_settings
  for delete to authenticated using ((select auth.uid()) = user_id);

create function public.replace_shopping_items(p_items jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise insufficient_privilege using message = 'Authentication is required.';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' then
    raise check_violation using message = 'Shopping items must be a JSON array.';
  end if;

  delete from public.shopping_items
  where user_id = (select auth.uid());

  insert into public.shopping_items (user_id, name, checked)
  select (select auth.uid()), item.name, coalesce(item.checked, false)
  from jsonb_to_recordset(p_items) as item(name text, checked boolean);
end;
$$;

revoke all on function public.replace_shopping_items(jsonb) from public, anon;
grant execute on function public.replace_shopping_items(jsonb) to authenticated;

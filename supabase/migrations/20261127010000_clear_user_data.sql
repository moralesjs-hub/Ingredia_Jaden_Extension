create function public.clear_user_data()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise insufficient_privilege using message = 'Authentication is required.';
  end if;

  delete from public.scans where user_id = (select auth.uid());
  delete from public.saved_recipes where user_id = (select auth.uid());
  delete from public.shopping_items where user_id = (select auth.uid());
  delete from public.user_settings where user_id = (select auth.uid());
end;
$$;

revoke all on function public.clear_user_data() from public, anon;
grant execute on function public.clear_user_data() to authenticated;

-- one switch that hides every price. Only my own devices can turn it, and while it's on nobody else gets a price from the database
begin;
create table vault_pika.settings (one boolean primary key default true check (one), hide_prices boolean not null default false);
insert into vault_pika.settings default values;
alter table vault_pika.settings enable row level security;
revoke all on vault_pika.settings from public, anon, authenticated;

-- while prices are hidden the tables give an error, not an empty list: a page from before this keeps its own list then
create function public.prices_open() returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if (select hide_prices from vault_pika.settings) then raise exception 'prices are hidden'; end if;
  return true;
end $$;
alter policy "everyone can look" on public.prices using ((select public.prices_open()));
alter policy "everyone can look" on public.totals using ((select public.prices_open()));
alter policy "everyone can look" on public.parts using ((select public.prices_open()));
alter policy "Everyone can look" on public.pikas using ((select public.prices_open()));

-- my cards. full: with the prices I typed, else they are left out
create function public.look_cards(device_key text) returns jsonb language sql stable security definer set search_path = '' as $$
  with s as (select hide_prices as hidden, not hide_prices or public.is_my_device(device_key) as whole from vault_pika.settings)
  select jsonb_build_object('hidden', s.hidden, 'full', s.whole, 'cards', coalesce((
    select jsonb_agg(jsonb_build_object('card', p.card, 'caught', p.caught, 'currency', case when s.whole then p.currency end,
      'items', case when s.whole then p.items else (select jsonb_agg(jsonb_build_array(i -> 0, null) order by n) from jsonb_array_elements(p.items) with ordinality e(i, n)) end))
    from public.pikas p), '[]')) from s
$$;
create function public.look_prices(device_key text) returns jsonb language sql stable security definer set search_path = '' as $$
  select case when s.hide_prices and not public.is_my_device(device_key) then '{"prices": [], "totals": [], "parts": []}'::jsonb else jsonb_build_object(
    'prices', coalesce((select jsonb_agg(jsonb_build_object('card', p.card, 'price', p.price, 'currency', p.currency)) from public.prices p), '[]'),
    'totals', coalesce((select jsonb_agg(to_jsonb(t) order by t.day) from public.totals t), '[]'),
    'parts', coalesce((select jsonb_agg(to_jsonb(q) order by q.day) from public.parts q), '[]')) end from vault_pika.settings s
$$;
create function public.hide_prices(device_key text, hide boolean) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if hide is null or public.is_my_device(device_key) is not true then return false; end if;
  update vault_pika.settings set hide_prices = hide where one;
  return true;
end $$;
revoke execute on function public.prices_open(), public.look_cards(text), public.look_prices(text), public.hide_prices(text, boolean) from public, authenticated;
grant execute on function public.prices_open(), public.look_cards(text), public.look_prices(text), public.hide_prices(text, boolean) to anon;
grant execute on function public.prices_open() to authenticated;
notify pgrst, 'reload schema';
commit;

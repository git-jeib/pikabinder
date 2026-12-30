-- every copy I have, each with its own condition and price: [["NM", 1250.5], ["DMG", null]]
begin;
create function public.good_items(c jsonb) returns boolean language sql immutable set search_path = '' as $$
  select c is null or (jsonb_typeof(c) = 'array' and (
    select count(*) between 1 and 99 and bool_and(
      case when jsonb_typeof(i) <> 'array' or jsonb_array_length(i) <> 2 or jsonb_typeof(i -> 0) <> 'string' or i ->> 0 not in ('Sealed', 'NM', 'LP', 'MP', 'HP', 'DMG') then false
        when jsonb_typeof(i -> 1) = 'null' then true
        when jsonb_typeof(i -> 1) = 'number' then (i ->> 1)::numeric between 0 and 999999999.99 and (i ->> 1)::numeric = round((i ->> 1)::numeric, 2)
        else false end)
    from jsonb_array_elements(case when jsonb_typeof(c) = 'array' then c else '[]' end) i))
$$;
alter table public.pikas add column items jsonb check (public.good_items(items));
alter table public.pikas drop constraint pikas_check;
update public.pikas p set items = (
  select jsonb_agg(jsonb_build_array(g.k, round(p.price * g.part, 2)) order by g.n)
  from (values (1, 'Sealed', 1), (2, 'NM', 1), (3, 'LP', .85), (4, 'MP', .75), (5, 'HP', .6), (6, 'DMG', .4)) g(n, k, part), generate_series(1, (p.copies ->> g.k)::int))
  where p.caught and p.copies is not null;
drop function public.save_pika(text, text, boolean, jsonb, numeric, text);
create function public.save_pika(device_key text, card_id text, is_caught boolean, card_items jsonb, card_currency text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_my_device(device_key) then return false; end if;
  insert into public.pikas (card, caught, items, currency, updated_at)
    values (card_id, is_caught, card_items, card_currency, now())
    on conflict (card) do update set caught = excluded.caught, items = excluded.items, currency = excluded.currency, updated_at = now();
  return true;
end $$;
revoke execute on function public.save_pika(text, text, boolean, jsonb, text), public.good_items(jsonb) from public, anon, authenticated;
grant execute on function public.save_pika(text, text, boolean, jsonb, text) to anon;
notify pgrst, 'reload schema';
commit;

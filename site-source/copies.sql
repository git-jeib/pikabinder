-- how many copies I have in each condition, like {"NM": 1, "DMG": 2}
begin;
create function public.good_copies(c jsonb) returns boolean language sql immutable set search_path = '' as $$
  select c is null or (jsonb_typeof(c) = 'object' and (select coalesce(bool_and(key in ('Sealed', 'NM', 'LP', 'MP', 'HP', 'DMG') and value::text ~ '^[1-9][0-9]{0,2}$'), true) from jsonb_each(case when jsonb_typeof(c) = 'object' then c else '{}' end)))
$$;
alter table public.pikas add column copies jsonb check (public.good_copies(copies));
update public.pikas set copies = jsonb_build_object(coalesce(condition, 'NM'), amount) where caught;
drop function public.save_pika(text, text, boolean, text, numeric, text, int);
create function public.save_pika(device_key text, card_id text, is_caught boolean, card_copies jsonb, card_price numeric, card_currency text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_my_device(device_key) then return false; end if;
  insert into public.pikas (card, caught, copies, price, currency, updated_at)
    values (card_id, is_caught, card_copies, card_price, card_currency, now())
    on conflict (card) do update set caught = excluded.caught, copies = excluded.copies, price = excluded.price, currency = excluded.currency, updated_at = now();
  return true;
end $$;
revoke execute on function public.save_pika(text, text, boolean, jsonb, numeric, text), public.good_copies(jsonb) from public, anon, authenticated;
grant execute on function public.save_pika(text, text, boolean, jsonb, numeric, text) to anon;
notify pgrst, 'reload schema';
commit;

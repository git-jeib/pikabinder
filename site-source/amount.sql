-- later added: how many I have, and "Sealed" as a condition
alter table public.pikas add column amount int not null default 1 check (amount between 1 and 999);
alter table public.pikas drop constraint pikas_condition_check, add constraint pikas_condition_check check (condition in ('Sealed', 'NM', 'LP', 'MP', 'HP', 'DMG'));
drop function public.save_pika(text, text, boolean, text, numeric, text);
create function public.save_pika(device_key text, card_id text, is_caught boolean, card_condition text, card_price numeric, card_currency text, card_amount int default 1) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_my_device(device_key) then return false; end if;
  insert into public.pikas (card, caught, condition, price, currency, amount, updated_at)
    values (card_id, is_caught, card_condition, card_price, card_currency, card_amount, now())
    on conflict (card) do update set caught = excluded.caught, condition = excluded.condition, price = excluded.price, currency = excluded.currency, amount = excluded.amount, updated_at = now();
  return true;
end $$;
revoke execute on function public.save_pika(text, text, boolean, text, numeric, text, int) from public, authenticated;
grant execute on function public.save_pika(text, text, boolean, text, numeric, text, int) to anon;

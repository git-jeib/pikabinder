-- what every card was worth on each day, so the site can show how much it went up or down in the last month. Only adds things: nothing that's there is changed or removed
begin;
create table vault_pika.past (day date not null, card text not null, price numeric(12, 2) not null check (price >= 0), currency text not null check (currency in ('USD', 'EUR')), primary key (day, card));
alter table vault_pika.past enable row level security;
revoke all on vault_pika.past from public, anon, authenticated;

-- every day after the new prices are in
create function vault_pika.save_past() returns void language sql set search_path = '' as $$
  insert into vault_pika.past (day, card, price, currency) select (now() at time zone 'Asia/Manila')::date, card, price, currency from public.prices
    on conflict (day, card) do update set price = excluded.price, currency = excluded.currency;
$$;
revoke execute on function vault_pika.save_past() from public, anon, authenticated;
select cron.schedule('pika-past', '15 11 * * *', 'select vault_pika.save_past()');

-- before: for each card the first price from the last 31 days, but not from the last week: that's too short to say something
create or replace function public.look_prices(device_key text) returns jsonb language sql stable security definer set search_path = '' as $$
  select case when s.hide_prices and not public.is_my_device(device_key) then '{"prices": [], "totals": [], "parts": []}'::jsonb else jsonb_build_object(
    'prices', coalesce((select jsonb_agg(jsonb_build_object('card', p.card, 'price', p.price, 'currency', p.currency)) from public.prices p), '[]'),
    'totals', coalesce((select jsonb_agg(to_jsonb(t) order by t.day) from public.totals t), '[]'),
    'parts', coalesce((select jsonb_agg(to_jsonb(q) order by q.day) from public.parts q), '[]'),
    'before', coalesce((select jsonb_agg(to_jsonb(b)) from (select distinct on (o.card) o.card, o.day, o.price, o.currency from vault_pika.past o
      where o.day between (now() at time zone 'Asia/Manila')::date - 31 and (now() at time zone 'Asia/Manila')::date - 7 order by o.card, o.day) b), '[]')) end from vault_pika.settings s
$$;

-- the two 30th Celebration Classic Collection cards had no price source
insert into vault_pika.sources (card, lang, id, tcg) values
  ('Binder|English|Pikachu|30th Celebration: Classic Collection|1/30|Holo', 'tcg', '3.24837', '$.results[*] ? (@.productId == 716194 && @.subTypeName == "Holofoil").marketPrice'),
  ('Binder|English|Pikachu & Zekrom GX|30th Celebration: Classic Collection|25/30|Holo', 'tcg', '3.24837', '$.results[*] ? (@.productId == 714373 && @.subTypeName == "Holofoil").marketPrice')
  on conflict (card) do nothing;
select vault_pika.fetch_prices(1);
select vault_pika.save_total();
select vault_pika.save_past();
notify pgrst, 'reload schema';
commit;
select (select count(*) from vault_pika.past) as kept, (select count(*) from public.prices) as prices, (select jsonb_agg(price) from public.prices where card like '%30th Celebration: Classic Collection%') as cc, (select usd from public.totals order by day desc limit 1) as total;

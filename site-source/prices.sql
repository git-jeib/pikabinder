-- market prices and the total of my binder, saved once a day by the database itself. Everyone can read them, nobody can write them
begin;
create extension if not exists http with schema extensions;
create extension if not exists pg_cron;

create table public.prices (card text primary key, price numeric(12, 2) not null check (price >= 0), currency text not null check (currency in ('USD', 'EUR')), updated_at timestamptz not null default now());
-- the total in dollars, and what a dollar was worth that day
create table public.totals (day date primary key, usd numeric(14, 2) not null, php numeric(14, 6) not null, eur numeric(14, 6) not null, jpy numeric(14, 6) not null);
create table vault_pika.sources (card text primary key, lang text not null check (lang ~ '^[a-z-]{2,5}$'), id text not null check (id ~ '^[A-Za-z0-9.-]{3,40}$'), tcg jsonpath, market jsonpath, foil boolean not null default false, tried_at timestamptz);
create table vault_pika.base (card text primary key); -- the caught cards that are built into the page
alter table public.prices enable row level security;
alter table public.totals enable row level security;
alter table vault_pika.sources enable row level security;
alter table vault_pika.base enable row level security;
revoke all on public.prices, public.totals from anon, authenticated;
revoke all on vault_pika.sources, vault_pika.base from anon, authenticated;
grant select on public.prices, public.totals to anon;
create policy "everyone can look" on public.prices for select to anon using (true);
create policy "everyone can look" on public.totals for select to anon using (true);

-- looks up the prices that are the oldest. TCGplayer first, else the middle one of three Cardmarket averages
create function vault_pika.fetch_prices(many int) returns int language plpgsql set search_path = '' as $$
declare s record; r record; c jsonb; o jsonb; p numeric; q text; done int := 0; e text;
begin
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '6000');
  for s in select lang, id from vault_pika.sources group by lang, id order by min(tried_at) nulls first limit many loop
    update vault_pika.sources set tried_at = clock_timestamp() where lang = s.lang and id = s.id;
    begin
      select case when h.status = 200 then h.content::jsonb end into c from extensions.http_get('https://api.tcgdex.net/v2/' || s.lang || '/cards/' || s.id) h;
      continue when c is null;
      for r in select * from vault_pika.sources where lang = s.lang and id = s.id loop
        p := (jsonb_path_query_first(c, r.tcg, silent => true) #>> '{}')::numeric; q := 'USD';
        if p is null and r.market is not null then
          o := jsonb_path_query_first(c, r.market, silent => true); e := case when r.foil then '-holo' else '' end; q := 'EUR';
          select percentile_disc(0.5) within group (order by v) into p from unnest(array[(o ->> ('trend' || e))::numeric, (o ->> ('avg7' || e))::numeric, (o ->> ('avg30' || e))::numeric]) v where v > 0;
        end if;
        if p > 0 and p < 1000000 then
          insert into public.prices (card, price, currency) values (r.card, round(p, 2), q) on conflict (card) do update set price = excluded.price, currency = excluded.currency, updated_at = now();
          done := done + 1;
        end if;
      end loop;
    exception when others then null; -- this one stays as it was, the next ones go on
    end;
  end loop;
  return done;
end $$;

-- the total of today: a price I typed counts as it is, else the market price, less for a worn card
create function vault_pika.save_total() returns numeric language plpgsql set search_path = '' as $$
declare x jsonb; t numeric; d date := (now() at time zone 'Asia/Manila')::date;
begin
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '8000');
  begin
    select case when h.status = 200 then h.content::jsonb -> 'rates' end into x from extensions.http_get('https://api.frankfurter.dev/v1/latest?base=USD&symbols=PHP,EUR,JPY') h;
  exception when others then x := null;
  end;
  if x is null or (x ->> 'PHP') is null or (x ->> 'EUR') is null or (x ->> 'JPY') is null then -- no answer: the rates of the last time
    select jsonb_build_object('PHP', php, 'EUR', eur, 'JPY', jpy) into x from public.totals order by day desc limit 1;
  end if;
  if x is null then return null; end if;
  x := x || '{"USD": 1}';
  select coalesce(sum(case when i ->> 1 is not null then (i ->> 1)::numeric / (x ->> mine.currency)::numeric
      else m.price / (x ->> m.currency)::numeric * case i ->> 0 when 'LP' then .85 when 'MP' then .75 when 'HP' then .6 when 'DMG' then .4 else 1 end end), 0) into t
    from (select b.card from vault_pika.base b union select p.card from public.pikas p where p.caught) c
    left join public.pikas mine on mine.card = c.card
    left join public.prices m on m.card = c.card
    cross join lateral jsonb_array_elements(coalesce(mine.items, '[["NM", null]]')) i
    where mine.caught is not false;
  insert into public.totals (day, usd, php, eur, jpy) values (d, round(t, 2), (x ->> 'PHP')::numeric, (x ->> 'EUR')::numeric, (x ->> 'JPY')::numeric)
    on conflict (day) do update set usd = excluded.usd, php = excluded.php, eur = excluded.eur, jpy = excluded.jpy;
  return t;
end $$;
revoke execute on function vault_pika.fetch_prices(int), vault_pika.save_total() from public, anon, authenticated;

-- fills in where each price comes from. Only used once, removed right after
create function public.fill_sources(device_key text, rows jsonb, mine jsonb) returns int language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_my_device(device_key) then return -1; end if;
  insert into vault_pika.sources (card, lang, id, tcg, market, foil) select r ->> 0, r ->> 1, r ->> 2, (r ->> 3)::jsonpath, (r ->> 4)::jsonpath, (r ->> 5)::boolean from jsonb_array_elements(rows) r on conflict (card) do nothing;
  insert into vault_pika.base (card) select jsonb_array_elements_text(mine) on conflict do nothing;
  return (select count(*) from vault_pika.sources);
end $$;
revoke execute on function public.fill_sources(text, jsonb, jsonb) from public, authenticated;
grant execute on function public.fill_sources(text, jsonb, jsonb) to anon;

-- the price source is new every day at about 10:00 (18:00 in the Philippines)
select cron.schedule('pika-prices', '30-55/5 10 * * *', 'select vault_pika.fetch_prices(50)');
select cron.schedule('pika-total', '10 11 * * *', 'select vault_pika.save_total()');
notify pgrst, 'reload schema';
commit;

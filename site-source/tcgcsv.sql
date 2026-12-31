-- a second place for prices: tcgcsv.com (the prices of TCGplayer, one page for each set). For cards that TCGdex doesn't have. lang = 'tcg', id = '<game>.<set>'
begin;
create or replace function vault_pika.fetch_prices(many int) returns int language plpgsql set search_path = '' as $$
declare s record; r record; c jsonb; o jsonb; p numeric; q text; done int := 0; e text;
begin
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '6000');
  for s in select lang, id from vault_pika.sources group by lang, id order by min(tried_at) nulls first limit many loop
    update vault_pika.sources set tried_at = clock_timestamp() where lang = s.lang and id = s.id;
    begin
      select case when h.status = 200 then h.content::jsonb end into c from extensions.http(('GET',
        case when s.lang = 'tcg' then 'https://tcgcsv.com/tcgplayer/' || replace(s.id, '.', '/') || '/prices' else 'https://api.tcgdex.net/v2/' || s.lang || '/cards/' || s.id end,
        array[extensions.http_header('User-Agent', 'Pikabinder/1.0')], null, null)::extensions.http_request) h;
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
revoke execute on function vault_pika.fetch_prices(int) from public, anon, authenticated;
insert into vault_pika.sources (card, lang, id, tcg) values ('Binder|English|Pokémon RUN Pikachu|Mega Evolution Promos|MEP131|Normal', 'tcg', '3.24864', '$.results[*] ? (@.productId == 723261 && @.subTypeName == "Normal").marketPrice');
select vault_pika.fetch_prices(1);
select vault_pika.save_total();
select (select price from public.prices where card like '%MEP131%') as run, (select usd from public.totals order by day desc limit 1) as total, (select command from cron.job where jobname = 'pika-prices') as job, (select count(distinct (lang, id)) from vault_pika.sources) as pages;
commit;

-- a card with no price source: a shop's price from 2026-12-31, it doesn't update by itself
insert into public.prices (card, price, currency) values ('Binder|Indonesian|Pikachu|S-P promos|240|Indomaret stamp', 9.99, 'USD') on conflict (card) do nothing;

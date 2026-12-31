-- the graph counts the cards I have now on every day, also the days before I added them. So it only goes up or down when prices do.
-- past: the old price of each card. born: when it came out, before that it counts as nothing. A price I typed has no history: it's the same on every day
begin;
create table vault_pika.born (card text primary key, day date not null);
alter table vault_pika.born enable row level security;
revoke all on vault_pika.born from public, anon, authenticated;
create index past_card on vault_pika.past (card, day);

-- the days until yesterday once more. Today comes from save_total
create function vault_pika.rebuild() returns void language plpgsql security definer set search_path = '' as $$
declare today date := (now() at time zone 'Asia/Manila')::date;
begin
  perform pg_advisory_xact_lock(250025);
  create temp table worth_then on commit drop as
    with mine as (
      select c.card, i ->> 0 as grade, (i ->> 1)::numeric as typed, p.currency, b.day as born
        from (select card from vault_pika.base union select card from public.pikas where caught) c
        left join public.pikas p on p.card = c.card
        left join vault_pika.born b on b.card = c.card
        cross join lateral jsonb_array_elements(coalesce(p.items, '[["NM", null]]')) i
        where p.caught is not false)
    select t.day, split_part(m.card, '|', 1) as box, split_part(m.card, '|', 2) as lang,
      case when m.typed is not null then m.typed / case m.currency when 'PHP' then t.php when 'EUR' then t.eur when 'JPY' then t.jpy else 1 end
        else o.price / case o.currency when 'EUR' then t.eur else 1 end * case m.grade when 'LP' then .85 when 'MP' then .75 when 'HP' then .6 when 'DMG' then .4 else 1 end end as usd
      from public.totals t cross join mine m
      left join lateral (select q.price, q.currency from (
        (select price, currency, 1 as n from vault_pika.past where card = m.card and day <= t.day order by day desc limit 1)
        union all (select price, currency, 2 from vault_pika.past where card = m.card and day > t.day order by day limit 1)
        union all (select price, currency, 3 from public.prices where card = m.card)) q order by q.n limit 1) o on true
      where t.day < today and (m.born is null or m.born <= t.day);
  update public.totals t set usd = coalesce((select round(sum(w.usd), 2) from pg_temp.worth_then w where w.day = t.day), 0) where t.day < today;
  delete from public.parts where day < today;
  insert into public.parts (day, box, lang, usd) select day, box, lang, round(sum(usd), 2) from pg_temp.worth_then where usd is not null group by 1, 2, 3;
  drop table pg_temp.worth_then;
end $$;

-- again after every change of my cards. When it fails, the card is still saved
create function vault_pika.after_change() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  begin perform vault_pika.rebuild(); exception when others then raise warning 'history: %', sqlerrm; end;
  return null;
end $$;
revoke execute on function vault_pika.rebuild(), vault_pika.after_change() from public, anon, authenticated;
create trigger history after insert or update or delete on public.pikas for each statement execute function vault_pika.after_change();
commit;

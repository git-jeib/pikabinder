-- the total of each day, also per kind (Binder, Dupes, Miscellaneous) and language, so the graph can be filtered
begin;
create table public.parts (day date not null, box text not null, lang text not null, usd numeric(14, 2) not null, primary key (day, box, lang));
alter table public.parts enable row level security;
revoke all on public.parts from anon, authenticated;
grant select on public.parts to anon;
create policy "everyone can look" on public.parts for select to anon using (true);

-- every copy I have, in dollars: a price I typed counts as it is, else the market price, less for a worn card. x: what a dollar is worth
create function vault_pika.worth_now(x jsonb) returns table (card text, usd numeric) language sql stable set search_path = '' as $$
  select c.card, case when i ->> 1 is not null then (i ->> 1)::numeric / (x ->> mine.currency)::numeric
      else m.price / (x ->> m.currency)::numeric * case i ->> 0 when 'LP' then .85 when 'MP' then .75 when 'HP' then .6 when 'DMG' then .4 else 1 end end
    from (select b.card from vault_pika.base b union select p.card from public.pikas p where p.caught) c
    left join public.pikas mine on mine.card = c.card
    left join public.prices m on m.card = c.card
    cross join lateral jsonb_array_elements(coalesce(mine.items, '[["NM", null]]')) i
    where mine.caught is not false;
$$;
revoke execute on function vault_pika.worth_now(jsonb) from public, anon, authenticated;

create or replace function vault_pika.save_total() returns numeric language plpgsql set search_path = '' as $$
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
  select coalesce(sum(w.usd), 0) into t from vault_pika.worth_now(x) w;
  insert into public.totals (day, usd, php, eur, jpy) values (d, round(t, 2), (x ->> 'PHP')::numeric, (x ->> 'EUR')::numeric, (x ->> 'JPY')::numeric)
    on conflict (day) do update set usd = excluded.usd, php = excluded.php, eur = excluded.eur, jpy = excluded.jpy;
  delete from public.parts where day = d;
  insert into public.parts (day, box, lang, usd) select d, split_part(w.card, '|', 1), split_part(w.card, '|', 2), round(sum(w.usd), 2) from vault_pika.worth_now(x) w where w.usd is not null group by 2, 3;
  return t;
end $$;
select vault_pika.save_total() as total;
notify pgrst, 'reload schema';
commit;

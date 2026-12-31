-- likes that are hard to fake: only for cards that are on the site, and not too many from one place.
-- After adding cards to data.json: add their names to vault_pika.cards too, else they can't be liked
begin;
create table vault_pika.cards (card text primary key);
create table vault_pika.salt (one boolean primary key default true check (one), v text not null);
insert into vault_pika.salt (v) select string_agg(gen_random_uuid()::text, '') from generate_series(1, 4);
-- every tap of the last day. place: the internet address, scrambled with a secret so nobody can read it back. Older ones are thrown away
create table vault_pika.taps (place bytea not null, card text not null, liked boolean not null, at timestamptz not null default now());
create index taps_place on vault_pika.taps (place, at);
create index taps_at on vault_pika.taps (at);
alter table vault_pika.cards enable row level security;
alter table vault_pika.salt enable row level security;
alter table vault_pika.taps enable row level security;
revoke all on vault_pika.cards, vault_pika.salt, vault_pika.taps from public, anon, authenticated;

-- gives back how many likes the card has now, or null when it didn't count
create or replace function public.like_card(visitor text, card_id text, liked boolean) returns integer language plpgsql security definer set search_path = '' as $$
declare me bytea; here bytea; ip text; same int;
begin
  if visitor is null or length(visitor) not between 30 and 100 or liked is null then return null; end if;
  if not exists (select 1 from vault_pika.cards c where c.card = card_id) then return null; end if;
  -- set by Cloudflare, a visitor can't choose it. For the long addresses only the part of the home counts
  ip := nullif(current_setting('request.headers', true), '')::jsonb ->> 'cf-connecting-ip';
  begin
    ip := case when family(ip::inet) = 6 then network(set_masklen(ip::inet, 64))::text else host(ip::inet) end;
  exception when others then ip := null;
  end;
  select sha256(convert_to(s.v || coalesce(ip, 'unknown'), 'UTF8')) into here from vault_pika.salt s;
  me := sha256(convert_to(visitor, 'UTF8'));
  perform pg_advisory_xact_lock(250026); -- one at a time, so the counting below is right
  delete from vault_pika.taps where at < now() - interval '1 day';
  select count(*) into same from vault_pika.taps t where t.place = here and t.liked and t.card = card_id;
  -- one place: 30 taps a minute, 400 a day, 10 likes a day for the same card. Phones on one network can share an address, so not just one
  if (select count(*) from vault_pika.taps t where t.place = here and t.at > now() - interval '1 minute') >= 30 or (select count(*) from vault_pika.taps t where t.place = here) >= 400 then return null; end if;
  if liked and (same >= 10 or (select count(*) from vault_pika.taps t where t.at > now() - interval '1 minute') >= 600 or (select count(*) from vault_pika.likes) >= 100000) then return null; end if;
  insert into vault_pika.taps (place, card, liked) values (here, card_id, liked);
  if liked then insert into vault_pika.likes (card, who) values (card_id, me) on conflict do nothing;
  else delete from vault_pika.likes l where l.card = card_id and l.who = me;
  end if;
  return (select count(*) from vault_pika.likes l where l.card = card_id);
end $$;
commit;

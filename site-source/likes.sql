-- likes: everybody can like a card once per browser, and see how many likes it has. who: a scrambled random code of that browser, nothing about the person
begin;
create table vault_pika.likes (
  card text not null check (length(card) between 1 and 300), who bytea not null, at timestamptz not null default now(),
  primary key (card, who)
);
create index likes_at on vault_pika.likes (at);
create index likes_who on vault_pika.likes (who);
alter table vault_pika.likes enable row level security;
revoke all on vault_pika.likes from public, anon, authenticated;

create function public.look_likes(visitor text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'counts', coalesce((select jsonb_object_agg(c.card, c.n) from (select card, count(*) as n from vault_pika.likes group by card) c), '{}'),
    'mine', coalesce((select jsonb_agg(card) from vault_pika.likes where who = sha256(convert_to(visitor, 'UTF8'))), '[]'))
$$;

-- gives back how many likes the card has now, or null when it didn't count. Against spam: 60 new likes a minute for the whole site, and 100000 in all
create function public.like_card(visitor text, card_id text, liked boolean) returns integer language plpgsql security definer set search_path = '' as $$
declare me bytea;
begin
  if visitor is null or length(visitor) not between 30 and 100 or card_id is null or length(card_id) not between 1 and 300 or liked is null then return null; end if;
  me := sha256(convert_to(visitor, 'UTF8'));
  if liked then
    if (select count(*) from vault_pika.likes where at > now() - interval '1 minute') >= 60 or (select count(*) from vault_pika.likes) >= 100000 then return null; end if;
    insert into vault_pika.likes (card, who) values (card_id, me) on conflict do nothing;
  else
    delete from vault_pika.likes where card = card_id and who = me;
  end if;
  return (select count(*) from vault_pika.likes where card = card_id);
end $$;
revoke execute on function public.look_likes(text), public.like_card(text, text, boolean) from public, authenticated;
grant execute on function public.look_likes(text), public.like_card(text, text, boolean) to anon;
notify pgrst, 'reload schema';
commit;

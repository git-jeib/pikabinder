-- only my own devices can add or change cards. Nobody can read these two tables from the site
create schema if not exists vault_pika;
revoke all on schema vault_pika from public, anon, authenticated;
create table vault_pika.links (
  code bytea primary key, name text not null,
  ends_at timestamptz not null default now() + interval '1 day', used_at timestamptz
);
create table vault_pika.devices (
  key bytea primary key, name text not null, added_at timestamptz not null default now()
);
alter table vault_pika.links enable row level security;
alter table vault_pika.devices enable row level security;

-- a link works once: it swaps for a key that the device made itself
create function public.connect_device(link_code text, device_key text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare who text;
begin
  if device_key is null or length(device_key) not between 40 and 200 then return false; end if;
  update vault_pika.links set used_at = now()
    where code = sha256(convert_to(link_code, 'UTF8')) and used_at is null and ends_at > now() returning name into who;
  if who is null then return false; end if;
  insert into vault_pika.devices (key, name) values (sha256(convert_to(device_key, 'UTF8')), who);
  return true;
end $$;

create function public.is_my_device(device_key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault_pika.devices where key = sha256(convert_to(device_key, 'UTF8')))
$$;

create function public.save_pika(device_key text, card_id text, is_caught boolean, card_condition text, card_price numeric, card_currency text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_my_device(device_key) then return false; end if;
  insert into public.pikas (card, caught, condition, price, currency, updated_at)
    values (card_id, is_caught, card_condition, card_price, card_currency, now())
    on conflict (card) do update set caught = excluded.caught, condition = excluded.condition, price = excluded.price, currency = excluded.currency, updated_at = now();
  return true;
end $$;

revoke execute on function public.connect_device(text, text), public.is_my_device(text), public.save_pika(text, text, boolean, text, numeric, text) from public, authenticated;
grant execute on function public.connect_device(text, text), public.is_my_device(text), public.save_pika(text, text, boolean, text, numeric, text) to anon;

-- the cards I have. The site knows every card already, this only keeps what I add or change
create table public.pikas (
  card text primary key check (length(card) between 3 and 300),
  caught boolean not null default true,
  condition text check (condition in ('NM', 'LP', 'MP', 'HP', 'DMG')),
  price numeric(12, 2) check (price >= 0),
  currency text check (currency in ('PHP', 'USD', 'EUR', 'JPY')),
  updated_at timestamptz not null default now(),
  check ((price is null) = (currency is null))
);
alter table public.pikas enable row level security;
revoke all on public.pikas from anon, authenticated;
grant select on public.pikas to anon, authenticated;
create policy "Everyone can look" on public.pikas for select to anon, authenticated using (true);

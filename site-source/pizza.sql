-- the two Pizza Hut Pikachu, so they can be liked. No price: no source for it yet
insert into vault_pika.cards (card) values
('Binder|Chinese|Pikachu|SV-P promos|172|mirror reverse holo; Pizza Hut stamp (Hong Kong)'),
('Binder|Chinese|Pikachu|M-P promos|112|mirror reverse holo; Pizza Hut stamp (Taiwan)')
on conflict do nothing;

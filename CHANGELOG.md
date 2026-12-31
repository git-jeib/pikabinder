# Changelog

## 2026-12-31

### Added
- Click a card to take it out of the binder: flip it, zoom in, and see its holo and wear.
- Price, condition, language, version and year for each card.
- Add, edit and remove cards on connected devices, with a price and condition for each copy.
- Market prices that update every day, from two sources. The price is filled in when you add a card.
- Prices for the Pokémon RUN Pikachu and the Indomaret Pikachu. The Indomaret one does not update by itself.
- Total value of the collection at the top, with a graph for 1M, 3M, 6M, 1Y and all time, in PHP, USD, EUR or JPY.
- The menu filters the graph by kind of card and language.
- The graph has a grid, prices on the side and a checked fill. Point at it to see the date and amount.
- The graph shows real market prices from before the site existed, one point per day for the last 3 months, one per week before that.
- Search filters: all, caught or missing, language and set.
- Search understands eras: vintage, mid era and modern.
- Set symbols next to the set names in the search. Not every set has one.
- Pictures of the front and back for all non-TCG cards. They can be flipped now.
- The Chinese Captain Pikachu, Gem Pack Vol. 5 01 04/07, has its gem shards that light up everywhere but in the art.
- The Friend Ball Pikachu has its real holo: one big ball in the middle with a mirror shine. The 30th Celebration cards, English and Japanese, have their fireworks holo with big bright bursts and glitter, and the ex cards their pillars of light. These only shine where the printed card does.
- The Chinese 25th anniversary Pikachu 001/028 has its own place now, and all the 25th full art ones are next to the Base Set Pikachu. The English Celebrations 005/025 shows its own card again.
- More holos look like their own kind: soft moving colors on Sword & Shield cards, raised lines like a fingerprint on the VMAX cards, thin stripes inside the art of the Pokémon GO holo, blocks behind Pikachu and on the border of the McDonald's cards, bubbles and star dots on the Holiday Calendar 2023 Pikachu and a mirror on the Paldea Evolved reverse. They run smoother too.

### Changed
- Search opens in place of the binder instead of a pop-up, and a card you choose opens zoomed in.
- The logo and card menu are on the left, the other buttons on the right.
- Shorter, clearer instructions on the inside of the cover.
- The graph changes smoothly when you choose another time, and the dot glides along the line when you point at it.
- The counter also counts the non-TCG cards and the ones caught in another language. The non-TCG ones are at the end of All Pikas too.
- The wear on the back of a card fits its condition better: LP has dots you barely see, MP a few clear dots, HP more dots and a bit of whitening, and DMG is worn all over with a torn corner. None of them has creases anymore. The dots are the whitening, right on the edges.
- A worn card at the market price shows the full market price and how many percent its condition takes off. The total and the graph count the lower price.
- Price and condition are one field when you edit a card. It shows the full market price, with the percentage next to the condition. The x that removes a copy is next to the field, not on it.
- The Save button gets small lightning when the mouse is on it.
- The empty search shows popular sets, the newest first.
- An opened card is bigger and more in the center. It gets smaller and moves aside when you edit it.
- The non-TCG cards show the name of their real game: Pokémon Taruka, Pokémon Old Maid and Pokémon 99.
- The Chinese Pikachu VMAX and the Chinese 001/SV-P show their own pictures. The second one also says it has the logo stamp.
- The owner can hide all prices with one switch, the eye on the graph page. Everything stays in place, only the numbers turn into dots. Visitors then can’t get them from the database either.
- Long search results load more cards when you scroll down.

### Fixed
- A dark shadow covered half of the card while it was flipping.

### Removed
- The glow that showed where a searched card is in the binder.

### Security
- The page only runs its own code and only talks to its own database.

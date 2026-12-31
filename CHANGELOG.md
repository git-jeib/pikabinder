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

### Changed
- Search opens in place of the binder instead of a pop-up, and a card you choose opens zoomed in.
- The logo and card menu are on the left, the other buttons on the right.
- Shorter, clearer instructions on the inside of the cover.
- The graph changes smoothly when you choose another time, and the dot glides along the line when you point at it.
- The empty search shows popular sets, the newest first.
- The owner can hide all prices with one switch, the eye on the graph page. Everything stays in place, only the numbers turn into dots. Visitors then can’t get them from the database either.
- Long search results load more cards when you scroll down.

### Removed
- The glow that showed where a searched card is in the binder.

### Security
- The page only runs its own code and only talks to its own database.

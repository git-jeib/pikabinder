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
- Search filters: all, caught or missing, language and set.

### Changed
- Search opens in place of the binder instead of a pop-up, and a card you choose opens zoomed in.
- The logo and card menu are on the left, the other buttons on the right.
- Shorter, clearer instructions on the inside of the cover.

### Removed
- The glow that showed where a searched card is in the binder.

### Security
- The page only runs its own code and only talks to its own database.

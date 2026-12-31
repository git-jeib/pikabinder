# Pikabinder

A website with one Pikachu card binder. The code is in `site-source`, the page that's online is `index.html` in the main folder. Every push to `main` goes live.

## Where to change what

| What | Where |
| --- | --- |
| Speeds, binder sizes, room around the binder, how many pages load, % for worn cards | `src/settings.ts` |
| Colors, hover speed, space between pockets | first lines of `src/binder.css` |
| Everything else about looks | `src/binder.css`, search for the class name |
| The cards | `src/data.json`, the letters are explained at the top of `src/App.tsx` |
| The page itself: menu, pages, what a click does | `src/App.tsx` |
| The 3D binder: opening, turning, zipper | `src/Binder3D.tsx`, its light in `src/energy.ts` |
| A card taken out: flight, texts, price | `src/BigCard.tsx`; the card with its light in `src/Solid.tsx` |
| Holo | `src/holo.ts` (how it moves), `src/foil.ts` (the patterns) |
| Marks on worn cards | `src/wear.ts` |
| Adding or editing a copy | `src/Edit.tsx` |
| Search | `src/Finder.tsx` (looks), `src/search.ts` (what it finds), `src/nick.ts` (nicknames) |
| Menu for sort, condition and kind | `src/Drill.tsx` |
| Graph | `src/Worth.tsx`, its electricity in `src/Zap.tsx` |
| Likes | `src/Like.tsx`, `src/likes.ts` |
| Logo | `src/Title.tsx` |
| Window, stars, astronaut | `src/Window.tsx`, `src/Space.tsx`, `src/Astronaut.tsx` |
| Small pictures | `src/cut.ts`, and the allowed sites in `vercel.json` |
| Lighter version for slow phones | `src/slow.ts`, `.slow` in `src/binder.css`, `snap()` in `src/Binder3D.tsx` (the binder as pictures), `src/keep.ts` (they stay on the phone for the next visit), `src/sheen.ts` (the shine of a page as one picture) |
| Etched symbols and QR code on the cover | `src/Cover.tsx` |

## What belongs together

- A card is known by `binder|language|name|set|number|version`. Changing one of these loses its likes, price and copies.
- A new card also needs a row in `vault_pika.cards` (else nobody can like it) and one in `vault_pika.sources` (else it has no price).
- The % for worn cards are in the database too: `worth_now` in `parts.sql` and `rebuild` in `history.sql`.
- Prices come from TCGplayer first. Europe (Cardmarket) only when there is no US price, see `us.sql`.
- The `.sql` files were each run once, in the SQL editor. Don't run them again, write a new one.

## Rules

- Test on `npm run build` and `npx vite preview --port 4179` first. Changes to cards made there are saved for real.
- Push only after a clear yes for that push, with a line in `CHANGELOG.md`. Copy `site-source/dist/index.html` to `index.html` before, and `site-source/dist/astronaut-loop.webp` next to it.
- Commits use the noreply address of git-jeib, never a real name or email.
- Never save card pictures, only links. Never the word "proxy" on a card.
- Keep it simple: no loud effects, few shadows, no color in the menus, hover 150 ms ease-in, everything centered, no page scrolling.
- No Pikachu face in the logo. Don't draw Pikachu, use given pictures.
- Holo is only in the art, behind the Pokémon. Reverse holo is everywhere but the art.
- Don't test the live site with many fast requests: Vercel then blocks the connection for a while.

# Games

Party rooms for phone-in-hand group games. First title: **Where in the World is Steven San Francisco**.

A place is named. Everyone drops a pin. When time is up, the map shows every guess and a miles-away leaderboard. Lowest total miles wins.

**Dictionary** uses a TV (or a laptop plugged into one) as the host screen. Players join on their phones, write fake definitions for a strange word, then vote for the real one. Words live in `src/dict/words.ts`, rules and scoring in `src/dict/roomLogic.ts`.

**Answer Smash** works the same way: two clues, one combined answer, plus spoonerisms and geography, music and TV show rounds. Cards come from the private `ops-inbox` library. To refresh them, run `python3 scripts/import-cards.py path/to/ops-inbox/hog/content`.

**No Touch**, **Custard Countdown** and **Your Room, Locked** are single-file Quest 3 games in `public/no-touch/`, `public/custard/` and `public/your-room-locked/`, with a mouse preview. Their source and tests are in the private `ops-inbox` repo.

**Dollhouse Escape**, **Shadow Lantern**, **Echo Cave**, **The Keeper’s Tide**, **Storm Conductor**, **Crew of Me**, **The Orrery** and **Paper Plane Post** are more Quest 3 games, in `public/dollhouse-escape/`, `public/shadow-lantern/`, `public/echo-cave/`, `public/keepers-tide/`, `public/storm-conductor/`, `public/crew-of-me/`, `public/the-orrery/` and `public/paper-plane-post/`, copied from the same `ops-inbox` repo.

`src/party/` holds the parts both TV games share.

The room layer (create a code, join on your own phone, host starts) is copied from [Artists](https://github.com/sethhyatt8/artists). Keep working on collage in that repo. This one is the games hub.

Stack: React + Vite + TypeScript on GitHub Pages, with Firebase Realtime Database for live rooms.

## Run locally

```bash
npm install
```

Rooms use the same Firebase project as Artists, under a `games/` path, so the two apps do not share rooms. `.env` is already set for local play.

```bash
npm run dev
```

Open the Vite URL on your laptop and phones on the same Wi-Fi.

## Scripts

- `npm run dev` — web app
- `npm run test` — room logic
- `npm run build` / `npm run lint`

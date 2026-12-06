# Fun with Flags

**A free web app for learning the world's flags, capitals and geography.** It has 12 ways to play: quick quizzes, a typing challenge, flashcards and a review deck, a 3D globe with map games, and real-time online play, from 1v1 duels to rooms of up to 8 friends. Answers get specific feedback from Moonpie, a sarcastic cartoon mascot.

No ads, no account, no tracking. It runs in any browser, installs as an offline app, and ships as Android and iPhone builds.

**▶ Play:** https://fun-with-flags.aishvaryaramesh.workers.dev/ (everything, including online play)
· GitHub Pages copy: https://aishvaryaramesh08.github.io/fun-with-flags/ (single-player)

Built by **[Aishvarya Ramesh](https://aishvaryaramesh08.github.io/)** · [LinkedIn](https://www.linkedin.com/in/aishvarya-ramesh/)

<p align="center">
  <img src="docs/screenshots/desktop-home.jpg" alt="Home screen on a laptop: Moonpie beside your title card, the Blitz and Globe buttons, the four quiz games and Play online" width="820">
</p>
<p align="center">
  <img src="docs/screenshots/phone-home.jpg" alt="Home screen on a phone" width="240">
  &nbsp;
  <img src="docs/screenshots/phone-duel.jpg" alt="An online duel: you versus your opponent, a 10-second clock, and four flags to pick from" width="240">
  &nbsp;
  <img src="docs/screenshots/phone-results.jpg" alt="Results with a report card: a letter grade and a note for each row" width="240">
</p>
<p align="center">
  <img src="docs/screenshots/desktop-globe.jpg" alt="The 3D globe: Japan highlighted with Tokyo pinned, and a panel with its flag, capital, largest city, languages, currency, area and a fun fact" width="820">
</p>

---

## What it does

### Learn and quiz (single player)

| Mode | How it works |
|---|---|
| **Guess the Country** | See a flag, pick the country from four. |
| **Find the Flag** | See a country, pick its flag from four. |
| **Capitals** | Pick the capital city. |
| **Type It** | Every flag on one page; type the names. Accepts partial names and small typos ("Bosnia", "DRC"). |
| **60-second Blitz** | Answer as many as you can before the clock runs out; streaks earn bonus points. |
| **Flashcards** | Flip cards with capital, currency, a memory hint and a fun fact. |
| **Review deck** | Flags you got wrong come back until you get them right twice in a row (spaced repetition). |

Every quiz can be filtered by continent and difficulty (3 levels), with an optional timer (5–20 s per question). The game remembers mastery per country, best scores per filter, a daily streak and 8 earned titles. It has 4 colour themes.

### Explore the globe

- **Explore:** a political map over NASA satellite imagery. Tap or search any country to fly there and see its flag, capital, largest city, languages, currency, region, area and a fact. The 46 territories (Greenland, Puerto Rico, Hong Kong…) say which country they belong to.
- **Find it:** tap the named country, or tap where a city is. City guesses score by distance, with an arc from your pin to the answer.
- **Name it:** a country glows on the globe; pick its name from four.

### Play online

- **Find a match:** a 1v1 sudden-death duel with the next person searching. Players are paired instantly and the duel starts by itself, 10 seconds per question:
  - both right: the next question follows within a second;
  - one right: that player wins;
  - both wrong: both lose;
  - neither answers: a tie.
- **Rooms:** share a 4-letter code or link to play with up to 8 friends. The host sets the number of flags, the time per flag, the difficulty and the continents. Faster correct answers score more (200–1,000 points), with a live scoreboard and a podium at the end.
- Questions are multiple choice, either flag → country or country → flag. The server picks the questions, runs the clock and checks every answer.

### Feedback: Moonpie

Instead of a plain "Correct / Wrong", answers get a line from Moonpie, a deadpan paper cut-out mascot. His lines are built from what actually happened:
- the distance between the country you picked and the right one ("You picked a country 4,800 km away");
- the look-alike flag you confused it with;
- the capital you mixed up;
- how many times you have missed that flag before.

After a mistake you also see the right answer and a memory hint for the flag. Details are under [How the mascot works](#how-the-mascot-works).

---

## Performance

Measured on the live Cloudflare site with headless Chromium from a US home connection, cache disabled (median of 3 runs). "4G" means 150 ms latency and 1.6 Mbit/s down.

| | Laptop, normal connection | Phone, throttled 4G |
|---|---|---|
| Server response (time to first byte) | **65 ms** | **68 ms** |
| First content on screen | **0.17 s** | **1.1 s** |
| Largest content painted | **0.17 s** | **1.3 s** |
| Page fully loaded | **0.14 s** | **1.0 s** |
| Data for the first visit | **235 KB**, 20 requests | **235 KB**, 20 requests |

| Online play | Measured |
|---|---|
| API request (create or look up a room) | **44 ms** median |
| WebSocket round trip inside a room | **14 ms** median, 15 ms p90 |
| Next duel question after both players answer | **0.9 s** (by design) |

| The globe (opened on demand) | Measured |
|---|---|
| Time until the globe appears | **3.5–10 s** normal connection, **~14 s** throttled 4G |
| Data on first open | **3.6 MB** (code, imagery, borders), then cached |

The globe is the heaviest part, and it is the next optimization target: show the daylight imagery first and stream the night lights, terrain and water layers in afterwards.

### How it's kept fast

- **Small first load:** Home ships first, at 122 KB of JavaScript and 12 KB of CSS (gzipped). Every other screen is its own 2–8 KB file, prefetched in the background while you're on Home.
- **Lazy globe:** the 3D engine (609 KB gzipped), imagery and borders download only when the globe is opened.
- **Lighter imagery:** the Earth textures were re-encoded to WebP, from 7.8 MB down to 2.4 MB (69% smaller).
- **Compact borders:** borders and coastlines use the most detailed public data (Natural Earth 1:10m), simplified and stored as a 357 KB binary file. They are drawn once each as crisp lines, rather than as polygon outlines that draw every shared border twice.
- **Works offline:** a service worker caches 2.2 MB (the app plus all 195 flags) on the first visit. The globe is cached the first time it's opened.
- **Edge hosting:** Cloudflare serves the static files from its edge network, free and unlimited. The multiplayer server uses hibernating WebSockets, so an idle room costs nothing. The free plan covers roughly 1,500 duels a day.
- **Real-time play stays in step across players:** each player's countdown is corrected against the server clock. The server ends a round the moment everyone has answered, and reconnecting keeps your seat and score.

### Quality checks

- **55 unit tests:** the game engine, answer matching and the mascot's lines.
- **45 end-to-end runs:** 15 scenarios on a phone, a laptop and the exact bundle the native apps load. They cover every mode, settings, the globe and fitting on one screen.
- **4 multiplayer tests:** two players in separate browsers against a local copy of the server, covering a full room game, every duel ending, matchmaking and reconnecting.
- **Accessibility:** WCAG AA contrast in all 4 themes, full keyboard play on desktop, screen-reader labels, and reduced-motion support.

---

## How the mascot works

Moonpie's persona is written down at the top of [`src/game/persona.ts`](src/game/persona.ts): pedantic, deadpan, never complimentary, with no emojis or swearing. He is original rather than based on any show's character. His humour targets your flag knowledge, never real people or groups.

How the lines are built:

| Idea | In the code |
|---|---|
| **Specific, not generic** | Wrong-answer lines are templates filled with real data: the distance between the two countries (from their coordinates), the capital you picked, the look-alike flag. |
| **Remembers mistakes** | He reads your saved progress, so a flag you keep missing gets counted ("Mistake #4 on this one"). |
| **Context decides** | A small decision tree picks the line: look-alike pick, repeat miss, capitals mode, distance (near or far), a hint, a timeout. |
| **Escalation** | Tapping him gets four levels of irritation. |
| **Rare sincerity** | Exactly one sincere line, at a 10-answer streak. |
| **No repeats** | Each pool remembers its last line, so you never hear the same remark twice in a row. |

He also reacts to idling, your setup choices, Blitz countdowns, globe misses ("You missed Shanghai by 3,569 km"), territories and duel endings.

He is drawn in code as an SVG paper cut-out with six moods and stop-motion animation. About 150 lines are checked by unit tests: each is under 140 characters, has no emojis and leaves no template gaps unfilled (3,000 random country pairs are run through the templates).

---

## Design

The look follows the conventions of the best learning apps: bright, rounded and friendly.
- **Colour:** the brand colour is never green. Green only means a right answer, and red a wrong one.
- **Type and shapes:** one rounded typeface (Nunito), and chunky buttons that press down.
- **Feedback:** a bar after every answer with the verdict, the right answer and Continue.
- **Layout:** Home fits one screen with no scrolling, from a 390×844 phone up to a 1920×1000 monitor.

The full design system is in [`DESIGN.md`](DESIGN.md), and product goals are in [`PRODUCT.md`](PRODUCT.md).

---

## Get the app

- **Web:** open the link above. On a phone, *Add to Home Screen* installs it; it works offline after the first visit (online play needs a connection).
- **Android:** `FunWithFlags.apk` from the [apps-latest release](https://github.com/AishvaryaRamesh08/fun-with-flags/releases/tag/apps-latest).
- **iPhone:** `FunWithFlags-unsigned.ipa` from the same release, installed with AltStore or Sideloadly and a free Apple ID (re-sign every 7 days). The web version is the easy option.

The native apps are built with [Capacitor](https://capacitorjs.com) from the same code. They add haptics and themed status bars, and they are rebuilt in GitHub Actions on every change to `main`.

---

## Under the hood

- **Front end:** React 19, TypeScript, Vite and Tailwind CSS v4, installable and offline as a PWA. Capacitor builds the native apps.
- **Data:** no accounts. Progress, settings and theme live in local storage on your device. The only server is for online play, and it only knows the name you type for a game.
- **Globe:** [globe.gl](https://github.com/vasturiano/globe.gl) and three.js, with a custom Earth shader. It draws:
  - NASA daylight imagery, with city lights on the night side;
  - terrain relief, sun glint on oceans only, clouds, atmosphere and stars;
  - day and night as they are right now (optional);
  - tappable rings for tiny countries.
- **Online play:** a [Cloudflare Worker](https://developers.cloudflare.com/workers/) serves the site and the API.
  - Each room is a [Durable Object](https://developers.cloudflare.com/durable-objects/) that referees the game: it picks the questions, runs the clock with alarms, judges the answers and keeps the scores.
  - A matchmaking Durable Object pairs players for duels.
  - The code is in `worker/` and `src/multiplayer/`.
- **Learning:** each country moves between Leitner boxes. A flag is mastered after three right answers in a row, and mistakes feed the Review deck.
- **Sound:** synthesised with the Web Audio API, so there are no audio files to download.

### Country data

`src/data/countries.json` is generated; don't edit it by hand.

| File | What it holds |
|---|---|
| `data/raw/countries.json` | Snapshot of the open [mledoze/countries](https://github.com/mledoze/countries) dataset |
| `data/curated/<region>.json` | Hand-written difficulty tier, memory hint and fun fact per country |
| `data/curated/overrides.json` | Name, alias, capital and currency fixes |
| `data/curated/confusables.json` | Look-alike flag groups (Hard mode and look-alike feedback) |
| `data/curated/flags/` | Flags that override flag-icons (Afghanistan's current flag) |

```bash
npm run data:build     # regenerate countries.json and the flags
npm run data:validate  # check every country is complete
npm run data:globe     # rebuild the globe's borders, country details and cities
node scripts/make-globe-textures.mjs  # recompress the Earth textures
```

### Deploy to Cloudflare (website + online play)

From the Cloudflare dashboard, connected to this repo:

| Setting | Value |
|---|---|
| Build command | `npm run build:cf` |
| Deploy command | `npx wrangler deploy` |
| Production branch | `main` |

Every merge to `main` redeploys https://fun-with-flags.aishvaryaramesh.workers.dev/. Alternatively, run `npx wrangler login` and then `npm run cf:deploy` from your computer. To let the GitHub Pages copy and the phone apps play online, set the repository variable `MULTIPLAYER_URL` to that address.

### Run it locally

```bash
npm install
npm run dev        # local dev server
npm test           # unit tests
npm run e2e        # end-to-end tests (phone, desktop, app bundle)
npm run cf:dev     # the Cloudflare version with online play, at http://localhost:8787
npm run e2e:mp     # online play tests: two players in separate browsers
npm run app:sync   # build the native app bundle (then app:ios / app:android)
```

---

## Meet the developer

Fun with Flags is designed and built by **Aishvarya Ramesh**: MS MIS at Texas A&M, previously Senior Software Engineer, Data Engineering at Wells Fargo.

- 🌐 [Portfolio](https://aishvaryaramesh08.github.io/)
- 💼 [LinkedIn](https://www.linkedin.com/in/aishvarya-ramesh/)
- 🐙 [GitHub](https://github.com/AishvaryaRamesh08/fun-with-flags)

---

## Credits

- Flags: [flag-icons](https://github.com/lipis/flag-icons) (MIT); Afghanistan's current flag from [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Flag_of_the_Taliban.svg) (public domain).
- Icons: [Lucide](https://lucide.dev) (ISC); GitHub mark from [Octicons](https://github.com/primer/octicons) (MIT).
- Typeface: [Nunito](https://fonts.google.com/specimen/Nunito) (OFL).
- Country data: [mledoze/countries](https://github.com/mledoze/countries) (ODbL).
- Borders: [Natural Earth](https://www.naturalearthdata.com) 1:10m and 1:50m via [world-atlas](https://github.com/topojson/world-atlas) (public domain).
- Cities: [GeoNames](https://www.geonames.org) via [all-the-cities](https://github.com/zeke/all-the-cities) (CC BY 4.0).
- Earth imagery: NASA Blue Marble and Black Marble, as packaged with [three-globe](https://github.com/vasturiano/three-globe) (MIT).

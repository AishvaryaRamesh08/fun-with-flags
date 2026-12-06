# Fun with Flags

**The flag quiz with attitude.** Learn all 195 countries' flags and capitals with quick games, typing practice, flashcards, a realistic 3D globe and online duels, coached by Moonpie: a smug paper cut-out flag genius who has never once given a compliment.

Free, no ads, no login, no tracking. Works offline (except online play), on phones and computers, and as an Android or iPhone app.

Built by **[Aishvarya Ramesh](https://aishvaryaramesh08.github.io/)** · [Portfolio](https://aishvaryaramesh08.github.io/) · [LinkedIn](https://www.linkedin.com/in/aishvarya-ramesh/)

**▶ Play now:** https://aishvaryaramesh08.github.io/fun-with-flags/

<p align="center">
  <img src="docs/screenshots/desktop-home.jpg" alt="Home screen on a laptop: Moonpie waving beside your title card, the Blitz and Globe buttons, the four games and Play online along the bottom" width="820">
</p>
<p align="center">
  <img src="docs/screenshots/phone-home.jpg" alt="Home screen on a phone" width="240">
  &nbsp;
  <img src="docs/screenshots/phone-duel.jpg" alt="An online duel: you versus your opponent, a 10-second clock, and four flags to pick from for Pakistan" width="240">
  &nbsp;
  <img src="docs/screenshots/phone-results.jpg" alt="Results with Moonpie's report card: a letter grade and a sarcastic note for each row" width="240">
</p>
<p align="center">
  <img src="docs/screenshots/desktop-globe.jpg" alt="The 3D globe: Japan highlighted with its capital pinned, and a panel with its flag, capital, largest city, languages, currency, area and a fun fact" width="820">
</p>

---

## Meet Moonpie

Moonpie is the reason the game exists. Most quiz apps say "Correct!" or "Try again". Moonpie reacts to **what you actually did**, remembers what you keep getting wrong, and never, ever says well done.

> *"That's Spain. You picked a country 4,800 km away. Ambitious."*
>
> *"Romania and Chad: famously confused. Now by you, too."*
>
> *"Kenya again. That's miss #3. I'm naming it after you."*

### How the persona was built

**1. A character bible first, jokes second.** Before writing a single line, Moonpie got a written personality, kept at the top of [`src/game/persona.ts`](src/game/persona.ts):
- **Superiority and pedantry:** flags, capitals and borders are sacred academic truths.
- **Zero compliments:** even a perfect score is "the bare minimum for a functioning brain".
- **Literal and over-specific:** he corrects look-alike flags and sloppy spelling with clinical precision.
- **Loves order:** neat categories and clean data please him; timers and chaos ruffle him.
- **Dry deadpan:** calm, matter-of-fact condescension. No yelling, no emojis, no swearing.

He's inspired by the "pedantic genius" archetype, but is entirely original: no catchphrases, likeness or names from any show. Humour never targets real people or groups, only your flag knowledge.

**2. Research on what makes mascot humour land.** Before the funnier rewrite, I studied how comedy writers and game designers keep a character funny over hundreds of repetitions. Five rules came out of it and are built into the code:

| Principle | How Moonpie does it |
|---|---|
| **Be specific, not generic** | Wrong-answer lines are templates filled with real data: the distance between the two countries (calculated from their coordinates), the capital you picked, the flag you confused it with. |
| **Callbacks and grudges** | He reads your saved progress. Miss the same flag twice and he starts counting: *"Mistake #4 on this one. We're on a first-name basis with this error."* |
| **Escalation** | Poke him (tap the mascot) and he gets more irritated in four stages, from *"Do not touch the cut-out"* to *"I will fold you."* Streaks escalate too. |
| **A rare flash of sincerity** | Exactly once, at a 10-answer streak, he almost means it: *"…Fine. That was genuinely impressive. If you repeat that, I'll deny it."* The rarity is what makes the snark work. |
| **Never the same line twice in a row** | Every pool remembers its last pick, so you never hear the same remark back to back. |

**3. Context decides the line.** A small decision tree picks what he says after each answer:
- Picked a known look-alike flag? He **always** names the twin (Romania and Chad, Indonesia and Monaco…).
- Missed this country before? There's a good chance he **holds a grudge** and counts.
- Capitals quiz? He tells you **whose capital you actually picked**.
- Otherwise: a **distance joke** (with "near" and "far" versions), a **free lesson** from the country's hint, or a general roast.
- Ran out of time? A separate set of lines for being too slow.

**4. He reacts to everything, not just answers.**
- **Idle:** stare at a question for 9 seconds and he gets bored (*"Continents have drifted less slowly."*).
- **Setup:** he comments on every choice you make (*"Five seconds? Bold. Let's see how that ends."*).
- **Blitz:** he panics on your behalf as the clock runs down.
- **The globe:** distance jokes when you miss a city ("You missed Shanghai by 3,569 km. I've seen better aim from a weather balloon.") and a pedantic note when you tap a territory ("Greenland: not a country of its own. It belongs to Denmark.").
- **Online duels:** a verdict for every ending, from *"Victory. Try not to gloat. That's my department."* to *"You both missed it. The flag wins this round."*
- **Titles:** eight sarcastic ranks, from *Flag Toddler* to *Moonpie's Equal (He Disputes This)*, each unlocked with a roast.
- **Report card:** after each round he grades you A+ to F, with a teacher's note on accuracy, your best streak and the flags that need work.

**5. A body that matches the voice.** Moonpie is drawn in code as an SVG paper cut-out, with a torn white paper edge, a strip of tape and a T-shirt in the current theme colour. He has six moods (smug, eye-roll, face-palm, thinking, waving, idle), each with its own pose. He moves with choppy, frame-by-frame stop-motion animation, like a real paper puppet.

**6. Tested like code.** Over 150 hand-written lines live in one file, and unit tests keep them honest:
- Every line stays under 140 characters, with no emojis.
- 3,000 random country pairs are pushed through the templates to check for overlong lines or unfilled blanks.
- Look-alike picks always get a look-alike joke, and Capitals lines never mention flags.
- The sincere line fires at exactly 10 in a row.

---

## What you can play

| Game | How it works |
|---|---|
| **Guess the Country** | See a flag, pick the country from four options. |
| **Find the Flag** | See a country's name, pick its flag. |
| **Capitals** | Pick the capital city. |
| **Type It** | Every flag on one page; type the names. Forgiving about typos and partial names ("Bosnia", "DRC"). |
| **60-second Blitz** | As many as you can before the clock runs out. Streaks earn bonus points. |
| **Flashcards** | Flip cards with the capital, currency, a memory hint and a fun fact. One at a time or as a grid. |
| **Review deck** | Every flag you get wrong is saved here until you get it right twice in a row. |
| **Globe** | A realistic 3D Earth to explore, plus two map games. [More below](#the-globe). |
| **Play online** | Sudden-death 1v1 duels with strangers, or rooms of up to 8 friends. [More below](#play-online). |

**Make it yours:**
- **Filters:** pick any mix of continents, a difficulty (Easy, Medium, Hard) and the number of questions. No country ever repeats in a round.
- **Optional timer:** 5, 10, 15 or 20 seconds per question, or off. Type It gets one clock for the whole page.
- **Four themes:** Tangerine, Sky, Bubblegum and Night.
- **Pacing:** choose how fast the game moves on after each answer, and turn sound and vibration on or off.
- **Progress:** mastery by continent, best scores for every filter combination, and a daily streak.

### The globe

- **Explore:** a political map over NASA satellite imagery. Search or tap any country to fly there and see its flag, capital, largest city, languages, currency, region, area, people and a Moonpie fun fact, with the capital and largest city pinned. Tiny countries (Monaco, the Maldives…) get tappable rings.
- **Territories:** Greenland, Puerto Rico, Hong Kong and the other places that aren't one of the 195 say who they belong to (*"Autonomous territory of Denmark"*), with a button to jump there. Disputed areas get neutral wording.
- **Find it:** we name a country (tap it) or a city (tap where you think it is; up to 1,000 points by distance, with an arc from your pin to the answer).
- **Name it:** a country glows and pulses; pick its name from four (harder levels use its neighbours).
- Both games: difficulty and continent filters, an optional timer (5–20 seconds), 10 rounds that move on by themselves, and saved best scores.
- **Looks:** daylight everywhere, or *real sunlight* showing day and night (with city lights) as they are right now; drifting clouds, atmosphere and stars.

### Play online

No account needed: pick a name and go.

<p align="center">
  <img src="docs/screenshots/phone-duel-win.jpg" alt="The end of a duel: You win! It was Pakistan; you picked Pakistan, Ana picked North Korea" width="240">
</p>

- **Find a match (1v1 duel):** you're paired with the next player searching and the duel starts by itself. It's sudden death, 10 seconds per question:
  - Both right: the next question follows at once, a little harder each time.
  - One right, one wrong (or out of time): the right one wins.
  - Both wrong: you both lose. Neither answers: a tie. Thirty in a row: a draw.
  - A versus bar shows you (highlighted) against your opponent, whether each has locked in, and the streak. Your result stays hidden until your opponent answers.
- **Rooms with friends:** create one and share the 4-letter code or invite link (up to 8 players). The host picks the number of flags, seconds per flag, difficulty and continents. Faster correct answers score more (200–1,000 points); live scoreboard, the answer after each question, then a podium and the flags you missed.
- Every question is multiple choice: see a flag and pick the country, or see a country and pick its flag.

---

## Design

The look is deliberately the category standard: bright, rounded and friendly, at the polish level of the best learning apps. A few rules hold everywhere:
- **Colour:** the brand colour is never green. Green only ever means a right answer, and red a wrong one.
- **Type:** one rounded typeface (Nunito) throughout.
- **Buttons:** chunky, with a solid lip that presses down when you tap.
- **Feedback:** a bar slides up after every answer with the verdict, the right answer and a Continue button.
- **Layout:** Home fills one screen with no scrolling, from a phone up to a 1920px monitor.
- **Accessibility:** readable contrast in every theme (WCAG AA), full keyboard play on desktop, screen-reader labels on flags and controls, and reduced-motion support.

The full design system (colours, type scale, components and rules) is in [`DESIGN.md`](DESIGN.md). Product goals and principles are in [`PRODUCT.md`](PRODUCT.md).

---

## Get the app

- **On the web:** open the link above. On a phone, use *Add to Home Screen* (Share menu in Safari, or the browser menu on Android) to install it like an app. It works offline after the first visit.
- **Android:** download `FunWithFlags.apk` from the [apps-latest release](https://github.com/AishvaryaRamesh08/fun-with-flags/releases/tag/apps-latest) and open it (you may need to allow installs from your browser).
- **iPhone (as a native app):** `FunWithFlags-unsigned.ipa` is on the same release. Install it with AltStore or Sideloadly and a free Apple ID; it needs re-signing every 7 days. The web version above is the easy option.

The native apps are built with [Capacitor](https://capacitorjs.com) from the same code as the website, and add real haptics and themed status bars. They are rebuilt in GitHub Actions on every change to `main`, so no Xcode or Android Studio is needed.

---

## Under the hood

- **Stack:** React 19, TypeScript, Vite and Tailwind CSS v4. Installable and offline as a PWA; Capacitor for the native apps.
- **No accounts:** progress, settings and theme live in your browser's local storage. The only server is for online play, and it only knows the name you type for a game.
- **The globe:** [globe.gl](https://github.com/vasturiano/globe.gl) and three.js, with a custom Earth shader: NASA Blue Marble daylight imagery, city lights on the night side, terrain relief, sun glint on the oceans only, a drifting cloud layer, atmosphere and a 3D star field. *Real sunlight* shows day and night as they are right now. Borders and coastlines come from Natural Earth 1:10m and are drawn once each as crisp, anti-aliased lines that thicken as you zoom in. Tiny countries get tappable rings. The globe (about 3 MB) loads only when you open it and is then cached for offline play.
- **Online play:** a [Cloudflare Worker](https://developers.cloudflare.com/workers/) serves the site and the multiplayer API; each room is a [Durable Object](https://developers.cloudflare.com/durable-objects/) that referees the game: it picks the flags, runs the clock with alarms, checks every answer and keeps the scores; a matchmaking Durable Object pairs players searching for a duel. Players connect over WebSockets (hibernatable, so idle rooms cost nothing), reconnect without losing their seat, and the host role passes on if the host leaves. Code: `worker/` and `src/multiplayer/`.
- **Fast loading:** Home ships first; every other screen is its own small file, fetched in the background while you're on Home. The globe and its imagery load only when opened.
- **Spaced repetition:** each country moves between Leitner boxes. A flag is *mastered* after three right answers in a row, and wrong answers send it to the Review deck.
- **Sounds:** synthesised in the browser with the Web Audio API, so there are no audio files to download.
- **Tests:**
  - Vitest unit tests cover the game engine, answer matching and Moonpie's lines.
  - Playwright end-to-end tests play real rounds of every mode on a phone, a desktop and the exact bundle the native apps load.
  - Multiplayer tests run two players in separate browsers against a local copy of the server: a room game, every duel ending, matchmaking and reconnecting.

### Country database

`src/data/countries.json` is generated; don't edit it by hand.

| File | What it holds |
|---|---|
| `data/raw/countries.json` | Snapshot of the open [mledoze/countries](https://github.com/mledoze/countries) dataset |
| `data/curated/<region>.json` | Hand-written difficulty tier, memory hint and fun fact for every country |
| `data/curated/overrides.json` | Name, alias, capital and currency fixes |
| `data/curated/confusables.json` | Look-alike flag groups (used for Hard mode and Moonpie's look-alike jokes) |

```bash
npm run data:build     # regenerate countries.json and the flags
npm run data:validate  # check every country is complete
npm run data:globe     # rebuild the globe's borders, country details and cities
node scripts/make-globe-textures.mjs  # recompress the Earth textures
```

Spotted a wrong hint or fact? Edit the region file and open a pull request.


### Deploy to Cloudflare (website + online play)

The site and online play run on [Cloudflare Workers](https://developers.cloudflare.com/workers/), comfortably inside the free plan (static files are free and unlimited; the multiplayer server allows roughly 1,500 duels a day before the free limits).

**From the Cloudflare dashboard (connected to this repo):**

| Setting | Value |
|---|---|
| Build command | `npm run build:cf` |
| Deploy command | `npx wrangler deploy` |
| Production branch | `main` |

Every merge to `main` then redeploys to `https://fun-with-flags.<your-subdomain>.workers.dev`.

**Or from your computer:** `npx wrangler login`, then `npm run cf:deploy`.

To let the GitHub Pages copy and the phone apps play online too, set the repository variable `MULTIPLAYER_URL` to the worker's address.

### Run it locally

```bash
npm install
npm run dev        # local dev server
npm test           # unit tests
npm run e2e        # end-to-end tests (phone, desktop, app bundle)
npm run app:sync   # build the native app bundle (then app:ios / app:android to open the projects)
npm run cf:dev     # the Cloudflare version with online play, at http://localhost:8787
npm run e2e:mp     # online play tests: two players in separate browsers play a whole game
```

Every push to `main` is tested and deployed to GitHub Pages automatically, and the phone apps are rebuilt.

---

## Meet the developer

Fun with Flags is designed and built by **Aishvarya Ramesh**: MS MIS at Texas A&M, previously Senior Software Engineer, Data Engineering at Wells Fargo.

- 🌐 [Portfolio](https://aishvaryaramesh08.github.io/)
- 💼 [LinkedIn](https://www.linkedin.com/in/aishvarya-ramesh/)
- 🐙 [GitHub](https://github.com/AishvaryaRamesh08/fun-with-flags)

In the game, the GitHub button in the top bar (and the credit in every footer) opens a *Meet the developer* card with these links.

---

## Credits

- Flags: [flag-icons](https://github.com/lipis/flag-icons) (MIT); Afghanistan's current flag from [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Flag_of_the_Taliban.svg) (public domain).
- Icons: [Lucide](https://lucide.dev) (ISC); GitHub mark from [Octicons](https://github.com/primer/octicons) (MIT).
- Typeface: [Nunito](https://fonts.google.com/specimen/Nunito) (OFL).
- Country data: [mledoze/countries](https://github.com/mledoze/countries) (ODbL).
- Borders: [Natural Earth](https://www.naturalearthdata.com) 1:10m (lines) and 1:50m (country shapes) via [world-atlas](https://github.com/topojson/world-atlas) (public domain).
- Cities: [GeoNames](https://www.geonames.org) via [all-the-cities](https://github.com/zeke/all-the-cities) (CC BY 4.0).
- Earth imagery: NASA Blue Marble and Black Marble, as packaged with [three-globe](https://github.com/vasturiano/three-globe) (MIT).

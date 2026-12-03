# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(A React + Vite web app, also wrapped as iOS and Android apps with Capacitor. The apps reuse the web design; there is no separate native design language.)

## Users

Anyone who enjoys geography trivia and wants to learn the world's flags, capitals and currencies: public visitors on the web and, later, app users. The owner is the first and most frequent player, mostly on a phone, often in short sessions. A first-time visitor must understand the game and enjoy Moonpie within seconds.

## Product Purpose

An ad-free flag quiz that teaches all 195 countries (193 UN members, Vatican City, Palestine) through quick games, typing practice and flashcards. Success means players come back, get better, and remember flags long-term (mistakes feed a Review deck).

## Positioning

The flag game with a personality: Moonpie, a smug paper cut-out genius who roasts your answers with jokes about what you actually did (distance to the right answer, look-alike flags, repeat mistakes), and never compliments you. No ads, no login, no tracking, works offline.

## Operating Context

Played on phones first (one-handed, portrait, short sessions), also on desktop. Works offline. No accounts: progress, settings and theme live on the device.

## Capabilities and Constraints

- Modes: Guess the Country, Find the Flag, Type It (every flag on one page, partial and typo-tolerant answers), Capitals, 60-second Blitz; Flashcards (one at a time or grid) and a Review deck fed by mistakes.
- Filters: continents (multi-select), difficulty Easy/Medium/Hard (tiers), question count. No country repeats within a game.
- Settings: theme, pace between questions, sound, vibration. Stats: mastery by continent, best scores per filter, day streak.
- Data: src/data/countries.json (generated); flags are flag-icons SVGs in a uniform 4:3 frame.
- Stack: React 19, Vite, Tailwind v4, Capacitor 9; deployed to GitHub Pages; tests in Vitest and Playwright.
- Apps: Android APK for the owner's own phone now; app store publishing undecided.

## Brand Commitments

- Name: Fun with Flags.
- Mascot: Moonpie, an original paper cut-out cartoon (lanky, side-parted hair, T-shirt with a pennant emblem). He is the highlight of the product. Persona: smug, pedantic vexillology genius in the spirit of a Sheldon Cooper-style character, without the show's catchphrases, likeness or name. Dry deadpan, zero compliments, no emojis, no swearing. Humor should keep getting funnier.
- Look (chosen 2026-12): the category canon, Duolingo-level polish, straight and friendly. Brand color is never green: orange by default, with light-blue and baby-pink themes and a dark Night theme. Green only marks a correct answer.
- Moonpie's lines live in src/game/persona.ts; lines stay under 140 characters.

## Evidence on Hand

- 195 countries with hand-written hints and fun facts (data/curated/).
- No testimonials, reviews, user counts or press exist; never invent them.

## Product Principles

1. Moonpie is the star: every moment of play should give him something specific to react to.
2. Learning sticks through mistakes: wrong answers teach (hint, right answer highlighted, Review deck).
3. Fast and phone-first: one-handed play, quick pacing, nothing slows the next question down.
4. Respect the player: no ads, no tracking, no login, works offline.

## Accessibility & Inclusion

Readable contrast in every theme (WCAG AA: text ≥ 4.5:1, borders ≥ 3:1), reduced-motion respected, keyboard play on desktop, screen-reader labels on flags and controls. Humor never targets real people or groups.

---
name: Fun with Flags
description: An ad-free flag quiz with a smug paper cut-out tutor, in bright, rounded, pressable learning-app style.
colors:
  bg: "#fff7ef"
  surface: "#ffffff"
  raised: "#ffeedd"
  line: "#f0dccb"
  line-strong: "#dcc1aa"
  fg: "#3b271a"
  muted: "#7a5c48"
  accent: "#ee6a12"
  accent-ink: "#ad4308"
  accent-deep: "#c25208"
  accent-dim: "#ffe6d1"
  on-accent: "#ffffff"
  correct: "#23a047"
  correct-ink: "#157a33"
  correct-dim: "#def6e4"
  wrong: "#e5484d"
  wrong-ink: "#b4232a"
  wrong-dim: "#fde4e5"
typography:
  display:
    fontFamily: "Nunito, ui-rounded, system-ui, sans-serif"
    fontSize: "4.5rem"
    fontWeight: 900
    lineHeight: 1.1
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Nunito, ui-rounded, system-ui, sans-serif"
    fontSize: "2.15rem"
    fontWeight: 900
    lineHeight: 1.1
    letterSpacing: "-0.01em"
  screen-title:
    fontFamily: "Nunito, ui-rounded, system-ui, sans-serif"
    fontSize: "1.7rem"
    fontWeight: 900
    lineHeight: 1.1
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Nunito, ui-rounded, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 900
    lineHeight: 1.1
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Nunito, ui-rounded, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 700
    lineHeight: 1.5
    fontFeature: "tnum"
  body-small:
    fontFamily: "Nunito, ui-rounded, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 800
    lineHeight: 1.25
  button:
    fontFamily: "Nunito, ui-rounded, system-ui, sans-serif"
    fontSize: "19px"
    fontWeight: 900
    lineHeight: 1
    letterSpacing: "0.06em"
  label:
    fontFamily: "Nunito, ui-rounded, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.33
    letterSpacing: "0.05em"
rounded:
  ui: "16px"
  panel: "12px"
  inset: "10px"
  thumb: "8px"
  full: "9999px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "20px"
  gutter-md: "32px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    typography: "{typography.button}"
    rounded: "{rounded.ui}"
    padding: "12px 16px"
    height: "56px"
  button-ghost:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.accent-ink}"
    typography: "{typography.button}"
    rounded: "{rounded.ui}"
    padding: "12px 16px"
    height: "56px"
  button-ghost-hover:
    backgroundColor: "{colors.raised}"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.ui}"
    padding: "16px"
  tile:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.fg}"
    rounded: "{rounded.ui}"
  tile-hover:
    backgroundColor: "{colors.raised}"
  tile-selected:
    backgroundColor: "{colors.accent-dim}"
    textColor: "{colors.accent-ink}"
  tile-right:
    backgroundColor: "{colors.correct-dim}"
    textColor: "{colors.correct-ink}"
  tile-wrong:
    backgroundColor: "{colors.wrong-dim}"
    textColor: "{colors.wrong-ink}"
  chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.fg}"
    typography: "{typography.body-small}"
    rounded: "{rounded.full}"
    padding: "6px 14px"
    height: "44px"
  chip-selected:
    backgroundColor: "{colors.accent-dim}"
    textColor: "{colors.accent-ink}"
  icon-button:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.muted}"
    rounded: "{rounded.full}"
    size: "44px"
  input:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.fg}"
    rounded: "{rounded.inset}"
    padding: "0 8px"
    height: "44px"
  progress-bar:
    backgroundColor: "{colors.raised}"
    rounded: "{rounded.full}"
    height: "16px"
  progress-bar-fill:
    backgroundColor: "{colors.accent}"
    rounded: "{rounded.full}"
  speech-bubble:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.fg}"
    rounded: "{rounded.ui}"
    padding: "10px 14px"
---

# Design System: Fun with Flags

## Overview

**Creative North Star: "The Bright Classroom with a Smug Tutor"**

Fun with Flags is the category canon for learning apps, executed straight at Duolingo-level polish: a softly tinted page, white cards with light borders, one heavy rounded sans, and chunky controls that sit on a solid lip and press down when tapped. Nothing is ironic and nothing is retro. The chrome stays friendly, predictable and quiet so the one character on screen can be loud.

That character is Moonpie, a paper cut-out puppet with a rough white paper edge, a drop shadow and a strip of tape, who moves in choppy stop-motion steps. He is the only illustrated, textured, frame-by-frame thing in the product; everything around him is clean, flat-colored and tactile. His T-shirt takes the theme accent, so he always belongs to whichever of the four themes is on.

Density is phone-first and generous: one column, 16px gutters, 44px minimum touch targets, big type for questions and scores. Four themes (Tangerine default, Sky, Bubblegum, Night) swap only color variables; shape, type and motion never change between them. The confirmed anti-reference is the previous terminal look: VT323 or monospace type, scanlines, glow, bracket buttons.

**Key Characteristics:**
- One face, Nunito, at 600 to 900 weight; headings 900, body 700.
- Pressable things have a solid 4px lip and drop into it on press; static things are flat.
- 16px corners on every surface and button; pills for chips, icon buttons and bars.
- Brand color is a theme accent (orange, blue, pink); green appears only for a right answer.
- Moonpie is the only illustration, the only texture and the only stop-motion.

## Colors

A warm-white page, white cards and a single saturated accent per theme, with green and red reserved for the answer verdict.

### Primary
- **Tangerine** (accent): every filled call to action, the progress fill, the review badge, Moonpie's shirt, mode icons and the Blitz button. Fills only; text never sits in this value on a light page.
- **Burnt Tangerine Ink** (accent-ink): the accent when it is text or an outline: ghost button labels, selected chip and tile labels, title names, focus rings, inline highlighted words.
- **Deep Tangerine Lip** (accent-deep): the solid lip under the primary button.
- **Apricot Wash** (accent-dim): the background of a selected chip or picker tile, and the text selection color.
- **On-Accent White** (on-accent): labels on accent fills. Allowed only because button labels are 19px/900 large text.

### Neutral
- **Warm Paper** (bg): the page. Also the inside of the Type It input so it reads as sunk into its card.
- **Card White** (surface): cards, tiles, chips, icon buttons, the speech bubble.
- **Peach Cream** (raised): hover fill on tiles and ghost buttons, empty progress track, flashcard back face, inactive toggle track.
- **Biscuit Line** (line): the 2px border on every card, tile and chip, and the lip color of neutral pressables.
- **Toasted Line** (line-strong): the speech bubble border and tail, where the bubble must separate from the page more firmly than a card.
- **Cocoa** (fg): all primary text.
- **Milk Cocoa** (muted): secondary text, counts, captions, icon button glyphs.

### Feedback
- **Right Green** (right) / **Right Ink** (right-ink) / **Mint Wash** (right-dim): border-and-lip, label and fill of a correct answer tile.
- **Wrong Red** (wrong) / **Wrong Ink** (wrong-ink) / **Blush Wash** (wrong-dim): the same three roles for a wrong answer, plus the Blitz timer in its last 10 seconds.

### Themes
The frontmatter holds Tangerine, the default set on `<html data-theme="tangerine">`. The other themes override the same variable names and nothing else:
- **Sky:** bg #f2f9ff, raised #e0f1fd, line #d3e6f4, line-strong #b0cde2, fg #142b40, muted #4c6478, accent #1c8fdc, accent-ink #0b65a6, accent-deep #1370b0, accent-dim #dbeffc.
- **Bubblegum:** bg #fff4f8, raised #ffe4ef, line #f5d3e1, line-strong #e6b3c8, fg #3d1d2b, muted #7d4e62, accent #e24b8b, accent-ink #b0235f, accent-deep #b82f69, accent-dim #ffdeeb.
- **Night:** bg #121e28, surface #1b2a36, raised #233746, line #2f4555, line-strong #3f586b, fg #f1f5f8, muted #a7b8c5, accent #ff8c3a, accent-ink #ffa463, accent-deep #c2611c, accent-dim #3a2a1f, on-accent #1a1006 (dark label on orange), right #3cc464, right-ink #6fe08f, right-dim #173524, wrong #ff6b6f, wrong-ink #ff9a9d, wrong-dim #3d1f22.

### Named Rules
**The Green Means Right Rule.** Green is never the brand, never a button, never decoration. It appears only on a correct answer. Every theme accent is orange, blue or pink.

**The Ink for Words Rule.** Accent fills use the bright accent; accent text and outlines use accent-ink. A bright accent word on a light page fails contrast.

**The Variables Only Rule.** Components read color variables, never theme hex values, so all four themes work without per-theme code. Moonpie's shirt is `var(--color-accent)` for this reason.

## Typography

**Display Font:** Nunito (with ui-rounded, system-ui, sans-serif), self-hosted from fontsource at 600, 700, 800 and 900.
**Body Font:** the same Nunito.

**Character:** One soft, rounded geometric sans carries everything; hierarchy comes from weight and size, never from a second face. Heavy 900 headings read friendly rather than loud because the letterforms are round.

### Hierarchy
- **Display** (900, 4.5rem, 1.1): the score on Results, in accent ink. Numbers only.
- **Headline** (900, 2.15rem, 3rem from md, 1.1): the app name on Home; country names in Find the Flag at 2.25rem.
- **Screen title** (900, 1.7rem, or 1.4rem past 14 characters, 1.1): the TopBar title next to the back button; truncates to one line.
- **Title** (900, 1.25rem, 1.1): section headings in cards, mode tile names, difficulty labels.
- **Body** (700, 16px): base text everywhere, tabular numerals on by default so scores and counts don't jitter.
- **Body small** (800, 0.875rem): chips, answer tile names, row labels, Moonpie's bubble at 14 to 15px/700.
- **Button** (900, 19px, 0.06em, uppercase): every `.btn` label; Blitz and Start grow to 1.5rem.
- **Label** (700, 0.75rem, 0.05em, uppercase): small metadata labels beside or under content: pool sizes, stat captions, "tap anywhere to continue".

### Named Rules
**The One Face Rule.** Nunito only, nothing lighter than 600. Hierarchy is weight and size.

**The Sentence Case Rule.** Headings and titles are sentence case and balanced (`text-wrap: balance`). Only buttons and small metadata labels are uppercase, and both are tracked.

**The No Emoji Rule.** Titles are plain text; the TopBar strips a leading emoji. Icons come from the icon set, not from characters.

## Layout

A single centered column that widens in three steps: 448px on phones (max-w-md), 768px from md, 1152px from lg, with 16px side gutters (32px from md) and safe-area padding top and bottom. Screens inside it cap again where reading width matters (Setup and Results at 768px, Play at 896px).

Vertical rhythm is a stack with 16px gaps between cards; 12px between tiles in a grid; 8px between chips. Card padding is 16px, 20px for the score card. Home's mode tiles are a 2-column square grid on phones and 4 across from md. Play answers stack on phones and go 4 across (Find the Flag) or flag-left, answers-right (Capitals) from lg. Stats goes to two columns from lg.

The Setup screen pins its Start button to the bottom of the viewport on a 95% page-colored, blurred strip so the primary action is always under the thumb. Every touch target is at least 44px; buttons are 56px tall, Blitz 64px.

Flags always render in a 4:3 frame (`object-cover`) so grids line up whatever the flag's real proportion.

## Elevation & Depth

Depth is tactile, not atmospheric. Surfaces are flat white on a tinted page, separated by 2px borders. Anything that can be pressed sits on a solid, unblurred lip below it in the border color, and pressing translates it down by the lip height while the lip disappears, so it feels like a physical key. There are no blurred UI shadows; the only soft shadow in the product is inside Moonpie's paper filter.

### Shadow Vocabulary
- **Neutral lip** (`box-shadow: 0 4px 0 var(--color-line)`): tiles and ghost buttons at rest.
- **Accent lip** (`box-shadow: 0 4px 0 var(--color-accent-deep)`): the primary button.
- **Selected lip** (`box-shadow: 0 4px 0 var(--color-accent)`): a chosen picker tile (difficulty, pace, theme).
- **Verdict lips** (`0 4px 0 var(--color-correct)` / `0 4px 0 var(--color-wrong)`): answered tiles.
- **Small lip** (`box-shadow: 0 2px 0 var(--color-line)`): chips and the speech bubble.
- **Bar highlight** (`inset 0 -4px 0 rgb(0 0 0 / 0.08), inset 0 3px 0 0 rgb(255 255 255 / 0.3)`): the progress fill, a glossy pill.
- **Paper shadow** (SVG `feDropShadow dx 1.6 dy 2.6 blur 1.3, black 30%`): Moonpie only.

### Named Rules
**The Lip Means Press Rule.** A lip is a promise that the thing can be pressed. Static cards never get one; pressables always do, and lose it on `:active` with `translateY(lip height)` over 90ms ease-out.

## Shapes

Soft and uniform. Every card, tile, button and the speech bubble share one 16px corner (`--radius-ui`); chips, icon buttons, the progress bar, the toggle and the grade badge are full pills or circles. Smaller nested things step down: 12px for flashcard hint panels and Moonpie's poke target, 10px for the hero flag, inputs and theme swatches, 8px for flag thumbnails. Borders are 2px almost everywhere (the grade badge uses 4px accent). The speech bubble's tail is a rotated, skewed square with 4px rounding, pointing back at Moonpie.

**The One Corner Rule.** Top-level surfaces use 16px and nothing else; only elements nested inside a surface get a smaller radius.

## Components

### Buttons
Chunky, confident and loud: full-width or half-width, uppercase, on a lip.
- **Shape:** 16px corners, 2px border, minimum 56px tall, 12px/16px padding, icon and label with 8px gap.
- **Primary:** accent fill and border, on-accent label, accent-deep lip. Hover (pointer devices only) brightens to 106%. One per screen region: Blitz on Home, Start on Setup, Play again on Results.
- **Ghost:** white fill, line border and lip, accent-ink label. Hover fills raised. Used for secondary routes (Flashcards, Review, Home).
- **Press:** drops 4px, lip removed, 90ms ease-out. Disabled is 40% opacity.
- **Focus:** global 3px accent-ink outline, 2px offset.

### Tiles
The pressable white card: mode tiles, answer options, picker options.
- **Rest:** white, 2px line border, 16px corners, neutral lip. Hover fills raised.
- **Selected:** accent-dim fill, accent border, accent-ink text, accent lip.
- **Right / Wrong:** mint or blush wash, green or red border and lip, ink-colored text with a check or cross icon. Other options dim to 60%.

### Chips
- **Style:** white pill, 2px line border, 2px lip, 44px tall, 14px/800 text, optional leading icon.
- **State:** selected (`aria-pressed` or `aria-checked`) turns accent-dim with accent border and accent-ink text. Press drops 2px. Used for filters (mode, continents, count), counters (streak, score) and small actions (Share, Practise).

### Cards / Containers
- **Corner Style:** 16px.
- **Background:** surface white.
- **Shadow Strategy:** none; flat (see Elevation).
- **Border:** 2px line; accent border to call out a new title.
- **Internal Padding:** 16px, 20px for the score card; rows inside separated by 1px line rules.

### Inputs / Fields
- **Style:** the Type It answer field: 44px tall, page-colored fill (sunk into its card), 2px line border, 10px corners, centered 16px text, muted placeholder.
- **Focus:** border turns accent; caret is accent.
- **Solved / Revealed:** the field is replaced by a filled label.

### Navigation
- **TopBar:** a 44px round icon button (back or close) on the left, the screen title filling the rest, optional chip on the right.
- **Icon button:** white circle, 2px line border, muted glyph at 1.25rem; presses by scaling to 92%. No lip.
- **Progress bar:** 16px pill, raised track, accent fill with glossy inset, width animates over 500ms.
- **Toggle switch:** 56 by 32px pill; accent fill with on-accent knob when on, raised track with muted knob when off.

### Icons
Lucide line icons only, one 2px stroke, `currentColor`, sized to the text at 1.1em. Mode icons are 2.25rem in accent.

### Moonpie (signature component)
The paper cut-out mascot in a 120 by 150 SVG, 4:5 proportion. A rough white paper border (dilated, noise-displaced), a soft drop shadow and a strip of tape make him look cut out and stuck on. Shirt in the theme accent with a pennant emblem; skin, hair and striped sleeves are fixed illustration colors.
- **Size:** 180px on Home and Results, 240px from md (`mdSize`); smaller beside questions in Play.
- **Moods:** idle, wave, thinking, smug, eyeroll, facepalm, each a pose plus a `steps()` animation (2 to 4 frames) for a choppy stop-motion feel. Eyes blink every 4.5s.
- **Poke:** he is a button. A tap plays a 360ms squash-and-stretch "boing" and escalates his mood (smug, eyeroll, facepalm); pressing squashes him to 94% with a 2-degree tilt.
- **Speech bubble:** white, 16px corners, 2px line-strong border, 2px lip, 14 to 15px/700 text, a tail pointing back at him, popping in with a 220ms overshoot (`cubic-bezier(0.2, 0.9, 0.3, 1.3)`). Announced politely to screen readers.

### Motion vocabulary
- Press: 90ms ease-out. Hover and color: 120ms.
- Question swap: the card swishes out left (260ms, rotating -7deg) and the next swishes in from the right (340ms, `cubic-bezier(0.2, 0.8, 0.2, 1)`).
- Wrong answer: 350ms horizontal shake. New elements pop in over 250ms.
- Flashcards: a 450ms 3D flip with 1200px perspective.
- Confetti: paper strips, dots and squares falling once in the theme accent plus blue, pink, orange and a sunny yellow, on good results only.
- `prefers-reduced-motion` collapses all of it to an instant change.

## Do's and Don'ts

### Do:
- **Do** use the bright accent for fills and accent-ink for any accent-colored text or outline.
- **Do** give every pressable element a solid lip (4px, chips 2px) that disappears on press, and keep static cards flat.
- **Do** use 16px corners on every top-level surface and button, and pills for chips, icon buttons and bars.
- **Do** set every color through the theme variables so Tangerine, Sky, Bubblegum and Night all work unchanged.
- **Do** keep flags in the 4:3 frame with a line ring (2px hero, 1px thumbnail).
- **Do** keep touch targets at least 44px and primary buttons 56px.
- **Do** keep Moonpie large on Home and Results (180px, 240px from md) and give him a reaction for every moment of play.

### Don't:
- **Don't** use green for anything but a correct answer.
- **Don't** bring back the terminal look: VT323 or monospace type, scanlines, glow, bracket buttons.
- **Don't** add a second typeface or any weight below 600.
- **Don't** use blurred drop shadows on UI; depth is the solid lip.
- **Don't** use emoji or Unicode symbols as icons or in titles; use Lucide.
- **Don't** put small labels or kickers above headings; small uppercase labels sit beside or under the content they describe.
- **Don't** give the stop-motion `steps()` timing, paper texture or tape to anything but Moonpie.

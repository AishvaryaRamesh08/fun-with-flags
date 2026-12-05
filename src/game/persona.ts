import type { Country } from '../data/types'

/**
 * Moonpie — the mascot of Fun with Flags.
 *
 * A smug paper cut-out who acts like a pedantic vexillology and geography genius
 * (a Sheldon-style personality, without the show's catchphrases):
 * - Superiority & pedantry: flags, capitals, currencies and borders are sacred academic truths.
 * - Zero compliments: even a perfect score is the bare minimum for a functioning brain.
 * - Literal & over-specific: corrects confusable flags and careless spelling with clinical precision.
 * - Routine & order: loves neat categories and clean data; ruffled by chaos, timers and sloppiness.
 * - Dry deadpan: calm, matter-of-fact condescension. No yelling, no emojis.
 * Tone by context: welcoming-yet-condescending at the start, smug on streaks, clinical on mistakes,
 * impatient in Blitz, brisk on Flashcards and Review. Lines stay under 140 characters.
 *
 * pick() never returns the same line twice in a row from the same pool.
 */

const lastPicked = new Map<readonly string[], string>()

export function pick(pool: readonly string[]): string {
  const prev = lastPicked.get(pool)
  const options = pool.length > 1 ? pool.filter((l) => l !== prev) : pool
  const line = options[Math.floor(Math.random() * options.length)]
  lastPicked.set(pool, line)
  return line
}
const chance = (p: number) => Math.random() < p

// ---------------------------------------------------------------- Greeting & session start

export const FIRST_VISIT = 'Welcome to Fun with Flags. I’ve already mapped out your disappointment.'

const GREETING = [
  FIRST_VISIT,
  '195 flags. I know them all. You have… enthusiasm, I suppose.',
  'Pull up a chair. Preferably the third one from the left. Never the second.',
  'No ads, no tracking, and zero mercy for guesswork.',
  'A two-dimensional paper cut-out is about to out-think you. Try to stay calm.',
  'Ah, starting a session. Nothing says “intellectual rigor” like clicking buttons and hoping.',
  'Let’s begin. Remember: sarcasm is a defense mechanism, and right now you need one.',
  'Ready? Good. I’ve cleared my schedule of nothing to watch this.',
  'One hundred ninety-five countries. Statistically, you should get at least three right by accident.',
  'I brought structure, accuracy, and superiority. You brought… whatever that is.',
  'The flags are loaded. Your brain, tentatively, follows.',
] as const

// ---------------------------------------------------------------- Correct answers & streaks

const RIGHT = [
  'Correct. I’d say something triumphant, but I have dignity.',
  'Right. Clearly, your brain borrowed a smart cell for that one.',
  'You got it! I’m stunned. Actually, no, I just lowered my bar to sea level.',
  'Correct. Even a pigeon pecking buttons gets lucky occasionally.',
  'You knew that. I’m writing it down under “Things That Should Not Surprise Me.”',
  'Correct. Quick—lock it in a vault before it escapes.',
  'Spot on. A modest victory for mammal-kind.',
  'Correct. Your neurons are finally holding hands and walking in the same direction.',
  'You matched the flag! Shall I alert the Nobel committee or just sigh?',
  'Correct. That was almost as smooth as my Tuesday routine.',
  'Right. Proceed immediately to acting normal.',
  'You didn’t guess! Look at you, acting like someone who reads.',
  'Correct. I’d clap, but paper cut-outs lack elbows.',
] as const

/** Right answers outside the flag modes (Capitals): no flag references */
const RIGHT_NO_FLAG = RIGHT.filter((l) => !l.includes('flag'))

const STREAK = [
  'A streak! Let me note this on a chalkboard so I can erase it later.',
  'Another right answer. Don’t worry, I won’t let it go to your head—there’s plenty of room.',
  'Streak alive. Try not to celebrate by licking a battery.',
] as const
const STREAK_TWO = 'Two in a row. Careful, too much success might give you a personality.'
const STREAK_FIVE = 'Five in a row. Still not a PhD in vexillology, but cute effort.'

/** After a correct answer; `streak` is the run including this answer */
/** Right answers that quote the actual country back at you (specific beats generic) */
const RIGHT_SPECIFIC = [
  '{a}. Correct. Its capital is {cap}, in case you were about to feel smart.',
  'Yes, {a}. They pay in {cur}. You pay in luck.',
  '{a}. Correct. Write it down before your brain garbage-collects it.',
  'Correct: {a}. I’ll be updating your file from “hopeless” to “occasionally adequate.”',
] as const
const STREAK_THREE = 'Three in a row. A hat trick. Do not put it on your résumé.'
/** Ten in a row: the one moment he almost means it (a flash of sincerity keeps the snark from wearing thin) */
const STREAK_TEN = 'Ten in a row. …Fine. That was genuinely impressive. If you repeat that, I’ll deny it.'

/** After a correct answer; `streak` is the run including this answer */
export function rightLine(streak: number, flagMode = true, answer?: Country): string {
  if (streak === 2) return STREAK_TWO
  if (streak === 3) return STREAK_THREE
  if (streak === 5) return STREAK_FIVE
  if (streak === 10) return STREAK_TEN
  if (streak >= 3 && chance(0.35)) return pick(STREAK)
  if (answer && chance(0.3)) return fit(fill(pick(RIGHT_SPECIFIC), { a: answer.name, cap: answer.capitals[0], cur: answer.currency.name }), () => pick(RIGHT))
  return pick(flagMode ? RIGHT : RIGHT_NO_FLAG)
}

/** Fill {placeholders} in a template */
function fill(template: string, values: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '')
}
/** Keep to the 140-character rule: long country names fall back to a general line */
function fit(line: string, fallback: () => string) {
  return line.length <= 140 ? line : fallback()
}

/** Rough distance between two countries' centres, in km */
export function distanceKm(a: Country, b: Country) {
  const toRad = (d: number) => (d * Math.PI) / 180
  const [lat1, lon1] = a.latlng
  const [lat2, lon2] = b.latlng
  const h = Math.sin(toRad(lat2 - lat1) / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(toRad(lon2 - lon1) / 2) ** 2
  return Math.round((12742 * Math.asin(Math.sqrt(h))) / 100) * 100
}
const km = (n: number) => `${n.toLocaleString('en-US')} km`

// ---------------------------------------------------------------- Wrong answers & confusables

const WRONG = [
  'Wrong. That wasn’t a guess; that was a cry for help.',
  'No. I’ve seen better cartography drawn with crayons on a napkin.',
  'Incorrect. Close only counts in horseshoes, hand grenades, and—well, mostly those two.',
  'No. Even my theoretical roommate would have cringed at that.',
  'Wrong. Bold, theatrical, and completely detached from reality.',
  'Incorrect. Let’s pause for a moment of silence for the atlas you ignored.',
  'Wrong. That wasn’t a slip of the finger; that was a slip of the curriculum.',
  'Incorrect. Fascinating. You invented a brand-new country just now.',
  'Wrong. If ignorance were a currency, you could buy a small island—probably the wrong one.',
  'Incorrect. You had a one-in-four shot and somehow found a fifth, wronger option.',
  'No. Don’t look at me like that; I didn’t make the world complicated.',
  'Incorrect. I’m adding this to my chart of “Humanity’s Quirks.”',
  'No. We’ll put that in the Review deck, right next to your excuses.',
  'Wrong. Precision is a virtue; you appear to be practicing a different religion.',
] as const
/** Only make sense when the question is about flags */
const WRONG_FLAG_ONLY = [
  'Wrong. You picked a flag purely because you liked its vibe. Its vibe is “incorrect.”',
  'No. Red, white, and blue do not all belong to the same team. Shocking, I know.',
  'No. Stripes don’t just mean “decorative lines,” despite your theory.',
] as const
const WRONG_WITH_FLAGS = [...WRONG, ...WRONG_FLAG_ONLY]
/** You picked a look-alike flag */
const WRONG_CONFUSABLE = [
  'A confusable flag! It’s like identical twins, except one actually has a passport.',
  'No. Look-alike flags exist specifically to punish overconfidence. Enjoy your punishment.',
] as const
const WRONG_SAME_CONTINENT = 'Wrong. Same continent, wrong nation. Like ordering soup and getting a trombone.'
const WRONG_OTHER_CONTINENT = 'Incorrect. That country isn’t even on the right side of the planet, let alone the screen.'
const WRONG_AGAIN = 'Wrong again. At this point, you’re practically conducting a study in error.'
const BLITZ_WRONG = 'Speeding through wrong answers is still just being wrong, faster.'

export interface WrongContext {
  answer: Country
  /** The option you picked (multiple choice) */
  chosen?: Country
  /** Flag questions (Guess the Country, Find the Flag); false for Capitals */
  flagMode: boolean
  /** Wrong answers in a row, including this one */
  wrongStreak: number
  blitz?: boolean
  /** How many times you've now missed this country, including this time (from your saved progress) */
  timesMissed?: number
  /** Capitals quiz */
  capitalMode?: boolean
}

/** Templates that use what actually happened. {a} answer, {c} your pick, {km} distance, {n} times missed */
const WRONG_SPECIFIC = {
  near: [
    '{c}? That’s {a}. Only {km} away. For you, practically a bullseye.',
    'Wrong neighbour. That’s {a}; {c} is {km} down the road.',
  ],
  far: [
    '{c} is {km} from {a}. You didn’t miss; you emigrated.',
    '{a}, not {c}. A mere {km} apart. Basically the same, if you’re a satellite.',
    'That’s {a}. You picked a country {km} away. Ambitious.',
  ],
  confusable: [
    '{c} and {a}: famously confused. Now by you, too.',
    'That’s {a}. {c} is the look-alike. Twins, different passports.',
  ],
  grudge: [
    '{a} again. That’s miss #{n}. I’m naming it after you.',
    '{a}. Mistake #{n} on this one. We’re on a first-name basis with this error.',
    '{a}. Again. At #{n}, it stops being an accident and becomes a hobby.',
  ],
  capital: [
    '{cap} is the capital of {a}. Yours, {ccap}, belongs to {c}. Different countries. Shocking.',
    'No. {ccap} is in {c}. {a} keeps its government in {cap}.',
  ],
  hint: ['That’s {a}. Free lesson: {hint}', '{a}. Memorise this, it’s on the test: {hint}'],
}

/** After a wrong answer: reacts to what you actually picked where it can */
export function wrongLine(ctx: WrongContext): string {
  const { answer, chosen, flagMode, blitz, timesMissed = 0, capitalMode } = ctx
  const general = () => wrongLineGeneral(ctx)
  const v = { a: answer.name, c: chosen?.name ?? '', cap: answer.capitals[0], ccap: chosen?.capitals[0] ?? '', n: String(timesMissed), hint: answer.hint }
  // A grudge: he remembers flags you keep getting wrong
  if (timesMissed >= 2 && chance(0.6)) return fit(fill(pick(WRONG_SPECIFIC.grudge), v), general)
  if (chosen && capitalMode && chance(0.45)) return fit(fill(pick(WRONG_SPECIFIC.capital), v), general)
  // A look-alike pick always gets a look-alike joke (named, or one of the general ones)
  if (chosen && flagMode && answer.confusableWith.includes(chosen.code))
    return chance(0.5) ? fit(fill(pick(WRONG_SPECIFIC.confusable), v), () => pick(WRONG_CONFUSABLE)) : pick(WRONG_CONFUSABLE)
  if (chosen && chance(0.35)) {
    const d = distanceKm(answer, chosen)
    return fit(fill(pick(d < 1500 ? WRONG_SPECIFIC.near : WRONG_SPECIFIC.far), { ...v, km: km(Math.max(d, 100)) }), general)
  }
  if (flagMode && !blitz && chance(0.15)) return fit(fill(pick(WRONG_SPECIFIC.hint), v), general)
  return general()
}

function wrongLineGeneral({ answer, chosen, flagMode, wrongStreak, blitz }: WrongContext): string {
  if (wrongStreak >= 2 && chance(0.4)) return WRONG_AGAIN
  if (blitz && chance(0.3)) return BLITZ_WRONG
  if (flagMode && chosen && answer.confusableWith.includes(chosen.code)) return pick(WRONG_CONFUSABLE)
  if (chosen && chance(0.3)) return chosen.continent === answer.continent ? WRONG_SAME_CONTINENT : WRONG_OTHER_CONTINENT
  return pick(flagMode ? WRONG_WITH_FLAGS : WRONG)
}

// ---------------------------------------------------------------- Type It (typing & spelling)

export const TYPE_IT = {
  intro: 'No timer! Take your time. Maybe consult a scribe.',
  orderAZ: 'Alphabetical order: calming, orderly, soothing. Your typing: a jump scare.',
  orderRandom: 'Random order keeps things lively. Mostly by watching you panic.',
  /** Spelled perfectly */
  clean: [
    'Clean spelling! I’m genuinely unsettled.',
    'Valid entry. My standards remain high enough to require a ladder.',
    ...RIGHT.filter((l) => !l.includes('flag')).slice(0, 6),
  ],
  /** Accepted with a typo or as part of the name; the full name is added after */
  forgiven: [
    'Forgiving spelling is a kindness I only extend because I pity your keyboard.',
    'Accepted. Though the ghost of a dictionary just wept softly.',
    'The parser forgave you. My soul did not.',
  ],
  wrong: [
    'That spelling looks like your cat walked across the keys in protest.',
    'You typed something! It vaguely resembled English, which is a start.',
    'Forgiving spelling doesn’t mean “creative jazz spelling.”',
    'Did you type that with your elbows, or are you just warming up?',
  ],
  gaveUp: [
    'Giving up? Predictable.',
    'Surrender accepted. Study these. Thoroughly.',
    'I knew you’d quit. I always know.',
  ],
}
export const typeItClean = () => pick(TYPE_IT.clean)
export const typeItForgiven = (fullName: string) => `${pick(TYPE_IT.forgiven)} Full name: ${fullName}.`

// ---------------------------------------------------------------- 60-second Blitz

/** The per-question timer ran out */
export const TIMEOUT = [
  'Time’s up. I’d have answered in the time it took you to blink. I did, actually.',
  'Out of time. The flag waited patiently. It’s the only one here who did.',
  'Clock wins. It was {answer}, which you’d know if you’d known.',
  'Silence is not an answer. It was {answer}.',
  'Too slow. Even continental drift made more progress.',
] as const
export const timeoutLine = (answer: Country) => pick(TIMEOUT).replace('{answer}', answer.name)

export const BLITZ = {
  start: [
    'Sixty seconds! Please try to panic in an orderly fashion.',
    'The clock is ticking. Screaming at the screen does not add time.',
    'Fast is good. Accurate is better. Doing both? Let’s not get greedy.',
  ],
  /** 45 seconds left */
  early: ['Hurry! The flag won’t magically label itself out of sympathy.', 'The clock is ticking. Screaming at the screen does not add time.'],
  /** 30 seconds left */
  half: [
    'Halfway done! Your speed is brisk; your accuracy is taking a scenic detour.',
    'Thirty seconds gone. Even my spot on the couch has more momentum.',
  ],
  /** 10 seconds left */
  end: [
    'Ten seconds left! Channel your inner genius—or at least your inner caffeinated squirrel.',
    'Final countdown! Try not to end on a complete hallucination.',
  ],
  /** Results screen after Blitz */
  over: [
    'Time’s up! Pencils down, pride slightly bruised.',
    'Blitz mode reveals everything. Mostly that you blink too much under pressure.',
    'Sixty seconds over! Reality has arrived, and it brought a spreadsheet.',
  ],
}

// ---------------------------------------------------------------- Flashcards & Review deck

export const FLASHCARDS = {
  study: [
    'Flip the card. Read the capital, currency, and hint. Yes, the words are there for a reason.',
    'Fun facts! A little trivia candy before you go right back to missing them.',
    'Front: flag. Back: facts. Middle: your struggle to remember both.',
    'Hints are clues, not cheat codes—though judging by your score, you need all the help you get.',
    'Check the currency! You can’t buy a pretzel in Europe with monopoly money—or a flag.',
    'Flashcards are a routine. Routines are good. Your recall is… a work in progress.',
    'Try reading the hint before clicking. It’s a radical, experimental technique.',
  ],
  review: [
    'Welcome back to the Review deck—your personal hall of fame for “oops.”',
    'The Review deck misses you. Mostly because you keep coming back.',
    'Missed it once? No problem. Repetition builds character. You’re going to be very characterful.',
    'Every card in Review is a polite reminder that guessing isn’t a strategy.',
  ],
  reviewEmpty: 'Your Review deck is getting smaller! Don’t worry, I’ll find new ways to humble you.',
}

// ---------------------------------------------------------------- Filters, settings & meta

export const SETUP = {
  start: 'Choose your filters. Not that a drop-down menu can fix a trivia tragedy.',
  typeIt: 'No timer! Take your time. Maybe consult a scribe.',
  blitz: 'Sixty seconds! Please try to panic in an orderly fashion.',
  mode: 'Changing modes again? Indecision is not a scientific method.',
  continent: [
    'Filtering by continent helps, much like wearing floaties in a kiddie pool.',
    'Pick a continent and stick with it. Commitment is scary, I know.',
  ],
  difficulty: 'Easy mode: for beginners. Medium: for people who paid half-attention. Hard: for people who like pain.',
  hard: 'Hard mode has look-alike flags. They’re the doppelgängers of vexillology.',
  count: 'Changing the question count won’t change the capital of Kazakhstan. Sorry.',
}

export const STATS = [
  'Ad-free, offline, and no tracking. Your mistakes stay strictly between us and this device.',
  'The country database is spotless. Your quiz score, however, needs a mop.',
  'Works offline! Great for flights, subways, and moments when Wi-Fi isn’t to blame.',
] as const

// ---------------------------------------------------------------- Results

const RESULT = {
  perfect: [
    'Perfect score. The questions were clearly too easy.',
    'All correct. That’s the bare minimum for a functioning brain. Don’t expect a parade.',
    'Session over! You survived. I remain thoroughly underwhelmed.',
  ],
  good: [
    'Score tallied. Not bad—if we grade on a curve invented by a generous Labrador.',
    'Session over! You survived. I remain thoroughly underwhelmed.',
    'Adequate. I’d have scored higher asleep.',
  ],
  meh: [
    'Score tallied. Not bad—if we grade on a curve invented by a generous Labrador.',
    'Mediocre. For you, that might be a personal best.',
    'Session over! You survived. I remain thoroughly underwhelmed.',
  ],
  bad: [
    'That was painful to watch. Flashcards. Now.',
    'A random number generator would have beaten you.',
    'Session over! You survived. Your score, regrettably, did not.',
  ],
} as const
export type ResultTier = keyof typeof RESULT
export const resultTier = (pct: number): ResultTier => (pct === 100 ? 'perfect' : pct >= 70 ? 'good' : pct >= 40 ? 'meh' : 'bad')
export const resultLine = (tier: ResultTier, blitz = false) => (blitz && chance(0.5) ? pick(BLITZ.over) : pick(RESULT[tier]))
/** His face for each verdict: never pleased. A perfect score gets an eye-roll ("too easy"). */
export const RESULT_MOOD = { perfect: 'eyeroll', good: 'smug', meh: 'eyeroll', bad: 'facepalm' } as const

// ---------------------------------------------------------------- Default line per mood

export const MOOD_LINES = {
  idle: GREETING,
  wave: GREETING,
  thinking: ['Take your time. I’ll just stand here, being right.', 'Any decade now.'],
  smug: RIGHT,
  eyeroll: ['Oh, how thrilling for you.', 'Wake me when it gets difficult.'],
  facepalm: WRONG,
} as const

/** Every line Moonpie can say (for tests: length and style rules) */
export const ALL_LINES: string[] = [
  ...GREETING, ...RIGHT, ...STREAK, STREAK_TWO, STREAK_FIVE,
  ...WRONG_WITH_FLAGS, ...WRONG_CONFUSABLE, WRONG_SAME_CONTINENT, WRONG_OTHER_CONTINENT, WRONG_AGAIN, BLITZ_WRONG,
  TYPE_IT.intro, TYPE_IT.orderAZ, TYPE_IT.orderRandom, ...TYPE_IT.clean, ...TYPE_IT.forgiven, ...TYPE_IT.wrong, ...TYPE_IT.gaveUp,
  ...Object.values(BLITZ).flat(), ...FLASHCARDS.study, ...FLASHCARDS.review, FLASHCARDS.reviewEmpty,
  SETUP.start, SETUP.mode, ...SETUP.continent, SETUP.difficulty, SETUP.hard, SETUP.count,
  ...STATS, ...Object.values(RESULT).flat(), STREAK_THREE, STREAK_TEN,
]
/** Templates (lengths are checked after filling, with a fallback) */
export const TEMPLATES: string[] = [...RIGHT_SPECIFIC, ...Object.values(WRONG_SPECIFIC).flat()]

// ---------------------------------------------------------------- Poking Moonpie

/** Tapping Moonpie: he gets more irritated with every poke in a session */
const POKE = [
  ['Do not touch the cut-out.', 'Hands off. I’m laminated in spirit.', 'That’s my good side. Both are.'],
  ['Again? Fascinating. You’re testing whether paper has feelings.', 'Please stop poking me and start knowing flags.', 'I bruise in theory.'],
  ['This is assault on stationery.', 'One more and I’m filing a complaint with the Paper Rights Commission.', 'I will remember this. I remember everything.'],
  ['I will fold you.', 'Fine. You win. Your prize is my contempt.', 'At this rate you’ll master poking before you master flags.'],
] as const
let pokes = 0
/** A line for the next poke (escalates; resets on reload) */
export function pokeLine(): { line: string; level: number } {
  pokes++
  const level = Math.min(POKE.length - 1, Math.floor((pokes - 1) / 3))
  return { line: pick(POKE[level]), level }
}

// ---------------------------------------------------------------- Waiting on you

/** You've been staring at a question for a while */
export const IDLE = [
  'Any decade now.',
  'Take your time. The flag isn’t going anywhere. Unlike my patience.',
  'I’ve aged visibly. On paper.',
  'Hint: staring harder does not count as studying.',
  'Shall I hum something while you buffer?',
  'Continents have drifted less slowly.',
] as const

// ---------------------------------------------------------------- Titles you earn

/** Sarcastic titles by flags mastered (3 right in a row). Each unlock comes with a roast. */
export const TITLES = [
  { at: 0, name: 'Flag Toddler', roast: 'Everyone starts somewhere. You started below that.' },
  { at: 5, name: 'Vexillological Embryo', roast: 'Five flags. You’re technically alive in this field.' },
  { at: 15, name: 'Tolerable Amateur', roast: 'Fifteen flags. I’ve upgraded you from “concern” to “mild concern.”' },
  { at: 40, name: 'Mildly Competent', roast: 'Forty flags. Don’t let it go to your head; there’s plenty of room.' },
  { at: 80, name: 'Suspiciously Informed', roast: 'Eighty flags. Either you’re learning or you’ve been reading my notes.' },
  { at: 120, name: 'Junior Vexillologist', roast: 'One hundred twenty. I’m legally required to call you a colleague. Junior.' },
  { at: 160, name: 'Almost Moonpie', roast: 'One sixty. You can see the summit. I’m standing on it, waving smugly.' },
  { at: 195, name: 'Moonpie’s Equal (He Disputes This)', roast: 'All 195. I’ve reviewed the results and found them… correct. This changes nothing.' },
] as const
export type Title = (typeof TITLES)[number]
export const titleFor = (mastered: number): Title => [...TITLES].reverse().find((t) => mastered >= t.at)!
export const nextTitle = (mastered: number): Title | null => TITLES.find((t) => t.at > mastered) ?? null

// ---------------------------------------------------------------- Report card

export interface ReportCard {
  grade: string
  /** One short teacher's remark per row */
  rows: { label: string; mark: string; note: string }[]
  note: string
}

const GRADE_NOTES: Record<string, string[]> = {
  'A+': ['Flawless. Suspicious. I’ll be checking your sleeves for notes.', 'Top marks. Don’t frame it; frames are for people who peaked.'],
  A: ['Excellent, by your standards. Mine remain unbothered.', 'Nearly perfect. The “nearly” is doing a lot of work.'],
  B: ['Good. Not great. Good is what great says to be polite.', 'Solid work. Like a B-movie: watchable, forgettable.'],
  C: ['Average. Statistically, that’s the most crowded place to be.', 'C for “Could do better.” Also for “Concerning.”'],
  D: ['Below average, above catastrophe. A narrow ledge.', 'D. The letter grade equivalent of a shrug.'],
  F: ['F. Fortunately, flags don’t have feelings. I do.', 'Fail. But a memorable fail. I’ll be telling people.'],
}

export function gradeFor(pct: number): string {
  return pct === 100 ? 'A+' : pct >= 90 ? 'A' : pct >= 75 ? 'B' : pct >= 60 ? 'C' : pct >= 40 ? 'D' : 'F'
}

/** Moonpie's report card for a finished round */
export function reportCard(r: { pct: number; correct: number; total: number; bestStreak: number; missed: Country[]; seconds?: number }): ReportCard {
  const grade = gradeFor(r.pct)
  const worst = r.missed.slice(0, 3).map((c) => c.name)
  const rows = [
    { label: 'Accuracy', mark: `${r.pct}%`, note: r.pct >= 90 ? 'Annoyingly precise.' : r.pct >= 60 ? 'Inconsistent, like your Wi-Fi.' : 'Theoretical at best.' },
    { label: 'Best streak', mark: String(r.bestStreak), note: r.bestStreak >= 5 ? 'Briefly, you were competent.' : r.bestStreak >= 2 ? 'A streak, technically.' : 'A puddle, not a streak.' },
    {
      label: 'Needs work',
      mark: worst.length ? String(r.missed.length) : '–',
      note: worst.length ? worst.join(', ') : 'Nothing. I checked twice. Then a third time, out of spite.',
    },
  ]
  return { grade, rows, note: pick(GRADE_NOTES[grade]) }
}

// ---------------------------------------------------------------- The globe

export const GLOBE = {
  explore: [
    'Spin it. Tap a country. I’ll tell you everything you should already know.',
    'The whole planet, rendered at great expense so you can poke it.',
    'Go on, explore. Try not to get lost on a sphere.',
  ],
  findStart: ['Find it on the globe. It’s the round thing. You can’t miss it. You will, though.', 'I name a place, you point at it. Even toddlers can point.'],
  nameStart: ['I highlight a country, you name it. The glowing bit. Yes, that one.', 'The country is lit up like a birthday cake. Name it.'],
  /** Finding a city: by how far off you were. {city} {km} */
  cityBullseye: ['{city}. Within {km}. Annoyingly precise.', 'Spot on, {city}. Did you live there? Be honest.'],
  cityClose: ['{km} from {city}. Close enough for a postcard, not for a pilot.', '{city} is {km} away. In geography terms: neighbours.'],
  cityFar: ['{km} off. {city} called; it felt ignored.', '{city} was {km} from your pin. A long walk, a short excuse.'],
  cityLost: ['{km} away. {city} isn’t even on that side of the planet.', 'You missed {city} by {km}. I’ve seen better aim from a weather balloon.'],
  /** Find a country: clicked the sea or unclaimed land */
  missedLand: ['That’s not a country. That’s water, or wishful thinking. {a} is over here.', 'You clicked nothing in particular. {a} would like a word.'],
  /** End of a round, by how well it went */
  summary: {
    great: ['A sharp eye for maps. Don’t let it go to your head; it’s round enough already.'],
    good: ['Respectable. You found more than you lost. Barely.'],
    poor: ['The planet is large. Your knowledge of it, less so. Again?'],
  },
}

/** A Moonpie line for a city guess `km` away */
export function cityGuessLine(city: string, km: number): string {
  const pool = km < 75 ? GLOBE.cityBullseye : km < 500 ? GLOBE.cityClose : km < 2500 ? GLOBE.cityFar : GLOBE.cityLost
  const shown = km < 1 ? 'a stone’s throw' : `${Math.round(km).toLocaleString('en-US')} km`
  return pick(pool).replace('{city}', city).replace('{km}', shown)
}

// ---------------------------------------------------------------- Online play

export const ONLINE = {
  entry: ['Play against actual humans. Finally, someone for you to lose to.', 'Invite your friends. I’ll judge all of you equally harshly.'],
  lobbyHost: ['You’re the host. Power suits you poorly, but go ahead.', 'Pick the settings. Choose wisely. You won’t.'],
  lobbyGuest: ['Waiting for the host. Use this time to memorise every flag. All of them.', 'The host is deciding. Hosts are like that.'],
  countdown: ['Fingers on keyboards. Brains optional.', 'Three, two, one, panic.'],
  found: ['Got it. Don’t celebrate; the others are watching.', 'Correct, and quickly. Who are you?', 'Yes. Now sit there smugly. That’s my job, but fine.'],
  wrong: ['Wrong. Your opponent is smiling. I can tell.', 'Not that one. The flag remains unimpressed.', 'Locked in and wrong. A bold combination.', 'Nope. Points stay with people who know things.'],
  won: ['First place. I’ll allow it. Once.', 'You won. Everyone else should practise. You too, honestly.'],
  podium: ['A podium finish. Respectable, in a participation-trophy way.'],
  lost: ['Not your day. Or week. Practise mode is right there.', 'You lost to humans. That stings differently.'],
  duelWon: ['You won the duel. Your opponent will be thinking about that flag for weeks.', 'Victory. Try not to gloat. That’s my department.'],
  duelLost: ['One wrong flag and it’s over. Harsh? Yes. Educational? Also yes.', 'Defeated by a single flag. I’d frame it, as a warning.'],
  duelTie: ['Neither of you answered. A tie by mutual paralysis.', 'Ten seconds of silence from both of you. Moving.'],
  duelBothLost: ['Both wrong. Nobody wins. Everyone learns. Mostly me, about you.', 'You both missed it. The flag wins this round.'],
  duelDraw: ['Thirty in a row, both of you. Fine. A draw. I’m annoyed.'],
  duelLeft: ['Your opponent fled. Victory by intimidation still counts.'],
}

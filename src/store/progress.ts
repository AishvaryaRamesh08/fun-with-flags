import { useSyncExternalStore } from 'react'
import type { Difficulty, GameSettings, Mode } from '../game/types'

/**
 * Everything the game remembers, saved in this browser's localStorage.
 * No accounts, nothing leaves the device.
 */
export interface CountryProgress {
  seen: number
  correct: number
  /** Leitner box 0–5: wrong answer → 0, right answer → +1. Box < 2 after a mistake = needs review */
  box: number
  mistakes: number
}

export type ThemeName = 'tangerine' | 'sky' | 'bubblegum' | 'night'
const THEME_NAMES: ThemeName[] = ['tangerine', 'sky', 'bubblegum', 'night']

export interface Progress {
  version: 1
  countries: Record<string, CountryProgress>
  /** Best % per mode + difficulty (+ continents if filtered), e.g. "flag-to-name:hard" or "capital:easy:Africa,Asia" */
  bestPercent: Record<string, number>
  /** Best Blitz score per difficulty */
  /** Best Blitz points per difficulty (+ continents if filtered), e.g. "hard" or "easy:Europe" */
  blitzBest: Record<string, number>
  gamesPlayed: number
  dayStreak: { count: number; lastDay: string }
  lastSettings: GameSettings | null
  settings: { sound: boolean; vibration: boolean; pace?: Pace }
  theme: ThemeName
  /** Mastered count of the highest title Moonpie has already announced (titles in game/persona.ts) */
  titleAt?: number
  /** Best globe scores, e.g. "find-country:easy" (percent) or "find-city:hard" (points) */
  globeBest?: Record<string, number>
}

const KEY = 'fun-with-flags:v1'

const fresh = (): Progress => ({
  version: 1,
  countries: {},
  bestPercent: {},
  blitzBest: {},
  gamesPlayed: 0,
  dayStreak: { count: 0, lastDay: '' },
  lastSettings: null,
  settings: { sound: true, vibration: true, pace: 'quick' },
  theme: 'tangerine',
})

function load(): Progress {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const saved = { ...fresh(), ...JSON.parse(raw) } as Progress
      // Themes from the old retro look map to the new default
      const old = saved.theme as string
      if (!THEME_NAMES.includes(saved.theme)) saved.theme = ['clay', 'amber', 'phosphor'].includes(old) ? 'night' : 'tangerine'
      return saved
    }
  } catch {
    /* private mode or corrupt data: start fresh */
  }
  return fresh()
}

let state: Progress = typeof localStorage === 'undefined' ? fresh() : load()
const listeners = new Set<() => void>()

function update(fn: (p: Progress) => Progress) {
  state = fn(state)
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* storage full or blocked — keep playing in memory */
  }
  listeners.forEach((l) => l())
}

export const getProgress = () => state
export function useProgress(): Progress {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => state,
  )
}

const today = () => new Date().toLocaleDateString('en-CA') // YYYY-MM-DD in local time

export function recordAnswer(code: string, correct: boolean) {
  update((p) => {
    const prev = p.countries[code] ?? { seen: 0, correct: 0, box: 0, mistakes: 0 }
    const next: CountryProgress = {
      seen: prev.seen + 1,
      correct: prev.correct + (correct ? 1 : 0),
      box: correct ? Math.min(prev.box + 1, 5) : 0,
      mistakes: prev.mistakes + (correct ? 0 : 1),
    }
    return { ...p, countries: { ...p.countries, [code]: next } }
  })
}

export function recordGame(settings: GameSettings, score: number, total: number) {
  update((p) => {
    const day = today()
    const yesterday = new Date(Date.now() - 864e5).toLocaleDateString('en-CA')
    const dayStreak =
      p.dayStreak.lastDay === day
        ? p.dayStreak
        : { count: p.dayStreak.lastDay === yesterday ? p.dayStreak.count + 1 : 1, lastDay: day }
    const next: Progress = { ...p, gamesPlayed: p.gamesPlayed + 1, dayStreak, lastSettings: settings }
    if (settings.mode === 'blitz') {
      const key = blitzKey(settings.difficulty, settings.continents)
      next.blitzBest = { ...p.blitzBest, [key]: Math.max(p.blitzBest[key] ?? 0, score) }
    } else if (total > 0) {
      const key = bestKey(settings.mode, settings.difficulty, settings.continents)
      next.bestPercent = { ...p.bestPercent, [key]: Math.max(p.bestPercent[key] ?? 0, Math.round((score / total) * 100)) }
    }
    return next
  })
}

/** Best scores are kept per filter, so an easy one-continent round doesn't count as your best for the whole world */
const filterSuffix = (continents: readonly string[] = []) => (continents.length ? `:${[...continents].sort().join(',')}` : '')
export const bestKey = (mode: Mode, difficulty: Difficulty, continents?: readonly string[]) => `${mode}:${difficulty}${filterSuffix(continents)}`
export const blitzKey = (difficulty: Difficulty, continents?: readonly string[]) => `${difficulty}${filterSuffix(continents)}`

/** Countries the player got wrong and hasn't yet answered right twice in a row since */
export function reviewCodes(p: Progress = state): string[] {
  return Object.entries(p.countries)
    .filter(([, c]) => c.mistakes > 0 && c.box < 2)
    .map(([code]) => code)
}

/** Answered right 3+ times in a row */
export const isMastered = (c?: CountryProgress) => !!c && c.box >= 3

/**
 * How long an answered question stays on screen before the next one (ms).
 * Blitz uses roughly half, because the clock is running. Tapping anywhere always skips ahead.
 */
export type Pace = 'fast' | 'quick' | 'steady' | 'relaxed'
export const PACES: Record<Pace, { label: string; right: number; wrong: number; perChar: number }> = {
  fast: { label: 'Fast', right: 600, wrong: 1100, perChar: 12 },
  quick: { label: 'Quick', right: 900, wrong: 1600, perChar: 18 },
  steady: { label: 'Steady', right: 1400, wrong: 2300, perChar: 25 },
  relaxed: { label: 'Relaxed', right: 2000, wrong: 3200, perChar: 32 },
}
/** Moonpie's lines up to this length fit the base pause; longer ones get a little extra reading time */
const SHORT_LINE = 35
export const DEFAULT_PACE: Pace = 'quick'

/**
 * Milliseconds to wait after an answer, for the player's chosen pace.
 * Longer remarks from Moonpie add a little reading time (per character past SHORT_LINE).
 * Blitz stays at about half and ignores line length, because the clock is running.
 */
export function answerPauseMs(correct: boolean, blitz: boolean, lineLength = 0, p: Progress = state): number {
  const pace = PACES[p.settings.pace ?? DEFAULT_PACE] ?? PACES[DEFAULT_PACE]
  const ms = correct ? pace.right : pace.wrong
  if (blitz) return Math.max(correct ? 350 : 700, Math.round(ms * 0.5))
  return ms + Math.max(0, lineLength - SHORT_LINE) * pace.perChar
}

export function setPace(pace: Pace) {
  update((p) => ({ ...p, settings: { ...p.settings, pace } }))
}

export function setSetting(key: 'sound' | 'vibration', value: boolean) {
  update((p) => ({ ...p, settings: { ...p.settings, [key]: value } }))
}

export function setTheme(theme: ThemeName) {
  update((p) => ({ ...p, theme }))
}

/** Save a globe round's score if it beats the best for that game; returns true for a new best */
export function recordGlobeScore(key: string, score: number): boolean {
  const prev = state.globeBest?.[key] ?? 0
  if (score <= prev) return false
  update((p) => ({ ...p, globeBest: { ...p.globeBest, [key]: score } }))
  return true
}

/** Remember that Moonpie has announced the title earned at this mastered count */
export function ackTitle(at: number) {
  if ((state.titleAt ?? 0) < at) update((p) => ({ ...p, titleAt: at }))
}

/** Flags mastered (answered right 3+ times in a row) */
export const masteredCount = (p: Progress, codes: readonly string[]) => codes.filter((c) => isMastered(p.countries[c])).length

export function resetProgress() {
  update((p) => ({ ...fresh(), settings: p.settings, theme: p.theme }))
}

/**
 * Messages between the game and the multiplayer server (worker/room.ts). Shared by both sides.
 *
 * Flow: lobby → round (everyone gets the same question, multiple choice; faster = more points)
 *   Each question is either "see the flag, pick the country" or "see the country, pick the flag".
 *       → reveal (the answer and everyone's points) → next round … → final standings → back to the lobby.
 */
import type { Continent } from '../data/types'
import type { Difficulty } from '../game/types'

export const MAX_PLAYERS = 8
export const ROUND_CHOICES = [5, 10, 15, 20] as const
export const SECONDS_CHOICES = [10, 15, 20, 30] as const
/** Pause on the answer between rounds */
export const REVEAL_MS = 4500
/** Countdown before the first flag */
export const COUNTDOWN_MS = 3000

export interface RoomSettings {
  rounds: number
  seconds: number
  difficulty: Difficulty
  /** Empty = the whole world */
  continents: Continent[]
}
export const DEFAULT_SETTINGS: RoomSettings = { rounds: 10, seconds: 15, difficulty: 'medium', continents: [] }

/** Matched games are 1v1 duels with a fixed format: 10 questions, 10 seconds each */
export const MATCH_SETTINGS: RoomSettings = { rounds: 10, seconds: 10, difficulty: 'medium', continents: [] }

/**
 * Duels (Find a match) are sudden death: both right → next question at once; one right → they win;
 * both wrong → both lose; neither answers → a tie. Questions get harder as the streak grows.
 */
export const DUEL_SECONDS = 10
export const DUEL_MAX = 30
/** How long both players see the answer before the next question */
export const DUEL_FLASH_MS = 900
export type DuelOutcome =
  | { kind: 'win'; winnerId: string; reason: 'answer' | 'left' }
  | { kind: 'tie' }
  | { kind: 'bothLost' }
  | { kind: 'draw' }
export interface DuelView {
  /** Questions both players have got right so far */
  streak: number
  outcome: DuelOutcome | null
  /** At the end: what each player picked on the deciding question (null = no answer) */
  picks: Record<string, string | null> | null
  /** At the end: the question that decided it (country code) */
  decider: string | null
}

/** 'flag' = see the flag, pick the country's name; 'name' = see the name, pick its flag */
export type QuestionKind = 'flag' | 'name'

export type Phase = 'lobby' | 'countdown' | 'round' | 'reveal' | 'final'

export interface PlayerView {
  id: string
  name: string
  /** Index into PLAYER_COLORS */
  color: number
  score: number
  connected: boolean
  host: boolean
  /** This round: has answered (no hint about which option) */
  done: boolean
  /** This round: points just earned (shown on reveal) */
  lastPoints: number
  /** Correct answers this game */
  correct: number
}

export interface RoomView {
  code: string
  phase: Phase
  settings: RoomSettings
  players: PlayerView[]
  /** 0-based round; -1 before the first */
  round: number
  totalRounds: number
  /** The flag on show (country code); during reveal also the answer */
  flag: string | null
  /** The four country codes to choose from (round and reveal) */
  options: string[] | null
  /** How this question is asked */
  kind: QuestionKind | null
  /** Server time when this phase ends (round, reveal, countdown) */
  endsAt: number
  /** Server time when this view was sent (to line clocks up) */
  serverNow: number
  /** During reveal and final: the country's name */
  answer: string | null
  /** For the receiving player only: what you picked this round and whether it was right */
  you: { id: string; chosen: string | null; found: boolean }
  /** Matched games start by themselves (no host start button) */
  auto: boolean
  /** A 1v1 duel from Find a match (rather than a room made with a code) */
  matched: boolean
  /** Sudden-death state for duels; null in rooms */
  duel: DuelView | null
  /** Flags missed by you this game (shown at the end) */
  missed: string[]
}

export type ClientMessage =
  | { t: 'join'; id: string; name: string }
  | { t: 'settings'; settings: Partial<RoomSettings> }
  | { t: 'start' }
  | { t: 'answer'; code: string }
  | { t: 'lobby' }
  | { t: 'ping' }

export type ServerMessage =
  | { t: 'state'; room: RoomView }
  | { t: 'result'; ok: boolean; chosen: string; points: number }
  | { t: 'error'; message: string }
  | { t: 'pong' }

/** Messages on the matchmaking socket (/api/match) */
export type MatchMessage = { t: 'queue'; waiting: number } | { t: 'matched'; code: string }

export const PLAYER_COLORS = ['#ee6a12', '#1c8fdc', '#e24b8b', '#23a047', '#8b5cf6', '#e0a100', '#0e9f9a', '#b8480a']

/** Points for a correct answer: 1,000 at once, down to 200 at the buzzer */
export const pointsFor = (msLeft: number, msTotal: number) => Math.round(200 + 800 * Math.max(0, Math.min(1, msLeft / msTotal)))

/** No control characters or angle brackets; 16 characters at most */
export const cleanName = (name: string) =>
  [...String(name)].filter((ch) => ch.charCodeAt(0) >= 32 && ch !== '<' && ch !== '>').join('').trim().slice(0, 16) || 'Player'

/** Room codes avoid look-alike letters (no I, O, 0, 1) */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const isRoomCode = (s: string) => new RegExp(`^[${CODE_ALPHABET}]{4}$`).test(s)

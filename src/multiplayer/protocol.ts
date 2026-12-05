/**
 * Messages between the game and the multiplayer server (worker/room.ts). Shared by both sides.
 *
 * Flow: lobby → round (everyone sees the same flag and types the country; faster = more points)
 *       → reveal (the answer and everyone's points) → next round … → final standings → back to the lobby.
 */
import type { Continent } from '../data/types'
import type { Difficulty } from '../game/types'

export const MAX_PLAYERS = 8
export const ROUND_CHOICES = [5, 10, 15, 20] as const
export const SECONDS_CHOICES = [10, 15, 20, 30] as const
export const ATTEMPT_CHOICES = [1, 3, 5] as const
/** Pause on the answer between rounds */
export const REVEAL_MS = 4500
/** Countdown before the first flag */
export const COUNTDOWN_MS = 3000

export interface RoomSettings {
  rounds: number
  seconds: number
  attempts: number
  difficulty: Difficulty
  /** Empty = the whole world */
  continents: Continent[]
}
export const DEFAULT_SETTINGS: RoomSettings = { rounds: 10, seconds: 20, attempts: 3, difficulty: 'medium', continents: [] }

export type Phase = 'lobby' | 'countdown' | 'round' | 'reveal' | 'final'

export interface PlayerView {
  id: string
  name: string
  /** Index into PLAYER_COLORS */
  color: number
  score: number
  connected: boolean
  host: boolean
  /** This round: found it already (no hint about what they typed) */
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
  /** Server time when this phase ends (round, reveal, countdown) */
  endsAt: number
  /** Server time when this view was sent (to line clocks up) */
  serverNow: number
  /** During reveal and final: the country's name */
  answer: string | null
  /** For the receiving player only */
  you: { id: string; attemptsLeft: number; found: boolean }
  /** Flags missed by you this game (shown at the end) */
  missed: string[]
}

export type ClientMessage =
  | { t: 'join'; id: string; name: string }
  | { t: 'settings'; settings: Partial<RoomSettings> }
  | { t: 'start' }
  | { t: 'guess'; text: string }
  | { t: 'lobby' }
  | { t: 'ping' }

export type ServerMessage =
  | { t: 'state'; room: RoomView }
  | { t: 'guess'; ok: boolean; close: boolean; attemptsLeft: number; points: number }
  | { t: 'error'; message: string }
  | { t: 'pong' }

export const PLAYER_COLORS = ['#ee6a12', '#1c8fdc', '#e24b8b', '#23a047', '#8b5cf6', '#e0a100', '#0e9f9a', '#b8480a']

/** Points for a correct answer: 1,000 at once, down to 200 at the buzzer */
export const pointsFor = (msLeft: number, msTotal: number) => Math.round(200 + 800 * Math.max(0, Math.min(1, msLeft / msTotal)))

/** No control characters or angle brackets; 16 characters at most */
export const cleanName = (name: string) =>
  [...String(name)].filter((ch) => ch.charCodeAt(0) >= 32 && ch !== '<' && ch !== '>').join('').trim().slice(0, 16) || 'Player'

/** Room codes avoid look-alike letters (no I, O, 0, 1) */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const isRoomCode = (s: string) => new RegExp(`^[${CODE_ALPHABET}]{4}$`).test(s)

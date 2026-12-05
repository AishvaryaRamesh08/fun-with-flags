import { DurableObject } from 'cloudflare:workers'
import { ALL_COUNTRIES, countryByCode, distractors, questionPool } from '../src/game/engine'
import { shuffle } from '../src/game/random'
import {
  COUNTDOWN_MS,
  DUEL_FLASH_MS,
  DUEL_MAX,
  DUEL_SECONDS,
  DEFAULT_SETTINGS,
  MATCH_SETTINGS,
  MAX_PLAYERS,
  REVEAL_MS,
  ROUND_CHOICES,
  SECONDS_CHOICES,
  cleanName,
  pointsFor,
  type ClientMessage,
  type DuelOutcome,
  type Phase,
  type QuestionKind,
  type RoomSettings,
  type RoomView,
  type ServerMessage,
} from '../src/multiplayer/protocol'
import { CONTINENTS } from '../src/data/types'

/**
 * One multiplayer room (a Durable Object per room code). The server is the referee:
 * it picks the flags, runs the clock, checks every answer and keeps the scores.
 * Uses hibernatable WebSockets and alarms, so an idle room costs nothing; all state is saved to storage.
 */

interface Player {
  id: string
  name: string
  color: number
  score: number
  correct: number
  /** This round: the option picked (null = not yet) and whether it was right */
  chosen: string | null
  found: boolean
  lastPoints: number
  missed: string[]
  joinedAt: number
}

interface State {
  code: string
  created: boolean
  isPublic: boolean
  phase: Phase
  settings: RoomSettings
  players: Player[]
  hostId: string | null
  flags: string[]
  /** Four shuffled country codes per round */
  options: string[][]
  kinds: QuestionKind[]
  round: number
  /** Matched games start by themselves once everyone has arrived (or after a short wait) */
  auto: { expected: number; startBy: number } | null
  /** A 1v1 sudden-death duel (from Find a match) */
  duel: boolean
  duelOutcome: DuelOutcome | null
  /** Picks on the deciding question, shown at the end */
  duelPicks: Record<string, string | null> | null
  endsAt: number
  roundStartedAt: number
  lastActive: number
}

const IDLE_CLEANUP_MS = 30 * 60 * 1000

const fresh = (code: string): State => ({
  code,
  created: false,
  isPublic: false,
  phase: 'lobby',
  settings: DEFAULT_SETTINGS,
  players: [],
  hostId: null,
  flags: [],
  options: [],
  kinds: [],
  round: -1,
  auto: null,
  duel: false,
  duelOutcome: null,
  duelPicks: null,
  endsAt: 0,
  roundStartedAt: 0,
  lastActive: Date.now(),
})

export class Room extends DurableObject<object> {
  private state!: State

  constructor(ctx: DurableObjectState, env: object) {
    super(ctx, env)
    ctx.blockConcurrencyWhile(async () => {
      this.state = (await ctx.storage.get<State>('state')) ?? fresh('')
    })
  }

  private async save() {
    this.state.lastActive = Date.now()
    await this.ctx.storage.put('state', this.state)
  }

  // ------------------------------------------------------------ HTTP: create, info, connect

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname.endsWith('/init') && request.method === 'POST') {
      if (this.state.created) return Response.json({ ok: false }, { status: 409 })
      const { code, isPublic, expected } = (await request.json()) as { code: string; isPublic?: boolean; expected?: number }
      this.state = { ...fresh(code), created: true, isPublic: !!isPublic }
      if (expected) {
        // A matched game: fixed settings, starts when everyone has connected (or after 10 s with at least two)
        this.state.settings = MATCH_SETTINGS
        this.state.auto = { expected, startBy: Date.now() + 10_000 }
        this.state.duel = expected === 2
      }
      await this.save()
      await this.ctx.storage.setAlarm(this.state.auto ? this.state.auto.startBy : Date.now() + IDLE_CLEANUP_MS)
      return Response.json({ ok: true })
    }
    if (url.pathname.endsWith('/info')) {
      const connected = this.connectedIds()
      return Response.json({
        exists: this.state.created,
        phase: this.state.phase,
        players: this.state.players.filter((p) => connected.has(p.id)).length,
      })
    }
    if (request.headers.get('Upgrade') === 'websocket') {
      if (!this.state.created) return new Response('No such room', { status: 404 })
      const pair = new WebSocketPair()
      this.ctx.acceptWebSocket(pair[1])
      return new Response(null, { status: 101, webSocket: pair[0] })
    }
    return new Response('Not found', { status: 404 })
  }

  // ------------------------------------------------------------ WebSocket messages

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    let msg: ClientMessage
    try {
      msg = JSON.parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw))
    } catch {
      return
    }
    const me = (ws.deserializeAttachment() as { id?: string } | null)?.id
    const player = me ? this.state.players.find((p) => p.id === me) : undefined

    switch (msg.t) {
      case 'ping':
        return this.send(ws, { t: 'pong' })
      case 'join':
        return this.join(ws, msg.id, msg.name)
      case 'settings':
        if (!player || player.id !== this.state.hostId || this.state.phase !== 'lobby' || this.state.auto) return
        this.state.settings = sanitizeSettings({ ...this.state.settings, ...msg.settings })
        await this.save()
        return this.broadcast()
      case 'start':
        if (!player || player.id !== this.state.hostId || (this.state.phase !== 'lobby' && this.state.phase !== 'final')) return
        return this.startGame()
      case 'lobby':
        if (!player || player.id !== this.state.hostId || this.state.phase !== 'final') return
        this.state.phase = 'lobby'
        this.state.round = -1
        await this.save()
        return this.broadcast()
      case 'answer':
        if (player) return this.answer(ws, player, String(msg.code ?? '').slice(0, 2))
    }
  }

  async webSocketClose(ws: WebSocket) {
    try {
      ws.close()
    } catch {
      /* already closed */
    }
    await this.afterLeave()
  }
  async webSocketError() {
    await this.afterLeave()
  }

  private async afterLeave() {
    const connected = this.connectedIds()
    // The host left: the longest-standing connected player takes over
    if (this.state.hostId && !connected.has(this.state.hostId)) {
      const next = this.state.players.filter((p) => connected.has(p.id)).sort((a, b) => a.joinedAt - b.joinedAt)[0]
      this.state.hostId = next?.id ?? this.state.hostId
    }
    const s = this.state
    const playing = s.phase === 'countdown' || s.phase === 'round' || s.phase === 'reveal'
    if (connected.size === 0) await this.ctx.storage.setAlarm(Date.now() + IDLE_CLEANUP_MS)
    else if (s.duel && playing && connected.size === 1) {
      // Your opponent left mid-duel: you win
      return this.finishDuel({ kind: 'win', winnerId: [...connected][0], reason: 'left' }, null)
    } else if (s.phase === 'round' && this.everyoneDone()) await this.endRound()
    await this.save()
    this.broadcast()
  }

  private async join(ws: WebSocket, id: string, name: string) {
    id = String(id).slice(0, 40)
    let player = this.state.players.find((p) => p.id === id)
    if (!player) {
      const active = this.state.players.filter((p) => this.connectedIds().has(p.id))
      if (active.length >= MAX_PLAYERS) return this.send(ws, { t: 'error', message: 'This room is full (8 players).' })
      // Drop players who left a while ago to make room in the list
      this.state.players = this.state.players.filter((p) => this.connectedIds().has(p.id) || p.score > 0)
      const used = new Set(this.state.players.map((p) => p.color))
      player = {
        id,
        name: cleanName(name),
        color: [0, 1, 2, 3, 4, 5, 6, 7].find((c) => !used.has(c)) ?? 0,
        score: 0,
        correct: 0,
        chosen: null,
        found: false,
        lastPoints: 0,
        missed: [],
        joinedAt: Date.now(),
      }
      this.state.players.push(player)
    } else {
      player.name = cleanName(name)
    }
    // One connection per player: close an older tab
    for (const other of this.ctx.getWebSockets()) {
      if (other !== ws && (other.deserializeAttachment() as { id?: string } | null)?.id === id) other.close(4000, 'Opened elsewhere')
    }
    ws.serializeAttachment({ id })
    if (!this.state.hostId || !this.connectedIds().has(this.state.hostId)) this.state.hostId = id
    await this.save()
    // A matched game starts as soon as everyone it was made for has arrived
    const auto = this.state.auto
    if (auto && this.state.phase === 'lobby' && this.connectedIds().size >= auto.expected) return this.startGame()
    this.broadcast()
  }

  // ------------------------------------------------------------ The game

  private async startGame() {
    const { settings } = this.state
    const pool = questionPool({ continents: settings.continents, difficulty: settings.difficulty })
    // Duels get harder as you go: well-known flags first, then medium, then anything
    const picked = this.state.duel ? duelSequence() : shuffle(pool).slice(0, settings.rounds)
    if (this.state.duel) this.state.settings = { ...settings, seconds: DUEL_SECONDS }
    this.state.duelOutcome = null
    this.state.duelPicks = null
    this.state.flags = picked.map((c) => c.code)
    // Three wrong options per flag, harder to tell apart on higher difficulties (same rules as the solo quiz)
    this.state.options = picked.map((c) => shuffle([c, ...distractors(c, settings.difficulty)]).map((o) => o.code))
    // Half the questions show a flag (pick the name), half show a name (pick the flag)
    this.state.kinds = picked.map(() => (Math.random() < 0.5 ? 'flag' : 'name'))
    this.state.round = -1
    this.state.auto = null // after the first game a matched room works like any other
    this.state.phase = 'countdown'
    this.state.endsAt = Date.now() + COUNTDOWN_MS
    for (const p of this.state.players) Object.assign(p, { score: 0, correct: 0, missed: [], lastPoints: 0, found: false, chosen: null })
    await this.save()
    await this.ctx.storage.setAlarm(this.state.endsAt)
    this.broadcast()
  }

  private async startRound(index: number) {
    const s = this.state
    s.round = index
    s.phase = 'round'
    s.roundStartedAt = Date.now()
    s.endsAt = s.roundStartedAt + s.settings.seconds * 1000
    for (const p of s.players) Object.assign(p, { found: false, chosen: null, lastPoints: 0 })
    await this.save()
    await this.ctx.storage.setAlarm(s.endsAt)
    this.broadcast()
  }

  private async endRound() {
    const s = this.state
    const code = s.flags[s.round]
    for (const p of s.players) if (!p.found && this.connectedIds().has(p.id)) p.missed.push(code)
    if (s.duel) return this.judgeDuel()
    s.phase = 'reveal'
    s.endsAt = Date.now() + REVEAL_MS
    await this.save()
    await this.ctx.storage.setAlarm(s.endsAt)
    this.broadcast()
  }

/** Sudden death: decide the duel after both have answered (or the clock ran out) */
  private async judgeDuel() {
    const s = this.state
    const connected = this.connectedIds()
    const duo = s.players.filter((p) => connected.has(p.id))
    const picks = Object.fromEntries(duo.map((p) => [p.id, p.chosen]))
    const right = duo.filter((p) => p.found)
    if (duo.length === 2 && right.length === 2) {
      for (const p of duo) p.score = s.round + 1 // the streak
      if (s.round + 1 >= s.flags.length) return this.finishDuel({ kind: 'draw' }, picks)
      // Both right: a quick look at the answer, then straight on
      s.phase = 'reveal'
      s.endsAt = Date.now() + DUEL_FLASH_MS
      await this.save()
      await this.ctx.storage.setAlarm(s.endsAt)
      return this.broadcast()
    }
    if (right.length === 1) return this.finishDuel({ kind: 'win', winnerId: right[0].id, reason: 'answer' }, picks)
    const anyAnswer = duo.some((p) => p.chosen !== null)
    return this.finishDuel(anyAnswer ? { kind: 'bothLost' } : { kind: 'tie' }, picks)
  }

  private async finishDuel(outcome: DuelOutcome, picks: Record<string, string | null> | null) {
    const s = this.state
    s.duelOutcome = outcome
    s.duelPicks = picks
    s.phase = 'final'
    await this.save()
    await this.ctx.storage.setAlarm(Date.now() + IDLE_CLEANUP_MS)
    this.broadcast()
  }

  private everyoneDone() {
    const connected = this.connectedIds()
    const active = this.state.players.filter((p) => connected.has(p.id))
    return active.length > 0 && active.every((p) => p.chosen !== null)
  }

  /** One pick per flag: right or wrong, it's final */
  private async answer(ws: WebSocket, player: Player, code: string) {
    const s = this.state
    if (s.phase !== 'round' || player.chosen !== null || !s.options[s.round]?.includes(code)) return
    const ok = code === s.flags[s.round]
    player.chosen = code
    let points = 0
    if (ok) {
      player.found = true
      // Rooms score by speed; in a duel the score is the streak, counted when both are right
      points = s.duel ? 0 : pointsFor(s.endsAt - Date.now(), s.settings.seconds * 1000)
      player.score += points
      player.correct++
      player.lastPoints = points
    }
    // In a duel your result stays hidden until your opponent has answered too
    if (!s.duel) this.send(ws, { t: 'result', ok, chosen: code, points })
    if (this.everyoneDone()) await this.endRound()
    else {
      await this.save()
      this.broadcast()
    }
  }

  /**
   * Timers (countdown, round end, reveal end, cleanup). The runtime retries an alarm whose run was
   * superseded by a newer one; every step below re-checks the phase and time, so a retry is harmless.
   */
  async alarm() {
    try {
      await this.tick()
    } catch (e) {
      console.warn('room alarm retried', String(e))
    }
  }

  private async tick() {
    const s = this.state
    const now = Date.now()
    // A matched game whose players haven't all arrived: start with whoever is here (two or more)
    if (s.phase === 'lobby' && s.auto && now >= s.auto.startBy - 50) {
      if (this.connectedIds().size >= 2) return this.startGame()
      s.auto = null // not enough players turned up: it becomes an ordinary room
      await this.save()
      this.broadcast()
    }
    if (s.phase === 'countdown' && now >= s.endsAt - 50) return this.startRound(0)
    if (s.phase === 'round' && now >= s.endsAt - 50) return this.endRound()
    if (s.phase === 'reveal' && now >= s.endsAt - 50) {
      if (s.round + 1 < s.flags.length) return this.startRound(s.round + 1)
      s.phase = 'final'
      await this.save()
      return this.broadcast()
    }
    // Nobody around for a while: forget the room
    if (this.connectedIds().size === 0 && now - s.lastActive >= IDLE_CLEANUP_MS - 1000) {
      await this.ctx.storage.deleteAll()
      this.state = fresh('')
      return
    }
    // Otherwise keep a cleanup check scheduled
    if (s.phase === 'lobby' || s.phase === 'final') await this.ctx.storage.setAlarm(now + IDLE_CLEANUP_MS)
    else {
      // A retried timer that finds the game already moved on: make sure everyone has the current state
      this.broadcast()
      await this.ctx.storage.setAlarm(Math.max(s.endsAt, now + 50))
    }
  }

  // ------------------------------------------------------------ Sending

  private connectedIds() {
    const ids = new Set<string>()
    for (const ws of this.ctx.getWebSockets()) {
      const id = (ws.deserializeAttachment() as { id?: string } | null)?.id
      if (id) ids.add(id)
    }
    return ids
  }

  private send(ws: WebSocket, msg: ServerMessage) {
    try {
      ws.send(JSON.stringify(msg))
    } catch {
      /* socket already closing */
    }
  }

  private view(forId: string): RoomView {
    const s = this.state
    const connected = this.connectedIds()
    const me = s.players.find((p) => p.id === forId)
    const showFlag = s.phase === 'round' || s.phase === 'reveal'
    const code = showFlag ? s.flags[s.round] : null
    const revealing = s.phase === 'reveal'
    return {
      code: s.code,
      phase: s.phase,
      settings: s.settings,
      players: s.players
        .filter((p) => connected.has(p.id) || p.score > 0)
        .map((p) => ({
          id: p.id,
          name: p.name,
          color: p.color,
          score: p.score,
          connected: connected.has(p.id),
          host: p.id === s.hostId,
          done: p.chosen !== null,
          lastPoints: revealing || s.phase === 'final' ? p.lastPoints : p.id === forId ? p.lastPoints : 0,
          correct: p.correct,
        })),
      round: s.round,
      totalRounds: s.flags.length || s.settings.rounds,
      flag: code,
      options: showFlag ? (s.options[s.round] ?? null) : null,
      kind: showFlag ? (s.kinds[s.round] ?? 'flag') : null,
      endsAt: s.endsAt,
      serverNow: Date.now(),
      answer: revealing && code ? (countryByCode(code)?.name ?? null) : null,
      you: { id: forId, chosen: me?.chosen ?? null, found: me?.found ?? false },
      auto: !!s.auto,
      matched: s.isPublic,
      duel: s.duel
        ? {
            // In a duel a player's score is the streak: questions both got right
            streak: Math.max(0, ...s.players.map((p) => p.score)),
            outcome: s.duelOutcome,
            picks: s.phase === 'final' ? s.duelPicks : null,
            decider: s.phase === 'final' && s.duelPicks && s.round >= 0 ? s.flags[s.round] : null,
          }
        : null,
      missed: s.phase === 'final' ? (me?.missed ?? []) : [],
    }
  }

  private broadcast() {
    for (const ws of this.ctx.getWebSockets()) {
      const id = (ws.deserializeAttachment() as { id?: string } | null)?.id
      if (id) this.send(ws, { t: 'state', room: this.view(id) })
    }
  }
}

function sanitizeSettings(s: RoomSettings): RoomSettings {
  const pickFrom = <T extends number>(choices: readonly T[], v: number, d: T) => (choices.includes(v as T) ? (v as T) : d)
  return {
    rounds: pickFrom(ROUND_CHOICES, s.rounds, DEFAULT_SETTINGS.rounds as (typeof ROUND_CHOICES)[number]),
    seconds: pickFrom(SECONDS_CHOICES, s.seconds, DEFAULT_SETTINGS.seconds as (typeof SECONDS_CHOICES)[number]),
    difficulty: (['easy', 'medium', 'hard'] as const).includes(s.difficulty) ? s.difficulty : DEFAULT_SETTINGS.difficulty,
    continents: Array.isArray(s.continents) ? s.continents.filter((c) => CONTINENTS.includes(c)).slice(0, 6) : [],
  }
}

/** A duel's questions: 5 well-known flags, then 10 medium, then anything (30 at most, no repeats) */
function duelSequence() {
  const used = new Set<string>()
  const take = (tierMax: number, n: number) =>
    shuffle(ALL_COUNTRIES.filter((c) => c.tier <= tierMax && !used.has(c.code)))
      .slice(0, n)
      .map((c) => (used.add(c.code), c))
  return [...take(1, 5), ...take(2, 10), ...take(3, DUEL_MAX - 15)]
}

import { DurableObject } from 'cloudflare:workers'
import { countryByCode, questionPool } from '../src/game/engine'
import { couldBeAnotherCountry, matchCountry } from '../src/game/match'
import { shuffle } from '../src/game/random'
import {
  ATTEMPT_CHOICES,
  COUNTDOWN_MS,
  DEFAULT_SETTINGS,
  MAX_PLAYERS,
  REVEAL_MS,
  ROUND_CHOICES,
  SECONDS_CHOICES,
  cleanName,
  pointsFor,
  type ClientMessage,
  type Phase,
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
  /** This round */
  attemptsUsed: number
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
  round: number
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
  round: -1,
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
      const { code, isPublic } = (await request.json()) as { code: string; isPublic?: boolean }
      this.state = { ...fresh(code), created: true, isPublic: !!isPublic }
      await this.save()
      await this.ctx.storage.setAlarm(Date.now() + IDLE_CLEANUP_MS)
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
        if (!player || player.id !== this.state.hostId || this.state.phase !== 'lobby') return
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
      case 'guess':
        if (player) return this.guess(ws, player, String(msg.text ?? '').slice(0, 60))
    }
  }

  async webSocketClose(ws: WebSocket) {
    ws.close()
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
    if (connected.size === 0) await this.ctx.storage.setAlarm(Date.now() + IDLE_CLEANUP_MS)
    else if (this.state.phase === 'round' && this.everyoneDone()) await this.endRound()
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
        attemptsUsed: 0,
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
    this.broadcast()
  }

  // ------------------------------------------------------------ The game

  private async startGame() {
    const { settings } = this.state
    const pool = questionPool({ continents: settings.continents, difficulty: settings.difficulty })
    this.state.flags = shuffle(pool)
      .slice(0, settings.rounds)
      .map((c) => c.code)
    this.state.round = -1
    this.state.phase = 'countdown'
    this.state.endsAt = Date.now() + COUNTDOWN_MS
    for (const p of this.state.players) Object.assign(p, { score: 0, correct: 0, missed: [], lastPoints: 0, found: false, attemptsUsed: 0 })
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
    for (const p of s.players) Object.assign(p, { found: false, attemptsUsed: 0, lastPoints: 0 })
    await this.save()
    await this.ctx.storage.setAlarm(s.endsAt)
    this.broadcast()
  }

  private async endRound() {
    const s = this.state
    const code = s.flags[s.round]
    for (const p of s.players) if (!p.found && this.connectedIds().has(p.id)) p.missed.push(code)
    s.phase = 'reveal'
    s.endsAt = Date.now() + REVEAL_MS
    await this.save()
    await this.ctx.storage.setAlarm(s.endsAt)
    this.broadcast()
  }

  private everyoneDone() {
    const connected = this.connectedIds()
    const active = this.state.players.filter((p) => connected.has(p.id))
    return active.length > 0 && active.every((p) => p.found || p.attemptsUsed >= this.state.settings.attempts)
  }

  private async guess(ws: WebSocket, player: Player, text: string) {
    const s = this.state
    if (s.phase !== 'round' || player.found || player.attemptsUsed >= s.settings.attempts || !text.trim()) return
    const country = countryByCode(s.flags[s.round])!
    const result = matchCountry(text, country)
    const ok = result === 'exact' || result === 'close' || (result === 'part' && !couldBeAnotherCountry(text, country))
    player.attemptsUsed++
    let points = 0
    if (ok) {
      points = pointsFor(s.endsAt - Date.now(), s.settings.seconds * 1000)
      player.found = true
      player.score += points
      player.correct++
      player.lastPoints = points
    }
    this.send(ws, { t: 'guess', ok, close: result === 'part', attemptsLeft: s.settings.attempts - player.attemptsUsed, points })
    if (this.everyoneDone()) await this.endRound()
    else {
      await this.save()
      this.broadcast()
    }
  }

  async alarm() {
    const s = this.state
    const now = Date.now()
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
    else await this.ctx.storage.setAlarm(Math.max(s.endsAt, now + 50))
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
          done: p.found || p.attemptsUsed >= s.settings.attempts,
          lastPoints: revealing || s.phase === 'final' ? p.lastPoints : p.id === forId ? p.lastPoints : 0,
          correct: p.correct,
        })),
      round: s.round,
      totalRounds: s.flags.length || s.settings.rounds,
      flag: code,
      endsAt: s.endsAt,
      serverNow: Date.now(),
      answer: revealing && code ? (countryByCode(code)?.name ?? null) : null,
      you: { id: forId, attemptsLeft: me ? s.settings.attempts - me.attemptsUsed : 0, found: me?.found ?? false },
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
    attempts: pickFrom(ATTEMPT_CHOICES, s.attempts, DEFAULT_SETTINGS.attempts as (typeof ATTEMPT_CHOICES)[number]),
    difficulty: (['easy', 'medium', 'hard'] as const).includes(s.difficulty) ? s.difficulty : DEFAULT_SETTINGS.difficulty,
    continents: Array.isArray(s.continents) ? s.continents.filter((c) => CONTINENTS.includes(c)).slice(0, 6) : [],
  }
}


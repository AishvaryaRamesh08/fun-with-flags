import { DurableObject } from 'cloudflare:workers'
import { CODE_ALPHABET, isRoomCode, type MatchMessage } from '../src/multiplayer/protocol'
import { Room } from './room'

/**
 * Fun with Flags on Cloudflare: serves the website (static assets) and the multiplayer API.
 *   POST /api/rooms            create a private room → { code }
 *   GET  /api/match            WebSocket into the 1v1 queue → { t: 'matched', code } as soon as you're paired
 *   GET  /api/rooms/:code      does it exist, how many are in it
 *   GET  /api/rooms/:code/ws   WebSocket into the room
 * Everything else is the static site (single-page app).
 */

export { Room }

interface Env {
  ASSETS: Fetcher
  ROOMS: DurableObjectNamespace<Room>
  MATCHMAKER: DurableObjectNamespace<Matchmaker>
}

const randomCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('')

/** Pages served from another origin (GitHub Pages, the phone apps) may call the API */
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
}
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: cors })

async function createRoom(env: Env, isPublic: boolean, expected?: number) {
  for (let i = 0; i < 8; i++) {
    const code = randomCode()
    const res = await env.ROOMS.get(env.ROOMS.idFromName(code)).fetch('https://room/init', {
      method: 'POST',
      body: JSON.stringify({ code, isPublic, expected }),
    })
    if (res.ok) return code
  }
  throw new Error('Could not create a room')
}

/**
 * Matchmaking for 1v1 duels: players wait in a queue (a WebSocket each). The moment two are waiting
 * they're sent to a new room together, which starts by itself once both have connected.
 */
export class Matchmaker extends DurableObject<Env> {
  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 })
    const pair = new WebSocketPair()
    this.ctx.acceptWebSocket(pair[1])
    await this.pairUp()
    return new Response(null, { status: 101, webSocket: pair[0] })
  }

  async webSocketClose(ws: WebSocket) {
    try {
      ws.close()
    } catch {
      /* already closed */
    }
    await this.pairUp()
  }
  async webSocketError() {
    await this.pairUp()
  }
  // Waiting players only listen; pings keep the connection alive
  async webSocketMessage() {}

  /** Pair waiting players two by two, oldest first */
  private async pairUp() {
    const open = () => this.ctx.getWebSockets().filter((ws) => ws.readyState === 1) // open
    let waiting = open()
    while (waiting.length >= 2) {
      const duo = waiting.slice(0, 2)
      const code = await createRoom(this.env, true, 2)
      const msg = JSON.stringify({ t: 'matched', code } satisfies MatchMessage)
      for (const ws of duo) {
        try {
          ws.send(msg)
          ws.close(1000, 'Matched')
        } catch {
          /* the player left at that very moment */
        }
      }
      waiting = open().filter((ws) => !duo.includes(ws))
    }
    const msg = JSON.stringify({ t: 'queue', waiting: waiting.length } satisfies MatchMessage)
    for (const ws of waiting) {
      try {
        ws.send(msg)
      } catch {
        /* closing */
      }
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request)
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors })

    try {
      if (url.pathname === '/api/rooms' && request.method === 'POST') return json({ code: await createRoom(env, false) })
      // Find a match: a WebSocket into the matchmaking queue
      if (url.pathname === '/api/match') return env.MATCHMAKER.get(env.MATCHMAKER.idFromName('world')).fetch(request)
      const m = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]{4})(\/ws)?$/)
      if (m && isRoomCode(m[1])) {
        const room = env.ROOMS.get(env.ROOMS.idFromName(m[1]))
        if (m[2]) {
          if (request.headers.get('Upgrade') !== 'websocket') return json({ error: 'Expected a WebSocket' }, 426)
          return room.fetch(request)
        }
        return json(await (await room.fetch('https://room/info')).json())
      }
      return json({ error: 'Not found' }, 404)
    } catch (e) {
      return json({ error: String(e) }, 500)
    }
  },
} satisfies ExportedHandler<Env>

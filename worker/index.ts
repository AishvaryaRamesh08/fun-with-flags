import { DurableObject } from 'cloudflare:workers'
import { CODE_ALPHABET, isRoomCode } from '../src/multiplayer/protocol'
import { Room } from './room'

/**
 * Fun with Flags on Cloudflare: serves the website (static assets) and the multiplayer API.
 *   POST /api/rooms            create a private room → { code }
 *   POST /api/quick            join an open public room, or start one → { code }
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

async function createRoom(env: Env, isPublic: boolean) {
  for (let i = 0; i < 8; i++) {
    const code = randomCode()
    const res = await env.ROOMS.get(env.ROOMS.idFromName(code)).fetch('https://room/init', {
      method: 'POST',
      body: JSON.stringify({ code, isPublic }),
    })
    if (res.ok) return code
  }
  throw new Error('Could not create a room')
}

/** Keeps one open public room so "Quick play" puts strangers together */
export class Matchmaker extends DurableObject<Env> {
  async fetch(): Promise<Response> {
    const env = this.env
    let code = await this.ctx.storage.get<string>('code')
    if (code) {
      const info = (await (await env.ROOMS.get(env.ROOMS.idFromName(code)).fetch('https://room/info')).json()) as {
        exists: boolean
        phase: string
        players: number
      }
      if (!info.exists || info.phase !== 'lobby' || info.players >= 8) code = undefined
    }
    if (!code) {
      code = await createRoom(env, true)
      await this.ctx.storage.put('code', code)
    }
    return Response.json({ code })
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request)
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors })

    try {
      if (url.pathname === '/api/rooms' && request.method === 'POST') return json({ code: await createRoom(env, false) })
      if (url.pathname === '/api/quick' && request.method === 'POST') {
        const res = await env.MATCHMAKER.get(env.MATCHMAKER.idFromName('world')).fetch('https://matchmaker/')
        return json(await res.json())
      }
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

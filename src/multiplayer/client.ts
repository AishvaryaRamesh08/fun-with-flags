import { useCallback, useEffect, useRef, useState } from 'react'
import type { ClientMessage, MatchMessage, RoomView, ServerMessage } from './protocol'

/**
 * Talking to the multiplayer server (worker/). On Cloudflare the site and the server share an origin;
 * builds hosted elsewhere (GitHub Pages, the phone apps) set VITE_MULTIPLAYER_URL to the worker's address.
 */
const API = ((import.meta.env.VITE_MULTIPLAYER_URL as string | undefined) ?? '').replace(/\/$/, '')

async function post(path: string) {
  const res = await fetch(`${API}${path}`, { method: 'POST' })
  if (!res.ok) throw new Error(res.status === 404 ? 'offline' : `Server error ${res.status}`)
  const data = (await res.json()) as { code?: string }
  if (!data.code) throw new Error('offline')
  return data.code
}
export const createRoom = () => post('/api/rooms')

/**
 * Find a match: wait in the queue until the server pairs you with other players.
 * Calls onQueue with how many are searching, then onMatched with the room code. Returns a cancel function.
 */
export function findMatch(onQueue: (waiting: number) => void, onMatched: (code: string) => void, onError: () => void) {
  const base = API || location.origin
  const socket = new WebSocket(`${base.replace(/^http/, 'ws')}/api/match`)
  let done = false
  const ping = setInterval(() => socket.readyState === WebSocket.OPEN && socket.send('{"t":"ping"}'), 25_000)
  socket.onmessage = (e) => {
    const msg = JSON.parse(String(e.data)) as MatchMessage
    if (msg.t === 'queue') onQueue(msg.waiting)
    if (msg.t === 'matched') {
      done = true
      onMatched(msg.code)
    }
  }
  socket.onerror = () => !done && onError()
  socket.onclose = () => {
    clearInterval(ping)
    if (!done) onError()
  }
  return () => {
    done = true
    clearInterval(ping)
    socket.close()
  }
}
export async function roomExists(code: string) {
  try {
    const res = await fetch(`${API}/api/rooms/${code}`)
    if (!res.ok) return false
    return ((await res.json()) as { exists?: boolean }).exists === true
  } catch {
    return false
  }
}

const ID_KEY = 'fun-with-flags:mp-id'
const NAME_KEY = 'fun-with-flags:mp-name'
/** A random id kept on this device, so a reconnect (or refresh) keeps your seat and score */
export function playerId() {
  let id = localStorage.getItem(ID_KEY)
  if (!id) {
    id = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
    localStorage.setItem(ID_KEY, id)
  }
  return id
}
export const savedName = () => localStorage.getItem(NAME_KEY) ?? ''
export const saveName = (name: string) => localStorage.setItem(NAME_KEY, name)

export type Status = 'connecting' | 'open' | 'reconnecting' | 'closed'
export interface GuessResult {
  ok: boolean
  /** The option you picked */
  chosen: string
  points: number
  /** Changes with every result, so the screen can react to repeats */
  n: number
}

/** A live connection to one room */
export function useRoom(code: string, name: string) {
  const [room, setRoom] = useState<RoomView | null>(null)
  const [status, setStatus] = useState<Status>('connecting')
  const [error, setError] = useState<string | null>(null)
  const [guess, setGuess] = useState<GuessResult | null>(null)
  /** server time minus local time, so countdowns agree across devices */
  const [offset, setOffset] = useState(0)
  const ws = useRef<WebSocket | null>(null)
  const guessListeners = useRef(new Set<(g: GuessResult) => void>())

  useEffect(() => {
    let stopped = false
    let tries = 0
    let retry: ReturnType<typeof setTimeout> | undefined
    let ping: ReturnType<typeof setInterval> | undefined

    const connect = () => {
      const base = API || location.origin
      const socket = new WebSocket(`${base.replace(/^http/, 'ws')}/api/rooms/${code}/ws`)
      ws.current = socket
      socket.onopen = () => {
        tries = 0
        setStatus('open')
        socket.send(JSON.stringify({ t: 'join', id: playerId(), name } satisfies ClientMessage))
        ping = setInterval(() => socket.readyState === WebSocket.OPEN && socket.send('{"t":"ping"}'), 25_000)
      }
      socket.onmessage = (e) => {
        const msg = JSON.parse(String(e.data)) as ServerMessage
        if (msg.t === 'state') {
          setRoom(msg.room)
          setOffset(msg.room.serverNow - Date.now())
          setError(null)
        } else if (msg.t === 'result') {
          setGuess((g) => {
            const next = { ...msg, n: (g?.n ?? 0) + 1 }
            guessListeners.current.forEach((fn) => fn(next))
            return next
          })
        }
        else if (msg.t === 'error') setError(msg.message)
      }
      socket.onclose = (e) => {
        clearInterval(ping)
        if (stopped) return
        // Opened in another tab, or the room is gone: don't fight it
        if (e.code === 4000) {
          setStatus('closed')
          setError('You opened this room in another tab.')
          return
        }
        if (tries >= 6) {
          setStatus('closed')
          setError('Lost connection to the room.')
          return
        }
        setStatus('reconnecting')
        retry = setTimeout(connect, Math.min(8000, 500 * 2 ** tries++))
      }
    }
    connect()
    return () => {
      stopped = true
      clearTimeout(retry)
      clearInterval(ping)
      ws.current?.close()
    }
  }, [code, name])

  const send = useCallback((msg: ClientMessage) => {
    if (ws.current?.readyState === WebSocket.OPEN) ws.current.send(JSON.stringify(msg))
  }, [])

  /** Get told about each of your answers as it's judged; returns an unsubscribe function */
  const onGuess = useCallback((fn: (g: GuessResult) => void) => {
    guessListeners.current.add(fn)
    return () => void guessListeners.current.delete(fn)
  }, [])

  return { room, status, error, guess, offset, send, onGuess }
}

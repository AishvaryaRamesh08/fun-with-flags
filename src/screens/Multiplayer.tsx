import { useEffect, useMemo, useState } from 'react'
import type { Navigate } from '../App'
import { Confetti } from '../components/Confetti'
import { Flag } from '../components/Flag'
import { feedback } from '../components/feedback'
import { Icon } from '../components/Icon'
import { Mascot, type Mood } from '../components/Mascot'
import { TopBar } from '../components/TopBar'
import { CONTINENTS } from '../data/types'
import { countryByCode } from '../game/engine'
import { ONLINE, pick } from '../game/persona'
import { DIFFICULTY_INFO, type Difficulty } from '../game/types'
import { createRoom, quickPlay, roomExists, saveName, savedName, useRoom } from '../multiplayer/client'
import {
  ATTEMPT_CHOICES,
  CODE_ALPHABET,
  MAX_PLAYERS,
  PLAYER_COLORS,
  ROUND_CHOICES,
  SECONDS_CHOICES,
  isRoomCode,
  type PlayerView,
  type RoomSettings,
  type ClientMessage,
  type RoomView,
} from '../multiplayer/protocol'

type Send = (m: ClientMessage) => void

/**
 * Play online: up to 8 players see the same flag and race to type the country.
 * Faster correct answers score more; the server referees everything (worker/room.ts).
 */
export default function Multiplayer({ navigate, initialCode }: { navigate: Navigate; initialCode?: string }) {
  const [name, setName] = useState(savedName)
  const [code, setCode] = useState<string | null>(null)
  const [joinCode, setJoinCode] = useState(initialCode ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [line] = useState(() => pick(ONLINE.entry))

  const enter = (c: string) => {
    saveName(name.trim())
    setCode(c)
    // A shareable address for this room
    const url = new URL(location.href)
    url.searchParams.set('room', c)
    history.replaceState(history.state, '', url)
  }
  const leave = () => {
    setCode(null)
    const url = new URL(location.href)
    url.searchParams.delete('room')
    history.replaceState(history.state, '', url)
  }

  const run = async (action: () => Promise<string>) => {
    if (!name.trim()) return setError('Pick a name first. “Player” is taken by everyone.')
    setBusy(true)
    setError(null)
    try {
      enter(await action())
    } catch (e) {
      setError(
        String(e).includes('offline')
          ? 'Online play isn’t available on this copy of the site yet. It runs on the Cloudflare version.'
          : 'Couldn’t reach the game server. Check your connection and try again.',
      )
    } finally {
      setBusy(false)
    }
  }
  const join = () =>
    run(async () => {
      const c = joinCode.trim().toUpperCase()
      if (!isRoomCode(c)) throw new Error('code')
      if (!(await roomExists(c))) throw new Error('missing')
      return c
    }).catch(() => {})

  if (code) return <RoomScreen code={code} name={name.trim()} onLeave={leave} />

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 pb-6">
      <TopBar title="Play online" onBack={() => navigate({ name: 'home' })} />
      <Mascot mood="smug" size={96} say={line} />

      <section className="card flex flex-col gap-3 p-5">
        <label className="font-extrabold" htmlFor="mp-name">
          Your name
        </label>
        <input
          id="mp-name"
          value={name}
          maxLength={16}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Atlas Annie"
          autoComplete="nickname"
          className="h-12 rounded-[var(--radius-ui)] border-2 border-line bg-surface px-4 text-lg font-bold text-fg outline-none focus:border-accent"
        />
      </section>

      <div className="grid gap-3 md:grid-cols-2">
        <button className="btn btn-primary" disabled={busy} onClick={() => run(createRoom)}>
          <Icon name="play" /> Create a room
        </button>
        <button className="btn btn-ghost" disabled={busy} onClick={() => run(quickPlay)}>
          <Icon name="zap" /> Quick play
        </button>
      </div>

      <section className="card flex flex-col gap-3 p-5">
        <label className="font-extrabold" htmlFor="mp-code">
          Join with a code
        </label>
        <div className="flex gap-2">
          <input
            id="mp-code"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(new RegExp(`[^${CODE_ALPHABET}]`, 'g'), '').slice(0, 4))}
            onKeyDown={(e) => e.key === 'Enter' && join()}
            placeholder="ABCD"
            autoCapitalize="characters"
            className="h-12 w-0 min-w-0 flex-1 rounded-[var(--radius-ui)] border-2 border-line bg-surface px-4 text-center font-display text-2xl tracking-[0.3em] text-fg uppercase outline-none focus:border-accent"
          />
          <button className="btn btn-ghost shrink-0 px-5" disabled={busy || joinCode.length !== 4} onClick={join}>
            Join
          </button>
        </div>
      </section>

      {error && (
        <p className="rounded-[var(--radius-ui)] border-2 border-wrong bg-wrong-dim p-3 text-sm font-bold text-wrong-ink" role="alert">
          {error}
        </p>
      )}
      <p className="text-center text-xs text-muted">
        Up to {MAX_PLAYERS} players. Everyone sees the same flag; type the country. Faster answers score more. No account needed.
      </p>
    </main>
  )
}

/** Seconds left until `endsAt` (server time), ticking */
function useCountdown(endsAt: number, offset: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(id)
  }, [])
  return Math.max(0, (endsAt - (now + offset)) / 1000)
}

function RoomScreen({ code, name, onLeave }: { code: string; name: string; onLeave: () => void }) {
  const { room, status, error, offset, send, onGuess } = useRoom(code, name)
  const me = room?.players.find((p) => p.id === room.you.id)
  const isHost = !!me?.host

  if (!room)
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5">
        <TopBar title={`Room ${code}`} onBack={onLeave} />
        <Mascot mood="thinking" size={96} pokeable={false} say={error ?? 'Connecting to the room…'} />
        {error && (
          <button className="btn btn-ghost" onClick={onLeave}>
            Back
          </button>
        )}
      </main>
    )

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 pb-4">
      <TopBar title={`Room ${code}`} onBack={() => (room.phase === 'lobby' || confirm('Leave this game?')) && onLeave()} />
      {status !== 'open' && (
        <p className="rounded-full bg-raised px-4 py-2 text-center text-sm font-bold text-muted" role="status">
          {status === 'reconnecting' ? 'Reconnecting…' : error ?? 'Disconnected'}
        </p>
      )}
      {room.phase === 'lobby' && <Lobby room={room} isHost={isHost} send={send} />}
      {(room.phase === 'countdown' || room.phase === 'round' || room.phase === 'reveal') && (
        <Round room={room} offset={offset} send={send} onGuess={onGuess} />
      )}
      {room.phase === 'final' && <Final room={room} isHost={isHost} send={send} onLeave={onLeave} />}
    </main>
  )
}

// ------------------------------------------------------------ Lobby

function Lobby({ room, isHost, send }: { room: RoomView; isHost: boolean; send: Send }) {
  const s = room.settings
  const set = (patch: Partial<RoomSettings>) => send({ t: 'settings', settings: patch })
  const [line] = useState(() => pick(isHost ? ONLINE.lobbyHost : ONLINE.lobbyGuest))
  const [copied, setCopied] = useState(false)
  const invite = async () => {
    const url = location.href
    try {
      if (navigator.share) await navigator.share({ title: 'Fun with Flags', text: `Join my Fun with Flags room: ${room.code}`, url })
      else {
        await navigator.clipboard.writeText(url)
        setCopied(true)
      }
    } catch {
      /* share sheet dismissed */
    }
  }
  return (
    <div className="grid gap-4 md:grid-cols-[1fr_1.2fr]">
      <section className="flex flex-col gap-4">
        <div className="card flex flex-col items-center gap-2 p-5 text-center">
          <p className="text-sm font-extrabold text-muted">Room code</p>
          <p className="display text-5xl tracking-[0.18em] text-accent" aria-label={`Room code ${room.code.split('').join(' ')}`}>
            {room.code}
          </p>
          <button className="chip" onClick={invite}>
            <Icon name="share" /> {copied ? 'Link copied' : 'Invite friends'}
          </button>
        </div>
        <div className="card p-4">
          <h2 className="display mb-3 text-xl">
            Players <span className="text-muted">{room.players.filter((p) => p.connected).length}/{MAX_PLAYERS}</span>
          </h2>
          <PlayerList players={room.players} youId={room.you.id} />
        </div>
      </section>
      <section className="card flex flex-col gap-4 p-5">
        <Mascot mood={isHost ? 'smug' : 'eyeroll'} size={64} say={line} />
        <Choice isHost={isHost} label="Flags" options={ROUND_CHOICES} value={s.rounds} onPick={(rounds) => set({ rounds })} />
        <Choice isHost={isHost} label="Seconds per flag" options={SECONDS_CHOICES} value={s.seconds} onPick={(seconds) => set({ seconds })} format={(v) => `${v}s`} />
        <Choice isHost={isHost} label="Tries per flag" options={ATTEMPT_CHOICES} value={s.attempts} onPick={(attempts) => set({ attempts })} />
        <Choice isHost={isHost} label="Difficulty" options={['easy', 'medium', 'hard'] as Difficulty[]} value={s.difficulty} onPick={(difficulty) => set({ difficulty })} format={(d) => DIFFICULTY_INFO[d].label} />
        <div>
          <p className="mb-1.5 text-sm font-extrabold text-muted">Continents</p>
          <div className="flex flex-wrap gap-1.5">
            <button className="chip min-h-10 px-3.5 disabled:opacity-100" disabled={!isHost} aria-pressed={s.continents.length === 0} onClick={() => set({ continents: [] })}>
              Whole world
            </button>
            {CONTINENTS.map((c) => (
              <button
                key={c}
                className="chip min-h-10 px-3.5 disabled:opacity-100"
                disabled={!isHost}
                aria-pressed={s.continents.includes(c)}
                onClick={() => set({ continents: s.continents.includes(c) ? s.continents.filter((x) => x !== c) : [...s.continents, c] })}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
        {isHost ? (
          <button className="btn btn-primary w-full" onClick={() => send({ t: 'start' })}>
            <Icon name="play" /> Start the game
          </button>
        ) : (
          <p className="rounded-[var(--radius-ui)] bg-raised p-3 text-center font-bold text-muted">Waiting for the host to start…</p>
        )}
      </section>
    </div>
  )
}

function Choice<T extends string | number>({ isHost, label, options, value, onPick, format }: { isHost: boolean; label: string; options: readonly T[]; value: T; onPick: (v: T) => void; format?: (v: T) => string }) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-extrabold text-muted">{label}</p>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button key={o} role="radio" aria-checked={value === o} disabled={!isHost} className="chip min-h-10 px-3.5 disabled:opacity-100" onClick={() => onPick(o)}>
            {format ? format(o) : o}
          </button>
        ))}
      </div>
    </div>
  )
}

function Avatar({ p, size = 36 }: { p: PlayerView; size?: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full font-display font-black text-white"
      style={{ width: size, height: size, background: PLAYER_COLORS[p.color % PLAYER_COLORS.length], fontSize: size * 0.45 }}
      aria-hidden
    >
      {p.name.slice(0, 1).toUpperCase()}
    </span>
  )
}

function PlayerList({ players, youId, showScores = false }: { players: PlayerView[]; youId: string; showScores?: boolean }) {
  const list = showScores ? [...players].sort((a, b) => b.score - a.score) : players
  return (
    <ol className="flex flex-col gap-2">
      {list.map((p, i) => (
        <li key={p.id} className={`flex items-center gap-3 ${p.connected ? '' : 'opacity-50'}`}>
          {showScores && <span className="w-5 text-right font-extrabold text-muted tabular-nums">{i + 1}</span>}
          <Avatar p={p} />
          <span className="min-w-0 flex-1 truncate font-extrabold">
            {p.name}
            {p.id === youId && <span className="text-muted"> (you)</span>}
            {p.host && <span className="ml-1.5 rounded-full bg-accent-dim px-2 py-0.5 text-xs text-accent">host</span>}
          </span>
          {showScores && <span className="font-extrabold tabular-nums">{p.score.toLocaleString('en-US')}</span>}
        </li>
      ))}
    </ol>
  )
}

// ------------------------------------------------------------ Playing

function Round({ room, offset, send, onGuess }: { room: RoomView; offset: number; send: Send; onGuess: ReturnType<typeof useRoom>['onGuess'] }) {
  const left = useCountdown(room.endsAt, offset)
  const [moonpie, setMoonpie] = useState<{ line: string; mood: Mood; n: number }>({ line: pick(ONLINE.countdown), mood: 'thinking', n: 0 })
  const flag = room.flag ? countryByCode(room.flag) : null
  const me = room.players.find((p) => p.id === room.you.id)
  const done = room.you.found || room.you.attemptsLeft <= 0

  // Moonpie reacts to each of my answers as the server judges it
  useEffect(
    () =>
      onGuess((g) => {
        if (g.ok) {
          feedback.correct()
          setMoonpie((m) => ({ line: `+${g.points} points. ${pick(ONLINE.found)}`, mood: 'smug', n: m.n + 1 }))
        } else {
          feedback.wrong()
          const line = g.attemptsLeft <= 0 ? pick(ONLINE.outOfTries) : g.close ? 'Close, but which one? Be more specific.' : pick(ONLINE.wrong)
          setMoonpie((m) => ({ line, mood: 'facepalm', n: m.n + 1 }))
        }
      }),
    [onGuess],
  )

  const total = room.phase === 'round' ? room.settings.seconds : room.phase === 'countdown' ? 3 : 4.5

  return (
    <div className="grid gap-4 md:grid-cols-[1fr_17rem]">
      <section className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <span className="display text-xl tabular-nums">
            {Math.max(1, room.round + 1)}/{room.totalRounds}
          </span>
          <div className="bar flex-1" role="timer" aria-label={`${Math.ceil(left)} seconds left`}>
            <div className="!transition-[width] !duration-100 !ease-linear" style={{ width: `${Math.min(100, (left / total) * 100)}%`, ...(left <= 3 && room.phase === 'round' && { background: 'var(--color-wrong)' }) }} />
          </div>
          <span className="w-9 text-right font-extrabold tabular-nums">{Math.ceil(left)}s</span>
          <span className="chip tabular-nums" aria-label="Your score">
            <Icon name="star" /> {me?.score.toLocaleString('en-US') ?? 0}
          </span>
        </div>

        {room.phase === 'countdown' ? (
          <div className="card grid aspect-[4/3] place-items-center md:aspect-[16/9]">
            <p className="display pop-in text-8xl text-accent" key={Math.ceil(left)}>
              {Math.max(1, Math.ceil(left))}
            </p>
          </div>
        ) : (
          flag && (
            <div className="mx-auto w-full max-w-[34rem]">
              <Flag country={flag} revealName={room.phase === 'reveal'} />
            </div>
          )
        )}

        {room.phase === 'reveal' && flag ? (
          <div className="card pop-in p-4 text-center">
            <p className="text-sm font-extrabold text-muted">It was</p>
            <p className="display text-3xl text-accent">{room.answer}</p>
            <p className="mt-1 text-sm text-muted">{flag.hint}</p>
          </div>
        ) : (
          // A fresh, focused box for every flag (remounts each round)
          room.phase === 'round' && <AnswerBox key={room.round} done={done} found={room.you.found} attemptsLeft={room.you.attemptsLeft} onSubmit={(text) => send({ t: 'guess', text })} />
        )}
        <Mascot mood={moonpie.mood} size={64} reactionKey={moonpie.n} say={moonpie.line} />
      </section>

      <aside className="card h-fit p-4" aria-label="Scores">
        <h2 className="display mb-3 text-xl">Scores</h2>
        <ol className="flex flex-col gap-2">
          {[...room.players]
            .sort((a, b) => b.score - a.score)
            .map((p) => (
              <li key={p.id} className={`flex items-center gap-2.5 ${p.connected ? '' : 'opacity-50'}`}>
                <Avatar p={p} size={30} />
                <span className="min-w-0 flex-1 truncate font-bold">{p.name}</span>
                {room.phase === 'reveal' && p.lastPoints > 0 && <span className="pop-in text-sm font-extrabold text-correct-ink">+{p.lastPoints}</span>}
                {room.phase === 'round' && p.done && <Icon name="check" className="text-correct-ink" />}
                <span className="w-14 text-right font-extrabold tabular-nums">{p.score.toLocaleString('en-US')}</span>
              </li>
            ))}
        </ol>
      </aside>
    </div>
  )
}

function AnswerBox({ done, found, attemptsLeft, onSubmit }: { done: boolean; found: boolean; attemptsLeft: number; onSubmit: (text: string) => void }) {
  const [text, setText] = useState('')
  const submit = () => {
    if (!text.trim() || done) return
    onSubmit(text)
    setText('')
  }
  return (
    <>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <input
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={done}
          placeholder={found ? 'Found it! Waiting for the others…' : done ? 'Out of tries' : 'Type the country'}
          aria-label="Your answer"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className="h-14 min-w-0 flex-1 rounded-[var(--radius-ui)] border-2 border-line bg-surface px-4 text-lg font-bold text-fg outline-none focus:border-accent disabled:bg-raised"
        />
        <button className="btn btn-primary shrink-0 px-5" disabled={done}>
          Go
        </button>
      </form>
      {!done && (
        <p className="text-center text-sm font-bold text-muted">
          {attemptsLeft} {attemptsLeft === 1 ? 'try' : 'tries'} left · partial names and small typos are fine
        </p>
      )}
    </>
  )
}

// ------------------------------------------------------------ Final standings

function Final({ room, isHost, send, onLeave }: { room: RoomView; isHost: boolean; send: Send; onLeave: () => void }) {
  const ranked = useMemo(() => [...room.players].sort((a, b) => b.score - a.score), [room.players])
  const place = ranked.findIndex((p) => p.id === room.you.id)
  const [line] = useState(() => pick(place === 0 ? ONLINE.won : place <= 2 && ranked.length > 2 ? ONLINE.podium : ONLINE.lost))
  const podium = ranked.slice(0, 3)
  const order = [1, 0, 2].filter((i) => podium[i])
  const missed = room.missed.map((c) => countryByCode(c)).filter(Boolean)
  return (
    <div className="flex flex-col gap-4">
      {place === 0 && <Confetti />}
      <Mascot mood={place === 0 ? 'eyeroll' : 'smug'} size={96} say={line} />
      <section className="card p-5" aria-label="Podium">
        <div className="flex items-end justify-center gap-3">
          {order.map((i) => {
            const p = podium[i]
            const heights = ['h-28', 'h-20', 'h-14']
            return (
              <div key={p.id} className="flex w-28 flex-col items-center gap-2 text-center">
                <Avatar p={p} size={i === 0 ? 52 : 42} />
                <p className="w-full truncate font-extrabold">{p.name}</p>
                <p className="text-sm font-bold text-muted tabular-nums">{p.score.toLocaleString('en-US')}</p>
                <div className={`grid w-full place-items-center rounded-t-[12px] ${heights[i]} ${i === 0 ? 'bg-accent text-on-accent' : 'bg-raised text-fg'}`}>
                  <span className="display text-3xl">{i + 1}</span>
                </div>
              </div>
            )
          })}
        </div>
      </section>
      <section className="card p-4">
        <h2 className="display mb-3 text-xl">Final scores</h2>
        <PlayerList players={room.players} youId={room.you.id} showScores />
      </section>
      {missed.length > 0 && (
        <section className="card p-4">
          <h2 className="display mb-3 text-xl">Flags you missed ({missed.length})</h2>
          <ul className="grid grid-cols-3 gap-3 md:grid-cols-5">
            {missed.map((c) => (
              <li key={c!.code} className="text-center text-sm font-bold">
                <Flag country={c!} revealName variant="thumb" />
                <span className="mt-1 block truncate">{c!.name}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="grid grid-cols-2 gap-3">
        {isHost ? (
          <button className="btn btn-primary" onClick={() => send({ t: 'start' })}>
            <Icon name="restart" /> Play again
          </button>
        ) : (
          <p className="grid place-items-center rounded-[var(--radius-ui)] bg-raised p-3 text-center text-sm font-bold text-muted">Waiting for the host…</p>
        )}
        <button className="btn btn-ghost" onClick={isHost ? () => send({ t: 'lobby' }) : onLeave}>
          {isHost ? 'Change settings' : 'Leave'}
        </button>
      </div>
    </div>
  )
}


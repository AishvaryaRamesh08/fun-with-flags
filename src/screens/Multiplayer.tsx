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
import { createRoom, findMatch, roomExists, saveName, savedName, useRoom } from '../multiplayer/client'
import {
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
  const [searching, setSearching] = useState(false)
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

  if (code)
    return (
      <RoomScreen
        code={code}
        name={name.trim()}
        onLeave={leave}
        onNewMatch={() => {
          leave()
          setSearching(true)
        }}
      />
    )
  if (searching)
    return (
      <Searching
        onCancel={() => setSearching(false)}
        onMatched={(c) => {
          setSearching(false)
          enter(c)
        }}
        onError={() => {
          setSearching(false)
          setError('Couldn’t reach the matchmaking server. Online play needs the Cloudflare version of the site.')
        }}
      />
    )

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
        <button
          className="btn btn-ghost"
          disabled={busy}
          onClick={() => {
            if (!name.trim()) return setError('Pick a name first. “Player” is taken by everyone.')
            saveName(name.trim())
            setError(null)
            setSearching(true)
          }}
        >
          <Icon name="users" /> Find a match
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
        <strong>Find a match</strong> pairs you 1v1 with the next player searching. <strong>Create a room</strong> to play with up to {MAX_PLAYERS} friends. Pick the country for each flag (or the flag for each country); faster answers score more. No account needed.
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

function RoomScreen({ code, name, onLeave, onNewMatch }: { code: string; name: string; onLeave: () => void; onNewMatch: () => void }) {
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
      {room.phase === 'final' &&
        (room.duel ? (
          <DuelFinal room={room} isHost={isHost} send={send} onNewMatch={onNewMatch} onLeave={onLeave} />
        ) : (
          <Final room={room} isHost={isHost} send={send} onLeave={onLeave} onNewMatch={onNewMatch} />
        ))}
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
        {room.auto ? (
          <p className="rounded-[var(--radius-ui)] bg-raised p-3 text-center font-bold text-muted" role="status">
            Matched! The game starts as soon as everyone’s connected.
          </p>
        ) : isHost ? (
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
  const answered = room.you.chosen !== null

  // Moonpie reacts to each of my answers as the server judges it
  useEffect(
    () =>
      onGuess((g) => {
        if (g.ok) {
          feedback.correct()
          setMoonpie((m) => ({ line: `+${g.points} points. ${pick(ONLINE.found)}`, mood: 'smug', n: m.n + 1 }))
        } else {
          feedback.wrong()
          setMoonpie((m) => ({ line: pick(ONLINE.wrong), mood: 'facepalm', n: m.n + 1 }))
        }
      }),
    [onGuess],
  )

  const total = room.phase === 'round' ? room.settings.seconds : room.phase === 'countdown' ? 3 : 4.5
  const duel = room.duel

  return (
    <div className={duel ? 'mx-auto w-full max-w-2xl' : 'grid gap-4 md:grid-cols-[1fr_17rem]'}>
      <section className="flex flex-col gap-3">
        {duel && <VersusBar room={room} />}
        {duel ? (
          // Duels: just the clock, and only while a question is live
          room.phase === 'round' && (
            <div className="flex items-center gap-3" role="timer" aria-label={`${Math.ceil(left)} seconds left`}>
              <div className="bar flex-1">
                <div className="!transition-[width] !duration-100 !ease-linear" style={{ width: `${Math.min(100, (left / total) * 100)}%`, ...(left <= 3 && { background: 'var(--color-wrong)' }) }} />
              </div>
              <span className={`w-9 text-right font-extrabold tabular-nums ${left <= 3 ? 'text-wrong-ink' : ''}`}>{Math.ceil(left)}s</span>
            </div>
          )
        ) : (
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
        )}

        {room.phase === 'countdown' ? (
          <div className="card grid aspect-[4/3] place-items-center md:aspect-[16/9]">
            <p className="display pop-in text-8xl text-accent" key={Math.ceil(left)}>
              {Math.max(1, Math.ceil(left))}
            </p>
          </div>
        ) : (
          flag &&
          (room.kind === 'name' ? (
            // "See the country, pick its flag"
            <div className="card grid place-items-center gap-1 p-6 text-center md:p-10">
              <p className="text-sm font-extrabold text-muted">Which flag belongs to</p>
              <p className="display text-4xl text-accent md:text-5xl">{flag.name}</p>
            </div>
          ) : (
            <div className="mx-auto w-full max-w-[34rem]">
              <Flag country={flag} revealName={room.phase === 'reveal'} />
            </div>
          ))
        )}

        {room.options && flag && (room.phase === 'round' || room.phase === 'reveal') && (
          <Options
            key={room.round}
            options={room.options}
            asFlags={room.kind === 'name'}
            answer={room.phase === 'reveal' ? flag.code : null}
            chosen={room.you.chosen}
            onPick={(code) => send({ t: 'answer', code })}
          />
        )}
        {room.phase === 'round' && answered && (
          <p className="text-center text-sm font-bold text-muted" role="status">
            Locked in. {duel ? 'Waiting for your opponent…' : 'Waiting for the others…'}
          </p>
        )}
        {room.phase === 'reveal' && flag && !duel && (
          <p className="pop-in text-center text-sm text-muted">
            It was <span className="font-extrabold text-fg">{room.answer}</span>. {flag.hint}
          </p>
        )}
        {room.phase === 'reveal' && duel && (
          <p className="pop-in text-center font-extrabold text-correct-ink" role="status">
            Both right! Next one…
          </p>
        )}
        {!duel && <Mascot mood={moonpie.mood} size={64} reactionKey={moonpie.n} say={moonpie.line} />}
      </section>

      {!duel && (
      <aside className="card h-fit p-4" aria-label="Scores">
        <h2 className="display mb-3 text-xl">Scores</h2>
        <ol className="flex flex-col gap-2">
          {[...room.players]
            .sort((a, b) => b.score - a.score)
            .map((p) => (
              <li
                key={p.id}
                className={`flex items-center gap-2.5 ${p.connected ? '' : 'opacity-50'} ${p.id === room.you.id ? '-mx-2 rounded-[10px] bg-accent-dim px-2 py-1' : ''}`}
              >
                <Avatar p={p} size={30} />
                <span className="min-w-0 flex-1 truncate font-bold">
                  {p.name}
                  {p.id === room.you.id && <span className="text-accent"> (you)</span>}
                </span>
                {room.phase === 'reveal' && p.lastPoints > 0 && <span className="pop-in text-sm font-extrabold text-correct-ink">+{p.lastPoints}</span>}
                {room.phase === 'round' && p.done && <Icon name="check" className="text-correct-ink" />}
                <span className="w-14 text-right font-extrabold tabular-nums">{p.score.toLocaleString('en-US')}</span>
              </li>
            ))}
        </ol>
      </aside>
      )}
    </div>
  )
}

/** Duels: you on the left, your opponent on the right, the streak in the middle */
function VersusBar({ room }: { room: RoomView }) {
  const me = room.players.find((p) => p.id === room.you.id)
  const them = room.players.find((p) => p.id !== room.you.id)
  return (
    <div className="flex items-stretch gap-2" aria-label="Duel">
      <VersusSide room={room} p={me} you />
      <div className="flex shrink-0 flex-col items-center justify-center px-1 text-center">
        <span className="display text-2xl text-accent">VS</span>
        <span className="text-xs font-extrabold text-muted tabular-nums">Streak {room.duel?.streak ?? 0}</span>
      </div>
      <VersusSide room={room} p={them} you={false} />
    </div>
  )
}

function VersusSide({ room, p, you }: { room: RoomView; p: PlayerView | undefined; you: boolean }) {
  const status = !p ? 'Left' : !p.connected ? 'Disconnected' : room.phase === 'round' ? (p.done ? 'Locked in' : 'Thinking…') : room.phase === 'reveal' ? 'Right!' : 'Ready'
  const locked = !!p?.done && room.phase === 'round'
  return (
    <div className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-[var(--radius-ui)] border-2 p-2.5 ${you ? 'border-accent bg-accent-dim' : 'flex-row-reverse border-line bg-surface text-right'}`}>
      {p && <Avatar p={p} size={40} />}
      <div className="min-w-0">
        <p className="text-xs font-extrabold text-muted uppercase">{you ? 'You' : 'Opponent'}</p>
        <p className={`truncate font-extrabold ${you ? 'text-accent' : ''}`}>{p?.name ?? '…'}</p>
        <p className={`text-xs font-bold ${locked ? 'text-correct-ink' : 'text-muted'}`}>
          {locked && <Icon name="check" />} {status}
        </p>
      </div>
    </div>
  )
}

/** Four countries to pick from: one pick, it's final. Keys 1–4 work too. */
function Options({ options, asFlags, answer, chosen, onPick }: { options: string[]; asFlags: boolean; answer: string | null; chosen: string | null; onPick: (code: string) => void }) {
  const locked = chosen !== null || answer !== null
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key)
      if (!locked && n >= 1 && n <= options.length) onPick(options[n - 1])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [locked, options, onPick])
  return (
    <div className="grid grid-cols-2 gap-3" role="group" aria-label="Which country?">
      {options.map((code) => {
        const c = countryByCode(code)!
        // Before the reveal only your own pick is marked; after it, the right answer and your miss
        const state =
          answer === null
            ? chosen === code
              ? 'is-selected'
              : chosen
                ? 'is-dimmed'
                : ''
            : code === answer
              ? 'is-right'
              : code === chosen
                ? 'is-wrong'
                : 'is-dimmed'
        return (
          <button
            key={code}
            data-code={code}
            disabled={locked}
            onClick={() => onPick(code)}
            aria-label={asFlags ? (answer ? `Flag of ${c.name}` : `Flag option ${options.indexOf(code) + 1}`) : undefined}
            className={`tile flex items-center justify-center text-center text-lg leading-tight font-extrabold disabled:active:scale-100 ${asFlags ? 'p-2' : 'min-h-16 px-3 py-2'} ${state}`}
          >
            {asFlags ? <Flag country={c} revealName={answer !== null} variant="thumb" /> : c.name}
          </button>
        )
      })}
    </div>
  )
}

/** Waiting in the matchmaking queue until enough players are searching */
function Searching({ onCancel, onMatched, onError }: { onCancel: () => void; onMatched: (code: string) => void; onError: () => void }) {
  const [waiting, setWaiting] = useState(1)
  const [line] = useState(() => pick(['Scanning the planet for someone to beat you. Shouldn’t take long.', 'Finding opponents. I hope they’re worse than you. Unlikely, but I hope.']))
  const handlers = useMemo(() => ({ onMatched, onError }), []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => findMatch(setWaiting, handlers.onMatched, handlers.onError), [handlers])
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-6 pb-6 text-center">
      <Mascot mood="thinking" size={110} say={line} />
      <div className="card flex w-full flex-col items-center gap-3 p-6" role="status" aria-live="polite">
        <span className="searching-dots" aria-hidden>
          <span />
          <span />
          <span />
        </span>
        <p className="display text-2xl">Looking for an opponent…</p>
        <p className="font-bold text-muted">
          {waiting >= 2 ? 'Opponent found! Starting…' : 'A 1v1 duel: 10 flags, 10 seconds each. It starts the moment someone else is searching.'}
        </p>
      </div>
      <button className="btn btn-ghost" onClick={onCancel}>
        Cancel
      </button>
    </main>
  )
}

// ------------------------------------------------------------ Final standings

/** The end of a duel: who won, and the flag that decided it */
function DuelFinal({ room, isHost, send, onNewMatch, onLeave }: { room: RoomView; isHost: boolean; send: Send; onNewMatch: () => void; onLeave: () => void }) {
  const duel = room.duel!
  const o = duel.outcome
  const meId = room.you.id
  const them = room.players.find((p) => p.id !== meId)
  const won = o?.kind === 'win' && o.winnerId === meId
  const { title, mood, pool } =
    o?.kind === 'win'
      ? won
        ? { title: 'You win!', mood: 'eyeroll' as Mood, pool: o.reason === 'left' ? ONLINE.duelLeft : ONLINE.duelWon }
        : { title: 'You lose', mood: 'facepalm' as Mood, pool: ONLINE.duelLost }
      : o?.kind === 'tie'
        ? { title: 'It’s a tie', mood: 'eyeroll' as Mood, pool: ONLINE.duelTie }
        : o?.kind === 'bothLost'
          ? { title: 'You both lost', mood: 'facepalm' as Mood, pool: ONLINE.duelBothLost }
          : { title: 'A draw!', mood: 'smug' as Mood, pool: ONLINE.duelDraw }
  const [line] = useState(() => pick(pool))
  const decider = duel.decider ? countryByCode(duel.decider) : null
  const pickName = (id: string | undefined) => {
    const c = id ? duel.picks?.[id] : null
    return c ? countryByCode(c)?.name ?? c : 'no answer'
  }
  const reason =
    o?.kind === 'win' && o.reason === 'left'
      ? `${them?.name ?? 'Your opponent'} left the duel.`
      : o?.kind === 'draw'
        ? `${duel.streak} flags in a row, both of you.`
        : decider
          ? null
          : ''
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      {won && <Confetti />}
      <section className="card flex flex-col items-center gap-2 p-6 text-center" aria-label="Duel result">
        <p className={`display text-5xl ${won ? 'text-accent' : o?.kind === 'win' ? 'text-wrong-ink' : ''}`}>{title}</p>
        <p className="font-bold text-muted">
          Streak: {duel.streak} {duel.streak === 1 ? 'flag' : 'flags'} both right
        </p>
        {reason && <p className="font-bold">{reason}</p>}
        {decider && o?.kind !== 'draw' && !(o?.kind === 'win' && o.reason === 'left') && (
          <div className="mt-2 flex w-full flex-col items-center gap-3">
            <div className="w-40">
              <Flag country={decider} revealName variant="thumb" />
            </div>
            <p className="text-sm">
              It was <span className="font-extrabold">{decider.name}</span>.
            </p>
            <div className="grid w-full grid-cols-2 gap-2 text-sm">
              <p className="rounded-[10px] bg-accent-dim p-2">
                <span className="block text-xs font-extrabold text-muted uppercase">You picked</span>
                <span className="font-extrabold">{pickName(meId)}</span>
              </p>
              <p className="rounded-[10px] bg-raised p-2">
                <span className="block text-xs font-extrabold text-muted uppercase">{them?.name ?? 'Opponent'} picked</span>
                <span className="font-extrabold">{pickName(them?.id)}</span>
              </p>
            </div>
          </div>
        )}
      </section>
      <Mascot mood={mood} size={80} say={line} />
      <div className="grid grid-cols-2 gap-3">
        <button className="btn btn-primary" onClick={onNewMatch}>
          <Icon name="users" /> New match
        </button>
        {isHost && them?.connected ? (
          <button className="btn btn-ghost" onClick={() => send({ t: 'start' })}>
            <Icon name="restart" /> Rematch
          </button>
        ) : (
          <button className="btn btn-ghost" onClick={onLeave}>
            Leave
          </button>
        )}
      </div>
    </div>
  )
}

function Final({ room, isHost, send, onLeave, onNewMatch }: { room: RoomView; isHost: boolean; send: Send; onLeave: () => void; onNewMatch: () => void }) {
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
      {room.matched ? (
        // A duel: find someone new, or ask for a rematch
        <div className="grid grid-cols-2 gap-3">
          <button className="btn btn-primary" onClick={onNewMatch}>
            <Icon name="users" /> New match
          </button>
          {isHost ? (
            <button className="btn btn-ghost" onClick={() => send({ t: 'start' })}>
              <Icon name="restart" /> Rematch
            </button>
          ) : (
            <p className="grid place-items-center rounded-[var(--radius-ui)] bg-raised p-3 text-center text-sm font-bold text-muted">Rematch? Your opponent decides.</p>
          )}
        </div>
      ) : (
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
      )}
    </div>
  )
}


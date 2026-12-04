import { useState } from 'react'
import type { Navigate } from '../App'
import { Icon } from '../components/Icon'
import { Mascot, type Mood } from '../components/Mascot'
import { SiteFooter } from '../components/DeveloperCard'
import { TopBar } from '../components/TopBar'
import { CONTINENTS, type Continent } from '../data/types'
import { questionPool } from '../game/engine'
import { SETUP, pick } from '../game/persona'
import { DIFFICULTY_INFO, MODE_INFO, TIMER_CHOICES, type Difficulty, type GameSettings, type Mode } from '../game/types'
import { bestKey, blitzKey, getProgress, useProgress } from '../store/progress'

const COUNTS = [10, 20, 30, 0]
const MODES: Mode[] = ['flag-to-name', 'name-to-flag', 'type-it', 'capital', 'blitz']

export function Setup({ initialMode, navigate }: { initialMode: Mode; navigate: Navigate }) {
  const last = getProgress().lastSettings
  const progress = useProgress()
  const [mode, setMode] = useState<Mode>(initialMode)
  const [continents, setContinents] = useState<Continent[]>(last?.continents ?? [])
  // Type It lists every flag on one page, so it starts with all of them (Hard)
  const [difficulty, setDifficulty] = useState<Difficulty>(initialMode === 'type-it' ? 'hard' : (last?.difficulty ?? 'easy'))
  const [count, setCount] = useState(last?.count ?? 10)
  const [timer, setTimer] = useState(last?.timer ?? 0)

  const pool = questionPool({ continents, difficulty })
  const poolSizes = Object.fromEntries(
    (['easy', 'medium', 'hard'] as Difficulty[]).map((d) => [d, questionPool({ continents, difficulty: d }).length]),
  ) as Record<Difficulty, number>
  const isBlitz = mode === 'blitz'
  // Your best for exactly these filters
  const best = isBlitz ? progress.blitzBest[blitzKey(difficulty, continents)] : progress.bestPercent[bestKey(mode, difficulty, continents)]

  // Moonpie comments on whatever you just changed
  const [say, setSay] = useState(() => (initialMode === 'type-it' ? SETUP.typeIt : initialMode === 'blitz' ? SETUP.blitz : SETUP.start))
  const [sayMood, setSayMood] = useState<Mood>('thinking')
  const [reaction, setReaction] = useState(0)
  const comment = (line: string, mood: Mood = 'eyeroll') => {
    setSay(line)
    setSayMood(mood)
    setReaction((r) => r + 1)
  }

  const toggleContinent = (c: Continent) => {
    setContinents((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c]))
    comment(pick(SETUP.continent))
  }
  const chooseMode = (m: Mode) => {
    if (m === mode) return
    setMode(m)
    comment(SETUP.mode)
  }
  const chooseDifficulty = (d: Difficulty) => {
    setDifficulty(d)
    comment(d === 'hard' ? SETUP.hard : SETUP.difficulty, d === 'hard' ? 'smug' : 'eyeroll')
  }
  const chooseCount = (n: number) => {
    setCount(n)
    comment(SETUP.count)
  }

  const start = () => {
    const settings: GameSettings = { mode, continents, difficulty, count, timer: isBlitz ? 0 : timer }
    navigate({ name: 'play', settings, round: Date.now() })
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col lg:max-w-5xl">
      <TopBar title={MODE_INFO[mode].title} onBack={() => navigate({ name: 'home' })} />

      {/* Wide screens: what to play on the left, how to play it on the right, Play button inline */}
      <div className="flex flex-col gap-5 pb-4 lg:grid lg:grid-cols-2 lg:gap-x-10">
        <div className="lg:col-span-2">
          <Mascot mood={sayMood} size={80} mdSize={96} reactionKey={reaction} say={say} />
        </div>

        <div className="flex flex-col gap-5">
        <Section title="Game">
          <div className="grid grid-cols-2 gap-2">
            {MODES.map((m) => (
              <button key={m} className={`chip h-11 px-2 text-sm whitespace-nowrap ${m === 'blitz' ? 'col-span-2' : ''}`} aria-pressed={mode === m} onClick={() => chooseMode(m)}>
                <Icon name={MODE_INFO[m].icon} /> {MODE_INFO[m].title}
              </button>
            ))}
          </div>
        </Section>

        <Section title="Continents" note={continents.length ? `${continents.length} picked` : 'All of them'}>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
            <button className="chip col-span-2 h-11 text-sm md:col-span-3" aria-pressed={continents.length === 0} onClick={() => {
                setContinents([])
                comment(pick(SETUP.continent))
              }}>
              All continents
            </button>
            {CONTINENTS.map((c) => (
              <button key={c} className="chip h-11 px-2 text-sm whitespace-nowrap" aria-pressed={continents.includes(c)} onClick={() => toggleContinent(c)}>
                {c}
              </button>
            ))}
          </div>
        </Section>

        </div>

        <div className="flex flex-col gap-5">
        <Section title="Difficulty">
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Difficulty">
            {(Object.keys(DIFFICULTY_INFO) as Difficulty[]).map((d) => (
              <button
                key={d}
                role="radio"
                aria-checked={difficulty === d}
                onClick={() => chooseDifficulty(d)}
                className={`tile flex min-h-20 flex-col items-center justify-center gap-1 px-2 py-2 ${
                  difficulty === d ? 'is-selected' : ''
                }`}
              >
                <span className="display text-xl">{DIFFICULTY_INFO[d].label}</span>
                <span className={`text-xs font-bold whitespace-nowrap ${difficulty === d ? '' : 'text-muted'}`}>{poolSizes[d]} countries</span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm text-muted">
            {DIFFICULTY_INFO[difficulty].blurb}
            {difficulty !== 'hard' && ' · Pick Hard to include every country.'}
          </p>
        </Section>

        {!isBlitz && mode !== 'type-it' && (
          <Section title="Questions">
            <div className="grid grid-cols-4 gap-2">
              {COUNTS.map((n) => (
                <button key={n} className="chip h-11 px-2 text-sm whitespace-nowrap" aria-pressed={count === n} onClick={() => chooseCount(n)}>
                  {n === 0 ? `All ${pool.length}` : n}
                </button>
              ))}
            </div>
          </Section>
        )}

        {!isBlitz && (
          <Section title="Timer" note={mode === 'type-it' ? 'Per flag, as one clock' : 'Per question'}>
            <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label="Time per question">
              {TIMER_CHOICES.map((t) => (
                <button
                  key={t}
                  role="radio"
                  aria-checked={timer === t}
                  className="chip h-11 px-1 text-sm whitespace-nowrap"
                  onClick={() => {
                    setTimer(t)
                    comment(t === 0 ? 'No timer. Take all the time you need. I’ll be here. Aging.' : t <= 5 ? 'Five seconds? Bold. Let’s see how that ends.' : 'A timer. Finally, some stakes.', t && t <= 5 ? 'smug' : 'eyeroll')
                  }}
                >
                  {t === 0 ? 'Off' : `${t}s`}
                </button>
              ))}
            </div>
          </Section>
        )}

        {best !== undefined && (
          <p className="text-center font-bold text-muted">
            <Icon name="trophy" /> Your best here: {isBlitz ? `${best} points` : `${best}%`}
          </p>
        )}
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-10 mx-auto w-full max-w-md bg-bg/95 px-4 pt-6 backdrop-blur md:max-w-3xl md:px-8 pb-[max(env(safe-area-inset-bottom),16px)] lg:static lg:ml-auto lg:w-1/2 lg:max-w-none lg:bg-transparent lg:p-0 lg:pl-5 lg:backdrop-blur-none">
        <button onClick={start} className="btn btn-primary w-full text-2xl">
          <Icon name={isBlitz ? 'zap' : mode === 'type-it' ? 'keyboard' : 'play'} />
          {isBlitz ? 'Start Blitz' : mode === 'type-it' ? 'Start typing' : 'Play'}
        </button>
      </div>
      {/* Kept clear of the Play bar pinned to the bottom on phones */}
      <SiteFooter className="mt-4 pb-28 lg:pb-0" />
    </main>
  )
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="display text-xl">{title}</h2>
        {note && <span className="text-sm font-bold text-muted">{note}</span>}
      </div>
      {children}
    </section>
  )
}

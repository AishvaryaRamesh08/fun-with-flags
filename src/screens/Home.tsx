import type { Navigate } from '../App'
import { Icon } from '../components/Icon'
import { Mascot } from '../components/Mascot'
import { FIRST_VISIT, nextTitle, titleFor } from '../game/persona'
import { ALL_COUNTRIES } from '../game/engine'
import { MODE_INFO, type Mode } from '../game/types'
import { isMastered, reviewCodes, useProgress } from '../store/progress'

const QUIZ_MODES: Mode[] = ['flag-to-name', 'name-to-flag', 'type-it', 'capital']

export function Home({ navigate }: { navigate: Navigate }) {
  const progress = useProgress()
  const review = reviewCodes(progress).length
  const mastered = ALL_COUNTRIES.filter((c) => isMastered(progress.countries[c.code])).length
  const firstVisit = progress.gamesPlayed === 0
  const title = titleFor(mastered)
  const next = nextTitle(mastered)

  return (
    <main className="flex flex-1 flex-col gap-3 pb-2 md:grid md:grid-cols-2 md:content-start md:gap-x-8 md:gap-y-3">
      {/* Title and status buttons share one row */}
      <header className="flex items-center justify-between gap-3 md:col-span-2">
        <h1 className="display min-w-0 text-[2.15rem] whitespace-nowrap md:text-4xl">Fun with Flags</h1>
        <div className="flex shrink-0 items-center gap-2">
          {progress.dayStreak.count > 0 && (
            <span className="chip px-3" title="Days in a row">
              <Icon name="fire" /> {progress.dayStreak.count}
            </span>
          )}
          <button onClick={() => navigate({ name: 'stats' })} className="icon-btn" aria-label="Stats and settings">
            <Icon name="stats" label="Stats and settings" />
          </button>
        </div>
      </header>

      {/* Left on wider screens: Moonpie and your title */}
      <div className="flex flex-col gap-3 md:gap-4 md:justify-center">
      <Mascot mood="wave" size={120} mdSize={180} say={firstVisit ? FIRST_VISIT : undefined} />

      <section className="card p-4">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <p className="display text-2xl text-accent" title="Your title">{title.name}</p>
          <span className="shrink-0 font-extrabold text-muted">
            {mastered} / {ALL_COUNTRIES.length} mastered
          </span>
        </div>
        <div className="bar">
          <div style={{ width: `${(mastered / ALL_COUNTRIES.length) * 100}%` }} />
        </div>
        {next && (
          <p className="mt-2 text-xs text-muted">
            {next.at - mastered} more to become <span className="font-bold text-fg">{next.name}</span>
          </p>
        )}
      </section>
      </div>

      {/* Right on wider screens: the games */}
      <div className="flex flex-col gap-3">
      <button onClick={() => navigate({ name: 'setup', mode: 'blitz' })} className="btn btn-primary min-h-16 w-full text-2xl">
        <Icon name="zap" /> 60-second Blitz
      </button>

      <section aria-label="Quiz modes" className="grid grid-cols-2 gap-3">
        {QUIZ_MODES.map((mode) => (
          <button
            key={mode}
            onClick={() => navigate({ name: 'setup', mode })}
            className="tile flex min-h-32 flex-col items-center justify-center gap-1 p-3 text-center"
          >
            <Icon name={MODE_INFO[mode].icon} className="text-3xl text-accent" />
            <span className="display text-lg leading-tight">{MODE_INFO[mode].title}</span>
            <span className="line-clamp-2 text-sm leading-tight text-muted">{MODE_INFO[mode].blurb}</span>
          </button>
        ))}
      </section>

      <section className="grid grid-cols-2 gap-3">
        <button onClick={() => navigate({ name: 'flashcards' })} className="btn btn-ghost">
          <Icon name="card" /> Flashcards
        </button>
        <button
          onClick={() => navigate({ name: 'flashcards', reviewOnly: true })}
          className="btn btn-ghost relative disabled:opacity-40"
          disabled={review === 0}
        >
          <Icon name="review" /> Review
          {review > 0 && (
            <span className="absolute -top-2 -right-2 grid h-7 min-w-7 place-items-center rounded-full bg-accent px-1.5 font-cond text-sm text-on-accent">
              {review}
            </span>
          )}
        </button>
      </section>
      </div>

      <p className="mt-auto text-center text-xs text-muted md:col-span-2 md:mt-0">No ads. No login. Your progress stays on this device.</p>
    </main>
  )
}

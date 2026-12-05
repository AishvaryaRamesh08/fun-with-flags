import type { Navigate } from '../App'
import { DeveloperButton, SiteFooter } from '../components/DeveloperCard'
import { Icon } from '../components/Icon'
import { Mascot } from '../components/Mascot'
import { FIRST_VISIT, nextTitle, titleFor } from '../game/persona'
import { ALL_COUNTRIES } from '../game/engine'
import { MODE_INFO, type Mode } from '../game/types'
import { isMastered, reviewCodes, useProgress } from '../store/progress'

const QUIZ_MODES: Mode[] = ['flag-to-name', 'name-to-flag', 'type-it', 'capital']
const ROW_BTN = 'flex-col gap-0.5 px-1 text-xs md:flex-row md:gap-2 md:px-3 md:text-[17px] [&>span:first-child]:text-lg md:[&>span:first-child]:text-base'
const FEATURE_BTN = 'min-h-[4.5rem] justify-start gap-3 px-3 md:min-h-[clamp(4.5rem,10vh,6rem)] md:justify-center md:gap-4 md:short:min-h-[4.5rem]'

export function Home({ navigate }: { navigate: Navigate }) {
  const progress = useProgress()
  const review = reviewCodes(progress).length
  const mastered = ALL_COUNTRIES.filter((c) => isMastered(progress.countries[c.code])).length
  const firstVisit = progress.gamesPlayed === 0
  const title = titleFor(mastered)
  const next = nextTitle(mastered)

  return (
    // Fills the screen: title on top, Moonpie and your progress in the middle, the games along the bottom
    <main className="relative flex flex-1 flex-col gap-3 md:justify-between md:gap-6 md:short:gap-3">
      <header className="flex items-center justify-between gap-3 md:justify-center md:pt-1">
        <h1 className="display min-w-0 text-[2.15rem] whitespace-nowrap md:text-5xl md:short:text-4xl">Fun with Flags</h1>
        <div className="flex shrink-0 items-center gap-2 md:absolute md:top-0 md:right-0">
          {progress.dayStreak.count > 0 && (
            <span className="chip hidden px-3 md:inline-flex" title="Days in a row">
              <Icon name="fire" /> {progress.dayStreak.count}
            </span>
          )}
          <button onClick={() => navigate({ name: 'stats' })} className="icon-btn" aria-label="Stats and settings">
            <Icon name="stats" label="Stats and settings" />
          </button>
          <DeveloperButton />
        </div>
      </header>

      {/* Moonpie beside your title and the main call to action; takes up the spare height on wide screens */}
      {/* Side by side on landscape screens, stacked on portrait tablets; Moonpie grows with the screen height */}
      <section className="flex flex-col gap-3 md:items-center md:justify-center md:gap-6 md:landscape:flex-row md:landscape:gap-12">
        <div className="w-full md:max-w-2xl md:landscape:w-1/2">
          <Mascot mood="wave" size={108} mdSize="clamp(170px, min(42vh, 34vw), 440px)" say={firstVisit ? FIRST_VISIT : undefined} />
        </div>
        <div className="flex w-full flex-col gap-3 md:max-w-xl md:gap-4 md:short:gap-3 md:landscape:w-5/12 md:landscape:max-w-lg">
          <div className="card p-4 md:p-6 md:short:p-4">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <p className="display text-2xl text-accent md:text-3xl lg:text-4xl md:short:text-2xl" title="Your title">{title.name}</p>
              <span className="shrink-0 font-extrabold text-muted">
                {mastered} / {ALL_COUNTRIES.length} mastered
              </span>
            </div>
            <div className="bar">
              <div style={{ width: `${(mastered / ALL_COUNTRIES.length) * 100}%` }} />
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2 text-xs text-muted">
              {next && (
                <p>
                  {next.at - mastered} more to become <span className="font-bold text-fg">{next.name}</span>
                </p>
              )}
              {/* On phones the day streak lives here, to keep the top bar to one line */}
              {progress.dayStreak.count > 0 && (
                <span className="shrink-0 font-bold md:hidden" title="Days in a row">
                  <Icon name="fire" className="text-accent" /> {progress.dayStreak.count}-day streak
                </span>
              )}
            </div>
          </div>
          {/* The two headline features, side by side */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => navigate({ name: 'setup', mode: 'blitz' })}
              className={`btn btn-primary ${FEATURE_BTN}`}
            >
              <Icon name="zap" className="text-3xl md:text-4xl" />
              <span className="min-w-0 text-left">
                <span className="block text-xl md:text-2xl">Blitz</span>
                <span className="block text-xs leading-tight font-bold tracking-normal whitespace-normal normal-case opacity-90">60 seconds, go</span>
              </span>
            </button>
            <button onClick={() => navigate({ name: 'globe' })} className={`btn globe-btn ${FEATURE_BTN}`}>
              <span className="mini-earth h-10 w-10 shrink-0 rounded-full md:h-12 md:w-12" aria-hidden />
              <span className="min-w-0 text-left">
                <span className="block text-xl md:text-2xl">Globe</span>
                <span className="block text-xs leading-tight font-bold tracking-normal whitespace-normal normal-case opacity-85">Explore, find, name</span>
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* The games, along the bottom */}
      <div className="flex flex-col gap-3">
        <section aria-label="Quiz modes" className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {QUIZ_MODES.map((mode) => (
            <button
              key={mode}
              onClick={() => navigate({ name: 'setup', mode })}
              className="tile flex min-h-28 flex-col items-center justify-center gap-1 p-3 text-center md:min-h-[clamp(8rem,18vh,13rem)] md:gap-2 md:short:min-h-24 md:short:gap-1"
            >
              <Icon name={MODE_INFO[mode].icon} className="text-3xl text-accent lg:text-4xl md:short:text-3xl" />
              <span className="display text-lg leading-tight lg:text-xl md:short:text-lg">{MODE_INFO[mode].title}</span>
              <span className="line-clamp-2 text-sm leading-tight text-muted md:short:hidden">{MODE_INFO[mode].blurb}</span>
            </button>
          ))}
        </section>

        {/* Phones: icon over label so three fit in a row */}
        <section className="grid grid-cols-3 gap-3">
          <button onClick={() => navigate({ name: 'online' })} className={`btn btn-ghost ${ROW_BTN}`}>
            <Icon name="users" /> Play online
          </button>
          <button onClick={() => navigate({ name: 'flashcards' })} className={`btn btn-ghost ${ROW_BTN}`}>
            <Icon name="card" /> Flashcards
          </button>
          <button
            onClick={() => navigate({ name: 'flashcards', reviewOnly: true })}
            className={`btn btn-ghost relative disabled:opacity-40 ${ROW_BTN}`}
            disabled={review === 0}
          >
            <Icon name="review" /> Review
            {review > 0 && (
              <span className="absolute -top-2 -right-2 grid h-7 min-w-7 place-items-center rounded-full bg-accent px-1.5 text-sm text-on-accent">
                {review}
              </span>
            )}
          </button>
        </section>
      </div>

      <SiteFooter />
    </main>
  )
}

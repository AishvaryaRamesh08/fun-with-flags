import { useEffect, useState } from 'react'
import type { Navigate } from '../App'
import { Confetti } from '../components/Confetti'
import { DeveloperButton } from '../components/DeveloperCard'
import { Flag } from '../components/Flag'
import { SiteFooter } from '../components/DeveloperCard'
import { Icon } from '../components/Icon'
import { Mascot } from '../components/Mascot'
import { RESULT_MOOD, reportCard, resultLine, resultTier, titleFor } from '../game/persona'
import { ALL_COUNTRIES } from '../game/engine'
import { ackTitle, getProgress, isMastered } from '../store/progress'
import { DIFFICULTY_INFO, MODE_INFO } from '../game/types'
import type { GameResult } from './Play'

export function Results({ result, navigate }: { result: GameResult; navigate: Navigate }) {
  const { settings, score, correct, answered, total, bestStreak, missed, newBest } = result
  const blitz = settings.mode === 'blitz'
  const pct = Math.round((correct / Math.max(blitz ? answered : total, 1)) * 100)
  // The verdict and his face always match: eye-roll at a perfect score ("too easy"), smug, eye-roll, face-palm
  const tier = resultTier(answered > 0 ? pct : 0)
  const mood = RESULT_MOOD[tier]
  // Chosen once for this results screen (he never praises, even a perfect score)
  const [message] = useState(() => resultLine(tier, blitz))
  const [card] = useState(() => reportCard({ pct: answered > 0 ? pct : 0, correct, total: blitz ? answered : total, bestStreak, missed }))
  // A new title earned this round: Moonpie announces it (once) instead of his usual verdict
  const [newTitle] = useState(() => {
    const p = getProgress()
    const t = titleFor(ALL_COUNTRIES.filter((c) => isMastered(p.countries[c.code])).length)
    return t.at > (p.titleAt ?? 0) ? t : null
  })
  useEffect(() => {
    if (newTitle) ackTitle(newTitle.at)
  }, [newTitle])
  const [shared, setShared] = useState<'idle' | 'copied'>('idle')
  const share = async () => {
    const text = `Fun with Flags report card: ${card.grade} (${correct}/${blitz ? answered : total}). Moonpie says: “${card.note}”`
    const url = 'https://aishvaryaramesh08.github.io/fun-with-flags/'
    try {
      if (navigator.share) await navigator.share({ title: 'Fun with Flags', text, url })
      else {
        await navigator.clipboard.writeText(`${text} ${url}`)
        setShared('copied')
      }
    } catch {
      /* share sheet dismissed */
    }
  }
  const rows = settings.mode === 'type-it' ? card.rows.filter((r) => r.label !== 'Best streak') : card.rows

  return (
    <>
    {/* Confetti falls behind the page content */}
    {(pct >= 70 || (newBest && pct >= 40)) && <Confetti />}
    <main className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 pb-4">
      <div className="relative pt-2">
        <div className="absolute top-0 right-0 z-10">
          <DeveloperButton />
        </div>
        <Mascot mood={newTitle ? 'eyeroll' : mood} size={180} mdSize={240} say={newTitle ? newTitle.roast : message} />
      </div>

      {newTitle && (
        <section className="card pop-in border-accent p-4 text-center" aria-live="polite">
          <p className="display text-2xl leading-tight">
            You’re now <span className="text-accent">{newTitle.name}</span>
          </p>
        </section>
      )}

      <section className="card p-5 text-center">
        {blitz ? (
          <>
            <p className="display my-1 text-7xl text-accent">{score}</p>
            <p className="font-bold">points · {correct} of {answered} right</p>
          </>
        ) : (
          <>
            <p className="display my-1 text-7xl text-accent">
              {correct}/{total}
            </p>
            <p className="font-bold">{pct}% correct</p>
          </>
        )}
        <p className="mt-1 text-sm text-muted">
          {MODE_INFO[settings.mode].title} · {DIFFICULTY_INFO[settings.difficulty].label}
        </p>
        <div className="mt-3 flex justify-center gap-2">
          {settings.mode !== 'type-it' && <span className="chip"><Icon name="fire" /> Best streak {bestStreak}</span>}
          {newBest && <span className="chip pop-in" aria-pressed="true"><Icon name="trophy" /> New best</span>}
        </div>
      </section>

      <section className="card p-4" aria-label="Moonpie’s report card">
        <div className="mb-3 flex items-center gap-4">
          <span className="display grid h-16 w-16 shrink-0 place-items-center rounded-full border-4 border-accent text-3xl text-accent" aria-label={`Grade ${card.grade}`}>
            {card.grade}
          </span>
          <div className="min-w-0">
            <h2 className="display text-xl">Report card</h2>
            <p className="text-sm leading-snug text-muted">{card.note}</p>
          </div>
        </div>
        <dl className="flex flex-col">
          {rows.map((r) => (
            <div key={r.label} className="grid grid-cols-[6.5rem_3rem_1fr] items-baseline gap-2 border-t border-line py-2 text-sm">
              <dt className="font-extrabold">{r.label}</dt>
              <dd className="font-bold tabular-nums text-accent">{r.mark}</dd>
              <dd className="min-w-0 text-muted">{r.note}</dd>
            </div>
          ))}
        </dl>
        <button className="chip mt-2 text-sm" onClick={share}>
          <Icon name="share" /> {shared === 'copied' ? 'Copied' : 'Share report card'}
        </button>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <button className="btn btn-primary" onClick={() => navigate({ name: 'play', settings, round: Date.now() })}>
          <Icon name="restart" /> Play again
        </button>
        <button className="btn btn-ghost" onClick={() => navigate({ name: 'home' })}>
          <Icon name="home" /> Home
        </button>
      </div>

      {missed.length > 0 && (
        <section className="card p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="display text-xl whitespace-nowrap">To remember ({missed.length})</h2>
            <button className="chip shrink-0 text-sm whitespace-nowrap" onClick={() => navigate({ name: 'flashcards', only: missed })}>
              <Icon name="card" /> Practise
            </button>
          </div>
          <ul className="flex flex-col gap-3 md:grid md:grid-cols-2 md:gap-x-6 md:[&>li:nth-child(2)]:border-t-0 md:[&>li:nth-child(2)]:pt-0">
            {missed.map((c) => (
              <li key={c.code} className="flex items-center gap-3 border-t border-line pt-3 first:border-t-0 first:pt-0">
                <div className="w-20 shrink-0">
                  <Flag country={c} revealName variant="thumb" />
                </div>
                <div className="min-w-0">
                  <p className="font-extrabold leading-tight">
                    {c.name} <span className="text-accent">· {c.capitals[0]}</span>
                  </p>
                  <p className="text-xs leading-snug text-muted"><Icon name="hint" className="text-accent" /> {c.hint}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <SiteFooter className="mt-2" />
    </main>
    </>
  )
}

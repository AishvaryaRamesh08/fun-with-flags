import { useEffect, useRef, useState } from 'react'
import { DEVELOPER } from '../data/developer'
import { BrandIcon } from './BrandIcon'
import { Icon } from './Icon'
import { Mascot } from './Mascot'
import { OPEN_DEVELOPER_CARD, openDeveloperCard } from './openDeveloperCard'


/** The GitHub button that opens the card (top bars) */
export function DeveloperButton() {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation() // in a game, this must not also count as "tap to continue"
        openDeveloperCard()
      }}
      className="icon-btn" aria-label="Meet the developer" title="Meet the developer">
      <BrandIcon name="github" />
    </button>
  )
}

const LINKS = [
  { href: DEVELOPER.portfolio, label: 'Portfolio', detail: 'aishvaryaramesh08.github.io', icon: <Icon name="globe" /> },
  { href: DEVELOPER.linkedin, label: 'LinkedIn', detail: 'in/aishvarya-ramesh', icon: <BrandIcon name="linkedin" /> },
  { href: DEVELOPER.repo, label: 'This project on GitHub', detail: 'Source code, issues and fixes', icon: <BrandIcon name="github" /> },
  { href: DEVELOPER.github, label: 'More projects', detail: 'All my repositories on GitHub', icon: <Icon name="code" /> },
]

/** Mounted once in App; a modal dialog (Esc, the close button or a tap outside closes it) */
export function DeveloperCard() {
  const ref = useRef<HTMLDialogElement>(null)
  // Contents exist only while open (so a closed card leaves nothing in the page)
  const [isOpen, setIsOpen] = useState(false)
  useEffect(() => {
    const open = () => {
      setIsOpen(true)
      ref.current?.showModal()
    }
    window.addEventListener(OPEN_DEVELOPER_CARD, open)
    return () => window.removeEventListener(OPEN_DEVELOPER_CARD, open)
  }, [])
  const close = () => ref.current?.close()

  return (
    <dialog
      ref={ref}
      aria-labelledby="dev-card-title"
      className="dev-card m-auto w-[min(26rem,calc(100vw-2rem))] rounded-[var(--radius-ui)] border-2 border-line bg-surface p-0 text-fg"
      // A tap on the dimmed backdrop (outside the card) closes it
      onClick={(e) => e.target === e.currentTarget && close()}
      onClose={() => setIsOpen(false)}
    >
      {isOpen && (
      <div className="relative flex flex-col gap-4 p-5">
        <button type="button" onClick={close} className="icon-btn absolute top-3 right-3" aria-label="Close">
          <Icon name="close" />
        </button>
        <h2 id="dev-card-title" className="display pr-12 text-2xl">
          Meet the developer
        </h2>
        <div>
          <p className="display text-2xl text-accent">{DEVELOPER.name}</p>
          <p className="mt-1 text-sm text-muted">{DEVELOPER.about}</p>
        </div>
        <ul className="flex flex-col gap-2">
          {LINKS.map((l) => (
            <li key={l.href}>
              <a href={l.href} target="_blank" rel="noopener" className="tile flex items-center gap-3 px-4 py-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent-dim text-xl text-accent">{l.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-extrabold">{l.label}</span>
                  <span className="block truncate text-sm text-muted">{l.detail}</span>
                </span>
                <Icon name="external" className="text-muted" />
              </a>
            </li>
          ))}
        </ul>
        <div className="border-t-2 border-line pt-3">
          <Mascot mood="smug" size={64} pokeable={false} say="My creator. I’d have built it faster, but I don’t have hands." />
        </div>
      </div>
      )}
    </dialog>
  )
}

/** Site footer: credit (opens the card) and direct links */
export function SiteFooter({ className = '' }: { className?: string }) {
  return (
    <footer className={`flex flex-col items-center gap-0.5 text-center text-xs text-muted md:flex-row md:flex-wrap md:justify-center md:gap-x-2 ${className}`}>
      <span className="flex items-center gap-2">
        <span>
          Developed by{' '}
          <button type="button" onClick={openDeveloperCard} className="font-extrabold text-accent underline underline-offset-2">
            {DEVELOPER.name}
          </button>
        </span>
        <a href={DEVELOPER.portfolio} target="_blank" rel="noopener" aria-label="Portfolio" title="Portfolio" className="grid h-5 w-5 place-items-center rounded-full text-sm hover:text-accent">
          <Icon name="globe" />
        </a>
        <a href={DEVELOPER.linkedin} target="_blank" rel="noopener" aria-label="LinkedIn" title="LinkedIn" className="grid h-5 w-5 place-items-center rounded-full text-sm hover:text-accent">
          <BrandIcon name="linkedin" />
        </a>
        <a href={DEVELOPER.repo} target="_blank" rel="noopener" aria-label="This project on GitHub" title="This project on GitHub" className="grid h-5 w-5 place-items-center rounded-full text-sm hover:text-accent">
          <BrandIcon name="github" />
        </a>
      </span>
      <span aria-hidden className="hidden md:inline">·</span>
      <span>No ads. No login. Your progress stays on this device.</span>
    </footer>
  )
}

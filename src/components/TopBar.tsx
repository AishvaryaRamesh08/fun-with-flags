import type { ReactNode } from 'react'
import { DeveloperButton } from './DeveloperCard'
import { Icon } from './Icon'

/** Screen header: back button + title */
export function TopBar({ title, onBack, right }: { title?: ReactNode; onBack: () => void; right?: ReactNode }) {
  const text = typeof title === 'string' ? stripEmoji(title) : null
  const size = text && text.length > 14 ? 'text-2xl' : 'text-[1.7rem]'
  return (
    <header className="mb-4 flex min-h-12 items-center gap-3">
      <button onClick={onBack} className="icon-btn">
        <Icon name="back" label="Back" />
      </button>
      <h1 className={`display min-w-0 flex-1 truncate ${size}`}>
        {text ?? title}
      </h1>
      {right}
      <DeveloperButton />
    </header>
  )
}

/** Titles are plain text: drop a leading emoji like "🃏 " */
const stripEmoji = (t: string) => t.replace(/^(\p{Extended_Pictographic}|\p{Emoji_Presentation})\uFE0F?\s*/u, '')

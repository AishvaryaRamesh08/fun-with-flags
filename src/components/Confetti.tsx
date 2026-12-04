import { useState } from 'react'

/** Theme accent plus the other theme colours and a sunny yellow */
const COLORS = ['var(--color-accent)', '#1c8fdc', '#e24b8b', '#ffc531', 'var(--color-accent)', '#ff8c3a']
/** Paper strips and dots */
const SHAPES = ['strip', 'dot', 'strip', 'square'] as const

/** Paper confetti that falls once. Remount (change `key`) to replay. */
export function Confetti({ count = 36 }: { count?: number }) {
  // Random layout chosen once per mount
  const [pieces] = useState(() =>
    Array.from({ length: count }, (_, i) => ({
      id: i,
      shape: SHAPES[i % SHAPES.length],
      color: COLORS[i % COLORS.length],
      left: Math.random() * 100,
      delay: Math.random() * 0.6,
      duration: 1.8 + Math.random() * 1.4,
      size: 8 + Math.random() * 8,
      tilt: Math.random() * 360,
    })),
  )
  if (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches) return null
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden>
      {pieces.map((p) => (
        <span
          key={p.id}
          className="confetti-piece absolute -top-10 block"
          style={{
            left: `${p.left}%`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            width: p.shape === 'strip' ? p.size * 0.6 : p.size,
            height: p.shape === 'strip' ? p.size * 1.6 : p.size,
            borderRadius: p.shape === 'dot' ? '50%' : 3,
            background: p.color,
            rotate: `${p.tilt}deg`,
          }}
        />
      ))}
    </div>
  )
}

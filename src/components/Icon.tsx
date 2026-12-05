// Rounded line icons from Lucide (ISC, lucide.dev).
// They draw in currentColor, so they always match the active theme.
import type { CSSProperties } from 'react'
import i_back from 'lucide-static/icons/arrow-left.svg?raw'
import i_close from 'lucide-static/icons/x.svg?raw'
import i_check from 'lucide-static/icons/check.svg?raw'
import i_hint from 'lucide-static/icons/lightbulb.svg?raw'
import i_fact from 'lucide-static/icons/info.svg?raw'
import i_sort from 'lucide-static/icons/arrow-down-a-z.svg?raw'
import i_shuffle from 'lucide-static/icons/shuffle.svg?raw'
import i_restart from 'lucide-static/icons/rotate-ccw.svg?raw'
import i_finish from 'lucide-static/icons/flag.svg?raw'
import i_card from 'lucide-static/icons/layers.svg?raw'
import i_review from 'lucide-static/icons/repeat.svg?raw'
import i_grid from 'lucide-static/icons/layout-grid.svg?raw'
import i_earth from 'lucide-static/icons/earth.svg?raw'
import i_star from 'lucide-static/icons/star.svg?raw'
import i_down from 'lucide-static/icons/thumbs-down.svg?raw'
import i_up from 'lucide-static/icons/thumbs-up.svg?raw'
import i_prev from 'lucide-static/icons/chevron-left.svg?raw'
import i_next from 'lucide-static/icons/chevron-right.svg?raw'
import i_fire from 'lucide-static/icons/flame.svg?raw'
import i_stats from 'lucide-static/icons/chart-column.svg?raw'
import i_zap from 'lucide-static/icons/zap.svg?raw'
import i_trophy from 'lucide-static/icons/trophy.svg?raw'
import i_home from 'lucide-static/icons/house.svg?raw'
import i_settings from 'lucide-static/icons/sliders-horizontal.svg?raw'
import i_sound from 'lucide-static/icons/volume-2.svg?raw'
import i_vibrate from 'lucide-static/icons/vibrate.svg?raw'
import i_trash from 'lucide-static/icons/trash-2.svg?raw'
import i_globe from 'lucide-static/icons/globe.svg?raw'
import i_external from 'lucide-static/icons/external-link.svg?raw'
import i_plus from 'lucide-static/icons/plus.svg?raw'
import i_minus from 'lucide-static/icons/minus.svg?raw'
import i_locate from 'lucide-static/icons/locate-fixed.svg?raw'
import i_sun from 'lucide-static/icons/sun.svg?raw'
import i_moon from 'lucide-static/icons/moon.svg?raw'
import i_cloud from 'lucide-static/icons/cloud.svg?raw'
import i_users from 'lucide-static/icons/users.svg?raw'
import i_timer from 'lucide-static/icons/timer.svg?raw'
import i_share from 'lucide-static/icons/share.svg?raw'
import i_flag from 'lucide-static/icons/flag.svg?raw'
import i_search from 'lucide-static/icons/search.svg?raw'
import i_keyboard from 'lucide-static/icons/keyboard.svg?raw'
import i_capital from 'lucide-static/icons/landmark.svg?raw'
import i_play from 'lucide-static/icons/play.svg?raw'
import i_eye from 'lucide-static/icons/eye-off.svg?raw'

const ICONS = {
  back: i_back,
  close: i_close,
  check: i_check,
  hint: i_hint,
  fact: i_fact,
  sort: i_sort,
  shuffle: i_shuffle,
  restart: i_restart,
  finish: i_finish,
  card: i_card,
  review: i_review,
  grid: i_grid,
  earth: i_earth,
  star: i_star,
  share: i_share,
  timer: i_timer,
  users: i_users,
  plus: i_plus,
  minus: i_minus,
  locate: i_locate,
  sun: i_sun,
  moon: i_moon,
  cloud: i_cloud,
  globe: i_globe,
  external: i_external,
  down: i_down,
  up: i_up,
  prev: i_prev,
  next: i_next,
  fire: i_fire,
  stats: i_stats,
  zap: i_zap,
  trophy: i_trophy,
  home: i_home,
  settings: i_settings,
  sound: i_sound,
  vibrate: i_vibrate,
  trash: i_trash,
  flag: i_flag,
  search: i_search,
  keyboard: i_keyboard,
  capital: i_capital,
  play: i_play,
  eye: i_eye,
} as const

export type IconName = keyof typeof ICONS

interface Props {
  name: IconName
  /** Give a label only when the icon is the sole content of a button; otherwise it's decorative */
  label?: string
  className?: string
  style?: CSSProperties
}

/** A small line icon, sized to the surrounding text (1.1em) */
export function Icon({ name, label, className = '', style }: Props) {
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`inline-block h-[1.1em] w-[1.1em] shrink-0 align-[-0.15em] [&>svg]:h-full [&>svg]:w-full ${className}`}
      style={style}
      dangerouslySetInnerHTML={{ __html: ICONS[name].replace(/<!--.*?-->/, '') }}
    />
  )
}

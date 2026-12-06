import GlobeGL, { type GlobeInstance } from 'globe.gl'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Mesh, ShaderMaterial } from 'three'
import type { Navigate } from '../App'
import { DeveloperButton } from '../components/DeveloperCard'
import { Flag } from '../components/Flag'
import { feedback } from '../components/feedback'
import { Icon } from '../components/Icon'
import { Mascot, type Mood } from '../components/Mascot'
import { CONTINENTS, type Continent, type Country } from '../data/types'
import { ALL_COUNTRIES, countryByCode } from '../game/engine'
import { matchCountry } from '../game/match'
import { GLOBE, cityGuessLine, pick, rightLine, timeoutLine, wrongLine } from '../game/persona'
import { TIMER_CHOICES } from '../game/types'
import { createBorders, type BorderLayer } from '../globe/borders'
import { TERRITORIES, inSentence, territoryFor, type Territory } from '../globe/territories'
import { createClouds, createEarthMaterial, createStars, loadTexture, subsolarPoint } from '../globe/earth'
import {
  CITIES,
  DETAILS,
  LEVEL_LABEL,
  ROUND_LENGTH,
  centre,
  cityPoints,
  cityRound,
  countryRound,
  kmBetween,
  loadShapes,
  nameOptions,
  viewAltitude,
  type CountryShape,
  type GlobeCity,
  type GlobeLevel,
} from '../globe/data'
import { answerPauseMs, getProgress, recordGlobeScore } from '../store/progress'

/**
 * The Globe: a realistic, political 3D Earth.
 * Explore: tap a country (or search) to fly there and read about it.
 * Find it: we name a country or a city, you find it on the globe.
 * Name it: a country lights up, you name it.
 */

type GlobeMode = 'explore' | 'find' | 'name'
type FindWhat = 'countries' | 'cities'
type LatLng = { lat: number; lng: number }

type Question = { kind: 'country'; country: Country; options?: Country[] } | { kind: 'city'; city: GlobeCity }
interface Outcome {
  correct: boolean
  /** Find a country: what you tapped (null = sea or land that isn't one of the 195) */
  chosen?: string | null
  /** Find a city: where you tapped, how far off, points */
  guess?: LatLng
  km?: number
  points?: number
  skipped?: boolean
  timedOut?: boolean
}
interface Game {
  questions: Question[]
  index: number
  outcome: Outcome | null
  correct: number
  points: number
  done: boolean
  newBest?: boolean
}

const MODES: { id: GlobeMode; label: string }[] = [
  { id: 'explore', label: 'Explore' },
  { id: 'find', label: 'Find it' },
  { id: 'name', label: 'Name it' },
]
const START_VIEW = { lat: 22, lng: 12, altitude: 2.4 }

/** The theme's accent as rgba, for colouring countries on the globe */
function accentRgba(alpha: number) {
  const hex = getComputedStyle(document.documentElement).getPropertyValue('--color-accent').trim() || '#ee6a12'
  const n = parseInt(hex.replace('#', ''), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}
const GREEN = (a: number) => `rgba(35, 190, 85, ${a})`
const RED = (a: number) => `rgba(235, 72, 77, ${a})`
const isPhone = () => window.matchMedia('(max-width: 767px)').matches

export default function GlobeScreen({ navigate }: { navigate: Navigate }) {
  const host = useRef<HTMLDivElement>(null)
  const globe = useRef<GlobeInstance | null>(null)
  const earth = useRef<ShaderMaterial | null>(null)
  const clouds = useRef<Mesh | null>(null)
  const lines = useRef<BorderLayer | null>(null)
  /** Middle of each non-country shape (for flying to a territory found by search) */
  const territoryCentres = useRef(new Map<string, LatLng>())
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)

  const [mode, setMode] = useState<GlobeMode>('explore')
  const [selected, setSelected] = useState<string | null>(null)
  /** Explore: a piece of land that isn't one of the 195 (Natural Earth shape name), e.g. Greenland */
  const [territory, setTerritory] = useState<string | null>(null)
  /** A country code, or "t:" + shape name for other land */
  const [hovered, setHovered] = useState<string | null>(null)
  const [realSun, setRealSun] = useState(false)
  const [showClouds, setShowClouds] = useState(true)

  // Game settings and state
  const [findWhat, setFindWhat] = useState<FindWhat>('countries')
  const [level, setLevel] = useState<GlobeLevel>('easy')
  const [continents, setContinents] = useState<Continent[]>([])
  /** Seconds per question (0 = no timer) */
  const [timer, setTimer] = useState(0)
  const [game, setGame] = useState<Game | null>(null)

  // Moonpie
  const [line, setLine] = useState<string>(() => pick(GLOBE.explore))
  const [mood, setMood] = useState<Mood>('wave')
  const [reaction, setReaction] = useState(0)
  const lineRef = useRef(line)
  const say = (text: string, m: Mood) => {
    lineRef.current = text
    setLine(text)
    setMood(m)
    setReaction((r) => r + 1)
  }

  const question = game && !game.done ? game.questions[game.index] : null
  const answered = !!game?.outcome

  // ------------------------------------------------------------ Build the globe once

  /** Read every frame: real sunlight (day and night) or daylight everywhere */
  const sunRef = useRef(realSun)

  useEffect(() => {
    const el = host.current
    if (!el) return
    let disposed = false
    const g = new GlobeGL(el, { rendererConfig: { antialias: true, alpha: false, powerPreference: 'high-performance' } })
    globe.current = g
    g.width(el.clientWidth).height(el.clientHeight)
    g.backgroundColor('#02040a')
    g.renderer().setPixelRatio(Math.min(window.devicePixelRatio, 2))
    g.showAtmosphere(true).atmosphereColor('#7fb8ff').atmosphereAltitude(0.17)
    g.pointOfView(START_VIEW, 0)
    const controls = g.controls()
    controls.autoRotate = true
    controls.autoRotateSpeed = 0.35
    controls.minDistance = g.getGlobeRadius() * 1.12
    controls.maxDistance = g.getGlobeRadius() * 7
    controls.addEventListener('start', () => (controls.autoRotate = false))
    g.scene().add(createStars())

    Promise.all([
      loadTexture('earth-day.webp'),
      loadTexture('earth-night.webp'),
      loadTexture('earth-height.webp'),
      loadTexture('earth-water.webp'),
      loadShapes(),
    ])
      .then(([day, night, height, water, shapes]) => {
        if (disposed) return
        const material = createEarthMaterial({ day, night, height, water })
        earth.current = material
        g.globeMaterial(material)
        for (const sh of shapes) if (!sh.properties.code && sh.properties.name) territoryCentres.current.set(sh.properties.name, shapeCentre(sh))
        g.polygonsData(shapes)
          .polygonGeoJsonGeometry('geometry')
          .polygonCapCurvatureResolution(4)
          .polygonsTransitionDuration(250)
          .polygonSideColor(() => 'rgba(0,0,0,0)')
        setReady(true)
        // Crisp borders and coastlines (drawn once each, fixed pixel width)
        createBorders((lat, lng, alt) => g.getCoords(lat, lng, alt), el.clientWidth, el.clientHeight).then((layer) => {
          if (disposed) return
          lines.current = layer
          g.scene().add(layer.group)
        })
        // Clouds are big: they fade in after the planet is up
        loadTexture('clouds.webp').then((t) => {
          if (disposed) return
          const mesh = createClouds(t, g.getGlobeRadius())
          clouds.current = mesh
          g.scene().add(mesh)
        })
      })
      .catch(() => !disposed && setFailed(true))

    // Keep the sun and clouds moving
    let frame = 0
    const tick = () => {
      frame = requestAnimationFrame(tick)
      const cam = g.camera().position
      const sun = sunRef.current
        ? (() => {
            const s = subsolarPoint()
            const p = g.getCoords(s.lat, s.lng, 0)
            return [p.x, p.y, p.z]
          })()
        : // Daylight everywhere: the sun sits just behind your shoulder
          [cam.x + cam.length() * 0.35, cam.y + cam.length() * 0.45, cam.z]
      const len = Math.hypot(sun[0], sun[1], sun[2]) || 1
      const dir = [sun[0] / len, sun[1] / len, sun[2] / len] as const
      earth.current?.uniforms.sunDir.value.set(...dir)
      lines.current?.setZoom(g.pointOfView().altitude)
      const cm = clouds.current
      if (cm) {
        ;(cm.material as ShaderMaterial).uniforms.sunDir.value.set(...dir)
        cm.rotation.y += 0.00006
      }
    }
    tick()

    const onResize = () => {
      g.width(el.clientWidth).height(el.clientHeight)
      lines.current?.setResolution(el.clientWidth, el.clientHeight)
    }
    window.addEventListener('resize', onResize)
    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', onResize)
      g.pauseAnimation()
      g.renderer().dispose()
      ;(g as unknown as { _destructor?: () => void })._destructor?.()
      el.innerHTML = ''
    }
  }, [])

  useEffect(() => {
    sunRef.current = realSun
  }, [realSun])
  useEffect(() => {
    if (clouds.current) clouds.current.visible = showClouds
  }, [showClouds, ready])

  // ------------------------------------------------------------ Camera

  const flyTo = useCallback((p: LatLng, altitude: number, ms = 1200) => {
    const g = globe.current
    if (!g) return
    g.controls().autoRotate = false
    // On phones the info sheet covers the bottom of the screen: aim a little lower so the place sits above it
    const lat = isPhone() && mode === 'explore' ? p.lat - altitude * 9 : p.lat
    g.pointOfView({ lat, lng: p.lng, altitude }, ms)
  }, [mode])

  // ------------------------------------------------------------ Clicks on the globe

  const handlePick = useCallback(
    (code: string | null, at: LatLng, shapeName?: string) => {
      if (mode === 'explore') {
        if (!code) {
          setSelected(null)
          // Land that belongs to another country (Greenland, Puerto Rico…) or isn't one of the 195
          const t = territoryFor(shapeName)
          setTerritory(t ? shapeName! : null)
          if (t) {
            flyTo(at, 1.1)
            const owner = t.of ? countryByCode(t.of)?.name : null
            say(owner ? `${t.name}: not a country of its own. It belongs to ${inSentence(owner)}. Pedantry matters.` : `${t.name}. ${t.note ?? ''}`.trim(), 'smug')
          }
          return
        }
        setTerritory(null)
        setSelected(code)
        const c = countryByCode(code)!
        flyTo(centre(c), viewAltitude(code))
        say(c.funFact, 'smug')
        return
      }
      if (mode !== 'find' || !game || game.done || game.outcome) return
      const q = game.questions[game.index]
      let outcome: Outcome
      if (q.kind === 'country') {
        const correct = code === q.country.code
        const chosen = code ? countryByCode(code) : undefined
        outcome = { correct, chosen: code }
        if (correct) say(rightLine(game.correct + 1, false, q.country), 'smug')
        else if (chosen) say(wrongLine({ answer: q.country, chosen, flagMode: false, wrongStreak: 1 }), 'facepalm')
        else {
          const t = territoryFor(shapeName)
          const owner = t?.of ? countryByCode(t.of)?.name : null
          say(
            t && owner ? `That’s ${t.name}, part of ${inSentence(owner)}. ${q.country.name} is over here.` : pick(GLOBE.missedLand).replace('{a}', q.country.name),
            'facepalm',
          )
        }
        flyTo(centre(q.country), Math.max(viewAltitude(q.country.code), 0.9), 1000)
      } else {
        const km = kmBetween(at, q.city)
        const points = cityPoints(km)
        outcome = { correct: km < 250, guess: at, km, points }
        say(cityGuessLine(q.city.name, km), km < 500 ? 'smug' : 'facepalm')
        flyTo({ lat: (at.lat + q.city.lat) / 2, lng: (at.lng + q.city.lng) / 2 }, Math.min(2.6, 0.6 + km / 3500), 1000)
      }
      if (outcome.correct) feedback.correct()
      else feedback.wrong()
      setGame({
        ...game,
        outcome,
        correct: game.correct + (outcome.correct ? 1 : 0),
        points: game.points + (outcome.points ?? (outcome.correct ? 100 : 0)),
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode, game, flyTo],
  )
  const pickRef = useRef(handlePick)
  useEffect(() => {
    pickRef.current = handlePick
  })

  useEffect(() => {
    const g = globe.current
    if (!g || !ready) return
    g.onPolygonClick((poly, _e, at) => {
      const { code, name } = (poly as CountryShape).properties
      pickRef.current(code ?? null, at, code ? undefined : name)
    })
    g.onGlobeClick((at) => pickRef.current(null, at))
    g.onPolygonHover((poly) => {
      const props = (poly as CountryShape | null)?.properties
      setHovered(props ? (props.code ?? `t:${props.name}`) : null)
    })
  }, [ready])

  // ------------------------------------------------------------ How countries look

  const targetCode = question?.kind === 'country' ? question.country.code : null
  useEffect(() => {
    const g = globe.current
    if (!g || !ready) return
    const chosen = game?.outcome?.chosen ?? null
    const showTarget = mode === 'name' || (mode === 'find' && answered)
    const cap = (d: object) => {
      const { code, name } = (d as CountryShape).properties
      if (!code) {
        // Territories light up while exploring, like countries
        if (mode === 'explore' && name === territory) return accentRgba(0.42)
        if (mode === 'explore' && hovered === `t:${name}`) return 'rgba(255,255,255,0.18)'
        return 'rgba(0,0,0,0)'
      }
      if (showTarget && code === targetCode) return mode === 'name' && !answered ? accentRgba(0.6) : GREEN(0.55)
      if (answered && code === chosen && chosen !== targetCode) return RED(0.5)
      if (mode === 'explore' && code === selected) return accentRgba(0.5)
      if (code === hovered && (mode === 'explore' || (mode === 'find' && !answered))) return 'rgba(255,255,255,0.2)'
      return 'rgba(0,0,0,0)'
    }
    g.polygonCapColor(cap)
      // Every shape sits at the same height, just under the border lines, so highlighted countries keep their outline
      .polygonAltitude(0.003)
      .polygonStrokeColor(() => false) // outlines come from the border layer instead
      .polygonLabel((d: object) => {
        // Names only while exploring: in the games they would give the answer away
        const { code, name } = (d as CountryShape).properties
        if (mode !== 'explore') return ''
        if (!code) {
          const t = territoryFor(name)
          if (!t) return ''
          const owner = t.of ? countryByCode(t.of)?.name : null
          return `<div class="globe-tip">${t.name}${owner ? ` <span style="opacity:.7">(${owner})</span>` : ''}</div>`
        }
        return `<div class="globe-tip">${countryByCode(code)?.name ?? ''}</div>`
      })
  }, [ready, mode, selected, territory, hovered, targetCode, answered, game?.outcome, game?.outcome?.chosen])

  // Tiny countries (tap targets), capital and city pins, your guess and the answer in the city game
  const pins = useMemo(() => {
    type Pin = { lat: number; lng: number; kind: 'tiny' | 'capital' | 'city' | 'guess' | 'answer'; code?: string; label?: string }
    const list: Pin[] = []
    const hideTiny = mode === 'find' && question?.kind === 'city'
    if (!hideTiny)
      for (const c of ALL_COUNTRIES) {
        const m = DETAILS[c.code]?.marker
        if (m) list.push({ lat: m[0], lng: m[1], kind: 'tiny', code: c.code, label: c.name })
      }
    if (mode === 'explore' && selected) {
      const c = countryByCode(selected)!
      const capital = c.capitals[0]
      const cap = DETAILS[selected]?.largestCity
      const capCity = cityByName(selected, capital)
      if (capCity) list.push({ lat: capCity.lat, lng: capCity.lng, kind: 'capital', label: capital })
      if (cap && cap.name !== capital) list.push({ lat: cap.lat, lng: cap.lng, kind: 'city', label: cap.name })
    }
    if (mode === 'find' && question?.kind === 'city' && game?.outcome) {
      if (game.outcome.guess) list.push({ ...game.outcome.guess, kind: 'guess', label: 'You' })
      list.push({ lat: question.city.lat, lng: question.city.lng, kind: 'answer', label: question.city.name })
    }
    return list
  }, [mode, selected, question, game])

  useEffect(() => {
    const g = globe.current
    if (!g || !ready) return
    g.htmlElementsData(pins)
      .htmlAltitude(0.012)
      .htmlElement((d: object) => {
        const p = d as (typeof pins)[number]
        const el = document.createElement(p.kind === 'tiny' ? 'button' : 'div')
        el.className = `globe-pin globe-pin-${p.kind}${p.kind === 'tiny' && (p.code === selected || (mode === 'name' && p.code === targetCode)) ? ' is-on' : ''}`
        if (p.kind === 'tiny') {
          // In the games the ring must not name the country
          el.setAttribute('aria-label', mode === 'explore' ? p.label ?? '' : 'Small country')
          // The globe treats any pointer release on its container as a click on the sea behind the ring,
          // which would undo this pick straight away: keep the ring's pointer events to itself
          for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup'] as const) el.addEventListener(type, (e) => e.stopPropagation())
          el.addEventListener('click', (e) => {
            e.stopPropagation()
            pickRef.current(p.code!, { lat: p.lat, lng: p.lng })
          })
        } else {
          el.innerHTML = `<span class="globe-pin-dot"></span><span class="globe-pin-label">${p.label ?? ''}</span>`
        }
        return el
      })
      .htmlElementVisibilityModifier((el, visible) => {
        el.style.opacity = visible ? '1' : '0'
        el.style.pointerEvents = visible ? '' : 'none'
      })
    // An arc from your guess to the city
    const o = game?.outcome
    g.arcsData(mode === 'find' && question?.kind === 'city' && o?.guess ? [{ startLat: o.guess.lat, startLng: o.guess.lng, endLat: question.city.lat, endLng: question.city.lng }] : [])
      .arcColor(() => ['rgba(255,255,255,0.9)', accentRgba(1)])
      .arcStroke(0.6)
      .arcDashLength(0.5)
      .arcDashGap(0.15)
      .arcDashAnimateTime(1400)
      .arcAltitudeAutoScale(0.35)
    // A pulse on the country to name
    const ringAt = mode === 'name' && question?.kind === 'country' && !answered ? [centre(question.country)] : []
    g.ringsData(ringAt)
      .ringColor(() => (t: number) => accentRgba(1 - t))
      .ringMaxRadius(4)
      .ringPropagationSpeed(2.5)
      .ringRepeatPeriod(1100)
  }, [ready, pins, mode, selected, targetCode, question, answered, game?.outcome])

  // ------------------------------------------------------------ Modes and games

  const switchMode = (m: GlobeMode) => {
    if (m === mode) return
    setMode(m)
    setGame(null)
    setSelected(null)
    setTerritory(null)
    if (m === 'explore') say(pick(GLOBE.explore), 'wave')
    else say(pick(m === 'find' ? GLOBE.findStart : GLOBE.nameStart), 'eyeroll')
    globe.current?.pointOfView(START_VIEW, 900)
  }

  const showQuestion = (q: Question) => {
    if (q.kind === 'country' && mode === 'name') flyTo(centre(q.country), Math.max(viewAltitude(q.country.code), 0.8), 1100)
    else globe.current?.pointOfView({ ...globe.current.pointOfView(), altitude: 2.3 }, 800)
  }

  const start = () => {
    const kind = mode === 'find' ? findWhat : 'countries'
    const questions: Question[] =
      kind === 'cities'
        ? cityRound(level, continents).map((city) => ({ kind: 'city', city }))
        : countryRound(level, continents).map((country) => ({ kind: 'country', country, options: mode === 'name' ? nameOptions(country, level) : undefined }))
    if (!questions.length) return
    setQLeft(timer)
    setGame({ questions, index: 0, outcome: null, correct: 0, points: 0, done: false })
    setLine('')
    showQuestion(questions[0])
  }

  const scoreKey = `${mode === 'find' ? `find-${findWhat}` : 'name'}:${level}${continents.length ? `:${[...continents].sort().join(',')}` : ''}`
  const isCityGame = mode === 'find' && findWhat === 'cities'

  const next = () => {
    if (!game?.outcome) return
    setQLeft(timer)
    if (game.index + 1 >= game.questions.length) {
      const score = isCityGame ? game.points : Math.round((game.correct / game.questions.length) * 100)
      const newBest = recordGlobeScore(scoreKey, score)
      const ratio = isCityGame ? game.points / (game.questions.length * 1000) : game.correct / game.questions.length
      say(pick(ratio >= 0.8 ? GLOBE.summary.great : ratio >= 0.5 ? GLOBE.summary.good : GLOBE.summary.poor), ratio >= 0.8 ? 'eyeroll' : ratio >= 0.5 ? 'smug' : 'facepalm')
      feedback.finish()
      setGame({ ...game, done: true, newBest })
      globe.current?.pointOfView(START_VIEW, 1200)
      return
    }
    const index = game.index + 1
    setGame({ ...game, index, outcome: null })
    setLine('')
    showQuestion(game.questions[index])
  }

  /** Skipped, or the timer ran out: no points, and the answer is shown */
  const giveUp = (why: 'skipped' | 'timedOut') => {
    if (!game || game.outcome || !question) return
    const answer = question.kind === 'city' ? question.city : centre(question.country)
    if (why === 'timedOut') {
      say(question.kind === 'city' ? `Time’s up. ${question.city.name} was here, waiting patiently.` : timeoutLine(question.country), 'facepalm')
      feedback.wrong()
    } else {
      say(question.kind === 'city' ? `Skipping ${question.city.name}. It was right here all along.` : `Skipping. ${question.country.name} is right here, being ignored.`, 'eyeroll')
    }
    setGame({ ...game, outcome: { correct: false, chosen: null, [why]: true, points: 0 } })
    flyTo(answer, question.kind === 'city' ? 1.2 : Math.max(viewAltitude(question.country.code), 0.9), 1000)
  }
  const skip = () => giveUp('skipped')

  // Optional timer: a countdown per question; running out counts as a miss
  const [qLeft, setQLeft] = useState(0)
  const giveUpRef = useRef(giveUp)
  useEffect(() => {
    giveUpRef.current = giveUp
  })
  const qIndex = game && !game.done ? game.index : -1
  useEffect(() => {
    if (!timer || qIndex < 0 || answered) return
    const end = Date.now() + timer * 1000
    let lastWhole = timer
    const id = setInterval(() => {
      const left = Math.max(0, (end - Date.now()) / 1000)
      setQLeft(left)
      const whole = Math.ceil(left)
      if (whole !== lastWhole && whole <= 3 && whole > 0) feedback.tick()
      lastWhole = whole
      if (left === 0) {
        clearInterval(id)
        giveUpRef.current('timedOut')
      }
    }, 100)
    return () => clearInterval(id)
  }, [timer, qIndex, answered])

  // After an answer the game moves on by itself: time for the camera to arrive, then the usual reading pause
  // (Settings → "Next question after"). Continue skips the wait.
  const nextRef = useRef<() => void>(() => {})
  const outcome = game?.outcome
  useEffect(() => {
    if (!outcome) return
    const ms = 1000 + answerPauseMs(outcome.correct, false, lineRef.current.length)
    const t = setTimeout(() => nextRef.current(), ms)
    return () => clearTimeout(t)
  }, [outcome])

  useEffect(() => {
    nextRef.current = next
  })

  const answerName = (c: Country) => {
    if (!game || game.outcome || question?.kind !== 'country') return
    const correct = c === question.country
    if (correct) say(rightLine(game.correct + 1, false, question.country), 'smug')
    else say(wrongLine({ answer: question.country, chosen: c, flagMode: false, wrongStreak: 1 }), 'facepalm')
    if (correct) feedback.correct()
    else feedback.wrong()
    setGame({ ...game, outcome: { correct, chosen: c.code }, correct: game.correct + (correct ? 1 : 0), points: game.points + (correct ? 100 : 0) })
  }

  // Keyboard: 1-4 answers Name it, Enter continues, Esc closes the info panel
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return
      if (e.key === 'Escape') {
        setSelected(null)
        setTerritory(null)
      }
      if (game?.outcome && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault()
        next()
      }
      const n = Number(e.key)
      if (mode === 'name' && question?.kind === 'country' && question.options && !game?.outcome && n >= 1 && n <= 4) answerName(question.options[n - 1])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // ------------------------------------------------------------ Explore search

  const [query, setQuery] = useState('')
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    return ALL_COUNTRIES.filter((c) => c.name.toLowerCase().includes(q) || c.aliases.some((a) => a.toLowerCase().includes(q)) || matchCountry(query, c) !== 'wrong').slice(0, 6)
  }, [query])
  // Territories can be searched too (Greenland, Puerto Rico, Hong Kong…)
  const territoryMatches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (q.length < 2) return []
    return Object.entries(TERRITORIES)
      .filter(([, t]) => t.name.toLowerCase().includes(q))
      .slice(0, 3)
  }, [query])
  const chooseTerritory = (shapeName: string) => {
    setQuery('')
    const at = territoryCentres.current.get(shapeName)
    if (at) handlePick(null, at, shapeName)
  }
  const choose = (c: Country) => {
    setQuery('')
    handlePick(c.code, centre(c))
  }

  const selectedCountry = selected ? countryByCode(selected) : null
  const best = getProgress().globeBest?.[scoreKey]

  // ------------------------------------------------------------ Screen

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#02040a] select-none">
      {/* isolate: the globe's own markers stay beneath the panels */}
      <div ref={host} className="absolute inset-0 isolate z-0" aria-label="Interactive globe" role="application" />

      {!ready && (
        <div className="absolute inset-0 z-30 grid place-items-center bg-[#02040a] p-6">
          <div className="flex max-w-sm flex-col items-center gap-4 text-center">
            <Mascot mood="thinking" size={110} pokeable={false} say={null} />
            <p className="display text-2xl text-white">{failed ? 'The planet failed to load.' : 'Inflating the planet…'}</p>
            <p className="text-sm text-white/70">
              {failed ? 'Check your connection and try again. Moonpie blames the Wi-Fi.' : 'Loading satellite imagery and borders. This takes a moment the first time.'}
            </p>
            {failed && (
              <button className="btn btn-primary" onClick={() => location.reload()}>
                Try again
              </button>
            )}
          </div>
        </div>
      )}

      {/* Top bar: back, mode switch, developer */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 px-3 pt-[max(env(safe-area-inset-top),12px)] md:px-5">
        <button className="icon-btn pointer-events-auto" onClick={() => navigate({ name: 'home' })} aria-label="Back to home">
          <Icon name="back" />
        </button>
        <div role="tablist" aria-label="Globe mode" className="glass pointer-events-auto flex rounded-full p-1">
          {MODES.map((m) => (
            <button
              key={m.id}
              role="tab"
              aria-selected={mode === m.id}
              onClick={() => switchMode(m.id)}
              className={`rounded-full px-3.5 py-2 text-sm font-extrabold transition-colors md:px-5 ${mode === m.id ? 'bg-accent text-on-accent' : 'text-fg hover:bg-raised'}`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <div className="pointer-events-auto">
          <DeveloperButton />
        </div>
      </header>

      {/* Map controls */}
      {/* On phones they step aside while the info sheet is open */}
      <div className={`absolute right-3 z-20 flex-col gap-2 md:right-5 md:flex ${mode === 'explore' && selectedCountry ? 'hidden md:bottom-5' : 'flex'} ${game?.outcome ? 'bottom-28' : mode === 'name' && question ? 'bottom-[9.5rem] md:bottom-5' : 'bottom-5'}`}>
        <button className="icon-btn glass" aria-label="Zoom in" onClick={() => zoom(globe.current, 0.7)}>
          <Icon name="plus" />
        </button>
        <button className="icon-btn glass" aria-label="Zoom out" onClick={() => zoom(globe.current, 1.4)}>
          <Icon name="minus" />
        </button>
        <button className="icon-btn glass" aria-label="Reset view" onClick={() => globe.current?.pointOfView(START_VIEW, 900)}>
          <Icon name="locate" />
        </button>
        <button className="icon-btn glass" aria-pressed={realSun} aria-label={realSun ? 'Real sunlight on (day and night)' : 'Daylight everywhere'} title={realSun ? 'Real sunlight: day and night as it is right now' : 'Daylight everywhere'} onClick={() => setRealSun((v) => !v)}>
          <Icon name={realSun ? 'moon' : 'sun'} />
        </button>
        <button className="icon-btn glass" aria-pressed={showClouds} aria-label={showClouds ? 'Hide clouds' : 'Show clouds'} onClick={() => setShowClouds((v) => !v)}>
          <Icon name="cloud" />
        </button>
      </div>

      {/* ---------------- Explore ---------------- */}
      {mode === 'explore' && (
        <>
          <div className="absolute inset-x-3 top-[calc(max(env(safe-area-inset-top),12px)+56px)] z-20 md:right-auto md:left-5 md:w-80">
            <div className="glass flex items-center gap-2 rounded-full px-4 has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-accent-ink">
              <Icon name="search" className="text-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return
                  if (matches[0]) choose(matches[0])
                  else if (territoryMatches[0]) chooseTerritory(territoryMatches[0][0])
                }}
                placeholder="Search a country"
                aria-label="Search a country"
                className="h-11 min-w-0 flex-1 bg-transparent font-bold text-fg outline-none placeholder:text-muted"
              />
            </div>
            {matches.length + territoryMatches.length > 0 && (
              <ul className="glass mt-2 overflow-hidden rounded-[var(--radius-ui)]">
                {matches.map((c) => (
                  <li key={c.code}>
                    <button className="flex w-full items-center gap-3 px-4 py-2.5 text-left font-bold hover:bg-raised" onClick={() => choose(c)}>
                      <span className="w-8 shrink-0">
                        <Flag country={c} revealName variant="thumb" />
                      </span>
                      {c.name}
                    </button>
                  </li>
                ))}
                {territoryMatches.map(([shapeName, t]) => (
                  <li key={shapeName}>
                    <button className="flex w-full items-center gap-3 px-4 py-2.5 text-left font-bold hover:bg-raised" onClick={() => chooseTerritory(shapeName)}>
                      <Icon name="globe" className="w-8 text-xl text-muted" />
                      <span>
                        {t.name}
                        {t.of && <span className="font-normal text-muted"> · {countryByCode(t.of)?.name}</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {selectedCountry ? (
            <InfoPanel country={selectedCountry} onClose={() => setSelected(null)} navigate={navigate} line={line} />
          ) : territory && territoryFor(territory) ? (
            <TerritoryPanel
              t={territoryFor(territory)!}
              onClose={() => setTerritory(null)}
              onShowOwner={(code) => {
                const c = countryByCode(code)!
                handlePick(code, centre(c))
              }}
            />
          ) : (
            <div className="pointer-events-none absolute bottom-5 left-3 z-10 max-w-[min(26rem,calc(100vw-5rem))] md:left-5">
              <div className="pointer-events-auto">
                <Mascot mood={mood} size={72} mdSize={96} reactionKey={reaction} say={line || pick(GLOBE.explore)} />
              </div>
            </div>
          )}
        </>
      )}

      {/* ---------------- Games: setup ---------------- */}
      {mode !== 'explore' && !game && ready && (
        <div className="absolute inset-x-0 bottom-0 z-20 p-3 md:inset-auto md:top-1/2 md:left-5 md:w-[26rem] md:-translate-y-1/2 md:p-0">
          <div className="glass flex flex-col gap-4 rounded-[var(--radius-ui)] p-5">
            <Mascot mood={mood} size={64} reactionKey={reaction} say={line} />
            <div>
              <h1 className="display text-2xl">{mode === 'find' ? 'Find it on the globe' : 'Name the glowing country'}</h1>
              <p className="text-sm text-muted">
                {mode === 'find'
                  ? 'We name a place, you tap it. Cities score more the closer you get.'
                  : 'A country lights up. Pick its name from four.'}{' '}
                {ROUND_LENGTH} rounds.
              </p>
            </div>
            {mode === 'find' && (
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="What to find">
                {(['countries', 'cities'] as FindWhat[]).map((w) => (
                  <button key={w} role="radio" aria-checked={findWhat === w} className="chip h-11" onClick={() => setFindWhat(w)}>
                    <Icon name={w === 'countries' ? 'flag' : 'capital'} /> {w === 'countries' ? 'Countries' : 'Cities'}
                  </button>
                ))}
              </div>
            )}
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Difficulty">
              {(['easy', 'medium', 'hard'] as GlobeLevel[]).map((l) => (
                <button key={l} role="radio" aria-checked={level === l} className="chip h-11" onClick={() => setLevel(l)}>
                  {LEVEL_LABEL[l]}
                </button>
              ))}
            </div>
            <div>
              <p className="mb-1.5 text-xs font-extrabold text-muted">Timer per question</p>
              <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="Time per question">
                {TIMER_CHOICES.map((t) => (
                  <button key={t} role="radio" aria-checked={timer === t} className="chip min-h-9 px-1 text-xs" onClick={() => setTimer(t)}>
                    {t === 0 ? 'Off' : `${t}s`}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5" aria-label="Continents">
              <button className="chip min-h-9 px-3 text-xs" aria-pressed={continents.length === 0} onClick={() => setContinents([])}>
                All
              </button>
              {CONTINENTS.map((c) => (
                <button
                  key={c}
                  className="chip min-h-9 px-3 text-xs"
                  aria-pressed={continents.includes(c)}
                  onClick={() => setContinents((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c]))}
                >
                  {c}
                </button>
              ))}
            </div>
            {best !== undefined && (
              <p className="text-sm font-bold text-muted">
                <Icon name="trophy" /> Your best here: {isCityGame ? `${best.toLocaleString('en-US')} points` : `${best}%`}
              </p>
            )}
            <button className="btn btn-primary w-full" onClick={start}>
              <Icon name="play" /> Start
            </button>
          </div>
        </div>
      )}

      {/* ---------------- Games: playing ---------------- */}
      {question && game && (
        <>
          <div className="absolute inset-x-3 top-[calc(max(env(safe-area-inset-top),12px)+56px)] z-20 flex flex-col items-center gap-2">
            <div className="glass flex w-full max-w-md items-center gap-3 rounded-[var(--radius-ui)] px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-extrabold text-muted">
                  {mode === 'name' ? 'Name the glowing country' : question.kind === 'city' ? 'Find the city' : 'Find the country'} · {game.index + 1}/{game.questions.length}
                </p>
                <p className="display truncate text-2xl md:text-3xl">
                  {mode === 'name' ? 'Which country?' : question.kind === 'city' ? `${question.city.name}, ${countryByCode(question.city.code)?.name}` : question.country.name}
                </p>
              </div>
              <span className="chip shrink-0 tabular-nums" aria-label="Score">
                <Icon name="star" /> {isCityGame ? game.points.toLocaleString('en-US') : game.correct}
              </span>
            </div>
            {timer > 0 && (
              <div className="glass flex w-full max-w-md items-center gap-2 rounded-full px-3 py-1.5" role="timer" aria-label={`${Math.ceil(qLeft)} seconds left`}>
                <Icon name="timer" className={qLeft <= 3 && !answered ? 'text-wrong-ink' : 'text-muted'} />
                <div className="bar h-2.5 flex-1">
                  <div className="!transition-[width] !duration-100 !ease-linear" style={{ width: `${(qLeft / timer) * 100}%`, ...(qLeft <= 3 && { background: 'var(--color-wrong)' }) }} />
                </div>
                <span className={`w-8 text-right text-sm font-extrabold tabular-nums ${qLeft <= 3 && !answered ? 'text-wrong-ink' : 'text-muted'}`}>{Math.ceil(qLeft)}s</span>
              </div>
            )}
            {line && (
              <div className="w-full max-w-md">
                <Mascot mood={mood} size={56} mdSize={72} reactionKey={reaction} say={line} />
              </div>
            )}
          </div>

          {mode === 'name' && question.kind === 'country' && question.options && (
            <div className={`absolute inset-x-3 z-20 mx-auto grid max-w-xl grid-cols-2 gap-2 ${answered ? 'bottom-28' : 'bottom-4'}`}>
              {question.options.map((o) => {
                const state = !answered ? '' : o === question.country ? 'is-right' : o.code === game.outcome?.chosen ? 'is-wrong' : 'is-dimmed'
                return (
                  <button key={o.code} disabled={answered} onClick={() => answerName(o)} className={`tile min-h-14 px-3 py-2 text-center font-extrabold leading-tight ${state}`}>
                    {o.name}
                  </button>
                )
              })}
            </div>
          )}

          {mode === 'find' && !answered && (
            <div className="absolute inset-x-0 bottom-5 z-20 flex justify-center">
              <p className="glass rounded-full px-4 py-2 text-sm font-bold">
                {question.kind === 'city' ? 'Tap where you think it is' : 'Tap the country'} ·{' '}
                <button className="underline underline-offset-2" onClick={skip}>
                  Skip
                </button>
              </p>
            </div>
          )}

          {game.outcome && <ResultBar outcome={game.outcome} question={question} onNext={next} last={game.index + 1 >= game.questions.length} />}
        </>
      )}

      {/* ---------------- Games: summary ---------------- */}
      {game?.done && (
        <div className="absolute inset-x-0 bottom-0 z-20 p-3 md:inset-auto md:top-1/2 md:left-1/2 md:w-[26rem] md:-translate-x-1/2 md:-translate-y-1/2 md:p-0">
          <div className="glass pop-in flex flex-col gap-4 rounded-[var(--radius-ui)] p-5 text-center">
            <Mascot mood={mood} size={64} reactionKey={reaction} say={line} />
            <p className="display text-6xl text-accent">{isCityGame ? game.points.toLocaleString('en-US') : `${game.correct}/${game.questions.length}`}</p>
            <p className="font-bold text-muted">
              {isCityGame ? `points out of ${(game.questions.length * 1000).toLocaleString('en-US')}` : `${Math.round((game.correct / game.questions.length) * 100)}% correct`}
              {game.newBest && ' · New best'}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button className="btn btn-primary" onClick={start}>
                <Icon name="restart" /> Again
              </button>
              <button className="btn btn-ghost" onClick={() => setGame(null)}>
                <Icon name="settings" /> Settings
              </button>
            </div>
            <button className="text-sm font-bold text-accent underline underline-offset-2" onClick={() => switchMode('explore')}>
              Explore the globe
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

/** Rough middle of a shape: the centre of its largest ring's bounding box */
function shapeCentre(sh: CountryShape): LatLng {
  const g = sh.geometry
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []
  let best: number[][] = []
  for (const p of polys) if (p[0] && p[0].length > best.length) best = p[0]
  if (!best.length) return { lat: 0, lng: 0 }
  const lngs = best.map((c) => c[0])
  const lats = best.map((c) => c[1])
  return { lat: (Math.min(...lats) + Math.max(...lats)) / 2, lng: (Math.min(...lngs) + Math.max(...lngs)) / 2 }
}

function zoom(g: GlobeInstance | null, factor: number) {
  if (!g) return
  const pov = g.pointOfView()
  g.controls().autoRotate = false
  g.pointOfView({ ...pov, altitude: Math.min(6, Math.max(0.15, pov.altitude * factor)) }, 400)
}

const CITY_INDEX = new Map(CITIES.map((c) => [`${c.code}:${c.name.toLowerCase()}`, c]))
function cityByName(code: string, name: string) {
  const d = DETAILS[code]
  if (d?.largestCity?.name === name) return d.largestCity
  return CITY_INDEX.get(`${code}:${name.toLowerCase()}`) ?? null
}

/** After each answer: verdict, the right answer or distance, and Continue */
function ResultBar({ outcome, question, onNext, last }: { outcome: Outcome; question: Question; onNext: () => void; last: boolean }) {
  const ok = outcome.correct
  const title = outcome.timedOut
    ? 'Time’s up'
    : outcome.skipped
    ? 'Skipped'
    : question.kind === 'city'
      ? (outcome.km ?? 0) < 75
        ? 'Bullseye'
        : `${Math.round(outcome.km ?? 0).toLocaleString('en-US')} km away`
      : ok
        ? 'Correct'
        : 'Not quite'
  const detail =
    question.kind === 'city'
      ? `${question.city.name}${outcome.timedOut || outcome.skipped ? ', ' + (countryByCode(question.city.code)?.name ?? '') : ` · +${(outcome.points ?? 0).toLocaleString('en-US')} points`}`
      : ok
        ? question.country.name
        : `It’s ${question.country.name}${outcome.chosen ? `, not ${countryByCode(outcome.chosen)?.name}` : ''}`
  return (
    <div className={`feedback-bar fixed inset-x-0 bottom-0 z-30 border-t-2 pb-[max(env(safe-area-inset-bottom),14px)] ${ok ? 'border-correct bg-correct-dim' : 'border-wrong bg-wrong-dim'}`} role="status">
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-4 px-4 pt-3.5 md:px-8">
        <div className={`flex min-w-0 items-center gap-3 ${ok ? 'text-correct-ink' : 'text-wrong-ink'}`}>
          <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-2xl text-surface ${ok ? 'bg-correct' : 'bg-wrong'}`}>
            <Icon name={question.kind === 'city' ? 'locate' : ok ? 'check' : 'close'} />
          </span>
          <div className="min-w-0">
            <p className="display text-xl">{title}</p>
            <p className="truncate text-sm font-bold">{detail}</p>
          </div>
        </div>
        <button className={`btn shrink-0 px-6 ${ok ? 'btn-right' : 'btn-wrong'}`} onClick={onNext}>
          {last ? 'Finish' : 'Continue'}
        </button>
      </div>
    </div>
  )
}

/** Explore: land that isn't one of the 195 countries, and who it belongs to */
function TerritoryPanel({ t, onClose, onShowOwner }: { t: Territory; onClose: () => void; onShowOwner: (code: string) => void }) {
  const owner = t.of ? countryByCode(t.of) : null
  return (
    <aside
      aria-label={`About ${t.name}`}
      className="info-panel glass absolute inset-x-0 bottom-0 z-20 rounded-t-[24px] p-5 pb-[max(env(safe-area-inset-bottom),20px)] md:inset-x-auto md:top-[calc(max(env(safe-area-inset-top),12px)+116px)] md:bottom-auto md:left-5 md:w-[24rem] md:rounded-[var(--radius-ui)]"
    >
      <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line md:hidden" aria-hidden />
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="display text-2xl leading-tight">{t.name}</h2>
          {owner && t.relation && (
            <p className="mt-1 font-bold text-muted">
              {t.relation} <span className="text-fg">{inSentence(owner.name)}</span>
            </p>
          )}
          {t.note && <p className="mt-1 text-sm text-muted">{t.note}</p>}
        </div>
        <button className="icon-btn -mt-1 -mr-1" aria-label="Close" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      {owner && (
        <button className="btn btn-ghost mt-4 w-full" onClick={() => onShowOwner(owner.code)}>
          <span className="w-8 shrink-0">
            <Flag country={owner} revealName variant="thumb" />
          </span>
          Show {owner.name}
        </button>
      )}
    </aside>
  )
}

/** Explore: what you need to know about a country (side panel on desktop, bottom sheet on phones) */
function InfoPanel({ country: c, onClose, navigate, line }: { country: Country; onClose: () => void; navigate: Navigate; line: string }) {
  const d = DETAILS[c.code]
  const rows: [string, string][] = [
    ['Capital', c.capitals.join(', ') + (c.capitalNote ? ` (${c.capitalNote})` : '')],
    ['Largest city', d?.largestCity?.name ?? '–'],
    ['Languages', d?.languages.slice(0, 4).join(', ') || '–'],
    ['Currency', `${c.currency.name}${c.currency.symbol ? ` (${c.currency.symbol})` : ''}`],
    ['Region', `${c.subregion || c.continent}`],
    ['Area', d ? `${Math.round(d.area).toLocaleString('en-US')} km²` : '–'],
    ['People', d?.demonym || '–'],
  ]
  return (
    <aside
      key={c.code}
      aria-label={`About ${c.name}`}
      className="info-panel glass absolute inset-x-0 bottom-0 z-20 max-h-[58vh] overflow-y-auto rounded-t-[24px] p-5 pb-[max(env(safe-area-inset-bottom),20px)] md:inset-x-auto md:top-[calc(max(env(safe-area-inset-top),12px)+116px)] md:bottom-5 md:left-5 md:max-h-none md:w-[24rem] md:rounded-[var(--radius-ui)]"
    >
      <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line md:hidden" aria-hidden />
      <div className="flex items-start gap-4">
        <div className="w-24 shrink-0">
          <Flag country={c} revealName variant="thumb" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="display text-2xl leading-tight">{c.name}</h2>
          {c.officialName !== c.name && <p className="text-sm text-muted">{c.officialName}</p>}
        </div>
        <button className="icon-btn -mt-1 -mr-1" aria-label="Close" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      <dl className="mt-4 grid grid-cols-[7.5rem_1fr] gap-x-3 gap-y-2 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="font-extrabold text-muted">{k}</dt>
            <dd className="font-bold">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 border-t-2 border-line pt-4">
        <Mascot mood="smug" size={56} pokeable={false} say={line || c.funFact} />
      </div>
      <button className="btn btn-ghost mt-4 w-full" onClick={() => navigate({ name: 'flashcards', only: [c] })}>
        <Icon name="card" /> Study this flag
      </button>
    </aside>
  )
}

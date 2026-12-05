import { feature } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
import type { Feature, Geometry } from 'geojson'
import globeData from '../data/globe.json'
import type { Continent, Country } from '../data/types'
import { ALL_COUNTRIES, countryByCode } from '../game/engine'
import { distanceKm } from '../game/persona'
import { shuffle } from '../game/random'

/** Extra facts shown on the globe (src/data/globe.json, made by scripts/build-globe-data.ts) */
export interface GlobeDetails {
  languages: string[]
  area: number
  demonym: string
  largestCity: { name: string; lat: number; lng: number } | null
  /** Tiny countries get a tappable ring at this point */
  marker?: [number, number]
}
export interface GlobeCity {
  name: string
  lat: number
  lng: number
  code: string
  capital: boolean
  population: number
}

export const DETAILS = globeData.countries as unknown as Record<string, GlobeDetails>
export const CITIES = globeData.cities as GlobeCity[]

/** A country's shape on the globe; `code` is empty for land that isn't one of the 195 (e.g. Greenland) */
export type CountryShape = Feature<Geometry, { code?: string; name?: string }>

let shapes: Promise<CountryShape[]> | null = null
export function loadShapes() {
  shapes ??= fetch(`${import.meta.env.BASE_URL}globe/countries.topo.json`)
    .then((r) => r.json())
    .then((topo: Topology<{ countries: GeometryCollection<{ code?: string; name?: string }> }>) => {
      const fc = feature(topo, topo.objects.countries)
      return fc.features as CountryShape[]
    })
  return shapes
}

/** Kilometres between two points on Earth */
export function kmBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLng = (b.lng - a.lng) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** How close the camera gets when flying to a country: big countries need more room */
export function viewAltitude(code: string) {
  const area = DETAILS[code]?.area ?? 100000
  return Math.min(2.4, Math.max(0.45, 0.25 + Math.sqrt(area) / 1300))
}

export const centre = (c: Country) => ({ lat: c.latlng[0], lng: c.latlng[1] })

// ---------------------------------------------------------------- Games

export type GlobeLevel = 'easy' | 'medium' | 'hard'
export const LEVEL_LABEL: Record<GlobeLevel, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' }
export const ROUND_LENGTH = 10

const inLevel = (c: Country, level: GlobeLevel, continents: Continent[]) =>
  (level === 'easy' ? c.tier === 1 : level === 'medium' ? c.tier <= 2 : true) && (continents.length === 0 || continents.includes(c.continent))

export function countryRound(level: GlobeLevel, continents: Continent[]): Country[] {
  return shuffle(ALL_COUNTRIES.filter((c) => inLevel(c, level, continents))).slice(0, ROUND_LENGTH)
}

/** Cities to find: Easy = capitals of well-known countries and the biggest cities; Hard = all of them */
export function cityRound(level: GlobeLevel, continents: Continent[]): GlobeCity[] {
  const pool = CITIES.filter((c) => {
    const country = countryByCode(c.code)
    if (!country || (continents.length && !continents.includes(country.continent))) return false
    if (level === 'easy') return (c.capital && country.tier === 1) || c.population > 8_000_000
    if (level === 'medium') return (c.capital && country.tier <= 2) || c.population > 4_000_000
    return true
  })
  return shuffle(pool).slice(0, ROUND_LENGTH)
}

/** Four names for "Name it": the answer plus nearby countries (Hard) or any from the pool (Easy) */
export function nameOptions(answer: Country, level: GlobeLevel): Country[] {
  const others = ALL_COUNTRIES.filter((c) => c !== answer)
  const ranked =
    level === 'easy'
      ? shuffle(others.filter((c) => c.tier === 1))
      : [...others].sort((a, b) => distanceKm(answer, a) - distanceKm(answer, b)).slice(0, level === 'medium' ? 12 : 6)
  return shuffle([answer, ...shuffle(ranked).slice(0, 3)])
}

/** Points for a city guess: 1,000 for a direct hit, fading with distance */
export const cityPoints = (km: number) => (km < 25 ? 1000 : Math.round(1000 * Math.exp(-km / 1500)))

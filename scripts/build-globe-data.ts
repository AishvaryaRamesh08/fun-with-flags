/**
 * Builds the data the Globe needs (loaded only when you open the Globe):
 *   public/globe/countries.topo.json  Natural Earth 1:50m borders (world-atlas), each shape tagged with our country code
 *   src/data/globe.json               per country: languages, area, demonym, largest city, small-country marker;
 *                                     plus the cities used by "Find it" (big cities and every capital)
 * Sources: data/raw/countries.json (mledoze/countries) and GeoNames cities (all-the-cities, CC BY 4.0).
 *
 * Run: npm run data:globe
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)
const readJson = (p: string) => JSON.parse(readFileSync(join(root, p), 'utf8'))

type Raw = {
  cca2: string
  ccn3: string
  languages?: Record<string, string>
  area: number
  demonyms?: { eng?: { m: string } }
  latlng: [number, number]
}
type City = { name: string; country: string; featureCode: string; population: number; loc: { coordinates: [number, number] } }

const ours: { code: string; name: string; capitals: string[] }[] = readJson('src/data/countries.json')
const codes = new Set(ours.map((c) => c.code))
const raw: Raw[] = readJson('data/raw/countries.json')
const rawBy = new Map(raw.map((r) => [r.cca2, r]))
const codeByNumeric = new Map(raw.filter((r) => codes.has(r.cca2)).map((r) => [r.ccn3, r.cca2]))

// --- Borders: tag each Natural Earth shape with our code (others stay as plain, non-playable land)
const topo = require('world-atlas/countries-50m.json')
for (const g of topo.objects.countries.geometries) {
  const code = codeByNumeric.get(g.id)
  g.properties = code ? { code } : { name: g.properties?.name ?? '' }
  delete g.id
}
mkdirSync(join(root, 'public/globe'), { recursive: true })
writeFileSync(join(root, 'public/globe/countries.topo.json'), JSON.stringify(topo))
const shaped = new Set(topo.objects.countries.geometries.map((g: { properties: { code?: string } }) => g.properties.code).filter(Boolean))

// --- Crisp lines: country borders and coastlines from Natural Earth 1:10m, each drawn once
// (polygon outlines would draw every shared border twice). Simplified, then stored as Int16 pairs:
//   [Int32 borderLineCount] then per line: [Int16 pointCount, then pointCount × (Int16 lng, Int16 lat)]
// Coordinates are scaled to the Int16 range (about 600 m precision), plenty for a globe.
{
  const { mesh } = require('topojson-client')
  const { presimplify, simplify, quantile } = require('topojson-simplify')
  const base = presimplify(structuredClone(require('world-atlas/countries-10m.json')))
  const at = (keep: number) => simplify(structuredClone(base), quantile(base, keep))
  const tb = at(0.25)
  const tc = at(0.16)
  const borders: [number, number][][] = mesh(tb, tb.objects.countries, (a: unknown, b: unknown) => a !== b).coordinates
  const coast: [number, number][][] = mesh(tc, tc.objects.countries, (a: unknown, b: unknown) => a === b).coordinates
  const lines = [...borders, ...coast].filter((l) => l.length > 1)
  const words = 2 + lines.reduce((n, l) => n + 1 + Math.ceil(l.length / 32767) + l.length * 2, 0)
  const out = new Int16Array(words + 8)
  const head = new Int32Array(out.buffer, 0, 1)
  head[0] = borders.filter((l) => l.length > 1).length
  let i = 2
  for (const line of lines) {
    // Lines longer than the Int16 count are split
    for (let s = 0; s < line.length; s += 32000) {
      const part = line.slice(s ? s - 1 : 0, s + 32000)
      out[i++] = part.length
      for (const [lng, lat] of part) {
        out[i++] = Math.round((lng / 180) * 32767)
        out[i++] = Math.round((lat / 90) * 32767)
      }
    }
  }
  writeFileSync(join(root, 'public/globe/borders.bin'), Buffer.from(out.buffer, 0, i * 2))
  const pts = (ls: unknown[][]) => ls.reduce((n, l) => n + l.length, 0)
  console.log(`✔ borders ${pts(borders)} pts, coastlines ${pts(coast)} pts → public/globe/borders.bin (${((i * 2) / 1024).toFixed(0)} KB)`)
}

// --- Cities (GeoNames: city-proper populations)
const cities: City[] = require('all-the-cities')
const round = (n: number) => Math.round(n * 1000) / 1000
const asCity = (c: City) => ({ name: c.name, lat: round(c.loc.coordinates[1]), lng: round(c.loc.coordinates[0]), population: c.population })
const byCountry = new Map<string, City[]>()
for (const c of cities) {
  if (!codes.has(c.country)) continue
  ;(byCountry.get(c.country) ?? byCountry.set(c.country, []).get(c.country)!).push(c)
}

// Where GeoNames' top entry is contested, use the city most sources list as largest
const LARGEST_CITY_OVERRIDES: Record<string, string> = { PS: 'Gaza' }

// Countries too small to tap as a shape get a ring marker (and Tuvalu, which has no shape at 1:50m)
const SMALL_KM2 = 3000

const countries = Object.fromEntries(
  ours.map((c) => {
    const r = rawBy.get(c.code)!
    const list = (byCountry.get(c.code) ?? []).sort((a, b) => b.population - a.population)
    const override = LARGEST_CITY_OVERRIDES[c.code]
    const largest = (override && list.find((x) => x.name === override)) || list[0]
    return [
      c.code,
      {
        languages: Object.values(r.languages ?? {}),
        area: r.area,
        demonym: r.demonyms?.eng?.m ?? '',
        largestCity: largest ? asCity(largest) : null,
        ...(r.area < SMALL_KM2 || !shaped.has(c.code) ? { marker: [r.latlng[0], r.latlng[1]] } : {}),
      },
    ]
  }),
)

// "Find it" cities: every capital plus the world's biggest cities (one name per country, no duplicates)
const capitalNames = new Map(ours.map((c) => [c.code, new Set(c.capitals.map((n) => n.toLowerCase()))]))
const picked = new Map<string, ReturnType<typeof asCity> & { code: string; capital: boolean }>()
for (const [code, list] of byCountry) {
  const caps = capitalNames.get(code)!
  for (const c of list) {
    const isCapital = c.featureCode === 'PPLC' || caps.has(c.name.toLowerCase())
    if (!(isCapital || c.population >= 2_000_000)) continue
    const key = `${code}:${c.name}`
    if (!picked.has(key)) picked.set(key, { ...asCity(c), code, capital: isCapital })
  }
}
const findCities = [...picked.values()].sort((a, b) => b.population - a.population)

mkdirSync(join(root, 'src/data'), { recursive: true })
writeFileSync(join(root, 'src/data/globe.json'), JSON.stringify({ countries, cities: findCities }) + '\n')

const markers = Object.values(countries).filter((c) => 'marker' in c).length
console.log(`✔ borders for ${shaped.size} countries → public/globe/countries.topo.json`)
console.log(`✔ details for ${Object.keys(countries).length} countries (${markers} tiny ones get a marker), ${findCities.length} cities → src/data/globe.json`)
const noCity = ours.filter((c) => !countries[c.code].largestCity).map((c) => c.code)
if (noCity.length) console.warn('⚠ no city data for', noCity.join(', '))

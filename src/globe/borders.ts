import { Group } from 'three'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'

/**
 * Country borders and coastlines as crisp, anti-aliased lines of a fixed pixel width
 * (Natural Earth 1:10m, from public/globe/borders.bin — see scripts/build-globe-data.ts).
 * Each border is drawn once, so shared borders stay thin and even, like on Google Earth.
 */

type ToXYZ = (lat: number, lng: number, altitude: number) => { x: number; y: number; z: number }

/** Lines sit just above the country shapes (which are at 0.003) */
export const LINE_ALTITUDE = 0.0045

async function loadLines() {
  const res = await fetch(`${import.meta.env.BASE_URL}globe/borders.bin`)
  const buf = await res.arrayBuffer()
  const borderCount = new Int32Array(buf, 0, 1)[0]
  const data = new Int16Array(buf)
  const borders: Float32Array[] = []
  const coasts: Float32Array[] = []
  let i = 2
  let n = 0
  while (i < data.length) {
    const count = data[i++]
    if (!count) break
    const line = new Float32Array(count * 2)
    for (let p = 0; p < count; p++) {
      line[p * 2] = (data[i++] / 32767) * 180 // lng
      line[p * 2 + 1] = (data[i++] / 32767) * 90 // lat
    }
    ;(n++ < borderCount ? borders : coasts).push(line)
  }
  return { borders, coasts }
}

function segments(lines: Float32Array[], toXYZ: ToXYZ) {
  let total = 0
  for (const l of lines) total += Math.max(0, l.length / 2 - 1)
  const positions = new Float32Array(total * 6)
  let o = 0
  for (const l of lines) {
    let prev = toXYZ(l[1], l[0], LINE_ALTITUDE)
    for (let p = 1; p < l.length / 2; p++) {
      const cur = toXYZ(l[p * 2 + 1], l[p * 2], LINE_ALTITUDE)
      positions[o++] = prev.x
      positions[o++] = prev.y
      positions[o++] = prev.z
      positions[o++] = cur.x
      positions[o++] = cur.y
      positions[o++] = cur.z
      prev = cur
    }
  }
  const geometry = new LineSegmentsGeometry()
  geometry.setPositions(positions)
  return geometry
}

export interface BorderLayer {
  group: Group
  /** Call when the canvas size changes (line widths are in screen pixels) */
  setResolution(width: number, height: number): void
  /** Thinner, fainter lines when far away; full strength up close */
  setZoom(altitude: number): void
}

export async function createBorders(toXYZ: ToXYZ, width: number, height: number): Promise<BorderLayer> {
  const { borders, coasts } = await loadLines()
  const borderMat = new LineMaterial({ color: 0xffe7a8, linewidth: 1.25, transparent: true, opacity: 0.9, depthWrite: false })
  const coastMat = new LineMaterial({ color: 0xffffff, linewidth: 0.9, transparent: true, opacity: 0.45, depthWrite: false })
  const group = new Group()
  const b = new LineSegments2(segments(borders, toXYZ), borderMat)
  const c = new LineSegments2(segments(coasts, toXYZ), coastMat)
  b.renderOrder = 2
  c.renderOrder = 1
  group.add(c, b)
  const layer: BorderLayer = {
    group,
    setResolution(w, h) {
      borderMat.resolution.set(w, h)
      coastMat.resolution.set(w, h)
    },
    setZoom(altitude) {
      const near = Math.min(1, Math.max(0, (2.6 - altitude) / 2.2)) // 0 far away … 1 close up
      borderMat.linewidth = 0.9 + near * 0.9
      borderMat.opacity = 0.7 + near * 0.25
      coastMat.linewidth = 0.7 + near * 0.6
      coastMat.opacity = 0.32 + near * 0.25
    },
  }
  layer.setResolution(width, height)
  return layer
}

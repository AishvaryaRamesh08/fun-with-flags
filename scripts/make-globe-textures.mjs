/**
 * Compresses the globe's Earth textures to WebP (they come with three-globe, from NASA imagery):
 * Blue Marble day surface, city lights at night, terrain height, water mask and clouds (the stars are drawn in 3D).
 * Output: public/globe/*.webp. Run: node scripts/make-globe-textures.mjs
 */
import { chromium } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'

const src = new URL('../node_modules/three-globe/example/', import.meta.url)
const out = new URL('../public/globe/', import.meta.url)
const JOBS = [
  // [source, output, width (0 = keep), quality]
  ['img/earth-blue-marble.jpg', 'earth-day.webp', 0, 0.86],
  ['img/earth-night.jpg', 'earth-night.webp', 0, 0.8],
  ['img/earth-topology.png', 'earth-height.webp', 0, 0.85],
  ['img/earth-water.png', 'earth-water.webp', 0, 0.8],
  ['clouds/clouds.png', 'clouds.webp', 2048, 0.6],
  // Small enough for the Home screen's spinning globe button
  ['img/earth-blue-marble.jpg', 'earth-thumb.webp', 512, 0.8],
]

const browser = await chromium.launch()
const page = await browser.newPage()
for (const [from, to, width, quality] of JOBS) {
  const bytes = readFileSync(new URL(from, src))
  const type = from.endsWith('.png') ? 'image/png' : 'image/jpeg'
  const dataUrl = await page.evaluate(
    async ({ b64, type, width, quality }) => {
      const img = new Image()
      img.src = `data:${type};base64,${b64}`
      await img.decode()
      const w = width || img.naturalWidth
      const h = Math.round((img.naturalHeight / img.naturalWidth) * w)
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      canvas.getContext('2d').drawImage(img, 0, 0, w, h)
      return canvas.toDataURL('image/webp', quality)
    },
    { b64: bytes.toString('base64'), type, width, quality },
  )
  const buf = Buffer.from(dataUrl.split(',')[1], 'base64')
  writeFileSync(new URL(to, out), buf)
  console.log(`${to}: ${(bytes.length / 1024).toFixed(0)} KB → ${(buf.length / 1024).toFixed(0)} KB`)
}
await browser.close()

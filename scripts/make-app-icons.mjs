import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'
// Nunito Black, embedded so the generated pages don't need network or file access
const nunito = readFileSync(new URL('../node_modules/@fontsource/nunito/files/nunito-latin-900-normal.woff2', import.meta.url)).toString('base64')
const fontFace = `<style>@font-face{font-family:Nunito;font-weight:900;src:url(data:font/woff2;base64,${nunito}) format('woff2')}</style>`
const ACCENT = '#ee6a12'
const BG = '#fff7ef'
const out = process.argv[2]
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 400, height: 800 } })
await page.goto('http://localhost:4175/fun-with-flags/')
await page.waitForSelector('svg.cutout')
// Freeze the mascot (no sway) and grab his SVG markup with the paper filter
const svg = (await page.evaluate(() => {
  const s = document.querySelector('svg.cutout')
  s.querySelectorAll('[class]').forEach((n) => n.removeAttribute('class'))
  s.removeAttribute('class')
  return s.outerHTML
})).replaceAll('var(--color-accent)', ACCENT)
const make = async (name, w, h, body) => {
  const p = await browser.newPage({ viewport: { width: w, height: h } })
  await p.setContent(`<html><head>${fontFace}</head><body style="margin:0;width:${w}px;height:${h}px;overflow:hidden">${body}</body></html>`)
  await p.evaluate(() => document.fonts.ready)
  await p.waitForTimeout(150)
  await p.screenshot({ path: `${out}/${name}`, omitBackground: name.includes('foreground') })
  await p.close()
}
const mascot = (size, extra = '') => svg.replace(/width="[\d.]+"/, `width="${size * 0.8}"`).replace(/height="[\d.]+"/, `height="${size}"${extra}`)
// Full icon (iOS + fallback): warm white, Moonpie, orange ground
await make('icon-only.png', 1024, 1024, `<div style="width:1024px;height:1024px;background:${BG};display:flex;align-items:flex-end;justify-content:center;position:relative">
  <div style="position:absolute;left:0;right:0;bottom:0;height:250px;background:${ACCENT};border-radius:0"></div>
  <div style="position:relative;margin-bottom:-10px">${mascot(860)}</div></div>`)
// Android adaptive icon: foreground (mascot, transparent, inside the safe zone) + background
await make('icon-foreground.png', 1024, 1024, `<div style="width:1024px;height:1024px;display:flex;align-items:center;justify-content:center">${mascot(560)}</div>`)
await make('icon-background.png', 1024, 1024, `<div style="width:1024px;height:1024px;background:${BG}"></div>`)
// Launch screen: mascot + title on paper
const splash = (bg, fg) => `<div style="width:2732px;height:2732px;background:${bg};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:40px">
  ${mascot(700)}<div style="font:900 150px Nunito;letter-spacing:-2px;color:${fg}">Fun with Flags</div></div>`
await make('splash.png', 2732, 2732, splash(BG, '#3b271a'))
await make('splash-dark.png', 2732, 2732, splash('#121e28', '#f1f5f8'))
await browser.close()
console.log('ok')

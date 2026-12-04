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
// The app sizes Moonpie with CSS; here he gets explicit pixel dimensions instead
const mascot = (size) => svg.replace(/ style="[^"]*"/, '').replace('<svg', `<svg width="${size * 0.8}" height="${size}"`)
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
// Link preview image (shared links on chat apps and social sites)
await make('../public/og.png', 1200, 630, `<div style="width:1200px;height:630px;background:${BG};display:flex;align-items:center;gap:56px;padding:0 90px;box-sizing:border-box;font-family:Nunito">
  ${mascot(500)}<div style="flex:1"><div style="font:900 96px/1 Nunito;letter-spacing:-2px;color:#3b271a">Fun with Flags</div>
  <div style="font:900 40px/1.3 Nunito;color:#7a5c48;margin-top:24px">Learn all 195 flags with a mascot who refuses to be impressed.</div>
  <div style="display:inline-block;margin-top:36px;padding:16px 30px;border-radius:18px;background:${ACCENT};box-shadow:0 6px 0 #c25208;color:#fff;font:900 32px Nunito;letter-spacing:2px">PLAY FREE</div></div></div>`)
await browser.close()
console.log('ok')

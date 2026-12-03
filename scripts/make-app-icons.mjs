import { chromium } from '@playwright/test'
const out = process.argv[2]
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 400, height: 800 } })
await page.goto('http://localhost:4175/fun-with-flags/')
await page.waitForSelector('svg.cutout')
// Freeze the mascot (no sway) and grab his SVG markup with the paper filter
const svg = await page.evaluate(() => {
  const s = document.querySelector('svg.cutout')
  s.querySelectorAll('[class]').forEach((n) => n.removeAttribute('class'))
  s.removeAttribute('class')
  return s.outerHTML.replaceAll('var(--color-accent)', '#b8461a')
})
const fonts = `@font-face{font-family:VT;src:url(http://localhost:4175/fun-with-flags/assets/${await page.evaluate(() => [...document.styleSheets].flatMap(s=>{try{return [...s.cssRules]}catch{return []}}).map(r=>r.cssText).find(t=>t.includes('VT323'))?.match(/vt323[^)]*\.woff2/)?.[0] ?? '')})}`
const make = async (name, w, h, body) => {
  const p = await browser.newPage({ viewport: { width: w, height: h } })
  await p.setContent(`<html><body style="margin:0;width:${w}px;height:${h}px;overflow:hidden">${body}</body></html>`)
  await p.waitForTimeout(150)
  await p.screenshot({ path: `${out}/${name}`, omitBackground: name.includes('foreground') })
  await p.close()
}
const mascot = (size, extra = '') => svg.replace(/width="[\d.]+"/, `width="${size * 0.8}"`).replace(/height="[\d.]+"/, `height="${size}"${extra}`)
const lines = 'background-image:repeating-linear-gradient(to bottom, rgba(0,0,0,.035) 0 1px, transparent 1px 4px)'
// Full icon (iOS + fallback): cream paper, Moonpie, orange ground
await make('icon-only.png', 1024, 1024, `<div style="width:1024px;height:1024px;background:#f3ebde;${lines};display:flex;align-items:flex-end;justify-content:center;position:relative">
  <div style="position:absolute;left:0;right:0;bottom:0;height:250px;background:#b8461a"></div>
  <div style="position:relative;margin-bottom:-10px">${mascot(860)}</div></div>`)
// Android adaptive icon: foreground (mascot, transparent, inside the safe zone) + background
await make('icon-foreground.png', 1024, 1024, `<div style="width:1024px;height:1024px;display:flex;align-items:center;justify-content:center">${mascot(560)}</div>`)
await make('icon-background.png', 1024, 1024, `<div style="width:1024px;height:1024px;background:#f3ebde;${lines}"></div>`)
// Launch screen: mascot + title on paper
const splash = (bg, fg) => `<div style="width:2732px;height:2732px;background:${bg};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:40px">
  ${mascot(700)}<div style="font:700 120px ui-monospace,Menlo,monospace;letter-spacing:4px;color:${fg}"><span style="color:#b8461a">&gt;</span> FUN WITH FLAGS</div></div>`
await make('splash.png', 2732, 2732, splash('#f3ebde', '#1d1812'))
await make('splash-dark.png', 2732, 2732, splash('#1a1918', '#f2efe8'))
await browser.close()
console.log('ok')

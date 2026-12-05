import { expect, type Page } from '@playwright/test'
import countries from '../src/data/countries.json' with { type: 'json' }

export const byCode = Object.fromEntries(countries.map((c) => [c.code.toLowerCase(), c]))
export const byName = Object.fromEntries(countries.map((c) => [c.name.toLowerCase(), c]))

/** Collect console errors and page crashes; call `assertClean()` at the end of a test */
export function watchConsole(page: Page) {
  const errors: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('pageerror', (e) => errors.push(String(e)))
  return { assertClean: () => expect(errors, errors.join('\n')).toEqual([]) }
}

/** No sideways scrolling on the current screen */
export async function expectNoSideScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow, 'page scrolls sideways').toBeLessThanOrEqual(1)
}

export const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).first()
/** The big Play / Start button on the setup screen (its accessible name includes CSS-added brackets) */
export const startButton = (page: Page) => page.locator('main > div.fixed button.btn-primary')

/** Open a game's setup from Home and pick filters */
export async function setupGame(
  page: Page,
  tile: RegExp,
  opts: { continent?: string; difficulty?: 'Easy' | 'Medium' | 'Hard'; count?: string } = {},
) {
  await page.locator('section[aria-label="Quiz modes"] button', { hasText: tile }).click()
  await button(page, 'All continents').click()
  if (opts.continent) await button(page, opts.continent).click()
  if (opts.difficulty) await page.getByRole('radio', { name: new RegExp(`^${opts.difficulty}`, 'i') }).click()
  if (opts.count) await page.locator('main .chip', { hasText: new RegExp(`^${opts.count}$`, 'i') }).click()
}

/** The country the current multiple-choice question is about */
export async function currentCountry(page: Page) {
  const prompt = page.locator('main section .card .display')
  if (await prompt.count()) return byName[(await prompt.textContent())!.trim().toLowerCase()]
  const src = await page.locator('main section img').first().getAttribute('src')
  return byCode[src!.match(/flags\/(\w\w)\.svg/)![1]]
}

/** Index (1-4) of the right or a wrong option for the current question */
export async function optionIndex(page: Page, correct: boolean) {
  const c = await currentCountry(page)
  const opts = page.locator('main section .grid > button')
  const n = await opts.count()
  const isCapital = (await page.locator('main section p', { hasText: /capital of/i }).count()) > 0
  for (let i = 0; i < n; i++) {
    const o = opts.nth(i)
    const img = o.locator('img')
    let match: boolean
    if (await img.count()) match = (await img.getAttribute('src'))!.endsWith(`/${c.code.toLowerCase()}.svg`)
    else match = (await o.textContent())!.trim().toLowerCase() === (isCapital ? c.capitals[0] : c.name).toLowerCase()
    if (match === correct) return i + 1
  }
  throw new Error('no matching option')
}

/** Answer the current question by keyboard, then press Enter to skip the reading pause */
/** Wait until the next card has finished swishing in and can be answered */
export async function waitForQuestion(page: Page) {
  // The quiz screen loads on demand: wait until it's actually showing (its Quit button), not the screen before it
  await expect(page.getByRole('button', { name: /quit game/i })).toBeVisible()
  await expect(page.locator('main section .grid > button').first()).toBeVisible()
  await expect(page.locator('.card-swish-out')).toHaveCount(0)
  await expect(page.locator('main section .grid > button[disabled]')).toHaveCount(0)
}

export async function answer(page: Page, correct: boolean, { confirm = true } = {}) {
  await waitForQuestion(page)
  const counterBefore = await page.locator('header').textContent()
  await page.keyboard.press(String(await optionIndex(page, correct)))
  await expect(page.locator('main section .grid > button.is-right')).toHaveCount(1)
  if (confirm) await page.keyboard.press('Enter') // skip the reading pause
  return counterBefore
}

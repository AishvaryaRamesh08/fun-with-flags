import { expect, test, type Browser, type Page } from '@playwright/test'
import countries from '../src/data/countries.json' with { type: 'json' }

/** Online play against the local worker: rooms with friends, and 1v1 matchmaking. Run: npm run e2e:mp */

const all = countries as { code: string; name: string }[]

/** The right option's code for the question on screen: a flag to name, or a name to pick the flag for */
async function rightCode(page: Page) {
  const prompt = page.getByText('Which flag belongs to')
  if (await prompt.isVisible()) {
    const name = (await prompt.locator('xpath=following-sibling::p[1]').textContent())!.trim()
    return all.find((c) => c.name === name)!.code
  }
  const src = (await page.locator('main .mx-auto img[src*="flags/"]').first().getAttribute('src'))!
  return src.match(/flags\/(\w\w)\.svg/)![1].toUpperCase()
}
const options = (page: Page) => page.getByRole('group', { name: 'Which country?' }).getByRole('button')

async function open(browser: Browser, name: string, errors: string[]) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.goto('/')
  await page.getByRole('button', { name: /play online/i }).click()
  await page.getByLabel('Your name').fill(name)
  return page
}

/** Play one question: Ana picks right, Ben picks wrong; both see the reveal */
async function playQuestion(ana: Page, ben: Page) {
  await expect(options(ana).first()).toBeEnabled({ timeout: 10_000 })
  await expect(options(ben).first()).toBeEnabled()
  const right = await rightCode(ana)
  expect(await rightCode(ben)).toBe(right)
  await ben.locator(`[data-code]:not([data-code="${right}"])`).first().click()
  await expect(ben.getByText('Locked in. Waiting for the others…')).toBeVisible()
  await ana.locator(`[data-code="${right}"]`).click()
  // Both have answered: the round ends early and shows the answer
  await expect(ben.locator(`[data-code="${right}"].is-right`)).toBeVisible({ timeout: 5000 })
  await expect(ben.locator('[data-code].is-wrong')).toHaveCount(1)
}

test('room with a code: join, host settings, play every question, podium', async ({ browser }) => {
  test.setTimeout(120_000)
  const errors: string[] = []
  const ana = await open(browser, 'Ana', errors)
  const ben = await open(browser, 'Ben', errors)
  await ana.getByRole('button', { name: 'Create a room' }).click()
  const code = (await ana.getByLabel(/^Room code/).textContent())!.trim()
  expect(code).toMatch(/^[A-Z0-9]{4}$/)
  await ben.getByLabel('Join with a code').fill(code)
  await ben.getByRole('button', { name: 'Join', exact: true }).click()
  await expect(ana.getByText('Ben')).toBeVisible()
  await expect(ben.getByText('Waiting for the host to start…')).toBeVisible()

  const flagsOf = (p: Page) => p.getByRole('radiogroup', { name: 'Flags' }).getByRole('radio', { name: '5', exact: true })
  await expect(flagsOf(ben)).toBeDisabled()
  await flagsOf(ana).click()
  await ana.getByRole('radio', { name: 'Easy' }).click()
  await expect(flagsOf(ben)).toHaveAttribute('aria-checked', 'true')
  await ana.getByRole('button', { name: 'Start the game' }).click()

  for (let q = 0; q < 5; q++) await playQuestion(ana, ben)

  await expect(ana.getByRole('region', { name: 'Podium' })).toBeVisible({ timeout: 10_000 })
  await expect(ben.getByText(/Flags you missed \(5\)/)).toBeVisible()
  await expect(ana.getByRole('heading', { name: 'Final scores' }).locator('..').locator('li').first()).toContainText('Ana')
  expect(errors, errors.join('\n')).toEqual([])
})

/** Both players search; returns once the first duel question is on screen for both */
async function duel(browser: Browser, errors: string[]) {
  const ana = await open(browser, 'Ana', errors)
  await ana.getByRole('button', { name: 'Find a match' }).click()
  await expect(ana.getByText('Looking for an opponent…')).toBeVisible()
  const ben = await open(browser, 'Ben', errors)
  await ben.getByRole('button', { name: 'Find a match' }).click()
  await expect(options(ana).first()).toBeEnabled({ timeout: 15_000 })
  await expect(options(ben).first()).toBeEnabled()
  return { ana, ben }
}
const pickRight = async (page: Page) => page.locator(`[data-code="${await rightCode(page)}"]`).click()
const pickWrong = async (page: Page) => page.locator(`[data-code]:not([data-code="${await rightCode(page)}"])`).first().click()

test('duel: paired 1v1 at once; both right moves straight on; one wrong decides it', async ({ browser }) => {
  test.setTimeout(90_000)
  const errors: string[] = []
  const { ana, ben } = await duel(browser, errors)
  // You vs opponent, a 10-second clock, same question for both
  await expect(ana.getByLabel('Duel')).toContainText('Ana')
  await expect(ana.getByLabel('Duel')).toContainText('Ben')
  await expect(ana.getByRole('timer')).toHaveAccessibleName(/^(9|10) seconds left$/)
  expect(await rightCode(ana)).toBe(await rightCode(ben))
  // Ana answers first and waits for Ben
  await pickRight(ana)
  await expect(ana.getByText('Locked in. Waiting for your opponent…')).toBeVisible()
  await expect(ben.getByLabel('Duel')).toContainText('Locked in')
  await pickRight(ben)
  // Both right: the next question follows almost at once (no long pause), streak 1
  await expect(ana.getByLabel('Duel')).toContainText('Streak 1', { timeout: 2000 })
  await expect(options(ana).first()).toBeEnabled({ timeout: 2500 })
  // Ana right, Ben wrong: Ana wins
  await pickRight(ana)
  await pickWrong(ben)
  await expect(ana.getByRole('region', { name: 'Duel result' })).toContainText('You win!')
  await expect(ben.getByRole('region', { name: 'Duel result' })).toContainText('You lose')
  await expect(ben.getByText('You picked')).toBeVisible()
  // The streak counts questions both got right (one here), not points
  await expect(ana.getByRole('region', { name: 'Duel result' })).toContainText('Streak: 1 flag both right')
  // A third player searching waits for their own opponent
  const cyd = await open(browser, 'Cyd', errors)
  await cyd.getByRole('button', { name: 'Find a match' }).click()
  await expect(cyd.getByText('Looking for an opponent…')).toBeVisible()
  await cyd.getByRole('button', { name: 'Cancel' }).click()
  expect(errors, errors.join('\n')).toEqual([])
})

test('duel: both wrong means both lose; no answers means a tie', async ({ browser }) => {
  test.setTimeout(90_000)
  const errors: string[] = []
  const one = await duel(browser, errors)
  await pickWrong(one.ana)
  await pickWrong(one.ben)
  await expect(one.ana.getByRole('region', { name: 'Duel result' })).toContainText('You both lost')
  await expect(one.ben.getByRole('region', { name: 'Duel result' })).toContainText('You both lost')
  const two = await duel(browser, errors)
  await expect(two.ana.getByRole('region', { name: 'Duel result' })).toContainText('It’s a tie', { timeout: 14_000 })
  expect(errors, errors.join('\n')).toEqual([])
})

test('a bad code is refused, and reconnecting keeps your place', async ({ browser }) => {
  const page = await open(browser, 'Eve', [])
  await page.getByLabel('Join with a code').fill('ZZZZ')
  await page.getByRole('button', { name: 'Join', exact: true }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByRole('button', { name: 'Create a room' }).click()
  const code = (await page.getByLabel(/^Room code/).textContent())!.trim()
  await page.reload()
  await page.getByRole('button', { name: 'Join', exact: true }).click()
  await expect(page.getByLabel(/^Room code/)).toHaveText(code)
  await expect(page.getByText('host', { exact: true })).toBeVisible()
})

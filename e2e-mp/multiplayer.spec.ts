import { expect, test, type Page } from '@playwright/test'
import countries from '../src/data/countries.json' with { type: 'json' }

/** Two players in separate browsers play a whole online game against the local worker (npm run cf:dev). */

const nameOfFlagOnScreen = async (page: Page) => {
  const src = (await page.locator('main img[src*="flags/"]').first().getAttribute('src'))!
  const code = src.match(/flags\/(\w\w)\.svg/)![1].toUpperCase()
  return (countries as { code: string; name: string }[]).find((c) => c.code === code)!.name
}

test('two players: create, join by code, play every round, see the podium', async ({ browser }) => {
  test.setTimeout(120_000)
  const errors: string[] = []
  const open = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } })
    const page = await ctx.newPage()
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    await page.goto('/')
    await page.getByRole('button', { name: /play online/i }).click()
    return page
  }
  const ana = await open()
  const ben = await open()

  // Ana creates a room
  await ana.getByLabel('Your name').fill('Ana')
  await ana.getByRole('button', { name: 'Create a room' }).click()
  const codeText = await ana.getByLabel(/^Room code/).textContent()
  const code = codeText!.trim()
  expect(code).toMatch(/^[A-Z0-9]{4}$/)
  expect(ana.url()).toContain(`room=${code}`)

  // Ben joins with the code
  await ben.getByLabel('Your name').fill('Ben')
  await ben.getByLabel('Join with a code').fill(code)
  await ben.getByRole('button', { name: 'Join', exact: true }).click()
  await expect(ana.getByText('Ben')).toBeVisible()
  await expect(ben.getByText('Ana')).toBeVisible()
  await expect(ben.getByText('Waiting for the host to start…')).toBeVisible()

  // Only the host can change settings; Ben sees them change
  const flagsOf = (p: Page) => p.getByRole('radiogroup', { name: 'Flags' }).getByRole('radio', { name: '5', exact: true })
  await expect(flagsOf(ben)).toBeDisabled()
  await flagsOf(ana).click()
  await ana.getByRole('radio', { name: '10s' }).click()
  await ana.getByRole('radio', { name: 'Easy' }).click()
  await expect(flagsOf(ben)).toHaveAttribute('aria-checked', 'true')

  await ana.getByRole('button', { name: 'Start the game' }).click()

  for (let round = 1; round <= 5; round++) {
    // Both see the same flag
    await expect(ana.getByLabel('Your answer')).toBeEnabled({ timeout: 10_000 })
    await expect(ben.getByLabel('Your answer')).toBeEnabled()
    const answer = await nameOfFlagOnScreen(ana)
    expect(await nameOfFlagOnScreen(ben)).toBe(answer)
    // Ben guesses wrong three times (out of tries), Ana answers right
    for (let i = 0; i < 3; i++) {
      await ben.getByLabel('Your answer').fill('Atlantis')
      await ben.getByLabel('Your answer').press('Enter')
      await ben.waitForTimeout(150)
    }
    await expect(ben.getByLabel('Your answer')).toBeDisabled()
    await ana.getByLabel('Your answer').fill(answer.toLowerCase())
    await ana.getByLabel('Your answer').press('Enter')
    // Everyone has answered, so the round ends early and shows the answer
    await expect(ben.getByText('It was')).toBeVisible({ timeout: 5000 })
    await expect(ben.getByText(answer, { exact: true }).first()).toBeVisible()
  }

  // Final standings: Ana wins, Ben sees the flags he missed
  await expect(ana.getByRole('region', { name: 'Podium' })).toBeVisible({ timeout: 10_000 })
  await expect(ben.getByText(/Flags you missed \(5\)/)).toBeVisible()
  const scores = ana.getByRole('heading', { name: 'Final scores' }).locator('..').locator('li')
  await expect(scores.first()).toContainText('Ana')
  await expect(ben.getByText('Waiting for the host…')).toBeVisible()
  expect(errors, errors.join('\n')).toEqual([])
})

test('quick play puts two strangers in the same room', async ({ browser }) => {
  const join = async (name: string) => {
    const page = await (await browser.newContext()).newPage()
    await page.goto('/')
    await page.getByRole('button', { name: /play online/i }).click()
    await page.getByLabel('Your name').fill(name)
    await page.getByRole('button', { name: 'Quick play' }).click()
    return page
  }
  const a = await join('Cyd')
  const b = await join('Dee')
  const codeA = (await a.getByLabel(/^Room code/).textContent())!.trim()
  const codeB = (await b.getByLabel(/^Room code/).textContent())!.trim()
  expect(codeA).toBe(codeB)
  await expect(a.getByText('Dee')).toBeVisible()
})

test('a bad code is refused, and reconnecting keeps your place', async ({ browser }) => {
  const page = await (await browser.newContext()).newPage()
  await page.goto('/')
  await page.getByRole('button', { name: /play online/i }).click()
  await page.getByLabel('Your name').fill('Eve')
  await page.getByLabel('Join with a code').fill('ZZZZ')
  await page.getByRole('button', { name: 'Join', exact: true }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByRole('button', { name: 'Create a room' }).click()
  const code = (await page.getByLabel(/^Room code/).textContent())!.trim()
  // Refresh: the invite link brings you back into the same room as host
  await page.reload()
  await page.getByRole('button', { name: 'Join', exact: true }).click()
  await expect(page.getByLabel(/^Room code/)).toHaveText(code)
  await expect(page.getByText('host')).toBeVisible()
})

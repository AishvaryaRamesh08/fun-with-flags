import { expect, test } from '@playwright/test'
import { answer, button, byCode, expectNoSideScroll, optionIndex, setupGame, startButton, waitForQuestion, watchConsole } from './helpers'

test.beforeEach(async ({ page }) => {
  page.on('dialog', (d) => d.accept()) // "Quit this game?" etc.
  await page.goto('./')
})

test('home loads with all games, Moonpie greets you, no errors', async ({ page }) => {
  const con = watchConsole(page)
  await expect(page.getByRole('heading', { name: /fun with flags/i })).toBeVisible()
  await expect(page.locator('section[aria-label="Quiz modes"] button')).toHaveCount(4)
  await expect(page.locator('.panda-bubble')).toContainText(/Fun with Flags|disappointment/)
  await expect(page.getByRole('img', { name: /Moonpie/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Aishvarya Ramesh' })).toBeVisible()
  await expect(page.locator('footer').getByRole('link', { name: 'Portfolio' })).toHaveAttribute('href', 'https://aishvaryaramesh08.github.io/')
  // Home fits on one screen, no scrolling
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true)
  await expectNoSideScroll(page)
  con.assertClean()
})

test('Guess the Country: a perfect round ends on results with your best saved', async ({ page }) => {
  const con = watchConsole(page)
  await setupGame(page, /guess the country/i, { continent: 'Europe', difficulty: 'Easy', count: '10' })
  await startButton(page).click()
  const seen = new Set<string>()
  for (let i = 0; i < 10; i++) {
    await waitForQuestion(page)
    const src = await page.locator('main section img').first().getAttribute('src')
    seen.add(src!)
    expect(byCode[src!.match(/flags\/(\w\w)\.svg/)![1]].continent).toBe('Europe')
    await answer(page, true)
  }
  expect(seen.size, 'a country repeated').toBe(10)
  await expect(page.locator('.text-7xl')).toHaveText('10/10')
  await expect(page.getByRole('img', { name: /rolling his eyes/ })).toBeVisible() // perfect score = eye-roll
  await expectNoSideScroll(page)
  // Best score shows on the same filters
  await button(page, /home/i).click()
  await setupGame(page, /guess the country/i, { continent: 'Europe', difficulty: 'Easy' })
  await expect(page.getByText(/your best here: 100%/i)).toBeVisible()
  con.assertClean()
})

test('Find the Flag: a wrong answer is marked, explained, and goes to the Review deck', async ({ page }) => {
  const con = watchConsole(page)
  await setupGame(page, /find the flag/i, { continent: 'Africa', difficulty: 'Hard', count: '10' })
  await startButton(page).click()
  await waitForQuestion(page)
  await page.locator('main section .grid > button').nth((await optionIndex(page, false)) - 1).click()
  await expect(page.locator('main section .grid > button.is-wrong')).toHaveCount(1)
  await expect(page.locator('main section .grid > button.is-right')).toHaveCount(1)
  await expect(page.getByRole('img', { name: /face-palming/ })).toBeVisible()
  await expect(page.locator('.panda-bubble')).not.toBeEmpty()
  await page.getByRole('button', { name: /quit game/i }).click()
  // Review badge on Home now counts at least one flag
  await expect(page.locator('main button', { hasText: /review/i }).locator('.absolute')).toHaveText(/^[1-9]\d*$/)
  con.assertClean()
})

test('Capitals: answers are capital cities and a round can be completed', async ({ page }) => {
  const con = watchConsole(page)
  await setupGame(page, /capitals/i, { continent: 'South America', difficulty: 'Easy', count: '10' })
  await startButton(page).click()
  await expect(page.locator('main section p', { hasText: /capital of/i })).toBeVisible()
  for (let i = 0; i < 5; i++) await answer(page, i % 2 === 0)
  await expect(page.locator('.text-7xl')).toHaveText('3/5')
  con.assertClean()
})

test('Blitz: timer runs, countries never repeat, and it ends early when the pool runs out', async ({ page }) => {
  const con = watchConsole(page)
  await page.getByRole('button', { name: /^Blitz/ }).click()
  await button(page, 'All continents').click()
  await button(page, 'Oceania').click()
  await page.getByRole('radio', { name: /^Easy/i }).click()
  await startButton(page).click()
  await expect(page.getByText(/^\d+s$/)).toBeVisible()
  for (let i = 0; i < 4; i++) await answer(page, true)
  await expect(page.locator('.text-7xl')).toBeVisible() // results after 4 of 4
  await expect(page.getByText(/4 of 4 right/)).toBeVisible()
  con.assertClean()
})

test('Type It: exact, partial and typo answers are accepted; a full round finishes at 100%', async ({ page }) => {
  const con = watchConsole(page)
  await page.locator('section[aria-label="Quiz modes"] button', { hasText: /type it/i }).click()
  await button(page, 'All continents').click()
  await button(page, 'Oceania').click()
  await page.getByRole('radio', { name: /^Easy/i }).click()
  await startButton(page).click()
  const tiles = page.locator('main ul li')
  await expect(tiles).toHaveCount(4)
  const inputs = page.locator('main ul input')
  // a wrong answer stays open
  await inputs.first().fill('Atlantis')
  await inputs.first().press('Enter')
  await expect(inputs).toHaveCount(4)
  // answer every flag by its real name, using a typo for one (accepted on Enter)
  for (let i = 0; i < 4; i++) {
    const tile = tiles.filter({ has: page.locator('input') }).first()
    const code = (await tile.locator('img').getAttribute('src'))!.match(/flags\/(\w\w)\.svg/)![1]
    const name = byCode[code].name
    const input = tile.locator('input')
    if (i === 0 && name.length > 6) {
      await input.fill(name.slice(0, -2) + name.at(-1)) // drop one letter
      await input.press('Enter')
    } else await input.fill(name)
  }
  await expect(page.locator('.text-7xl')).toHaveText('4/4', { timeout: 5000 })
  con.assertClean()
})

test('Flashcards: flip, hint and fun fact, and only one grid card open at a time', async ({ page }) => {
  const con = watchConsole(page)
  await page.getByRole('button', { name: /flashcards/i }).click()
  await page.getByRole('radio', { name: /one at a time/i }).click()
  const card = page.locator('.flip-card').first()
  await card.click()
  await expect(card).toHaveClass(/flipped/)
  await card.getByRole('button', { name: /show hint/i }).click()
  await expect(card.getByRole('dialog')).toContainText(/remember it/i)
  await card.getByRole('dialog').click()
  await card.getByRole('button', { name: /show fun fact/i }).click()
  await expect(card.getByRole('dialog')).toContainText(/fun fact/i)
  await expect(card).toHaveClass(/flipped/) // opening extras never flips the card back
  await page.getByRole('radio', { name: /all flags/i }).click()
  const tiles = page.locator('.flip-card')
  await expect(tiles).toHaveCount(195)
  await tiles.nth(0).click()
  await tiles.nth(5).click()
  await expect(page.locator('.flip-card.flipped')).toHaveCount(1)
  await expectNoSideScroll(page)
  con.assertClean()
})

test('Settings: theme and pace are remembered after a reload', async ({ page }) => {
  const con = watchConsole(page)
  await page.getByRole('button', { name: /stats and settings/i }).click()
  await page.getByRole('radio', { name: /bubblegum/i }).click()
  await page.getByRole('radio', { name: /^fast/i }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'bubblegum')
  await page.getByRole('button', { name: /stats and settings/i }).click()
  await expect(page.getByRole('radio', { name: /^fast/i })).toHaveAttribute('aria-checked', 'true')
  con.assertClean()
})

test('Back button from any screen returns Home instead of leaving the app', async ({ page }) => {
  await page.locator('section[aria-label="Quiz modes"] button', { hasText: /capitals/i }).click()
  await startButton(page).click()
  await page.goBack()
  await expect(page.locator('section[aria-label="Quiz modes"]')).toBeVisible()
  await expect(page).toHaveURL(/\/$/)
})

test('every screen fits the width with no sideways scrolling', async ({ page }) => {
  for (const tile of [/guess the country/i, /find the flag/i, /type it/i, /capitals/i]) {
    await page.locator('section[aria-label="Quiz modes"] button', { hasText: tile }).click()
    await expectNoSideScroll(page)
    await page.getByRole('button', { name: /^back$/i }).first().click()
  }
  await page.getByRole('button', { name: /stats and settings/i }).click()
  await expectNoSideScroll(page)
})

test('Moonpie: poking him reacts without skipping the question, and he nags when you stall', async ({ page }) => {
  const con = watchConsole(page)
  await page.clock.install()
  await setupGame(page, /guess the country/i, { continent: 'Europe', difficulty: 'Easy', count: '10' })
  await startButton(page).click()
  await waitForQuestion(page)
  const poke = page.getByRole('button', { name: /poke moonpie/i })
  await poke.click()
  await expect(page.locator('.panda-bubble')).not.toBeEmpty()
  // Answer, then poke during the pause: the answered card must stay put
  await answer(page, false, { confirm: false })
  const before = await page.locator('main section img').first().getAttribute('src')
  await poke.click()
  await expect(page.locator('main section .grid > button.is-wrong')).toHaveCount(1)
  expect(await page.locator('main section img').first().getAttribute('src')).toBe(before)
  // Next question; sit there and he gets bored
  await page.keyboard.press('Enter')
  await waitForQuestion(page)
  await page.clock.runFor(10_000)
  await expect(page.getByRole('img', { name: /rolling his eyes/ })).toBeVisible()
  await expect(page.locator('.panda-bubble')).not.toBeEmpty()
  con.assertClean()
})

test('Results: report card with a grade, and titles show on Home and Stats', async ({ page }) => {
  const con = watchConsole(page)
  await setupGame(page, /capitals/i, { continent: 'South America', difficulty: 'Easy', count: '10' })
  await startButton(page).click()
  for (let i = 0; i < 5; i++) await answer(page, i % 2 === 0)
  const card = page.getByLabel('Moonpie’s report card')
  await expect(card.getByLabel('Grade C')).toHaveText('C') // 3 of 5
  await expect(card.getByText('Needs work')).toBeVisible()
  await expect(card.getByRole('button', { name: /share report card/i })).toBeVisible()
  await expectNoSideScroll(page)
  await button(page, /home/i).click()
  await expect(page.getByText('Flag Toddler')).toBeVisible()
  await page.getByRole('button', { name: /stats and settings/i }).click()
  await expect(page.getByRole('heading', { name: 'Titles' })).toBeVisible()
  await expect(page.getByText('Flag Toddler (you)')).toBeVisible()
  con.assertClean()
})

test('Timer: an unanswered question times out and counts as wrong; Type It gets one clock', async ({ page }) => {
  const con = watchConsole(page)
  await setupGame(page, /guess the country/i, { continent: 'Europe', difficulty: 'Easy', count: '10' })
  await page.getByRole('radio', { name: '5s', exact: true }).click()
  await page.clock.install()
  await startButton(page).click()
  await waitForQuestion(page)
  await expect(page.getByRole('timer')).toHaveAccessibleName(/^[45] seconds left$/)
  await page.clock.runFor(5_500)
  await expect(page.getByRole('status').filter({ hasText: 'Time’s up' })).toBeVisible()
  await expect(page.locator('main section .grid > button.is-right')).toHaveCount(1)
  // Continue moves on, and the next question has a fresh clock
  await page.getByRole('button', { name: 'Continue' }).click()
  await waitForQuestion(page)
  await expect(page.getByRole('timer')).toHaveAccessibleName(/^[45] seconds left$/)
  await page.getByRole('button', { name: /quit game/i }).click()
  // Type It: 5s per flag x 4 Oceania flags = 0:20 for the page
  await page.locator('section[aria-label="Quiz modes"] button', { hasText: /type it/i }).click()
  await button(page, 'All continents').click()
  await button(page, 'Oceania').click()
  await page.getByRole('radio', { name: /^Easy/i }).click()
  await page.getByRole('radio', { name: '5s', exact: true }).click()
  await startButton(page).click()
  await expect(page.getByRole('timer')).toContainText(/0:(20|19)/)
  await page.clock.runFor(21_000)
  await expect(page.getByRole('button', { name: /see results/i })).toBeVisible()
  con.assertClean()
})

test('Meet the developer: the GitHub button and the footer credit open a card with every link', async ({ page }) => {
  const con = watchConsole(page)
  const card = page.getByRole('dialog', { name: 'Meet the developer' })
  const checkLinks = async () => {
    await expect(card).toBeVisible()
    await expect(card.getByRole('link', { name: /portfolio/i })).toHaveAttribute('href', 'https://aishvaryaramesh08.github.io/')
    await expect(card.getByRole('link', { name: /linkedin/i })).toHaveAttribute('href', 'https://www.linkedin.com/in/aishvarya-ramesh/')
    await expect(card.getByRole('link', { name: /github/i })).toHaveAttribute('href', 'https://github.com/AishvaryaRamesh08/fun-with-flags')
    await expect(card.getByRole('link')).toHaveCount(3)
  }
  // Top bar on Home
  await page.getByRole('button', { name: 'Meet the developer' }).click()
  await checkLinks()
  await page.keyboard.press('Escape')
  await expect(card).toBeHidden()
  // Footer credit on Home
  await page.getByRole('button', { name: 'Aishvarya Ramesh' }).click()
  await checkLinks()
  await card.getByRole('button', { name: 'Close' }).click()
  await expect(card).toBeHidden()
  // Top bar on another screen, and the footer links
  await page.getByRole('button', { name: /stats and settings/i }).click()
  await page.getByRole('button', { name: 'Meet the developer' }).click()
  await checkLinks()
  await page.keyboard.press('Escape')
  await expect(page.locator('footer').getByRole('link', { name: 'LinkedIn' })).toHaveAttribute('href', 'https://www.linkedin.com/in/aishvarya-ramesh/')
  con.assertClean()
})

test('Globe: explore a country, then play Name it and Find it', async ({ page }) => {
  test.setTimeout(90_000)
  const con = watchConsole(page)
  await page.getByRole('button', { name: 'Globe' }).click()
  await expect(page.getByText('Inflating the planet…')).toBeHidden({ timeout: 45_000 })
  // Explore: search flies to the country and opens its details
  await page.getByRole('textbox', { name: 'Search a country' }).fill('japan')
  await page.keyboard.press('Enter')
  const info = page.getByRole('complementary', { name: 'About Japan' })
  await expect(info).toBeVisible()
  await expect(info.getByText('Tokyo').first()).toBeVisible()
  await expect(info.getByText('Japanese yen (¥)')).toBeVisible()
  await info.getByRole('button', { name: 'Close' }).click()
  await expect(info).toBeHidden()
  // Land that isn't one of the 195 says who it belongs to, and links there
  await page.getByRole('textbox', { name: 'Search a country' }).fill('greenland')
  await page.keyboard.press('Enter')
  const gl = page.getByRole('complementary', { name: 'About Greenland' })
  await expect(gl).toContainText('Autonomous territory of Denmark')
  await gl.getByRole('button', { name: 'Show Denmark' }).click()
  await expect(page.getByRole('complementary', { name: 'About Denmark' })).toBeVisible()
  await page.keyboard.press('Escape')
  // A tiny country's ring opens its details too (and they stay open)
  await page.getByRole('textbox', { name: 'Search a country' }).fill('maldives')
  await page.keyboard.press('Enter')
  await page.getByRole('complementary', { name: 'About Maldives' }).getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Maldives', exact: true }).click()
  await page.waitForTimeout(500)
  await expect(page.getByRole('complementary', { name: 'About Maldives' })).toBeVisible()
  await page.keyboard.press('Escape')
  // Name it: four choices, answer with a key, feedback, continue
  await page.getByRole('tab', { name: 'Name it' }).click()
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.getByText(/Name the glowing country · 1\/10/)).toBeVisible()
  await page.keyboard.press('1')
  await expect(page.getByRole('status')).toBeVisible()
  // It moves on by itself (no Continue click)
  await expect(page.getByText(/· 2\/10/)).toBeVisible({ timeout: 8000 })
  // Find it (cities): skip shows the answer and scores nothing
  await page.getByRole('tab', { name: 'Find it' }).click()
  await page.getByRole('radio', { name: 'Cities' }).click()
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.getByText(/Find the city · 1\/10/)).toBeVisible()
  await page.getByRole('button', { name: 'Skip' }).click()
  await expect(page.getByRole('status').getByText('Skipped')).toBeVisible()
  // Timer: run out of time on a question
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('tab', { name: 'Name it' }).click()
  await page.getByRole('radio', { name: '5s', exact: true }).click()
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.getByRole('timer')).toBeVisible()
  await expect(page.getByRole('status').getByText('Time’s up')).toBeVisible({ timeout: 9000 })
  // Back home
  await page.getByRole('button', { name: 'Back to home' }).click()
  await expect(page.getByRole('heading', { name: /fun with flags/i })).toBeVisible()
  con.assertClean()
})

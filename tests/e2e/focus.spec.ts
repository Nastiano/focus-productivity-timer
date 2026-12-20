import { expect, test, type Page } from '@playwright/test'

const MIN = 60_000
const DAY = 24 * 60 * MIN

function trackErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  return errors
}

const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)

/** Runs one whole focus session on a simulated clock, then skips the break. */
async function focusSession(page: Page) {
  await page.getByRole('button', { name: 'Start' }).click()
  await page.clock.fastForward(25 * MIN + 1000)
  await expect(page.getByTestId('timer')).toHaveAttribute('data-phase', /short|long/)
  await page.keyboard.press('s')
  await expect(page.getByTestId('timer')).toHaveAttribute('data-phase', 'focus')
}

async function addTask(page: Page, title: string) {
  await page.getByLabel('New task').fill(title)
  await page.getByRole('button', { name: 'Add task' }).click()
}

const NOON = new Date(2026, 11, 20, 12, 0, 0)

test('a full focus session on a simulated clock is recorded and shown in the statistics', async ({ page }) => {
  const errors = trackErrors(page)
  await page.clock.install({ time: NOON })
  await page.goto('./')
  await expect(page.getByTestId('clock')).toHaveText('25:00')
  await addTask(page, 'Write the report')
  await page.getByRole('button', { name: 'Work on Write the report' }).click()
  await page.getByRole('button', { name: 'Start' }).click()
  await page.clock.runFor(5 * MIN)
  await expect(page.getByTestId('clock')).toHaveText('20:00')
  await page.clock.fastForward(20 * MIN + 1000)
  await expect(page.getByTestId('timer')).toHaveAttribute('data-phase', 'short')
  await expect(page.getByTestId('totals')).toContainText('25 min')
  await expect(page.getByTestId('by-task')).toContainText('Write the report')
  await fits(page)
  expect(errors).toEqual([])
})

test('a week of sessions fills the charts; layout fits and has no errors', async ({ page }) => {
  const errors = trackErrors(page)
  await page.clock.install({ time: new Date(NOON.getTime() - 6 * DAY) })
  await page.goto('./')
  await addTask(page, 'Write the report')
  await addTask(page, 'Review pull requests')
  await addTask(page, 'Study for the exam')
  const plan = [2, 3, 0, 4, 3, 2, 1]
  const titles = ['Write the report', 'Review pull requests', 'Study for the exam']
  for (let day = 0; day < 7; day++) {
    for (let n = 0; n < plan[day]; n++) {
      const pick = page.getByRole('button', { name: `Work on ${titles[(day + n) % 3]}` })
      if ((await pick.getAttribute('aria-pressed')) !== 'true') await pick.click()
      await focusSession(page)
    }
    await page.clock.setSystemTime(new Date(NOON.getTime() - (5 - day) * DAY))
  }
  await page.getByRole('button', { name: 'Work on Write the report' }).click()
  await expect(page.getByTestId('week-chart').locator('.recharts-bar-rectangle')).toHaveCount(6) // the day with no sessions draws no bar
  await expect(page.getByTestId('by-task').locator('tbody tr')).toHaveCount(3)
  await fits(page)
  await page.screenshot({ path: `test-results/screens/full-${test.info().project.name}.png`, fullPage: true })
  expect(errors).toEqual([])
})

test('a running timer survives a reload and keeps counting', async ({ page }) => {
  await page.clock.install({ time: NOON })
  await page.goto('./')
  await page.getByRole('button', { name: 'Start' }).click()
  await page.clock.runFor(3 * MIN)
  await page.reload()
  await expect(page.getByTestId('timer')).toHaveAttribute('data-status', 'running')
  await expect(page.getByTestId('clock')).toHaveText('22:00')
})

test('settings change the length and dark Spanish keeps the page usable', async ({ page }) => {
  await page.clock.install({ time: NOON })
  await page.goto('./')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByLabel('Focus (minutes)').fill('50')
  await page.getByRole('button', { name: 'Save settings' }).click()
  await expect(page.getByTestId('clock')).toHaveText('50:00')
  await page.getByRole('button', { name: /Theme/ }).click() // system -> light
  await page.getByRole('button', { name: /Theme|Tema/ }).click() // light -> dark
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('button', { name: 'ES', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Iniciar', exact: true })).toBeVisible()
  await fits(page)
  await page.screenshot({ path: `test-results/screens/dark-es-${test.info().project.name}.png`, fullPage: true })
})

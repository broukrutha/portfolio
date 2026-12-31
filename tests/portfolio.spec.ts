import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('homepage, local files, links and responsive layouts', async ({ page, request }) => {
  const failures: string[] = []
  page.on('pageerror', (e) => failures.push(e.message))
  page.on('response', (r) => {
    if (!r.ok() && r.status() !== 304) failures.push(r.url())
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Broukrutha R')
  await expect(page.locator('.project')).toHaveCount(4)
  const pdf = await request.get((await page.locator('.resume').getAttribute('href')) as string)
  expect(pdf.headers()['content-type']).toContain('application/pdf')
  expect((await pdf.body()).toString('ascii', 0, 4)).toEqual('%PDF')
  await page.evaluate(() => document.fonts.ready)
  await page.getByRole('button', { name: 'List view' }).click()
  await expect(page.locator('.projects')).toHaveClass(/list/)
  await page.getByRole('button', { name: 'Grid view' }).click()
  await expect(page.locator('.projects')).not.toHaveClass(/list/)
  for (const width of [320, 360, 390, 580, 768, 980, 1280, 1580]) {
    await page.setViewportSize({ width, height: 808 })
    const bounds = await page.evaluate(() => ({
      doc: document.documentElement.scrollWidth,
      name: document.querySelector('h1')!.getBoundingClientRect().right,
    }))
    expect(bounds.doc).toBeLessThanOrEqual(width)
    expect(bounds.name).toBeLessThan(width)
  }
  await page.getByRole('link', { name: 'Contact', exact: true }).click()
  await page.getByRole('button', { name: 'Copy email address' }).click()
  await expect(page.locator('.copied')).toHaveText(/Email (copied|selected)/)
  expect(failures).toEqual([])
})

test('reduced motion, sculpture controls and keyboard access', async ({ page }) => {
  await page.goto('/')
  const shape = page.locator('#knot')
  const hash = async () => shape.evaluate((c: HTMLCanvasElement) => c.toDataURL().length)
  const before = await hash()
  await expect(page.getByRole('button', { name: 'Play animation' })).toBeVisible()
  expect(await hash()).toBe(before)
  await shape.press('ArrowRight')
  expect(await hash()).not.toBe(before)
  await page.getByRole('button', { name: 'Show next shape' }).click()
  await expect(page.locator('#figure')).toContainText('Orbit')
  await shape.press('Space')
  await expect(page.getByRole('button', { name: 'Pause animation' })).toBeVisible()
  await shape.press('Space')
})

test('case navigation, all four interactive examples and browser history', async ({ page }) => {
  await page.goto('/#work')
  const card = page.locator('a.project').first()
  await card.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toHaveAccessibleName('AI Calling Agent')
  await expect(dialog.locator('strong')).toHaveText('98.8% · 82 of 83')
  await dialog.getByText('Hybrid', { exact: true }).click()
  await expect(dialog.locator('strong')).toHaveText('95.2% · 79 of 83')
  await dialog.locator('.next').click()
  await expect(dialog).toHaveAccessibleName('AgentSphere')
  await dialog.getByText('Approve', { exact: true }).click()
  await expect(dialog.locator('strong')).toHaveText('Write approved')
  await dialog.getByText('Skip', { exact: true }).click()
  await expect(dialog.locator('strong')).toHaveText('Write skipped')
  await dialog.locator('.next').click()
  await expect(dialog).toHaveAccessibleName('PixVault')
  await dialog.getByRole('slider').press('End')
  await expect(dialog.locator('strong')).toContainText('0.977')
  await dialog.locator('.next').click()
  await expect(dialog).toHaveAccessibleName('Relay')
  await expect(dialog.locator('strong')).toHaveText('Clarification needed')
  await dialog.getByText('Yes', { exact: true }).click()
  await expect(dialog.locator('strong')).toHaveText('Booking confirmed')
  await dialog.getByText('STOP', { exact: true }).click()
  await expect(dialog.locator('strong')).toHaveText('Conversation stopped')
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  await expect(page).toHaveURL(/#work$/)
  await expect(card).toBeFocused()
  await page.goForward()
  await expect(dialog).toHaveAccessibleName('Relay')
  await page.goBack()
  await expect(dialog).not.toBeVisible()
})

test('mobile deep links and navigation', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/#agents')
  const modal = page.getByRole('dialog')
  await expect(modal).toBeVisible()
  expect(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.getByRole('button', { name: 'Close project' }).click()
  await expect(page).toHaveURL(/#work$/)
  await page.getByRole('button', { name: 'Open menu' }).click()
  await page.getByRole('link', { name: 'Experience', exact: true }).click()
  await expect(page.getByRole('navigation')).not.toBeVisible()
  await expect(page.locator('#experience h2')).toBeInViewport()
})

test('accessible page and dialogs', async ({ page }) => {
  for (const hash of ['', 'voice', 'agents', 'pixvault', 'relay']) {
    await page.goto('/#' + hash)
    await page.evaluate(() => document.fonts.ready)
    if (hash) await expect(page.getByRole('dialog')).toBeVisible()
    const checks = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    expect
      .soft(
        checks.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
        hash,
      )
      .toEqual([])
  }
})

test('readable with JavaScript disabled', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto('http://127.0.0.1:4181/')
  await expect(page.locator('h1')).toBeVisible()
  await expect(page.locator('.project').first()).toHaveAttribute(
    'href',
    /github.com\/broukrutha\/Ai-Calling-Agent/,
  )
  await expect(page.locator('.resume')).toBeVisible()
  await context.close()
})

test('motion responds to play, pause, pointer entry and keyboard navigation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  const knot = page.locator('#knot')
  const imageSize = () => knot.evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL().length)
  await page.getByRole('button', { name: 'Pause animation' }).click()
  const still = await imageSize()
  await page.waitForTimeout(100)
  expect(await imageSize()).toBe(still)
  await page.getByRole('button', { name: 'Play animation' }).click()
  await expect.poll(imageSize).not.toBe(still)
  await page.getByRole('button', { name: 'Pause animation' }).click()
  const print = page.locator('.voice .detail')
  await print.scrollIntoViewIfNeeded()
  const initial = await print.evaluate((c: HTMLCanvasElement) => c.toDataURL().length)
  await print.hover()
  await expect
    .poll(() => print.evaluate((c: HTMLCanvasElement) => c.toDataURL().length))
    .not.toBe(initial)
  await page.setViewportSize({ width: 390, height: 830 })
  const menu = page.locator('.menu')
  await menu.press('Enter')
  await expect(page.getByRole('link', { name: 'Work', exact: true })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu).toBeFocused()
})

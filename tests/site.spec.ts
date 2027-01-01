import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const cases = [
  { path: '/work/voice-agent/', name: 'AI Calling Agent', next: 'Relay' },
  { path: '/work/relay/', name: 'Relay', next: 'AgentSphere' },
  { path: '/work/agentsphere/', name: 'AgentSphere', next: 'PixVault' },
  { path: '/work/pixvault/', name: 'PixVault', next: 'AI Calling Agent' },
]
const pages = ['/', ...cases.map(({ path }) => path)]

/** Collects script errors and failed requests until the test ends. */
function watch(page: Page) {
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()))
  page.on('response', (response) => {
    if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`)
  })
  return problems
}

/** Loads the pictures that normally wait for scrolling. */
async function loadEverything(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready
    for (const image of document.images) image.loading = 'eager'
    await Promise.all([...document.images].map((image) => image.decode().catch(() => {})))
  })
}

test.describe('first screen', () => {
  for (const [width, height] of [
    [1366, 650],
    [1366, 768],
    [1440, 900],
    [1920, 1080],
    [390, 844],
  ] as const) {
    test(`shows who, what and the résumé at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.goto('/')
      await page.evaluate(() => document.fonts.ready)
      const main = page.getByRole('main')
      for (const item of [
        page.getByRole('heading', { level: 1, name: 'Broukrutha R' }),
        main.getByText('AI Specialist Intern at UBS'),
        main.getByText(/^May 2027/),
        main.getByText('2027 graduate roles in software engineering and applied AI'),
        main.getByRole('link', { name: 'Résumé (PDF)' }).first(),
      ])
        await expect(item).toBeInViewport({ ratio: 1 })
    })
  }
})

for (const path of pages) {
  test.describe(path, () => {
    test('loads every file and fits every screen', async ({ page }) => {
      const problems = watch(page)
      await page.goto(path)
      await loadEverything(page)
      const broken = await page.evaluate(() =>
        [...document.images].filter((image) => !image.naturalWidth).map((image) => image.currentSrc),
      )
      expect(broken).toEqual([])
      for (const width of [320, 360, 390, 640, 768, 860, 1024, 1280, 1920]) {
        await page.setViewportSize({ width, height: 800 })
        const overflow = await page.evaluate(() => {
          const limit = document.documentElement.clientWidth
          const wide = [...document.querySelectorAll('h1, h2, h3, p, a, li, figure, fieldset')].filter(
            (element) =>
              element.getBoundingClientRect().right > limit + 1 && !element.closest('.skip, .scroll'),
          )
          return {
            page: document.documentElement.scrollWidth - limit,
            elements: wide.map((element) => element.textContent?.trim().slice(0, 40)),
          }
        })
        expect(overflow, `at ${width}px`).toEqual({ page: 0, elements: [] })
      }
      expect(problems).toEqual([])
    })

    test('passes automated accessibility checks', async ({ page }) => {
      for (const width of [390, 1366]) {
        await page.setViewportSize({ width, height: 800 })
        await page.goto(path)
        await page.evaluate(() => document.fonts.ready)
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
          .analyze()
        expect(
          violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target.join(' '))]),
          `at ${width}px`,
        ).toEqual([])
      }
    })

    test('has links that lead somewhere', async ({ page, request }) => {
      await page.goto(path)
      const links = await page
        .locator('a')
        .evaluateAll((all) => all.map((a) => (a as HTMLAnchorElement).href))
      const origin = new URL(page.url()).origin
      for (const link of new Set(links)) {
        const url = new URL(link)
        if (url.origin !== origin) {
          expect(link).toMatch(/^(https:\/\/|mailto:)/)
          continue
        }
        const response = await request.get(url.pathname)
        expect(response.status(), link).toBe(200)
        if (url.hash) expect(await response.text(), link).toContain(`id="${url.hash.slice(1)}"`)
      }
    })

    test('has its own title and description', async ({ page }) => {
      await page.goto(path)
      await expect(page).toHaveTitle(/Broukrutha R/)
      const description = await page.locator('meta[name=description]').getAttribute('content')
      expect(description!.length).toBeGreaterThan(60)
      expect(description!.length).toBeLessThanOrEqual(165)
    })
  })
}

test('Relay links to its live demo from the home page and the case study', async ({ page }) => {
  for (const [path, name] of [
    ['/', 'Relay live demo'],
    ['/work/relay/', 'Try the live demo'],
  ] as const) {
    await page.goto(path)
    await expect(page.getByRole('link', { name })).toHaveAttribute(
      'href',
      'https://relay-ndr.vercel.app/desk',
    )
  }
})

test('the résumé is a PDF', async ({ page, request }) => {
  await page.goto('/')
  const href = await page.getByRole('link', { name: 'Résumé (PDF)' }).first().getAttribute('href')
  const file = await request.get(href!)
  expect(file.headers()['content-type']).toContain('application/pdf')
  expect((await file.body()).toString('latin1', 0, 5)).toBe('%PDF-')
})

test('case studies lead from one to the next and back to the start', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Read the voice agent case study' }).click()
  for (const { path, name, next } of cases) {
    await expect(page).toHaveURL(path)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name)
    await page.getByRole('link', { name: 'Next case study' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(next)
  }
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('PixVault')
})

test.describe('replays', () => {
  const outcome = (page: Page) => page.locator('[data-outcome]:visible .result')
  const option = (page: Page, label: string) => page.getByRole('radio', { name: label, exact: true })

  test('voice agent: each search version shows its own count', async ({ page }) => {
    await page.goto('/work/voice-agent/')
    const filled = () =>
      page
        .locator('.squares i')
        .evaluateAll(
          (all) => all.filter((i) => getComputedStyle(i).backgroundColor !== 'rgba(0, 0, 0, 0)').length,
        )
    for (const [version, count] of [
      ['Context added', 82],
      ['Letters joined', 80],
      ['Keywords and meaning', 79],
    ] as const) {
      await option(page, version).check()
      await expect(outcome(page)).toHaveText(`${count} of 83 found`)
      expect(await filled()).toBe(count)
    }
  })

  test('Relay: a conditional yes is not a booking', async ({ page }) => {
    await page.goto('/work/relay/')
    await expect(outcome(page)).toHaveText('Not booked yet')
    await option(page, 'Yes').check()
    await expect(outcome(page)).toHaveText('Booked')
    await option(page, 'STOP').check()
    await expect(outcome(page)).toHaveText('Silent from now on')
  })

  test('AgentSphere: a write waits for an answer', async ({ page }) => {
    await page.goto('/work/agentsphere/')
    await expect(outcome(page)).toHaveText('Waiting for you')
    await option(page, 'Approve').check()
    await expect(outcome(page)).toHaveText('File saved')
    await option(page, 'Deny').check()
    await expect(outcome(page)).toHaveText('Step skipped')
  })

  test('PixVault: the arrow keys change the strength', async ({ page }) => {
    await page.goto('/work/pixvault/')
    await expect(outcome(page)).toHaveText('ArcFace matched 3 of 5')
    await page.getByRole('radio', { name: 'Balanced' }).focus()
    await page.keyboard.press('ArrowRight')
    await expect(outcome(page)).toHaveText('ArcFace matched 1 of 5')
    await page.keyboard.press('ArrowRight')
    await expect(outcome(page)).toHaveText('ArcFace matched 0 of 5')
  })
})

test('the first Tab offers to skip to the content', async ({ page }) => {
  await page.goto('/')
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to content' })
  await expect(skip).toBeFocused()
  await expect(skip).toBeInViewport()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('everything can be read', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.goto('/work/relay/')
    for (const result of ['Booked', 'Not booked yet', 'Silent from now on'])
      await expect(page.locator('.result', { hasText: new RegExp(`^${result}$`) })).toBeVisible()
    await expect(page.getByRole('radio')).toHaveCount(0)
  })
})

test('an unknown address shows a way home', async ({ page }) => {
  const response = await page.goto('/work/nothing-here/')
  expect(response!.status()).toBe(404)
  await page.getByRole('link', { name: 'Go to the home page' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Broukrutha R')
})

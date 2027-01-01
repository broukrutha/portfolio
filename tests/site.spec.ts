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
        // Text fades in for a moment after loading, so a check in that moment reads the wrong color.
        // Only the settled page counts: a problem that stays still fails.
        await expect
          .poll(
            async () => {
              const { violations } = await new AxeBuilder({ page })
                .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
                .analyze()
              return violations.map(({ id, nodes }) => [id, nodes.map(({ target }) => target.join(' '))])
            },
            { message: `at ${width}px`, timeout: 6_000 },
          )
          .toEqual([])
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

test('the school session shows its photos and links to the post', async ({ page }) => {
  await page.goto('/')
  const session = page.getByRole('region', { name: 'An AI session for school teachers' })
  for (const name of [/classroom full of smiling teachers/, /blackboard/, /microphone/]) {
    const photo = session.getByRole('img', { name })
    await photo.scrollIntoViewIfNeeded()
    await expect
      .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(300)
    // The opening movement ends with the whole photo on show.
    await expect(photo).toHaveCSS('clip-path', 'none')
  }
  await expect(session.getByRole('link')).toHaveAttribute(
    'href',
    /linkedin\.com\/posts\/broukrutha-ranga_/,
  )
})

test('each project scene shows its real screen', async ({ page }) => {
  await page.goto('/')
  for (const name of [
    /voice agent’s console/,
    /Relay’s operations desk/,
    /AgentSphere during a run/,
    /PixVault’s result page/,
  ]) {
    const screen = page.getByRole('img', { name })
    await screen.scrollIntoViewIfNeeded()
    await expect
      .poll(() => screen.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(300)
  }
})

test('the list of projects leads to every case study and every repository', async ({ page }) => {
  await page.goto('/')
  const list = page.getByRole('region', { name: 'All projects' })
  await expect(list.getByRole('listitem')).toHaveCount(5)
  for (const { name, path } of cases) {
    await expect(list.getByRole('link', { name, exact: true })).toHaveAttribute('href', path)
    await expect(list.getByRole('link', { name: `${name}, code` })).toHaveAttribute(
      'href',
      /^https:\/\/github\.com\/broukrutha\//,
    )
  }
  await expect(list.getByRole('link', { name: 'AgroShield, code' })).toHaveAttribute(
    'href',
    'https://github.com/broukrutha/AgroShield',
  )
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
    await expect(
      page.getByRole('article', { name: 'UBS' }).getByRole('heading', { level: 4 }),
    ).toHaveCount(3)
    await expect(page.getByRole('link', { name: 'Live voice demo' })).toBeVisible()
    await expect(page.locator('.still img')).toBeVisible()
    await expect(page.getByRole('list', { name: 'AgentSphere tasks' }).getByRole('listitem')).toHaveText(
      ['Research', 'Design', 'Code'],
    )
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

test('the three Calling Agent links open the public Playground only on request', async ({ page }) => {
  const demo = 'https://broukrutha-voice-agent.vercel.app/#playground'
  const requests: string[] = []
  page.on('request', (req) => {
    if (req.url().startsWith(new URL(demo).origin)) requests.push(req.url())
  })
  for (const [path, labels] of [
    ['/', ['Live voice demo', 'Calling agent live demo']],
    ['/work/voice-agent/', ['Try the live demo']],
  ] as const) {
    await page.goto(path)
    for (const name of labels) {
      const link = page.getByRole('link', { name, exact: true })
      await expect(link).toHaveAttribute('href', demo)
      await expect(link).toHaveAttribute('target', '_blank')
      await expect(link).toHaveAttribute('rel', /noopener/)
    }
    await expect(page.getByText(/What can you help me with/)).toBeVisible()
    await expect(page.getByText(/real booking/)).toBeVisible()
  }
  expect(requests).toEqual([])
})

test('UBS panels explain each contribution and work from the keyboard', async ({ page }) => {
  await page.goto('/#experience')
  const ubs = page.getByRole('article', { name: 'UBS' })
  for (const [topic, detail] of [
    ['Knowledge graph', 'Neo4j'],
    ['GraphRAG', 'Reflection Engine'],
    ['Observability', 'OpenTelemetry'],
  ] as const) {
    const button = ubs.getByRole('button', { name: topic })
    await button.focus()
    await page.keyboard.press('Enter')
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await expect(ubs.getByRole('heading', { level: 4 })).toHaveCount(1)
    await expect(ubs.getByText(new RegExp(detail)).last()).toBeVisible()
  }
})

test('the UBS graph names what it shows and moves on by itself', async ({ page }) => {
  await page.goto('/#experience')
  const ubs = page.getByRole('article', { name: 'UBS' })
  await expect(ubs.getByText('Example data, not UBS records.')).toBeVisible()
  await expect(ubs.locator('dt')).toHaveText(['Obligation', 'Policy', 'Control'])
  await expect(ubs.locator('dd').first()).toHaveText('Keep client records')
  const next = ubs.getByRole('button', { name: 'Next example' })
  await next.focus()
  await page.keyboard.press('Enter')
  await expect(ubs.locator('dd').first()).toHaveText('Test recovery plans')
  // Without a press, the following example comes up after a few seconds.
  await ubs.locator('.graph').scrollIntoViewIfNeeded()
  await expect(ubs.locator('dd').first()).toHaveText('Record order calls', { timeout: 15_000 })
})

test('the observability view goes from a spike to its trace and its log line', async ({ page }) => {
  await page.goto('/#experience')
  const ubs = page.getByRole('article', { name: 'UBS' })
  await ubs.getByRole('button', { name: 'Observability' }).click()
  await ubs.locator('.dash').scrollIntoViewIfNeeded()
  await expect(ubs.locator('dt')).toHaveText(['Metric', 'Trace', 'Log'])
  await expect(ubs.getByText('Cause: no free connection')).toBeVisible()
  // The row that the drawing shows is marked, one after another, and in the end none is.
  const now = ubs.locator('.now dt')
  await expect(now).toHaveText('Trace', { timeout: 15_000 })
  await expect(now).toHaveText('Log', { timeout: 15_000 })
  await expect(now).toHaveCount(0, { timeout: 15_000 })
  await ubs.getByRole('button', { name: 'Next example' }).click()
  await expect(ubs.getByText('Cause: one query for each policy')).toBeVisible()
  await expect(ubs.locator('.dash .many')).toContainText('SELECT policy × 48')
  // The dashboard takes the place of the graph, and gives it back.
  await expect(ubs.locator('.graph')).toBeHidden()
  await ubs.getByRole('button', { name: 'Knowledge graph' }).click()
  await expect(ubs.locator('.dash')).toBeHidden()
})

test('mobile navigation supports Escape and a jump to experience', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const button = page.getByRole('button', { name: 'Open menu' })
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('link', { name: 'Work', exact: true })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(button).toBeFocused()
  await button.click()
  await page.getByRole('link', { name: 'Experience', exact: true }).click()
  await expect(page).toHaveURL('/#experience')
  await expect(button).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByRole('heading', { name: 'UBS' })).toBeInViewport()
})

test('reduced motion starts paused, supports manual shapes and responds to the keyboard', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const play = page.getByRole('button', { name: 'Play animation' })
  const next = page.getByRole('button', { name: /Show next shape/ })
  await expect(play).toBeVisible()
  for (const name of ['Orbit', 'Signal', 'Knot']) {
    await next.click()
    await expect(next).toContainText(name)
    await expect(play).toBeVisible()
  }
  await page.locator('#knot').focus()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Space')
  await expect(page.getByRole('button', { name: 'Pause animation' })).toBeVisible()
  await page.keyboard.press('Space')
  await expect(play).toBeVisible()
})

test('without WebGL the interactive illustration still renders', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (type: string, ...args: unknown[]) {
        return type === 'webgl2' ? null : Reflect.apply(getContext, this, [type, ...args])
      },
    })
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const canvas = page.locator('#knot')
  await expect(canvas).toBeVisible()
  const isPainted = () =>
    canvas.evaluate((el: HTMLCanvasElement) =>
      el
        .getContext('2d')!
        .getImageData(0, 0, el.width, el.height)
        .data.some((v) => v > 0),
    )
  await expect.poll(isPainted).toBe(true)
  await page.getByRole('button', { name: /Show next shape/ }).click()
  await expect(page.locator('#figure')).toHaveText(/Orbit/)
  expect(await isPainted()).toBe(true)
})

test('project sections use the original paper, cobalt and night colors', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#work')
  for (const title of ['voice-agent', 'relay', 'agentsphere', 'pixvault']) {
    const section = page.locator(`section[aria-labelledby="${title}"]`)
    const night = title === 'relay'
    await expect(section).toHaveCSS('background-color', night ? 'rgb(16, 17, 21)' : 'rgb(250, 250, 248)')
    await expect(section.locator('a.link').first()).toHaveCSS(
      'color',
      night ? 'rgb(143, 164, 255)' : 'rgb(35, 70, 236)',
    )
  }
  await expect(page.getByText('Booked. The courier’s reply is lost.')).toBeVisible()
})

test('AgentSphere tasks stay centered over their own lanes across viewport sizes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const path of ['/#agentsphere', '/work/agentsphere/']) {
    await page.goto(path)
    await page.evaluate(() => document.fonts.ready)
    const list = page.getByRole('list', { name: 'AgentSphere tasks' })
    const tasks = list.getByRole('listitem')
    await expect(tasks).toHaveText(['Research', 'Design', 'Code'])
    for (const width of [320, 390, 709, 980, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      for (const task of await tasks.all()) await expect(task).toBeVisible()
      // The page can move for one frame after a resize, so every position is read at the same moment.
      await expect(async () => {
        const { height, labels } = await list.evaluate((el) => {
          const box = el.getBoundingClientRect()
          return {
            height: box.height,
            labels: Array.from(el.children, (li) => {
              const rect = li.getBoundingClientRect()
              return {
                aside: rect.x + rect.width / 2 - (box.x + box.width / 2),
                down: rect.y + rect.height / 2 - box.y,
                height: rect.height,
              }
            }),
          }
        })
        expect(height).toBeGreaterThan(100)
        const centers = [0.1898, 0.5, 0.8102]
        for (const [index, label] of labels.entries()) {
          expect(Math.abs(label.aside)).toBeLessThan(1)
          expect(Math.abs(label.down - height * centers[index]!)).toBeLessThan(1)
          expect(label.height).toBeLessThan(height * 0.3)
        }
      }).toPass({ timeout: 3_000 })
    }
  }
})

/** Jumps to a place without the page's smooth scrolling. */
const jump = (page: Page, top: number) =>
  page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), top)

test.describe('motion', () => {
  test('the knot unties while scrolling and becomes the first drawing', async ({ page }) => {
    const problems = watch(page)
    await page.goto('/')
    const hero = page.locator('.hero')
    await expect(hero).toHaveClass(/journey/)
    // The opened knot is the voice agent's drawing, so the page must not show a second one.
    await expect(page.locator('#work .lines.voice')).toBeHidden()
    const travel = await hero.evaluate((el) => el.clientHeight - innerHeight)
    expect(travel).toBeGreaterThan(400)
    const name = page.getByRole('heading', { level: 1 })
    await jump(page, travel * 0.6)
    await expect(name).toBeHidden()
    await expect(page.locator('#knot')).toBeInViewport({ ratio: 0.9 })
    await jump(page, 0)
    await expect(name).toBeVisible()
    await expect(name).toHaveCSS('opacity', '1')
    expect(problems).toEqual([])
  })

  test('every drawing on the home page comes alive, and one button stops them all', async ({ page }) => {
    await page.goto('/')
    const button = page.getByRole('button', { name: 'Pause animation' })
    await expect(button).toHaveCount(1)
    for (const name of ['route', 'lanes', 'face', 'rest']) {
      const box = page.locator(`.lines.${name}`)
      await box.scrollIntoViewIfNeeded()
      await expect(box).toHaveClass(/live/)
    }
    const drawing = page.locator('.lines.rest')
    const before = await drawing.screenshot()
    await expect.poll(async () => (await drawing.screenshot()).equals(before)).toBe(false)
    await button.click()
    await expect(page.getByRole('button', { name: 'Play animation' })).toBeVisible()
    const stopped = await drawing.screenshot()
    await page.waitForTimeout(500)
    expect((await drawing.screenshot()).equals(stopped)).toBe(true)
    // The choice holds on the next page.
    await page.goto('/work/relay/')
    await expect(page.getByRole('button', { name: 'Play animation' })).toBeVisible()
  })

  test('headlines and results end as they were written', async ({ page }) => {
    await page.goto('/')
    const work = page.locator('#work')
    for (const [heading, result] of [
      ['AI Calling Agent', '82 of 83'],
      ['Relay', '300 of 300'],
    ] as const) {
      const title = work.getByRole('heading', { name: heading, exact: true, level: 2 })
      await title.scrollIntoViewIfNeeded()
      // The letters are separate only while they stand up.
      await expect(title.locator('div')).toHaveCount(0)
      await expect(title).toHaveText(heading)
      const number = work.getByText(result, { exact: true })
      await number.scrollIntoViewIfNeeded()
      await expect(number).toBeVisible()
    }
  })

  test('screens lie flat once they are in the middle of the page', async ({ page }) => {
    await page.goto('/')
    for (const screen of await page.locator('#work [data-depth]').all()) {
      const top = await screen.evaluate((el) => {
        const box = el.getBoundingClientRect()
        return box.top + scrollY + box.height / 2 - innerHeight / 2
      })
      await jump(page, top)
      for (const picture of await screen.locator('.turn, .turn > *').all())
        await expect
          .poll(() =>
            picture.evaluate((el) => {
              const { m11, m22, m43 } = new DOMMatrix(getComputedStyle(el).transform)
              return Math.abs(m11 - 1) + Math.abs(m22 - 1) + Math.abs(m43) < 0.01
            }),
          )
          .toBe(true)
    }
  })

  test('a film plays only while it is on screen, and its steps jump to their part', async ({ page }) => {
    await page.goto('/')
    const film = page.locator('#work .film').nth(1)
    const video = film.locator('video')
    const state = () =>
      video.evaluate((el: HTMLVideoElement) => ({ paused: el.paused, now: el.currentTime, src: el.src }))
    expect((await state()).src).toBe('')
    await film.locator('.screen').scrollIntoViewIfNeeded()
    await expect.poll(async () => (await state()).now).toBeGreaterThan(0.2)
    expect((await state()).src).toMatch(/relay\.[^/]*mp4$/)
    const steps = film.getByRole('listitem')
    await expect(steps.first()).toHaveAttribute('aria-current', 'step')
    await film.getByRole('button', { name: 'The desk has the proof' }).focus()
    await page.keyboard.press('Enter')
    await expect(steps.nth(2)).toHaveAttribute('aria-current', 'step')
    expect((await state()).now).toBeGreaterThan(14)
    await page.getByRole('button', { name: 'Pause animation' }).click()
    await expect.poll(async () => (await state()).paused).toBe(true)
    await page.getByRole('button', { name: 'Play animation' }).click()
    await expect.poll(async () => (await state()).paused).toBe(false)
    await jump(page, 0)
    await expect.poll(async () => (await state()).paused).toBe(true)
  })

  test('with reduced motion a film stays a still, and a step shows its moment', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/work/relay/')
    const film = page.locator('.film')
    const video = film.locator('video')
    await film.scrollIntoViewIfNeeded()
    await expect(film.getByRole('img')).toBeVisible()
    expect(await video.evaluate((el: HTMLVideoElement) => el.src)).toBe('')
    await film.getByRole('button', { name: 'They change their mind' }).click()
    await expect(film.getByRole('listitem').nth(1)).toHaveAttribute('aria-current', 'step')
    await expect(video).toHaveCSS('opacity', '1')
    expect(await video.evaluate((el: HTMLVideoElement) => el.paused)).toBe(true)
  })

  test('phones get the phone version of a film', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/work/agentsphere/')
    const video = page.locator('.film video')
    await video.scrollIntoViewIfNeeded()
    await expect
      .poll(() => video.evaluate((el: HTMLVideoElement) => el.videoHeight > el.videoWidth))
      .toBe(true)
    expect(await video.evaluate((el: HTMLVideoElement) => el.currentSrc)).toContain('agentsphere-phone')
  })

  test('the UBS drawing changes with its panel', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    const drawing = page.locator('.graph')
    await drawing.scrollIntoViewIfNeeded()
    const pictures = [await drawing.screenshot()]
    for (const name of ['GraphRAG']) {
      await page.getByRole('button', { name }).click()
      await expect
        .poll(async () => {
          const now = await drawing.screenshot()
          return pictures.every((picture) => !picture.equals(now))
        })
        .toBe(true)
      pictures.push(await drawing.screenshot())
    }
  })

  test('reduced motion keeps the still page', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await expect(page.locator('.hero')).not.toHaveClass(/journey/)
    await expect(page.locator('#work .lines.voice img')).toBeVisible()
    const relay = page.locator('.lines.route')
    await relay.scrollIntoViewIfNeeded()
    await expect(relay.locator('img')).toBeVisible()
    await expect(relay).not.toHaveClass(/live/)
    expect(
      await page
        .locator('[data-depth] img')
        .evaluateAll((all) => all.every((el) => getComputedStyle(el).transform === 'none')),
    ).toBe(true)
  })

  test('on a phone the motion button leaves with the header and covers no text', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    const button = page.getByRole('button', { name: 'Pause animation' })
    await expect(button).toBeInViewport({ ratio: 1 })
    const clear = await page.evaluate(() => {
      const a = document.querySelector('.motion')!.getBoundingClientRect()
      return [...document.querySelectorAll('.hero p, .hero a, .hero button')].every((el) => {
        const range = document.createRange()
        range.selectNodeContents(el)
        return [...range.getClientRects()].every(
          (b) => b.right <= a.left || b.left >= a.right || b.bottom <= a.top || b.top >= a.bottom,
        )
      })
    })
    expect(clear).toBe(true)
    await page.mouse.wheel(0, 1600)
    await expect(button).not.toBeInViewport()
    await page.mouse.wheel(0, -300)
    await expect(button).toBeInViewport({ ratio: 1 })
  })

  test('a short phone shows the whole first screen before it holds', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await page.goto('/')
    await expect(page.locator('.hero')).toHaveClass(/gl/)
    const extra = await page.locator('.pin').evaluate((el) => el.clientHeight - innerHeight)
    await jump(page, Math.max(0, extra))
    const last = page.getByText('2027 graduate roles in software engineering and applied AI')
    await expect(last).toBeInViewport({ ratio: 1 })
  })
})

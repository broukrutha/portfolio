// The observability view: a small service dashboard, laid out and coloured the way Grafana does it. Rate and errors
// stand on the left, latency on the right, and below them the trace and the log lines of one slow request.
// Every request, time and message in here is made up.
import type { Example } from './graph'
import { moving, onSwitch } from './switch'

type Span = [
  service: string,
  name: string,
  from: number,
  to: number,
  depth: number,
  slow?: 'slow' | 'many',
]
type Line = [time: string, level: 'info' | 'warn', text: string]
interface Incident extends Example {
  id: string
  /** Minutes after 10:00: when the request came in, where the window ends, and a release if there was one. */
  at: number
  now: number
  release?: number
  p95: (minute: number) => number
  extra: [name: string, value: (minute: number) => number, unit: string, limit: number]
  spans: Span[]
  logs: Line[]
}

const { exp, floor, max, min, round, sin } = Math
const rise = (at: number, from: number, slope: number) => 1 / (1 + exp((from - at) * slope))
const hill = (at: number, middle: number, wide: number) => exp(-(((at - middle) / wide) ** 2))

const incidents: Incident[] = [
  {
    title: 'Cause: no free connection',
    rows: [
      ['Metric', 'Response time jumps from 0.6 s to 1.9 s.'],
      ['Trace', '1.21 s of 1.84 s is spent waiting.'],
      ['Log', 'All 10 database connections were in use.'],
    ],
    id: '4bf92f3577b34da6',
    at: 20.24,
    now: 24,
    p95: (m) => 0.6 + 1.3 * rise(m, 16, 2.4),
    extra: ['DB connections', (m) => round(4 + 6 * rise(m, 15.4, 2.4)), ' / 10', 10],
    spans: [
      ['policy-api', 'POST /ask', 0, 1.84, 0],
      ['auth', 'check token', 0.02, 0.08, 1],
      ['neo4j', 'MATCH policies', 0.08, 0.31, 1],
      ['policy-api', 'load policies', 0.31, 1.6, 1],
      ['postgres', 'pool wait', 0.33, 1.54, 2, 'slow'],
      ['policy-api', 'write answer', 1.6, 1.84, 1],
    ],
    logs: [
      ['10:20:14.512', 'info', 'Question received'],
      ['10:20:16.052', 'warn', 'Pool full active=10 max=10 waited=1.21s'],
      ['10:20:16.352', 'info', 'Answer sent status=200 took=1.84s'],
    ],
  },
  {
    title: 'Cause: one query for each policy',
    rows: [
      ['Metric', 'Response time climbs to 1.4 s.'],
      ['Trace', '48 short queries run in a row.'],
      ['Log', 'One request sent 48 queries.'],
    ],
    id: 'a3ce929d0e0e4736',
    at: 21.6,
    now: 24,
    release: 12,
    p95: (m) => 0.58 + 0.82 * rise(m, 13, 2.6),
    extra: ['Queries per request', (m) => round(3 + 45 * rise(m, 13, 2.6)), '', 20],
    spans: [
      ['policy-api', 'POST /ask', 0, 1.42, 0],
      ['auth', 'check token', 0.02, 0.08, 1],
      ['neo4j', 'MATCH policies', 0.08, 0.3, 1],
      ['policy-api', 'load policies', 0.3, 1.2, 1],
      ['postgres', 'SELECT policy × 48', 0.32, 1.19, 2, 'many'],
      ['policy-api', 'write answer', 1.2, 1.42, 1],
    ],
    logs: [
      ['10:21:36.103', 'info', 'Policies found count=48'],
      ['10:21:36.993', 'warn', 'Too many queries count=48 limit=20'],
      ['10:21:37.223', 'info', 'Answer sent status=200 took=1.42s'],
    ],
  },
  {
    title: 'Cause: sign-in timed out',
    rows: [
      ['Metric', 'Two spikes, both close to 2 s.'],
      ['Trace', 'The first sign-in try takes 1.00 s.'],
      ['Log', 'The sign-in service did not answer in time.'],
    ],
    id: '00f067aa0ba902b7',
    at: 22.12,
    now: 22.6,
    p95: (m) => 0.58 + 1.35 * hill(m, 9.5, 1) + 1.4 * hill(m, 22.3, 1.1),
    extra: ['Sign-in timeouts', (m) => round(7 * (hill(m, 9.5, 1) + hill(m, 22.3, 1.1))), ' / min', 3],
    spans: [
      ['policy-api', 'POST /ask', 0, 1.96, 0],
      ['policy-api', 'check sign-in', 0.02, 1.32, 1],
      ['auth', 'first try', 0.03, 1.03, 2, 'slow'],
      ['auth', 'second try', 1.06, 1.31, 2],
      ['neo4j', 'MATCH policies', 1.32, 1.72, 1],
      ['policy-api', 'write answer', 1.72, 1.96, 1],
    ],
    logs: [
      ['10:22:08.234', 'warn', 'Sign-in timed out try=1 after=1.00s'],
      ['10:22:08.514', 'info', 'Signed in try=2 took=0.25s'],
      ['10:22:09.164', 'info', 'Answer sent status=200 took=1.96s'],
    ],
  },
]

// Grafana's own dark palette
const GREEN = '#73bf69'
const YELLOW = '#fade2a'
const ORANGE = '#ff9830'
const RED = '#f2495c'
const TEXT = 'rgb(204 204 220 / 0.7)'
const GRID = 'rgb(204 204 220 / 0.1)'
const SERVICES: Record<string, string> = {
  'policy-api': '#5794f2',
  auth: '#b877d9',
  neo4j: GREEN,
  postgres: ORANGE,
}
/** Minutes in the window, and between two measurements. */
const SPAN = 30
const STEP = 1 / 3
/** Seconds after which the trace, the log lines and the whole board are shown, and the next example starts. */
const STAGES = [2.4, 5.2, 8.2]
const NEXT = 12

const noise = (k: number, seed: number) => {
  const v = sin(k * 12.9898 + seed * 78.233) * 43758.5453
  return (v - floor(v)) * 2 - 1
}
const two = (n: number) => String(floor(n)).padStart(2, '0')
const clock = (minute: number) => two(10 + floor(minute / 60)) + ':' + two((minute + 60) % 60)
const seconds = (v: number) => v.toFixed(2) + ' s'

/** Plays in `root`. `tell` gets the words for each new example, `point` the row of them being shown, or -1. */
export function dashboard(
  root: HTMLElement,
  tell: (example: Example, mode: number) => void,
  point: (row: number) => void,
) {
  const find = <T extends HTMLElement>(query: string) => root.querySelector<T>(query)!
  const stats = [...root.querySelectorAll<HTMLElement>('.stat')]
  const rate = find<HTMLCanvasElement>('.rate canvas')
  const latency = find<HTMLCanvasElement>('.latency canvas')
  const tip = find('.tip')
  const font = '11px ' + getComputedStyle(root).fontFamily
  let index = 0
  let since = 0
  let stage = -1
  let hover: number | undefined
  let inView = false
  let frame = 0
  let last = 0

  const incident = () => incidents[index]!
  const p95 = (k: number) => incident().p95(k * STEP) * (1 + 0.05 * noise(k, 1))
  const p50 = (k: number) => 0.25 + 0.3 * p95(k) + 0.02 * noise(k, 2)
  const p99 = (k: number) => p95(k) * (1.14 + 0.06 * noise(k, 3))
  const requests = (k: number) => 12.4 + 1.5 * sin(k / 9) + 1.3 * noise(k, 4)
  const errors = (k: number) => 0.2 + 0.1 * noise(k, 5)
  /** The right edge of the window. It rushes towards the incident and then moves on slowly. */
  const edge = () => incident().now - 7 * (1 - min(1, since / 2)) ** 3 + since * 0.1

  function open(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d')!
    const ratio = min(2, devicePixelRatio)
    const W = canvas.clientWidth
    const H = canvas.clientHeight
    canvas.width = round(W * ratio)
    canvas.height = round(H * ratio)
    ctx.scale(ratio, ratio)
    ctx.font = font
    ctx.lineJoin = 'round'
    return { ctx, W, H }
  }
  /** One line through the measurements in the window. */
  function line(
    ctx: CanvasRenderingContext2D,
    value: (k: number) => number,
    x: (minute: number) => number,
    y: (v: number) => number,
    color: string,
    floorY?: number,
  ) {
    const end = floor(edge() / STEP)
    const start = end - SPAN / STEP
    ctx.beginPath()
    for (let k = start; k <= end; k++) ctx.lineTo(x(k * STEP), y(value(k)))
    ctx.strokeStyle = color
    ctx.lineWidth = 1.4
    ctx.stroke()
    if (floorY === undefined) return
    ctx.lineTo(x(end * STEP), floorY)
    ctx.lineTo(x(start * STEP), floorY)
    ctx.globalAlpha = 0.14
    ctx.fillStyle = color
    ctx.fill()
    ctx.globalAlpha = 1
  }
  /** Draws the grid and the axes, and gives back where things go. */
  function axes(canvas: HTMLCanvasElement, ticks: number[], top: number, name: (v: number) => string) {
    const { ctx, W, H } = open(canvas)
    const left = 34
    const base = H - 18
    const now = edge()
    const x = (minute: number) => W - 4 - ((now - minute) / SPAN) * (W - 4 - left)
    const y = (v: number) => base - (v / top) * (base - 6)
    ctx.strokeStyle = GRID
    ctx.fillStyle = TEXT
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    for (const v of ticks) {
      ctx.fillText(name(v), left - 6, y(v))
      ctx.strokeRect(left, round(y(v)) + 0.5, W - 4 - left, 0)
    }
    ctx.textAlign = 'center'
    const each = W < 360 ? 10 : 5
    for (let m = Math.ceil((now - SPAN) / each) * each; m < now; m += each) {
      ctx.strokeRect(round(x(m)) + 0.5, 6, 0, base - 6)
      if (x(m) > left + 12 && x(m) < W - 16) ctx.fillText(clock(m), x(m), H - 6)
    }
    ctx.beginPath()
    ctx.rect(left, 0, W - left, H)
    ctx.clip()
    return { ctx, W, x, y, base, left }
  }

  function draw() {
    if (!root.clientWidth) return
    const { at, id, release, extra, spans } = incident()
    const now = edge()
    const k = floor(now / STEP)
    find('.clock').textContent = clock(now) + ':' + two((((now % 1) + 1) % 1) * 60)

    // The four numbers, each over its own small chart
    const numbers: [(k: number) => number, (v: number) => string, limit: number, top: number][] = [
      [requests, (v) => v.toFixed(1) + ' req/s', Infinity, 22],
      [errors, (v) => v.toFixed(1) + '%', 1, 1],
      [p95, seconds, 1, 2.6],
      [
        (i) => extra[1](i * STEP),
        (v) => v + extra[2],
        extra[3],
        max(10, extra[3] * 1.5, extra[1](now) * 1.3),
      ],
    ]
    stats.forEach((stat, i) => {
      const [value, text, limit, top] = numbers[i]!
      const color = value(k) >= limit ? RED : GREEN
      const number = stat.querySelector('b')!
      number.textContent = text(value(k))
      number.style.color = color
      const { ctx, W, H } = open(stat.querySelector('canvas')!)
      line(
        ctx,
        value,
        (m) => W - ((now - m) / SPAN) * W,
        (v) => H - (v / top) * H,
        color,
        H,
      )
    })

    if (rate.clientWidth) {
      const { ctx, x, y, base } = axes(rate, [0, 5, 10, 15], 17, String)
      const wide = max(1.5, x(STEP * 2) - x(0) - 1.5)
      for (let i = floor((k - SPAN / STEP) / 2) * 2; i <= k; i += 2) {
        const failed = max(0.25, requests(i) * errors(i) * 0.08)
        ctx.fillStyle = GREEN
        ctx.globalAlpha = 0.75
        ctx.fillRect(x(i * STEP), y(requests(i)), wide, base - y(requests(i)))
        ctx.globalAlpha = 1
        ctx.fillStyle = RED
        ctx.fillRect(x(i * STEP), y(failed), wide, base - y(failed))
      }
    }

    const { ctx, W, x, y, base, left } = axes(latency, [0, 0.5, 1, 1.5, 2], 2.4, (v) => v + ' s')
    const rule = (x1: number, y1: number, x2: number, y2: number) => {
      ctx.beginPath()
      ctx.moveTo(x1, y1)
      ctx.lineTo(x2, y2)
      ctx.stroke()
    }
    // Everything over the limit of 1 s is shaded.
    ctx.fillStyle = 'rgb(242 73 92 / 0.07)'
    ctx.fillRect(left, 0, W, y(1))
    ctx.setLineDash([5, 4])
    ctx.strokeStyle = RED
    rule(left, y(1), W, y(1))
    if (release) {
      ctx.strokeStyle = '#8ab8ff'
      rule(x(release), 6, x(release), base)
      ctx.fillStyle = '#8ab8ff'
      ctx.textAlign = 'right'
      ctx.fillText('release', x(release) - 5, 13)
    }
    ctx.setLineDash([])
    line(ctx, p50, x, y, GREEN)
    line(ctx, p99, x, y, ORANGE)
    line(ctx, p95, x, y, YELLOW, base)
    // Single requests, as diamonds. The slow one is picked.
    const diamond = (minute: number, v: number, r: number, color: string) => {
      ctx.fillStyle = color
      ctx.beginPath()
      for (const [dx, dy] of [
        [0, -r],
        [r, 0],
        [0, r],
        [-r, 0],
      ] as const)
        ctx.lineTo(x(minute) + dx, y(v) + dy)
      ctx.fill()
    }
    for (let i = floor((k - SPAN / STEP) / 4) * 4; i <= k; i += 4)
      diamond(i * STEP, p95(i) * (0.62 + 0.3 * noise(i, 6)), 3, '#8ab8ff')
    const took = spans[0]![3]
    const picked = since > 1.6
    if (now > at) diamond(at, took, picked ? 6 : 3, picked ? '#fff' : '#8ab8ff')

    // The pointer reads the chart, as in the real thing. Without it the picked request has the box.
    const minute = hover === undefined ? at : now - ((W - 4 - hover) / (W - 4 - left)) * SPAN
    const i = round(minute / STEP)
    if (hover !== undefined) {
      ctx.strokeStyle = TEXT
      ctx.setLineDash([3, 3])
      rule(x(i * STEP), 6, x(i * STEP), base)
    }
    const text =
      hover === undefined
        ? `Trace ${id.slice(0, 8)}\n${seconds(took)} at ${clock(at)}`
        : `${clock(i * STEP)}\np99 ${seconds(p99(i))}\np95 ${seconds(p95(i))}\np50 ${seconds(p50(i))}`
    if (tip.textContent !== text) tip.textContent = text
    tip.hidden = hover === undefined && !picked
    const px = x(hover === undefined ? at : i * STEP)
    tip.style.translate = `${px > W / 2 ? px - tip.offsetWidth - 12 : px + 12}px ${y(hover === undefined ? took : 2.2)}px`
    for (const [name, value] of Object.entries({ p50, p95, p99 }))
      find('.' + name).textContent = seconds(value(k))

    const next = STAGES.filter((s) => since >= s).length
    if (next === stage) return
    stage = next
    root.dataset['stage'] = String(stage)
    point(stage > 2 ? -1 : stage)
  }

  function begin(next: number) {
    index = next % incidents.length
    since = 0
    stage = -1
    const { id, spans, logs, extra } = incident()
    const total = spans[0]![3]
    stats[3]!.querySelector('span')!.textContent = extra[0]
    root.querySelectorAll('.id').forEach((item) => (item.textContent = id))
    find('.took').textContent = seconds(total)
    find('.ruler').innerHTML = [0, 1, 2, 3].map((n) => `<i>${seconds((total * n) / 4)}</i>`).join('')
    find('.spans').innerHTML = spans
      .map(([service, name, from, to, depth, slow], i) => {
        const end = (to / total) * 100
        const wide = ((to - from) / total) * 100
        const label = wide > 30 ? 'in' : end > 80 ? 'before' : 'after'
        return `<div class="span ${slow ?? ''}" style="--c:${SERVICES[service]};--i:${i}"><p style="--d:${depth}"><b>${service}</b> ${name}</p><div><i style="left:${end - wide}%;width:${wide}%"><em class="${label}">${seconds(to - from)}</em></i></div></div>`
      })
      .join('')
    find('.lines').innerHTML = logs
      .map(
        ([time, level, text], i) =>
          `<p class="${level}" style="--i:${i}"><span>${time.slice(0, 8)}<s>${time.slice(8)}</s></span> <b>${level}</b> ${text.replace(/(\w+=)/g, '<u>$1</u>')}</p>`,
      )
      .join('')
    tell(incident(), 2)
    if (moving()) start()
    else finish()
  }
  /** Readers who have motion switched off see the whole board at once. */
  function finish() {
    since = STAGES[2]!
    draw()
  }
  function tick(now: number) {
    frame = 0
    if (!inView || !moving() || document.hidden) return
    // 30 pictures a second are enough for a chart.
    if (now - last > 30) {
      if (hover === undefined) since += min(0.05, (now - last) / 1000)
      last = now
      if (since > NEXT) begin(index + 1)
      draw()
    }
    frame ||= requestAnimationFrame(tick)
  }
  function start() {
    if (frame || !inView) return
    if (!moving()) return finish()
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  // A hidden dashboard is never in view, so it rests while another panel is open.
  new IntersectionObserver(([entry]) => {
    inView = !!entry?.isIntersecting
    start()
  }).observe(root)
  new ResizeObserver(draw).observe(root)
  onSwitch(start)
  document.addEventListener('visibilitychange', start)
  latency.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return
    hover = max(34, min(latency.clientWidth - 4, event.offsetX))
    if (!moving()) draw()
  })
  latency.addEventListener('pointerleave', () => {
    hover = undefined
    if (!moving()) draw()
  })

  return { show: () => begin(0), next: () => begin(index + 1) }
}

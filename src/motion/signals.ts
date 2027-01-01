// The observability drawing: a latency spike, the trace of one slow request behind it, and the log line that
// explains it. Three panels stand behind each other in space, and a thread leads from one to the next.
// Every request, time and message in here is made up.
import type { Row } from './graph'

interface Span {
  name: string
  from: number
  to: number
  /** A step inside the one above it. */
  inner?: true
  /** The step that made the request slow. */
  slow?: true
  /** Drawn as this many short steps in a row. */
  parts?: number
}
interface Incident {
  title: string
  rows: Row[]
  seconds: number
  /** The trace ID. The same one stands in the trace and in the logs, and that is how they are found. */
  id: string
  /** Response time (the 95th percentile) at a moment from 0 to 1. */
  curve: (at: number) => number
  /** The moment of the request that the trace shows. */
  at: number
  spans: Span[]
  logs: [time: string, level: 'INFO' | 'WARN', text: string][]
}

const { sin, cos, min, max, exp, PI } = Math
const TAU = PI * 2
const clamp = (v: number) => min(1, max(0, v))
/** How far a movement is that starts at `from` and takes `long` seconds, with a soft end. */
const part = (now: number, from: number, long: number) => 1 - (1 - clamp((now - from) / long)) ** 3
const hill = (at: number, middle: number, wide: number) => exp(-(((at - middle) / wide) ** 2))
const ripple = (at: number) => 0.56 + 0.035 * sin(at * 43) + 0.025 * sin(at * 97)
const SECONDS = 10

export const incidents: Incident[] = [
  {
    title: 'Cause: no free connection',
    rows: [
      ['Metric', 'Response time jumps from 0.6 s to 1.9 s.'],
      ['Trace', '1.21 s of 1.84 s is spent waiting.'],
      ['Log', 'All 10 database connections were in use.'],
    ],
    seconds: SECONDS,
    id: '4bf92f35',
    curve: (at) => ripple(at) + 1.34 * hill(at, 0.68, 0.085),
    at: 0.675,
    spans: [
      { name: 'Policy question', from: 0, to: 1.84 },
      { name: 'Check sign-in', from: 0.02, to: 0.08 },
      { name: 'Search graph', from: 0.08, to: 0.31 },
      { name: 'Look up policies', from: 0.31, to: 1.6 },
      { name: 'Wait for connection', from: 0.33, to: 1.54, inner: true, slow: true },
      { name: 'Write answer', from: 1.6, to: 1.84 },
    ],
    logs: [
      ['10:20:14', 'INFO', 'Question received'],
      ['10:20:16', 'WARN', 'Pool full (10 of 10), waited 1.21 s'],
      ['10:20:16', 'INFO', 'Answer sent in 1.84 s'],
    ],
  },
  {
    title: 'Cause: one query for each policy',
    rows: [
      ['Metric', 'Response time climbs to 1.4 s.'],
      ['Trace', '48 short queries run in a row.'],
      ['Log', 'One request sent 48 queries.'],
    ],
    seconds: SECONDS,
    id: 'a3ce929d',
    curve: (at) => ripple(at) + 0.84 / (1 + exp(-(at - 0.46) * 34)),
    at: 0.72,
    spans: [
      { name: 'Policy question', from: 0, to: 1.42 },
      { name: 'Check sign-in', from: 0.02, to: 0.08 },
      { name: 'Search graph', from: 0.08, to: 0.3 },
      { name: 'Load policies', from: 0.3, to: 1.2 },
      { name: '48 queries', from: 0.32, to: 1.19, inner: true, slow: true, parts: 48 },
      { name: 'Write answer', from: 1.2, to: 1.42 },
    ],
    logs: [
      ['10:21:35', 'INFO', 'Found 48 policies'],
      ['10:21:36', 'WARN', '48 queries in one request'],
      ['10:21:37', 'INFO', 'Answer sent in 1.42 s'],
    ],
  },
  {
    title: 'Cause: sign-in timed out',
    rows: [
      ['Metric', 'Two spikes, both close to 2 s.'],
      ['Trace', 'The first sign-in try takes 1.00 s.'],
      ['Log', 'The sign-in service did not answer in time.'],
    ],
    seconds: SECONDS,
    id: '0e0e4736',
    curve: (at) => ripple(at) + 1.3 * hill(at, 0.3, 0.05) + 1.42 * hill(at, 0.74, 0.055),
    at: 0.738,
    spans: [
      { name: 'Policy question', from: 0, to: 1.96 },
      { name: 'Check sign-in', from: 0.02, to: 1.32 },
      { name: 'First try', from: 0.03, to: 1.03, inner: true, slow: true },
      { name: 'Second try', from: 1.06, to: 1.31, inner: true },
      { name: 'Search graph', from: 1.32, to: 1.72 },
      { name: 'Write answer', from: 1.72, to: 1.96 },
    ],
    logs: [
      ['10:22:08', 'WARN', 'Sign-in timed out after 1.00 s'],
      ['10:22:09', 'INFO', 'Second try worked'],
      ['10:22:09', 'INFO', 'Answer sent in 1.96 s'],
    ],
  },
]

/** The top of the chart, and the end of the time line of a trace, in seconds. */
const TOP = 2.25
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace'

interface Look {
  INK: string
  QUIET: string
  BLUE: string
  WARN: string
  PAPER: string
}
/** Where the drawing stands. `left` is the edge of the words, if they are beside it. */
interface View {
  W: number
  H: number
  left: number
  yaw: number
  pitch: number
  clock: number
  /** Seconds since this incident began. */
  since: number
  /** From 0, hidden, to 1. */
  shown: number
  /** The panel the reader points at, or -1. */
  hover: number
}
interface Panel {
  x: number
  y: number
  w: number
  h: number
  z: number
}

/** The panel that is in front at this moment: 0 to 2, or -1 once all three are told. */
const stage = (since: number) => (since < 1.5 ? 0 : since < 3.1 ? 1 : since < 5.6 ? 2 : -1)

export function signals(ctx: CanvasRenderingContext2D, look: Look, count: number) {
  const { INK, QUIET, BLUE, WARN, PAPER } = look
  const lift = [0, 0, 0]
  let panels: Panel[] = []
  let place = (_: Panel, x: number, y: number): readonly [number, number] => [x, y]
  let small = false
  let head = 34

  /** Each dot is one request: when it came in, and how long it took. */
  const requests = incidents.map(({ curve, at, spans }) => {
    let seed = 7
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    return Array.from({ length: count }, (_, i): readonly [number, number] => {
      if (!i) return [at, spans[0]!.to]
      const when = (i + random() * 0.9) / count
      return [when, curve(when) * (0.34 + 0.66 * random() ** 0.8 + (random() > 0.96 ? 0.1 : 0))]
    })
  })
  const now = requests[0]!.map(([x, y]) => [x, y] as [number, number])

  const font = (weight: number, size: number, family = "'Signal Sans', sans-serif") =>
    (ctx.font = `${weight} ${size}px ${family}`)
  const write = (
    text: string,
    x: number,
    y: number,
    color: string,
    alpha: number,
    align: CanvasTextAlign = 'left',
  ) => {
    ctx.textAlign = align
    ctx.fillStyle = color
    ctx.globalAlpha = alpha
    ctx.fillText(text, x, y)
  }
  const box = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath()
    ctx.roundRect(x, y, max(0, w), h, min(r, max(0, w) / 2))
  }
  const line = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()
  }

  const chart = ({ x, y, w, h }: Panel) => {
    const left = x + (small ? 30 : 46)
    const top = y + head + (small ? 2 : 6)
    const wide = x + w - (small ? 12 : 20) - left
    const high = y + h - (small ? 18 : 26) - top
    return {
      left,
      top,
      wide,
      high,
      at: (u: number) => left + u * wide,
      up: (s: number) => top + high * (1 - s / TOP),
    }
  }

  /** Works out where the panels stand. Runs before anything else in a frame. */
  function arrange(view: View, share: number) {
    const { W, H, left, yaw, pitch, since, hover } = view
    small = W < 520
    head = small ? 25 : 38
    const front = hover >= 0 ? hover : stage(since)
    lift.forEach((v, i) => (lift[i] = v + ((i === front ? 1 : 0) - v) * share))
    const room = W - left
    const w = min(room * (small ? 0.9 : 0.84), 940)
    const gap = small ? 13 : 24
    const all = min(H * (small ? 0.93 : 0.87), small ? 400 : 640) - gap * 2
    const heights = [0.34, small ? 0.41 : 0.43, small ? 0.25 : 0.23].map((part) => part * all)
    let y = -(all + gap * 2) / 2
    panels = heights.map((h, i) => {
      const panel = { x: -w / 2, y, w, h, z: (i - 1) * (small ? 24 : 70) + lift[i]! * (small ? 10 : 30) }
      y += h + gap
      return panel
    })
    const cx = (left + W) / 2
    const cy = H / 2
    place = ({ z }, px, py) => {
      const k = 1 / (1 - z / 1500)
      return [
        cx + (px * cos(yaw) + z * sin(yaw)) * k,
        cy + (py * cos(pitch) + px * sin(yaw) * sin(pitch) - z * cos(yaw) * sin(pitch)) * k,
      ]
    }
  }

  /** Draws in the flat space of one panel. */
  function on(panel: Panel, draw: () => void) {
    const o = place(panel, 0, 0)
    const i = place(panel, 1, 0)
    const j = place(panel, 0, 1)
    ctx.save()
    ctx.transform(i[0] - o[0], i[1] - o[1], j[0] - o[0], j[1] - o[1], o[0], o[1])
    draw()
    ctx.restore()
  }

  function sheet({ x, y, w, h }: Panel, up: number, alpha: number) {
    const r = small ? 9 : 14
    // A second edge behind the first gives the panel a thickness.
    ctx.strokeStyle = BLUE
    ctx.lineWidth = 1
    ctx.globalAlpha = alpha * 0.16
    box(x + 5, y - 5, w, h, r)
    ctx.stroke()
    ctx.fillStyle = PAPER
    ctx.globalAlpha = alpha * 0.9
    box(x, y, w, h, r)
    ctx.fill()
    ctx.fillStyle = BLUE
    ctx.globalAlpha = alpha * (0.055 + 0.05 * up)
    ctx.fill()
    ctx.globalAlpha = alpha * (0.26 + 0.5 * up)
    ctx.stroke()
  }

  /** The name of a panel, what it shows, and the trace ID that ties it to the others. */
  function title({ x, y, w }: Panel, name: string, about: string, side: string, alpha: number) {
    const base = y + (small ? 17 : 25)
    const inset = small ? 11 : 18
    font(580, small ? 12 : 15)
    write(name, x + inset, base, INK, alpha)
    const wide = ctx.measureText(name).width
    font(420, small ? 11 : 13.5)
    write(about, x + inset + wide + (small ? 7 : 10), base, QUIET, alpha)
    if (!side) return
    font(520, small ? 9.5 : 11.5, MONO)
    const long = ctx.measureText(side).width
    ctx.strokeStyle = WARN
    ctx.lineWidth = 1
    ctx.globalAlpha = alpha * 0.55
    box(x + w - inset - long - 12, base - (small ? 11 : 14), long + 12, small ? 15 : 19, 5)
    ctx.stroke()
    write(side, x + w - inset - 6, base - (small ? 0.5 : 0), WARN, alpha, 'right')
  }

  /** The line at one second turns from calm to slow. */
  function heat(up: (s: number) => number) {
    const fill = ctx.createLinearGradient(0, up(1.35), 0, up(0.75))
    fill.addColorStop(0, WARN)
    fill.addColorStop(1, BLUE)
    return fill
  }

  function metrics(panel: Panel, { curve, at, spans }: Incident, view: View, alpha: number) {
    const { left, top, wide, high, at: across, up } = chart(panel)
    const done = part(view.since, 0.1, 1.1)
    title(panel, 'Metrics', 'Response time, p95', '', alpha)
    font(420, small ? 9.5 : 11.5)
    ctx.strokeStyle = BLUE
    ctx.lineWidth = 1
    for (const s of [0, 1, 2]) {
      ctx.globalAlpha = alpha * (s ? 0.14 : 0.34)
      line(left, up(s), left + wide, up(s))
      write(s + ' s', left - (small ? 6 : 10), up(s) + 3.5, QUIET, alpha, 'right')
    }
    ;['10:00', '10:10', '10:20', '10:30'].forEach((text, i) =>
      write(
        text,
        across(i / 3),
        top + high + (small ? 12 : 17),
        QUIET,
        alpha,
        (['left', 'center', 'center', 'right'] as const)[i],
      ),
    )
    const steps = 110
    const trail = () => {
      ctx.beginPath()
      for (let i = 0; i <= steps * done; i++) ctx.lineTo(across(i / steps), up(curve(i / steps)))
    }
    const color = heat(up)
    trail()
    ctx.lineTo(across(done), up(0))
    ctx.lineTo(left, up(0))
    ctx.fillStyle = color
    ctx.globalAlpha = alpha * 0.1
    ctx.fill()
    trail()
    ctx.lineJoin = 'round'
    ctx.strokeStyle = color
    ctx.globalAlpha = alpha * 0.2
    ctx.lineWidth = small ? 5 : 8
    ctx.stroke()
    ctx.globalAlpha = alpha
    ctx.lineWidth = small ? 1.6 : 2.2
    ctx.stroke()
    // The one request that the trace opens
    const found = part(view.since, 0.95, 0.5)
    if (!found) return
    const x = across(at)
    const y = up(spans[0]!.to)
    ctx.strokeStyle = WARN
    ctx.lineWidth = 1.6
    ctx.globalAlpha = alpha * found
    ctx.beginPath()
    ctx.arc(x, y, (small ? 5.5 : 8) + (1 - found) * 24, 0, TAU)
    ctx.stroke()
    const beat = (view.clock * 0.6) % 1
    ctx.globalAlpha = alpha * found * (1 - beat) * 0.7
    ctx.beginPath()
    ctx.arc(x, y, (small ? 5.5 : 8) + beat * (small ? 9 : 16), 0, TAU)
    ctx.stroke()
  }

  const rows = ({ x, y, w, h }: Panel) => {
    const names = w * (small ? 0.4 : 0.3)
    const left = x + names
    const wide = w - names - (small ? 42 : 66)
    const high = (h - head - (small ? 7 : 26)) / 6
    return {
      left,
      high,
      at: (s: number) => left + (s / 2) * wide,
      mid: (i: number) => y + head + high * (i + 0.5),
    }
  }
  function trace(panel: Panel, { spans, id }: Incident, view: View, alpha: number) {
    const { at, mid, high } = rows(panel)
    const inset = panel.x + (small ? 11 : 18)
    const reach = part(view.since, 1.75, 1.2) * 2
    title(panel, 'Trace', 'One slow request', id, alpha)
    ctx.strokeStyle = BLUE
    ctx.lineWidth = 1
    font(420, 11.5)
    for (const s of [0, 0.5, 1, 1.5, 2]) {
      ctx.globalAlpha = alpha * 0.13
      line(at(s), mid(0) - high / 2, at(s), mid(5) + high / 2)
      if (!small) write(s + ' s', at(s), mid(5) + high / 2 + 15, QUIET, alpha, 'center')
    }
    const thick = min(high * 0.56, 15)
    spans.forEach(({ name, from, to, inner, slow, parts }, i) => {
      const y = mid(i)
      const seen = alpha * part(view.since, 1.6 + i * 0.07, 0.4)
      const indent = inner ? (small ? 9 : 16) : 0
      if (slow) {
        ctx.fillStyle = WARN
        ctx.globalAlpha = seen * 0.09
        box(panel.x + (small ? 4 : 8), y - high / 2, panel.w - (small ? 8 : 16), high, 5)
        ctx.fill()
      }
      if (inner) {
        ctx.strokeStyle = QUIET
        ctx.globalAlpha = seen * 0.6
        ctx.beginPath()
        ctx.moveTo(inset + 3, y - high * 0.5)
        ctx.lineTo(inset + 3, y)
        ctx.lineTo(inset + indent - 3, y)
        ctx.stroke()
      }
      font(slow ? 560 : 440, small ? 11 : 13.5)
      write(
        name,
        inset + indent,
        y + (small ? 3.8 : 4.6),
        slow ? WARN : INK,
        seen * (i && !slow ? 0.85 : 1),
      )
      const end = min(to, reach)
      if (end <= from) return
      ctx.fillStyle = slow ? WARN : BLUE
      if (slow) {
        ctx.globalAlpha = seen * (0.16 + 0.07 * sin(view.clock * 3))
        box(at(from) - 4, y - thick / 2 - 4, at(end) - at(from) + 8, thick + 8, 8)
        ctx.fill()
      }
      ctx.globalAlpha = seen * (i ? 0.95 : 0.55)
      if (parts) {
        const one = (to - from) / parts
        for (let k = 0; k < parts && from + k * one < end; k++) {
          box(at(from + k * one), y - thick / 2, (at(one) - at(0)) * 0.6, thick, 1.5)
          ctx.fill()
        }
      } else {
        box(at(from), y - thick / 2, max(3, at(end) - at(from)), thick, 3.5)
        ctx.fill()
      }
      if (end === to) {
        font(slow ? 560 : 440, small ? 10 : 12.5)
        write(
          (to - from).toFixed(2) + ' s',
          at(to) + (small ? 5 : 9),
          y + (small ? 3.5 : 4.4),
          slow ? WARN : QUIET,
          seen,
        )
      }
    })
  }

  const entry = ({ y, h }: Panel, i: number) => {
    const high = (h - head - (small ? 6 : 12)) / 3
    return { high, mid: y + head + high * (i + 0.5) }
  }
  function logs(panel: Panel, { logs: entries, id }: Incident, view: View, alpha: number) {
    title(panel, 'Logs', 'Same request', id, alpha)
    const inset = panel.x + (small ? 11 : 18)
    const size = small ? 9.5 : 12.5
    entries.forEach(([time, level, text], i) => {
      const { mid, high } = entry(panel, i)
      const seen = part(view.since, 3.2 + i * 0.16, 0.4)
      const slow = level === 'WARN'
      if (slow) {
        ctx.fillStyle = WARN
        ctx.globalAlpha = alpha * seen * 0.13
        box(panel.x + (small ? 4 : 8), mid - high / 2, panel.w - (small ? 8 : 16), high, 5)
        ctx.fill()
      }
      const base = mid + size * 0.35
      const slide = (1 - seen) * 14
      font(440, size, MONO)
      const unit = ctx.measureText('0').width
      write(time, inset + slide, base, QUIET, alpha * seen)
      font(slow ? 650 : 440, size, MONO)
      write(level, inset + slide + unit * 9.2, base, slow ? WARN : BLUE, alpha * seen)
      write(text, inset + slide + unit * 14.4, base, INK, alpha * seen * (slow ? 1 : 0.8))
    })
  }

  /** Leads the eye from one panel to the next. */
  function thread(
    from: readonly [number, number],
    to: readonly [number, number],
    done: number,
    view: View,
  ) {
    if (!done) return
    const middle = (from[1] + to[1]) / 2
    const spot = (t: number) => {
      const s = 1 - t
      const [a, b, c, d] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t]
      return [(a + b) * from[0] + (c + d) * to[0], a * from[1] + (b + c) * middle + d * to[1]] as const
    }
    ctx.strokeStyle = ctx.fillStyle = WARN
    for (const [width, alpha] of [
      [small ? 6 : 9, 0.18],
      [small ? 1.5 : 2, 1],
    ] as const) {
      ctx.lineWidth = width
      ctx.globalAlpha = alpha * view.shown
      ctx.beginPath()
      for (let t = 0; t <= done + 0.001; t += 0.04) ctx.lineTo(...spot(min(t, done)))
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.arc(...spot(done), small ? 2.6 : 3.6, 0, TAU)
    ctx.fill()
    if (done < 1) return
    const t = (view.clock * 0.55) % 1
    ctx.fillStyle = INK
    ctx.globalAlpha = sin(t * PI) * view.shown
    ctx.beginPath()
    ctx.arc(...spot(t), small ? 2.2 : 3, 0, TAU)
    ctx.fill()
  }

  return {
    stage,
    /** Moves everything one step on. `share` is how much of the way to its goal it goes. */
    move(index: number, view: View, share: number) {
      arrange(view, share)
      requests[index]!.forEach(([x, y], i) => {
        now[i]![0] += (x - now[i]![0]) * share
        now[i]![1] += (y - now[i]![1]) * share
      })
    },
    /** Where dot `i` stands on the chart, its color and its strength. */
    dot(i: number, since: number) {
      const [x, y] = now[i]!
      const { at, up } = chart(panels[0]!)
      return {
        at: place(panels[0]!, at(x), up(min(TOP, y))),
        slow: y > 1.05,
        alpha: (x <= part(since, 0.1, 1.1) ? (i ? 0.62 : 1) : 0.12) * (i || y > 1 ? 1 : 0.6),
        size: i ? (small ? 1.1 : 1.7) : small ? 2.6 : 3.6,
      }
    },
    paint(index: number, view: View) {
      const incident = incidents[index]!
      const any = max(...lift)
      const [chartPanel, tracePanel, logPanel] = panels as [Panel, Panel, Panel]
      ctx.textBaseline = 'alphabetic'
      ctx.lineCap = 'butt'
      ;[metrics, trace, logs].forEach((draw, i) => {
        const open = part(view.since, [0, 1.35, 2.95][i]!, 0.5)
        const alpha = view.shown * (1 - 0.34 * any * (1 - lift[i]!))
        on(panels[i]!, () => {
          sheet(panels[i]!, lift[i]!, alpha * (0.35 + 0.65 * open))
          if (open) draw(panels[i]!, incident, view, alpha * open)
        })
      })
      const slow = incident.spans.findIndex((span) => span.slow)
      const warned = incident.logs.findIndex(([, level]) => level === 'WARN')
      const { at, up } = chart(chartPanel)
      const { at: along, mid } = rows(tracePanel)
      const { from, to } = incident.spans[slow]!
      const { mid: log, high } = entry(logPanel, warned)
      const start = place(chartPanel, at(incident.at), up(incident.spans[0]!.to) + (small ? 6 : 9))
      ctx.lineCap = 'round'
      thread(
        start,
        // Clear of the trace ID in the corner
        place(
          tracePanel,
          min(along(incident.spans[0]!.to) - 5, tracePanel.x + tracePanel.w * (small ? 0.72 : 0.84)),
          mid(0) - (small ? 5 : 8),
        ),
        part(view.since, 1.2, 0.6),
        view,
      )
      thread(
        place(tracePanel, along(from + (to - from) * 0.7), mid(slow) + (small ? 6 : 10)),
        // Between the messages and the trace ID
        place(logPanel, logPanel.x + logPanel.w * (small ? 0.72 : 0.66), log - high / 2),
        part(view.since, 2.75, 0.6),
        view,
      )
    },
    /** The panel at a point on the canvas, or -1. */
    hit: (x: number, y: number) =>
      panels.findLastIndex((panel) => {
        const a = place(panel, panel.x, panel.y)
        const b = place(panel, panel.x + panel.w, panel.y + panel.h)
        const tilt = (place(panel, panel.x + panel.w, panel.y)[1] - a[1]) * ((x - a[0]) / (b[0] - a[0]))
        const bottom = place(panel, panel.x, panel.y + panel.h)[1]
        return x > a[0] && x < b[0] && y > a[1] + tilt && y < bottom + tilt
      }),
  }
}

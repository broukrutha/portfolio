// The UBS work as one 3D drawing: an example knowledge graph, a search that finds problems in it, and the
// trace of a slow request. Every name, passage and number in here is made up. None of it comes from the bank.
import { graphics } from './gl'
import { moving, onSwitch } from './switch'

type Kind = 'Obligation' | 'Policy' | 'Control'
type Spot = [x: number, y: number, z: number]
export type Row = readonly [label: string, text: string]
export interface Example {
  title: string
  rows: Row[]
}
interface Scene extends Example {
  /** Links in the order they light up. Nodes light up as a link reaches them. */
  path: (readonly [from: number, to: number])[]
  /** Nodes in the warning colour. */
  warn: number[]
  /** Nodes that are lit even if no link leads to them. */
  extra?: number[]
  seconds: number
}

const { sin, cos, sqrt, min, max, hypot, PI } = Math
const TAU = PI * 2
let seed = 20
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647

const POLICIES = [
  'Client onboarding',
  'Record keeping',
  'Market conduct',
  'Communications',
  'Data protection',
  'Business continuity',
  'Order handling',
]
const CONTROLS = [
  'ID document check',
  'Sanctions screening',
  'Archive retention',
  'Deletion review',
  'Trade monitoring',
  'Manual trade review',
  'Call recording',
  'Access review',
  'Conflict register',
  'Recovery drill',
  'Backup restore test',
  'Price sampling',
]
/** Each obligation, the policies that answer it, and the controls that check it. */
const OBLIGATIONS: [name: string, policies: number[], controls: [policy: number, control: number][]][] =
  [
    ['Keep client records', [1, 4], [[1, 2], [4, 3]]], // prettier-ignore
    ['Verify client identity', [0], [[0, 0]]],
    ['Record order calls', [3, 1], [[3, 6], [1, 2]]], // prettier-ignore
    ['Test recovery plans', [5], [[5, 9], [5, 10]]], // prettier-ignore
    ['Report suspicious trades', [2], [[2, 4], [2, 5]]], // prettier-ignore
    ['Protect client data', [4], [[4, 7]]],
    ['Disclose conflicts of interest', [2, 3], [[2, 8]]],
    ['Screen sanctions lists', [0], [[0, 1]]],
    ['Check for the best price', [6], [[6, 11]]],
    ['Answer complaints in time', [3], []],
  ]

const names: string[] = []
const kinds: Kind[] = []
const add = (kind: Kind, name: string) => kinds.push(kind) && names.push(name) - 1
const P = POLICIES.map((name) => add('Policy', name))
const C = CONTROLS.map((name) => add('Control', name))
const O = OBLIGATIONS.map(([name]) => add('Obligation', name))
const NAMED = names.length
const EXTRA = 7
const TOTAL = NAMED * (1 + EXTRA)

const links: (readonly [from: number, to: number])[] = []
const linkAt = new Map<string, number>()
const link = (from: number, to: number) => {
  const key = from + '-' + to
  if (!linkAt.has(key)) linkAt.set(key, links.push([from, to]) - 1)
  return [from, to] as const
}
const routes = OBLIGATIONS.map(([, policies, controls], o) => [
  ...policies.map((p) => link(O[o]!, P[p]!)),
  ...controls.map(([p, c]) => link(P[p]!, C[c]!)),
])
const near = names.map((_, i) => links.flatMap(([a, b]) => (a === i ? [b] : b === i ? [a] : [])))

/** Linked names pull together, all names push apart. The result is scaled to a ball of radius 1. */
function settle(): Spot[] {
  const spots = names.map((_, i): Spot => {
    const y = 1 - (2 * (i + 0.5)) / NAMED
    const r = sqrt(1 - y * y)
    return [r * cos(i * 2.39996), y, r * sin(i * 2.39996)]
  })
  for (let step = 0; step < 260; step++) {
    const pull = 0.06 * (1 - step / 300)
    const move = spots.map((): Spot => [0, 0, 0])
    for (let i = 0; i < NAMED; i++)
      for (let j = i + 1; j < NAMED; j++) {
        const d = spots[i]!.map((v, k) => v - spots[j]![k]!) as Spot
        const long = max(0.05, hypot(...d))
        const push = 0.16 / (long * long) - (near[i]!.includes(j) ? (long - 0.34) * 3.4 : 0)
        for (let k = 0; k < 3; k++) {
          move[i]![k]! += (d[k]! / long) * push
          move[j]![k]! -= (d[k]! / long) * push
        }
      }
    spots.forEach((spot, i) => {
      for (let k = 0; k < 3; k++)
        spot[k]! += max(-0.12, min(0.12, (move[i]![k]! - spot[k]! * 1.3) * pull))
    })
  }
  const size = max(...spots.map((spot) => hypot(...spot)))
  const all = spots.map((spot) => spot.map((v) => v / size) as Spot)
  // Small unnamed dots around every name give the graph its depth.
  for (let i = 0; i < NAMED * EXTRA; i++) {
    const [x, y, z] = all[i % NAMED]!
    const up = random() * 2 - 1
    const turn = random() * TAU
    const r = 0.12 + random() * 0.26
    const flat = r * sqrt(1 - up * up)
    all.push([x + flat * cos(turn), y + r * up, z + flat * sin(turn)])
  }
  return all
}

const list = (ids: number[]) => ids.map((i) => names[i]).join(' and ')
const cover = (o: number): Scene => {
  const [name, policies, controls] = OBLIGATIONS[o]!
  return {
    title: 'One obligation, traced',
    rows: [
      ['Obligation', name],
      ['Policy', list(policies.map((p) => P[p]!))],
      ['Control', list(controls.map(([, c]) => C[c]!))],
    ],
    path: routes[o]!,
    warn: [],
    seconds: 5.5,
  }
}
const graph = [0, 3, 2, 4, 1, 5].map(cover)

const search: Scene[] = [
  {
    title: 'Conflict found',
    rows: [
      ['Record keeping, 4.2', 'Keep client records for seven years.'],
      ['Data protection, 3.1', 'Delete client records after five years.'],
    ],
    path: [link(O[0]!, P[1]!), link(O[0]!, P[4]!)],
    warn: [P[1]!, P[4]!],
    seconds: 7,
  },
  {
    title: 'Gap found',
    rows: [
      ['Communications, 2.5', 'Answer every complaint within 15 days.'],
      ['Controls', 'None is linked to this obligation.'],
    ],
    path: [link(O[9]!, P[3]!)],
    warn: [O[9]!],
    seconds: 7,
  },
  {
    title: 'Overlap found',
    rows: [
      ['Trade monitoring', 'Flag unusual trades every day.'],
      ['Manual trade review', 'Look through unusual trades every day.'],
    ],
    path: [link(O[4]!, P[2]!), link(P[2]!, C[4]!), link(P[2]!, C[5]!)],
    warn: [C[4]!, C[5]!],
    seconds: 7,
  },
]

const STEPS = ['Request', 'Sign-in check', 'Graph search', 'Policy lookup', 'Write answer']
/** When each step of a request starts and ends, in seconds. The last value is the slow step. */
const REQUESTS: [spans: [number, number][], slow: number][] = [
  [[[0, 1.84], [0.03, 0.09], [0.09, 0.33], [0.33, 1.62], [1.62, 1.84]], 3], // prettier-ignore
  [[[0, 0.71], [0.03, 0.09], [0.09, 0.31], [0.31, 0.44], [0.44, 0.71]], -1], // prettier-ignore
  [[[0, 2.1], [0.03, 1.38], [1.38, 1.61], [1.61, 1.76], [1.76, 2.1]], 1], // prettier-ignore
]
const time = ([from, to]: [number, number]) => (to - from).toFixed(2) + ' s'
const traces: Scene[] = REQUESTS.map(([spans, slow]) => ({
  title: slow < 0 ? 'A normal request' : 'A slow request',
  rows: [
    ['Whole request', time(spans[0]!)],
    slow < 0
      ? ['Slowest step', 'None stands out']
      : ['Slowest step', STEPS[slow] + ', ' + time(spans[slow]!)],
  ],
  path: [],
  warn: [],
  seconds: 6,
}))

const ROW = (row: number) => -0.58 + row * 0.31

/** The same dots as bars on a timeline: one row for each step, as long as the step took. */
const bars = REQUESTS.map(([spans]) => {
  const whole = spans.reduce((sum, [from, to]) => sum + to - from, 0)
  const spots: Spot[] = []
  spans.forEach(([from, to], row) => {
    const left = TOTAL - spots.length
    const count =
      row === spans.length - 1 ? left : max(4, Math.round(((to - from) / whole) * TOTAL * 0.94))
    for (let i = 0; i < count; i++) {
      const across = count > 1 ? i / (count - 1) : 0
      spots.push([
        -1.18 + ((from + (to - from) * across) / 2.1) * 2.36,
        ROW(row) + (i % 2 ? 0.018 : -0.018),
        0,
      ])
    }
  })
  return spots.slice(0, TOTAL)
})
const rowOf = bars.map((spots) => spots.map(([, y]) => Math.round((y - ROW(0)) / 0.31)))

const modes = [graph, search, traces]

/** Draws on `canvas`, and calls `tell` with the words for each new example. */
export function graph3d(
  canvas: HTMLCanvasElement,
  words: HTMLElement,
  tell: (example: Example, mode: number) => void,
) {
  const ctx = canvas.getContext('2d')
  const style = getComputedStyle(canvas)
  const color = (name: string) => style.getPropertyValue(name).trim()
  const INK = color('--ink')
  const BLUE = color('--signal')
  const WARN = color('--warn')
  const PAPER = color('--paper')
  const home = settle()
  // The graph opens from its middle the first time it is seen.
  const spots = home.map((spot) => spot.map((v) => v * 0.1) as Spot)
  const lit = new Float32Array(TOTAL)
  const flow = new Float32Array(links.length)
  const chosen: number[] = []
  const coarse = graphics() === 'light'

  let mode = 0
  let index = 0
  let clock = 0
  let since = 0
  let web = 1
  let yaw = 0.4
  let pitch = 0.1
  let aim: [number, number] = [yaw, pitch]
  let hover = -1
  let held: [number, number] | undefined
  let inView = false
  let frame = 0
  let last = 0
  let seen: { x: number; y: number; z: number; k: number }[] = []

  const scene = () => modes[mode]![index]!

  const turn = ([x, y, z]: Spot, a: number, b: number): Spot => {
    const side = x * cos(a) + z * sin(a)
    const deep = z * cos(a) - x * sin(a)
    return [side, y * cos(b) - deep * sin(b), y * sin(b) + deep * cos(b)]
  }
  /** The view that keeps the lit names apart from each other and close to the reader. */
  function bestView(ids: number[]): [number, number] {
    let best: [number, number] = [0, 0]
    let top = -Infinity
    for (let i = 0; i < 48; i++)
      for (const b of [-0.45, -0.2, 0.1, 0.35]) {
        const a = (i / 48) * TAU
        const points = ids.map((id) => turn(home[id]!, a, b))
        let apart = 0.62
        points.forEach((p, m) =>
          points.slice(m + 1).forEach((q) => {
            apart = min(apart, hypot((p[0] - q[0]) * 0.7, (p[1] - q[1]) * 1.5))
          }),
        )
        const score = apart * 2.4 + (1.5 * points.reduce((sum, p) => sum + p[2], 0)) / points.length
        if (score > top) {
          top = score
          best = [a, b]
        }
      }
    return best
  }
  function begin(next: number) {
    index = (next + modes[mode]!.length) % modes[mode]!.length
    since = 0
    const ids = [...new Set(scene().path.flat())]
    aim = mode === 2 ? [0.32, -0.2] : bestView(ids)
    // Turn the short way round.
    aim[0] += Math.round((yaw - aim[0]) / TAU) * TAU
    tell(scene(), mode)
    if (!moving()) finish()
  }
  /** Jumps to the end of the scene, for readers who have motion switched off. */
  function finish() {
    since = 3
    yaw = aim[0]
    pitch = aim[1]
    advance(1)
    paint()
  }

  function advance(share: number) {
    const goal = mode === 2 ? bars[index]! : home
    spots.forEach((spot, i) => {
      for (let k = 0; k < 3; k++) spot[k]! += (goal[i]![k]! - spot[k]!) * share
    })
    web += ((mode === 2 ? 0 : 1) - web) * share
    const { path } = scene()
    const on = new Set<number>()
    const drawn = new Map<number, number>()
    if (hover >= 0) {
      on.add(hover)
      near[hover]!.forEach((i) => on.add(i))
      links.forEach((pair, i) => pair.includes(hover) && drawn.set(i, 1))
    } else if (mode < 2) {
      // Links that start at an obligation go first. The ones that leave a policy follow.
      for (const [from, to] of path) {
        const late = kinds[from] === 'Policy' ? 0.95 : 0.2
        const done = min(1, max(0, (since - late) / 0.7))
        drawn.set(linkAt.get(from + '-' + to)!, done)
        if (since > late - 0.2) on.add(from)
        if (done > 0.9) on.add(to)
      }
    }
    links.forEach((_, i) => {
      const to = drawn.get(i) ?? 0
      flow[i] = to ? max(to, flow[i]! * 0.9) : flow[i]! * (1 - share)
    })
    for (let i = 0; i < NAMED; i++) lit[i]! += ((on.has(i) ? 1 : 0) - lit[i]!) * min(1, share * 1.6)
    if (!held) {
      const slow = 1 - (1 - share) ** 0.5
      yaw += (aim[0] - yaw) * slow
      pitch += (aim[1] - pitch) * slow
    }
  }

  function size() {
    const ratio = min(coarse ? 1 : 2, devicePixelRatio)
    const w = Math.round(canvas.clientWidth * ratio)
    const h = Math.round(canvas.clientHeight * ratio)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    return ratio
  }

  function shape(kind: Kind, x: number, y: number, r: number) {
    ctx!.beginPath()
    if (kind === 'Obligation') ctx!.arc(x, y, r, 0, TAU)
    else if (kind === 'Policy') ctx!.roundRect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8, r * 0.35)
    else {
      ctx!.moveTo(x, y - r * 1.2)
      ctx!.lineTo(x + r * 1.2, y)
      ctx!.lineTo(x, y + r * 1.2)
      ctx!.lineTo(x - r * 1.2, y)
      ctx!.closePath()
    }
  }

  function paint() {
    if (!ctx || !canvas.clientWidth) return
    const ratio = size()
    const W = canvas.clientWidth
    const H = canvas.clientHeight
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, W, H)
    // On a wide screen the words lie over the left part of the canvas.
    const box = canvas.getBoundingClientRect()
    const text = words.getBoundingClientRect()
    const beside = text.top < box.bottom - 40 && text.right < box.right - 200
    const left = beside ? text.right - box.left + 24 : 0
    const cx = (left + W) / 2
    const cy = H / 2
    const room = W - left
    const R = mode === 2 ? min(room * 0.36, H * 0.48) : min(room * 0.4, H * 0.42)
    const a = yaw + 0.16 * sin(clock * 0.45)
    const b = pitch + 0.06 * sin(clock * 0.37)
    const wider = mode === 2 ? 1 : min(1.3, max(1, room / H))
    const taller = min(mode === 2 ? 1.45 : 1.3, max(1, H / room) * (mode === 2 && W < 520 ? 1.3 : 1))
    seen = spots.map((spot) => {
      const [x, y, z] = turn(spot, a, b)
      const k = 1 / (1 - z * 0.24)
      return { x: cx + x * R * k * wider, y: cy + y * R * k * taller, z, k }
    })
    const fog = (z: number) => max(0.26, min(1, 0.66 + z * 0.5))
    const focus = max(...lit.subarray(0, NAMED))
    const small = W < 520
    const warn = new Set(hover < 0 && since > 1 ? scene().warn : [])
    ctx.lineCap = 'round'

    // Threads to the unnamed dots
    ctx.strokeStyle = BLUE
    ctx.lineWidth = 0.8
    if (web > 0.02)
      for (let i = NAMED; i < TOTAL; i++) {
        const p = seen[i]!
        const q = seen[i % NAMED]!
        ctx.globalAlpha = 0.36 * fog(p.z) * web
        ctx.beginPath()
        ctx.moveTo(p.x, p.y)
        ctx.lineTo(q.x, q.y)
        ctx.stroke()
      }

    // Links, bent towards the middle of the graph
    const bends: [number, number, number, number, number][] = []
    links.forEach(([from, to], i) => {
      if (web < 0.02) return
      const p = seen[from]!
      const q = seen[to]!
      const mx = (p.x + q.x) / 2 + (cx - (p.x + q.x) / 2) * 0.28
      const my = (p.y + q.y) / 2 + (cy - (p.y + q.y) / 2) * 0.28
      const line = (until: number) => {
        // The first part of the curve, so a link can grow.
        const ex = p.x + (mx - p.x) * until
        const ey = p.y + (my - p.y) * until
        const fx = mx + (q.x - mx) * until
        const fy = my + (q.y - my) * until
        ctx.beginPath()
        ctx.moveTo(p.x, p.y)
        ctx.quadraticCurveTo(ex, ey, ex + (fx - ex) * until, ey + (fy - ey) * until)
        ctx.stroke()
      }
      ctx.strokeStyle = BLUE
      ctx.globalAlpha = (0.25 + 0.5 * fog((p.z + q.z) / 2)) * (1 - 0.3 * focus) * web
      ctx.lineWidth = 1
      line(1)
      const done = flow[i]!
      if (done < 0.02) return
      const hot = warn.has(from) && warn.has(to)
      ctx.strokeStyle = hot ? WARN : BLUE
      ctx.globalAlpha = 0.1 * web
      ctx.lineWidth = 18
      line(done)
      ctx.globalAlpha = 0.22 * web
      ctx.lineWidth = 8
      line(done)
      ctx.globalAlpha = web
      ctx.lineWidth = 2.4
      line(done)
      for (let t = 0.2; t < 0.9; t += 0.15) {
        const s = 1 - t
        const x = s * s * p.x + 2 * s * t * mx + t * t * q.x
        const y = s * s * p.y + 2 * s * t * my + t * t * q.y
        bends.push([x - 4, y - 4, x + 4, y + 4, 1])
      }
      if (done < 1) return
      // Something keeps travelling along a lit link.
      const t = (clock * 0.55 + i * 0.37) % 1
      const s = 1 - t
      ctx.globalAlpha = sin(t * PI) * web
      ctx.fillStyle = INK
      ctx.beginPath()
      ctx.arc(
        s * s * p.x + 2 * s * t * mx + t * t * q.x,
        s * s * p.y + 2 * s * t * my + t * t * q.y,
        2.8,
        0,
        TAU,
      )
      ctx.fill()
    })

    // The track behind each bar of a trace
    const [spans, slow] = REQUESTS[mode === 2 ? index : 0]!
    const reach = mode === 2 ? min(1, since / 1.9) * 2.1 : 0
    const rows = bars[mode === 2 ? index : 0]!
    if (web < 0.5) {
      const shown = 1 - web * 2
      const spot = (at: number, y: number) => {
        const [x, up, z] = turn([-1.18 + (at / 2.1) * 2.36, y, 0], a, b)
        const k = 1 / (1 - z * 0.24)
        return [cx + x * R * k, cy + up * R * k * taller] as const
      }
      ctx.strokeStyle = ctx.fillStyle = BLUE
      ctx.font = `440 ${small ? 11 : 12.5}px 'Signal Sans', sans-serif`
      ctx.textAlign = 'center'
      ctx.lineWidth = 1
      for (const at of [0, 0.5, 1, 1.5, 2]) {
        const foot = spot(at, ROW(4) + 0.17)
        ctx.globalAlpha = 0.2 * shown
        ctx.beginPath()
        ctx.moveTo(...spot(at, ROW(0) - 0.1))
        ctx.lineTo(...foot)
        ctx.stroke()
        ctx.globalAlpha = 0.8 * shown
        ctx.fillText(at + ' s', foot[0], foot[1] + 17)
      }
      ctx.font = `520 ${small ? 12 : 13.5}px 'Signal Sans', sans-serif`
      spans.forEach((span, row) => {
        const point = (at: number) => spot(at, ROW(row))
        const bar = [point(span[0]), point(max(span[0], min(span[1], reach)))] as const
        ctx.strokeStyle = row === slow ? WARN : BLUE
        ctx.globalAlpha = (row === slow ? 0.36 : 0.26) * shown
        ctx.lineWidth = small ? 11 : 17
        ctx.beginPath()
        ctx.moveTo(...bar[0])
        ctx.lineTo(...bar[1])
        ctx.stroke()
        ctx.globalAlpha = shown
        ctx.fillStyle = row === slow ? WARN : INK
        ctx.textAlign = 'left'
        // The name sits above its bar, clear of the tilt and of the edge of the drawing.
        const name = STEPS[row]! + ', ' + time(span)
        const wide = ctx.measureText(name).width
        const x = min(bar[0][0] - 4, W - wide - 12)
        const rise = max(0, point(0)[1] - point(2.1)[1]) / (point(2.1)[0] - point(0)[0])
        ctx.fillText(
          name,
          x,
          bar[0][1] - rise * (min(x + wide, point(span[1])[0]) - bar[0][0]) - (small ? 11 : 16),
        )
      })
    }

    // Dots and names, far ones first
    const order = seen.map((_, i) => i).sort((p, q) => seen[p]!.z - seen[q]!.z)
    for (const i of order) {
      const { x, y, z, k } = seen[i]!
      if (i >= NAMED || web < 0.5) {
        const row = rowOf[mode === 2 ? index : 0]![i]!
        const passed = rows[i]![0] <= -1.18 + (reach / 2.1) * 2.36
        ctx.fillStyle = mode === 2 && row === slow && passed ? WARN : BLUE
        ctx.globalAlpha = web > 0.5 ? fog(z) * (1 - 0.3 * focus) : passed ? 0.95 : 0.22
        ctx.beginPath()
        ctx.arc(x, y, (web > 0.5 ? 1.6 : small ? 1.7 : 2.3) * k, 0, TAU)
        ctx.fill()
        continue
      }
      const on = lit[i]!
      const kind = kinds[i]!
      const r = (kind === 'Policy' ? 6.4 : 4.8) * k * (1 + 0.45 * on) * (small ? 0.85 : 1)
      const hot = warn.has(i)
      // Solid paper under every node, so links end at its edge.
      ctx.globalAlpha = 1
      ctx.fillStyle = PAPER
      shape(kind, x, y, r + 2)
      ctx.fill()
      if (on > 0.05) {
        ctx.globalAlpha = 0.2 * on
        ctx.fillStyle = hot ? WARN : BLUE
        shape(kind, x, y, r + 7 + 2 * sin(clock * 3 + i))
        ctx.fill()
      }
      ctx.globalAlpha = max(on, fog(z) * (1 - 0.25 * focus))
      ctx.fillStyle = ctx.strokeStyle = hot ? WARN : kind === 'Obligation' ? INK : BLUE
      ctx.lineWidth = 1.7
      shape(kind, x, y, r)
      if (kind === 'Control') ctx.stroke()
      else ctx.fill()
    }

    // Names: the lit ones always, the other policies while there is room for them
    if (web > 0.5) {
      /** Places that a name should stay clear of, and how much each one matters. */
      const taken: [number, number, number, number, number][] = [...bends]
      ctx.textBaseline = 'middle'
      const write = (i: number, strong: boolean) => {
        const { x, y, z, k } = seen[i]!
        ctx.font = `${strong ? 560 : 440} ${strong ? (small ? 13 : 15) : small ? 11.5 : 12.5}px 'Signal Sans', sans-serif`
        const wide = ctx.measureText(names[i]!).width
        const gap = 13 * k + (strong ? 3 : 0)
        const outer = x >= cx
        const places = [
          [outer ? gap : -gap - wide, 0],
          [outer ? -gap - wide : gap, 0],
          [-wide / 2, -gap - 11],
          [-wide / 2, gap + 11],
          [outer ? gap : -gap - wide, -18],
          [outer ? gap : -gap - wide, 18],
        ] as const
        let best = -1
        let least = Infinity
        places.forEach(([dx, dy], at) => {
          const area = [x + dx - 3, y + dy - 9, x + dx + wide + 3, y + dy + 9] as const
          const covered = taken.reduce(
            (sum, t) =>
              sum + +(area[0] < t[2] && area[2] > t[0] && area[1] < t[3] && area[3] > t[1]) * t[4],
            area[0] < left + 4 || area[2] > W - 8 || area[1] < 4 || area[3] > H - 4 ? 20 : 0,
          )
          // The place from the last frame wins a tie, so names do not jump about.
          const cost = covered + at * 0.1 - (chosen[i] === at ? 1.5 : 0)
          if (cost < least) {
            least = cost
            best = at
          }
        })
        if (!strong && least > 2) return
        chosen[i] = best
        const [dx, dy] = places[best]!
        taken.push([x + dx - 3, y + dy - 9, x + dx + wide + 3, y + dy + 9, 10])
        ctx.globalAlpha = strong ? max(0.35, lit[i]!) : max(0.5, fog(z)) * (1 - 0.3 * focus)
        ctx.strokeStyle = PAPER
        ctx.lineWidth = 5
        ctx.lineJoin = 'round'
        ctx.textAlign = 'left'
        ctx.strokeText(names[i]!, x + dx, y + dy)
        ctx.fillStyle = warn.has(i) ? WARN : INK
        ctx.fillText(names[i]!, x + dx, y + dy)
      }
      const ids = names.map((_, i) => i)
      const strong = ids.filter((i) => lit[i]! > 0.25).sort((p, q) => lit[q]! - lit[p]!)
      strong.forEach((i) => {
        const { x, y } = seen[i]!
        taken.push([x - 9, y - 9, x + 9, y + 9, 6])
      })
      strong.forEach((i) => write(i, true))
      if (!small)
        ids
          .filter((i) => lit[i]! <= 0.25 && kinds[i] === 'Policy' && seen[i]!.z > -0.2)
          .forEach((i) => write(i, false))
      ctx.textBaseline = 'alphabetic'
    }
    ctx.globalAlpha = 1
  }

  function tick(now: number) {
    frame = 0
    if (!inView || !moving() || document.hidden) return
    const dt = min(0.05, (now - last) / 1000)
    if (!coarse || now - last > 30) {
      last = now
      clock += dt
      since += hover < 0 && !held ? dt : 0
      if (since > scene().seconds) begin(index + 1)
      advance(1 - Math.exp(-dt * 4.2))
      paint()
    }
    frame = requestAnimationFrame(tick)
  }
  function start() {
    if (frame || !inView) return
    if (!moving()) return finish()
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  new IntersectionObserver(([entry]) => {
    inView = !!entry?.isIntersecting
    start()
  }).observe(canvas)
  new ResizeObserver(() => (moving() ? paint() : finish())).observe(canvas)
  void document.fonts.ready.then(() => moving() || finish())
  onSwitch(start)

  const pick = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect()
    const x = event.clientX - box.left
    const y = event.clientY - box.top
    let found = -1
    let best = 26
    if (mode < 2)
      for (let i = 0; i < NAMED; i++) {
        const far = hypot(seen[i]!.x - x, seen[i]!.y - y) - seen[i]!.z * 6
        if (far < best) {
          best = far
          found = i
        }
      }
    if (found === hover) return
    hover = found
    canvas.style.cursor = found < 0 ? '' : 'pointer'
    if (!moving()) finish()
  }
  canvas.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || !seen.length) return
    if (event.pointerType !== 'mouse') pick(event)
    held = [event.clientX, event.clientY]
    canvas.setPointerCapture(event.pointerId)
  })
  canvas.addEventListener('pointermove', (event) => {
    if (!seen.length) return
    if (!held) return event.pointerType === 'mouse' ? pick(event) : undefined
    yaw += (event.clientX - held[0]) * 0.007
    pitch = max(-1, min(1, pitch + (event.clientY - held[1]) * 0.005))
    aim = [yaw, pitch]
    held = [event.clientX, event.clientY]
    if (!moving()) paint()
  })
  const drop = () => (held = undefined)
  canvas.addEventListener('lostpointercapture', drop)
  canvas.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'mouse' || hover < 0) return
    hover = -1
    if (!moving()) finish()
  })

  return {
    show(next: number) {
      mode = next
      hover = -1
      begin(0)
    },
    next() {
      hover = -1
      begin(index + 1)
    },
  }
}

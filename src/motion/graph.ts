// The three UBS projects as one small 3D drawing. The same dots are a knowledge graph, a search through it,
// or requests travelling through a system. It illustrates the idea. It holds no real data.
import { moving, onSwitch } from './switch'

type Spot = readonly [x: number, y: number, z: number, size: number]
const TAU = Math.PI * 2
const { sin, cos, sqrt } = Math

let seed = 11
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647

const COLUMNS = [9, 13, 18] as const
const TOTAL = COLUMNS[0] + COLUMNS[1] + COLUMNS[2]
const column = Array.from({ length: TOTAL }, (_, i) =>
  i < COLUMNS[0] ? 0 : i < COLUMNS[0] + COLUMNS[1] ? 1 : 2,
)
const first = [0, COLUMNS[0], COLUMNS[0] + COLUMNS[1]] as const

/** A disc of evenly spread dots, standing across the line of travel. */
const disc = (i: number, count: number, radius: number): [number, number] => {
  const r = radius * sqrt((i + 0.6) / count)
  return [r * cos(i * 2.39996), r * sin(i * 2.39996)]
}

const graph: Spot[] = column.map((c, i) => {
  const [y, z] = disc(i - first[c]!, COLUMNS[c]!, [0.66, 0.8, 0.92][c]!)
  return [[-0.8, 0, 0.8][c]! + (random() - 0.5) * 0.16, y, z, [1.5, 1.2, 1][c]!]
})
/** One question on the left, the graph in the middle, two findings on the right. */
const search: Spot[] = column.map((c, i) => {
  if (c === 0) return [-0.8, 0, 0, i === 0 ? 2.6 : 0]
  if (c === 2 && i >= TOTAL - 2) return [0.8, i === TOTAL - 1 ? 0.42 : -0.42, 0, 2.2]
  const k = i - COLUMNS[0]
  const lift = 1 - (2 * (k + 0.5)) / (TOTAL - COLUMNS[0] - 2)
  const ring = sqrt(1 - lift * lift)
  return [0.4 * ring * cos(k * 2.39996), 0.86 * lift, 0.86 * ring * sin(k * 2.39996), 1]
})
/** Requests in lanes. Each dot is one step, and one lane takes far longer than the rest. */
const traces: Spot[] = column.map((_, i) => {
  const lane = i % 8
  const angle = (lane / 8) * TAU
  return [
    -0.86 + (Math.floor(i / 8) / 4) * 1.72,
    0.72 * cos(angle),
    0.72 * sin(angle),
    lane === 3 ? 1.9 : 0.9,
  ]
})
const forms = [graph, search, traces]

type Link = readonly [from: number, to: number, strong: boolean]
const links: Link[][] = [[], [], []]
for (let i = 0; i < first[1]; i++)
  for (let k = 0; k < 2; k++) {
    const policy = first[1] + ((i * 3 + k * 5) % COLUMNS[1])
    links[0]!.push([i, policy, i === 2])
  }
for (let i = 0; i < COLUMNS[1]; i++)
  for (let k = 0; k < 2; k++)
    links[0]!.push([first[1] + i, first[2] + ((i * 2 + k * 7) % COLUMNS[2]), i === 6 || i === 11])
for (let i = first[1]; i < TOTAL - 2; i++) {
  const near = search
    .map(
      (spot, k) =>
        [
          k,
          (spot[0] - search[i]![0]) ** 2 +
            (spot[1] - search[i]![1]) ** 2 +
            (spot[2] - search[i]![2]) ** 2,
        ] as const,
    )
    .filter(([k]) => k > i && k < TOTAL - 2)
    .sort((a, b) => a[1] - b[1])
  for (const [k] of near.slice(0, 2)) links[1]!.push([i, k, false])
}
const trail = [0, 12, 17, 25, 30]
trail.forEach((from, i) => {
  if (i < trail.length - 1) links[1]!.push([from, trail[i + 1]!, true])
})
links[1]!.push([25, TOTAL - 2, true], [30, TOTAL - 1, true])
for (let i = 0; i + 8 < TOTAL; i++) links[2]!.push([i, i + 8, i % 8 === 3])

export function graph3d(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  const calm = () => {}
  if (!ctx) return calm
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const dots = graph.map((spot) => [...spot] as [number, number, number, number])
  const show = [1, 0, 0]
  let mode = 0
  let time = 2
  let spin = 0.5
  let lean = 0
  let goal = 0
  let near = false
  let frame = 0
  let last = 0
  const ink = getComputedStyle(canvas).getPropertyValue('--signal').trim()

  function paint() {
    const ratio = Math.min(2, devicePixelRatio)
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio)
      canvas.height = Math.round(h * ratio)
    }
    ctx!.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx!.clearRect(0, 0, w, h)
    ctx!.strokeStyle = ctx!.fillStyle = ink
    const a = cos(spin)
    const b = sin(spin)
    const c = cos(0.62 + lean)
    const d = sin(0.62 + lean)
    const seen = dots.map(([x, y, z, size]) => {
      const up = y * a - z * b
      const deep = y * b + z * a
      const side = x * (0.62 + 0.38 * c) + deep * d * 0.34
      const far = deep * c - x * d
      const k = 1 / (1 - far * 0.3)
      return { x: w / 2 + side * w * 0.5 * k, y: h / 2 + up * h * 0.42 * k, k, far, size }
    })
    links.forEach((set, m) => {
      if (show[m]! < 0.02) return
      for (const [from, to, strong] of set) {
        const p = seen[from]!
        const q = seen[to]!
        const light = 0.5 + 0.25 * (p.far + q.far)
        ctx!.globalAlpha = show[m]! * (strong ? 0.95 : 0.1 + 0.3 * light)
        ctx!.lineWidth = strong ? 2 : 0.9
        ctx!.beginPath()
        ctx!.moveTo(p.x, p.y)
        ctx!.lineTo(q.x, q.y)
        ctx!.stroke()
      }
      // Something always travels: a link being followed, a search, a request.
      set.forEach(([from, to, strong], i) => {
        if (!strong && i % 3) return
        const pace = m === 2 && strong ? 0.16 : 0.42
        const t = (time * pace + i * 0.37) % 1
        const p = seen[from]!
        const q = seen[to]!
        ctx!.globalAlpha = show[m]! * sin(t * Math.PI) * (strong ? 1 : 0.7)
        ctx!.beginPath()
        ctx!.arc(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t, strong ? 3.4 : 2, 0, TAU)
        ctx!.fill()
      })
    })
    for (const dot of [...seen].sort((p, q) => p.far - q.far)) {
      if (dot.size < 0.05) continue
      ctx!.globalAlpha = Math.min(1, Math.max(0.22, 0.5 + 0.62 * dot.far))
      ctx!.beginPath()
      ctx!.arc(dot.x, dot.y, dot.size * 3.3 * dot.k ** 1.6, 0, TAU)
      ctx!.fill()
    }
    ctx!.globalAlpha = 1
  }
  function ease(share: number) {
    forms[mode]!.forEach((spot, i) => {
      for (let k = 0; k < 4; k++) dots[i]![k]! += (spot[k]! - dots[i]![k]!) * share
    })
    for (let m = 0; m < 3; m++) show[m]! += ((m === mode ? 1 : 0) - show[m]!) * share
    lean += (goal - lean) * share
  }
  function tick(now: number) {
    frame = 0
    if (!near || !moving() || document.hidden) return
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    time += dt
    spin += dt * 0.28
    ease(1 - Math.exp(-dt * 4.5))
    paint()
    frame = requestAnimationFrame(tick)
  }
  function start() {
    if (frame || !near) return
    if (!moving()) return paint()
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }
  new IntersectionObserver(([entry]) => {
    near = !!entry?.isIntersecting
    start()
  }).observe(canvas)
  new ResizeObserver(paint).observe(canvas)
  onSwitch(start)
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || still.matches) return
    const box = canvas.getBoundingClientRect()
    goal = ((event.clientX - box.left) / box.width - 0.5) * 1.1
  })
  canvas.addEventListener('pointerleave', () => (goal = 0))
  return (next: number) => {
    mode = next
    if (!moving()) {
      ease(1)
      paint()
    }
  }
}

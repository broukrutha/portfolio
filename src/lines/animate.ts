import { shapes, ROUTE_GAP, type ShapeName } from './shapes'

const palettes = {
  voice: ['#3486ff', '#96e9ff', '#5c98ff'],
  route: ['#ff9342', '#fff2cd', '#ffb257'],
  lanes: ['#7a83ff', '#e0caff', '#ae9fff'],
  face: ['#4bd1df', '#c9faf4', '#47bacb'],
  rest: ['#274069', '#8cdcff', '#274069'],
  coil: ['#458aff', '#cceaff', '#68aaff'],
} as const

/** Animate the same curves used for static SVGs. Each illustration runs once
 * on entry and can be replayed by hovering or focusing a project. */
export function animateLines(canvas: HTMLCanvasElement) {
  const name = canvas.dataset['lines'] as ShapeName
  const path = shapes[name]
  const ctx = canvas.getContext('2d')
  if (!ctx || !path) return
  const element = canvas.parentElement!
  const motion = matchMedia('(prefers-reduced-motion: no-preference)')
  const palette = palettes[name]
  const face = name === 'face'
  let w = 0,
    h = 0,
    frame = 0,
    start = 0,
    visible = false,
    progress = 0,
    repeat = false
  const allowed = () => motion.matches && !document.documentElement.classList.contains('paused')
  const draw = (t: number) => {
    const xScale = face ? Math.min(w, h * 1.04) : w
    const level = face ? 0.494 : name === 'rest' ? 0.37 : 0.46
    const lines = face ? 76 : name === 'rest' ? 12 : name === 'route' ? 15 : name === 'lanes' ? 45 : 39
    const steps = face ? 144 : Math.max(120, Math.ceil(w / 6))
    const brush = ctx.createLinearGradient((w - xScale) / 2, 0, (w + xScale) / 2, 0)
    brush.addColorStop(0, face ? palette[0] + '00' : palette[0])
    brush.addColorStop(0.49, palette[1])
    brush.addColorStop(1, face ? palette[2] + '00' : palette[2])
    ctx.clearRect(0, 0, w, h)
    ctx.strokeStyle = brush
    ctx.fillStyle = brush
    ctx.lineWidth = Math.max(0.8, Math.min(1.8, w / 820))
    const wave = repeat ? 2.95 + 0.8 * Math.sin(t * Math.PI) : t * 1.75 + 1.2
    const reveal = repeat ? 1 : 1 - (1 - Math.min(1, t * 1.7)) ** 3
    for (let i = 0; i < lines; i++) {
      const index = i / (lines - 1)
      const inset = (1 - reveal) * 0.78
      ctx.beginPath()
      ctx.globalAlpha = face ? 0.95 : 0.42 + 0.53 * index
      let gap = true
      for (let j = 0; j <= (face ? steps * 2 + 1 : steps); j++) {
        const u = j > steps ? (2 * steps + 1 - j) / steps : j / steps
        if (name === 'route' && u > ROUTE_GAP[0] && u < ROUTE_GAP[1]) {
          gap = true
          continue
        }
        const [x, rawY, weight = 1] = path(index, u, wave)
        const y =
          name === 'rest'
            ? rawY + (index - 0.5) * Math.sin(u * Math.PI) * (0.22 + 0.18 * Math.sin(u * 36 + wave))
            : rawY
        const dx = w * 0.5 + x * xScale * 0.5
        // SVG coordinates use tenths. Offset both edges by half the engraved width.
        const dy =
          h * (0.5 + y * level * (1 - inset)) +
          (face ? (weight * xScale * (j > steps ? 1 : -1)) / 3120 : 0)
        if (gap) ctx.moveTo(dx, dy)
        else ctx.lineTo(dx, dy)
        gap = false
      }
      if (face) ctx.fill()
      else ctx.stroke()
    }
    if (face) {
      // Corner brackets frame the scan without obscuring the engraved features.
      const size = Math.min(w, h * 0.84)
      const arm = size * 0.084
      ctx.lineWidth = Math.max(1, size / 260)
      ctx.globalAlpha = 0.55 * reveal
      ctx.strokeStyle = palette[1]
      for (const side of [-1, 1])
        for (const end of [-1, 1]) {
          const x = w * 0.5 + side * size * 0.53,
            y = h * 0.5 + end * size * 0.48
          ctx.beginPath()
          ctx.moveTo(x - side * arm, y)
          ctx.lineTo(x, y)
          ctx.lineTo(x, y - end * arm)
          ctx.stroke()
        }
    }
    // The same travelling highlight becomes a scanner, a packet or a playhead.
    if (t > 0 && t < 1) {
      ctx.globalAlpha = Math.min(1, t * 9, (1 - t) * 8)
      const x = w * t
      const glow = ctx.createLinearGradient(x - w * 0.12, 0, x + 2, 0)
      glow.addColorStop(0, 'transparent')
      glow.addColorStop(1, palette[1] + '48')
      ctx.fillStyle = glow
      ctx.fillRect(x - w * 0.12, 0, w * 0.12, h)
      ctx.fillStyle = '#edfcff'
      if (name === 'lanes' || name === 'route') {
        for (const line of name === 'lanes' ? [0.166, 0.5, 0.833] : [0.5]) {
          if (name === 'route' && t > ROUTE_GAP[0] && t < ROUTE_GAP[1]) continue
          const y = path(line, t, wave)[1]
          ctx.beginPath()
          ctx.arc(x, h * (0.5 + y * level), Math.max(3, w * 0.005), 0, 2 * Math.PI)
          ctx.fill()
        }
      } else ctx.fillRect(x, 0, 1.1, h)
    }
    ctx.globalAlpha = 1
    element.classList.add('drawn')
  }
  const fit = () => {
    const ratio = Math.min(1.6, devicePixelRatio, 1510 / Math.max(1, element.clientWidth))
    w = canvas.width = Math.round(element.clientWidth * ratio)
    h = canvas.height = Math.round(element.clientHeight * ratio)
    if (w && h && visible) draw(progress)
  }
  const tick = (now: number) => {
    frame = 0
    if (!visible || document.hidden) return
    progress = allowed() ? Math.min(1, (now - start) / (repeat ? 1450 : 2450)) : 1
    draw(progress)
    if (progress < 1) frame = requestAnimationFrame(tick)
  }
  function show() {
    if (!visible || frame) return
    if (!w || !h) fit()
    start = performance.now()
    if (!allowed() || progress === 1) {
      progress = 1
      draw(1)
    } else frame = requestAnimationFrame(tick)
  }
  function replay() {
    if (!allowed() || !visible || frame) return
    repeat = true
    start = performance.now()
    frame = requestAnimationFrame(tick)
  }
  new ResizeObserver(fit).observe(element)
  new IntersectionObserver(
    ([entry]) => {
      visible = !!entry?.isIntersecting
      if (visible) show()
      else if (frame) {
        cancelAnimationFrame(frame)
        frame = 0
        progress = 1
      }
    },
    { rootMargin: '60px' },
  ).observe(element)
  motion.addEventListener('change', show)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) show()
  })
  element.addEventListener('pointerenter', replay)
  element.closest('article')?.addEventListener('focusin', replay)
}

import { shapes, ROUTE_GAP, type ShapeName } from './shapes'
import { COLOUR, MOMENT, stills, type Still } from './svg'

/** The SVG is the resting frame. Only paint a canvas for the moving part,
 * with the same curve, view box, stroke weights and ink as the static print. */
export function animateLines(canvas: HTMLCanvasElement) {
  const name = canvas.dataset['lines'] as ShapeName
  const path = shapes[name]
  const ctx = canvas.getContext('2d')
  if (!ctx || !path) return
  const element = canvas.parentElement!
  const motion = matchMedia('(prefers-reduced-motion: no-preference)')
  const phone = matchMedia('(max-width: 640px)')
  let frame = 0,
    visible = false,
    played = false

  function allowed() {
    return (
      visible &&
      motion.matches &&
      !document.hidden &&
      !document.documentElement.classList.contains('paused')
    )
  }
  function stop() {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    element.classList.remove('playing')
  }
  const play = (replay = false) => {
    if (frame || !allowed()) return
    played = true
    const still: Still = phone.matches ? stills[`${name}-s`] : stills[name]
    const { width, height, lines, steps, scale = 0.94 } = still
    const dpr = Math.min(2, devicePixelRatio, 2400 / Math.max(1, element.clientWidth))
    canvas.width = Math.round(element.clientWidth * dpr)
    canvas.height = Math.round(element.clientHeight * dpr)
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
    const ink = still.night ? COLOUR.night : COLOUR.day
    ctx.strokeStyle = ink
    ctx.fillStyle = ink
    ctx.lineWidth = width > 1000 ? 1.2 : 1.3
    ctx.lineJoin = 'round'
    const face = name === 'face'
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.max(0, (now - start) / (replay ? 1660 : 2300))
      if (t >= 1 || !allowed()) {
        stop()
        return
      }
      ctx.clearRect(0, 0, width, height)
      const swell = Math.sin(Math.PI * t) ** 2
      const time = MOMENT + swell * (face ? 3.5 : 1.6)
      const spread =
        replay || name === 'lanes' || name === 'route' || face
          ? 1
          : 1 - 0.72 * Math.pow(1 - Math.min(1, t * 2.1), 3)
      for (let i = 0; i < lines; i++) {
        const index = i / (lines - 1)
        ctx.beginPath()
        ctx.globalAlpha = face ? 1 : 0.45 + 0.45 * index
        let gap = true
        for (let j = 0; j <= (face ? steps * 2 + 1 : steps); j++) {
          const u = j > steps ? (2 * steps + 1 - j) / steps : j / steps
          if (still.gap && u > ROUTE_GAP[0] && u < ROUTE_GAP[1]) {
            gap = true
            continue
          }
          const [x, y, weight = 1] = path(index, u, time)
          const dx = (1 + x) * width * 0.5
          const dy =
            (1 + y * scale * spread) * height * 0.5 +
            (face ? (weight * width * (j > steps ? 1 : -1)) / 3120 : 0)
          if (gap) ctx.moveTo(dx, dy)
          else ctx.lineTo(dx, dy)
          gap = false
        }
        if (face) ctx.fill()
        else ctx.stroke()
      }
      if (name === 'lanes' || name === 'route') {
        // One packet leaves the split on each parallel path. The lost reply
        // vanishes in the Relay gap. Text stays on top in the HTML layer.
        ctx.globalAlpha = Math.min(1, t * 12, (1 - t) * 12)
        for (const line of name === 'lanes' ? [1 / 6, 0.5, 5 / 6] : [0.5]) {
          const u = t + 0.038 * (line - 0.5) * swell
          if (still.gap && u > ROUTE_GAP[0] && u < ROUTE_GAP[1]) continue
          const y = path(line, u, time)[1]
          ctx.beginPath()
          ctx.arc(u * width, (1 + y * scale) * height * 0.5, width * 0.005, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      element.classList.add('playing')
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }
  new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting
    if (!visible) stop()
    else if (!played) play()
  }).observe(element)
  phone.addEventListener('change', stop)
  motion.addEventListener('change', stop)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop()
  })
  element.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'mouse') play(true)
  })
}

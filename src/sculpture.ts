// A family of moving, projected curves. No GPU APIs or texture downloads are needed.
const TAU = Math.PI * 2
const { cos, sin } = Math

type P = [number, number, number]
const cross = ([a, b, c]: P, [x, y, z]: P): P => [b * z - c * y, c * x - a * z, a * y - b * x]
const unit = ([x, y, z]: P): P => {
  const l = Math.hypot(x, y, z) || 1
  return [x / l, y / l, z / l]
}
const path = (kind: number, t: number): P => {
  if (kind === 1) return [2.25 * cos(t), 1.55 * sin(t), 1.14 * sin(3 * t)]
  if (kind === 2) return [2.18 * cos(t), 2.12 * sin(t), 1.45 * sin(2 * t + 0.8)]
  return [sin(t) + 1.95 * sin(2 * t), cos(t) - 1.95 * cos(2 * t), -1.2 * sin(3 * t)]
}

// Build one continuous tube as cross sections along the curve's tangent.
function model(kind: number, ribs = 196, samples = 80) {
  const section: P[][] = []
  for (let i = 0; i < ribs; i++) {
    const t = (TAU * i) / ribs
    const [x, y, z] = path(kind, t)
    const [xx, yy, zz] = path(kind, t + 0.001)
    const tangent = unit([xx - x, yy - y, zz - z])
    const normal = unit(cross(tangent, [0, 0, 1]))
    const side = cross(normal, tangent)
    const angle = kind === 0 ? t * 2 + 0.4 : t * 2
    const a = kind === 0 ? 1.28 : 1.31
    const b = kind === 0 ? 0.66 : 0.87
    const ring: P[] = []
    for (let j = 0; j < samples; j++) {
      const s = (TAU * j) / samples
      const u = a * cos(s) * cos(angle) - b * sin(s) * sin(angle)
      const v = a * cos(s) * sin(angle) + b * sin(s) * cos(angle)
      ring.push([
        x + u * normal[0] + v * side[0],
        y + u * normal[1] + v * side[1],
        z + u * normal[2] + v * side[2],
      ])
    }
    section.push(ring)
  }
  return Array.from({ length: samples }, (_, j) => section.map((k) => k[j]))
}

function draw(
  ctx: CanvasRenderingContext2D,
  sections: P[][],
  yaw: number,
  pitch: number,
  roll: number,
  size: number,
) {
  const a = cos(yaw),
    b = sin(yaw),
    c = cos(pitch),
    d = sin(pitch),
    e = cos(roll),
    f = sin(roll)
  const lines = sections.map((points) => {
    const ring = new Path2D()
    let depth = 0
    for (let i = 0; i < points.length; i++) {
      const [x, y, z] = points[i]
      const u = x * a + z * b,
        v = z * a - x * b
      const h = y * c - v * d,
        w = y * d + v * c
      const factor = size / (1 - w * 0.031)
      ring.lineTo((u * e - h * f) * factor, (u * f + h * e) * factor)
      depth += w
    }
    ring.closePath()
    return { ring, z: depth / points.length }
  })
  lines.sort((r, s) => r.z - s.z)
  ctx.lineJoin = 'round'
  ctx.lineWidth = size * 0.021
  for (const { ring, z } of lines) {
    const depth = Math.max(0, Math.min(1, 0.5 + z * 0.19))
    ctx.strokeStyle = `rgba(20,58,245,${0.44 + depth * 0.48})`

    ctx.stroke(ring)
  }
}

export function sculpture() {
  const canvas = document.querySelector<HTMLCanvasElement>('#knot')!
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const play = document.querySelector<HTMLButtonElement>('.motion')!
  const cycle = document.querySelector<HTMLButtonElement>('.cycle')!
  const label = document.querySelector('#figure')!
  const variants = ['Signal', 'Orbit', 'Knot']
  let kind = 1,
    sections = model(kind),
    time = 0,
    distance = 0
  let paused = reduced.matches,
    visible = true,
    covered = false,
    frame = 0,
    last = 0
  let yaw = 0,
    pitch = 0,
    x = 0,
    y = 0,
    pointer: number | undefined
  const paint = () => {
    const w = canvas.width,
      h = canvas.height
    ctx.resetTransform()
    ctx.clearRect(0, 0, w, h)
    ctx.translate(w * 0.495, h * 0.49)
    const a = 0.29 + 0.54 * sin(time * 0.37) + yaw
    const b = 0.39 + 0.43 * sin(time * 0.29) + pitch
    draw(
      ctx,
      sections,
      a,
      b,
      -0.36 + 0.31 * sin(time * 0.21),
      Math.min(w / 8.5, h / 7.83) * (kind === 0 ? 0.91 : 1),
    )
  }
  function update(now: number) {
    frame = 0
    if (!visible || covered || document.hidden || paused || pointer !== undefined) return
    if (now - last >= 1000 / 32) {
      time += Math.min(0.06, (now - last) / 1000)
      last = now
      paint()
    }
    frame = requestAnimationFrame(update)
  }
  const refresh = () => {
    if (frame) cancelAnimationFrame(frame)
    last = performance.now()
    paint()
    frame = requestAnimationFrame(update)
    const text = paused ? 'Play animation' : 'Pause animation'
    play.setAttribute('aria-label', text)
    play.title = text
    play.querySelector('path')!.setAttribute('d', paused ? 'M4 2.5L13 8 4 13.5Z' : 'M5.5 3v10m5-10v10')
  }
  new ResizeObserver(() => {
    const dpr = Math.min(1.75, window.devicePixelRatio)
    canvas.width = Math.round(canvas.clientWidth * dpr)
    canvas.height = Math.round(canvas.clientHeight * dpr)
    refresh()
  }).observe(canvas)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    refresh()
  }).observe(canvas)
  const study = document.querySelector('dialog')!
  new MutationObserver(() => {
    covered = study.open
    refresh()
  }).observe(study, { attributes: true, attributeFilter: ['open'] })
  document.addEventListener('visibilitychange', refresh)
  reduced.addEventListener('change', () => {
    paused = reduced.matches
    refresh()
  })
  play.onclick = () => {
    paused = !paused
    refresh()
  }
  cycle.onclick = () => {
    kind = (kind + 1) % 3
    sections = model(kind)
    time = 0
    yaw = pitch = 0
    label.textContent = 'Fig. 0' + (((kind + 2) % 3) + 1) + '  /  ' + variants[(kind + 2) % 3]
    if (!reduced.matches)
      canvas.animate(
        [
          { opacity: 0.12, scale: '.96' },
          { opacity: 1, scale: '1' },
        ],
        { duration: 420, easing: 'ease-out' },
      )
    refresh()
  }
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    x = e.clientX
    y = e.clientY
    distance = 0
    pointer = e.pointerId
  }
  canvas.onpointermove = (e) => {
    if (pointer !== e.pointerId) return
    distance += Math.abs(e.clientX - x) + Math.abs(e.clientY - y)
    yaw += (e.clientX - x) * 0.011
    pitch += (e.clientY - y) * 0.011
    x = e.clientX
    y = e.clientY
    paint()
  }
  canvas.onpointerup = () => {
    if (distance < 5) cycle.click()
  }
  canvas.onlostpointercapture = () => {
    pointer = undefined
    refresh()
  }
  canvas.onkeydown = (e) => {
    const sign = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') yaw += 0.19 * sign
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') pitch += 0.19 * sign
    else if (e.key === ' ') play.click()
    else return
    e.preventDefault()
    paint()
  }
  refresh()
}

import { ribbon } from './ribbon'
import { flight } from './flight'
import { gsap } from 'gsap'

// Canvas 2D fallback for devices without WebGL 2.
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
  return Array.from({ length: samples }, (_, j) => section.map((k) => k[j]!))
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
      const [x, y, z] = points[i]!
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
    ctx.strokeStyle = `rgba(145,213,255,${0.44 + depth * 0.48})`

    ctx.stroke(ring)
  }
}

export function sculpture() {
  const hero = document.querySelector<HTMLElement>('.hero')!
  const sky = document.querySelector<HTMLCanvasElement>('.sky')!
  let canvas = document.querySelector<HTMLCanvasElement>('#knot')!
  let scene: ReturnType<typeof ribbon>
  try {
    scene = ribbon(canvas)
  } catch {
    // A canvas with a WebGL context cannot be reused for Canvas2D.
    const replacement = canvas.cloneNode(false) as HTMLCanvasElement
    canvas.replaceWith(replacement)
    canvas = replacement
  }
  const ctx = scene ? null : canvas.getContext('2d')
  if (!scene && !ctx) return
  const backdrop = flight(sky)
  hero.classList.add('enhanced')
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const play = document.querySelector<HTMLButtonElement>('.motion')!
  const cycle = document.querySelector<HTMLButtonElement>('.cycle')!
  const label = document.querySelector('#figure')!
  const variants = [
    { name: 'Knot', mesh: 2, wire: 0 },
    { name: 'Orbit', mesh: 1, wire: 2 },
    { name: 'Signal', mesh: 0, wire: 1 },
  ]
  let selected = 0
  let kind = variants[selected]!.wire,
    sections = scene ? [] : model(kind),
    time = 0,
    distance = 0
  let paused = reduced.matches,
    visible = false,
    frame = 0,
    last = 0
  let yaw = 0,
    pitch = 0,
    x = 0,
    y = 0,
    pointer: number | undefined

  const weights = [0, 0, 1]
  // Avoid queuing full-resolution frames faster than a slow GPU can paint.
  let slowFrames = 0
  let limit = 1024
  function fit() {
    const dpr = Math.min(1.6, devicePixelRatio, limit / Math.max(1, canvas.clientWidth))
    const w = Math.round(canvas.clientWidth * dpr),
      h = Math.round(canvas.clientHeight * dpr)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
  }
  let mx = 0,
    my = 0,
    targetX = 0,
    targetY = 0
  let position = 0,
    focus = 0
  const paint = () => {
    const w = canvas.width,
      h = canvas.height
    if (!w || !h) return
    const a = 0.12 + 0.4 * sin(time * 0.34) + yaw + mx * 0.31 + position * 0.87
    const b = 0.32 + 0.24 * sin(time * 0.47) + pitch + my * 0.3 - position * 0.68
    const roll = -0.37 + time * 0.071 + position * 0.5
    if (scene) scene(weights, a, b, roll, time)
    if (ctx) {
      ctx.resetTransform()
      ctx.clearRect(0, 0, w, h)
      ctx.translate(w * 0.5, h * 0.5)
      draw(ctx, sections, a, b, roll, Math.min(w / 8.5, h / 7.83) * (kind === 0 ? 0.91 : 1))
    }
    backdrop?.(time + (reduced.matches ? 6 : 0), position, mx, my)
  }
  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || pointer !== undefined) return
    targetX = (2 * e.clientX) / innerWidth - 1
    targetY = (2 * e.clientY) / innerHeight - 1
  })
  hero.addEventListener('pointerleave', () => {
    targetX = targetY = 0
  })
  function camera() {
    focus = Math.min(1, Math.max(0, scrollY / Math.max(1, hero.offsetHeight)))
  }
  addEventListener('scroll', camera, { passive: true })
  camera()
  position = focus
  function update(now: number) {
    frame = 0
    if (!visible || document.hidden || paused || pointer !== undefined || (!scene && !ctx)) return
    if (now - last >= (limit === 1024 && scene ? 15.5 : 31)) {
      const dt = Math.min(0.1, (now - last) / 1000)
      if (dt > 0.075 && limit > 540 && ++slowFrames >= 8) {
        slowFrames = 0
        limit = Math.max(540, Math.round(canvas.width * 0.78))
        fit()
      } else if (dt < 0.055) slowFrames = 0
      time += dt
      const ease = 1 - Math.exp(-dt * 6)
      mx += (targetX - mx) * ease
      my += (targetY - my) * ease
      position += (focus - position) * Math.min(1, ease * 2)
      last = now
      paint()
    }
    frame = requestAnimationFrame(update)
  }
  const refresh = () => {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    hero.classList.toggle('paused', paused)
    document.documentElement.classList.toggle('paused', paused)
    const text = paused ? 'Play animation' : 'Pause animation'
    play.setAttribute('aria-label', text)
    play.title = text
    play.querySelector('path')!.setAttribute('d', paused ? 'M4 2.5L13 8 4 13.5Z' : 'M5.5 3v10m5-10v10')
    if (!visible || document.hidden || (!scene && !ctx)) return
    last = performance.now()
    paint()
    if (!paused && pointer === undefined) frame = requestAnimationFrame(update)
  }
  new ResizeObserver(() => {
    fit()
    refresh()
  }).observe(canvas)
  fit()
  new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting
    refresh()
  }).observe(hero)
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
    selected = (selected + 1) % variants.length
    const variant = variants[selected]!
    kind = variant.wire
    if (!scene) sections = model(kind)
    yaw = pitch = 0
    label.textContent = '0' + (selected + 1) + '  /  ' + variant.name

    const end = [0, 0, 0]
    end[variant.mesh] = 1
    gsap.killTweensOf(weights)
    if (!reduced.matches && !paused && scene) {
      gsap.to(weights, { endArray: end, duration: 1.16, ease: 'power3.inOut' })
    } else {
      weights.splice(0, 3, ...end)
    }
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
  canvas.onpointerup = (event) => {
    if (pointer === event.pointerId && distance < 5) cycle.click()
  }
  canvas.onlostpointercapture = (event) => {
    if (pointer !== event.pointerId) return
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
  canvas.addEventListener('webglcontextlost', (e) => {
    hero.classList.remove('enhanced')
    e.preventDefault()
    scene = undefined
    refresh()
  })
  canvas.addEventListener('webglcontextrestored', () => {
    scene = ribbon(canvas)
    hero.classList.toggle('enhanced', !!scene)
    refresh()
  })
}

import { graphics } from './gl'
import { ribbon } from './ribbon'
import { flight } from './flight'
import { moving, onSwitch, toggleMotion } from './switch'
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
function model(kind: number, ribs = 220, samples = 26) {
  const section: P[][] = []
  for (let i = 0; i < ribs; i++) {
    const t = (TAU * i) / ribs
    const [x, y, z] = path(kind, t)
    const [xx, yy, zz] = path(kind, t + 0.001)
    const tangent = unit([xx - x, yy - y, zz - z])
    const normal = unit(cross(tangent, [0, 0, 1]))
    const side = cross(normal, tangent)
    const angle = kind === 0 ? t * 2 + 0.4 : t * 2
    const a = 0.4
    const b = 0.05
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
    ctx.strokeStyle = `rgba(35,70,236,${0.32 + depth * 0.52})`

    ctx.stroke(ring)
  }
}

export function sculpture() {
  const hero = document.querySelector<HTMLElement>('.hero')!
  const pin = hero.querySelector<HTMLElement>('.pin')!
  const spot = hero.querySelector<HTMLElement>('.spot')!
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
  let paused = !moving(),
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
  const light = !scene || graphics() === 'light'
  // How many pixels the canvas may hold.
  const sharpest = light ? 0.6e6 : 4e6
  let limit = sharpest
  // Where the knot rests inside the canvas, in page pixels.
  const rest = { x: 0, y: 0, size: 1 }
  /** The opened knot needs the height of the screen and a visitor who wants motion. */
  function journey() {
    const open =
      !!scene && !reduced.matches && innerHeight >= 520 && pin.offsetHeight <= innerHeight * 1.06
    hero.classList.toggle('journey', open)
    // On a short phone the first screen is a little taller than the display. Show all of it before it holds.
    pin.style.top = open ? Math.min(0, innerHeight - pin.offsetHeight) + 'px' : ''
    return open
  }
  function fit() {
    if (scene) {
      // The canvas covers the whole first screen, so the line has room to open.
      const frame = pin.getBoundingClientRect()
      const parent = (canvas.offsetParent ?? pin).getBoundingClientRect()
      canvas.style.left = frame.left - parent.left + 'px'
      canvas.style.top = frame.top - parent.top + 'px'
      canvas.style.width = frame.width + 'px'
      canvas.style.height = frame.height + 'px'
      const box = spot.getBoundingClientRect()
      rest.x = box.left + box.width / 2 - frame.left
      rest.y = box.top + box.height / 2 - frame.top
      rest.size = box.width
    }
    const area = Math.max(1, canvas.clientWidth * canvas.clientHeight)
    const dpr = Math.min(1.6, devicePixelRatio, Math.sqrt(limit / area))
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
    focus = 0,
    heard = 0
  const started = !paused
  const paint = () => {
    const w = canvas.width,
      h = canvas.height
    if (!w || !h) return
    const a = 0.12 + 0.4 * sin(time * 0.34) + yaw + mx * 0.31 + position * 0.87
    const b = 0.32 + 0.24 * sin(time * 0.47) + pitch + my * 0.3 - position * 0.68
    const roll = -0.37 + time * 0.071 + position * 0.5
    if (scene) {
      const W = canvas.clientWidth,
        H = canvas.clientHeight
      const arrive = started ? 1 - Math.min(1, time / 1.5) : 0
      const late = arrive ** 4
      const untie = hero.classList.contains('journey')
        ? Math.min(1, Math.max(0, (position - 0.05) / 0.83))
        : 0
      const glide = untie * untie * (3 - 2 * untie)
      const unit = (rest.size / 8.38) * (1 + 0.3 * late) * (1 - glide) + (W / 11.6) * glide
      const cx = rest.x + (W / 2 - rest.x) * glide,
        cy = rest.y + (H * 0.45 - rest.y) * glide
      scene({
        weights,
        angles: [a, b, roll - 0.45 * late],
        place: [(2 * cx) / W - 1, 1 - (2 * cy) / H, (2 * unit) / W, (2 * unit) / H],
        untie,
        girth: [6.3, Math.min(0.2 * H, 0.27 * W) / (W / 11.6)],
        mouth: [(mx + 1) / 2, 0, heard * glide],
        time,
        strands: [
          Math.min(24, Math.round((rest.size * (w / W)) / 22)),
          Math.min(88, Math.round((rest.size * (w / W)) / 7)),
        ],
      })
    }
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
    const open = hero.classList.contains('journey')
    const travel = open ? hero.offsetHeight - pin.offsetHeight : hero.offsetHeight
    focus = Math.min(1, Math.max(0, scrollY / Math.max(1, travel)))
    // With motion paused the page still follows the visitor's own scrolling.
    if (paused && open && visible) {
      position = focus
      paint()
    }
  }
  addEventListener('scroll', camera, { passive: true })
  function update(now: number) {
    frame = 0
    if (!visible || document.hidden || paused || pointer !== undefined || (!scene && !ctx)) return
    if (now - last >= (light ? 31 : 7)) {
      const dt = Math.min(0.1, (now - last) / 1000)
      const late = light ? 0.065 : 0.04
      if (dt > late && limit > 0.25e6 && ++slowFrames >= 8) {
        slowFrames = 0
        limit = Math.max(0.25e6, canvas.width * canvas.height * 0.55)
        fit()
      } else if (dt < late * 0.75) slowFrames = 0
      time += dt
      const ease = 1 - Math.exp(-dt * 6)
      mx += (targetX - mx) * ease
      my += (targetY - my) * ease
      position += (focus - position) * Math.min(1, ease * 2)
      heard += ((targetX || targetY ? 1 : 0) - heard) * ease
      last = now
      paint()
    }
    frame = requestAnimationFrame(update)
  }
  const refresh = () => {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    hero.classList.toggle('paused', paused)
    if (!visible || document.hidden || (!scene && !ctx)) return
    last = performance.now()
    paint()
    if (!paused && pointer === undefined) frame = requestAnimationFrame(update)
  }
  const settle = () => {
    journey()
    fit()
    camera()
    refresh()
  }
  hero.classList.toggle('gl', !!scene)
  new ResizeObserver(settle).observe(scene ? pin : canvas)
  settle()
  position = focus
  new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting
    refresh()
  }).observe(hero)
  onSwitch(() => {
    paused = !moving()
    refresh()
  })
  reduced.addEventListener('change', settle)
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
  /** Only the knot itself can be held, not the empty page around it. */
  const grabs = (e: PointerEvent) => {
    if (!scene) return true
    const box = canvas.getBoundingClientRect()
    return (
      position < 0.3 &&
      Math.hypot(e.clientX - box.left - rest.x, e.clientY - box.top - rest.y) < rest.size * 0.46
    )
  }
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || !grabs(e)) return
    canvas.setPointerCapture(e.pointerId)
    x = e.clientX
    y = e.clientY
    distance = 0
    pointer = e.pointerId
  }
  canvas.onpointermove = (e) => {
    if (pointer !== e.pointerId) {
      canvas.style.cursor = grabs(e) ? '' : 'default'
      return
    }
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
    else if (e.key === ' ') toggleMotion()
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

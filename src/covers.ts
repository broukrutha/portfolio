import { gsap } from 'gsap'

// Only the foreground of each print changes during its short interaction.
type Detail = (layer: Pen, phase: number) => void
type Pen = CanvasRenderingContext2D
const { PI, sin, cos, exp, sqrt } = Math

function randomSource(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

function voice(p: Pen): Detail {
  const grad = p.createLinearGradient(20, 0, 840, 590)
  grad.addColorStop(0, '#b7d8fe')
  grad.addColorStop(0.36, '#629cf5')
  grad.addColorStop(0.72, '#2462e2')
  grad.addColorStop(1, '#1826a7')
  p.fillStyle = grad
  p.fillRect(0, 0, 1000, 600)

  // Superposed ribbons are sampled separately from the amplitude bars.
  for (let i = 0; i < 76; i++) {
    const f = i / 76
    p.beginPath()
    for (let x = 0; x <= 1000; x += 2) {
      const t = x / 1000
      const env = 0.45 + 0.55 * sin(t * PI)
      const y =
        304 +
        (f - 0.5) * 55 +
        env * (95 * sin(9 * t + 2.4 * f) + 60 * cos(17 * t - 3 * f) + 42 * sin(22 * t + 0.2 * f))
      p.lineTo(x, y)
    }
    p.strokeStyle = `rgba(215,249,255,${0.14 + f * 0.22})`
    p.lineWidth = 1.15
    p.stroke()
  }
  return (p, phase) => {
    const rand = randomSource(123)
    for (let x = -2; x <= 1000; x += 8) {
      const t = x / 1000
      const bell = (center: number, r: number) => exp(-(((t - center) / r) ** 2))
      const amp =
        3 +
        190 * bell(0.42, 0.064) +
        75 * bell(0.215, 0.053) +
        150 * bell(0.623, 0.052) +
        85 * bell(0.724, 0.04) +
        44 * bell(0.855, 0.048)
      const sweep = bell(phase * 1.5 - 0.25, 0.095)
      const h = amp * (0.49 + 0.84 * rand()) * (1 + 0.17 * sweep * sin(phase * 48 + t * 38))
      p.fillStyle = 'rgba(253,254,255,.91)'
      p.beginPath()
      p.roundRect(x, 302 - h, 3.9, h * 2, 2)
      p.fill()
    }
  }
}
function agents(p: Pen): Detail {
  p.fillStyle = '#11131a'
  p.fillRect(0, 0, 1000, 600)
  const rand = randomSource(47)
  p.translate(500, 297)
  for (let i = 0; i < 1600; i++) {
    p.fillStyle = `rgba(233,228,255,${rand() * 0.45})`
    p.fillRect(rand() * 1000 - 500, rand() * 600 - 300, 1.3, 1.3)
  }
  const count = 460
  const points = Array.from({ length: count }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / count
    const r = sqrt(1 - y * y)
    const theta = PI * (3 - sqrt(5)) * i
    return { x: 218 * r * cos(theta), y: 218 * y, z: r * sin(theta) }
  })
  for (const pt of points) {
    p.beginPath()
    for (const to of points) {
      if (
        (pt.x - to.x) ** 2 + (pt.y - to.y) ** 2 + ((pt.z - to.z) * 218) ** 2 < 44 ** 2 &&
        pt.x < to.x
      ) {
        p.moveTo(pt.x, pt.y)
        p.lineTo(to.x, to.y)
      }
    }
    p.strokeStyle = `rgba(174,182,255,${0.22 + 0.136 * pt.z})`
    p.lineWidth = 1
    p.stroke()
    p.fillStyle = `rgba(235,235,255,${0.61 + 0.38 * pt.z})`
    p.beginPath()
    p.arc(pt.x, pt.y, 1.6 + 0.8 * pt.z, 0, 2 * PI)
    p.fill()
  }
  return (p, phase) => {
    p.translate(500, 297)
    for (const [ang, start, r] of [
      [-0.37, 1.25, 4],
      [0.53, 3.47, 7],
      [-0.92, 5.56, 7],
      [0.18, 2.28, 4],
    ]) {
      const t = start + (ang < 0 ? 1 : -1) * phase * 2 * PI
      p.save()
      p.rotate(ang)
      p.strokeStyle = 'rgba(200,205,255,.56)'
      p.beginPath()
      p.ellipse(0, 0, 359, 98, 0, 0, 2 * PI)
      p.stroke()
      p.beginPath()
      p.arc(359 * cos(t), 98 * sin(t), r, 0, 2 * PI)
      p.fillStyle = '#fff'
      p.shadowColor = '#b4c5ff'
      p.shadowBlur = 22
      p.fill()
      p.fill()
      p.restore()
    }
  }
}
function relay(p: Pen): Detail {
  const random = randomSource(234)
  p.fillStyle = '#ffbf53'
  p.fillRect(0, 0, 1000, 600)
  p.translate(500, 300)
  p.rotate(-0.32)
  p.strokeStyle = '#ffe0a1'
  for (let i = -10; i <= 10; i++) {
    for (let j = -6; j <= 6; j++) {
      const l = 22 + random() * 49,
        x = i * 91,
        y = j * 117
      p.lineWidth = 4
      p.strokeRect(x, y, 91, 117)
      p.lineWidth = 1.8
      p.strokeRect(x, y, l, 117)
      p.strokeRect(x, y, 91, random() * 90 + 14)
    }
  }
  p.lineWidth = 14
  p.strokeStyle = '#fff6d5'
  p.beginPath()
  p.moveTo(-640, 350)
  p.lineTo(480, -525)
  p.moveTo(-590, -234)
  p.lineTo(650, -234)
  p.stroke()
  return (p, phase) => {
    p.translate(500, 300)
    p.rotate(-0.32)
    p.strokeStyle = '#262419'
    p.lineWidth = 8
    p.lineJoin = 'round'
    p.beginPath()
    p.moveTo(-273, 0)
    p.lineTo(-91, 0)
    p.lineTo(-91, -117)
    p.lineTo(91, -117)
    p.lineTo(91, 117)
    p.lineTo(273, 117)
    p.stroke()
    // The five road segments total 897 drawing units.
    if (phase > 0 && phase < 1) {
      p.save()
      p.setLineDash([90, 1100])
      p.lineDashOffset = 90 - 987 * phase
      p.strokeStyle = '#fff'
      p.lineWidth = 4
      p.stroke()
      p.restore()
    }
    p.beginPath()
    p.arc(-273, 0, 15, 0, 2 * PI)
    p.fillStyle = '#fff'
    p.fill()
    p.stroke()
    p.translate(273, 117)
    p.rotate(0.32)
    if (phase > 0.7) p.translate(0, -30 * sin(((phase - 0.7) * PI) / 0.3) ** 2)
    p.fillStyle = '#262419'
    p.beginPath()
    p.moveTo(0, 0)
    p.bezierCurveTo(-12, -22, -55, -63, -55, -98)
    p.arc(0, -98, 55, PI, 2 * PI)
    p.bezierCurveTo(55, -63, 12, -22, 0, 0)
    p.fill()
    p.fillStyle = '#ffbf53'
    p.beginPath()
    p.arc(0, -98, 21, 0, 2 * PI)
    p.fill()
  }
}

// One pass per pointer entry or keyboard focus. No animation runs while idle.
function addDetail(canvas: HTMLCanvasElement, draw: Detail) {
  const layer = document.createElement('canvas')
  layer.className = 'detail'
  layer.setAttribute('aria-hidden', 'true')
  layer.width = canvas.width
  layer.height = canvas.height
  const ctx = layer.getContext('2d')
  if (!ctx) return
  canvas.after(layer)
  const progress = { phase: 0 }
  function paint() {
    ctx!.clearRect(0, 0, layer.width, layer.height)
    ctx!.save()
    ctx!.scale(1.4, 1.4)
    draw(ctx!, progress.phase)
    ctx!.restore()
  }
  paint()
  const card = canvas.closest('a')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  function animate() {
    if (reduced.matches || !layer.offsetWidth || gsap.isTweening(progress)) return
    gsap.fromTo(
      progress,
      { phase: 0 },
      {
        phase: 1,
        duration: 1.65,
        ease: 'power1.inOut',
        onUpdate: paint,
      },
    )
  }
  card.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse') animate()
  })
  card.addEventListener('focus', () => {
    if (card.matches(':focus-visible')) animate()
  })
}

export function printCovers() {
  const drawings: Record<string, (p: Pen) => Detail> = { voice, agents, relay }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        const canvas = entry.target as HTMLCanvasElement
        const p = canvas.getContext('2d')
        if (!p) continue
        canvas.width = 1400
        canvas.height = 840
        p.scale(1.4, 1.4)
        addDetail(canvas, drawings[canvas.dataset.cover!](p))
        observer.unobserve(canvas)
      }
    },
    { rootMargin: '450px' },
  )
  document.querySelectorAll('canvas[data-cover]').forEach((el) => observer.observe(el))
}

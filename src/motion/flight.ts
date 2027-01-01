// A single projection point and an accelerating camera for the star trails.
// All points are seeded so a still frame also works with reduced motion.
export function flight(canvas: HTMLCanvasElement) {
  const p = canvas.getContext('2d')
  if (!p) return
  let seed = 75
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  const particles = Array.from({ length: 1500 }, (_, i) => ({
    depth: random(),
    angle: random() * Math.PI * 2,
    radius: 0.085 + random() * 0.78,
    length: i % 10 === 1 ? 0.041 + random() ** 3 * 0.26 : 0,
    size: 0.48 + random() ** 4 * 1.23,
    tint: Math.floor(random() * 3),
    speed: 0.48 + random() * 0.83,
  }))
  const colors = ['#ddfdff', '#87aefb', '#6bcaff']
  const resize = () => {
    const ratio = Math.min(devicePixelRatio, 1.3)
    const w = Math.round(canvas.clientWidth * ratio),
      h = Math.round(canvas.clientHeight * ratio)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
  }
  resize()
  new ResizeObserver(resize).observe(canvas)
  return (t: number, dolly: number, mx: number, my: number) => {
    const w = canvas.width,
      h = canvas.height,
      s = Math.max(w, h * 0.83)
    if (!w || !h) return
    const cx = w * (w > h * 0.85 ? 0.71 : 0.5) + mx * 0.02 * s
    const cy = h * (w > h * 0.85 ? 0.5 : 0.68) + my * 0.02 * s
    const boost = Math.min(1, Math.exp(-t * 1.9) + Math.sin(dolly * Math.PI) * 0.88)
    p.clearRect(0, 0, w, h)
    for (const star of particles) {
      const z = (star.depth + (0.046 * t + 0.52 * dolly) * star.speed) % 1
      const k = star.radius * (0.36 + z * z * 1.7)
      const dx = Math.cos(star.angle) * k * s,
        dy = Math.sin(star.angle) * k * s
      const x = cx + dx + mx * z * 13,
        y = cy + dy + my * z * 13
      if (x < -s * 0.3 || y < -s * 0.3 || x > w + 0.3 * s || y > h + 0.3 * s) continue
      const fade = Math.min(1, z * 6, (1 - z) * 6)
      const alpha =
        fade *
        (0.32 + 0.68 * z) *
        (w > h * 0.85 ? Math.max(0.22, Math.min(1, (x / w - 0.24) * 2.3)) : Math.min(1, y / h + 0.09))
      const size = star.size * (0.64 + 0.64 * z)
      if (star.length || (boost > 0.1 && star.size > 0.95)) {
        const l = star.length * (0.78 + z * 0.61) + boost * 0.28
        const tail = p.createLinearGradient(x, y, x - dx * l, y - dy * l)
        tail.addColorStop(0, colors[star.tint]!)
        tail.addColorStop(1, 'transparent')
        p.beginPath()
        p.moveTo(x, y)
        p.lineTo(x - dx * l, y - dy * l)
        p.strokeStyle = tail
        p.globalAlpha = alpha * 0.94
        p.lineWidth = size * 1.18
        p.stroke()
        if (star.length > 0.14) {
          p.globalAlpha = alpha * 0.08
          p.lineWidth = size * 6
          p.stroke()
        }
      }
      p.fillStyle = colors[star.tint]!
      p.globalAlpha = alpha
      p.fillRect(x, y, size, size)
      if (star.size > 1.31) {
        p.globalAlpha = alpha * 0.13
        p.beginPath()
        p.arc(x, y, size * 2.15, 0, Math.PI * 2)
        p.fill()
      }
    }
  }
}

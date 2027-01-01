// Plays a product film while it is on screen. Its steps follow along, and each one jumps to its part.
import { moving, onSwitch } from './switch'

export function film(figure: HTMLElement) {
  const video = figure.querySelector('video')!
  const steps = [...figure.querySelectorAll<HTMLElement>('li')]
  const narrow = matchMedia('(max-width: 700px)')
  const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData
  let starts: number[] = []
  let current = -1
  let inView = false
  let frame = 0

  /** Picks the version for this screen. Nothing is downloaded before the film is close. */
  function load() {
    const cut = narrow.matches ? 'phone' : 'wide'
    if (video.dataset['cut'] === cut) return
    video.dataset['cut'] = cut
    video.classList.remove('on')
    starts = video.dataset[cut + 'Starts']!.split(' ').map(Number)
    video.src = video.dataset[cut]!
  }
  function follow() {
    const now = video.currentTime
    const at = starts.findLastIndex((start) => now >= start - 0.02)
    steps.forEach((step, i) => {
      const from = starts[i]!
      const to = starts[i + 1] ?? video.duration
      step.style.setProperty('--done', String(Math.min(1, Math.max(0, (now - from) / (to - from)))))
      if (at === current) return
      if (i === at) step.setAttribute('aria-current', 'step')
      else step.removeAttribute('aria-current')
    })
    current = at
  }
  function tick() {
    follow()
    frame = video.paused ? 0 : requestAnimationFrame(tick)
  }
  function update() {
    if (inView && moving() && !document.hidden && !(saving && current < 0)) {
      load()
      void video.play().catch(() => {})
    } else video.pause()
  }
  async function jump(i: number) {
    load()
    if (!video.duration) {
      video.preload = 'auto'
      await new Promise((ready) => video.addEventListener('loadedmetadata', ready, { once: true }))
    }
    // With motion off, a step shows a still from the later part of its scene.
    const end = starts[i + 1] ?? video.duration
    video.currentTime = moving() ? starts[i]! : starts[i]! + (end - starts[i]!) * 0.85
    current = i
    if (moving()) update()
  }

  video.addEventListener('playing', () => {
    video.classList.add('on')
    if (!frame) frame = requestAnimationFrame(tick)
  })
  video.addEventListener('seeked', () => {
    video.classList.add('on')
    current = -1
    follow()
  })
  steps.forEach((step, i) => {
    const name = step.querySelector('.name')!
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = name.textContent
    button.addEventListener('click', () => void jump(i))
    name.replaceChildren(button)
  })
  new IntersectionObserver(
    (_, near) => {
      if (!moving() || saving || !_[0]!.isIntersecting) return
      load()
      video.preload = 'auto'
      near.disconnect()
    },
    { rootMargin: '70% 0px' },
  ).observe(video)
  new IntersectionObserver(
    ([entry]) => {
      inView = !!entry?.isIntersecting
      update()
    },
    { threshold: 0.35 },
  ).observe(video)
  narrow.addEventListener('change', () => video.dataset['cut'] && (load(), update()))
  onSwitch(update)
}

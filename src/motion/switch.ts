// One switch for everything that moves. It starts with the system setting, and a visitor's own choice wins.
const KEY = 'motion'
const root = document.documentElement
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const listeners = new Set<() => void>()

const saved = () => {
  try {
    return sessionStorage.getItem(KEY)
  } catch {
    return null
  }
}

export const moving = () => !root.classList.contains('paused')

/** Run `listener` whenever motion is switched on or off, or the page is hidden or shown again. */
export const onSwitch = (listener: () => void) => void listeners.add(listener)

function set(paused: boolean) {
  root.classList.toggle('paused', paused)
  const button = document.querySelector<HTMLButtonElement>('.motion')
  if (button) {
    const text = paused ? 'Play animation' : 'Pause animation'
    button.setAttribute('aria-label', text)
    button.title = text
    button.querySelector('path')!.setAttribute('d', paused ? 'M4 2.5L13 8 4 13.5Z' : 'M5.5 3v10m5-10v10')
    button.hidden = false
  }
  listeners.forEach((listener) => listener())
}

export function toggleMotion() {
  const paused = moving()
  try {
    sessionStorage.setItem(KEY, paused ? 'off' : 'on')
  } catch {
    // Private windows can refuse storage. The choice then lasts for this page.
  }
  set(paused)
}

const choice = saved()
set(choice ? choice === 'off' : reduced.matches)
reduced.addEventListener('change', () => set(reduced.matches))
document.addEventListener('visibilitychange', () => listeners.forEach((listener) => listener()))
document.querySelector('.motion')?.addEventListener('click', toggleMotion)

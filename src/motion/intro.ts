import { gsap } from 'gsap'

/** Camera travel follows normal browser scrolling so anchors and Back still work. */
export function intro() {
  const hero = document.querySelector<HTMLElement>('.hero')!
  const name = hero.querySelector('h1')!
  const text = name.textContent!
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    if (!location.hash || location.hash === '#main') {
      name.setAttribute('aria-label', text)
      const letters = Array.from(text, (letter) => {
        const el = document.createElement('span')
        el.setAttribute('aria-hidden', 'true')
        el.textContent = letter === ' ' ? '\u00a0' : letter
        el.className = 'glyph'
        return el
      })
      name.replaceChildren(...letters)
      gsap
        .timeline({ defaults: { ease: 'power3.out', clearProps: 'transform,opacity' } })
        .from(letters, { yPercent: 76, rotation: 3, opacity: 0, duration: 0.82, stagger: 0.031 }, 0)
        .from('.role,.actions a', { opacity: 0.1, stagger: 0.125, duration: 0.78 }, 0.1)
        .from('.pitch', { opacity: 0.1, y: 14, duration: 0.78 }, 0.17)
        .from('#knot', { opacity: 0.14, duration: 1.1, ease: 'power4.out' }, 0)
        .from('.kinetic figcaption,.grad', { opacity: 0, duration: 0.62 }, 0.49)
    }
    let frame = 0
    const clamp = gsap.utils.clamp(0, 1)
    const draw = () => {
      frame = 0
      // Where the knot unties, the words step aside early and the line takes the screen.
      if (hero.classList.contains('journey')) {
        const t = clamp(window.scrollY / (hero.offsetHeight - innerHeight))
        hero.style.setProperty('--fall', -t * 16 + 'svh')
        hero.style.setProperty('--fade', String(1 - clamp(t * 2.9)))
        hero.classList.toggle('opened', t > 0.34)
        return
      }
      const t = hero.classList.contains('paused') ? 0 : clamp(window.scrollY / hero.offsetHeight)
      hero.style.setProperty('--zoom', String(1 + t * t * 2.2))
      hero.style.setProperty('--rise', t * 19 + 'svh')
      hero.style.setProperty('--fall', t * 7 + 'svh')
      hero.style.setProperty('--fade', String(1 - clamp((t - 0.22) * 1.9)))
      hero.style.setProperty('--light', String(1 - clamp((t - 0.35) * 1.86)))
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw)
    }
    const observer = new MutationObserver(schedule)
    observer.observe(hero, { attributes: true, attributeFilter: ['class'] })
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    draw()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      for (const prop of ['zoom', 'rise', 'fall', 'fade', 'light'])
        hero.style.removeProperty('--' + prop)
      name.textContent = text
      name.removeAttribute('aria-label')
    }
  })
}

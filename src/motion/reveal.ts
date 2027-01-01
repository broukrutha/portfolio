import { gsap } from 'gsap'

/** Pictures below the first screen open once as they scroll into view.
 * They start slightly cropped, never hidden, so nothing can stay blank. */
export function reveal(pictures: Iterable<HTMLElement>) {
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    const waiting = Array.from(pictures).filter((el) => el.getBoundingClientRect().top > innerHeight)
    gsap.set(waiting, { clipPath: 'inset(13% round 0.6rem)', scale: 1.05 })
    const observer = new IntersectionObserver(
      (entries) => {
        entries
          .filter((entry) => entry.isIntersecting)
          .forEach(({ target }, i) => {
            observer.unobserve(target)
            const paused = document.documentElement.classList.contains('paused')
            gsap.to(target, {
              clipPath: 'inset(0% round 0.6rem)',
              scale: 1,
              duration: paused ? 0 : 1.1,
              delay: paused ? 0 : i * 0.1,
              ease: 'power4.out',
              clearProps: 'clipPath,scale,transform',
            })
          })
      },
      { rootMargin: '0px 0px -10% 0px' },
    )
    waiting.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  })
}

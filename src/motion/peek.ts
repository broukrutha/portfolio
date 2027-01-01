// A picture of the project follows the pointer along the list. It is decoration: the rows say everything.
import { gsap } from 'gsap'
import { moving } from './switch'

export function peek(index: HTMLElement) {
  const card = index.querySelector<HTMLElement>('.peek')!
  gsap
    .matchMedia()
    .add(
      '(min-width: 1001px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
      () => {
        gsap.set(card, { xPercent: -50, yPercent: -50, scale: 0.85 })
        const x = gsap.quickTo(card, 'x', { duration: 0.55, ease: 'power3' })
        const y = gsap.quickTo(card, 'y', { duration: 0.55, ease: 'power3' })
        const lean = gsap.quickTo(card, 'rotation', { duration: 0.7, ease: 'power3' })
        const show = gsap.to(card, {
          autoAlpha: 1,
          scale: 1,
          duration: 0.3,
          ease: 'power3.out',
          paused: true,
        })
        let shown = false
        const follow = (event: PointerEvent) => {
          const row = (event.target as Element).closest<HTMLElement>('li')
          const picture = row?.dataset['picture']
          if (!picture || !moving()) {
            shown = false
            return void show.reverse()
          }
          card.style.backgroundImage = `url(${picture})`
          // Clear of the row it belongs to: below it, or above it near the end of the screen.
          const box = row!.getBoundingClientRect()
          const at = Math.min(innerWidth - 190, Math.max(190, event.clientX + 120))
          const up = box.bottom + 230 < innerHeight ? box.bottom + 112 : box.top - 112
          if (shown) {
            x(at)
            y(up)
          } else {
            x(at, at)
            y(up, up)
          }
          lean(gsap.utils.clamp(-5, 5, event.movementX * 0.4))
          shown = true
          show.play()
        }
        const leave = () => {
          shown = false
          show.reverse()
        }
        index.addEventListener('pointermove', follow)
        index.addEventListener('pointerleave', leave)
        return () => {
          index.removeEventListener('pointermove', follow)
          index.removeEventListener('pointerleave', leave)
        }
      },
    )
}

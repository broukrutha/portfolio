// Screens and photos stand in space. They turn to face you as they arrive, and lean a little towards the pointer.
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { moving } from './switch'

gsap.registerPlugin(ScrollTrigger)

/** Where each picture comes from, by the kind of group it is in. */
const ENTRANCES: Record<string, gsap.TweenVars[]> = {
  film: [{ rotationX: 30, z: -240, y: 90 }],
  photos: [
    { rotationY: 38, rotationX: 10, z: -320, x: -70 },
    { rotationY: -46, rotationX: 16, z: -520, x: 130, y: -50 },
    { rotationY: -38, rotationX: -22, z: -380, x: 90, y: 110 },
  ],
  trophy: [{ rotationY: -70, z: -160 }],
}

export function depth(groups: Iterable<HTMLElement>) {
  const mm = gsap.matchMedia()
  mm.add(
    {
      motion: '(prefers-reduced-motion: no-preference)',
      wide: '(prefers-reduced-motion: no-preference) and (min-width: 701px)',
      pointer: '(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)',
    },
    (context) => {
      const { motion, wide, pointer } = context.conditions as Record<string, boolean>
      if (!motion) return
      const undo: (() => void)[] = []
      for (const group of groups) {
        const stage = group.querySelector<HTMLElement>('.turn')!
        const layers = Array.from(stage.children) as HTMLElement[]
        const from = ENTRANCES[group.dataset['depth']!]!
        // A phone is held close, so the same turn is made smaller there.
        const scale = wide ? 1 : 0.55
        gsap.set(group, { perspective: 1300 })
        stage.style.transformStyle = 'preserve-3d'
        undo.push(() => stage.style.removeProperty('transform-style'))
        const arrive = gsap.timeline({
          defaults: { ease: 'power1.out', duration: 1 },
          scrollTrigger: {
            trigger: group,
            start: 'top 98%',
            end: wide ? 'center 58%' : 'center 66%',
            scrub: 0.5,
          },
        })
        layers.forEach((layer, i) => {
          const start = Object.fromEntries(
            Object.entries(from[i]!).map(([key, value]) => [key, (value as number) * scale]),
          )
          arrive.from(layer, { ...start, force3D: true }, i * 0.12)
        })
        // Once it has passed the middle of the screen, the group tips back and away.
        // The styles add this to the lean, so the two never fight over one transform.
        gsap.fromTo(
          group,
          { '--tip': 0, '--back': 0 },
          {
            '--tip': -14 * scale,
            '--back': -90 * scale,
            ease: 'none',
            immediateRender: false,
            scrollTrigger: { trigger: group, start: 'center 34%', end: 'bottom top', scrub: 0.5 },
          },
        )
        if (!pointer) continue
        // The larger the picture, the less it leans. A film also has text to read.
        const reach = { film: 5, photos: 6.5 }[group.dataset['depth']!] ?? 13
        const turnX = gsap.quickTo(group, '--lean-x', { duration: 0.7, ease: 'power3' })
        const turnY = gsap.quickTo(group, '--lean-y', { duration: 0.7, ease: 'power3' })
        const lean = (event: PointerEvent) => {
          if (!moving()) return
          const box = group.getBoundingClientRect()
          turnY(((event.clientX - box.left) / box.width - 0.5) * reach)
          turnX(((event.clientY - box.top) / box.height - 0.5) * reach * -0.8)
        }
        const level = () => {
          turnX(0)
          turnY(0)
        }
        group.addEventListener('pointermove', lean)
        group.addEventListener('pointerleave', level)
        undo.push(() => {
          group.removeEventListener('pointermove', lean)
          group.removeEventListener('pointerleave', level)
        })
      }
      return () => undo.forEach((remove) => remove())
    },
  )
}

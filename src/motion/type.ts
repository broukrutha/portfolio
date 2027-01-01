// Headlines stand up letter by letter, and results count to their value. Paragraphs never move like this.
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { moving } from './switch'

gsap.registerPlugin(ScrollTrigger, SplitText)

const below = (el: Element) => el.getBoundingClientRect().top > innerHeight

export function headlines(headings: Iterable<HTMLElement>) {
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    for (const heading of headings) {
      if (!below(heading)) continue
      SplitText.create(heading, {
        type: 'words,chars',
        onSplit: (split) => {
          const letters = gsap.from(split.chars, {
            opacity: 0,
            yPercent: 60,
            rotationX: -95,
            transformOrigin: '50% 100% -0.3em',
            transformPerspective: 700,
            duration: 0.95,
            ease: 'power4.out',
            stagger: { amount: 0.32 },
            paused: true,
            onComplete: () => split.revert(),
          })
          ScrollTrigger.create({
            trigger: heading,
            start: 'top 90%',
            once: true,
            onEnter: () => (moving() ? letters.play() : letters.progress(1)),
          })
          return letters
        },
      })
    }
  })
}

export function numbers(elements: Iterable<HTMLElement>) {
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    for (const el of elements) {
      const text = el.textContent!
      const value = parseInt(text)
      if (!value || !below(el)) continue
      const rest = text.slice(String(value).length)
      const count = { now: 0 }
      ScrollTrigger.create({
        trigger: el,
        start: 'top 88%',
        once: true,
        onEnter: () => {
          if (!moving()) return
          gsap.to(count, {
            now: value,
            duration: 1.5,
            ease: 'power3.out',
            onUpdate: () => (el.textContent = Math.round(count.now) + rest),
            onComplete: () => (el.textContent = text),
          })
        },
      })
    }
    // The dots of the PixVault table fill in one after another.
    const dots = gsap.utils.toArray<HTMLElement>('.dots .on')
    if (dots[0] && below(dots[0]))
      gsap.from(dots, {
        scale: 0,
        duration: 0.5,
        ease: 'power3.out',
        stagger: 0.05,
        scrollTrigger: { trigger: dots[0], start: 'top 85%', once: true },
      })
  })
}

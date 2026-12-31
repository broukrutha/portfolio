import { initCases } from './cases'
import { sculpture } from './sculpture'
import { printCovers } from './covers'
import { gsap } from 'gsap'

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const nav = $('#nav'),
  menu = $('.menu')
function toggleMenu(open = false) {
  nav.classList.toggle('open', open)
  menu.setAttribute('aria-expanded', String(open))
  menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu')
}
menu.onclick = (e) => {
  const open = !nav.classList.contains('open')
  toggleMenu(open)
  if (open && e.detail === 0) nav.querySelector('a')!.focus()
}
document.addEventListener('click', (e) => {
  if (!menu.contains(e.target as Node)) toggleMenu()
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('open')) {
    toggleMenu()
    menu.focus()
  }
})
document.addEventListener('focusin', (e) => {
  if (e.target !== menu && !nav.contains(e.target as Node)) toggleMenu()
})

const animated = window.matchMedia('(prefers-reduced-motion: no-preference)')
const projects = $('.projects')
for (const project of document.querySelectorAll<HTMLAnchorElement>('[data-case]')) {
  project.setAttribute('href', '#' + project.dataset.case)
}

document.querySelectorAll<HTMLButtonElement>('[data-layout]').forEach((button) => {
  button.onclick = () => {
    if (button.getAttribute('aria-pressed') === 'true') return
    projects.classList.toggle('list', button.dataset.layout === 'list')
    for (const item of document.querySelectorAll('[data-layout]'))
      item.setAttribute('aria-pressed', String(button === item))
    if (animated.matches)
      gsap.fromTo(
        '.project',
        { opacity: 0.35, y: 12 },
        { opacity: 1, y: 0, stagger: 0.05, duration: 0.32, clearProps: 'transform,opacity' },
      )
  }
})

const copy = $('.copy')
let copyTimer = 0
copy.onclick = async () => {
  const target = $('.reach a')
  try {
    await navigator.clipboard.writeText(target.innerText)
    $('.copied').textContent = 'Email copied'
  } catch {
    const range = document.createRange()
    range.selectNodeContents(target)
    window.getSelection()?.removeAllRanges()
    window.getSelection()?.addRange(range)
    $('.copied').textContent = 'Email selected. Use Copy to save it.'
  }
  clearTimeout(copyTimer)
  copyTimer = window.setTimeout(() => {
    $('.copied').textContent = ''
  }, 3000)
}

const chapters = Array.from(document.querySelectorAll<HTMLElement>('.chapter'))
const links = Array.from(nav.querySelectorAll('a'))
let scheduled = false
function markSection() {
  scheduled = false
  const current =
    window.scrollY + innerHeight >= document.documentElement.scrollHeight - 4
      ? 'contact'
      : chapters.filter((s) => s.getBoundingClientRect().top < innerHeight * 0.36).at(-1)?.id
  for (const a of links) {
    if (a.hash === '#' + current) a.setAttribute('aria-current', 'location')
    else a.removeAttribute('aria-current')
  }
}
window.addEventListener(
  'scroll',
  () => {
    if (scheduled) return
    scheduled = true
    requestAnimationFrame(markSection)
  },
  { passive: true },
)
markSection()
sculpture()
printCovers()
if (animated.matches) {
  gsap.from('.intro > *', {
    y: 20,
    opacity: 0.2,
    duration: 0.65,
    stagger: 0.075,
    ease: 'power3.out',
    clearProps: 'transform,opacity',
  })
  gsap.from('.kinetic', {
    scale: 0.91,
    opacity: 0.3,
    duration: 1.1,
    ease: 'power3.out',
    clearProps: 'transform,opacity',
  })
  // Content stays visible with scripts off or when the user opts out of motion.
  const reveal = new IntersectionObserver(
    (entries) => {
      for (const item of entries) {
        if (!item.isIntersecting) continue
        reveal.unobserve(item.target)
        if (animated.matches)
          gsap.from(item.target, {
            opacity: 0.42,
            y: 18,
            duration: 0.62,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
          })
      }
    },
    { threshold: 0.04 },
  )
  document.querySelectorAll('.art, .split article, .honors li').forEach((el) => reveal.observe(el))
}
initCases()

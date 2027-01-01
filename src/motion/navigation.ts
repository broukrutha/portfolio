export function navigation() {
  const header = document.querySelector<HTMLElement>('.header')!
  const nav = header.querySelector('nav')!
  const menu = header.querySelector<HTMLButtonElement>('.menu')!
  const links = Array.from(nav.querySelectorAll('a'))
  const sections = links.map((a) => document.getElementById(a.hash.slice(1)))
  header.classList.add('ready')
  menu.hidden = false
  function toggle(open = false) {
    header.classList.toggle('open', open)
    menu.setAttribute('aria-expanded', String(open))
    menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu')
  }
  menu.onclick = (e) => {
    const open = !header.classList.contains('open')
    toggle(open)
    if (open && e.detail === 0) links[0]?.focus()
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && header.classList.contains('open')) {
      toggle()
      menu.focus()
    }
  })
  document.addEventListener('click', (e) => {
    if (!menu.contains(e.target as Node)) toggle()
  })
  document.addEventListener('focusin', (e) => {
    if (e.target !== menu && !nav.contains(e.target as Node)) toggle()
  })
  matchMedia('(max-width:760px)').addEventListener('change', () => toggle())
  let frame = 0
  let lastScroll = scrollY
  function mark() {
    frame = 0
    const bottom = document.documentElement.scrollHeight - innerHeight
    const current = location.pathname.startsWith('/work/')
      ? 0
      : scrollY >= bottom - 2
        ? 3
        : sections.reduce(
            (a, item, i) => (item && item.getBoundingClientRect().top < innerHeight * 0.38 ? i : a),
            -1,
          )
    header.style.setProperty('--read', String(Math.max(0, Math.min(1, scrollY / Math.max(1, bottom)))))
    header.classList.toggle('docked', scrollY > 32)
    if (Math.abs(scrollY - lastScroll) > 6 || scrollY < 10) {
      header.classList.toggle('away', scrollY > lastScroll && scrollY > 140)
      lastScroll = scrollY
    }
    links.forEach((a, i) => {
      if (current === i) a.setAttribute('aria-current', 'location')
      else a.removeAttribute('aria-current')
    })
  }
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(mark)
  }
  addEventListener('scroll', schedule, { passive: true })
  addEventListener('resize', schedule)
  mark()
}

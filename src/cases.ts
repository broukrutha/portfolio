import { gsap } from 'gsap'
import { retrieval, matching, run, consent } from './experiments'

const projects = [
  {
    id: 'voice',
    name: 'AI Calling Agent',
    repo: 'Ai-Calling-Agent',
    source: '#retrieval',
    sourceLabel: 'Evaluation results',
    intro:
      'When a caller asks “Do you offer E M I?”, a speech recognizer can write three separate letters. A keyword search for that transcript can miss the very page that explains EMI.',
    decision:
      'In my open-source rebuild of the voice agent, I joined spelled-out acronyms before search. I also added a short description to each passage when indexing documents. That gives the search more context without an extra model call while the customer waits.',
    experiment: retrieval,
    note: 'The test checks whether search returned the supporting passage. The answers themselves, phone audio and booking accuracy need separate evaluations. These results come from the public rebuild, separate from Cubixso’s deployment.',
  },
  {
    id: 'agents',
    name: 'AgentSphere',
    repo: 'AgentSphere',
    source: '/blob/main/agentsphere/backend/core/runs.py',
    sourceLabel: 'Run lifecycle code',
    intro:
      'What should happen to a team of agents when someone closes the browser halfway through a task? I wanted people to be able to come back to the same run.',
    decision:
      'The workspace owns the running task. A browser subscribes to its events over a WebSocket, so disconnecting leaves the task running. When a tab reconnects, the server replays progress. A saved checkpoint also lets a failed step be retried without repeating finished work.',
    experiment: run,
    note: 'Work that changes data waits for a person to review it. Approval applies to a particular request, so a changed request must be reviewed again. A remote service still needs its own protection against duplicate writes.',
  },
  {
    id: 'pixvault',
    name: 'PixVault',
    repo: 'PixVault',
    source: '#does-it-work',
    sourceLabel: 'Method and limitations',
    intro:
      'Can a portrait still look like the same photo to a person while being harder for a face recognizer to match? PixVault explores how that trade-off changes after compression.',
    decision:
      'I tested several strengths of image perturbation. For each setting, the experiment compares JPEG copies to the originals with two independent face recognizers, then checks how much the image changed.',
    experiment: matching,
    note: 'The sample contains just five portraits. Some thresholds were tuned on these images. The strongest settings can leave visible marks. This experiment measures face matching and cannot establish that a deepfake generator would fail.',
  },
  {
    id: 'relay',
    name: 'Relay',
    repo: 'relay-ndr',
    source: '/blob/main/docs/evidence.md',
    sourceLabel: 'Verification record',
    intro:
      'A customer says “Yes, but call me first.” Booking immediately ignores the most important part of their reply. I tested what happened when customers added conditions or changed their minds.',
    decision:
      'Relay checks the entire reply against the proposed change before scheduling a delivery. If the courier saves the booking but the response is lost, Relay checks shipment history before deciding whether to retry.',
    experiment: consent,
    note: 'I set scope, tried customer and operator flows on a phone, and chose which changes to ship. Coding assistants wrote most of the implementation, tests and documentation. All 300 development replays matched expected outcomes in a local simulation with 224 lost replies. The set included 130 distinct customer-message sequences.',
  },
] as const

export function initCases() {
  const dialog = document.querySelector<HTMLDialogElement>('#study')!
  const body = document.querySelector<HTMLElement>('#case-body')!
  const closeButton = dialog.querySelector('button')!
  const title = document.title
  let lastFocus: HTMLElement | null = null
  const arrow = '<svg aria-hidden="true"><use href="#up-right"/></svg>'
  function render() {
    const index = projects.findIndex((project) => '#' + project.id === location.hash)
    if (index === -1) {
      if (dialog.open) {
        dialog.close()
        document.title = title
        lastFocus?.focus({ preventScroll: true })
        lastFocus = null
      }
      return
    }
    const item = projects[index]
    const next = projects[(index + 1) % projects.length]
    const repo = 'https://github.com/broukrutha/' + item.repo
    document.title = item.name + ' — Broukrutha R'
    dialog.querySelector('.modal-head span')!.textContent = 'Project 0' + (index + 1) + ' / 04'
    body.innerHTML = `
      <h2 id="case-title">${item.name}</h2>
      <p>${item.intro}</p>
      <div class="case-links">
        <a class="text-link" href="${repo}" target="_blank" rel="noopener">Code on GitHub ${arrow}</a>
        <a class="text-link" href="${repo}${item.source}" target="_blank" rel="noopener">${item.sourceLabel} ${arrow}</a>
      </div>
      <h3>Design decision</h3>
      <p>${item.decision}</p>
      <div class="experiment"></div>
      <h3>${['What the test measures', 'Where approval matters', 'Limits of the test', 'My role and the results'][index]}</h3>
      <p>${item.note}</p>
      <a href="#${next.id}" class="text-link next">Next project · ${next.name} ${arrow}</a>`
    item.experiment(body.querySelector<HTMLElement>('.experiment')!)
    if (!dialog.open) dialog.showModal()
    dialog.scrollTop = 0
    closeButton.focus({ preventScroll: true })
    if (window.matchMedia('(prefers-reduced-motion: no-preference)').matches)
      gsap.fromTo(
        body,
        { y: 14, opacity: 0.5 },
        {
          y: 0,
          opacity: 1,
          duration: 0.28,
          ease: 'power2.out',
          overwrite: true,
          clearProps: 'opacity,transform',
        },
      )
  }
  document.addEventListener('click', (e) => {
    if (
      !(e.target instanceof Element) ||
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey
    )
      return
    const a = e.target.closest('a')
    if (!a || !projects.some((item) => a.getAttribute('href') === '#' + item.id)) return
    e.preventDefault()
    if (!dialog.open) {
      lastFocus = a
      history.pushState({ fromGrid: true }, '', a.hash)
    } else history.replaceState(history.state, '', a.hash)
    render()
  })
  function dismiss() {
    if (history.state?.fromGrid) history.back()
    else {
      history.replaceState(null, '', '#work')
      render()
      document.getElementById('work')!.scrollIntoView({ behavior: 'instant' })
      document.querySelector<HTMLElement>('.project')!.focus({ preventScroll: true })
    }
  }
  closeButton.onclick = dismiss
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault()
    dismiss()
  })
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return
    const r = dialog.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dismiss()
  })
  window.addEventListener('hashchange', render)
  render()
}

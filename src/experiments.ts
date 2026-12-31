// These compact replays never call an external API or perform a real action.
function choices(
  root: HTMLElement,
  heading: string,
  options: string[],
  defaultIndex: number,
  update: (i: number) => void,
) {
  const group = document.createElement('div')
  group.className = 'choices'
  group.setAttribute('role', 'group')
  group.setAttribute('aria-label', heading)
  const select = (index: number) => {
    Array.from(group.children).forEach((button, i) =>
      button.setAttribute('aria-pressed', String(i === index)),
    )
    update(index)
  }
  options.forEach((value, i) => {
    const button = document.createElement('button')
    button.textContent = value
    button.onclick = () => select(i)
    group.append(button)
  })
  root.querySelector('.control')!.append(group)
  select(defaultIndex)
}

export function retrieval(root: HTMLElement) {
  const numbers = [79, 80, 82]
  const info = [
    'Combining keyword and semantic search sets the baseline.',
    'Joining spoken letters recovers one more question.',
    'Adding context at upload time recovers two more questions.',
  ]
  root.innerHTML = `
    <h3>Compare search methods</h3>
    <div class="control"></div>
    <div role="status"><strong></strong><p class="result"></p></div>
    <div class="squares" aria-hidden="true"></div>
    <small>One square per sample question. Blue means the search found a supporting passage.</small>`
  const chart = root.querySelector('.squares')!
  for (let i = 0; i < 83; i++) chart.append(document.createElement('i'))
  choices(root, 'Search method', ['Hybrid', '+ Joined letters', '+ Context'], 2, (i) => {
    const count = numbers[i]
    root.querySelector('strong')!.textContent =
      ((count / 83) * 100).toFixed(1) + '% · ' + count + ' of 83'
    root.querySelector('.result')!.textContent = info[i]
    Array.from(chart.children).forEach((mark, k) => mark.classList.toggle('filled', k < count))
  })
}

export function matching(root: HTMLElement) {
  const data = [
    ['Original', 5, 5, '1.000'],
    ['Subtle', 5, 4, '0.995'],
    ['Balanced', 3, 0, '0.990'],
    ['Strong', 1, 0, '0.985'],
    ['Maximum', 0, 0, '0.977'],
  ] as const
  root.innerHTML = `
    <h3>Explore the five portraits</h3>
    <label for="strength">Protection strength</label>
    <input id="strength" type="range" min="0" max="4" value="2" step="1">
    <div class="levels"><span>Original</span><span>Maximum</span></div>
    <div role="status"><strong></strong><p class="result"></p></div>
    <small>JPEG quality 75. Structural similarity (SSIM) is 1.000 for identical images.</small>`
  const input = root.querySelector('input')!
  const update = () => {
    const [level, arc, dlib, ssim] = data[input.valueAsNumber]
    input.setAttribute('aria-valuetext', level)
    root.querySelector('strong')!.textContent = level + ' · ' + ssim + ' SSIM'
    root.querySelector('.result')!.textContent =
      'ArcFace matched ' + arc + ' of 5 portraits. The dlib recognizer matched ' + dlib + ' of 5.'
  }
  input.oninput = update
  update()
}

export function consent(root: HTMLElement) {
  const results = [
    ['Booking confirmed', 'The proposed slot is accepted. One request goes to the courier.'],
    ['Clarification needed', 'The customer added a condition. No booking is sent.'],
    ['Conversation stopped', 'The customer opted out. No booking or reminder is sent.'],
  ]
  root.innerHTML = `
    <h3>Try a customer reply</h3>
    <p>“Should I schedule delivery for Saturday evening?”</p>
    <div class="control"></div>
    <div role="status"><strong></strong><p class="result"></p></div>
    <small>Illustrative replay. No shipment is changed.</small>`
  choices(root, 'Customer reply', ['Yes', 'Yes, but call me first', 'STOP'], 1, (i) => {
    root.querySelector('strong')!.textContent = results[i][0]
    root.querySelector('.result')!.textContent = results[i][1]
  })
}

export function run(root: HTMLElement) {
  root.innerHTML = `
    <h3>Review an agent action</h3>
    <p>A research agent and an analyst finished their work in parallel. The writer now wants to save their summary as <code>report.md</code>.</p>
    <div class="step-track" aria-hidden="true"><span>Research</span><span>Analysis</span><span class="writer">Writer</span></div>
    <div class="control"></div>
    <div role="status"><strong></strong><p class="result"></p></div>
    <small>Local simulation. No files are written.</small>`
  const states = [
    ['Waiting for review', 'The write is paused. Both completed results remain available.'],
    ['Write approved', 'The writer saves report.md and the run completes.'],
    ['Write skipped', 'The run keeps the research and analysis without saving a file.'],
  ]
  choices(root, 'Review decision', ['Reset', 'Approve', 'Skip'], 0, (i) => {
    root.querySelector('strong')!.textContent = states[i][0]
    root.querySelector('.result')!.textContent = states[i][1]
    root.querySelector('.writer')!.setAttribute('data-decision', String(i))
  })
}

import { ROUTE_GAP, shapes, type ShapeName } from './shapes.ts'

export interface Still {
  shape: ShapeName
  width: number
  height: number
  lines: number
  /** Points along each line. */
  steps: number
  /** Share of the height that y from -1 to 1 covers. */
  scale?: number
  night?: boolean
  gap?: boolean
  /** Let the page squash or stretch the drawing to fill its space. */
  elastic?: boolean
}

// Wide files serve tablets and desktops. Files ending in -s are redrawn for phones with fewer, bolder lines.
export const stills = {
  coil: { shape: 'coil', width: 1600, height: 620, lines: 56, steps: 190, elastic: true },
  'coil-s': { shape: 'coil', width: 640, height: 400, lines: 36, steps: 130 },
  voice: { shape: 'voice', width: 1600, height: 460, lines: 48, steps: 120 },
  'voice-s': { shape: 'voice', width: 640, height: 300, lines: 30, steps: 84 },
  route: { shape: 'route', width: 1600, height: 360, lines: 15, steps: 110, night: true, gap: true },
  'route-s': { shape: 'route', width: 640, height: 260, lines: 11, steps: 84, night: true, gap: true },
  lanes: { shape: 'lanes', width: 1600, height: 560, lines: 54, steps: 100 },
  'lanes-s': { shape: 'lanes', width: 640, height: 320, lines: 33, steps: 72 },
  face: { shape: 'face', width: 1080, height: 1080, lines: 78, steps: 150, scale: 1 },
  'face-s': { shape: 'face', width: 640, height: 640, lines: 60, steps: 110, scale: 1 },
  rest: { shape: 'rest', width: 1600, height: 200, lines: 20, steps: 130, scale: 0.8 },
  'rest-s': { shape: 'rest', width: 640, height: 120, lines: 12, steps: 84, scale: 0.8 },
} satisfies Record<string, Still>

export type StillName = keyof typeof stills

export const MOMENT = 1.2

export const COLOUR = { day: '#2346ec', night: '#8fa4ff' }

/** Draw one shape as a standalone SVG file. Coordinates are tenths of a unit, which keeps them short. */
export function drawStill(name: StillName): string {
  const still: Still = stills[name]
  const { width, height, lines, steps, scale = 0.94 } = still
  const shape = shapes[still.shape]
  const colour = still.night ? COLOUR.night : COLOUR.day
  const thickness = width > 1000 ? 12 : 13
  const closed = still.shape === 'coil'
  const engraved = still.shape === 'face'
  let paths = ''

  for (let i = 0; i < lines; i++) {
    const line = i / (closed ? lines : lines - 1)
    const runs: [x: number, y: number, weight: number][][] = [[]]
    for (let j = 0; j <= steps; j++) {
      const along = j / steps
      if (still.gap && along > ROUTE_GAP[0] && along < ROUTE_GAP[1]) {
        if (runs.at(-1)!.length) runs.push([])
        continue
      }
      const [x, y, weight = 1] = shape(line, along, MOMENT)
      runs.at(-1)!.push([(x + 1) * width * 5, (1 + y * scale) * height * 5, weight])
    }
    if (engraved) {
      // A line that changes thickness is an outline: along its top edge, then back along the bottom.
      const edge = (side: number) =>
        runs[0]!.map(([x, y, w]): [number, number] => [x, y + side * w * (width / 156)])
      paths += `<path d="${trace([...edge(-0.5), ...edge(0.5).reverse()])}z"/>`
    } else {
      const shade = closed ? 0.5 + 0.5 * Math.cos(line * Math.PI * 2) : line
      const d = runs.map((run) => trace(run.map(([x, y]) => [x, y]))).join('')
      paths += `<path d="${d}" stroke-opacity="${(0.45 + 0.45 * shade).toFixed(2)}"/>`
    }
  }

  const style = engraved
    ? `fill="${colour}"`
    : `fill="none" stroke="${colour}" stroke-width="${thickness}" stroke-linejoin="round"`
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width * 10} ${height * 10}" ` +
    `width="${width}" height="${height}"${still.elastic ? ' preserveAspectRatio="none"' : ''}>` +
    `<g ${style}>${paths}</g></svg>`
  )
}

/** Path data that moves to the first point and then steps to each next one. */
function trace(points: [x: number, y: number][]): string {
  let px = 0
  let py = 0
  return points
    .map((point, i) => {
      const x = Math.round(point[0])
      const y = Math.round(point[1])
      const step = i ? `l${x - px} ${y - py}` : `M${x} ${y}`
      px = x
      py = y
      return step
    })
    .join('')
}

// One bundle of lines takes every shape on the site.
//
// A shape is a pure function: give it a line (0 to 1 across the bundle), a position along that line
// (0 to 1) and a time in seconds, and it returns a point. x and y run from -1 to 1, with y pointing down.
// A third number, where there is one, makes the line thicker or thinner at that point.
// Every shape shares the same inputs, so any shape can turn into any other by blending two points.
// The build draws the shapes as still SVG files (see svg.ts). Nothing here touches the page.

import { HEIGHTS, INK, SIZE } from './face-map.ts'

export type Point = readonly [x: number, y: number, weight?: number]
export type Shape = (line: number, along: number, time: number) => Point
type Vec = readonly [number, number, number]

const TAU = Math.PI * 2
const { sin, cos, exp, hypot, floor, min, max } = Math

/** A soft bump, 1 at `centre` and close to 0 beyond twice the `width`. */
const bump = (x: number, centre: number, width: number) => exp(-(((x - centre) / width) ** 2))

/** 0 before `from`, 1 after `to`, with a smooth step between them. */
export const ramp = (from: number, to: number, x: number) => {
  const t = min(1, max(0, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

const unit = ([x, y, z]: Vec): Vec => {
  const length = hypot(x, y, z) || 1
  return [x / length, y / length, z / length]
}
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]

/** The closed curve that the tube in `coil` follows. */
const spine = (t: number): Vec => [2.25 * cos(t), 1.55 * sin(t), 1.14 * sin(3 * t)]

/** An oval tube wrapped around the spine, seen in perspective. Returns spine units. */
function tube(line: number, turn: number, time: number): Point {
  const t = turn * TAU
  const [x, y, z] = spine(t)
  const [nx, ny, nz] = spine(t + 0.001)
  const tangent = unit([nx - x, ny - y, nz - z])
  const normal = unit(cross(tangent, [0, 0, 1]))
  const side = cross(normal, tangent)
  const a = 1.31 * cos(line * TAU)
  const b = 0.87 * sin(line * TAU)
  const u = a * cos(2 * t) - b * sin(2 * t)
  const v = a * sin(2 * t) + b * cos(2 * t)
  const px = x + u * normal[0] + v * side[0]
  const py = y + u * normal[1] + v * side[1]
  const pz = z + u * normal[2] + v * side[2]
  const yaw = 0.5 + 0.4 * sin(time * 0.3)
  const pitch = 0.4 + 0.3 * sin(time * 0.23)
  const depth = pz * cos(yaw) - px * sin(yaw)
  return [px * cos(yaw) + pz * sin(yaw), py * cos(pitch) - depth * sin(pitch)]
}

/** Opening picture: a flat signal arrives from the left, coils into a knot and carries on to the right. */
const coil: Shape = (line, along, time) => {
  const join = ramp(0.05, 0.36, along) * (1 - ramp(0.8, 0.98, along))
  const [kx, ky] = tube(line, min(1, max(0, (along - 0.17) / 0.7)), time)
  const flatX = along < 0.5 ? -1.04 + along * 3.4 : 1.04 - (1 - along) * 2.2
  const flatY = 0.3 + (line - 0.5) * 0.05 + 0.02 * sin(along * 30 + time * 2)
  return [flatX + (0.4 + kx / 6.9 - flatX) * join, flatY + (ky / 3.75 - flatY) * join]
}

/** A caller's voice. Louder syllables open the bundle wider. */
const voice: Shape = (line, along, time) => {
  const loudness =
    0.05 +
    0.84 * bump(along, 0.41, 0.07) +
    0.4 * bump(along, 0.22, 0.055) +
    0.66 * bump(along, 0.62, 0.058) +
    0.4 * bump(along, 0.77, 0.045)
  const grain = 0.74 + 0.26 * sin(along * 46 + time * 3)
  return [along * 2 - 1, loudness * grain * (line * 2 - 1) + 0.05 * sin(along * 9 + time)]
}

/** A delivery route in four straight legs. The gap is where the courier's reply goes missing. */
export const ROUTE_GAP = [0.5, 0.64] as const
const route: Shape = (line, along) => {
  const y =
    0.55 - 0.7 * ramp(0.15, 0.22, along) + 0.5 * ramp(0.36, 0.43, along) - 0.95 * ramp(0.72, 0.8, along)
  return [along * 2 - 1, y + (line - 0.5) * 0.2]
}

/** Three agents: one bundle splits into lanes, then joins again. */
const lanes: Shape = (line, along, time) => {
  const lane = min(2, floor(line * 3))
  const within = line * 3 - lane - 0.5
  const apart = ramp(0.06, 0.26, along) * (1 - ramp(0.76, 0.96, along))
  const sway = 0.03 * apart * sin(along * 20 - time * 2.4 + lane * 2)
  return [along * 2 - 1, (lane - 1) * 0.66 * apart + within * (0.06 + 0.2 * apart) + sway]
}

const decode = (map: string) => Uint8Array.from(atob(map), (c) => c.charCodeAt(0))
const heights = decode(HEIGHTS)
const ink = decode(INK)

/** Read a face map between its cells. u and v run from 0 to 1 across and down. Returns 0 to 1. */
function read(map: Uint8Array, u: number, v: number) {
  const x = u * (SIZE - 1)
  const y = v * (SIZE - 1)
  const i = min(SIZE - 2, floor(x))
  const j = min(SIZE - 2, floor(y))
  const at = j * SIZE + i
  const top = map[at]! * (1 - x + i) + map[at + 1]! * (x - i)
  const bottom = map[at + SIZE]! * (1 - x + i) + map[at + SIZE + 1]! * (x - i)
  return (top * (1 - y + j) + bottom * (y - j)) / 255
}

/** The contours of a face. Each line is laid across it, thicker in the shade, and the head turns a little. */
const face: Shape = (line, along, time) => {
  const z = read(heights, along, line)
  const turn = 0.15 * sin(time * 0.4)
  return [along * 2 - 1 + z * turn, line * 1.86 - 0.88 - z * 0.2, 0.35 + 5.2 * read(ink, along, line)]
}

/** A calm signal. The site closes on it. */
const rest: Shape = (line, along, time) => [
  along * 2 - 1,
  (line - 0.5) * 0.16 + 0.24 * sin(along * 19 + time * 2) * bump(along, 0.5, 0.16),
]

export const shapes = { coil, voice, route, lanes, face, rest } satisfies Record<string, Shape>
export type ShapeName = keyof typeof shapes

// The line drawings as living 3D surfaces. Each starts as the still SVG under it, then takes on depth.
// A surface is filled with the page colour and carries the lines, so near folds hide the lines behind them.

import { compile, graphics, SPEECH } from '../motion/gl'
import { moving, onSwitch } from '../motion/switch'
import { HEIGHTS, INK, SIZE } from './face-map'
import { ROUTE_GAP, type ShapeName } from './shapes'
import { MOMENT, stills, type Still } from './svg'

type Living = Exclude<ShapeName, 'coil'>
const ORDER: Living[] = ['voice', 'route', 'lanes', 'face', 'rest']

/** How many steps run along and across each surface, and how far the canvas reaches past the drawing. */
const MESH: Record<Living, { along: number; across: number; parts: number; room: number }> = {
  voice: { along: 300, across: 56, parts: 1, room: 1.3 },
  route: { along: 220, across: 14, parts: 1, room: 1.35 },
  lanes: { along: 200, across: 20, parts: 3, room: 1.16 },
  face: { along: 150, across: 150, parts: 1, room: 1.08 },
  rest: { along: 200, across: 14, parts: 1, room: 1.9 },
}

const vertex = `#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec3 seat; // along, line within its part, part
uniform int shape;
uniform float time, wake, aspect, room, head;
uniform vec2 pose;    // pitch, yaw
uniform vec3 pointer; // position along, height, strength
uniform vec2 pluck;   // position along, swing
uniform sampler2D relief;
out vec3 world;
out vec2 uv;
out float glow;
out float lit;
const float TAU=6.28318530718;
float bump(float x,float c,float w){float d=(x-c)/w;return exp(-d*d);}
float ramp(float a,float b,float x){return smoothstep(a,b,x);}
${SPEECH}
vec3 voice(float u,float l){
  float still=.05+.84*bump(u,.41,.07)+.4*bump(u,.22,.055)+.66*bump(u,.62,.058)+.4*bump(u,.77,.045);
  vec3 flat_=vec3(u*2.-1.,still*(.74+.26*sin(u*46.+${(MOMENT * 3).toFixed(2)}))*(l*2.-1.)+.05*sin(u*9.+${MOMENT}),0.);
  float loud=speech(u,time)+pointer.z*.4*bump(u,pointer.x,.07);
  float turn=TAU*l+u*2.6+time*.24;
  vec3 deep=vec3(u*2.-1.,loud*cos(turn)+.05*sin(u*9.+time),loud*sin(turn));
  return mix(flat_,deep,wake);
}
vec3 route(float u,float l){
  float y=.55-.7*ramp(.15,.22,u)+.5*ramp(.36,.43,u)-.95*ramp(.72,.8,u);
  float lean=wake*.92;
  // Bookings keep leaving from the left and keep stopping at the gap. Scrolling carries one of them.
  float sent=fract(time*.17)*.66, answer=.6+fract(time*.17+.35)*.6;
  float torn=bump(u,${ROUTE_GAP[0]},.035)+bump(u,${ROUTE_GAP[1]},.035);
  float loose=wake*torn*(hash(l*53.)-.5);
  float width=l-.5;
  glow=max(bump(u,head,.045),max(bump(u,sent,.03)*step(u,.5),bump(u,answer,.03)*step(.64,u)*.55));
  return vec3(u*2.-1.,
    y+width*mix(.2,.92,wake)*cos(lean)+loose*.3*sin(time*2.+l*30.)-.1*glow*wake,
    width*1.5*sin(lean)+wake*.24*sin(u*5.+time*.4)+loose*.5);
}
vec3 lanes(float u,float l,float part){
  float apart=ramp(.06,.26,u)*(1.-ramp(.76,.96,u));
  float sway=.03*apart*sin(u*20.-time*2.4+part*2.);
  float middle=(part-1.)*.66*apart+sway;
  vec3 flat_=vec3(u*2.-1.,middle+(l-.5)*(.06+.2*apart),0.);
  // Three tasks at their own pace. Each one swells the strand it is in.
  float pace=fract(time*(.12+.035*part)+part*.31);
  glow=bump(u,pace*1.3-.15,.05)*wake;
  float turn=TAU*l+u*7.+time*(.5+.12*part);
  float round_=(.035+.1*apart)*(1.+.5*glow);
  float braid=u*16.-time*.7+part*TAU/3.;
  float rope=.07*(1.-apart);
  vec3 deep=vec3(u*2.-1.,middle+rope*sin(braid)+round_*cos(turn),
    rope*cos(braid)+round_*1.35*sin(turn)+.32*apart*sin(time*.5+part*2.1));
  return mix(flat_,deep,wake);
}
vec3 face(float u,float l){
  float h=texture(relief,vec2(u,l)).r;
  float scan=fract(time*.07)*1.6-.3;
  glow=bump(l,scan,.05)*wake;
  // Light falls on the face from above, and follows the pointer.
  const float cell=1.2/96.;
  float dx=(texture(relief,vec2(u+cell,l)).r-texture(relief,vec2(u-cell,l)).r)/(4.*cell);
  float dy=(texture(relief,vec2(u,l+cell)).r-texture(relief,vec2(u,l-cell)).r)/(3.72*cell);
  vec3 n=normalize(vec3(-dx*.92,-dy*.92,1.));
  vec3 lamp=normalize(vec3(-.55+1.3*(pointer.x-.5)*pointer.z,-.75+.5*pointer.y*pointer.z,.72));
  lit=mix(.5,clamp(dot(n,lamp),0.,1.),wake);
  float ripple=glow*.035*sin(u*120.+time*9.)*smoothstep(.1,.4,h);
  return vec3(u*2.-1.,l*1.86-mix(.88,.95,wake)-h*.2*(1.-wake),wake*(h*.92-.34+ripple));
}
vec3 rest(float u,float l){
  float calm=.24*sin(u*19.+mix(${(MOMENT * 2).toFixed(2)},time*2.,wake))*bump(u,.5,.16);
  float string=pluck.y*bump(u,pluck.x,.13)*(.8+.2*cos((u-pluck.x)*60.));
  float turn=wake*(sin(u*6.+time*.5)*1.5);
  return vec3(u*2.-1.,calm+string+(l-.5)*mix(.16,.34,wake)*cos(turn),(l-.5)*.9*sin(turn));
}
mat2 rotate(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
  float u=seat.x,l=seat.y;
  glow=0.;
  lit=.5;
  vec3 p=shape==0?voice(u,l):shape==1?route(u,l):shape==2?lanes(u,l,seat.z):shape==3?face(u,l):rest(u,l);
  p.x*=aspect;
  p.yz=rotate(pose.x*wake)*p.yz;
  p.xz=rotate(pose.y*wake)*p.xz;
  world=p;
  uv=vec2(u,shape==2?(seat.z+l)/3.:l);
  gl_Position=vec4(p.x/aspect,-p.y/room,-p.z*.08,1.-p.z/(3.2+1.7*aspect));
}`

const fragment = `#version 300 es
precision highp float;
precision highp int;
in vec3 world;
in vec2 uv;
in float glow;
in float lit;
uniform int shape;
uniform float lines, thickness, wake;
uniform vec3 ink, paper;
uniform sampler2D shade;
out vec4 pixel;
float hash(float n){return fract(sin(n*91.3458)*47453.5453);}
void main(){
  float fibers=shape==2?uv.y*3.*(lines/3.)-.5:uv.y*(lines-1.);
  float id=floor(fibers+.5);
  if(shape==1){
    // The cable is torn where the courier's reply goes missing.
    float fray=.05*wake*hash(id+3.);
    if(uv.x>${ROUTE_GAP[0]}-fray&&uv.x<${ROUTE_GAP[1]}+fray)discard;
  }
  float step_=max(fwidth(fibers),1e-5);
  float away=abs(fibers-id)/step_;
  float width=thickness*(1.+.9*glow);
  if(shape==3){
    float engraved=.35+5.2*texture(shade,uv).r;
    float shaded=.5+7.5*pow(1.-lit,1.7);
    width*=mix(engraved,engraved*.55+shaded*.75,wake);
  }
  float line=clamp(width*.5+.5-away,0.,1.);
  line=mix(line,min(1.,width*step_),smoothstep(.34,.75,step_));
  vec3 n=normalize(cross(dFdx(world),dFdy(world)));
  float rim=1.-abs(n.z);
  float strength=shape==3?1.:mix(.45+.45*uv.y,.5+.5*rim,wake);
  strength=mix(strength,1.,glow*.9);
  float edge=shape==3?smoothstep(0.,.07*wake+.0001,uv.x)*smoothstep(1.,1.-.07*wake-.0001,uv.x):1.;
  vec3 colour=mix(paper,ink,line*strength);
  pixel=vec4(colour*edge,edge);
}`

function mesh(name: Living) {
  const { along, across, parts } = MESH[name]
  // Wide drawings run past both sides of the page, so a turn never shows where they end.
  const spill = name === 'face' ? 0 : 0.1
  const points = new Float32Array((along + 1) * (across + 1) * parts * 3)
  const triangles = new Uint16Array(along * across * parts * 6)
  let p = 0
  let t = 0
  for (let part = 0; part < parts; part++)
    for (let i = 0; i <= along; i++)
      for (let j = 0; j <= across; j++) {
        const at = p / 3
        points[p++] = (i / along) * (1 + 2 * spill) - spill
        points[p++] = j / across
        points[p++] = part
        if (i < along && j < across) {
          const next = at + across + 1
          triangles.set([at, next, at + 1, at + 1, next, next + 1], t)
          t += 6
        }
      }
  return { points, triangles }
}

/** A face map, smoothed a little so the relief has no steps. */
function faceMap(map: string, blur: number) {
  let cells = Float32Array.from(atob(map), (c) => c.charCodeAt(0))
  for (let pass = 0; pass < blur; pass++)
    cells = cells.map((_, at) => {
      const x = at % SIZE
      const y = (at - x) / SIZE
      let sum = 0
      for (const [dx, dy, weight] of [
        [0, 0, 4],
        [1, 0, 2],
        [-1, 0, 2],
        [0, 1, 2],
        [0, -1, 2],
      ] as const)
        sum +=
          weight *
          cells[
            Math.min(SIZE - 1, Math.max(0, y + dy)) * SIZE + Math.min(SIZE - 1, Math.max(0, x + dx))
          ]!
      return sum / 12
    })
  return Uint8Array.from(cells)
}

/** A hex color from the stylesheet, as the three shares a shader wants. */
const colour = (style: CSSStyleDeclaration, name: string): [number, number, number] => {
  const value = parseInt(style.getPropertyValue(name).trim().slice(1), 16)
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255]
}

function painter(canvas: HTMLCanvasElement, name: Living) {
  const gl = canvas.getContext('webgl2', {
    antialias: graphics() === 'full',
    powerPreference: 'high-performance',
  })
  if (!gl) return
  const program = compile(gl, vertex, fragment)
  const { points, triangles } = mesh(name)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, triangles, gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0)
  const at = (uniform: string) => gl.getUniformLocation(program, uniform)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  for (const [unit, uniform, map, blur] of [
    [0, 'relief', HEIGHTS, 2],
    [1, 'shade', INK, 0],
  ] as const) {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    const face = name === 'face'
    const size = face ? SIZE : 1
    const data = face ? faceMap(map, blur) : new Uint8Array(1)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, size, size, 0, gl.RED, gl.UNSIGNED_BYTE, data)
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE)
    for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR)
    gl.uniform1i(at(uniform), unit)
  }
  const style = getComputedStyle(canvas)
  gl.uniform3fv(at('ink'), colour(style, '--signal'))
  gl.uniform3fv(at('paper'), colour(style, '--paper'))
  gl.uniform1i(at('shape'), ORDER.indexOf(name))
  gl.uniform1f(at('room'), MESH[name].room)
  gl.enable(gl.DEPTH_TEST)
  gl.clearColor(0, 0, 0, 0)
  const u = {
    time: at('time'),
    wake: at('wake'),
    aspect: at('aspect'),
    lines: at('lines'),
    thickness: at('thickness'),
    head: at('head'),
    pose: at('pose'),
    pointer: at('pointer'),
    pluck: at('pluck'),
  }
  return (frame: {
    time: number
    wake: number
    still: Still
    dpr: number
    head: number
    pitch: number
    yaw: number
    pointer: [number, number, number]
    pluck: [number, number]
  }) => {
    const { width, height, lines } = frame.still
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.uniform1f(u.time, frame.time)
    gl.uniform1f(u.wake, frame.wake)
    gl.uniform1f(u.aspect, width / height)
    gl.uniform1f(u.lines, lines)
    const face = name === 'face' ? canvas.width / 1560 : 1.15 * frame.dpr
    gl.uniform1f(u.thickness, face)
    gl.uniform1f(u.head, frame.head)
    gl.uniform2f(u.pose, frame.pitch, frame.yaw)
    gl.uniform3f(u.pointer, ...frame.pointer)
    gl.uniform2f(u.pluck, ...frame.pluck)
    gl.drawElements(gl.TRIANGLES, triangles.length, gl.UNSIGNED_SHORT, 0)
  }
}

const clamp = (low: number, high: number, x: number) => Math.min(high, Math.max(low, x))

/** How each drawing stands: its own angle, and how far scrolling past it tips it over. */
const STANCE: Record<Living, { pitch: number; scroll: number; yaw: number }> = {
  voice: { pitch: 0.1, scroll: 0.5, yaw: 0.16 },
  route: { pitch: 0.16, scroll: 0.5, yaw: 0.14 },
  lanes: { pitch: 0.05, scroll: 0.4, yaw: 0.1 },
  face: { pitch: 0.26, scroll: 0.3, yaw: 0.7 },
  rest: { pitch: 0.1, scroll: 0.3, yaw: 0.06 },
}

/** Bring one drawing to life. Returns false when the device has no WebGL 2, so the page can use its stand-in. */
export function living(canvas: HTMLCanvasElement) {
  const name = canvas.dataset['lines'] as Living
  if (!ORDER.includes(name) || !('WebGL2RenderingContext' in window)) return false
  const power = graphics()
  if (power === 'none') return false
  const light = power === 'light'

  const box = canvas.parentElement!
  const phone = matchMedia('(max-width: 640px)')
  const stance = STANCE[name]
  let paint: ReturnType<typeof painter>
  let near = false
  let frame = 0
  let last = 0
  let time = MOMENT
  let wake = 0
  let slow = 0
  let sharp = light ? 1 : 2
  let dpr = 1
  let pitch = 0
  let yaw = 0
  let head = 0
  const mouse = { x: 0.5, y: 0, goalX: 0.5, goalY: 0, on: 0, goalOn: 0 }
  const string = { at: 0.5, swing: 0, speed: 0 }

  function fit() {
    dpr = Math.min(sharp, devicePixelRatio, 2400 / Math.max(1, canvas.clientWidth))
    const w = Math.round(canvas.clientWidth * dpr)
    const h = Math.round(canvas.clientHeight * dpr)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
  }

  function tick(now: number) {
    frame = 0
    if (!paint || !near || !moving() || document.hidden) return
    const gap = (now - last) / 1000
    if (light && gap < 0.031) {
      frame = requestAnimationFrame(tick)
      return
    }
    const dt = Math.min(0.05, gap)
    last = now
    // A slow graphics chip gets fewer pixels before it gets fewer frames.
    slow = gap > 0.045 && gap < 0.5 ? slow + 1 : 0
    if (slow > 10 && sharp > 0.8) {
      sharp = Math.max(0.8, dpr * 0.75)
      slow = 0
      fit()
    }
    time += dt
    wake = Math.min(1, wake + dt / 1.5)
    const ease = 1 - Math.exp(-dt * 5)
    const rect = box.getBoundingClientRect()
    const passed = clamp(
      -1,
      1,
      (rect.top + rect.height / 2 - innerHeight / 2) / (innerHeight / 2 + rect.height / 2),
    )
    mouse.x += (mouse.goalX - mouse.x) * ease
    mouse.y += (mouse.goalY - mouse.y) * ease
    mouse.on += (mouse.goalOn - mouse.on) * ease
    const sway = Math.sin(time * 0.45)
    pitch += (stance.pitch + passed * stance.scroll + mouse.y * 0.14 * mouse.on - pitch) * ease
    yaw +=
      ((mouse.x - 0.5) * 2 * stance.yaw * mouse.on + sway * stance.yaw * 0.45 * (1 - mouse.on) - yaw) *
      ease
    head += ((0.5 - passed * 0.85) * 1.1 - head) * ease
    string.speed += (-string.swing * 190 - string.speed * 2.6) * dt
    string.swing += string.speed * dt
    const soft = wake * wake * (3 - 2 * wake)
    paint({
      time,
      wake: soft,
      still: phone.matches ? stills[`${name}-s`] : stills[name],
      dpr,
      // On the way through, the booking follows the scroll. At rest it keeps trying on its own.
      head: name === 'route' ? Math.min(head, 0.5) : head,
      pitch,
      yaw,
      pointer: [mouse.x, mouse.y, mouse.on],
      pluck: [string.at, string.swing],
    })
    box.classList.add('live')
    frame = requestAnimationFrame(tick)
  }
  function start() {
    if (frame || !near || !moving() || document.hidden) return
    if (!paint) {
      fit()
      try {
        paint = painter(canvas, name)
      } catch {
        return
      }
    }
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  new IntersectionObserver(
    ([entry]) => {
      near = !!entry?.isIntersecting
      start()
    },
    { rootMargin: '15%' },
  ).observe(box)
  new ResizeObserver(fit).observe(box)
  onSwitch(start)

  const area = box.closest('section') ?? box
  const follow = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return
    const rect = box.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width
    const y = ((event.clientY - rect.top) / rect.height) * 2 - 1
    const crossed = name === 'rest' && Math.sign(y) !== Math.sign(mouse.goalY) && Math.abs(y) < 1.6
    // The pointer may be far to the side, over the text. The drawing still turns only so far.
    mouse.goalX = clamp(-0.1, 1.1, x)
    mouse.goalY = clamp(-1.5, 1.5, y)
    mouse.goalOn = 1
    if (crossed) {
      string.at = x
      string.speed += Math.sign(y) * 7
    }
  }
  ;(area as HTMLElement).addEventListener('pointermove', follow)
  ;(area as HTMLElement).addEventListener('pointerleave', () => (mouse.goalOn = 0))
  if (name === 'rest')
    box.addEventListener('pointerdown', (event) => {
      string.at = (event.clientX - box.getBoundingClientRect().left) / box.clientWidth
      string.speed += 9
    })

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    paint = undefined
    box.classList.remove('live')
  })
  canvas.addEventListener('webglcontextrestored', start)
  return true
}

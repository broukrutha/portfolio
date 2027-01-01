import { compile, graphics, SPEECH } from './gl'

// The surface is a swept elliptical section. Each vertex has the same UV in
// all three forms, so switching shape never needs a second scene or texture.
const vertex = `#version 300 es
layout(location=0) in vec2 coords;
layout(location=1) in vec3 a;
layout(location=2) in vec3 b;
layout(location=3) in vec3 c;
layout(location=4) in vec3 na;
layout(location=5) in vec3 nb;
layout(location=6) in vec3 nc;
uniform vec3 form;
uniform vec3 angles;
uniform vec4 place;  // centre, then the size of one unit, in clip space
uniform float untie; // 0 is the knot, 1 is the voice
uniform vec2 girth;  // half length and radius of the voice
uniform vec3 mouth;  // where the pointer is, and how strongly it speaks
uniform float time;
out vec3 world;
out vec3 normal;
out vec2 uv;
mat2 rotation(float t) {
  return mat2(cos(t), sin(t), -sin(t), cos(t));
}
vec3 turn(vec3 p) {
  p.xz = rotation(angles.x)*p.xz;
  p.yz = rotation(angles.y)*p.yz;
  p.xy = rotation(angles.z)*p.xy;
  return p;
}
const float TAU=6.28318530718;
${SPEECH}
float radius(float u){
  float d=(u-mouth.x)/.07;
  return girth.y*(speech(u,time)+mouth.z*.35*exp(-d*d));
}
void main() {
  uv=coords;
  normal=turn(na*form.x+nb*form.y+nc*form.z);
  world=turn(a*form.x+b*form.y+c*form.z);
  if(untie>0.){
    // The loop is cut at one point. Both ends leave first and the middle follows.
    float u=coords.x, span=2.*u-1.;
    float pull=smoothstep(0.,1.,clamp(untie*1.75-.75*(1.-abs(span)),0.,1.));
    float r=radius(u), slope=(radius(u+.004)-r)/(.008*girth.x);
    float around=TAU*coords.y+u*5.+time*.32;
    vec3 side=vec3(0.,cos(around),sin(around));
    vec3 voice=vec3(span*girth.x,0.,0.)+side*r;
    vec3 out_=normalize(side-vec3(slope,0.,0.));
    float whip=sin(3.14159265*pull);
    voice.yz+=whip*vec2(.9*sin(u*9.+time),1.6);
    world=mix(world,voice,pull);
    normal=mix(normal,out_,pull);
  }
  float depth=1.-world.z*.053;
  gl_Position=vec4(world.xy*place.zw+place.xy*depth, -world.z*.13, depth);
}`

const fragment = `#version 300 es
precision highp float;
in vec3 world;
in vec3 normal;
in vec2 uv;
uniform float time;
uniform vec2 strands;   // how many lines run along the knot, and along the voice
uniform float untie;
out vec4 pixel;
float stripe(float x,float w){return exp(-abs(x)/w);}
void main() {
  vec3 v=normalize(vec3(0.,0.,18.86)-world);
  vec3 n=normalize(normal);
  if(dot(n,v)<0.) n=-n;
  vec3 r=reflect(-v,n);
  float rim=1.-max(0.,dot(n,v));
  float key=dot(r,normalize(vec3(.32,.96,.32)));
  float side=dot(r,normalize(vec3(-.9,.28,.45)));
  float glint=dot(r,normalize(vec3(.81,.31,.1)));
  // Cobalt filaments on the same warm paper as the SVG illustrations.
  // Use the screen-space width of a strand to filter the distant folds.
  vec3 ink=vec3(.137,.275,.925);
  vec3 paper=vec3(.98,.98,.973);
  // The voice has more skin than the thin knot, so more lines run along it.
  vec2 fibers=uv.y*strands;
  vec2 footprint=fwidth(fibers);
  vec2 clear=1.-smoothstep(vec2(.22),vec2(.8),footprint);
  vec2 both=pow(.5+.5*cos(fibers*6.2831853),vec2(4.));
  float opened=smoothstep(.1,.7,untie);
  float fade=mix(clear.x,clear.y,opened);
  float strand=mix(both.x,both.y,opened);
  float grooves=mix(.29,strand,fade);
  float facing=pow(rim,1.7);
  float reflection=stripe(key-.57,.18)+.72*stripe(side-.35,.11)+.4*stripe(glint+.41,.12);
  float clean=clamp(reflection*.85,0.,1.);
  float sweep=pow(max(0.,cos(6.2831853*(uv.x*3.-time*.19+uv.y*.12))),15.);
  float fold=1.-smoothstep(-3.5,2.3,world.z);
  float shade=.21+.43*fold+.31*facing+.16*(1.-r.y);
  shade*=1.-.45*untie;
  grooves=mix(grooves,strand,untie*fade*.8);
  float density=clamp(shade*(1.-.82*clean)+grooves*(.45+.27*clean)-.1*sweep,0.,1.);
  vec3 light=mix(paper,ink,density);
  light=mix(light,vec3(.045,.12,.58),fold*density*.57);
  light=mix(light,ink,.34*pow(rim,4.));
  pixel=vec4(light,1.);
}`

const { sin, cos, PI } = Math
type Point = [number, number, number]
const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const unit = (p: Point): Point => {
  const d = Math.hypot(...p) || 1
  return [p[0] / d, p[1] / d, p[2] / d]
}
const sub = (p: Point, q: Point): Point => [p[0] - q[0], p[1] - q[1], p[2] - q[2]]

function spine(k: number, t: number): Point {
  if (k === 0) {
    const r = 2.12 + 0.27 * cos(3 * t)
    return [r * cos(t), r * sin(t), 0.88 * sin(3 * t + 0.24)]
  }
  if (k === 1) return [2.4 * cos(t), 1.91 * sin(t), 1.34 * sin(2 * t - 0.65)]
  return [0.92 * (sin(t) + 2 * sin(2 * t)), 0.92 * (cos(t) - 2 * cos(2 * t)), 1.1 * sin(3 * t)]
}

/** Half the width and half the height of the ribbon, for each of the three closed forms. */
const SECTION = [
  [0.33, 0.035],
  [0.34, 0.035],
  [0.31, 0.035],
] as const

function geometry(rows: number, sides: number) {
  const stride = 20
  const vertices = new Float32Array((rows + 1) * (sides + 1) * stride)
  const triangles = new Uint16Array(rows * sides * 6)
  const index = (i: number, j: number) => i * (sides + 1) + j
  for (let i = 0; i <= rows; i++) {
    const t = (2 * PI * i) / rows
    for (let k = 0; k < 3; k++) {
      const origin = spine(k, t)
      const dir = unit(sub(spine(k, t + 0.001), spine(k, t - 0.001)))
      const right = unit(cross(dir, [0, 0, 1]))
      const up = cross(right, dir)
      const angle = k === 0 ? 2 * t + 0.28 : t * 2 + 0.83
      const [a, b] = SECTION[k]!
      for (let j = 0; j <= sides; j++) {
        const u = (2 * PI * j) / sides
        const x = a * cos(u) * cos(angle) - b * sin(u) * sin(angle)
        const y = a * cos(u) * sin(angle) + b * sin(u) * cos(angle)
        const start = index(i, j) * stride
        vertices[start] = i / rows
        vertices[start + 1] = j / sides
        for (let m = 0; m < 3; m++)
          vertices[start + 2 + 3 * k + m] = origin[m]! + x * right[m]! + y * up[m]!
      }
    }
  }
  function point(i: number, j: number, k: number): Point {
    if (i < 0 || i > rows) {
      i = (i + rows) % rows
    }
    const m = index(i, (j + sides) % sides) * stride + 2 + k * 3
    return [vertices[m]!, vertices[m + 1]!, vertices[m + 2]!]
  }
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= sides; j++) {
      const base = index(i, j)
      for (let k = 0; k < 3; k++) {
        const dt = sub(point(i + 1, j, k), point(i - 1, j, k))
        const du = sub(point(i, j + 1, k), point(i, j - 1, k))
        vertices.set(unit(cross(dt, du)), base * stride + 11 + k * 3)
      }
      if (i < rows && j < sides) {
        const next = base + sides + 1
        triangles.set([base, next, base + 1, base + 1, next, next + 1], (i * sides + j) * 6)
      }
    }
  return { vertices, triangles, stride }
}

export interface Pose {
  /** Share of each of the three closed forms. */
  weights: number[]
  /** Yaw, pitch and roll. */
  angles: number[]
  /** Centre x and y, then the width and height of one unit, all in clip space. */
  place: number[]
  /** 0 is the closed form, 1 is the open voice. */
  untie: number
  girth: number[]
  mouth: number[]
  time: number
  /** Lines along the knot, then along the voice. Both are whole numbers, so the pattern has no seam. */
  strands: number[]
}

export function ribbon(canvas: HTMLCanvasElement) {
  const light = graphics() === 'light'
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: !light,
    powerPreference: 'high-performance',
  })
  if (!gl) return
  const program = compile(gl, vertex, fragment)
  const { vertices, triangles, stride } = geometry(light ? 160 : 300, light ? 36 : 68)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, triangles, gl.STATIC_DRAW)
  for (let i = 0; i < 7; i++) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(
      i,
      i === 0 ? 2 : 3,
      gl.FLOAT,
      false,
      stride * 4,
      i === 0 ? 0 : (3 * i - 1) * 4,
    )
  }
  gl.enable(gl.DEPTH_TEST)
  gl.clearColor(0, 0, 0, 0)
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  const angles = uniform('angles'),
    form = uniform('form'),
    place = uniform('place'),
    untie = uniform('untie'),
    girth = uniform('girth'),
    mouth = uniform('mouth'),
    strands = uniform('strands'),
    clock = uniform('time')
  return (pose: Pose) => {
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.uniform3fv(form, pose.weights)
    gl.uniform3fv(angles, pose.angles)
    gl.uniform4fv(place, pose.place)
    gl.uniform2fv(girth, pose.girth)
    gl.uniform3fv(mouth, pose.mouth)
    gl.uniform1f(untie, pose.untie)
    gl.uniform1f(clock, pose.time)
    gl.uniform2fv(strands, pose.strands)
    gl.drawElements(gl.TRIANGLES, triangles.length, gl.UNSIGNED_SHORT, 0)
  }
}

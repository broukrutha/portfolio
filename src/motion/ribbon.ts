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
uniform vec2 lens;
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
void main() {
  uv=coords;
  normal=turn(na*form.x+nb*form.y+nc*form.z);
  world=turn(a*form.x+b*form.y+c*form.z);
  gl_Position=vec4(world.xy*lens, -world.z*.13, 1.-world.z*.053);
}`

const fragment = `#version 300 es
precision highp float;
in vec3 world;
in vec3 normal;
in vec2 uv;
uniform float time;
uniform float strands;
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
  float fibers=uv.y*strands;
  float footprint=fwidth(fibers);
  float fade=1.-smoothstep(.22,.8,footprint);
  float strand=pow(.5+.5*cos(fibers*6.2831853),4.);
  float grooves=mix(.29,strand,fade);
  float facing=pow(rim,1.7);
  float reflection=stripe(key-.57,.18)+.72*stripe(side-.35,.11)+.4*stripe(glint+.41,.12);
  float clean=clamp(reflection*.85,0.,1.);
  float sweep=pow(max(0.,cos(6.2831853*(uv.x*3.-time*.19+uv.y*.12))),15.);
  float fold=1.-smoothstep(-3.5,2.3,world.z);
  float shade=.21+.43*fold+.31*facing+.16*(1.-r.y);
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

function geometry() {
  const rows = 220,
    sides = 68,
    stride = 20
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
      const a = k === 0 ? 1.02 : k === 1 ? 1.11 : 0.78
      const b = k === 0 ? 0.4 : k === 1 ? 0.26 : 0.49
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

export function ribbon(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: true, preserveDrawingBuffer: true, antialias: true })
  if (!gl) return
  const program = gl.createProgram()!
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader) || 'Invalid shader')
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program) || 'Link failed')
  gl.useProgram(program)
  const { vertices, triangles, stride } = geometry()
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
    lens = uniform('lens'),
    strands = uniform('strands'),
    clock = uniform('time')
  return (weights: number[], yaw: number, pitch: number, roll: number, time: number) => {
    const { width: w, height: h } = canvas
    const scale = Math.min(w, h) / 4.19
    gl.viewport(0, 0, w, h)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.uniform3fv(form, weights)
    gl.uniform3f(angles, yaw, pitch, roll)
    gl.uniform2f(lens, scale / w, scale / h)
    gl.uniform1f(clock, time)
    gl.uniform1f(strands, Math.min(104, Math.round(w / 6)))
    gl.drawElements(gl.TRIANGLES, triangles.length, gl.UNSIGNED_SHORT, 0)
  }
}

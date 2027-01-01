type Power = 'none' | 'light' | 'full'
let power: Power | undefined

/** What this device can draw. 'light' has WebGL 2 but no graphics chip, so it gets fewer points and pixels. */
export function graphics(): Power {
  if (power) return power
  const context = (strict: boolean) => {
    const gl = document
      .createElement('canvas')
      .getContext('webgl2', { failIfMajorPerformanceCaveat: strict })
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  }
  power = context(true) ? 'full' : context(false) ? 'light' : 'none'
  return power
}

/** Compile a WebGL 2 program. Throws with the driver's message when a shader is wrong. */
export function compile(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram()!
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost())
      throw Error(gl.getShaderInfoLog(shader) || 'Invalid shader')
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost())
    throw Error(gl.getProgramInfoLog(program) || 'Link failed')
  gl.useProgram(program)
  return program
}

/** A caller's voice as syllables that travel along the line. Shared by the hero and the voice drawing. */
export const SPEECH = `
float hash(float n){return fract(sin(n*91.3458)*47453.5453);}
float syllable(float s){
  float i=floor(s), f=s-i;
  float strength=hash(i)<.2?.1:.3+.7*hash(i+7.);
  float rise=sin(3.14159265*f);
  return strength*rise*rise;
}
float speech(float u,float t){
  float window=smoothstep(.0,.26,u)*smoothstep(1.,.74,u);
  float flow=syllable(u*7.-t*.62)*.82+syllable(u*15.-t*1.15+40.)*.22;
  return .035+window*(.05+flow*(.86+.14*sin(t*5.+u*30.)));
}`

import { slow } from './slow'
import { useEffect, useRef, useState } from 'react'
import picture from './astronaut.webp'

// The astronaut is one picture (500 x 454). It's laid on a fine net, and moving the points of the net makes it look alive:
// it panics in space: it flaps its arms, kicks its feet, looks around fast, screams, wags its tail and blinks. All positions below are pixels in the picture.
const W = 500, H = 454, PAD = 60, NET = 10
// All of it is a set sequence of 3 seconds: 48 stills are drawn once, next to each other, and then only shown one after the other.
// So nothing is drawn anymore while it plays (see .reel in binder.css, it needs the same numbers)
const COLS = 8, ROWS = 6, LOOP = 3

const VERTEX = `#version 300 es
in vec2 p; out vec2 at;
uniform vec2 look; uniform float head, earL, earR, armL, armR, footL, footR, tail, time, breath;
vec2 turn(vec2 q, vec2 c, float a) { q -= c; float s = sin(a), k = cos(a); return vec2(q.x * k - q.y * s, q.x * s + q.y * k) + c; }
float blob(vec2 q, vec2 c, vec2 r) { q = (q - c) / r; return max(0., 1. - dot(q, q)); }
void main() {
  at = p; vec2 q = p;
  // breathing: the belly gets a bit wider
  q.x += (p.x - 145.) * breath * blob(p, vec2(145, 315), vec2(150, 110));
  // ears bend from where they start to the tip
  q = turn(q, vec2(95, 85), earL * smoothstep(0., .9, dot(p - vec2(95, 85), vec2(-.521, -.853)) / 90.));
  q = turn(q, vec2(240, 92), earR * smoothstep(0., .9, dot(p - vec2(240, 92), vec2(.7, -.714)) / 121.));
  // the face moves more than the edge of the helmet, so the head looks round
  q += look * blob(p, vec2(163, 135), vec2(98, 78));
  q = turn(q, vec2(160, 200), head * (1. - smoothstep(172., 212., p.y)));
  q = turn(q, vec2(78, 238), armL * smoothstep(80., 40., p.x) * smoothstep(186., 204., p.y) * smoothstep(284., 262., p.y));
  q = turn(q, vec2(195, 222), armR * smoothstep(0., .5, blob(p, vec2(240, 228), vec2(44, 40))));
  q = turn(q, vec2(95, 352), footL * smoothstep(0., .5, blob(p, vec2(48, 378), vec2(62, 40))));
  q = turn(q, vec2(205, 350), footR * smoothstep(0., .5, blob(p, vec2(203, 382), vec2(40, 42))));
  // the tail swings like a wave: the tip follows a little later
  float t = clamp((p.x - 232.) / 265., 0., 1.) * smoothstep(235., 292., p.y);
  q = turn(q, vec2(232, 375), tail * t * sin(time * 2.1 - t * 1.6));
  gl_Position = vec4((q + ${PAD}.) / vec2(${W + PAD * 2}, ${H + PAD * 2}) * vec2(2, -2) + vec2(-1, 1), 0, 1);
}`
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 at; out vec4 color; uniform sampler2D art; uniform float shut, mouth;
vec2 gx, gy;
vec4 pic(vec2 q) { return textureGrad(art, q / vec2(${W}, ${H}), gx, gy); }
// the color of the fur in a spot: taken from the fur left and right of it
vec4 fur(float a, float b, vec2 q) { return mix(pic(vec2(a, q.y)), pic(vec2(b, q.y)), clamp((q.x - a) / (b - a), 0., 1.)); }
// blinking: an upper and a lower lid of fur close over the eye, and a dark line is left. c: middle, r: size, lean: how much it leans over
vec4 eye(vec4 now, vec2 q, vec2 c, vec2 r, float lean, vec4 skin) {
  vec2 d = q - c; d.x += d.y * lean;
  float within = smoothstep(1., .88, length(d / (r + 3.2)));
  if (within == 0. || shut == 0.) return now;
  float bow = mix(-7., 3.5, smoothstep(.45, 1., shut)) * (1. - d.x * d.x / r.x / r.x), lid = mix(-r.y + 2., 3., shut) + bow, low = mix(r.y + 4., 5. + bow, shut);
  vec4 ball = mix(now, vec4(.14, .12, .11, 1), max(smoothstep(2.2, 1., abs(d.y - lid)), smoothstep(.75, 1., shut)));
  float seen = smoothstep(lid - 1.2, lid - .2, d.y) * smoothstep(low + 1.2, low + .2, d.y) * mix(1., smoothstep(r.x + .5, r.x - 1.5, abs(d.x)), shut);
  return mix(now, mix(skin, ball, seen), within);
}
void main() {
  gx = dFdx(at) / vec2(${W}, ${H}); gy = dFdy(at) / vec2(${W}, ${H});
  vec2 q = at; color = pic(q);
  color = eye(color, q, vec2(99.5, 126), vec2(8.8, 15), .42, pic(vec2(114, q.y)));
  color = eye(color, q, vec2(187.5, 126.8), vec2(16.6, 15.6), -.12, fur(167., 208., q));
  // the mouth: everything below the upper lip is pushed up, and fur fills what's left
  float x = q.x - 131., lip = 151. + 6.5 * x * x / 290.;
  if (mouth < .995 && abs(x) < 20. && q.y > lip && q.y < 188.) {
    float from = lip + (q.y - lip) / mouth, end = 187. - 6. * (1. - mouth) * x * x / 72., wide = 17. - 8.5 * (from - 156.) / 31.;
    vec4 skin = fur(111., 151., vec2(q.x, clamp(q.y, 161., 186.)));
    vec4 inside = mix(pic(vec2(q.x, min(from, 186.))), vec4(.4, .19, .19, 1), smoothstep(2.4, 1.2, (end - from) * mouth) * smoothstep(1., .9, mouth));
    color = mix(skin, inside, smoothstep(-.6, .4, (end - from) * mouth) * smoothstep(-.8, .8, wide + 1.2 - abs(x)));
  }
}`

// just the picture, with the same room around it as the moving one
const still = <img src={picture} alt="" draggable={false} style={{ width: '100%', padding: `${(PAD / (W + PAD * 2)) * 100}%` }} />

// The same movements as a small looping picture, for phones, tablets and slow devices. It's a file of its own (public/astronaut-loop.webp)
// that is only fetched when the binder is already there. Until then, or when it can't be fetched, it's the picture that doesn't move
const LOOP_FILE = 'astronaut-loop.webp'
let fetched = false
function Loop() {
  const [there, setThere] = useState(fetched)
  useEffect(() => {
    if (fetched) return
    const img = new Image()
    const later = setTimeout(() => { img.onload = () => { fetched = true; setThere(true) }; img.src = LOOP_FILE }, 1500)
    return () => { clearTimeout(later); img.onload = null }
  }, [])
  return there ? <img src={LOOP_FILE} alt="" draggable={false} style={{ width: '100%' }} /> : still
}

export function Astronaut() {
  // phones and tablets: the same movement as a ready-made loop
  const [small] = useState(() => innerWidth < 1024)
  const ref = useRef<HTMLCanvasElement>(null), [flat, setFlat] = useState(false), [ready, setReady] = useState(false)
  useEffect(() => {
    if (small || slow()) return
    // only when the binder is there: the graphics card does one thing at a time, and the page would be stuck until it's free
    const reel = ref.current!, img = new Image()
    let later = 0, look3d: WebGL2RenderingContext | null = null
    const make = () => {
      const canvas = document.createElement('canvas'), gl = look3d = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: true })
      if (!gl) return setFlat(true)
      const program = gl.createProgram()!
      for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
        const s = gl.createShader(type)!
        gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(program, s)
      }
      gl.linkProgram(program)
      // making the program takes over a second. The browser does that in the background, as long as nobody asks for the result too early: that would block the whole page
      const done = gl.getExtension('KHR_parallel_shader_compile')
          const wait = () => { if (done && !gl.isContextLost() && !gl.getProgramParameter(program, done.COMPLETION_STATUS_KHR)) later = window.setTimeout(wait, 60); else begin() }
      later = window.setTimeout(wait, 60)
      const begin = () => {
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return setFlat(true)
        gl.useProgram(program)
        const points: number[] = []
        for (let y = 0; y < H; y += NET) for (let x = 0; x < W; x += NET) {
          const r = Math.min(x + NET, W), b = Math.min(y + NET, H)
          points.push(x, y, r, y, x, b, r, y, r, b, x, b)
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW)
        const p = gl.getAttribLocation(program, 'p')
        gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0)
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

        const places: Record<string, WebGLUniformLocation | null> = {}
        const put = (name: string, v: number) => gl.uniform1f(places[name] ??= gl.getUniformLocation(program, name), v)
        const look = gl.getUniformLocation(program, 'look'), { sin, max, min } = Math
        // every movement fits a whole number of times into the sequence, so the end runs into the start
        const wave = (t: number, times: number, shift = 0) => sin((t / LOOP) * times * Math.PI * 2 + shift)
        const draw = (t: number) => {
          // it panics a bit: arms and feet flap, quick looks left and right. Between two fits (p goes to 0.25) it catches its breath
          const fit = t / 2.3, p = 0.25 + 0.75 * (fit < 1 ? min(1, sin(fit * Math.PI) * 1.8) : 0), dart = Math.tanh(wave(t, 2) * 4 + wave(t, 1) * 2), shake = wave(t, 12) * p
          gl.clear(gl.COLOR_BUFFER_BIT)
          gl.uniform2f(look, dart * (4 + 6 * p) + shake * 0.8, wave(t, 1) * (3 * p + 2))
          put('time', ((t / LOOP) * Math.PI * 2) / 2.1)
          put('head', dart * 0.05 * p + shake * 0.012)
          put('earL', -0.05 * p + wave(t, 8) * 0.08 * p)
          put('earR', 0.05 * p + wave(t, 8, 1.5) * 0.08 * p)
          put('armL', 0.35 * p + wave(t, 7) * 0.42 * p)
          put('armR', -0.12 * p + wave(t, 7, 2.2) * 0.2 * p)
          put('footL', wave(t, 6) * 0.24 * p)
          put('footR', wave(t, 6, 3) * 0.24 * p)
          put('tail', 0.12 + 0.1 * p)
          put('breath', wave(t, 3) * 0.025)
          const b = t - 0.2
          put('shut', max(0, min(1, b / 0.1, (0.34 - b) / 0.14)))
          // "aaaah": wide open during a fit, small and trembling in between
          put('mouth', 1 - (1 - p) * 0.75 - p * (0.1 + wave(t, 9) * 0.09))
          gl.drawArrays(gl.TRIANGLES, 0, points.length / 2)
        }

        img.onload = () => {
          // big enough to be sharp, small enough for the memory
          const size = 0.8, w = canvas.width = Math.round((W + PAD * 2) * size), h = canvas.height = Math.round((H + PAD * 2) * size)
          gl.viewport(0, 0, canvas.width, canvas.height)
          gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
          gl.generateMipmap(gl.TEXTURE_2D)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
          const page = reel.getContext('2d')!, all = COLS * ROWS
          page.filter = 'blur(1px)' // the window glass, see .stars in binder.css. Part of the stills, so it costs nothing while it moves
          reel.width = w * COLS; reel.height = h * ROWS
          // two stills at a time, so the site stays smooth while they are made
          let n = 0
          const next = () => {
            if (slow()) { gl.getExtension('WEBGL_lose_context')?.loseContext(); return setFlat(true) }
            for (let k = 0; k < 2 && n < all; k++, n++) { draw((n / all) * LOOP); page.drawImage(canvas, (n % COLS) * w, Math.floor(n / COLS) * h) }
            if (n < all) later = window.setTimeout(next, 24)
            else { gl.getExtension('WEBGL_lose_context')?.loseContext(); setReady(true) }
          }
          later = window.setTimeout(next, 600)
        }
        img.src = picture
      }
    }
    later = window.setTimeout(make, 2500)
    return () => { img.onload = null; clearTimeout(later); look3d?.getExtension('WEBGL_lose_context')?.loseContext() }
  }, [])
  if (small || slow()) return <Loop />
  // no 3D graphics on this device, or not ready yet: just the picture
  return flat ? still : <>{!ready && still}<div className={`reel ${ready ? 'on' : ''}`} style={ready ? undefined : { display: 'none' }}><div><canvas ref={ref} /></div></div></>
}

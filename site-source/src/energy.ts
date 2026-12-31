import { LEAN } from './settings'
import * as THREE from 'three'

type V = THREE.Vector3
type Kind = { mesh: THREE.Mesh; geo: THREE.InstancedBufferGeometry; data: Record<'iA' | 'iB' | 'iR' | 'iC' | 'iK', THREE.InstancedBufferAttribute>; n: number; max: number }
type Bolt = { a: V; b: V; lines: V[][]; color: THREE.Color; born: number; next: number; life: number; size: number }
// hot: a glowing bit of metal, cold: a blue one, dust: in the air, blur: dust too close to the camera to be sharp
type Spark = { p: V; v: V; kind: 'hot' | 'cold' | 'dust' | 'blur'; born: number; life: number; size: number; seed: number; done?: boolean }

const tint = (c: string) => new THREE.Color(c).convertLinearToSRGB() // the shader adds up screen colors
const COLORS = ['#6fa8ff', '#4f8dff', '#8a6bff', '#9fd0ff'].map(tint), BLUE = tint('#2f9bff'), PALE = tint('#bfe6ff'), SUN = tint('#fff0b8'), AMBER = tint('#ffbe26'), DEEP = tint('#e88a12'), HOT = tint('#fff6e0'), GOLD = tint('#ffbf5a'), EMBER = tint('#e0440c')
const BOOM = 320, HOLD = 450 // ms: first the light swells behind the cover, then it blasts out; from HOLD on the white fades
const rand = (a: number, b: number) => a + Math.random() * (b - a), v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), heat = new THREE.Color()

// one shape for everything: a glowing stick from a to b with its own thickness at both ends (a = b: a round light)
// it's thicker when it's closer to u, like a real thing
const VERT = `
attribute vec3 iA, iB; attribute vec2 iR, iK; attribute vec4 iC;
uniform vec2 size;
varying vec2 vP, vD, vR, vK; varying vec4 vC;
void main() {
  vec4 a = projectionMatrix * modelViewMatrix * vec4(iA, 1.), b = projectionMatrix * modelViewMatrix * vec4(iB, 1.);
  if (min(a.w, b.w) < 60.) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec2 sa = a.xy / a.w * .5 * size, sb = b.xy / b.w * .5 * size, d = sb - sa;
  float k = projectionMatrix[1][1] * .5 * size.y * length(modelMatrix[0].xyz), l = length(d), e = step(0., position.x);
  vec2 r = iR * k / vec2(a.w, b.w), t = l > .01 ? d / l : vec2(1., 0.);
  float m = max(r.x, r.y);
  vec2 p = mix(sa, sb, e) + t * position.x * m + vec2(-t.y, t.x) * position.y * m;
  vP = p - sa; vD = d; vR = r; vK = iK; vC = iC;
  gl_Position = vec4(p / (.5 * size), mix(a.z / a.w, b.z / b.w, e), 1.);
}`
const FRAG = `
uniform float shade, soft;
varying vec2 vP, vD, vR, vK; varying vec4 vC;
void main() {
  float h = clamp(dot(vP, vD) / max(dot(vD, vD), .001), 0., 1.), q = length(vP - vD * h) / max(mix(vR.x, vR.y, h), 1.05);
  if (q >= 1.) discard;
  float f = 1. - q, o = vC.a * pow(mix(1., vK.y, h), 1.6), hot = max(vK.x, 0.);
  if (vK.x < 0.) o *= smoothstep(0., .4, h); // rays fade in, so u don't see where they start
  if (vK.x > 1.5) { float d = smoothstep(1., .8, q) * (.65 + .35 * q * q); gl_FragColor = vec4(vC.rgb * d * o, 0.); return; } // out of focus: an even disc
  if (soft > .5) { // light gets weaker like real light: fast at first, then slowly. The noise keeps it free of stripes
    float g = (1. - q * q) * (1. - q * q) / (1. + 7. * q * q), n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5;
    gl_FragColor = vec4(max(vec3(0.), vC.rgb * g * o + step(.002, g * o) * n / 1600.), 0.); return;
  }
  vec3 c = vC.rgb * (pow(f, 3.) * 1.1 + smoothstep(.34, .1, q) * hot) + vec3(1.) * smoothstep(.2, .07, q) * hot;
  gl_FragColor = vec4(c * o, pow(f, 2.) * shade * o);
}`

// light, lightning and sparks in the same 3D space as the binder. body: the binder, lid and base: its covers, they hide what's behind them
export function energy(canvas: HTMLCanvasElement, camera: THREE.PerspectiveCamera, body: THREE.Object3D, lid: THREE.Mesh, base: THREE.Mesh, light: (power: number) => void) {
  const gl = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' })
  gl.autoClear = false
  gl.outputColorSpace = THREE.LinearSRGBColorSpace // the colors are added up on the screen as they are
  let ratio = 1
  const full = new THREE.Vector2(1, 1), size = new THREE.Vector2(1, 1), front = new THREE.Scene(), glow = new THREE.Scene()

  const kind = (max: number, scene: THREE.Scene, shade: number, blendEquation: THREE.BlendingEquation): Kind => {
    const geo = new THREE.InstancedBufferGeometry(), data = {} as Kind['data']
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3))
    geo.setIndex([0, 1, 2, 0, 2, 3])
    for (const [name, n] of [['iA', 3], ['iB', 3], ['iR', 2], ['iC', 4], ['iK', 2]] as const) { data[name] = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, data[name]) }
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { size: { value: size }, shade: { value: shade }, soft: { value: scene === glow ? 1 : 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }))
    mesh.frustumCulled = false
    mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false
    scene.add(mesh)
    return { mesh, geo, data, n: 0, max }
  }
  // sticks take the brightest value, so the joints of a bolt don't show; soft light adds up
  const sticks = kind(5000, front, 0.55, THREE.MaxEquation), lights = kind(700, glow, 0, THREE.AddEquation)
  const put = (k: Kind, a: V, b: V, ra: number, rb: number, c: THREE.Color, alpha: number, hot = 0, end = 1) => {
    if (k.n >= k.max || alpha <= 0.004) return
    const i = k.n++, d = k.data
    d.iA.setXYZ(i, a.x, a.y, a.z); d.iB.setXYZ(i, b.x, b.y, b.z); d.iR.setXY(i, ra, rb); d.iC.setXYZW(i, c.r, c.g, c.b, alpha); d.iK.setXY(i, hot, end)
  }

  // the covers aren't drawn here, they only hide. For the soft light the closed cover hides everything behind its outline
  const ghost = (of: THREE.Mesh, scene: THREE.Scene, flat: boolean) => {
    const m = new THREE.Mesh(of.geometry, flat
      ? new THREE.ShaderMaterial({ vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = -.999 * gl_Position.w; }', fragmentShader: 'void main() { gl_FragColor = vec4(0.); }', colorWrite: false })
      : new THREE.MeshBasicMaterial({ colorWrite: false }))
    m.frustumCulled = false
    m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false
    m.renderOrder = -1
    scene.add(m)
    // the more the front cover is open, the flatter it counts here: standing up from the spine it would cut the light in half
    const back = new THREE.Matrix4()
    return () => { m.geometry = of.geometry; m.matrixWorld.copy(of.matrixWorld); if (of === lid) m.matrixWorld.multiplyMatrices(lid.parent!.matrixWorld, back.makeRotationY(-LEAN * Math.min(1, (Math.PI - lid.parent!.rotation.y) / (Math.PI - LEAN)))).multiply(lid.matrix); return m }
  }
  const hides = [ghost(lid, front, false), ghost(base, front, false)], mask = ghost(lid, glow, true)

  // solid light that fills the inside, so nothing in there shows until it fades. The cover still hides it
  // its left side stands up like the cover does
  const inside = new THREE.PlaneGeometry(1, 1, 2, 1)
  for (const i of [0, 3]) inside.attributes.position.setZ(i, 1)
  const fill = new THREE.Mesh(inside, new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float power; varying vec2 at; void main() { vec2 e = min(at, 1. - at); float o = power * smoothstep(0., .012, e.x) * smoothstep(0., .012, e.y); vec2 m = at - .5; gl_FragColor = vec4(mix(vec3(1., .995, .96), vec3(1., .9, .6), smoothstep(.1, .6, length(m))) * o, o); }',
    uniforms: { power: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }))
  fill.frustumCulled = fill.matrixAutoUpdate = fill.matrixWorldAutoUpdate = false
  fill.renderOrder = -0.5
  front.add(fill)
  // and the blinding light over the whole screen: full before the cover is halfway, so before u look inside
  const blind = document.createElement('div')
  blind.className = 'blind'
  document.body.append(blind)
  const fade = (t: number, ms: number) => Math.max(0, 1 - Math.max(0, t - HOLD) / ms)
  const white = (t: number) => (t < 130 ? 0 : t < 290 ? ((t - 130) / 160) ** 2 : fade(t, 620) ** 3.4) // like a camera that gets used to the light: fast at first, then slowly

  let U = 800, wide = 500, half = false, frame = 0, last = 0
  let bolts: Bolt[] = [], sparks: Spark[] = [], seam: { p: V; n: V }[] = [], power = 0, want = 0, nextArc = 0, opened = 0, waves = 0
  const core = v3()
  // any spot inside the open binder, and the way out from there: away from the middle and toward u
  const spot = () => v3(rand(half ? 0.03 : -0.97, 0.97) * wide, rand(-0.47, 0.47) * U, 26)
  const out = (p: V, side: number, up: number) => p.clone().sub(core).setZ(0).normalize().add(v3(rand(-0.6, 0.6), rand(-0.6, 0.6), 0)).multiplyScalar(side).setZ(up)

  // a crooked line in space
  const jag = (a: V, b: V, off: number, deep: number): V[] => {
    if (!deep) return [a, b]
    const m = a.clone().add(b).multiplyScalar(0.5).add(v3(rand(-off, off), rand(-off, off), rand(-off, off)))
    return [...jag(a, m, off * 0.52, deep - 1), ...jag(m, b, off * 0.52, deep - 1).slice(1)]
  }
  const shape = (o: Bolt, branches: number, deep: number) => {
    const l = o.a.distanceTo(o.b), main = jag(o.a, o.b, l * 0.11, deep), way = o.b.clone().sub(o.a)
    o.lines = [main]
    for (let i = 0; i < branches; i++) {
      const p = main[Math.floor(main.length * rand(0.2, 0.75))]
      o.lines.push(jag(p, p.clone().addScaledVector(way, rand(0.18, 0.4)).add(v3(rand(-1, 1), rand(-1, 1), rand(-0.6, 0.6)).multiplyScalar(l * 0.22)), l * 0.05, deep - 1))
    }
  }
  const bolt = (a: V, b: V, size: number, life: number, now: number, branches = 3, deep = 5) => { const o: Bolt = { a, b, lines: [], color: COLORS[Math.floor(Math.random() * 4)], born: now, next: now + 55, life, size }; shape(o, branches, deep); bolts.push(o) }
  const spark = (p: V, v: V, life: number, size: number, now: number, kind: Spark['kind'] = 'hot', done = false) => sparks.push({ p, v, kind, done, born: now, life: life * rand(0.45, 1.4), size, seed: rand(0, 6.3) })

  const draw = (now: number) => {
    frame = 0
    const dt = Math.min(0.05, (now - (last || now)) / 1000)
    last = now
    sticks.n = lights.n = 0
    power += (want - power) * Math.min(1, dt * (want ? 14 : 7))
    if (!want && power < 0.01) power = 0
    let dim = 0.3 * power, shine = 0

    // zipper: light and arcs out of the part that's open
    if (power && seam.length > 1) {
      // the whole gap shines as one: soft round lights so close together that they melt into an even glow, wide and weak, and narrow and bright
      const near = U * 0.022, flick = 0.88 + 0.12 * Math.sin(now / 55) * Math.sin(now / 130)
      seam.forEach(({ p, n }, i) => {
        if (!i) return
        const was = seam[i - 1], long = was.p.distanceTo(p), parts = Math.max(1, Math.ceil(long / near)), share = long / parts / near
        for (let k = 0; k < parts; k++) {
          const u = (k + 0.5) / parts, q = was.p.clone().lerp(p, u), way = was.n.clone().lerp(n, u)
          put(lights, q.clone().addScaledVector(way, U * 0.03), q.clone().addScaledVector(way, U * 0.03), U * 0.3, U * 0.3, DEEP, 0.02 * power * flick * share)
          put(lights, q, q, U * 0.13, U * 0.13, AMBER, 0.05 * power * flick * share)
        }
        put(sticks, was.p, p, U * 0.012, U * 0.012, SUN, power, 0.9)
      })
      if (want && now > nextArc) {
        const { p, n } = seam[Math.floor(Math.random() * seam.length)]
        bolt(p, p.clone().addScaledVector(n, U * rand(0.06, 0.2)).add(v3(0, rand(-0.08, 0.08) * U, rand(-0.02, 0.15) * U)), U * 0.01, rand(80, 170), now, 2, 5)
        nextArc = now + 26
      }
      const tip = seam[seam.length - 1].p
      put(lights, tip, tip, U * 0.11, U * 0.11, SUN, power)
    }

    if (opened) {
      const t = now - opened, k = Math.min(1, t / BOOM), after = Math.max(0, t - BOOM)
      // the light swells inside, jumps at the blast, then dies down
      shine = t < BOOM ? 0.55 * k * k : 0.8 * Math.exp(-after / 240) + 0.45 * Math.exp(-after / 850)
      const w = white(t)
      blind.style.display = w ? 'block' : 'none'
      blind.style.opacity = `${w}`
      dim = Math.max(dim, t < BOOM ? 0.55 * k : 0.55 * Math.max(0, 1 - after / 1500))
      const both = t > 380 && !half // the cover is open: the left side is full of light too
      fill.visible = t < HOLD + 620
      fill.material.uniforms.power.value = fade(t, 620) ** 1.6
      fill.matrixWorld.copy(body.matrixWorld).multiply(new THREE.Matrix4().compose(v3(both ? 0 : wide / 2 - 10, 0, 6), new THREE.Quaternion(), v3(both ? wide * 2 + 64 : wide + 44, U, both ? Math.tan(LEAN) * wide : 0.001)))
      // the whole surface glows, not one spot
      for (let x = both ? -1 : 0; x < 1; x++) for (let y = -1; y <= 1; y++) {
        const p = v3((x + 0.5) * wide, y * U * 0.33, 40)
        put(lights, p, p, U * 0.95, U * 0.95, y ? AMBER : SUN, 0.42 * shine)
      }
      // a wide weak glow around everything, like light in a lens
      const mid = v3(both ? 0 : wide / 2, 0, 40)
      put(lights, mid, mid, U * 1.9, U * 1.9, DEEP, 0.34 * shine)
      // light pours out past the edge in wide soft beams that melt into each other, long and short, never the same brightness
      for (let i = 0; i < 30; i++) {
        const r1 = (i * 0.6180) % 1, r2 = (i * 0.7549) % 1, r3 = (i * 0.5698) % 1
        const a = i * 2.399 + Math.sin(now / 1400 + i) * 0.05, c = Math.cos(a), s = Math.sin(a), reach = 1 / Math.max(Math.abs(c), Math.abs(s)), x0 = both ? 0 : wide / 2
        const p = v3(x0 + c * reach * wide * (both ? 0.8 : 0.4), s * reach * U * 0.38, 30), far = U * (0.3 + 0.95 * r1 * r1) * (0.4 + 0.9 * Math.min(1, t / (BOOM + 160)))
        const breath = 0.6 + 0.4 * Math.sin(now / (240 + 260 * r2) + i * 2) * Math.sin(now / 410 + i)
        put(lights, p, p.clone().add(v3(c * far, s * far, far * 0.5)), U * 0.1, U * (0.24 + 0.2 * r3), i % 4 ? (i % 4 === 3 ? DEEP : AMBER) : SUN, 0.34 * shine * breath, -1, 0)
      }
      // before the blast it already crackles out of the gap at the side
      if (t < BOOM && now > nextArc) { const y = rand(-0.4, 0.4) * U; bolt(v3(wide * 0.7, y, 20), v3(wide * rand(1.1, 1.5), y + rand(-0.15, 0.15) * U, rand(20, 160)), U * 0.011, 110, now, 2, 6); nextArc = now + 42 }
      // the blast: hot sparks fly out of the binder, slow down in the air and fall, with a few thin bolts. The dust in the air lights up
      for (const [at, bits, n] of [[20, 190, 5], [110, 90, 4], [230, 0, 3], [360, 0, 2]].slice(waves)) {
        if (t < BOOM + at) break
        for (let i = 0; i < (half ? bits * 0.5 : bits); i++) { // fewer on a phone
          // most are small and slow, a few are big and fast
          const p = spot(), fast = 0.25 + 2.6 * Math.random() ** 2.6, v = out(p, U * fast, U * rand(0.1, 1.6))
          v.y += U * rand(0, 0.7)
          spark(p, v, 1100, U * (0.0011 + 0.0034 * Math.random() ** 3), now, Math.random() < 0.72 ? 'hot' : 'cold')
        }
        for (let i = 0; i < n; i++) { const p = spot(); bolt(p, p.clone().add(out(p, U * rand(0.4, 0.75), U * rand(0.2, 0.9))), U * 0.0095, rand(170, 300), now, 4, 7) }
        if (!waves) {
          const air = () => v3((half ? 0.5 + rand(-0.7, 0.7) : rand(-1.35, 1.35)) * wide, rand(-0.65, 0.65) * U, rand(0.05, 0.8) * U)
          for (let i = 0; i < (half ? 70 : 170); i++) { const p = air(); spark(p, out(p, U * rand(0.05, 0.4), U * rand(0, 0.15)), 2900, U * (0.0009 + 0.0019 * Math.random() ** 2), now, 'dust') }
          for (let i = 0; i < (half ? 7 : 15); i++) { const p = air(); p.z = rand(0.5, 1) * U; spark(p, out(p, U * rand(0.03, 0.2), 0), 2300, U * rand(0.008, 0.022), now, 'blur') }
        }
        waves++
      }
      if (after > 3000) opened = 0
    } else fill.visible = false

    bolts = bolts.filter(o => now - o.born < o.life)
    for (const o of bolts) {
      if (now > o.next) { shape(o, o.lines.length - 1, Math.round(Math.log2(o.lines[0].length - 1))); o.next = now + 55 }
      const age = now - o.born, grow = Math.min(1, age / 85), alpha = Math.min(1, (1 - age / o.life) * 1.8) * rand(0.75, 1)
      o.lines.forEach((l, b) => { const n = (l.length - 1) * (b ? Math.max(0, grow * 2 - 1) : grow); for (let i = 0; i < n; i++) { const thin = o.size * (b ? 0.4 : 1) * (1 - (0.55 * i) / l.length); put(sticks, l[i], l[i + 1], thin * 5, thin * 5, o.color, alpha * (b ? 0.2 : 0.45)); put(sticks, l[i], l[i + 1], thin, thin, o.color, alpha * (b ? 0.6 : 1), 1) } })
    }

    sparks = sparks.filter(s => now - s.born < s.life)
    for (const s of sparks) {
      const k = (now - s.born) / s.life, air = s.kind === 'dust' || s.kind === 'blur'
      // the air slows small ones down more, and carries the dust around
      s.v.multiplyScalar(Math.exp(-(air ? 3.2 : 2.6 - Math.min(1.2, (s.size / U) * 300)) * dt))
      const drift = air ? 0.05 : 0.35, w = now / 700 + s.seed
      s.v.x += U * drift * dt * Math.sin(w + (s.p.y / U) * 7); s.v.z += U * drift * dt * Math.cos(w * 0.8 + (s.p.x / U) * 6)
      s.v.y -= U * (air ? 0.012 : 1.05) * dt
      s.p.addScaledVector(s.v, dt)
      if (air) {
        // only bright as long as the light is on it
        const o = Math.min(1, k * 12) * (1 - k) ** 1.3 * (0.3 + Math.min(1, shine * 1.4)) * (0.65 + 0.35 * Math.sin(now / 260 + s.seed * 9))
        if (s.kind === 'dust') { put(sticks, s.p, s.p, s.size * 3, s.size * 3, SUN, o * 0.5); put(sticks, s.p, s.p, s.size * 1.3, s.size * 1.3, SUN, o, 0.6) }
        else put(sticks, s.p, s.p, s.size, s.size, s.seed > 4 ? SUN : DEEP, o * 0.2, 2)
        continue
      }
      // white when it's hot, then gold, orange and dark red while it cools down. The cold ones are blue
      if (s.kind === 'cold') heat.lerpColors(PALE, BLUE, Math.min(1, k * 1.4))
      else if (k < 0.45) heat.lerpColors(HOT, GOLD, k / 0.45)
      else heat.lerpColors(GOLD, EMBER, (k - 0.45) / 0.55)
      const o = Math.min(1, (1 - k) * 1.9) * (k > 0.55 ? 0.7 + 0.3 * Math.sin(now / 24 + s.seed * 50) : 1), hot = Math.max(0, 1 - k * 1.5)
      // a camera sees a fast spark as a line
      const tail = s.p.clone().addScaledVector(s.v, -0.026)
      put(sticks, tail, s.p, s.size * 2, s.size * 6, heat, o * 0.3)
      put(sticks, tail, s.p, s.size * 0.5, s.size * 1.5, heat, o, hot)
      // some burst into smaller ones at the end
      if (!s.done && k > 0.5) { s.done = true; if (s.kind === 'hot' && s.size > U * 0.0017 && Math.random() < 0.4) for (let i = 0; i < 5; i++) spark(s.p.clone(), s.v.clone().multiplyScalar(0.5).add(v3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(U * 0.32)), 300, s.size * 0.6, now, 'hot', true) }
    }

    light(Math.max(shine, power * 0.25))
    for (const k of [sticks, lights]) {
      k.mesh.matrixWorld.copy(body.matrixWorld)
      k.geo.instanceCount = k.n
      for (const [name, a] of Object.entries(k.data)) { a.clearUpdateRanges(); a.addUpdateRange(0, k.n * a.itemSize); a.needsUpdate = !!name }
    }
    hides.forEach(h => h())
    hides[0]().matrixWorld.scale(v3(0.98, 1, 1)) // the light wraps a little around the cover's edge, so no card shows next to it
    // the cover hides the soft light only as long as u look at its front
    const m = mask(), n = v3(0, 0, -1).transformDirection(m.matrixWorld)
    m.visible = n.dot(camera.position.clone().sub(v3().setFromMatrixPosition(m.matrixWorld))) > 0
    gl.setClearColor('#070301', dim) // everything else gets darker, so the light looks brighter
    gl.clear()
    gl.render(front, camera)
    gl.clearDepth()
    gl.render(glow, camera)

    if (power || want || opened || bolts.length || sparks.length) wake()
    else { last = 0; light(0); canvas.style.display = 'none' }
  }
  const wake = () => { if (!frame) { canvas.style.display = 'block'; frame = requestAnimationFrame(draw) } }
  // made in the background, then drawn once, so everything is ready before it's needed
  let gone = false
  const ready = Promise.all([gl.compileAsync(front, camera), gl.compileAsync(glow, camera)]).then(() => { if (!gone && !frame) draw(performance.now()) })

  return {
    ready,
    // high and page: size of the binder; narrow: the opened cover on the left is outside the screen
    size(w: number, h: number, high: number, page: number, narrow: boolean) { if (full.x !== w || full.y !== h) { full.set(w, h); size.copy(full).multiplyScalar(ratio); gl.setSize(w, h); gl.setViewport(0, 0, size.x, size.y) } U = high; wide = page; half = narrow; core.set(page / 2, 0, 26) },
    // draws every kind of light once, in a single dot nobody sees: the first time is slow, and else that would be while the binder opens
    warm() {
      if (frame) return
      sticks.n = lights.n = 0
      for (const k of [sticks, lights]) { put(k, core, core, 1, 1, PALE, 0.01); k.geo.instanceCount = 1; Object.values(k.data).forEach(a => { a.needsUpdate = true }) }
      hides.forEach(h => h()); mask().visible = fill.visible = true
      gl.setScissorTest(true); gl.setScissor(0, 0, 1, 1)
      gl.render(front, camera); gl.render(glow, camera)
      gl.setClearColor('#000', 0); gl.clear()
      gl.setScissorTest(false); fill.visible = false
    },
    // the open part of the zipper with the way out of the binder; the slider is the last point. moved: how far it went
    leak(points: { p: V; n: V }[], moved: number) {
      seam = points
      want = 1
      const { p, n } = points[points.length - 1], now = performance.now()
      for (let i = Math.min(8, Math.ceil(moved * 240)); i > 0 && moved; i--) spark(p.clone(), n.clone().multiplyScalar(U * rand(-0.15, 0.9)).add(v3(rand(-0.2, 0.2) * U, rand(-0.1, 0.8) * U, rand(0, 0.9) * U)), 420, U * rand(0.0014, 0.0034), now)
      wake()
    },
    // the binder just moved: draw now, else the light is one frame behind and the cards peek out next to it
    sync() { if (frame && opened) { cancelAnimationFrame(frame); draw(performance.now()) } },
    // a slow phone draws it with less dots, it's soft light anyway
    detail(k: number) { if (k !== ratio) { ratio = k; size.copy(full).multiplyScalar(k); gl.setViewport(0, 0, size.x, size.y) } },
    dark() { want = 0; if (power) wake() },
    burst() { want = 0; opened = performance.now(); waves = 0; wake() },
    stop() { gone = true; blind.remove(); cancelAnimationFrame(frame); gl.dispose(); gl.forceContextLoss() },
  }
}

import * as THREE from 'three'

type V = THREE.Vector3
type Kind = { mesh: THREE.Mesh; geo: THREE.InstancedBufferGeometry; data: Record<'iA' | 'iB' | 'iR' | 'iC' | 'iK', THREE.InstancedBufferAttribute>; n: number; max: number }
type Bolt = { a: V; b: V; lines: V[][]; color: THREE.Color; born: number; next: number; life: number; size: number }
type Spark = { p: V; v: V; color: THREE.Color; born: number; life: number; size: number }

const tint = (c: string) => new THREE.Color(c).convertLinearToSRGB() // the shader adds up screen colors
const COLORS = ['#ffc21a', '#1ab8ff', '#8a4dff', '#5fd6ff'].map(tint), BLUE = tint('#2f9bff'), VIOLET = tint('#7a3dff'), PALE = tint('#bfe6ff'), GOLD = tint('#ffd66b')
const BOOM = 320, HOLD = 450 // ms: first the light swells behind the cover, then it blasts out; from HOLD on the white fades
const rand = (a: number, b: number) => a + Math.random() * (b - a), v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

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
uniform float shade;
varying vec2 vP, vD, vR, vK; varying vec4 vC;
void main() {
  float h = clamp(dot(vP, vD) / max(dot(vD, vD), .001), 0., 1.), q = length(vP - vD * h) / max(mix(vR.x, vR.y, h), .7);
  if (q >= 1.) discard;
  float f = 1. - q, o = vC.a * mix(1., vK.y, h), hot = max(vK.x, 0.);
  if (vK.x < 0.) o *= smoothstep(0., .4, h); // rays fade in, so u don't see where they start
  vec3 c = vC.rgb * (pow(f, 3.) * 1.1 + smoothstep(.34, .1, q) * hot) + vec3(1.) * smoothstep(.2, .07, q) * hot;
  gl_FragColor = vec4(c * o, pow(f, 2.) * shade * o);
}`

// light, lightning and sparks in the same 3D space as the binder. body: the binder, lid and base: its covers, they hide what's behind them
export function energy(canvas: HTMLCanvasElement, camera: THREE.PerspectiveCamera, body: THREE.Object3D, lid: THREE.Mesh, base: THREE.Mesh, light: (power: number) => void) {
  const gl = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' })
  gl.autoClear = false
  gl.outputColorSpace = THREE.LinearSRGBColorSpace // the colors are added up on the screen as they are
  const size = new THREE.Vector2(1, 1), front = new THREE.Scene(), glow = new THREE.Scene()

  const kind = (max: number, scene: THREE.Scene, shade: number, blendEquation: THREE.BlendingEquation): Kind => {
    const geo = new THREE.InstancedBufferGeometry(), data = {} as Kind['data']
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3))
    geo.setIndex([0, 1, 2, 0, 2, 3])
    for (const [name, n] of [['iA', 3], ['iB', 3], ['iR', 2], ['iC', 4], ['iK', 2]] as const) { data[name] = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, data[name]) }
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { size: { value: size }, shade: { value: shade } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }))
    mesh.frustumCulled = false
    mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false
    scene.add(mesh)
    return { mesh, geo, data, n: 0, max }
  }
  // sticks take the brightest value, so the joints of a bolt don't show; soft light adds up
  const sticks = kind(5000, front, 0.55, THREE.MaxEquation), lights = kind(400, glow, 0, THREE.AddEquation)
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
    return () => { m.geometry = of.geometry; m.matrixWorld.copy(of.matrixWorld); return m }
  }
  const hides = [ghost(lid, front, false), ghost(base, front, false)], mask = ghost(lid, glow, true)

  // solid light that fills the inside, so nothing in there shows until it fades. The cover still hides it
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float power; varying vec2 at; void main() { vec2 e = min(at, 1. - at); float o = power * smoothstep(0., .012, e.x) * smoothstep(0., .012, e.y); gl_FragColor = vec4(vec3(.95, .985, 1.) * o, o); }',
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
  const white = (t: number) => (t < 130 ? 0 : t < 290 ? ((t - 130) / 160) ** 2 : fade(t, 420) ** 2.5)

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
  const spark = (p: V, v: V, life: number, size: number, now: number, color = COLORS[Math.floor(Math.random() * 4)]) => sparks.push({ p, v, color, born: now, life: life * rand(0.55, 1.3), size })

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
      seam.forEach(({ p, n }, i) => {
        const wave = 0.7 + 0.3 * Math.sin(now / 55 + i * 1.7) * Math.sin(now / 130 + i), long = U * 0.3 * power * wave
        put(lights, p, p.clone().addScaledVector(n, long), U * 0.018, U * 0.09, VIOLET, 0.3 * power, 0, 0)
        put(lights, p, p.clone().addScaledVector(n, long * 0.55), U * 0.012, U * 0.05, BLUE, 0.4 * power * wave, 0, 0)
        if (i) put(sticks, seam[i - 1].p, p, U * 0.016, U * 0.016, PALE, power, 0.9)
      })
      if (want && now > nextArc) {
        const { p, n } = seam[Math.floor(Math.random() * seam.length)]
        bolt(p, p.clone().addScaledVector(n, U * rand(0.06, 0.2)).add(v3(0, rand(-0.08, 0.08) * U, rand(-0.02, 0.15) * U)), U * 0.016, rand(90, 190), now, 1, 3)
        nextArc = now + 36
      }
      const tip = seam[seam.length - 1].p
      put(lights, tip, tip, U * 0.11, U * 0.11, PALE, power)
    }

    if (opened) {
      const t = now - opened, k = Math.min(1, t / BOOM), after = Math.max(0, t - BOOM)
      // the light swells inside, jumps at the blast, then dies down
      shine = t < BOOM ? 0.55 * k * k : Math.exp(-after / 380) * 1.1
      const w = white(t)
      blind.style.display = w ? 'block' : 'none'
      blind.style.opacity = `${w}`
      dim = Math.max(dim, t < BOOM ? 0.55 * k : 0.55 * Math.max(0, 1 - after / 850))
      const both = t > 380 && !half // the cover is open: the left side is full of light too
      fill.visible = t < HOLD + 620
      fill.material.uniforms.power.value = fade(t, 620) ** 1.6
      fill.matrixWorld.copy(body.matrixWorld).multiply(new THREE.Matrix4().compose(v3(both ? 0 : wide / 2 - 10, 0, 6), new THREE.Quaternion(), v3(both ? wide * 2 + 64 : wide + 44, U, 1)))
      // the whole surface glows, not one spot
      for (let x = both ? -1 : 0; x < 1; x++) for (let y = -1; y <= 1; y++) {
        const p = v3((x + 0.5) * wide, y * U * 0.33, 40)
        put(lights, p, p, U * 0.75, U, y ? BLUE : VIOLET, 0.4 * shine)
      }
      // soft light pours out over the whole edge, in wide rays that slowly wander
      for (let i = 0; i < 26; i++) {
        const a = i * 2.399 + Math.sin(now / 900 + i) * 0.06, c = Math.cos(a), s = Math.sin(a), reach = 1 / Math.max(Math.abs(c), Math.abs(s)), x0 = both ? 0 : wide / 2
        const p = v3(x0 + c * reach * wide * (both ? 0.8 : 0.4), s * reach * U * 0.38, 30), far = U * (0.5 + 0.45 * ((i * 0.37) % 1)) * (0.4 + 0.9 * Math.min(1, t / (BOOM + 160)))
        put(lights, p, p.clone().add(v3(c * far, s * far, far * 0.5)), U * 0.05, U * (0.12 + 0.1 * ((i * 0.61) % 1)), i % 3 ? BLUE : PALE, 0.6 * shine * (0.75 + 0.25 * Math.sin(now / 160 + i * 2)), -1, 0)
      }
      // before the blast it already crackles out of the gap at the side
      if (t < BOOM && now > nextArc) { const y = rand(-0.4, 0.4) * U; bolt(v3(wide * 0.7, y, 20), v3(wide * rand(1.1, 1.5), y + rand(-0.15, 0.15) * U, rand(20, 160)), U * 0.03, 130, now, 2, 4); nextArc = now + 34 }
      // the blast: small glowing sparks fly up out of the whole binder and fall down again, with a few thin bolts
      for (const [at, bits, n] of [[110, 130, 5], [210, 60, 3], [340, 0, 2]].slice(waves)) {
        if (t < BOOM + at) break
        for (let i = 0; i < (half ? bits * 0.6 : bits); i++) { // fewer on a phone
          const p = spot(), v = out(p, U * rand(0.05, 0.75), U * rand(0.1, 1.5))
          v.y += U * rand(0.35, 1.7)
          spark(p, v, 1500, U * rand(0.005, 0.012), now, Math.random() < 0.5 ? GOLD : PALE)
        }
        for (let i = 0; i < n; i++) { const p = spot(); bolt(p, p.clone().add(out(p, U * rand(0.35, 0.65), U * rand(0.2, 0.9))), U * 0.014, rand(170, 300), now, 2, 6) }
        waves++
      }
      // one clean ring of light, it grows fast and slows down; a weak one follows
      for (const [late, power] of [[100, 1], [190, 0.4]]) {
        const p = (after - late) / 620
        if (p <= 0 || p >= 1) continue
        const d = U * (0.12 + 0.95 * (1 - (1 - p) ** 3)), o = (1 - p) ** 1.6 * power, thin = U * (0.012 + 0.03 * (1 - p))
        let was = v3(core.x + d, 0, 60)
        const parts = half ? 56 : 96
        for (let i = 1; i <= parts; i++) {
          const a = (i / parts) * Math.PI * 2, q = v3(core.x + Math.cos(a) * d, Math.sin(a) * d, 60)
          put(sticks, was, q, thin, thin, PALE, o, 0.9)
          was = q
        }
      }
      if (after > 1500) opened = 0
    } else fill.visible = false

    bolts = bolts.filter(o => now - o.born < o.life)
    for (const o of bolts) {
      if (now > o.next) { shape(o, o.lines.length - 1, Math.round(Math.log2(o.lines[0].length - 1))); o.next = now + 55 }
      const age = now - o.born, grow = Math.min(1, age / 85), alpha = Math.min(1, (1 - age / o.life) * 1.8) * rand(0.75, 1)
      o.lines.forEach((l, b) => { const n = (l.length - 1) * (b ? Math.max(0, grow * 2 - 1) : grow); for (let i = 0; i < n; i++) put(sticks, l[i], l[i + 1], o.size * (b ? 0.5 : 1), o.size * (b ? 0.5 : 1), o.color, alpha, 1) })
    }

    sparks = sparks.filter(s => now - s.born < s.life)
    const slow = Math.exp(-1.9 * dt)
    for (const s of sparks) {
      s.v.multiplyScalar(slow)
      s.v.y -= U * 0.95 * dt
      s.p.addScaledVector(s.v, dt)
      const o = Math.min(1, (1 - (now - s.born) / s.life) * 2.2) * (0.75 + 0.25 * Math.sin(now / 45 + s.size * 9e3))
      put(sticks, s.p, s.p, s.size * 2.6, s.size * 2.6, s.color, o * 0.55)
      put(sticks, s.p, s.p.clone().addScaledVector(s.v, -0.016), s.size, s.size * 0.4, s.color, o, 1, 0.2)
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
    gl.setClearColor('#03010a', dim) // everything else gets darker, so the light looks brighter
    gl.clear()
    gl.render(front, camera)
    gl.clearDepth()
    gl.render(glow, camera)

    if (power || want || opened || bolts.length || sparks.length) wake()
    else { last = 0; light(0); canvas.style.display = 'none' }
  }
  const wake = () => { if (!frame) { canvas.style.display = 'block'; frame = requestAnimationFrame(draw) } }
  gl.compile(front, camera)
  gl.compile(glow, camera)
  draw(performance.now()) // once, so everything is ready before it's needed

  return {
    // high and page: size of the binder; narrow: the opened cover on the left is outside the screen
    size(w: number, h: number, high: number, page: number, narrow: boolean) { if (size.x !== w || size.y !== h) { size.set(w, h); gl.setSize(w, h) } U = high; wide = page; half = narrow; core.set(page / 2, 0, 26) },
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
      for (let i = Math.min(8, Math.ceil(moved * 240)); i > 0 && moved; i--) spark(p.clone(), n.clone().multiplyScalar(U * rand(-0.15, 0.9)).add(v3(rand(-0.2, 0.2) * U, rand(-0.1, 0.8) * U, rand(0, 0.9) * U)), 480, U * rand(0.005, 0.01), now)
      wake()
    },
    // the binder just moved: draw now, else the light is one frame behind and the cards peek out next to it
    sync() { if (frame && opened) { cancelAnimationFrame(frame); draw(performance.now()) } },
    dark() { want = 0; if (power) wake() },
    burst() { want = 0; opened = performance.now(); waves = 0; wake() },
    stop() { blind.remove(); cancelAnimationFrame(frame); gl.dispose(); gl.forceContextLoss() },
  }
}

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { energy } from './energy'
import { sheen } from './sheen'
import { kept, load, lose, save } from './keep'
import { COVER, EDGE, FOLD_MS, LEAN, RIM, SHOW, SHUT, SPINE, TILT, TURN_MS, ZIP_MS } from './settings'
import { slow, tooSlow } from './slow'
import { createPortal } from 'react-dom'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { CSS3DObject, CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js'

// A real 3D zip binder (covers, spine, fabric walls with the zipper, page stacks). The card pages are normal web content
// placed in the same 3D space, so the pictures stay sharp and never need to be copied into the model.
// 1 unit in the model = 1 pixel on screen.
// GAP: between the pockets, and around them (same numbers as --g and the padding of .page in binder.css)
const GUTTER = 11, PAD = 70, GAP = 6, FOV = 20, INNER = 2
// SPINE: where the covers meet the spine; CORNER: roundness of the outer corners; SHUT: how high the front cover lies when closed
// BEND: how far the page folds at each pocket seam; LAND: the part of the turn where the page hits the other side
const BEND = 0.31, LAND = 0.84
const CORNER = 30, TAPE = 2
// a soft wall stands around each cover, half as high as the closed binder is thick; the zipper runs where the two walls meet.
// START: how far from the spine the zipper begins; SHOW: how the closed binder is turned, so its side can be seen
// RIM: the yellow cover sticks out this far past the black fabric wall
const WALL = SHUT / 2, START = 12
// how fast the slider goes when it opens by itself: a tug, it gets stuck for a moment, then it rips open
const pace = (zip: number) => (zip > 0.74 ? 1.3 : zip > 0.68 ? 0.28 : 2.1)
// how long that takes from there
export const unzipMs = (zip: number) => ZIP_MS * (Math.max(0, zip - 0.74) / 1.3 + Math.max(0, Math.min(zip, 0.74) - 0.68) / 0.28 + Math.min(zip, 0.68) / 2.1)
export const pageSize = (w: number, cols: number) => ({ pw: w * cols + GAP * (cols + 1), ph: w * 1.397 * cols + GAP * (cols + 1) })
// the biggest card that fits, with one page in the middle; scale = how much smaller the binder parts are there
// how much is in view left of the middle when there's one page: only a bit of the spine, and on phones also the edge of the page before
const view = (cols: number) => cols === 2 ? 58 : 8
export const fit = (area: number, h: number, cols: number, scale: number) => {
  const gaps = GAP * (cols + 1)
  const wide = (area * 0.985 - scale * (view(cols) + GUTTER + EDGE + TAPE + gaps)) / cols
  return Math.min(wide, (h - scale * ((EDGE + TAPE) * 2 + gaps)) / cols / 1.397)
}
// 10% closer: the zipper may run off the screen, but never the cards. low = room from the top of the binder to the bottom of the screen
export const ZOOM = 1.1
export const zoomed = (w: number, area: number, low: number, cols: number, scale: number) => {
  const gaps = GAP * (cols + 1), rim = EDGE + TAPE + GAP
  area /= 1.035 // the pages lie a bit closer to the camera, so they look bigger
  if (cols > 2) low = low / 1.035 - 6 // and their outer edges even more, plus some room below the menu
  const wide = (area - 4 - scale * (gaps + view(cols) + GUTTER + EDGE + TAPE - rim * 2)) / cols
  return Math.max(w, Math.min(w * ZOOM, wide, (low - 8 - scale * (gaps + (EDGE + TAPE) * 2 - rim)) / cols / 1.397))
}
// two pages next to each other: each gets half of the screen
export const halved = (w: number, area: number, cols: number, scale: number) => Math.min(w, (area / 2 / 1.035 - 8 - scale * (GUTTER + GAP * (cols + 1) + EDGE + RIM)) / cols)
// how far the open binder really reaches above and below its middle on screen: it leans back, so the top is further away
// spread: with two pages the outer edges stand up toward u, so they look bigger
export const reaches = (w: number, cols: number, scale: number, tall: number, spread: number) => {
  const { pw, ph } = pageSize(w, cols), half = (ph / 2 + EDGE) * scale, far = cameraZ(tall), rise = spread * (GUTTER + pw + EDGE) * Math.sin(LEAN / 2) * scale
  const reach = (y: number, z: number) => Math.abs(y * Math.cos(TILT) - z * Math.sin(TILT)) * far / (far - y * Math.sin(TILT) - z * Math.cos(TILT))
  const up = reach(half, WALL * scale + rise)
  return { up, height: up + Math.max(reach(-half, WALL * scale + rise), reach(-half, rise - COVER * scale)) }
}

// how far the binder reaches right of the middle of the screen; the opened cover on the left reaches 3x as far
export const span = (w: number, cols: number, scale: number) => ((GUTTER + pageSize(w, cols).pw + EDGE) * scale) / 2 + 8

function texture(size: number, paint: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  paint(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

// a line around the 3 outer sides of a board, this far outside its edge
function around(w: number, h: number, out: number, start = 0) {
  const r = CORNER + out, x = w / 2 + out, y = h / 2 + out, path = new THREE.Path()
  path.moveTo(-w / 2 + start, y).lineTo(x - r, y).absarc(x - r, y - r, r, Math.PI / 2, 0, true)
  path.lineTo(x, -y + r).absarc(x - r, -y + r, r, 0, -Math.PI / 2, true)
  return path.lineTo(-w / 2 + start, -y)
}
// a wall along that line, from height a to height b
function wall(w: number, h: number, out: number, thick: number, a: number, b: number, start = 0) {
  const s = new THREE.Shape([...around(w, h, out, start).getPoints(14), ...around(w, h, out - thick, start).getPoints(14).reverse()])
  return new THREE.ExtrudeGeometry(s, { depth: b - a, bevelEnabled: false }).translate(0, 0, a)
}
// zipper teeth along the line; z gives the height of tooth i at part s (0 to 1) of the way
type Teeth = { mesh: THREE.InstancedMesh; place: (z: (i: number, s: number) => number) => void }
function teeth(mat: THREE.Material, w: number, h: number, start: number, pitch: number): Teeth {
  const path = around(w, h, -RIM - 1, start), n = Math.floor(path.getLength() / pitch), o = new THREE.Object3D()
  const mesh = new THREE.InstancedMesh(new RoundedBoxGeometry(2.6, 5, 6, 2, 0.9), mat, n)
  const at = Array.from({ length: n }, (_, i) => { const s = (i + 0.5) / n, p = path.getPointAt(s), t = path.getTangentAt(s); return { s, p, a: Math.atan2(t.y, t.x) } })
  const place: Teeth['place'] = z => {
    at.forEach(({ s, p, a }, i) => { o.position.set(p.x, p.y, z(i, s)); o.rotation.z = a; o.updateMatrix(); mesh.setMatrixAt(i, o.matrix) })
    mesh.instanceMatrix.needsUpdate = true
  }
  return { mesh, place }
}

// a cover board with soft edges; the two corners away from the spine (on the right side) are rounder
function board(w: number, h: number, round = CORNER) {
  const b = 4, x = w / 2 - b, y = h / 2 - b, r = round - b, q = 3, s = new THREE.Shape()
  s.moveTo(-x + q, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false)
  s.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false)
  s.lineTo(-x + q, y).absarc(-x + q, y - q, q, Math.PI / 2, Math.PI, false)
  s.lineTo(-x, -y + q).absarc(-x + q, -y + q, q, Math.PI, Math.PI * 1.5, false)
  return new THREE.ExtrudeGeometry(s, { depth: COVER - b * 2, bevelSize: b, bevelThickness: b, bevelSegments: 5, curveSegments: 14 }).center()
}

const cameraZ = (tall: number) => (tall + PAD * 2) / 2 / Math.tan((FOV * Math.PI) / 360)

// spread: 0 = one page in the middle, 1 = two pages with the spine in the middle
type Size = { spread: number; up: number; width: number; pw: number; ph: number; tall: number }
type Props = { cols: number; scale: number; shut: boolean; zipped: boolean; cover: ReactNode; cue: ReactNode; onUnzip: (left: number, x: number, y: number) => void; width: number; tall: number; w: number; spread: number; done: number; turn: { d: number; from: number } | null; left: ReactNode; right: ReactNode; front?: (column?: number) => ReactNode; back?: (column?: number) => ReactNode }

export function Binder3D({ cols, scale, shut, zipped, cover, cue, onUnzip, width, tall, w, spread, done, turn, left, right, front, back }: Props) {
  const box = useRef<HTMLDivElement>(null)
  // the slider can be grabbed here, and the hint stands next to it
  const [grip] = useState(() => { const e = document.createElement('button'); e.className = 'grip'; e.ariaLabel = 'Pull the zipper to open the binder'; return e })
  const unzip = useRef(onUnzip)
  useEffect(() => { unzip.current = onUnzip })
  const [els] = useState(() => ['left', 'right', 'front s0', 'front s1', 'front s2', 'back s0', 'back s1', 'back s2', 'cover'].map(n => { const e = document.createElement('div'); e.className = `sheet ${n}`; return e }))
  // slow phones turn a page as one stiff piece
  const [stiff, setStiff] = useState(false), rigid = useRef(false)
  if (!turn && stiff !== (scale < 1 && slow())) setStiff(!stiff)
  useLayoutEffect(() => { rigid.current = stiff }, [stiff])
  const api = useRef<{ size: (s: Size) => void; set: (done: number) => void; turn: (d: number) => void; fold: (shut: boolean, now: boolean) => void; zip: (zipped: boolean, now: boolean) => void; stop: () => void } | null>(null)
  const { pw, ph } = pageSize(w, cols)
  // the stage is exactly as high as the binder on screen, so the space around it is exact too
  const { up, height } = reaches(w, cols, scale, tall, spread)

  // built once; a new size only moves and reshapes the parts, so it can follow the menu while it slides
  useLayoutEffect(() => {
    const host = box.current!, scene = new THREE.Scene(), binder = new THREE.Group()
    // body: slides sideways so the closed binder is in the middle; wing: the front cover, which folds over; pages: what lies on it
    const body = new THREE.Group(), wing = new THREE.Group(), pages = new THREE.Group()
    scene.add(binder)
    binder.add(body)
    body.add(wing)
    wing.add(pages)
    const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 9000)

    const css = new CSS3DRenderer()
    css.domElement.className = 'layer'
    const lite = scale < 1 // phones and tablets: a bit less detail, a lot less work
    let gl: THREE.WebGLRenderer | null = null
    try {
      gl = new THREE.WebGLRenderer({ antialias: true, alpha: true })
      gl.setPixelRatio(lite && slow() ? 1 : Math.min(devicePixelRatio, lite ? 1.5 : 2))
      gl.shadowMap.enabled = true
      gl.shadowMap.autoUpdate = false // only when something that throws a shadow has moved
      gl.domElement.className = 'layer'
      host.append(gl.domElement)
    } catch { /* no 3D on this computer: the pages still show */ }
    // the room that's mirrored in it. Heavy to make, so only when the binder is really drawn: with kept pictures it never is
    const room = () => {
      if (!gl || scene.environment) return
      const pm = new THREE.PMREMGenerator(gl)
      scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
      scene.environmentIntensity = 0.28
      pm.dispose()
    }
    host.append(css.domElement)
    // a light that runs down the zipper now and then (see .shine in binder.css)
    // one part lights up the metal teeth, the other is the soft light around them
    const svg = (tag: string) => document.createElementNS('http://www.w3.org/2000/svg', tag) as SVGElement
    const shines = ['metal', 'halo'].map(name => { const e = svg('svg'); e.setAttribute('class', `layer shine ${name}`); e.append(svg('path'), svg('path'), svg('path')); return e })
    const rays = shines.flatMap(e => [...e.children])
    rays.forEach(p => p.setAttribute('pathLength', '100'))
    // phones: one small light that's always there, nearly see-through, and only has to be moved. Drawing the blur anew gave a glitch at its start
    const glint = document.createElement('div')
    glint.className = 'glint'
    const pass = () => {
      if (!track || calm) return
      const at = Array.from({ length: 13 }, (_, i) => spot(TOP * 0.93 + (END - TOP * 0.93) * 0.75 * (i / 12)))
      glint.animate(at.map(([x, y], i) => {
        const a = at[Math.max(0, i - 1)], b = at[Math.min(12, i + 1)]
        return { transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${(Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2).toFixed(3)}rad)`, opacity: i % 12 ? Math.min(1, i / 3, (12 - i) / 3) : 0.003 }
      }), { duration: 1000, easing: 'cubic-bezier(.45,.05,.5,.95)' })
    }
    // it takes 1.3 seconds, once every 5
    const beam = () => { if (!document.hidden && host.classList.contains('sealed')) if (lite) pass(); else shines.forEach(e => { e.classList.add('run'); setTimeout(() => e.classList.remove('run'), 1350) }) }
    let beams = 0
    const firstBeam = window.setTimeout(() => { beam(); beams = window.setInterval(beam, 5000) }, 1000)
    const sky = document.createElement('canvas')
    // slow phones: pictures of the binder, see snap()
    const still = document.createElement('div')
    still.className = 'layer'
    host.insertBefore(still, css.domElement)
    let early = 0, gone = false
    let electric = null as ReturnType<typeof energy> | null
    sky.className = 'layer sky'
    host.append(...(lite ? [glint] : shines), sky, grip)

    const sun = new THREE.DirectionalLight('#fff', 1.75)
    sun.castShadow = true
    sun.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048)
    sun.shadow.radius = 6
    scene.add(sun)
    const fill = new THREE.DirectionalLight('#fff', 0.9) // so the side with the zipper isn't dark
    fill.position.set(1000, -350, 500)
    scene.add(fill)

    const grain = texture(256, g => { const d = g.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = 110 + Math.random() * 90; d.data.set([v, v, v, 255], i) } g.putImageData(d, 0, 0) })
    grain.repeat.set(1 / 180, 1 / 180)
    const yellow = new THREE.MeshPhysicalMaterial({ color: '#ffd000', roughness: 0.6, specularIntensity: 0.35, envMapIntensity: 0.8, clearcoat: lite ? 0 : 0.08, clearcoatRoughness: 0.5, bumpMap: grain, bumpScale: 0.6 })
    const metal = new THREE.MeshStandardMaterial({ color: '#e8e8ec', metalness: 1, roughness: 0.2, envMapIntensity: 2.4 })
    const black = new THREE.MeshLambertMaterial({ color: '#0d0d0f' })
    const lines = texture(32, g => { g.fillStyle = '#0a0a0b'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#4a4a50'; for (let y = 2; y < 32; y += 8) g.fillRect(0, y, 32, 2) })
    const edgeX = new THREE.MeshStandardMaterial({ map: lines, roughness: 0.7 })
    const linesTurned = lines.clone()
    linesTurned.rotation = Math.PI / 2
    const edgeSide = new THREE.MeshStandardMaterial({ map: linesTurned, roughness: 0.7 })
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x: number, y: number, z: number, to: THREE.Object3D = body) => {
      const m = new THREE.Mesh(geo, mat)
      m.position.set(x, y, z)
      m.castShadow = m.receiveShadow = true
      to.add(m)
      return m
    }

    // every part starts as an empty shape and gets its real one in size()
    const none = () => new THREE.BufferGeometry()
    const lid = add(none(), yellow, 0, 0, -COVER / 2, wing), base = add(none(), yellow, 0, 0, -COVER / 2)
    // electricity while it opens; its light also falls on the cover
    const flash = new THREE.PointLight('#ffd873', 0, 0, 0)
    flash.position.set(200, 0, 160)
    body.add(flash)
    // it's made when the closed binder is already there and nothing moves, so the page doesn't wait for it
    let bright = 1, area: Parameters<NonNullable<typeof electric>['size']> | null = null
    const electrify = () => {
      if (electric || !area) return
      if (fold !== 1 || zipTo !== 1 || hold) { early = window.setTimeout(electrify, 1000); return }
      if (gl && !(lite && slow()) && !matchMedia('(prefers-reduced-motion:reduce)').matches) try { electric = energy(sky, camera, body, lid, base, p => { if (flash.intensity !== p * 5) { flash.intensity = p * 5; wake() } }) } catch { /* no second 3D layer: it just opens without electricity */ }
      electric?.size(...area)
      electric?.detail(bright)
      const mine = electric
      // its parts that only show when it opens too
      void mine?.ready.then(() => { if (fold === 1 && zipTo === 1 && !gone) mine.warm() })
    }
    lid.rotation.z = Math.PI // same shape, turned so the round corners point out
    const side = add(new THREE.BoxGeometry(10, 1, 1), yellow, -SPINE + 5, 0, 0)
    const spine = add(none(), yellow, 0, 0, -COVER / 2 - 1)

    // the walls and the zipper. Open: each cover has its own half. Closed: one whole zipper (shell), so the teeth fit exactly
    const weave = texture(16, g => { g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#fff'; g.fillRect(0, 0, 8, 8); g.fillRect(8, 8, 8, 8) })
    weave.repeat.set(1 / 6, 1 / 6)
    const cloth = new THREE.MeshLambertMaterial({ color: '#1b1b1e' }), fabric = new THREE.MeshLambertMaterial({ color: '#2b2b30', map: weave })
    const steel = new THREE.MeshStandardMaterial({ color: '#a2a2ab', metalness: 0.9, roughness: 0.3, envMapIntensity: 2.4 })
    const quiet = new THREE.MeshStandardMaterial({ color: '#4c4c54', metalness: 0.5, roughness: 0.45, envMapIntensity: 1.3 }) // the open zipper stays in the background
    const halves = [lid, base].map(to => ({ to, side: add(none(), fabric, 0, 0, COVER / 2, to), lining: add(none(), fabric, 0, 0, COVER / 2 + 0.4, to), tape: add(none(), cloth, 0, 0, COVER / 2, to), row: null as Teeth | null }))
    const shell = new THREE.Group()
    body.add(shell)
    const sides = [0, 1].map(() => add(none(), fabric, 0, 0, 0, shell)), tape = add(none(), cloth, 0, 0, 0, shell)
    // the inside of the spine is fabric too, with a low piece of wall at both ends
    // the side of the spine is only yellow on the outside: while the cover folds over u look at its inside
    ;(side as THREE.Mesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]>).material = [fabric, yellow, yellow, yellow, cloth, yellow]
    const inner = add(new THREE.PlaneGeometry(SPINE * 2 + 4, 1), fabric, 0, 0, 0.6)
    const ends = [1, -1].map(() => add(new THREE.BoxGeometry(SPINE * 2 + 2, 5, 12), cloth, 0, 0, 6))
    let row: Teeth | null = null, track: THREE.Path | null = null
    // the slider: a metal block around the teeth with a pull tab lying against the side
    const slider = new THREE.Group()
    body.add(slider)
    add(new RoundedBoxGeometry(17, 9, 17, 3, 3), metal, 0, 1, 0, slider)
    add(new RoundedBoxGeometry(6, 5, 7, 2, 2), metal, -4, 3.8, 0, slider)
    const tab = new THREE.Group() // yellow rubber, it hangs out when the binder is open
    tab.position.set(-4, 4.6, 0)
    tab.rotation.order = 'ZYX'
    slider.add(tab)
    add(new RoundedBoxGeometry(12, 1.6, 4, 2, 0.7), metal, -6, 0, 0, tab)
    add(new RoundedBoxGeometry(26, 3, 11, 2, 1.4), yellow, -23, 0, 0, tab)
    add(new RoundedBoxGeometry(15, 0.8, 4, 1, 0.3), cloth, -24, 1.5, 0, tab)

    // page stacks and the turning page
    const stacks = [-1, 1].map(s => {
      const m = add(new THREE.BoxGeometry(1, 1, 1), [edgeSide, edgeSide, edgeX, edgeX, black, black], 0, 0, 0.5, s < 0 ? pages : body)
      const top = new THREE.Group()
      ;(s < 0 ? pages : body).add(top)
      const page = new CSS3DObject(els[s < 0 ? 0 : 1])
      page.position.z = 1
      top.add(page)
      return { s, m, top, page, h: 0 }
    })
    const leaf = new THREE.Group()
    leaf.visible = false
    body.add(leaf)
    // the turning page is 3 (or 2) stiff columns of cards, joined at the pocket seams, so it can bend there
    const strips: { g: THREE.Group; m: THREE.Mesh; f: CSS3DObject; b: CSS3DObject }[] = []
    for (let k = 0; k < cols; k++) {
      const g = k ? new THREE.Group() : leaf
      if (k) strips[k - 1].g.add(g)
      const m = add(new THREE.BoxGeometry(1, 1, 1), black, 0, 0, 0, g), f = new CSS3DObject(els[2 + k]), b = new CSS3DObject(els[4 + cols - k])
      m.castShadow = false
      m.visible = false // black on black, between its two sides. Without it the binder doesn't have to be drawn again while a page turns
      f.position.z = 1
      b.position.z = -1
      b.rotation.y = Math.PI
      g.add(f, b)
      strips.push({ g, m, f, b })
    }
    // slow phones: one stiff piece. The first strip carries the whole page, the others stay empty
    const stiffen = () => {
      const on = rigid.current, [first] = strips, last = els[4 + cols]
      els[2].classList.toggle('whole', on); last.classList.toggle('whole', on)
      if (strips[1]) strips[1].g.visible = !on
      if (on) first.f.position.x = first.b.position.x = GUTTER + wide / 2
    }
    let wide = 0
    const face = new CSS3DObject(els[8])
    face.position.z = -COVER - 1
    face.rotation.y = Math.PI
    wing.add(face)


    const reshape = (m: THREE.Mesh, g: THREE.BufferGeometry) => { m.geometry.dispose(); m.geometry = g }
    let screen = '', boardW = 1, coverH = 1, middle = 0, closed = 1, drop = 0, left = 0, later = 0, apart = 0
    // making the rounded shapes takes time, so while the size is changing they are only stretched, and made exact right after
    const built = { w: 0, h: 1 }
    const shape = () => {
      built.w = boardW
      built.h = coverH
      reshape(lid, board(boardW, coverH))
      reshape(base, board(boardW, coverH))
      const drop = (t: Teeth | null) => { if (t) { t.mesh.removeFromParent(); t.mesh.geometry.dispose(); t.mesh.dispose() } }
      halves.forEach((b, k) => {
        reshape(b.side, wall(boardW, coverH, -RIM, 5, 0, WALL - 9))
        reshape(b.tape, wall(boardW, coverH, -RIM - 0.8, 3.4, WALL - 9, WALL - 1.5))
        reshape(b.lining, new THREE.ShapeGeometry(new THREE.Shape(around(boardW, coverH, -RIM).getPoints(14))))
        drop(b.row)
        b.to.add((b.row = teeth(quiet, boardW, coverH, START, 5.4)).mesh)
        b.row.place(() => COVER / 2 + WALL - 1 + k * 0.01)
      })
      const wide = boardW + SPINE * 2
      reshape(sides[0], wall(wide, coverH, -RIM, 5, 0, WALL - 9))
      reshape(sides[1], wall(wide, coverH, -RIM, 5, WALL + 9, SHUT))
      reshape(tape, wall(wide, coverH, -RIM - 0.8, 3.4, WALL - 9, WALL + 9))
      drop(row)
      shell.add((row = teeth(steel, wide, coverH, SPINE * 2 + START, 2.9)).mesh)
      track = around(wide, coverH, -RIM, SPINE * 2 + START)
      TOP = 0.2
      while (TOP < 0.8 && track.getPointAt(TOP).y > coverH * 0.33) TOP += 0.004
      reshape(spine, new RoundedBoxGeometry(SPINE * 2 - 2, coverH, COVER - 2, 5, 5))
      stretch()
      pull()
    }
    // zip: 0 = open (the slider rests at the bottom, next to the spine), 1 = closed. Behind the slider the teeth lock into each other, in front of it they lie apart
    let zip = 1, zipTo = 1, zipLast = 0
    // closed, the slider waits on the side near the top (part TOP of the way), where u can see and grab it
    let TOP = 0.4
    const END = 0.996, place = (e: number) => END - (END - TOP) * e
    const pull = () => {
      if (!row || !track || ready) return
      const e = 0.5 - 0.5 * Math.cos(Math.PI * zip), at = place(e), p = track.getPointAt(at), t = track.getTangentAt(at), size = 0.75 + 0.45 * Math.min(1, e * 4)
      row.place((i, k) => WALL + (i % 2 ? 1 : -1) * (1.4 + 3.4 * THREE.MathUtils.clamp((at - k) * 40, 0, 1) * Math.min(1, (1 - e) * 30)))
      slider.position.set(boardW / 2 + p.x * shell.scale.x, p.y * shell.scale.y, WALL)
      slider.rotation.z = Math.atan2(t.y, t.x)
      slider.scale.set(-size, size, size) // mirrored: it moves the other way along the track
      const hang = 1 - Math.min(1, e * 6)
      tab.rotation.set((Math.PI / 2) * hang, 0, -1.35 * hang) // flat, so its wide side shows
    }
    const stretch = () => {
      base.scale.set(boardW / built.w, coverH / built.h, 1)
      spine.scale.y = coverH / built.h
      shell.scale.set((boardW + SPINE * 2) / (built.w + SPINE * 2), coverH / built.h, 1)
      shell.position.x = boardW / 2
      pull()
    }
    const size = ({ spread, width, up, pw, ph, tall }: Size) => {
      forget()
      apart = spread
      // the drawing area covers the whole window and stays the same size while the menu slides
      const W = innerWidth, H = tall + PAD * 2
      if (screen !== `${W} ${H}`) {
        screen = `${W} ${H}`
        camera.aspect = W / H
        camera.position.z = cameraZ(tall)
        camera.updateProjectionMatrix()
        css.setSize(W, H)
        gl?.setSize(W, H)
        sharp = 0
        bright = 1
        electric?.detail(1)
        sun.position.set(-W * 0.35, H * 0.6, 1100)
        Object.assign(sun.shadow.camera, { left: -W * 0.7, right: W * 0.7, top: H * 0.7, bottom: -H * 0.7, near: 100, far: 3500 })
        sun.shadow.camera.updateProjectionMatrix()
      }
      shift = [(width - W) / 2, up - H / 2]
      viewH = H
      for (const e of shines) { e.style.width = `${W}px`; e.style.height = `${H}px` }
      lay()

      const sheetW = GUTTER + pw - INNER, sheetX = INNER + sheetW / 2
      boardW = GUTTER + pw + EDGE - SPINE
      middle = boardW / 2
      // closed: zoomed in, a bit of the cover runs off the bottom. On a phone it's a bit wider than the screen and a little below the middle
      const high = (ph + EDGE * 2) * scale * 1.07
      closed = cols === 2 ? (width * 1.1275) / ((boardW + SPINE * 2) * scale * 1.03) : tall / high
      left = cols === 2 ? (width * 0.1) / Math.cos(SHOW.y) : 0 // a tenth of the screen to the left, so the zipper is in view
      drop = cols === 2 ? Math.max(0, tall - high * closed) * 0.25 : Math.max(0, (tall - high * closed) / 2 + high * closed * 0.1)
      coverH = ph + EDGE * 2
      area = [W, H, coverH, boardW, !spread && W - boardW * scale < 200]
      electric?.size(...area)
      clearTimeout(later)
      if (built.w) { stretch(); if (built.w !== boardW || built.h !== coverH) later = window.setTimeout(() => { forget(); shape(); pose(); draw(); show(); if (light()) wake() }, 250) } else shape()
      base.position.x = SPINE + boardW / 2
      side.scale.y = coverH - 8
      inner.scale.y = coverH - RIM * 2
      ends.forEach((m, k) => { m.position.y = (k ? -1 : 1) * (coverH / 2 - RIM - 2.5) })
      for (const { s, m, page } of stacks) {
        m.scale.x = sheetW
        m.scale.y = ph
        m.position.x = s * sheetX
        page.position.x = s * (GUTTER + pw / 2)
      }
      const cw = (pw - GAP * (cols + 1)) / cols, outer = GAP * 1.5
      strips.forEach(({ g, m, f, b }, k) => {
        const from = k ? 0 : INNER, page = k ? 0 : GUTTER, wide = cw + (k && k < cols - 1 ? GAP : outer), end = page + wide
        m.scale.set(end - from, ph, 1)
        m.position.x = (from + end) / 2
        f.position.x = b.position.x = page + wide / 2
        if (k) g.position.x = k === 1 ? GUTTER + cw + outer : cw + GAP
      })
      wide = pw
      stiffen()
      pose()
      moved = true
      lastTime([W, H, spread, width, up, pw, ph, tall, cols, scale].join(' '))
      draw()
      if (!coming) show()
      if (light()) wake() // then it makes new pictures. Not in forget(): that's also called while drawing, and then it would never stop
    }
    let ready = false // the pictures for slow phones are there
    let moment = false // it has been shown
    let coming = false, asked = 0, which = '' // the kept ones are on their way, and which ones fit now
    let moved = true // the shadows have to be drawn again
    // only: just the pages moved, so the binder itself is still right as it's drawn
    const draw = (only = false) => { if (ready) paint(); else if (!coming) { room();  if (making) { forget(); only = false; moved = true } if (!only) { if (gl && moved) gl.shadowMap.needsUpdate = true; moved = false; gl?.render(scene, camera) } } css.render(scene, camera); if (fold === 1) follow() }

    // where a part of the zipper is on screen, counted from the top left of the stage
    let shift = [0, 0]
    const spot = (at: number) => {
      const p = track!.getPointAt(at), v = body.localToWorld(new THREE.Vector3(boardW / 2 + p.x * shell.scale.x, p.y * shell.scale.y, WALL)).project(camera)
      return [((v.x + 1) / 2) * innerWidth + shift[0], ((1 - v.y) / 2) * viewH + shift[1]]
    }
    let viewH = 0
    // the grip and the light stay on the zipper, also while the binder tilts
    const follow = () => {
      if (!track) return
      const e = 0.5 - 0.5 * Math.cos(Math.PI * zip), [x, y] = spot(place(e))
      grip.style.transform = `translate(${x}px,${y}px)`
      if (!lite && host.classList.contains('sealed')) { // else nobody sees the light
      const d = 'M' + Array.from({ length: 24 }, (_, i) => spot(TOP * 0.93 + (END - TOP * 0.93) * 0.75 * (i / 23)).map((n, k) => (n - shift[k]).toFixed(1)).join(' ')).join('L')
      rays.forEach(p => p.setAttribute('d', d))
      }
      if (!lit || calm || ready) return
      // electricity out of the open part, and the binder shakes as long as the slider moves
      const at = place(e), from = TOP * 0.45, n = Math.max(2, Math.round((at - from) * 42)), moved = Math.abs(at - wasAt), line = track
      wasAt = at
      if (!slow()) electric?.leak(Array.from({ length: n }, (_, i) => {
        const k = from + (at - from) * (i / (n - 1)), p = line.getPointAt(k), t = line.getTangentAt(k)
        return { p: new THREE.Vector3(boardW / 2 + p.x * shell.scale.x, p.y * shell.scale.y, WALL), n: new THREE.Vector3(-t.y, t.x, 0) }
      }), moved)
      shake = Math.max(shake, Math.min(1, moved * 40))
    }
    let lit = false, wasAt = 0, shake = 0
    // the cover is pushed up a bit by what's inside while the zipper opens
    const bulge = (e: number) => { wing.rotation.y = LEAN + (Math.PI - LEAN) * e - 0.075 * Math.sin((Math.PI / 2) * (1 - zip)) * (!ready && (lit || fold < 1) ? e : 0) }

    // fold: 0 = open, 1 = closed. The front cover folds over the pages and grows by the width of the spine
    let fold = 0, foldTo = 0, last = 0, turned = 0
    const pose = () => {
      const e = fold < 0.5 ? 4 * fold ** 3 : 1 - (2 - 2 * fold) ** 3 / 2, wide = boardW + SPINE * 2 * e, small = 1 + (closed - 1) * e
      // the page is in the middle; the opened cover lies left of it, on small screens that's outside the screen
      body.position.x = -(((SPINE + boardW + TAPE - view(cols)) / 2) * (1 - e) * (1 - apart) + middle * e) * scale * small - left * e
      body.position.y = -drop * e
      body.position.z = (-SHUT / 2) * e * scale
      body.scale.setScalar(scale * small) // the closed binder is closer to u, so it's a bit smaller to fit
      wing.position.set(-SPINE, 0, SHUT * e)
      bulge(e)
      pages.position.x = SPINE - SPINE * 2 * e
      lid.scale.set(wide / built.w, coverH / built.h, 1)
      lid.position.x = face.position.x = -wide / 2
      face.scale.x = wide / (boardW + SPINE * 2)
      side.visible = face.visible = e > 0
      const whole = fold === 1
      shell.visible = whole
      for (const b of halves) { b.side.visible = b.tape.visible = !whole; if (b.row) b.row.mesh.visible = !whole }
      host.classList.toggle('sealed', whole && zipTo === 1)
      // web pages are always drawn on top, so in the closed binder the page is see-through. Not gone: then it's already drawn when it opens
      els[1].style.opacity = whole ? '.003' : ''
      els[1].inert = whole
      turned = e
      side.scale.z = Math.max(1, SHUT * e)
      side.position.z = (SHUT * e) / 2
    }

    // stack: how many pages lie on the left (0 to 1, and below 0 there is none, only the cover); it changes softly while the page moves over
    const NOTHING = -7 / 24
    let pile = NOTHING, pileTo = NOTHING
    // the edges of the pages below stick out a bit: 1 to 3 of them, see .page in binder.css
    const seen = [0, 0], edges = (k: number, n: number) => { if (seen[k] !== n) { seen[k] = n; els[k].dataset.under = `${n}` } }
    const heap = (v: number) => {
      stacks.forEach((s, k) => { s.h = light() ? (k || v >= 0 ? 19 : 0.1) : Math.max(0.1, 7 + 24 * (k ? 1 - Math.max(0, v) : v)); s.m.visible = s.h > 1; s.m.scale.z = s.h; s.m.position.z = s.h / 2; s.top.position.z = s.h; edges(k, Math.round(1 + 2 * THREE.MathUtils.clamp(k ? 1 - v : v, 0, 1))) })
    }
    const set = (v: number) => { pileTo = v < 0 ? NOTHING : v; wake() }
    // slow phones get the same movements, only lighter: pictures of the binder, less dots, no sparks, and stacks that are always as high
    function light() { return lite && slow() }
    // every page has its own dark layer on top: changing only that one leaves the cards alone, so it's quick
    const shades = els.map(e => { let d = e.querySelector<HTMLElement>(':scope>.shade'); if (!d) { d = document.createElement('div'); d.className = 'shade'; e.append(d) } return d })
    const shade = (n: number, v: number) => { shades[n].style.opacity = v.toFixed(3) }

    // movement: only the zipper, the cover and the pages move. The binder itself can't be dragged and ignores the mouse
    const calm = matchMedia('(prefers-reduced-motion:reduce)').matches
    let spin = 0, start = 0, frame = 0, jolt = 0
    // a phone that can't keep up draws the binder with less dots, but only while it moves. Standing still it's always at its sharpest
    const LESS = [1, 0.72, 0.5, 0.35]
    let level = 0, sharp = 0, was = 0, odd = false, drawn = false, late: number[] = []
    const detail = (k: number) => { if (gl && k !== sharp) { sharp = k; gl.setViewport(0, 0, innerWidth * LESS[k], viewH * LESS[k]); bright = LESS[k]; electric?.detail(bright); lay() } }
    // with less dots only the lower left part of the drawing is used, and that's stretched. A new size for the whole drawing would freeze it for a moment
    function lay() { for (const e of [css.domElement, still, gl?.domElement, ...shines, sky]) if (e) { const k = e === sky || e === gl?.domElement ? LESS[sharp] : 1; e.style.transformOrigin = '0 100%'; e.style.transform = `translate(${shift[0]}px,${shift[1]}px)${k < 1 ? ` scale(${1 / k})` : ''}` } }
    const keepUp = (busy: boolean) => {
      if (!busy) { late = []; return detail(0) }
      if (light()) { level = 3; return detail(3) }
      if (gap) late.push(gap)
      if (late.length > 2) { const mid = late.sort((a, b) => a - b)[1]; late = []; if (lite && mid > 24) level = Math.min(2, Math.max(level + 1, mid > 48 ? 2 : 1)) }
      detail(level)
    }
    // under 30 pictures a second, 8 times in one movement: this phone needs the simpler one from now on
    let gap = 0, slowly = 0
    const clock = (t: number, busy: boolean) => {
      gap = busy && was ? t - was : 0
      was = busy ? t : 0
      if (!busy) slowly = 0
      else if (lite && gap > 34 && gap < 1000 && ++slowly > 7) tooSlow()
    }
    const tick = (t: number) => {
      frame = 0
      let busy = false
      if (fold !== foldTo) {
        const step = last ? (t - last) / FOLD_MS : 0
        if (fold === 1 && lit) {
          // the cover comes off: one blast from the inside
          lit = false
          if (light()) electric?.dark(); else if (!calm) electric?.burst()
        }
        fold = foldTo ? Math.min(1, fold + step) : Math.max(0, fold - step)
        last = t
        moved = true
        pose()
        busy ||= fold !== foldTo
      }
      if (zip !== zipTo) {
        const step = zipLast ? ((t - zipLast) / ZIP_MS) * (zipTo ? 1.55 : pace(zip)) : 0
        zip = zipTo ? Math.min(1, zip + step) : Math.max(0, zip - step)
        zipLast = t
        moved = true
        pull()
        if (fold === 1) bulge(1)
        if (zip === 1 && zipTo === 1) { lit = false; electric?.dark(); bulge(fold === 1 ? 1 : turned) }
        busy ||= zip !== zipTo
      }
      if (spin) {
        start ||= t
        // a full page is heavy: it comes up slowly, tips over, drops faster and faster, and lands with a soft thud. Its outer edge hangs behind
        const p = Math.min(1, (t - start) / TURN_MS), u = Math.min(1, p / LAND), v = Math.max(0, (p - LAND) / (1 - LAND))
        const w = u ** 1.35, c = 0.5 - 0.5 * Math.cos(Math.PI * w), e = c + (w * w - c) * 0.35, hop = v * (1 - v) ** 2, a = spin > 0 ? e : 1 - e
        const bend = BEND * Math.sin(2 * Math.PI * u) - hop * 0.12
        leaf.rotation.y = (LEAN - Math.PI) * a + Math.sign(spin) * hop * 0.04
        for (const s of strips.slice(1)) s.g.rotation.y = -Math.sign(spin) * bend * (cols === 2 ? 1.7 : 1)
        strips.reduce((turned, { g }, k) => {
          const angle = turned + g.rotation.y, dark = 0.5 * (1 - Math.abs(Math.cos(angle)))
          shade(2 + k, dark)
          shade(4 + cols - k, dark)
          return angle
        }, 0)
        shade(0, 0.55 * Math.max(0, -Math.cos(Math.PI * a)))
        shade(1, 0.55 * Math.max(0, Math.cos(Math.PI * a)))
        jolt = light() ? 0 : -Math.sign(spin) * hop * 0.075 // the whole binder rocks a little when the page lands
        // it lands exactly on the raised left half, so nothing jumps when it becomes a normal page
        const l = stacks[0].h
        leaf.position.x = a * (l * Math.sin(LEAN) - SPINE * (1 - Math.cos(LEAN)))
        leaf.position.z = stacks[1].h * (1 - a) + (l * Math.cos(LEAN) - SPINE * Math.sin(LEAN)) * a + 0.5 + Math.sin(Math.PI * a) * 9.5
        busy = true
        if (p === 1) { spin = 0; jolt = 0; busy = false }
      }
      if (light() && pile !== pileTo) { pile = pileTo; heap(pile); moved = true; drawn = false }
      else if (pile !== pileTo) { pile = Math.abs(pileTo - pile) < 0.002 ? pileTo : pile + (pileTo - pile) * 0.09; heap(pile); moved = pile === pileTo; busy = true }
      if (shake) moved = true
      binder.rotation.set(TILT + Math.abs(jolt) * 0.5 + SHOW.x * turned, jolt + SHOW.y * turned - (LEAN / 2) * apart * (1 - turned) + (Math.random() - 0.5) * 0.02 * shake, (Math.random() - 0.5) * 0.014 * shake)
      if (shake) { shake = shake < 0.04 ? 0 : shake * 0.86; busy = true }
      const only = !!spin && !jolt && !shake && fold === foldTo && zip === zipTo && drawn
      clock(t, busy)
      if (!only && !ready) keepUp(busy)
      // too slow: the shadows only follow every second picture, or at the end
      if (level && busy && moved && (slow() || (odd = !odd))) { moved = false; draw(); moved = true } else draw(only)
      drawn = !busy || only
      if (busy) wake()
      else if (light() && !ready && !coming) plan()
      electric?.sync()
    }
    // slow phones: the binder is drawn once in every way it can stand still, and once per half, lying flat. From then on only these
    // pictures are shown and moved, and nothing has to be drawn in 3D anymore. A new size throws them away
    let snaps: Record<string, HTMLCanvasElement> = {}, making = 0, soft = false
    // the pages are made half as big and shown twice as big: a phone draws them at full size, though the binder shows them a lot smaller
    let touched = -9999
    const touch = () => { touched = performance.now() }
    if (lite) addEventListener('pointerdown', touch, { passive: true })
    const soften = () => {
      if (soft) return
      soft = true
      els.slice(0, 8).forEach(e => e.classList.add('soft'))
      for (const o of [...stacks.map(s => s.page), ...strips.flatMap(s => [s.f, s.b])]) o.scale.setScalar(2)
      gl?.setPixelRatio(1)
      setStiff(true)
    }
    const flat = [0, 1].map(k => {
      const plate = new CSS3DObject(document.createElement('div')), edge = new CSS3DObject(document.createElement('div'))
      plate.element.className = 'plate'; edge.element.className = 'plate rim'
      plate.visible = edge.visible = false
      edge.rotation.y = k ? Math.PI / 2 : -Math.PI / 2
      ;(k ? body : wing).add(plate, edge)
      return { plate, edge }
    })
    const tag = document.createElement('div')
    tag.className = 'layer'
    host.insertBefore(tag, grip)
    // copy what was just drawn: this part of it, counted from the lower left
    const copy = (x: number, y: number, w: number, h: number) => {
      const c = document.createElement('canvas'), r = gl!.getPixelRatio(), all = gl!.domElement
      c.width = Math.round(w * r); c.height = Math.round(h * r)
      c.getContext('2d')!.drawImage(all, Math.round(x * r), all.height - Math.round((y + h) * r), c.width, c.height, 0, 0, c.width, c.height)
      c.style.cssText = `position:absolute;left:0;top:0;width:${w}px;height:${h}px`
      return c
    }
    const MARGIN = 14, TAG = 120, names = ['shut', 'none', 'some', 'left', 'right', 'tag']
    const now = () => (fold === 1 ? 'shut' : pile < 0 ? 'none' : 'some')
    const snap = (name: string) => {
      room()
      const kept = [fold, zip, pile, wing.rotation.y, binder.rotation.x, binder.rotation.y, binder.rotation.z, seen[0], seen[1]], shut = name === 'shut' || name === 'tag', half = name === 'left' || name === 'right'
      const glow = flash.intensity
      flash.intensity = 0
      fold = zip = shut ? 1 : 0
      heap(name === 'none' ? NOTHING : name === 'some' ? 0.5 : pile)
      pose(); pull()
      binder.rotation.set(TILT + SHOW.x * turned, SHOW.y * turned - (LEAN / 2) * apart * (1 - turned), 0)
      const hidden: THREE.Object3D[] = [], hide = (...all: THREE.Object3D[]) => all.forEach(o => { if (o.visible) { o.visible = false; hidden.push(o) } })
      if (name === 'shut') hide(slider)
      if (name === 'tag') hide(...body.children.filter(o => o !== slider && o !== flash))
      gl!.setViewport(0, 0, innerWidth, viewH)
      gl!.shadowMap.needsUpdate = true
      let out: HTMLCanvasElement
      if (half) {
        // from straight above, without any lean
        const place = body.position.clone(), size = body.scale.x
        binder.rotation.set(0, 0, 0); body.position.set(0, 0, 0); body.scale.setScalar(1); wing.rotation.y = 0
        if (name === 'right') hide(wing); else hide(...body.children.filter(o => o !== wing && o !== flash))
        const w = boardW + MARGIN * 2 + (name === 'right' ? SPINE * 2 : 0), h = coverH + MARGIN * 2, x = name === 'right' ? boardW / 2 : -SPINE - boardW / 2
        const fit = Math.min(innerWidth / w, viewH / h, 1), above = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 3000)
        above.position.set(x, 0, 1500)
        gl!.setViewport(0, 0, w * fit, h * fit)
        gl!.render(scene, above)
        out = copy(0, 0, w * fit, h * fit)
        out.style.width = `${w}px`; out.style.height = `${h}px`
        body.position.copy(place); body.scale.setScalar(size)
      } else {
        gl!.render(scene, camera)
        if (name === 'tag') { const [x, y] = spot(place(1)); out = copy(x - shift[0] - TAG / 2, viewH - (y - shift[1]) - TAG / 2, TAG, TAG); out.style.left = out.style.top = `${-TAG / 2}px` }
        else out = copy(0, 0, innerWidth, viewH)
      }
      hidden.forEach(o => { o.visible = true })
      sharp = -1; detail(0)
      flash.intensity = glow
      fold = kept[0]; zip = kept[1]
      heap(kept[2]); pose(); pull()
      wing.rotation.y = kept[3]
      binder.rotation.set(kept[4], kept[5], kept[6])
      snaps[name] = out
    }
    // one picture at a time with a rest in between, starting with what's on screen now: that one takes over, so nobody sees the others being made
    function plan() {
      if (!gl || making || ready) return
      making = window.setTimeout(function step() {
        if (frame || spin || fold !== foldTo || zip !== zipTo || hold) { making = 0; return wake() }
        // never while somebody is using the site
        if (performance.now() - touched < 1500 || document.querySelector('.taken,.aside')) { making = window.setTimeout(step, 400); return }
        soften()
        const first = now(), name = [first, ...names].find(n => !snaps[n])
        if (name) {
          snap(name)
          if (name === first) { still.replaceChildren(...['shut', 'none', 'some'].flatMap(n => snaps[n] ?? [])); gl!.domElement.style.display = 'none'; if (name === 'shut') cover() }
          making = window.setTimeout(step, 60)
          return
        }
        making = 0
        use()
        const mine = snaps, rest = () => { if (snaps !== mine || !ready) return; if (frame || performance.now() - touched < 1500) window.setTimeout(rest, 1000); else void save(which, mine, () => snaps === mine && ready) }
        window.setTimeout(rest, 1000)
      }, 200)
    }
    function use() {
      still.replaceChildren(snaps.shut, snaps.none, snaps.some)
      flat[0].plate.element.replaceChildren(snaps.left); flat[1].plate.element.replaceChildren(snaps.right)
      tag.replaceChildren(snaps.tag)
      flat.forEach(({ plate, edge }, k) => {
        plate.element.style.width = snaps[k ? 'right' : 'left'].style.width; plate.element.style.height = `${coverH + MARGIN * 2}px`
        edge.element.style.width = `${COVER + WALL}px`; edge.element.style.height = `${coverH - CORNER * 2}px`
      })
      gl!.domElement.style.display = sky.style.display = 'none'
      ready = true
      draw()
    }
    // the closed picture misses the slider, so until all are there u see one that has it. Not the drawing itself: the others are made on that
    function cover() { gl!.shadowMap.needsUpdate = true; gl!.render(scene, camera); still.replaceChildren(copy(0, 0, innerWidth, viewH)) }
    // two pictures of the screen later everything is in its place
    function show() {
      if (moment) return
      moment = true
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (host.style.opacity) host.animate([{ opacity: 0 }, { opacity: 1 }], { duration: calm ? 0 : 150, easing: 'ease-in' })
        host.style.opacity = ''
        document.documentElement.classList.remove('making')
      }))
    }
    // the ones from the last visit. Without them, the first time: the graphics card gets ready in the background, so the page isn't stuck meanwhile
    function lastTime(key: string) {
      which = key
      const old = light() && kept(key)
      if (!gl || (!old && moment)) return
      coming = true
      // at the start there's nothing to show yet: it only comes in when it's complete
      if (!moment) { host.style.opacity = '.003'; document.documentElement.classList.add('making') } // its glow waits too
      const mine = ++asked, end = (pics: typeof snaps | null) => {
        if (mine !== asked || !coming) return
        coming = false
        clearTimeout(late)
        if (pics && names.every(n => pics[n])) { soften(); snaps = pics; use() } else { if (old) lose(); moved = true; draw() }
        wake()
        show()
      }
      const late = window.setTimeout(() => end(null), old ? 1500 : 6000)
      if (old) return void load(key).then(end)
      // first the background shows, then the heavy part starts
      requestAnimationFrame(() => setTimeout(() => { if (mine !== asked || !coming) return; room(); gl.compileAsync(scene, camera).then(() => end(null), () => end(null)) }))
    }
    function forget() {
      clearTimeout(making); making = 0; snaps = {}
      coming = false
      asked++
      if (gl) gl.domElement.style.display = sky.style.display = ''
      still.replaceChildren(); tag.replaceChildren()
      for (const f of flat) f.plate.visible = f.edge.visible = false
      if (ready) { ready = false; pull(); moved = true }
    }
    // show the right pictures for how the binder is now
    function paint() {
      const between = fold > 0 && fold < 1, name = between ? '' : now(), wide = boardW + SPINE * 2 * turned
      for (const n of ['shut', 'none', 'some']) snaps[n].style.visibility = n === name ? '' : 'hidden'
      // closed, the halves are already there but can't be seen: so they are drawn before it opens
      for (const f of flat) { f.plate.visible = f.edge.visible = between || fold === 1; f.plate.element.style.opacity = f.edge.element.style.opacity = between ? '' : '.003' }
      if (between || fold === 1) {
        flat[0].plate.scale.x = wide / boardW
        flat[0].plate.position.x = -wide / 2
        flat[0].edge.position.set(-wide, 0, (WALL - COVER) / 2)
        flat[1].plate.position.x = boardW / 2
        flat[1].edge.position.set(SPINE + boardW, 0, (WALL - COVER) / 2)
      }
      tag.style.visibility = fold === 1 ? '' : 'hidden'
      if (fold === 1 && track) {
        const e = 0.5 - 0.5 * Math.cos(Math.PI * zip), turn = (at: number) => { const t = track!.getTangentAt(at); return -Math.atan2(t.y, t.x) }, [x, y] = spot(place(e))
        tag.style.transform = `translate(${x}px,${y}px) rotate(${turn(place(e)) - turn(place(1))}rad) scale(${(0.75 + 0.45 * Math.min(1, e * 4)) / 1.2})`
      }
    }
    const wake = () => { frame ||= requestAnimationFrame(tick) }
    // pull the slider: it follows the finger along the zipper. Far enough and the binder opens, else it slides back
    let hold: { dx: number; dy: number; x: number; y: number; at: number } | null = null
    const inside = (e: PointerEvent) => { const b = host.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] }
    const open = (e: { clientX: number; clientY: number }) => { hold = null; host.classList.remove('pulling'); unzip.current(zip, e.clientX, e.clientY) }
    const grab = (e: PointerEvent) => {
      e.stopPropagation()
      if (e.button || fold !== 1 || !track) return
      const [x, y] = inside(e), at = place(0.5 - 0.5 * Math.cos(Math.PI * zip)), [sx, sy] = spot(at)
      lit = true
      wasAt = at
      hold = { dx: sx - x, dy: sy - y, x: e.clientX, y: e.clientY, at }
      grip.setPointerCapture(e.pointerId)
      host.classList.add('pulling')
    }
    const pullTo = (e: PointerEvent) => {
      if (!hold) return
      e.stopPropagation()
      const [x, y] = inside(e)
      let best = hold.at, near = Infinity
      for (let i = 0; i <= 60; i++) {
        const at = TOP + (END - TOP) * (i / 60)
        if (Math.abs(at - hold.at) > 0.2) continue
        const [a, b] = spot(at), d = Math.hypot(a - x - hold.dx, b - y - hold.dy)
        if (d < near) { near = d; best = at }
      }
      // between two measured spots: move softly towards the nearest
      hold.at += (best - hold.at) * 0.6
      zip = zipTo = Math.acos(1 - 2 * THREE.MathUtils.clamp((END - hold.at) / (END - TOP), 0, 1)) / Math.PI
      pull()
      bulge(1)
      moved = true
      wake()
      if ((hold.at - TOP) / (END - TOP) > 0.42) open(e)
    }
    const letGo = (e: PointerEvent) => {
      if (!hold) return
      e.stopPropagation()
      const far = (hold.at - TOP) / (END - TOP)
      if (e.type === 'pointerup' && far > 0.12) return open(e)
      hold = null
      host.classList.remove('pulling')
      zipTo = 1
      zipLast = 0
      wake()
    }
    // a tap or Enter on the slider opens it too
    const tap = (e: MouseEvent) => { e.stopPropagation(); if (fold === 1 && zipTo === 1 && zip > 0.9) open(e) }
    grip.addEventListener('pointerdown', grab)
    grip.addEventListener('pointermove', pullTo)
    grip.addEventListener('pointerup', letGo)
    grip.addEventListener('pointercancel', letGo)
    grip.addEventListener('click', tap)

    api.current = {
      size,
      set,
      turn: d => { stiffen(); spin = d; start = 0; leaf.visible = true; leaf.rotation.y = d > 0 ? 0 : LEAN - Math.PI; for (const s of strips.slice(1)) s.g.rotation.y = 0; wake() },
      fold: (v, now) => { foldTo = v ? 1 : 0; last = 0; if (calm || now) { fold = foldTo; pose() } wake() },
      zip: (v, now) => { if (!v && fold === 1) { lit = true; if (zip === 1) wasAt = TOP } zipTo = v ? 1 : 0; host.classList.toggle('sealed', fold === 1 && v); zipLast = 0; if (calm || now) { zip = zipTo; pull() } wake() },
      stop: () => { spin = 0; jolt = 0; leaf.visible = false; shade(0, 0); shade(1, 0); wake() },
    }
    heap(NOTHING)
    wake()
    // the parts that only show when it opens are drawn once now, in a single dot nobody sees, so opening doesn't freeze
    const warm = () => {
      if (coming) { early = window.setTimeout(warm, 200); return }
      if (!gl || fold !== 1 || zipTo !== 1 || light()) return // slow phones only show pictures of it
      const was: [THREE.Object3D, boolean, boolean][] = []
      scene.traverse(o => { if (o instanceof CSS3DObject) return; was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false })
      gl.setScissorTest(true); gl.setScissor(0, 0, 1, 1)
      gl.shadowMap.needsUpdate = true
      gl.render(scene, camera)
      gl.setScissorTest(false)
      was.forEach(([o, v, c]) => { o.visible = v; o.frustumCulled = c })
      early = window.setTimeout(electrify, 300)
      // how long does it take to draw the binder once? Reading one dot back waits until it's really done
      if (lite && !slow()) {
        const dot = new Uint8Array(4), c = gl.getContext(), once = () => { const t = performance.now(); gl!.render(scene, camera); c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, dot); return performance.now() - t }
        once()
        if (Math.min(once(), once()) > 24) tooSlow()
      }
      moved = true
      wake()
    }
    early = window.setTimeout(warm, 500)
    return () => {
      gone = true
      document.documentElement.classList.remove('making')
      clearTimeout(early); clearTimeout(making); removeEventListener('pointerdown', touch)
      clearTimeout(firstBeam); clearInterval(beams)
      cancelAnimationFrame(frame)
      clearTimeout(later)
      electric?.stop()
      grip.removeEventListener('pointerdown', grab)
      grip.removeEventListener('pointermove', pullTo)
      grip.removeEventListener('pointerup', letGo)
      grip.removeEventListener('pointercancel', letGo)
      grip.removeEventListener('click', tap)
      scene.traverse(o => { if (o instanceof THREE.Mesh ) { o.geometry.dispose(); [o.material].flat().forEach((m: THREE.Material) => m.dispose()) } })
      ;[grain, lines, linesTurned].forEach(t => t.dispose())
      scene.environment?.dispose()
      gl?.dispose()
      gl?.forceContextLoss()
      host.replaceChildren()
      api.current = null
    }
  }, [els]) // eslint-disable-line react-hooks/exhaustive-deps -- cols and scale never change: App makes a new binder for those

  useLayoutEffect(() => { api.current?.size({ spread, width, up, pw, ph, tall }) }, [spread, width, up, pw, ph, tall])

  // phones: the shine of a page as one picture, only used when it's a slow one (see .slow in binder.css)
  const small = scale < 1
  useEffect(() => {
    if (!small || !slow()) return
    const el = box.current!
    let on = true, url = ''
    const later = setTimeout(() => sheen(w, cols, pw, ph, GAP).then(u => { url = u; if (on && u) el.style.setProperty('--sheen', `url(${u})`); else URL.revokeObjectURL(u) }), 200)
    return () => { on = false; clearTimeout(later); if (url) URL.revokeObjectURL(url) }
  }, [small, stiff, w, cols, pw, ph]) // stiff: it became a slow phone

  useEffect(() => { api.current?.set(done) }, [done])
  useLayoutEffect(() => { if (turn) api.current?.turn(turn.d); else api.current?.stop() }, [turn])

  const first = useRef(true) // no closing animation when the site opens
  useLayoutEffect(() => { api.current?.fold(shut, first.current) }, [shut])
  useLayoutEffect(() => { api.current?.zip(zipped, first.current); first.current = false }, [zipped])

  const size = { '--pw': `${pw}px`, '--ph': `${ph}px`, '--w': `${w}px`, '--n': cols, '--s': scale, height } as React.CSSProperties
  return (
    <>
      <div ref={box} className={`stage n${cols} ${scale < 1 ? 'lite' : ''}`} style={size} />
      {createPortal(left, els[0])}
      {createPortal(right, els[1])}
      {[2, 3, 4].map(k => createPortal(stiff ? k === 2 && front?.() : front?.(k - 2), els[k], `f${k}`))}
      {[5, 6, 7].map(k => createPortal(stiff ? k === 4 + cols && back?.() : back?.(k - 5), els[k], `b${k}`))}
      {createPortal(cover, els[8])}
      {createPortal(cue, grip)}
    </>
  )
}

// the holo of one card, drawn by the graphics card in a single layer. Every spark has its own angle at which it lights up, so tilting the card makes them flash one after another
import { FRIEND } from './foil'

const W = 733, H = 1024
const chance = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
type Pen = CanvasRenderingContext2D
// what a pattern draws isn't a color: green is the angle at which it lights up, blue is where in the rainbow it starts, and how solid it is is how bright it gets
const ink = (angle: number, hue: number, bright: number) => `rgba(255,${Math.floor((((angle % 1) + 1) % 1) * 255)},${Math.floor((((hue % 1) + 1) % 1) * 255)},${bright})`

const DRAW: Record<string, (g: Pen, rnd: () => number) => void> = {
  // bursts of all sizes that don't sit on top of each other, each with long and short rays that end in a spark
  fireworks: (g, rnd) => {
    for (let i = 0; i < 700; i++) { g.fillStyle = ink(rnd(), rnd(), 0.25 + rnd() * 0.5); g.beginPath(); g.arc(rnd() * W, rnd() * H, 0.6 + rnd() * 1.1, 0, 7); g.fill() }
    const all: [number, number, number][] = []
    for (let i = 0; i < 6000 && all.length < 46; i++) {
      const r = i < 300 ? 105 + rnd() * 35 : i < 1500 ? 58 + rnd() * 30 : 24 + rnd() * 20, x = rnd() * W, y = rnd() * H
      if (all.every(o => Math.hypot(o[0] - x, o[1] - y) > (o[2] + r) * 0.86)) all.push([x, y, r])
    }
    g.lineCap = 'round'
    for (const [x, y, r] of all) {
      const rays = Math.round(16 + r / 5), turn = rnd() * 7, own = rnd(), hue = rnd()
      for (let i = 0; i < rays * 2; i++) {
        const a = turn + (i * Math.PI) / rays, long = i % 2 === 0, far = r * (long ? 0.94 + rnd() * 0.06 : 0.66), c = Math.cos(a), s = Math.sin(a), angle = own + (i / rays) * 0.5
        const [x0, y0, x1, y1] = [x + c * r * 0.16, y + s * r * 0.16, x + c * far * 0.9, y + s * far * 0.9], fade = g.createLinearGradient(x0, y0, x1, y1)
        fade.addColorStop(0, ink(angle, hue, 0.04)); fade.addColorStop(0.55, ink(angle, hue + 0.12, 0.4)); fade.addColorStop(1, ink(angle, hue + 0.3, long ? 0.95 : 0.7))
        g.strokeStyle = fade; g.lineWidth = 0.7 + r / 70; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke()
        g.fillStyle = ink(angle + 0.06, hue + 0.36, 1); g.beginPath(); g.arc(x + c * far, y + s * far, (long ? 1 : 0.7) * (1 + r / 48), 0, 7); g.fill()
      }
      g.fillStyle = ink(own, hue, 0.7); g.beginPath(); g.arc(x, y, 1 + r / 28, 0, 7); g.fill()
    }
  },
  // the print of the 30th cards for pictures that don't show it: big bursts made of rings of short dashes, and glitter that is thickest on the border
  bursts: (g, rnd) => {
    const glitter = (n: number, inside: boolean) => { for (let i = 0; i < n; i++) { const x = rnd() * W, y = rnd() * H; if (!inside && x > 30 && x < W - 30 && y > 28 && y < H - 28) continue; g.fillStyle = ink(rnd(), rnd(), 0.45 + rnd() * 0.5); g.beginPath(); g.ellipse(x, y, 1.3 + rnd() * 1.7, 1 + rnd() * 1.1, rnd() * 3, 0, 7); g.fill() } }
    glitter(3600, true); glitter(16000, false)
    const all: [number, number, number][] = []
    for (let i = 0; i < 5000 && all.length < 34; i++) {
      const r = i < 400 ? 115 + rnd() * 30 : i < 1800 ? 75 + rnd() * 25 : 40 + rnd() * 20, x = 30 + rnd() * (W - 60), y = 30 + rnd() * (H - 60)
      if (all.every(o => Math.hypot(o[0] - x, o[1] - y) > (o[2] + r) * 0.74)) all.push([x, y, r])
    }
    g.save(); g.beginPath(); g.rect(28, 26, W - 56, H - 52); g.clip(); g.lineCap = 'round'
    for (const [x, y, r] of all) {
      const rays = Math.round(26 + r / 4), turn = rnd() * 7, own = rnd(), hue = rnd()
      for (let ring = 0, d = r * 0.1; d < r; ring++, d += 8.5) for (let i = 0; i < rays; i++) {
        const a = turn + ((i + (ring % 2) / 2) * 6.2832) / rays, c = Math.cos(a), s = Math.sin(a), far = d / r, long = 3 + far * 5
        g.strokeStyle = ink(own + (i / rays) * 2 + far * 0.35, hue + far * 0.5, 0.35 + 0.6 * far); g.lineWidth = 0.9 + far * 1.5
        g.beginPath(); g.moveTo(x + c * d, y + s * d); g.lineTo(x + c * (d + long), y + s * (d + long)); g.stroke()
      }
      g.fillStyle = ink(own, hue, 0.9); g.beginPath(); g.arc(x, y, 2 + r / 40, 0, 7); g.fill()
    }
    g.restore()
  },
  // wide soft pillars of light, without any edge
  pillar: g => { for (let x = 0; x < W; x++) { const k = x / W, v = 0.5 + 0.28 * Math.sin(k * 31) + 0.22 * Math.sin(k * 53 + 2); g.fillStyle = ink(k * 1.7, k * 0.99, 0.12 + 0.5 * v * v); g.fillRect(x, 0, 1, H) } },
  // the ex cards of Scarlet & Violet: a soft sheen that moves sideways, with stars in three shapes spread over it: four points, eight points, and a burst of uneven round rays
  stars: (g, rnd) => {
    for (let x = 0; x < W; x++) { const k = x / W; g.fillStyle = ink(k * 1.2, k * 0.99, 0.1 + 0.12 * (0.5 + 0.5 * Math.sin(k * 19))); g.fillRect(x, 0, 1, H) }
    for (let n = 0; n < 900; n++) { g.fillStyle = ink(rnd(), rnd() * 0.99, 0.3 + rnd() * 0.4); g.beginPath(); g.arc(rnd() * W, rnd() * H, 0.6 + rnd() * 0.8, 0, 7); g.fill() }
    const all: [number, number, number][] = []
    g.lineCap = 'round'
    for (let n = 0; n < 9000 && all.length < 620; n++) {
      // the big ones get their place first, then the smaller ones between them
      const r = n < 500 ? 15 + rnd() * 7 : n < 2500 ? 9 + rnd() * 5 : 5 + rnd() * 3, x = rnd() * W, y = rnd() * H
      if (!all.every(o => Math.hypot(o[0] - x, o[1] - y) > (o[2] + r) * 1.15)) continue
      all.push([x, y, r])
      const kind = Math.floor(rnd() * 3), turn = kind < 2 ? 0 : rnd() * 7
      g.fillStyle = g.strokeStyle = ink(rnd(), rnd() * 0.99, 1); g.beginPath()
      if (kind < 2) {
        const points = kind ? 8 : 4
        for (let i = 0; i < points * 2; i++) { const a = turn + (i * Math.PI) / points, far = i % 2 ? r * (kind ? 0.24 : 0.16) : kind && i % 4 ? r * 0.62 : r; g.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far) }
        g.fill()
      } else {
        g.lineWidth = r * 0.15
        for (let i = 0; i < 12; i++) { const a = turn + ((i + rnd() * 0.3) * Math.PI) / 6, far = r * (0.72 + rnd() * 0.28); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far) }
        g.stroke()
      }
    }
  },
  // thin stripes from top to bottom, neighbors light up together so the light walks over the card
  stripes: (g, rnd) => { for (let x = 0; x < W; x += 5) { g.fillStyle = ink(x / 330 + rnd() * 0.05, (x / W) * 0.99, 0.5 + rnd() * 0.16); g.fillRect(x, 0, 3, H) } },
  // cosmos: bubbles of all sizes with star dots between them, each one lights up at its own angle
  cosmos: (g, rnd) => {
    const dot = (r: number, bright: number) => { const x = rnd() * W, y = rnd() * H; g.fillStyle = ink(rnd(), rnd() * 0.99, bright); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); return [x, y] }
    for (let n = 0; n < 420; n++) { const r = 5 + rnd() ** 3 * 26, [x, y] = dot(r, 0.3 + rnd() * 0.25); if (r > 11) { g.fillStyle = ink(rnd(), rnd() * 0.99, 0.5); g.beginPath(); g.arc(x - r * 0.2, y - r * 0.2, r * 0.55, 0, 7); g.fill() } }
    for (let n = 0; n < 1500; n++) dot(0.9 + rnd() * 1.9, 0.75)
  },
  // the gem print of the Chinese Gem Packs: shards that meet in a point, with sticks and bits around them. Read from the picture, it repeats every 230 by 137
  gems: (g, rnd) => {
    const shards = ['161 41 108 25 110 8 124 4', '167 41 184 -14 202 -10', '168 45 224 60 214 82', '160 50 133 92 148 100', '120 98 127 93 140 107 122 108', '190 112 212 112 204 122', '100 -1 105 3 52 34 48 30', '48 52 48 60 -22 94 -22 88', '95 48 103 48 103 126 95 126', '64 54 88 68 85 73 62 60', '14 10 38 24 36 30 12 16', '14 94 46 84 50 104 46 110 22 110', '48 110 80 110 82 128 50 136', '226 90 233 88 233 140 226 140'].map(s => s.split(' ').map(Number))
    g.fillStyle = ink(0, 0, 0.1); g.fillRect(0, 0, W, H)
    for (let y = -137; y < H; y += 137) for (let x = -230; x < W + 30; x += 230) for (const s of shards) {
      g.fillStyle = ink(rnd(), rnd(), 0.72 + rnd() * 0.2); g.beginPath()
      for (let i = 0; i < s.length; i += 2) g.lineTo(x + s[i], y + s[i + 1])
      g.fill()
    }
  },
  // fine sparkle dust, close together: the paper of the 30th Celebration Classic Collection. Read from the picture
  dust: (g, rnd) => {
    for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) if (rnd() < 0.8) { const r = 0.9 + rnd() * 1.1; g.fillStyle = ink(rnd(), rnd() * 0.99, 0.25 + rnd() ** 2 * 0.75); g.beginPath(); g.ellipse(x + rnd() * 3, y + rnd() * 3, r * 1.25, r * 0.8, rnd() * 3, 0, 7); g.fill() }
    // some bigger ones that catch the light
    for (let n = 0; n < 5200; n++) { const r = 1.7 + rnd() ** 2 * 1.9; g.fillStyle = ink(rnd(), rnd() * 0.99, 0.95); g.beginPath(); g.ellipse(rnd() * W, rnd() * H, r * 1.2, r * 0.85, rnd() * 3, 0, 7); g.fill() }
  },
  // small blocks
  confetti: (g, rnd) => { for (let y = 0; y < H; y += 15) for (let x = 0; x < W; x += 15) if (rnd() < 0.62) { g.fillStyle = ink(rnd(), rnd(), 0.3 + rnd() * 0.6); g.fillRect(x + 1, y + 1, 13, 13) } },
  // no pattern, only the soft colors: for pictures that show their own already
  plain: g => { g.fillStyle = ink(0, 0, 0.16); g.fillRect(0, 0, W, H) },
}

const VERTEX = 'attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0,1);}'
const PIXEL = `precision highp float;varying vec2 u;uniform sampler2D art,map;uniform vec2 t;uniform float kind,up,rest,more;
vec3 rainbow(float h){return .5+.5*cos(6.2832*(h+vec3(0.,.33,.67)));}
float band(float x){x=fract(x)*8.;float a=.39,b=.96;return mix(a,b,.5-.5*cos(x*3.1416))*(.86+.14*cos(x*.7854));}
void main(){
  vec4 m=texture2D(map,u);float where=m.r*m.a,lean=min(1.,length(t));vec4 a=texture2D(art,u);
  if(kind>3.5){
    // solid gold: fine lines scratched into the metal, from the middle of the card to its edges. Its picture doesn't show the smooth gold rim, so there is none here. Light makes bright fans on them that turn when the card tilts
    vec2 q=(u-vec2(.54,.4))*vec2(1.,1.447);float r=length(q)+.0001,ang=atan(q.y,q.x);
    // twice as many lines every time they get too far apart, so they are equally fine everywhere
    float ring=floor(log2(r*16.+1.)),many=72.*exp2(ring),id=floor(ang/6.2832*many),line=abs(fract(ang/6.2832*many)-.5)*2.;
    float own=fract(sin(id*12.9898+ring*78.233)*43758.5453),dash=.62+.38*sin(r*560.+own*6.2832);
    float cut=smoothstep(.95,.35,line)*dash;
    float way=dot(t,vec2(1.6,1.2))+.6,fan=pow(.5+.5*cos(3.*(ang-way)),5.)+.7*pow(.5+.5*cos(5.*(ang+way*1.4)),9.);
    vec2 body=(u-vec2(.53,.41))/vec2(.235,.19);float calm=mix(.35,1.,smoothstep(.7,1.15,length(body)));
    float glow=exp(-dot((u-.5-t*.42)*vec2(1.,1.35),(u-.5-t*.42)*vec2(1.,1.35))*3.);
    float etched=cut*(.1+.75*fan*(.45+.55*glow))*calm+.07*fan*calm;
    float o4=clamp(etched,0.,.85);
    gl_FragColor=vec4(mix(vec3(1.,.8,.38),vec3(1.,.96,.8),clamp(o4*1.5,0.,1.))*o4,o4);return;
  }
  if(kind>.5&&kind<2.5){
    if(kind>1.5&&where>.675)where=.91;
    float s=dot(u-.5,vec2(.93,.52))*.42+dot(t,vec2(-.2,-.2)),v=band(s+.5),w=1.35-v;
    float k=mix(v,w,kind>1.5?a.a*.8:0.);float o=where*(.5+.22*lean);
    gl_FragColor=vec4(vec3(.96,.98,1.)*k*o,o);return;
  }
  if(kind>2.5)where=1.;
  if(rest>0.&&!(u.x>.08&&u.x<.92&&u.y>.1&&u.y<.47&&where<.25))where=pow(where,.38); // the yellow part shines a lot less on the map, but the printed bursts are easy to see there. Pikachu in the art stays calm
  vec2 l=.5+t*.42;float near=exp(-dot((u-l)*vec2(1.,1.35),(u-l)*vec2(1.,1.35))*3.2);
  float turn=dot(t,vec2(.95,.75))+dot(u,vec2(.55,.4));
  // stripes and pillars go from top to bottom, so there the light only moves sideways
  if(up>.5){near=exp(-(u.x-l.x)*(u.x-l.x)*4.5);turn=t.x*1.1+t.y*.35+u.x*.55;}
  float flash=pow(.5+.5*cos(6.2832*(a.g-turn)),2.);
  float lit=a.a*(.2+rest+1.1*flash)*(.5+rest+.6*near)*more;
  vec3 c=mix(rainbow(a.b+turn*.8),vec3(1.),.3+.4*flash*near);
  float sheen=(.09+.15*lean)*(.35+.65*near);vec3 soft=rainbow(dot(u,vec2(.8,.55))+dot(t,vec2(.5,.4)));
  if(kind>2.5){
    // raised lines like a fingerprint: rings around a few points that push each other aside. A side that faces the light is bright, the other one gets a little shadow
    vec2 q=u*vec2(1.,1.4)+.022*vec2(sin(u.y*11.+u.x*4.),sin(u.x*9.-u.y*5.));
    vec2 a1=q-vec2(.52,.66),a2=q-vec2(.1,.12),a3=q-vec2(.95,1.28);float d1=length(a1),d2=length(a2)+.22,d3=length(a3)+.24;
    vec3 w=exp(-16.*vec3(d1,d2,d3));float all3=w.x+w.y+w.z,d=-log(all3)/16.;vec2 n=(w.x*a1/(d1+.001)+w.y*a2/(length(a2)+.001)+w.z*a3/(length(a3)+.001))/all3;
    vec2 to=(l-u)*vec2(1.,1.4)+t*.5+vec2(.0001);float face=dot(n,normalize(to)),wave=sin(d*700.)*face,far=exp(-dot(to,to)*1.6);
    float hi=max(wave,0.),lo=max(-wave,0.);vec3 tint=mix(rainbow(d*1.6+turn*.8),vec3(1.),.45);
    float bright=hi*(.09+.44*far),dark=lo*(.05+.15*far),all=clamp(sheen+bright+dark,0.,1.);
    gl_FragColor=vec4((soft*sheen+tint*bright)/(sheen+bright+dark+.0001)*all,all);return;
  }
  float o=clamp(sheen+lit,0.,1.)*where;
  gl_FragColor=vec4(mix(soft,c,lit/(sheen+lit+.0001))*o,o);
}`

// a holo shines in the art behind Pikachu, not on it: the outline of what stands in front, read from the picture. Some have it on their silver border too
const ART: Record<string, { front: string; border?: number; around?: boolean; soft?: number }> = {
  // the whole card is foil: the art and the border sparkle the most, the part with the text less
  classic: { front: '', soft: 0.3, border: 40 },
  go: { front: 'M74 148L123 152L193 172L242 193L270 211L263 265L249 310L291 312L312 300L305 274L312 250L326 211L347 193L375 172L438 163L501 155L564 157L606 175L557 190L480 202L480 250L494 274L501 350L487 373L473 395L494 409L466 420L410 425L382 466L361 466L319 418L305 373L263 350L256 332L200 325L221 285L221 272L109 262L102 225L74 160ZM550 384L592 374L683 380L683 472L578 472L550 430Z' },
  calendar: { front: 'M381 101L551 101L536 120L501 131L471 135L446 146L441 161L456 186L461 211L481 231L521 246L561 246L566 231L571 206L576 186L581 161L586 141L606 126L626 141L631 171L631 206L621 226L606 240L591 256L581 276L591 306L601 336L611 361L621 376L606 396L591 416L581 436L591 461L576 474L541 469L511 461L471 445L451 436L426 466L406 472L381 456L376 436L391 411L376 386L371 356L361 326L351 306L311 301L266 291L251 276L266 246L286 221L321 211L346 206L311 186L306 161L306 139L331 146L351 161L371 186L381 206L391 181L371 156L371 121ZM161 101L201 101L211 126L246 136L251 166L251 216L231 236L221 256L181 263L141 254L126 236L106 226L96 206L106 186L111 166L101 151L121 141L156 136ZM101 351L161 351L201 366L226 386L216 416L201 440L171 466L141 478L101 466L86 436L91 396L86 366Z' },
  // a reverse holo is the other way: everything but the art
  reverse: { front: 'M56 98H680V485H56Z', around: true },
  mcd23: { front: 'M281 291L271 310L276 331L331 351L341 376L356 396L391 420L441 396L461 376L506 352L506 331L491 300L471 280L481 262L486 216L456 216L446 262L396 221L371 196L321 205L341 270L311 285Z', border: 28 },
  mcd24: { front: 'M226 101L256 101L246 156L281 176L291 206L296 250L301 206L311 176L331 176L326 216L331 254L361 250L371 221L411 214L416 250L406 264L426 288L461 296L481 262L481 206L536 171L591 121L606 121L601 206L551 226L521 256L501 275L491 300L491 340L506 356L526 376L526 393L441 385L421 398L396 418L361 418L311 398L321 376L291 356L261 338L241 306L201 275L216 256L226 216L211 176L201 131Z', border: 28 },
}
const behind = (name: string) => {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, { front, border: b, around, soft } = ART[name]
  c.width = W; c.height = H; g.fillStyle = g.strokeStyle = '#fff'
  if (around) g.fillRect(0, 0, W, H); else if (soft) { g.fillRect(90, 133, 556, 393); g.lineWidth = b! * 2; g.strokeRect(0, 0, W, H); g.globalAlpha = soft; g.globalCompositeOperation = 'destination-over'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; return c } else g.fillRect(59, 101, 616, 379)
  g.globalCompositeOperation = 'destination-out'; g.filter = 'blur(1.5px)'; g.fill(new Path2D(front)); g.filter = 'none'; g.globalCompositeOperation = 'source-over'
  if (b) { g.lineWidth = b * 2; g.strokeRect(0, 0, W, H) }
  return c
}
const load = async (u: string) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.referrerPolicy = 'no-referrer'; i.src = u; await i.decode(); return i }
const arts = new Map<string, Promise<TexImageSource>>()
const art = (kind: string) => {
  if (!arts.has(kind)) arts.set(kind, (async () => {
    const c = document.createElement('canvas'), g = c.getContext('2d')!
    c.width = W; c.height = H
    if (kind === 'friend') g.drawImage(await load(FRIEND), 0, 0, W, H); else DRAW[kind]?.(g, chance(11))
    return c
  })())
  return arts.get(kind)!
}

// gives back how to draw it for a tilt, and how to throw it away. where: the picture that marks the places that shine, none is everywhere
export function holo(canvas: HTMLCanvasElement, where: string, kind: string) {
  canvas.width = W; canvas.height = H
  const gl = canvas.getContext('webgl', { antialias: false, depth: false, premultipliedAlpha: true })
  let ready = false, gone = false, last = ''
  if (!gl) return { draw: () => {}, end: () => {} }
  const program = gl.createProgram()!
  for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, PIXEL]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(program, s) }
  gl.linkProgram(program); gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0)
  const texture = (unit: number, name: string, from: TexImageSource | null) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    if (from) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([200, 200, 200, 255]))
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    gl.uniform1i(gl.getUniformLocation(program, name), unit)
  }
  const tilt = gl.getUniformLocation(program, 't')
  Promise.all([art(kind), where.startsWith('art:') ? behind(where.slice(4)) : where ? load(where).catch(() => null) : null]).then(([pattern, map]) => {
    if (gone) return
    texture(0, 'art', pattern); texture(1, 'map', map)
    gl.uniform1f(gl.getUniformLocation(program, 'kind'), { friend: 2, mirror: 1, ridges: 3, metal: 4 }[kind] ?? 0); gl.uniform1f(gl.getUniformLocation(program, 'up'), +['stripes', 'pillar', 'stars'].includes(kind)); gl.uniform1f(gl.getUniformLocation(program, 'rest'), kind === 'bursts' ? 0.2 : 0); gl.uniform1f(gl.getUniformLocation(program, 'more'), { dust: 1.9, stars: 1.7 }[kind] ?? 1)
    ready = true
  }).catch(() => {}) // then the card just has no holo
  return {
    draw: (x: number, y: number) => {
      const now = x.toFixed(3) + y.toFixed(3)
      if (!ready || now === last) return
      last = now; gl.uniform2f(tilt, x, y); gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    end: () => { gone = true; ready = false; gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove() },
  }
}

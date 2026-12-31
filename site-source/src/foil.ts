// the holo patterns, drawn as tiles that repeat: the light only sparkles where the tile is filled. Vectors, so they stay sharp when u zoom in
const chance = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const N = 300
const f = (n: number) => n.toFixed(1)
// what sticks out on one side of the tile comes back in on the other side
const wrap = (x: number, y: number, r: number, draw: (x: number, y: number) => string) => {
  const xs = [x, ...(x < r ? [x + N] : x > N - r ? [x - N] : [])], ys = [y, ...(y < r ? [y + N] : y > N - r ? [y - N] : [])]
  return xs.flatMap(a => ys.map(b => draw(a, b))).join('')
}
const star = (x: number, y: number, r: number, points: number, deep: number, turn: number) => Array.from({ length: points * 2 }, (_, i) => { const a = turn + (i * Math.PI) / points, q = i % 2 ? r * deep : r; return `${f(x + Math.cos(a) * q)},${f(y + Math.sin(a) * q)}` }).join(' ')

const TILES: Record<string, (rnd: () => number) => string> = {
  // bubbles and planets of all sizes, some with a ring or a soft tail
  cosmos: rnd => Array.from({ length: 95 }, (_, i) => {
    const r = i < 9 ? 11 + rnd() * 13 : 1.2 + rnd() ** 2 * 9, o = f(0.3 + rnd() * 0.7), ring = rnd() < 0.25, a = rnd() * 6.3
    return wrap(rnd() * N, rnd() * N, r * 3, (x, y) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" ${ring ? `fill="none" stroke="#fff" stroke-width="${f(r * 0.3)}"` : ''} opacity="${o}"/>` + (r > 11 ? `<path d="M${f(x)} ${f(y)}q${f(Math.cos(a) * r * 1.6)} ${f(Math.sin(a) * r * 1.6)} ${f(Math.cos(a + 0.7) * r * 2.8)} ${f(Math.sin(a + 0.7) * r * 2.8)}" fill="none" stroke="#fff" stroke-width="${f(r * 0.35)}" stroke-linecap="round" opacity=".35"/>` : ''))
  }).join(''),
  // shards: every piece of broken ice catches the light on its own
  ice: rnd => {
    const n = 6, s = N / n, off = Array.from({ length: n * n }, () => [rnd() * 0.8 - 0.4, rnd() * 0.8 - 0.4])
    const at = (i: number, j: number) => { const o = off[((j + n) % n) * n + ((i + n) % n)]; return `${f((i + 0.5 + o[0]) * s)},${f((j + 0.5 + o[1]) * s)}` }
    let out = ''
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const o = [f(0.12 + rnd() * 0.88), f(0.12 + rnd() * 0.88)], cut = rnd() < 0.5
      for (const [dx, dy] of [[0, 0], [-N, 0], [0, -N], [-N, -N]]) {
        const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)].map((p, k) => { const [x, y] = p.split(',').map(Number); void k; return `${f(x + dx)},${f(y + dy)}` })
        out += `<polygon points="${a} ${b} ${cut ? c : d}" opacity="${o[0]}"/><polygon points="${cut ? `${a} ${c} ${d}` : `${b} ${c} ${d}`}" opacity="${o[1]}"/>`
      }
    }
    return out
  },
  stars: rnd => Array.from({ length: 58 }, () => { const r = 3 + rnd() ** 2 * 15, o = f(0.35 + rnd() * 0.65), t = rnd() * 6; return wrap(rnd() * N, rnd() * N, r, (x, y) => `<polygon points="${star(x, y, r, 5, 0.42, t)}" opacity="${o}"/>`) }).join(''),
  starlight: rnd => Array.from({ length: 110 }, (_, i) => { const r = i < 26 ? 8 + rnd() * 13 : 1 + rnd() * 2, o = f(0.35 + rnd() * 0.65); return wrap(rnd() * N, rnd() * N, r, (x, y) => i < 26 ? `<polygon points="${star(x, y, r, 4, 0.16, 0)}" opacity="${o}"/>` : `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" opacity="${o}"/>`) }).join(''),
  sequin: rnd => Array.from({ length: 15 * 16 }, (_, i) => { const row = Math.floor(i / 15), o = f(0.12 + rnd() * 0.88); return wrap(((i % 15) + (row % 2) / 2 + 0.25) * 20, (row + 0.5) * 18.75, 9, (x, y) => `<circle cx="${f(x)}" cy="${f(y)}" r="8.6" opacity="${o}"/>`) }).join(''),
  ripple: () => Array.from({ length: 15 }, (_, i) => `<circle cx="150" cy="150" r="${i * 15 + 5}" fill="none" stroke="#fff" stroke-width="${i % 2 ? 3 : 6}" opacity="${i % 2 ? 0.45 : 0.9}"/>`).join(''),
  // a ball in rows, every other row moved by a half
  balls: rnd => Array.from({ length: 18 }, (_, i) => {
    const row = Math.floor(i / 3), o = f(0.55 + rnd() * 0.45), r = 19
    return wrap(((i % 3) + (row % 2) / 2 + 0.25) * 100, (row + 0.5) * 50, r + 2, (x, y) => `<g opacity="${o}" transform="translate(${f(x)} ${f(y)})"><path d="M-${r} -2.500A${r} ${r} 0 0 1 ${r} -2.500H7A7 7 0 0 0 -7 -2.500Z"/><path d="M-${r} 2.500A${r} ${r} 0 0 0 ${r} 2.500H7A7 7 0 0 1 -7 2.500Z" opacity=".5"/><circle r="4"/></g>`)
  }).join(''),
}
// which tile, and how wide it is on the card
const kind = (foil: string): [string, number] | null => {
  if (/cosmos/i.test(foil)) return ['cosmos', 46]
  if (/ice/i.test(foil)) return ['ice', 72]
  if (/starlight/i.test(foil)) return ['starlight', 46]
  if (/star/i.test(foil)) return ['stars', 48]
  if (/sequin/i.test(foil)) return ['sequin', 60]
  if (/ripple/i.test(foil)) return ['ripple', 130]
  if (/ball/i.test(foil)) return ['balls', 44]
  return null // a plain holo has its texture in the picture already, it only gets the colors
}
const made = new Map<string, string>()
export function pattern(foil: string): React.CSSProperties | undefined {
  const k = kind(foil)
  if (!k) return
  if (!made.has(k[0])) made.set(k[0], `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${N} ${N}" width="${N}" height="${N}" fill="#fff">${TILES[k[0]](chance(7))}</svg>`)}")`)
  return { maskImage: made.get(k[0]), WebkitMaskImage: made.get(k[0]), maskSize: `${k[1]}% auto`, WebkitMaskSize: `${k[1]}% auto`, maskPosition: '50% 20%', WebkitMaskPosition: '50% 20%' }
}

// the one big Friend Ball in the text box of the card, traced from the real one: its patches, the belt with a ring around the button, and the lower shell
const ring = (from: number, to: number) => `<clipPath id="k${from}"><rect y="${from}" width="733" height="${to - from}"/></clipPath><circle clip-path="url(#k${from})" cx="366" cy="692" r="61" fill="none" stroke="#fff" stroke-width="20"/>`
export const FRIEND = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="733" height="1024" viewBox="0 0 733 1024"><g fill="#fff"><ellipse cx="365" cy="571" rx="17" ry="17"/><ellipse cx="309" cy="593" rx="25" ry="18" transform="rotate(42 309 593)"/><ellipse cx="421" cy="593" rx="25" ry="18" transform="rotate(-42 421 593)"/><ellipse cx="264" cy="635" rx="24" ry="15" transform="rotate(8 264 635)"/><ellipse cx="466" cy="635" rx="24" ry="15" transform="rotate(-8 466 635)"/><circle cx="366" cy="693" r="31"/><path d="M205 666H312V688H202ZM526 666H420V688H529ZM202 708H312V722H205ZM529 708H420V722H526ZM231 746H296A89 89 0 0 0 436 746H499A141 141 0 0 1 231 746Z"/></g>${ring(615, 688)}${ring(708, 770)}</svg>`)}`

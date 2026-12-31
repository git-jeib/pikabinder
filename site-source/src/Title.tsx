import { slow } from './slow'
import { useEffect, useRef } from 'react'

// sharp, slanted letters made of straight thick lines
const LETTERS = [
  'M8 42 11 13H21L25 20 21 28 9 30',
  'M34 25 32 42M35.500 11 35 17',
  'M47 9 43.500 42M59 22 46 32 57 42',
  'M79 23 77 42M79 26 68 24 62 32 65 40 78 38',
  'M91.500 9 88 42M90 27 99 24 105 29 103.500 37 97 42 88 41',
  'M114 25 112 42M115.500 11 115 17',
  'M124 24 122 42M123 29 132 24 137 28 135 42',
  'M163.500 9 160 42M161.500 26 151 24 145 32 148 40 160 39',
  'M170.500 33 186 31 183 25 176 24 170 32 173 41 184 40',
  'M197 24 195 42M196 31 201 25 208 25',
]
const ARCS = ['M-4 25 1 21-1 17 5 12 3 7 10 3', 'M66 14 71 9 74 13 80 6 84 11 90 5', 'M171 15 176 10 179 14 186 7 189 12 197 8', 'M214 27 218 32 215 36 219 42 213 48', 'M121 51 128 48 132 52 140 48', 'M20 51 27 48 31 52 39 48']

// phones and tablets: the arcs jump between on and off, at the same times as the animation in binder.css. An animation keeps the phone drawing
// the whole screen all the time, also between two flickers. This only does something at the moment it changes
const LOOP = 3600, OFF = [[0.89, 0.92], [0.95, 1]], SHIFT = [0, 1300, 2400]
function flicker(svg: SVGSVGElement) {
  const arcs = [...svg.querySelectorAll<SVGPathElement>('.arcs path')], start = performance.now(), head = svg.closest('.head')
  let later = 0
  const step = () => {
    if (slow()) return arcs.forEach(a => { a.style.opacity = '' }) // no flicker on slow phones
    const on = head ? head.classList.contains('on') : !document.querySelector('.head.on'); // the one in the head, or the one on the cover
    let next = LOOP
    arcs.forEach((a, i) => {
      const n = i + 1, at = (performance.now() - start + SHIFT[n % 3 ? n % 2 ? 0 : 1 : 2]) % LOOP
      const o = OFF.some(([from, to]) => at >= from * LOOP && at < to * LOOP) ? '.15' : ''
      if (on && a.style.opacity !== o) a.style.opacity = o
      for (const t of OFF.flat()) if (t * LOOP > at) next = Math.min(next, t * LOOP - at)
    })
    later = window.setTimeout(step, next + 1)
  }
  step()
  return () => clearTimeout(later)
}

// the site title as an electric VTuber-style logo
export function Title({ className }: { className?: string }) {
  const ref = useRef<SVGSVGElement>(null)
  useEffect(() => { if (matchMedia('(pointer:coarse)').matches && !matchMedia('(prefers-reduced-motion:reduce)').matches) return flicker(ref.current!) }, [])
  return (
  <svg ref={ref} viewBox="-7 -1 231 57" className={`title ${className ?? ''}`} role="img" aria-label="Pikabinder" fill="none" strokeLinejoin="miter" strokeMiterlimit="3">
    <defs>
      <linearGradient id="title" gradientUnits="userSpaceOnUse" x1="0" y1="8" x2="0" y2="44">
        <stop offset="0" stopColor="#ffc14d" /><stop offset=".5" stopColor="#ff5c7a" /><stop offset="1" stopColor="#c03bff" />
      </linearGradient>
      <g id="word">{LETTERS.map(d => <path key={d} d={d} />)}</g>
      <clipPath id="top"><path d="M-7-1H224V24L204 29 207 25 176 31 179 27 144 32 148 27 112 31 115 27 80 32 84 27 48 32 52 27 20 32 24 27-7 31Z" /></clipPath>
    </defs>
    <use href="#word" stroke="#2a1650" strokeWidth="16" strokeLinecap="square" />
    <use href="#word" stroke="#fff" strokeWidth="11.500" strokeLinecap="square" />
    <use href="#word" stroke="url(#title)" strokeWidth="7.500" />
    {/* lighter upper half with a zigzag edge, like a flash through the word */}
    <use href="#word" stroke="#fff" strokeOpacity=".32" strokeWidth="7.500" clipPath="url(#top)" />
    <g className="arcs" strokeLinejoin="round" strokeLinecap="round">
      {ARCS.map(d => <path key={d} d={d} stroke="#19c8f5" strokeWidth="2.200" />)}
    </g>
  </svg>
  )
}

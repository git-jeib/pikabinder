import { useState } from 'react'
import { Astronaut } from './Astronaut'
import { Window } from './Window'

// the same stars every time: a simple number sequence instead of real chance
let seed = 7
const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const STARS = Array.from({ length: 170 }, () => ({ x: next() * 100, y: next() * 100, r: 0.4 + next() ** 5 * 1.5, o: 0.25 + next() * 0.7, c: ['#fff', '#fff', '#bcd4ff', '#ffe9b8'][Math.floor(next() * 4)] }))

// one trip: where it comes in and leaves (height of its middle in % of the screen), how much it turns, and how close it is:
// near (big and fast), far away (small and slow) or in between, and on the way it drifts a bit closer or further
// On upright screens it stays above the binder, or u would never see it; on wide ones that's every second trip
const NEAR = [0.5, 0.95, 0.2, 0.6, 0.24, 0.85]
const trip = (n: number) => {
  const r = Math.random, tall = innerWidth < innerHeight, edge = tall || n % 2 === 1, y = () => (edge ? 7 + r() * 8 : 15 + r() * 55)
  const near = NEAR[n % NEAR.length] * (tall ? 0.75 : 1), other = near * (0.65 + r() * 0.2), closer = r() < 0.5
  return { n, back: n % 2 === 1, wait: n ? 7 : 3, time: 34 - near * 17, from: y(), to: y(), spin: (r() < 0.5 ? -1 : 1) * (12 + r() * 22), a: closer ? other : near, b: closer ? near : other }
}

// the background: a round spaceship window with stars. Now and then the astronaut floats by outside. Looks are in binder.css
export function Space({ w, h }: { w: number; h: number }) {
  const [t, setTrip] = useState(() => trip(0))
  return (
    <div className="space" aria-hidden>
      <svg className="stars">{STARS.map((s, i) => <circle key={i} cx={`${s.x}%`} cy={`${s.y}%`} r={s.r} fill={s.c} opacity={s.o} />)}</svg>
      <div className={`astro ${t.back ? 'back' : ''}`} onAnimationEnd={e => e.target === e.currentTarget && setTrip(trip(t.n + 1))}
        style={{ '--from': `${t.from}vh`, '--to': `${t.to}vh`, '--spin': `${t.spin}deg`, '--a': t.a, '--b': t.b, '--wait': `${t.wait}s`, '--time': `${t.time}s` } as React.CSSProperties}><Astronaut /></div>
      <Window w={w} h={h} />
    </div>
  )
}

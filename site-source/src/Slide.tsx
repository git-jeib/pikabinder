import { useLayoutEffect, useRef } from 'react'
import { calm } from './bolts'

// a few choices next to each other in a row: the light behind the chosen one slides over
export function Slide<T extends string>({ all, value, label, onPick }: { all: readonly T[]; value: T; label: string; onPick: (v: T) => void }) {
  const box = useRef<HTMLDivElement>(null), was = useRef<{ left: string; width: string } | null>(null)
  useLayoutEffect(() => {
    const b = box.current!.querySelector<HTMLElement>('[aria-pressed=true]')!, light = box.current!.querySelector('i')!
    const put = () => { const to = { left: `${b.offsetLeft}px`, width: `${b.offsetWidth}px` }; Object.assign(light.style, to); return to }
    const from = was.current, to = put()
    if (from && !calm()) light.animate([from, to], { duration: 180, easing: 'ease-out' })
    was.current = to
    const o = new ResizeObserver(() => { was.current = put() })
    o.observe(box.current!)
    return () => o.disconnect()
  }, [value])
  return <div className="slide" ref={box} role="group" aria-label={label}><i aria-hidden />{all.map(o => <button key={o} type="button" aria-pressed={o === value} onMouseDown={e => e.preventDefault()} onClick={() => onPick(o)}>{o}</button>)}</div>
}

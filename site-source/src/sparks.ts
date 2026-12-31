import { slow } from './slow'

// a small burst of zigzag sparks where the page was clicked
const COLORS = ['#ffc14d', '#19c8f5', '#ff5c7a', '#c03bff']

export function sparks(x: number, y: number) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return
  const many = slow() ? 4 : 10
  for (let i = 0; i < many; i++) {
    const e = document.createElement('i'), turn = (i * 360) / many + Math.random() * 24, far = 65 + Math.random() * 55
    e.className = 'spark'
    e.style.cssText = `left:${x}px;top:${y}px;background:${COLORS[i % COLORS.length]}`
    document.body.append(e)
    const at = (d: number, size: number) => `translate(-50%,-50%) rotate(${turn}deg) translateY(${-d}px) scale(${size})`
    e.animate([{ transform: at(8, 0.4), opacity: 1 }, { transform: at(far * 0.8, 1), opacity: 1, offset: 0.55 }, { transform: at(far, 0.2), opacity: 0 }], { duration: 480 + Math.random() * 180, easing: 'cubic-bezier(.1,.7,.3,1)' }).onfinish = () => e.remove()
  }
}

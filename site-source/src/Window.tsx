// A simple round spaceship window: the dark wall around it and one thin rim. w, h: size of the screen
export function Window({ w, h }: { w: number; h: number }) {
  const x = w / 2, y = h * 0.4, r = Math.max(h * 0.53, w * 0.56)
  return (
    <svg className="window" width={w} height={h}>
      <path d={`M0 0H${w}V${h}H0ZM${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`} fill="#141823" fillRule="evenodd" />
      <circle cx={x} cy={y} r={r + 5} fill="none" stroke="#252b3b" strokeWidth="10" />
      <circle cx={x} cy={y} r={r} fill="none" stroke="#4d5873" strokeWidth="1.5" />
    </svg>
  )
}

// A round spaceship window: the dark wall, a metal ring with a rubber seal, and thick glass with soft reflections.
// Everything stands still, so it's drawn once. w, h: size of the screen
export function Window({ w, h }: { w: number; h: number }) {
  const x = w / 2, y = h * 0.4, r = Math.max(h * 0.53, w * 0.56), s = Math.min(w, h)
  // a band of light over the glass, from the top to the lower left. at: where it crosses the top, wide: how wide it is
  const band = (at: number, wide: number) => `M${w * at} ${-h * 0.1}h${w * wide}L${w * (at + wide) - h * 0.62} ${h * 1.1}h${-w * wide}Z`
  return (
    <svg className="window" width={w} height={h}>
      <defs>
        <clipPath id="pane"><circle cx={x} cy={y} r={r} /></clipPath>
        <filter id="haze" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={s * 0.022} /></filter>
        {/* thick glass: clear in the middle, bluish and brighter where u look through its side */}
        <radialGradient id="thick" gradientUnits="userSpaceOnUse" cx={x} cy={y} r={r}>
          <stop offset=".74" stopColor="#6f93d8" stopOpacity="0" /><stop offset=".9" stopColor="#6f93d8" stopOpacity=".07" /><stop offset=".972" stopColor="#8fb0ee" stopOpacity=".2" /><stop offset=".985" stopColor="#0a0f1e" stopOpacity=".5" /><stop offset="1" stopColor="#04060d" stopOpacity=".85" />
        </radialGradient>
        <linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#cfe0ff" stopOpacity=".13" /><stop offset=".55" stopColor="#cfe0ff" stopOpacity=".05" /><stop offset="1" stopColor="#cfe0ff" stopOpacity=".09" /></linearGradient>
        <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#59647f" /><stop offset=".45" stopColor="#262d3f" /><stop offset=".8" stopColor="#39425a" /><stop offset="1" stopColor="#4c5670" /></linearGradient>
      </defs>
      <g clipPath="url(#pane)">
        <g filter="url(#haze)" fill="url(#sheen)"><path d={band(0.2, 0.15)} /><path d={band(0.39, 0.035)} /><path d={band(0.98, 0.09)} /></g>
        <circle cx={x} cy={y} r={r} fill="url(#thick)" />
      </g>
      <path d={`M0 0H${w}V${h}H0ZM${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`} fill="#141823" fillRule="evenodd" />
      <g fill="none">
        <circle cx={x} cy={y} r={r + 2} stroke="#07090f" strokeWidth="5" />
        <circle cx={x} cy={y} r={r + 11} stroke="url(#metal)" strokeWidth="13" />
        <circle cx={x} cy={y} r={r + 5} stroke="#8d9bbd" strokeOpacity=".55" />
        <circle cx={x} cy={y} r={r + 18} stroke="#05070c" strokeOpacity=".7" strokeWidth="2" />
      </g>
    </svg>
  )
}

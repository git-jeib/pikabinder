import { Title } from './Title'

// electric symbols, each drawn around 0,0 in a space of about 60 x 60
const BOLT = 'M8-30-16 4H-2L-9 30 16-6H2Z', ZIGZAG = 'M-30 8-18-8-8 8 4-8 14 8 26-8'
const BURST = 'M0-28V-13M0 13V28M-28 0H-13M13 0H28M-20-20-10-10M10 10 20 20M20-20 10-10M-10 10-20 20'
const RING = 'M0-26A26 26 0 1 1-.1-26ZM5-17-10 3H-1L-5 17 10-3H1Z'
// symbol, x, y, turn, size. Only a few, so the logo in the middle stands out
const MARKS: [string, number, number, number, number][] = [
  [BOLT, 130, 125, -14, 1.7], [RING, 400, 135, 12, 1.45], [ZIGZAG, 268, 215, -8, 1.3],
  [BURST, 135, 610, 0, 1.3], [ZIGZAG, 270, 555, 8, 1.2], [BOLT, 400, 635, 14, 1.7],
]
const marks = MARKS.map(([d, x, y, turn, size], i) => <path key={i} d={d} strokeWidth={4.5 / size / 0.86} transform={`translate(${x} ${y * 0.805}) rotate(${turn}) scale(${size * 0.86})`} />)

// the front of the closed binder: symbols pressed into the yellow (a dark upper edge and a light lower edge make them look deep)
export const Cover = () => (
  <div className="front-side">
    <svg className="engraved" viewBox="0 0 520 620" preserveAspectRatio="xMidYMid slice" fill="none" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <g stroke="#fff2a8" transform="translate(1.6 2)">{marks}</g>
      <g stroke="#a87400" transform="translate(-.8 -1)">{marks}</g>
      <g stroke="#eab70a">{marks}</g>
    </svg>
    <Title className="h-auto w-[74%]" />
  </div>
)

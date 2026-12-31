import { Title } from './Title'

// electric symbols, each drawn around 0,0 in a space of about 60 x 60
const BOLT = 'M8-30-16 4H-2L-9 30 16-6H2Z', ZIGZAG = 'M-30 8-18-8-8 8 4-8 14 8 26-8'
const RING = 'M0-26A26 26 0 1 1-.1-26ZM5-17-10 3H-1L-5 17 10-3H1Z'
// symbol, x, y, turn, size. Only a few, so the logo in the middle stands out
const MARKS: [string, number, number, number, number][] = [
  [BOLT, 130, 125, -14, 1.7], [RING, 400, 135, 12, 1.45], [ZIGZAG, 268, 215, -8, 1.3],
  [ZIGZAG, 255, 600, 8, 1.2], [BOLT, 135, 620, 14, 1.7],
]
const marks = MARKS.map(([d, x, y, turn, size], i) => <path key={i} d={d} strokeWidth={4.5 / size / 0.86} transform={`translate(${x} ${y * 0.805}) rotate(${turn}) scale(${size * 0.86})`} />)

// the QR code of the site: pikabinder.vercel.app, 25 x 25 squares
const CODE = 'M0 0h7v1h-7zM8 0h2v1h-2zM11 0h3v1h-3zM18 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h1v1h-1zM10 1h2v1h-2zM13 1h1v1h-1zM18 1h1v1h-1zM24 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM10 2h1v1h-1zM12 2h2v1h-2zM18 2h1v1h-1zM20 2h3v1h-3zM24 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM8 3h2v1h-2zM11 3h4v1h-4zM18 3h1v1h-1zM20 3h3v1h-3zM24 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM10 4h3v1h-3zM14 4h3v1h-3zM18 4h1v1h-1zM20 4h3v1h-3zM24 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM9 5h1v1h-1zM11 5h3v1h-3zM18 5h1v1h-1zM24 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h7v1h-7zM8 7h1v1h-1zM10 7h3v1h-3zM16 7h1v1h-1zM0 8h1v1h-1zM2 8h2v1h-2zM5 8h3v1h-3zM11 8h1v1h-1zM14 8h1v1h-1zM16 8h1v1h-1zM18 8h1v1h-1zM21 8h1v1h-1zM23 8h2v1h-2zM0 9h6v1h-6zM9 9h1v1h-1zM11 9h1v1h-1zM14 9h1v1h-1zM16 9h2v1h-2zM19 9h1v1h-1zM21 9h2v1h-2zM2 10h1v1h-1zM5 10h2v1h-2zM9 10h3v1h-3zM14 10h1v1h-1zM16 10h2v1h-2zM19 10h4v1h-4zM1 11h1v1h-1zM8 11h2v1h-2zM11 11h1v1h-1zM13 11h1v1h-1zM15 11h2v1h-2zM18 11h1v1h-1zM21 11h3v1h-3zM0 12h2v1h-2zM4 12h1v1h-1zM6 12h5v1h-5zM12 12h4v1h-4zM18 12h1v1h-1zM20 12h3v1h-3zM4 13h1v1h-1zM8 13h2v1h-2zM11 13h2v1h-2zM15 13h6v1h-6zM23 13h2v1h-2zM1 14h1v1h-1zM4 14h3v1h-3zM8 14h1v1h-1zM11 14h1v1h-1zM13 14h1v1h-1zM16 14h4v1h-4zM21 14h3v1h-3zM0 15h1v1h-1zM3 15h1v1h-1zM5 15h1v1h-1zM9 15h1v1h-1zM11 15h1v1h-1zM19 15h1v1h-1zM24 15h1v1h-1zM2 16h2v1h-2zM5 16h3v1h-3zM12 16h1v1h-1zM14 16h1v1h-1zM16 16h5v1h-5zM22 16h2v1h-2zM8 17h2v1h-2zM15 17h2v1h-2zM20 17h1v1h-1zM22 17h3v1h-3zM0 18h7v1h-7zM8 18h1v1h-1zM13 18h2v1h-2zM16 18h1v1h-1zM18 18h1v1h-1zM20 18h5v1h-5zM0 19h1v1h-1zM6 19h1v1h-1zM8 19h1v1h-1zM11 19h1v1h-1zM13 19h4v1h-4zM20 19h2v1h-2zM0 20h1v1h-1zM2 20h3v1h-3zM6 20h1v1h-1zM9 20h1v1h-1zM13 20h2v1h-2zM16 20h5v1h-5zM23 20h1v1h-1zM0 21h1v1h-1zM2 21h3v1h-3zM6 21h1v1h-1zM8 21h2v1h-2zM17 21h2v1h-2zM20 21h5v1h-5zM0 22h1v1h-1zM2 22h3v1h-3zM6 22h1v1h-1zM8 22h2v1h-2zM14 22h2v1h-2zM18 22h4v1h-4zM23 22h1v1h-1zM0 23h1v1h-1zM6 23h1v1h-1zM9 23h6v1h-6zM17 23h1v1h-1zM19 23h4v1h-4zM0 24h7v1h-7zM8 24h1v1h-1zM11 24h1v1h-1zM19 24h6v1h-6z'
// the same three colors as the symbols, but filled
const code = <path d={CODE} transform="translate(352 446) scale(4)" />

// the front of the closed binder: symbols pressed into the yellow (a dark upper edge and a light lower edge make them look deep)
export const Cover = () => (
  <div className="front-side">
    <svg className="engraved" viewBox="0 0 520 620" preserveAspectRatio="xMidYMid slice" fill="none" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <g stroke="#fff2a8" transform="translate(1.6 2)">{marks}</g><g fill="#fff2a8" stroke="none" transform="translate(1.6 2)">{code}</g>
      <g stroke="#a87400" transform="translate(-.8 -1)">{marks}</g><g fill="#a87400" stroke="none" transform="translate(-.8 -1)">{code}</g>
      <g stroke="#eab70a">{marks}</g><g fill="#eab70a" stroke="none">{code}</g>
    </svg>
    <Title className="h-auto w-[74%]" />
  </div>
)

// The numbers that get changed the most, all in one place. Colors, the hover speed and the space between the pockets are at the top of binder.css

// how long things take, in ms
export const ZIP_MS = 850 // the zipper
export const FOLD_MS = 650 // the cover opens or closes
export const TURN_MS = 950 // a page turns
export const OUT_MS = 280 // a tapped card slides out of its sleeve
export const FLY_MS = 380 // and flies to the middle, or back

// the binder. Sizes in px on a computer; phones and tablets show everything a bit smaller, see SMALLER
export const LEAN = Math.PI / 10 // how far an open binder is from flat: each half stands up by half of this, so 9 degrees or 5% closed
export const EDGE = 22 // black rim between the page and the zipper
export const COVER = 18 // how thick a cover is
export const RIM = 7 // how far the yellow sticks out past the black
export const SPINE = 32 // half of the back
export const SHUT = 60 // how thick the closed binder is
export const TILT = -0.1 // how far the open binder leans back
export const SHOW = { x: -0.12, y: -0.4 } // how the closed binder is turned, so its side can be seen
export const SMALLER = { phone: 0.62, tablet: 0.85 }

// room above and below the binder: [top, bottom]. The bar with the logo is as high as the first one, see .head in binder.css
export const PC = [66, 40], BAR = [86, 40], PHONE = [66, 60] // BAR: upright tablets

// loading: so many pages at a time, the next ones when only NEXT_AT are left, and so many pictures at once
export const PAGES = 5, NEXT_AT = 2, AT_ONCE = 2

// what a worn card is worth less than a Near Mint one, in %. The database counts with the same numbers: change them there too, in worth_now and rebuild
export const LESS: Record<string, number> = { LP: 15, MP: 25, HP: 40, DMG: 60 }

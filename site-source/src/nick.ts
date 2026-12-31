// what collectors call a card, so the search finds it by that name too
type Named = { n: string; s: string; c: string }
const on = (s: string, ...numbers: string[]) => (c: Named) => c.s === s && numbers.includes(c.c.split('/')[0].replace(/^0+/, ''))
// by the whole number on the card
const no = (list: string) => { const all = new Set(list.split(' ')); return (c: Named) => all.has(c.c) }
// more art than frame: illustration rares, character rares and the ones that are like them
const ALT = '132/106 238/191 234/193 277/217 276/217 764/742 126/103 127/103 149/128 150/128 222/184 223/184 TG05 TG16 TG17 101/095 SM168 205/172 173/165 054/049 241/236 073/071 160/159'
const NICKS: [string, ...((c: Named) => boolean)[]][] = [
  ['Burgerchu Burger Chu', on('MEGA Promos', '20')],
  ['Treekachu Tree Chu', on('Ascended Heroes', '276'), on('Start Deck 100 Battle Collection', '764')],
  ['Chonkachu Fat Chu Chunky', on('Vivid Voltage', '44', '188'), on('Amazing Volt Tackle', '31', '114'), on('VMAX Climax', '46'), on('25th Anniversary Golden Box', '6')],
  ['Rainbow', on('Vivid Voltage', '188'), on('Amazing Volt Tackle', '114')],
  ['Van Gogh', c => c.n === 'Pikachu with Grey Felt Hat'],
  ['Munch Scream', on('Sun & Moon Promos', '288')],
  // from the Japanese stamp box, together with Cramorant
  ['Beauty Looking Back Stamp Box Cramorant', on('Sword & Shield Promos', '227')],
  ['Painting', c => /Felt Hat|at the Museum/.test(c.n), on('Sun & Moon Promos', '288'), on('Sword & Shield Promos', '227')],
  ['Gold Star', c => c.n === 'Pikachu ☆'],
  ['Birthday', c => /^_+'s Pikachu$/.test(c.n)],
  ['Pikarom', c => c.n.startsWith('Pikachu & Zekrom')],
  ['Cosplay Costume Dressed up', c => /^(Pretend|Poncho|Okuge|Cosplay|Mario|Luigi|Gentlemanly|Cherry Blossom Afro|Hakama|Firefighter|Captain) ?|Libre|costumes|Wearing|Felt Hat/.test(c.n)],
  ['Tag Team', c => / & \w+ GX$/.test(c.n)],
  ['Delta Species', c => c.n.endsWith('δ')],
  ['Citypika', c => /^(Mega Tokyo|Okuge|Sapporo|Tohoku|Yokohama|Shibuya|Kanazawa|Taipei|Hiroshima|Fukuoka)/.test(c.n)],
  // the ones with Topaz Bolt
  ['Tera Terastallized', no('033/106 122/106 132/106 136/106 057/191 219/191 238/191 247/191 179/131 236/187 044/193 234/193 057/217 277/217')],
  ['Alt Alternate Full Art', no(ALT), on('World Championships 2023 Yokohama Deck: Pikachu', '1')],
  ['Full Art', no('100/095 162/181 104/100 170/185 157/172 122/106 219/191 RC29')],
  // a higher number than the set has. Not the sets of only a few cards and the metal card, there it means nothing
  ['Secret Rare', c => { const [n, of] = c.c.split('/').map(Number); return n > of && of > 25 }, no('TG29')],
  ['Ivy', on('Jungle', '60'), on('Pokémon Jungle', '24')],
]
// other words for the kinds of holo
const FOILS: [RegExp, string][] = [[/Cosmos/, 'Galaxy'], [/Cracked Ice/, 'Holo Shattered Glass'], [/Poké Ball/, 'Pokeball'], [/Master Ball/, 'Masterball'], [/Friend Ball/, 'Friendball'], [/Mirror Reverse|Reverse Cosmos/, 'Reverse Holo']]
export const foilOf = (c: { f?: string; v: string }) => [c.f, ...FOILS.filter(([is]) => c.f && is.test(c.f)).map(([, name]) => name), /non-holo/i.test(c.v) && !c.f && 'nonholo'].filter(Boolean).join(' ')
export const nickOf = (c: Named) => NICKS.filter(([, ...is]) => is.some(f => f(c))).map(([name]) => name).join(' ')

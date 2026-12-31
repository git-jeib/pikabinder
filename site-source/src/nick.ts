// what collectors call a card, so the search finds it by that name too
type Named = { n: string; s: string; c: string }
const on = (s: string, ...numbers: string[]) => (c: Named) => c.s === s && numbers.includes(c.c.split('/')[0].replace(/^0+/, ''))
const NICKS: [string, ...((c: Named) => boolean)[]][] = [
  ['Burgerchu Burger Chu', on('MEGA Promos', '20')],
  ['Treekachu Tree Chu', on('Ascended Heroes', '276'), on('Start Deck 100 Battle Collection', '764')],
  ['Chonkachu Fat Chu Chunky', on('Vivid Voltage', '44', '188'), on('Amazing Volt Tackle', '31', '114'), on('VMAX Climax', '46'), on('25th Anniversary Golden Box', '6')],
  ['Rainbow', on('Vivid Voltage', '188'), on('Amazing Volt Tackle', '114')],
  ['Van Gogh', c => c.n === 'Pikachu with Grey Felt Hat'],
  ['Munch Scream', on('Sun & Moon Promos', '288')],
  ['Beauty Looking Back', on('Sword & Shield Promos', '227')],
  ['Gold Star', c => c.n === 'Pikachu ☆'],
  ['Birthday', c => /^_+'s Pikachu$/.test(c.n)],
  ['Pikarom', c => c.n.startsWith('Pikachu & Zekrom')],
  ['Ivy', on('Jungle', '60'), on('Pokémon Jungle', '24')],
]
export const nickOf = (c: Named) => NICKS.filter(([, ...is]) => is.some(f => f(c))).map(([name]) => name).join(' ')

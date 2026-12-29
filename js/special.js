// The rooms that are bigger than the rest, and what's in them. Upstairs the desk's top is at 32, downstairs it's at 30.
import { clamp, css, dice, mix, stamp } from './paint.js'
import { INK } from './things.js'

const spot = (lx, ly, r) => (x, y) => 1 / (1 + (Math.hypot(x - lx, y - ly) / r) ** 1.7)
const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h) }

// ---- the corner office ----
const PLANT = ['.....ll..ll....', '..ll.gGl.gl.ll.', '.lGgl.gGggllGgl', '.gGGgl.gGgGGgg.', '..ggGGggGggG...', 'lll..gGgGgg.lll', 'gGGgl.gGg.lGGgg', '.ggGGgggggGGg..', '...ggggGggg....', '......bgb......', '......bbb......', '.wwwwwwwwwwwww.', '.wWWWWWWWWWWWv.', '..wWWWWWWWWWv..', '..wWWWWWWWWWv..', '...vvvvvvvvv...', '...K.......K...', '...K.......K...']
const FIELD = ['#f7e0a0', '#f2bd58', '#ee8f42', '#e35d3e', '#cf3b55', '#a62f78', '#7a2d86']
function corner(g) {
  stamp(g, 3, 14, PLANT, INK)
  // A painting of the building with everybody in.
  box(g, '#6d4a26', 21, 6, 15, 19); box(g, '#fff4d8', 22, 7, 13, 17); FIELD.forEach((c, i) => box(g, c, 24, 9 + i * 2, 9, 2 - (i === 6)))
  // The other side of the corner has a window too.
  const x = 106, y = 4, w = 68, h = 23
  box(g, '#8a6a3c', x - 1, y - 1, w + 2, h + 2)
  for (let j = 0; j < h; j++) box(g, css(mix([13, 16, 40], [92, 52, 44], (j / h) ** 2.2)), x, y + j, w, 1)
  const roll = dice(405)
  for (let i = 0; i < 9; i++) box(g, 'rgba(220,226,255,.7)', x + 2 + roll() * (w - 4) | 0, y + 1 + roll() * 11 | 0, 1, 1)
  for (let i = 0; i < w; i += 3) box(g, ['#ffd9a0', '#c98a4a', '#ffeecb', '#6fa8ff'][roll() * 4 | 0], x + i, y + h - 2 - (roll() * 2 | 0), 1, 1)
  for (const k of [x + 22, x + 45]) { box(g, '#8a6a3c', k, y, 1, h); box(g, '#5c4424', k + 1, y, 1, h) }
  // A lamp on a long arm.
  for (let t = 0; t <= 60; t++) { const a = Math.PI * t / 60; box(g, '#c9973f', Math.round(88 + Math.cos(a) * 8), Math.round(9 - Math.sin(a) * 6), 1, 1) }
  box(g, '#c9973f', 96, 9, 1, 23); box(g, '#8f6424', 97, 12, 1, 20)
  stamp(g, 74, 7, ['....rrrr...', '..rRRrrrrr.', '.rRrrrrrrrr', 'rrrrrrrrrrr', '.yyyyyyyyy.'], INK)
}

// ---- thirteen ----
const THIRTEEN = ['.#.###', '##...#', '.#.###', '.#...#', '######']
function thirteen(g, dark) {
  const x = 139
  if (!dark) {
    // The elevator.
    box(g, '#5d6a62', x - 2, 8, 28, 24); box(g, '#98a698', x, 10, 24, 22); box(g, '#b9c6b2', x, 10, 24, 1); box(g, '#4d5953', x + 12, 10, 1, 22); box(g, '#7f8d82', x + 13, 11, 2, 21); box(g, '#aab8a6', x + 1, 11, 2, 21)
    // A chair nobody's sat in, and the bit of ceiling that came down.
    stamp(g, 16, 17, ['..mmmmmm..', '.mMMMMMMm.', '.mMmmmmMm.', '.mMmmmmMm.', '.mMMMMMMm.', '..mmmmmm..', '....KK....', 'mmmmmmmmmm', '.mmmmmmmm.', '....KK....', '....KK....', '..KKKKKK..', '.KK.KK.KK.', '.k..kk..k.', '..........'], INK)
    box(g, '#1b2016', 44, 0, 13, 2); box(g, '#1b2016', 50, 2, 1, 6); box(g, '#1b2016', 51, 7, 2, 1)
  }
  // Its button's always lit, whether anybody's in or not.
  box(g, '#231712', x + 7, 1, 10, 7); stamp(g, x + 9, 2, THIRTEEN, { '#': dark ? '#b8482a' : '#ff6a3c' })
  if (dark) box(g, 'rgba(255,96,50,.1)', x + 5, 0, 14, 10)
  box(g, '#231712', x + 29, 19, 4, 5); box(g, dark ? '#d85a34' : '#ff7a48', x + 30, 21, 2, 2)
  if (dark) box(g, 'rgba(255,96,50,.13)', x + 28, 18, 6, 8)
}

// ---- downstairs ----
// A set of shelves with whatever they keep down there.
function shelves(g, x, w, put) {
  for (const k of [x, x + w - 1]) box(g, '#4a3120', k, 3, 1, 27)
  ;[11, 20, 29].forEach((y, r) => { put(x + 1, y, r); box(g, '#7a5330', x, y, w, 1); box(g, '#3a2416', x, y + 1, w, 1) })
}
const LOAF = ['.bbb.', 'bubub', 'bbbbb', 'BBBBB'], SACK = ['..W..', '.WvW.', 'WWvWW', 'WWWWW', 'vWWWv']
const PICK = { r: '#e2432f', o: '#f08a2c', g: '#4fae6b', y: '#ffd24a', p: '#8a4a9c' }
const loaves = room => g => shelves(g, 1, 23, (x, y, r) => { for (let i = 0; i < 4; i++) if (r === 2 && i > 1) { if (i === 2) stamp(g, x + 13, y - 5, SACK, INK) } else if ((i + r) % 5 !== 4) stamp(g, x + 1 + i * 5, y - 4, LOAF, INK) })
const crates = room => g => shelves(g, room.w - 24, 23, (x, y, r) => { for (let i = 0; i < 2; i++) { const c = ['rogyrpg', 'ggogrgy', 'oyoyroo'][r], a = x + i * 11; for (let k = 0; k < 8; k++) box(g, PICK[c[(k + i * 3) % 7]], a + 1 + k, y - 5 - (k % 3 === 1), 1, 2 + (k % 3 === 1)); box(g, '#b98a50', a, y - 4, 10, 4); box(g, '#7d5a30', a, y - 2, 10, 1); box(g, '#d8ab6c', a, y - 4, 10, 1) } })
const bottles = room => g => shelves(g, 1, 23, (x, y, r) => { for (let i = 0; i < 7; i++) { const c = (i * 5 + r * 3) % 4 ? '#2c5a3a' : '#7a2238', a = x + i * 3; if ((i + r * 2) % 6 === 5) continue; box(g, c, a, y - 5, 2, 5); box(g, c, a, y - 7, 1, 2); box(g, '#efe0b8', a, y - 3, 2, 1) } })

// ---- the four who have only just moved in ----
const CARD = { a: '#f0d09a', b: '#cf9f62', c: '#a97b43', d: '#6b4825', t: '#f6e7c4' }
// Floor 10 is using the box for a desk.
const CHAIRS = ['###.#.#.###.#.##..###', '#...#.#.#.#.#.#.#.#..', '#...###.###.#.##..###', '#...#.#.#.#.#.#.#...#', '###.#.#.#.#.#.#.#.###']
function packed(g) {
  box(g, '#3a2416', 0, 33, 34, 7); box(g, CARD.b, 1, 33, 32, 7); box(g, CARD.a, 0, 32, 34, 1); box(g, CARD.c, 1, 39, 32, 1); box(g, CARD.t, 15, 32, 4, 2)
  stamp(g, 6, 34, CHAIRS, { '#': CARD.d })
}
// Floor 9 has put a note on the glass for whoever's come to the wrong door.
const NOTE = ['yyyyyyyyy', 'yy#yy###y', 'y##yy#yyy', 'yy#yy###y', 'yy#yyyy#y', 'y###y###y', 'yyyyyyyyy', 'yyyy#yyyy', 'yyy###yyy', 'yy#y#y#yy', 'yyyy#yyyy', 'yyyyyyyyy', '.vvvvvvvv']
const sticky = ink => g => stamp(g, 1, 2, NOTE, ink)
// Floor 6 hasn't taken the bag off its lamp.
const BAG = ['...w.w......', '....w.......', '...www......', '..wo.oww....', '.woo..oow...', 'woo.....ow..', 'wo.......ow.', 'wow......ow.', 'wow.......w.', 'wow......ow.', 'wo.......ow.', 'wo......w.w.', 'w......w..w.', 'w.....w..ow.', 'wo.......ow.', '.wwwwwwwww..']
const bagged = g => { box(g, 'rgba(255,255,255,.24)', 1, 20, 10, 11); stamp(g, 0, 16, BAG, { w: 'rgba(255,255,255,.88)', o: 'rgba(255,255,255,.42)' }) }
// Floor 3 has brought a plant, and it's still in the box.
const MOVED = ['....l...ll.', '.ll.Gl.lGg.', 'lGgl.G.Gg..', 'gGgG.GgGl.l', '.g.gGgGg.lG', '....gGgGlGg', '.lGg.gGgGg.', '.gG.GgGg...', 'aa..gGgG.aa', '.aaaaaaaaa.', '.bbbbtbbbb.', '.bbbbtbbbb.', '.bbbbbbbbb.', '.bddddbbbb.', '.bbbbbbbbb.', '.bbbbbbbbb.', '.ccccccccc.']

// seat: where they sit. light: how it falls. things: what's in the room. front: what's on the desk, or on the glass. dark: what you can see with the light off.
export const SPECIAL = {
  OFFICENOUN: { seat: 40, lamp: false, light: () => { const a = spot(80, 11, 26), b = spot(52, 14, 30), c = spot(20, 18, 22); return (x, y) => clamp(1.12 - (1 - a(x, y) * 0.95) * (1 - b(x, y) * 0.5) * (1 - c(x, y) * 0.42) * 0.86 - Math.max(0, x - 120) / 260) }, things: () => g => corner(g) },
  FLOOR13: { light: w => (x, y) => clamp(1 - y / 60 - Math.max(0, Math.abs(x - w / 2) - 14) / 78), things: () => g => thirteen(g, false), dark: g => thirteen(g, true) },
  'OFFICEDESK-ROBINHOOD': { front: () => packed },
  'OFFICEDESK-BASE': { front: () => sticky({ y: '#fff27a', v: '#d9b63a', '#': '#4a3a2a' }), dark: sticky({ y: 'rgba(255,240,130,.26)', '#': 'rgba(16,14,20,.6)' }) },
  'OFFICEDESK-BNB': { front: () => bagged },
  'OFFICEDESK-ETHEREUM': { seat: 3, front: () => g => stamp(g, 0, 15, MOVED, { ...INK, ...CARD }) },
  CALI: { things: loaves }, ELSEG: { things: crates }, ACIDWINE: { things: bottles },
}

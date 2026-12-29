// The building in the dark: concrete, glass, the sign on its scaffold, the lobby and the pavement.
import { clamp, css, dice, dots, mix, rgb, sheet, stamp } from './paint.js'
import { EDGE, LOBBY, PITCH, ROOF, SLAB, TALL, WIDE } from './plan.js'

export const NIGHT = { line: '#66719a', top: '#4a5274', body: '#353b57', low: '#262b42', deep: '#171a2b', moon: '#a9b4dc', glass: '#0b0e1b' }

// The letters on the roof. Rings and straight lines, thirteen dots tall.
const TALLNESS = 13
function letter(ch) {
  const t = TALLNESS, r = t / 2
  const ring = (cut, w = t) => [w, (x, y) => { const d = Math.hypot(x + 0.5 - r, y + 0.5 - r); return d <= r + 0.1 && d > r - 3.05 && !(cut && cut(x, y)) }]
  if (ch === 'O') return ring()
  if (ch === 'C') return ring((x, y) => x > r + 1.4 && Math.abs(y + 0.5 - r) < 3.1, 11)
  if (ch === 'F') return [8, (x, y) => x < 3 || y < 3 || (y > 4 && y < 8 && x < 7)]
  if (ch === 'E') return [8, (x, y) => x < 3 || y < 3 || y > t - 4 || (y > 4 && y < 8 && x < 7)]
  if (ch === 'I') return [3, () => true]
  if (ch === 'N') return [11, (x, y) => x < 3 || x > 7 || Math.abs(x - 1 - y * 0.72) < 1.9]
  if (ch === 'U') return [10, (x, y) => y < t - 5 ? x < 3 || x > 6 : (() => { const d = Math.hypot(x + 0.5 - 5, (y - (t - 5) + 0.5)); return d <= 5.1 && d > 2.05 })()]
  return [6, () => false]
}
export function sign(text = 'OFFICE NOUN') {
  const list = []; let x = 0
  for (const ch of text) {
    const [w, on] = letter(ch)
    if (ch !== ' ') list.push({ x, w, on })
    x += w + (ch === ' ' ? 0 : 2)
  }
  const wide = x - 2
  const paint = lit => list.map(l => ({ x: l.x, w: l.w, picture: dots(l.w, TALLNESS, (i, j) => {
    if (!l.on(i, j)) return null
    const edge = !l.on(i, j - 1) || j === 0, foot = j === TALLNESS - 1 || !l.on(i, j + 1)
    const c = lit ? (edge ? [255, 170, 130] : foot ? [205, 50, 34] : [255, 92, 58]) : (edge ? [92, 66, 82] : foot ? [44, 32, 48] : [66, 46, 62])
    return c
  }) }))
  return { wide, tall: TALLNESS, lit: paint(true), dark: paint(false) }
}

// Concrete, a bit stained. moon is which end the moon's at: -1 left, 1 right.
export function shell(g, bx, plan, moon) {
  const roll = dice(1962), put = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(bx + x, y, w, h) }
  const top = ROOF - SLAB, end = plan.lobby - SLAB
  // The body.
  put(0, top, WIDE, end - top + SLAB, NIGHT.low)
  for (const row of plan.rows) {
    const y = row.y - SLAB
    slab(g, bx, y, roll)
    for (const c of row.spots) { if (c.x > EDGE) { put(c.x - 2, row.y, 1, TALL, NIGHT.top); put(c.x - 1, row.y, 1, TALL, NIGHT.deep) } glass(g, bx + c.x, row.y, c.w, TALL, (row.y - ROOF) / (end - ROOF), c.x) }
  }
  slab(g, bx, end, roll)
  // The two ends. One of them has the moon on it.
  const near = moon < 0 ? 0 : WIDE - 1, far = moon < 0 ? WIDE - 1 : 0
  for (let y = top; y < end + SLAB; y++) {
    const worn = roll() < 0.09 ? 0.6 : 1
    put(near, y, 1, 1, css(mix(rgb(NIGHT.body), rgb(NIGHT.moon), worn)))
    put(near - moon, y, 1, 1, NIGHT.line)
    put(far, y, 1, 1, NIGHT.deep)
  }
}

function slab(g, bx, y, roll) {
  const a = rgb(NIGHT.top), b = rgb(NIGHT.body)
  g.fillStyle = NIGHT.line; g.fillRect(bx, y, WIDE, 1)
  g.fillStyle = NIGHT.top; g.fillRect(bx, y + 1, WIDE, 1)
  g.fillStyle = NIGHT.body; g.fillRect(bx, y + 2, WIDE, SLAB - 3)
  g.fillStyle = NIGHT.deep; g.fillRect(bx, y + SLAB - 1, WIDE, 1)
  // Sixty-odd years of rain.
  for (let k = 0; k < 9; k++) { const x = Math.floor(roll() * (WIDE - 6)); g.fillStyle = css(mix(a, b, 0.4 + roll()), 0.8); g.fillRect(bx + x, y + 1, 1 + Math.floor(roll() * 5), 1 + Math.floor(roll() * 2)) }
}

// A dark window keeps a little of the sky.
export function glass(g, x, y, w, h, down, across) {
  g.drawImage(dots(w, h, (i, j) => {
    const sky = mix([30, 38, 70], [52, 34, 36], clamp(down * 1.1)), room = [9, 11, 21]
    const k = 0.34 * (1 - j / h) ** 1.4 + (((i + across + j * 0.55) % 61 + 61) % 61 < 9 ? 0.07 : 0)
    return j === 0 ? [6, 7, 14] : mix(room, sky, clamp(k))
  }), x, y)
}

// The roof: a parapet, a hut for the lift machinery, a mast, and what holds the sign up.
export function roof(g, bx, letters) {
  const put = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(bx + x, y, w, h) }
  const base = ROOF - SLAB, sx = Math.floor((WIDE - letters.wide) / 2)
  // The hut, and the mast on it.
  put(148, base - 12, 26, 12, '#1a1e31'); put(148, base - 12, 26, 1, '#39405f'); put(152, base - 8, 7, 8, '#11141f'); for (let k = 0; k < 3; k++) put(163, base - 9 + k * 2, 8, 1, '#0f1220')
  put(169, base - 27, 1, 15, '#39405f'); put(167, base - 22, 5, 1, '#2b3150')
  // Pipes and a vent on the other side.
  put(8, base - 5, 5, 5, '#1a1e31'); put(7, base - 6, 7, 1, '#39405f'); put(18, base - 3, 9, 3, '#171b2c')
  // The scaffold.
  const steel = '#3a415f', dim = '#272d47', left = sx - 4, right = sx + letters.wide + 4, gap = (right - left) / 9
  for (let k = 0; k <= 9; k++) { const x = Math.round(left + k * gap); put(x, 3, 1, base - 3, steel) }
  for (const y of [4, 10, 17]) put(left, y, right - left + 1, 1, dim)
  for (let k = 0; k < 9; k++) {
    const x0 = Math.round(left + k * gap), x1 = Math.round(left + (k + 1) * gap), y0 = 18, y1 = base - 1
    for (let i = 0; i <= y1 - y0; i++) { const t = i / (y1 - y0); put(Math.round(k % 2 ? x1 + (x0 - x1) * t : x0 + (x1 - x0) * t), y0 + i, 1, 1, dim) }
  }
  // The parapet.
  put(-1, base - 3, WIDE + 2, 1, NIGHT.moon); put(-1, base - 2, WIDE + 2, 2, NIGHT.top); put(0, base, WIDE, 1, NIGHT.deep)
  return { x: bx + sx, y: 2, beacon: { x: bx + 169, y: base - 28 } }
}

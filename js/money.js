// Real change. An amount is counted out largest first, and every piece of it gets drawn.
import { sheet, stamp } from './paint.js'

export const PIECES = [10000, 5000, 2000, 1000, 500, 100, 25, 10, 5, 1]
export const isNote = v => v >= 100

// 71 is two quarters, two dimes and a penny.
export function change(cents) {
  let left = Math.round(cents)
  return PIECES.map(v => { const n = Math.floor(left / v); left -= n * v; return { v, n } }).filter(p => p.n)
}
export const centsOf = (much, usd) => Math.round(much * usd * 100)
// What's in somebody's coin: how much, of what, and what that comes to. Most of them have sol in them, and the four on
// other chains have eth or bnb. It's nothing at all if it wasn't read, or if we don't know what one of whatever it is costs.
const KINDS = ['sol', 'eth', 'bnb']
export function inside(now, id) {
  const v = now?.coins?.[id], kind = v && KINDS.find(k => k in v), usd = now?.[`${kind}Usd`]
  return kind && usd > 0 ? { much: v[kind], kind, cents: centsOf(v[kind], usd), read: Date.parse(v.read || now.read), priced: Date.parse(now[`${kind}UsdRead`]) } : null
}
// The numbers go through this before anybody sees them. Whatever can't be right is left out, as if nobody had read it,
// so one bad number can't spoil the rest. If there's nothing in there at all, it says so with null.
const HOUR = 3600000, number = n => Number.isFinite(n) && n >= 0
const time = t => typeof t === 'string' && /^\d{4}-\d\d-\d\dT/.test(t) ? Date.parse(t) : NaN
// In dollars. Nobody here has anything like that in them, and the page couldn't lay it all out if they had.
const MOST = 1e6
export function tidy(said) {
  if (!said || typeof said.coins !== 'object' || !said.coins) return null
  const now = { ...said, coins: {} }
  if (!time(said.read)) delete now.read
  for (const kind of KINDS) {
    const usd = `${kind}Usd`, when = `${usd}Read`
    if (!number(said[usd]) || !said[usd] || !time(said[when])) { delete now[usd]; delete now[when] }
  }
  for (const [id, v] of Object.entries(said.coins)) {
    const kind = v && typeof v === 'object' && KINDS.find(k => k in v), read = kind && time(v.read ?? said.read)
    if (!read || !number(v[kind]) || v[kind] * (now[`${kind}Usd`] || 0) > MOST) continue
    const c = now.coins[id] = { ...v }
    if (!(number(v.others) && v.others <= 1)) c.others = null
    // Nobody can have traded it after we looked.
    for (const trade of ['last', 'lastOther']) if (trade in v && !(time(v[trade]) <= read + HOUR)) c[trade] = null
    // Whose the last one was is yes or no, and there has to have been one.
    if (!c.last || typeof c.byUs !== 'boolean') delete c.byUs
  }
  return now
}
// What's on several desks, put together. Every desk's is already a whole number of cents, so the tin has exactly what they add up to.
export const together = desks => desks.reduce((sum, held) => sum + held.cents, 0)
export function say(cents) {
  if (cents < 100) return cents === 1 ? '1 cent' : `${cents} cents`
  return '$' + Math.floor(cents / 100).toLocaleString('en-US') + '.' + String(cents % 100).padStart(2, '0')
}

const SILVER = { a: '#ffffff', b: '#dfe4ea', c: '#a9b1bf', d: '#4a5268' }, NICKEL = { a: '#fbf6ec', b: '#d5cfc3', c: '#a29b91', d: '#4b4642' }, COPPER = { a: '#ffc49a', b: '#e58a55', c: '#b85a2e', d: '#75341a' }
export const METAL = { 25: SILVER, 10: SILVER, 5: NICKEL, 1: COPPER }
export const NOTE = {
  10000: { a: '#f4f1df', b: '#8fc7b5', c: '#3d8f7d', d: '#1f5a50' }, 5000: { a: '#f7efe2', b: '#e7a9b4', c: '#b8576d', d: '#74304a' }, 2000: { a: '#f4f2dc', b: '#a9cf8f', c: '#5d9a4a', d: '#35632f' },
  1000: { a: '#fbf1da', b: '#f0bf7c', c: '#c57f33', d: '#7d4a1c' }, 500: { a: '#f3eef6', b: '#bba8dc', c: '#7a62ab', d: '#4a3a74' }, 100: { a: '#f2f1e6', b: '#b9c4b4', c: '#76866f', d: '#46523f' },
}
// How wide each one is on a desk. A dime's smaller than a penny.
const ACROSS = { 25: 7, 5: 6, 1: 5, 10: 4 }
// Silver stands up and faces you.
const FACE = {
  25: ['..ddd..', '.daabd.', 'dabdbbd', 'dabdbbd', 'dabdbcd', '.dbbcd.', '..ddd..'],
  5: ['.dddd.', 'daabbd', 'dabdbd', 'dabdbd', 'dbbbcd', '.dddd.'],
  10: ['.dd.', 'dabd', 'dbcd', '.dd.'],
}
// The next one goes this far along, in front of it.
const ALONG = { 25: 4, 5: 4, 10: 3 }
const struck = new Map()
function silver(g, x, y, v) {
  const tall = FACE[v].length
  if (!struck.has(v)) { const [c, k] = sheet(ACROSS[v], tall); stamp(k, 0, 0, FACE[v], METAL[v]); struck.set(v, c) }
  g.drawImage(struck.get(v), x, y - tall + 1)
}
// Pennies come in a pile. This is one from the side, two dots thick, its top showing.
function penny(g, x, y, v) {
  const m = METAL[v], w = ACROSS[v]
  g.fillStyle = m.d; g.fillRect(x, y, w, 1)
  g.fillStyle = m.c; g.fillRect(x, y - 1, w, 1)
  g.fillStyle = m.b; g.fillRect(x + 1, y - 2, w - 2, 1); g.fillRect(x, y - 1, 2, 1)
  g.fillStyle = m.a; g.fillRect(x + 1, y - 2, Math.max(1, w - 4), 1)
}
function note(g, x, y, v) {
  const m = NOTE[v]
  g.fillStyle = m.d; g.fillRect(x, y, 12, 1)
  g.fillStyle = m.b; g.fillRect(x, y - 1, 12, 1)
  g.fillStyle = m.a; g.fillRect(x + 1, y - 2, 11, 1); g.fillRect(x + 2, y - 3, 10, 1)
  g.fillStyle = m.c; g.fillRect(x + 5, y - 2, 1, 1); g.fillRect(x + 7, y - 2, 1, 1); g.fillRect(x + 5, y - 3, 3, 1)
}
// Ten hundreds with a paper band round them.
function bundle(g, x, y, v) {
  const m = NOTE[v]
  g.fillStyle = m.d; g.fillRect(x, y, 13, 1)
  for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? m.b : m.a; g.fillRect(x, y - 1 - k, 13, 1) }
  g.fillStyle = m.a; g.fillRect(x + 1, y - 5, 12, 1); g.fillRect(x + 2, y - 6, 11, 1)
  g.fillStyle = '#fffaf0'; g.fillRect(x + 5, y - 6, 4, 6)
  g.fillStyle = m.c; g.fillRect(x + 6, y - 5, 1, 1); g.fillRect(x + 8, y - 5, 1, 1)
}

// An amount in piles, largest first. When there's hardly any room the notes all go in one, and the silver stands closer.
function heap(cents, most, tight) {
  const piles = [], pile = (w, spots, more) => piles.push({ w, pieces: spots.map(([v, x, up]) => ({ v, x, up, ...more })) })
  const row = (n, at) => Array.from({ length: n }, (_, k) => at(k))
  let notes = []
  const stack = () => { if (notes.length) pile(13, notes.map((v, k) => [v, k % 2, k * 2]), { draw: note, w: 12 }); notes = [] }
  for (const { v, n } of change(cents)) {
    if (isNote(v)) {
      const tens = v === 10000 ? Math.floor(n / 10) : 0, wide = Math.max(1, Math.min(3, Math.floor((most + 1) / 14))), spots = []
      // Bundles make a heap, with any that are left over on the top of it.
      for (let up = 0; spots.length < tens; up++) for (let i = 0; i < Math.max(1, wide - up) && spots.length < tens; i++) spots.push([v, Math.min(up, wide - 1) * 7 + i * 14, up * 6])
      if (tens) pile(wide * 14, spots, { draw: bundle, w: 13, thud: true })
      notes.push(...Array(n - tens * 10).fill(v))
      if (!tight) stack()
      continue
    }
    stack()
    const along = v === 1 ? 0 : ALONG[v] - (tight ? 1 : 0), w = ACROSS[v]
    pile(w + (n - 1) * along, row(n, k => [v, k * along, v === 1 ? k * 2 : 0]), { draw: v === 1 ? penny : silver, w })
  }
  stack()
  return piles
}
// Where every piece ends up on a desk, in the order they land. room is how wide we'd like it to be, and most is how
// wide it can be before it's out of the window. Notes go a little way under whatever's next to them. If that isn't enough
// it all moves up a dot, and if that isn't either, it's done the tight way.
export function layOut(cents, room, most = room) {
  const slides = p => p.pieces[0].draw === note, share = (over, n, top = Infinity) => over > 0 && n ? Math.min(top, Math.ceil(over / n)) : 0
  let piles = [], near = 0, tuck = 0, x = 0
  for (const tight of [false, true]) {
    piles = heap(cents, most, tight)
    const gaps = piles.length - 1, under = piles.slice(0, -1).filter(slides).length, need = piles.reduce((sum, p) => sum + p.w, gaps)
    near = tight ? share(need - most, gaps, 2) : 0
    tuck = share(need - near * gaps - (tight ? most : room), under, 10)
    near += share(need - near * gaps - tuck * under - most, gaps)
    if (near < 2) break
  }
  const pieces = piles.flatMap(p => { const at = x; x = Math.max(0, x + p.w + 1 - near - (slides(p) ? tuck : 0)); return p.pieces.map(q => ({ ...q, x: Math.min(at + q.x, most - q.w) })) })
  return { pieces, wide: Math.max(0, ...pieces.map(q => q.x + q.w)) }
}
export const put = (g, piece, x, y) => piece.draw(g, x + piece.x, y - piece.up, piece.v)

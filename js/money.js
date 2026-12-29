// Real change. An amount is counted out largest first, and every piece of it gets drawn.
import { sheet, stamp } from './paint.js'

export const PIECES = [10000, 5000, 2000, 1000, 500, 100, 25, 10, 5, 1]
export const isNote = v => v >= 100

// 71 is two quarters, two dimes and a penny.
export function change(cents) {
  let left = Math.round(cents)
  return PIECES.map(v => { const n = Math.floor(left / v); left -= n * v; return { v, n } }).filter(p => p.n)
}
export const centsOf = (sol, usd) => Math.round(sol * usd * 100)
// What's on several desks, put together. Every desk's is already a whole number of cents, so the tin has exactly what they add up to.
export const together = (sols, usd) => sols.reduce((sum, sol) => sum + centsOf(sol, usd), 0)
export function say(cents) {
  if (cents < 100) return cents === 1 ? '1 cent' : `${cents} cents`
  return '$' + Math.floor(cents / 100).toLocaleString('en-US') + '.' + String(cents % 100).padStart(2, '0')
}

const SILVER = { a: '#ffffff', b: '#dfe4ea', c: '#a9b1bf', d: '#6b7386' }, NICKEL = { a: '#fbf6ec', b: '#d5cfc3', c: '#a29b91', d: '#6a6460' }, COPPER = { a: '#ffc49a', b: '#e58a55', c: '#b85a2e', d: '#75341a' }
export const METAL = { 25: SILVER, 10: SILVER, 5: NICKEL, 1: COPPER }
export const NOTE = {
  10000: { a: '#f4f1df', b: '#8fc7b5', c: '#3d8f7d', d: '#1f5a50' }, 5000: { a: '#f7efe2', b: '#e7a9b4', c: '#b8576d', d: '#74304a' }, 2000: { a: '#f4f2dc', b: '#a9cf8f', c: '#5d9a4a', d: '#35632f' },
  1000: { a: '#fbf1da', b: '#f0bf7c', c: '#c57f33', d: '#7d4a1c' }, 500: { a: '#f3eef6', b: '#bba8dc', c: '#7a62ab', d: '#4a3a74' }, 100: { a: '#f2f1e6', b: '#b9c4b4', c: '#76866f', d: '#46523f' },
}
// How wide each one is lying on a desk. A dime's smaller than a penny.
const ACROSS = { 25: 7, 5: 6, 1: 5, 10: 4 }

// One coin seen from the side, two dots thick, its top showing.
function coin(g, x, y, v) {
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

// Where every piece ends up on a desk that's this many dots wide, in the order they land.
export function layOut(cents, room) {
  const piles = []
  for (const { v, n } of change(cents)) {
    if (v === 10000 && n >= 10) {
      const tens = Math.floor(n / 10), wide = 3
      const spots = []
      for (let k = 0, row = 0, left = tens; left > 0; row++) { const c = Math.min(left, Math.max(1, wide - row)); for (let i = 0; i < c; i++, k++) spots.push([row * 7 + i * 14, row * 6]); left -= c }
      piles.push({ v, w: wide * 14, pieces: spots.map(([x, up]) => ({ draw: bundle, v, x, up, thud: true })) })
      if (n % 10) piles.push({ v, w: 12, pieces: Array.from({ length: n % 10 }, (_, k) => ({ draw: note, v, x: k % 2, up: k * 2 })) })
    } else if (isNote(v)) piles.push({ v, w: 13, pieces: Array.from({ length: n }, (_, k) => ({ draw: note, v, x: k % 2, up: k * 2 })) })
    else piles.push({ v, w: ACROSS[v], pieces: Array.from({ length: n }, (_, k) => ({ draw: coin, v, x: 0, up: k * 2 })) })
  }
  const need = piles.reduce((s, p) => s + p.w + 1, -1)
  // Too much for one row, so the notes overlap.
  const notes = piles.filter(p => isNote(p.v) && p.w < 20).length, tuck = need > room && notes ? Math.min(8, Math.ceil((need - room) / notes)) : 0
  let x = 0; const out = []
  for (const p of piles) { for (const q of p.pieces) out.push({ ...q, x: x + q.x }); x += p.w + 1 - (isNote(p.v) && p.w < 20 ? tuck : 0) }
  return { pieces: out, wide: x - 1 }
}
export const put = (g, piece, x, y) => piece.draw(g, x + piece.x, y - piece.up, piece.v)

// Our own money, seen from above and big enough to read. Everybody on it is wearing glasses.
import { css, dots, rgb, sheet, stamp } from './paint.js'
import { METAL, NOTE, change, isNote } from './money.js'

const DIGIT = {
  0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['###', '..#', '###', '#..', '###'], 5: ['###', '#..', '###', '..#', '###'],
}
const long = text => text.length * 4 - 1
export function digits(g, text, x, y, ink) { for (const d of text) { stamp(g, x, y, DIGIT[d], { '#': ink }); x += 4 } }

// How far across each coin is. A dime's smaller than a penny, like the real ones.
export const ACROSS = { 25: 21, 5: 19, 1: 17, 10: 15 }
export const BILL = [48, 21]

const kept = new Map()
const keep = (key, make) => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key) }

function coinFace(v) {
  const size = ACROSS[v], r = size / 2, m = METAL[v], milled = v === 25 || v === 10
  const c = dots(size, size, (i, j) => {
    const x = i + 0.5 - r, y = j + 0.5 - r, d = Math.hypot(x, y)
    if (d > r) return null
    if (d > r - 1.05) return rgb(milled && Math.round(Math.atan2(y, x) * r * 1.05) & 1 ? m.d : m.c)
    if (d > r - 2.1) return rgb(x + y < -r * 0.35 ? m.a : x + y > r * 0.45 ? m.c : m.b)
    return rgb(x + y < -r * 0.8 ? m.a : m.b)
  })
  // Glasses, then what it's worth.
  const g = c.getContext('2d'), box = (a, b, w, h, ink) => { g.fillStyle = ink; g.fillRect(a, b, w, h) }
  const lens = size > 20 ? 5 : size > 16 ? 4 : 3, x = (size - lens * 2 - 1) / 2, y = size > 18 ? 4 : 3, t = String(v)
  for (const a of [x, x + lens + 1]) { box(a, y, lens, lens, m.d); box(a + 1, y + 1, lens - 2, lens - 2, m.a) }
  box(x - 1, y + 1, 1, 1, m.d); box(x + lens, y + 1, 1, 1, m.d)
  digits(g, t, Math.round((size - long(t)) / 2), y + lens + (size > 16 ? 2 : 1), m.d)
  return c
}

function noteFace(v) {
  const [w, h] = BILL, m = NOTE[v], [c, g] = sheet(w, h), box = (x, y, a, b, ink) => { g.fillStyle = ink; g.fillRect(x, y, a, b) }
  box(0, 0, w, h, m.c); box(1, 1, w - 2, h - 2, m.a); box(2, 2, w - 4, h - 4, m.b); box(3, 3, w - 6, h - 6, m.a)
  for (let x = 4; x < w - 4; x += 2) { box(x, 3, 1, 1, m.b); box(x, h - 4, 1, 1, m.b) }
  // The portrait. There's nobody in it but the glasses.
  const cx = w / 2, cy = h / 2
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = Math.hypot((x + 0.5 - cx) / 8.4, (y + 0.5 - cy) / 7.4); if (d < 1) box(x, y, 1, 1, d > 0.84 ? m.c : m.b) }
  for (const e of [cx - 6, cx + 1]) { box(e, 8, 5, 5, m.d); box(e + 1, 9, 2, 3, '#ffffff'); box(e + 3, 9, 1, 3, '#111018') }
  box(cx - 1, 10, 2, 1, m.d); box(cx - 8, 10, 2, 1, m.d)
  const t = String(v / 100)
  digits(g, t, 4, 5, m.d); digits(g, t, w - 4 - long(t), h - 10, m.d)
  return c
}

// Ten of them with a paper band round.
function wadFace(v) {
  const [w, h] = BILL, m = NOTE[v], [c, g] = sheet(w + 2, h + 4), box = (x, y, a, b, ink) => { g.fillStyle = ink; g.fillRect(x, y, a, b) }
  for (let k = 3; k > 0; k--) { box(Math.min(2, k), k, w, h, m.c); box(Math.min(2, k), k + h - 1, w, 1, k % 2 ? m.b : m.d) }
  g.drawImage(noteFace(v), 0, 0)
  box(18, 0, 12, h + 3, '#c94f35'); box(19, 0, 10, h + 3, '#fff4dc')
  digits(g, '10', 21, 6, '#8a2d1b'); box(20, 13, 8, 1, '#c94f35'); box(20, 15, 8, 1, '#c94f35')
  return c
}
export const face = p => keep(`${p.v}${p.wad ? 'w' : ''}`, () => p.wad ? wadFace(p.v) : isNote(p.v) ? noteFace(p.v) : coinFace(p.v))
// What's under it: the same shape, in shadow.
export const shade = p => keep(`${p.v}${p.wad ? 'w' : ''}s`, () => {
  const f = face(p), [c, g] = sheet(f.width, f.height)
  g.drawImage(f, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = css([58, 38, 28]); g.fillRect(0, 0, f.width, f.height)
  return c
})

// Every piece of an amount, largest first, with the hundreds in tens if there's a lot of them.
export function pieces(cents) {
  return change(cents).flatMap(({ v, n }) => v === 10000 && n >= 10
    ? [...Array(Math.floor(n / 10)).fill({ v, wad: true }), ...Array(n % 10).fill({ v })]
    : Array(n).fill({ v }))
}

// Sets them out in rows for counting. Notes of the same sort overlap, so every edge shows, and whatever's the same
// stays in one row if there's a row it fits in.
export function spread(cents, room) {
  const out = [], all = pieces(cents), alike = (a, b) => !!a && !!b && a.v === b.v && !!a.wad === !!b.wad
  let x = 0, y = 0, row = [], prev = null
  const end = () => { const tall = Math.max(...row.map(q => q.f.height)); for (const q of row) q.y = y + tall - q.f.height; y += tall + 3; x = 0; row = []; prev = null }
  all.forEach((p, i) => {
    const f = face(p), more = alike(prev, p), step = !isNote(p.v) ? f.width + 2 : p.wad ? 34 : 16
    let at = more ? x - f.width + step : prev ? x + 2 : 0, wide = f.width
    if (!more) { for (let n = i + 1; alike(all[n], p) && wide + step <= room; n++) wide += step }
    if (prev && (at + wide > room || (isNote(prev.v) && !isNote(p.v)))) { end(); at = 0 }
    const q = { ...p, f, x: at, y: 0 }
    out.push(q); row.push(q); x = at + f.width; prev = p
  })
  if (row.length) end()
  return { list: out, tall: Math.max(0, y - 3), wide: Math.max(0, ...out.map(q => q.x + q.f.width)) }
}
// Once there are wads there's too much for that, so it's all in a heap. The wads are stacked like bricks, and in front of
// them every row covers most of the one behind it.
const size = p => p.wad ? [BILL[0] + 2, BILL[1] + 4] : isNote(p.v) ? BILL : [ACROSS[p.v], ACROSS[p.v]]
export function heap(cents, room) {
  const all = pieces(cents), wads = all.filter(p => p.wad), loose = all.filter(p => !p.wad), [w, h] = size({ wad: true }), rows = [], list = []
  let base = 1
  while (base * (base + 1) / 2 < wads.length && w + base * 24 <= room) base++
  for (let left = wads.length; left; left -= rows.at(-1)) rows.push(Math.min(left, Math.max(1, base * (base + 1) / 2 < wads.length ? base - rows.length % 2 : base - rows.length)))
  const along = Math.min(34, Math.floor((room - w) / Math.max(1, base - 1))), up = Math.min(11, Math.max(3, Math.floor(66 / rows.length)))
  rows.forEach((n, r) => { for (let i = 0; i < n; i++) list.push({ ...wads[0], x: Math.floor((rows[0] - n) * along / 2) + i * along, y: (rows.length - 1 - r) * up }) })
  let y = (rows.length - 1) * up + h + 2, x = 0, row = [], step = 0
  loose.forEach((p, i) => {
    const [wide, tall] = size(p), was = loose[i - 1]
    if (was) x += was.v === p.v ? step : isNote(was.v) ? 16 : size(was)[0] + 1
    // Coins of the same sort close up a bit if that keeps them in one row.
    if (was?.v !== p.v) step = isNote(p.v) ? 15 : Math.max(6, Math.min(Math.ceil(wide * 0.6), Math.floor((room - x - wide) / (loose.filter(q => q.v === p.v).length - 1 || 1))))
    if (was && (x + wide > room || isNote(was.v) !== isNote(p.v))) { y += isNote(p.v) ? 13 : isNote(was.v) ? BILL[1] + 2 : 14; x = 0; row = [] }
    const q = { ...p, x, y, tall }
    row.push(q); list.push(q)
    const most = Math.max(...row.map(q => q.tall)); for (const q of row) q.y = y + most - q.tall
  })
  return { list, wide: Math.max(...list.map(q => q.x + size(q)[0])), tall: Math.max(...list.map(q => q.y + size(q)[1])) }
}
export function layDown(canvas, cents, room) {
  const s = pieces(cents).some(p => p.wad) ? heap(cents, room) : spread(cents, room), g = canvas.getContext('2d')
  canvas.width = Math.max(1, s.wide + 1); canvas.height = Math.max(1, s.tall + 1)
  for (const q of s.list) { g.globalAlpha = 0.24; g.drawImage(shade(q), q.x + 1, q.y + 1); g.globalAlpha = 1; g.drawImage(face(q), q.x, q.y) }
}

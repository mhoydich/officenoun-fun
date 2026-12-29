// The drawings and the coins' own pictures: all there, the right size, matching the staff list, and with
// nothing in the files but the picture.

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { inflateSync } from 'node:zlib'
import { ROOT, published } from '../tools/pack.mjs'

const open = path => readFileSync(join(ROOT, path))
const list = JSON.parse(open('data/staff.json')), files = published()

// ---------------------------------------------------------------- what's inside a file

// Both kinds of picture are a row of labelled parts, so anything extra has a label.
function parts(path) {
  const b = open(path), out = []
  if (path.endsWith('.png')) {
    assert.equal(b.toString('latin1', 1, 4), 'PNG', path)
    for (let at = 8; at < b.length;) { const n = b.readUInt32BE(at); out.push({ label: b.toString('latin1', at + 4, at + 8), bytes: b.subarray(at + 8, at + 8 + n) }); at += 12 + n }
  } else {
    assert.equal(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12), 'RIFFWEBP', path)
    assert.equal(b.readUInt32LE(4) + 8, b.length, `${path} has something after the end`)
    for (let at = 12; at < b.length;) { const n = b.readUInt32LE(at + 4); out.push({ label: b.toString('latin1', at, at + 4), bytes: b.subarray(at + 8, at + 8 + n) }); at += 8 + n + n % 2 }
  }
  return out
}

function sizeOfWebp(path) {
  const { label, bytes: b } = parts(path)[0]
  if (label === 'VP8X') return [b.readUIntLE(4, 3) + 1, b.readUIntLE(7, 3) + 1]
  if (label === 'VP8L') { const n = b.readUInt32LE(1); return [(n & 0x3fff) + 1, (n >> 14 & 0x3fff) + 1] }
  return [b.readUInt16LE(6) & 0x3fff, b.readUInt16LE(8) & 0x3fff]
}

test('every picture we publish is a kind we know how to look inside', () => {
  assert.deepEqual(files.filter(f => /\.(jpe?g|gif|svg|ico|avif|heic|bmp|tiff?|mp4|webm|mov|pdf)$/i.test(f)), [])
})

test('nothing in the pictures but the picture', () => {
  const pictures = files.filter(f => /\.(png|webp)$/.test(f)), ALLOWED = ['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND', 'VP8 ', 'VP8L', 'VP8X', 'ALPH']
  assert.ok(pictures.length >= 64)
  for (const f of pictures) {
    const p = parts(f)
    assert.deepEqual(p.map(x => x.label).filter(l => !ALLOWED.includes(l)), [], f)
    // This kind has a list of what's in it at the front. All it may say is that the picture is see-through.
    if (p[0].label === 'VP8X') assert.equal(p[0].bytes[0] & ~0x10, 0, f)
  }
})

// ---------------------------------------------------------------- the coins' own pictures

test('every coin with a picture has it, whole and square, and nothing is left over', () => {
  // The four new desks have the same picture as OFFICENOUN, on the coins themselves as well as here.
  const wanted = list.staff.filter(c => c.kind !== 'desk').map(c => c.picture).filter(Boolean)
  assert.equal(wanted.length, 62)
  assert.deepEqual([...wanted].sort(), files.filter(f => f.startsWith('art/files/')))
  for (const c of list.staff) {
    if (!c.picture) continue
    const [w, h] = sizeOfWebp(c.picture)
    assert.ok(w === h && [640, 1000].includes(w), `${c.picture} is ${w} by ${h}`)
    assert.ok(open(c.picture).length < 100000, `${c.picture} is heavy`)
    // A file's named after its coin, except that a Chinese name in an address turns into a mess.
    if (/^\w+$/.test(c.id)) assert.equal(c.picture, `art/files/${c.id}.webp`)
    assert.match(c.picture, /^art\/files\/[\w-]+\.webp$/)
  }
})

test('PRINT and the old ones have no picture here, so the page draws the noun instead', () => {
  assert.deepEqual(list.staff.filter(c => !c.picture && c.kind !== 'old').map(c => c.id), ['PRINT'])
  assert.deepEqual(list.staff.filter(c => c.picture && c.kind === 'old'), [])
})

// ---------------------------------------------------------------- the drawings

// Unpacks a small PNG with a palette into rows of colours, with null where you can see through it.
function pixels(path) {
  const p = parts(path), get = label => p.find(x => x.label === label)?.bytes, head = get('IHDR')
  const w = head.readUInt32BE(0), h = head.readUInt32BE(4)
  assert.deepEqual([...head.subarray(8)], [8, 3, 0, 0, 0], path)
  const colours = get('PLTE'), clear = get('tRNS') || Buffer.alloc(0), raw = inflateSync(Buffer.concat(p.filter(x => x.label === 'IDAT').map(x => x.bytes)))
  const rows = []
  for (let y = 0; y < h; y++) {
    const kind = raw[y * (w + 1)], row = Buffer.from(raw.subarray(y * (w + 1) + 1, (y + 1) * (w + 1))), up = rows[y - 1] || Buffer.alloc(w)
    for (let x = 0; x < w; x++) {
      const a = row[x - 1] || 0, b = up[x], c = up[x - 1] || 0, guess = a + b - c
      const near = [a, b, c].reduce((best, v) => Math.abs(guess - v) < Math.abs(guess - best) ? v : best)
      row[x] += [0, a, b, a + b >> 1, near][kind]
    }
    rows.push(row)
  }
  return rows.map(row => [...row].map(i => clear[i] === 0 ? null : '#' + colours.toString('hex', i * 3, i * 3 + 3)))
}

const people = pixels('art/staff.png'), glasses = pixels('art/glasses.png')
const cell = (sheet, n) => sheet.slice(Math.floor(n / 12) * 32, Math.floor(n / 12) * 32 + 32).map(row => row.slice(n % 12 * 32, n % 12 * 32 + 32))
const drawn = c => c.flat().filter(Boolean).length

test('both sheets are twelve across and seven down, 32 pixels each', () => {
  for (const sheet of [people, glasses]) assert.deepEqual([sheet[0].length, sheet.length], [384, 224])
})

test('everybody is drawn, and no two of them are the same', () => {
  const all = Array.from({ length: 79 }, (_, n) => cell(people, n))
  for (const [n, c] of all.entries()) assert.ok(drawn(c) > 300, `number ${n} is hardly there`)
  assert.equal(new Set(all.map(c => JSON.stringify(c))).size, 79)
  for (let n = 79; n < 84; n++) assert.equal(drawn(cell(people, n)) + drawn(cell(glasses, n)), 0)
})

// The frames go from column 7 to 22 and row 11 to 16, and the lenses are the two 4 by 4 squares in them.
test('the glasses are where the page expects, in the colours the list says', () => {
  for (const c of list.staff) {
    const face = cell(people, c.sprite), only = cell(glasses, c.sprite), rims = c.rims || [c.rim, c.rim]
    only.forEach((row, y) => row.forEach((p, x) => {
      if (p) assert.ok(p === face[y][x] && y >= 11 && y <= 16 && x >= 7 && x <= 22, `${c.id} at ${x}, ${y}`)
    }))
    assert.deepEqual([only[11][10], only[11][17], only[16][15], only[16][22]], [rims[0], rims[1], rims[0], rims[1]], c.id)
    // The page paints black frames lighter in the dark, and only has the list to know them by.
    const frame = only.flatMap((row, y) => row.filter((p, x) => p && !(y > 11 && y < 16 && x > 10 && (x - 11) % 7 < 4)))
    assert.equal(frame.includes('#000000'), c.rim === '#000000', c.id)
    // Two columns of white and two of black, unless the list says otherwise. When it says null the
    // lenses are something else altogether and the page leaves them alone.
    if (c.eyes === null) continue
    const [white, black] = c.eyes || ['#ffffff', '#000000']
    for (const left of [11, 18]) for (let y = 12; y < 16; y++) assert.deepEqual(only[y].slice(left, left + 4), [white, white, black, black], c.id)
  }
})

test("the owl's glasses move with him when he walks", () => {
  const still = cell(glasses, 76), moved = (sheet, dx, dy) => sheet.map((row, y) => row.map((_, x) => still[y - dy]?.[x - dx] ?? null))
  assert.deepEqual(cell(glasses, 77), moved(still, -1, -1)); assert.deepEqual(cell(glasses, 78), moved(still, 1, -1))
  for (const n of list.owl) cell(glasses, n).forEach((row, y) => row.forEach((p, x) => { if (p) assert.equal(p, cell(people, n)[y][x]) }))
})

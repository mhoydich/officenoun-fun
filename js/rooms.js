// What's behind each window, with the light on and with it off.
import { clamp, css, dice, dots, lch, mix, rgb, seedOf, sheet, stamp } from './paint.js'
import { ARM, FRIDGE, INK, LAMPS, LAPTOP, lamp } from './things.js'
import { SPECIAL } from './special.js'

// How tall a room is, how far down the desk starts, and how far down the top of a person's square is.
// The basement's ceilings are low.
export const UPSTAIRS = { tall: 40, desk: 32, seat: 4 }, DOWNSTAIRS = { tall: 35, desk: 30, seat: 2 }

// The colour of the light on every floor, from the roof down: how light, how strong, which hue.
export const LIGHT = {
  15: [0.93, 0.09, 97], 14: [0.9, 0.125, 91], 13: [0.87, 0.125, 113], 12: [0.875, 0.148, 83], 11: [0.85, 0.156, 76], 10: [0.825, 0.162, 69], 9: [0.8, 0.168, 61], 8: [0.772, 0.174, 53],
  7: [0.745, 0.18, 45], 6: [0.72, 0.185, 37], 5: [0.697, 0.19, 29], 4: [0.677, 0.195, 21], 3: [0.66, 0.198, 12], 2: [0.645, 0.198, 3], 1: [0.632, 0.192, 354],
  B1: [0.62, 0.115, 52], B2: [0.58, 0.11, 47], B3: [0.54, 0.1, 43], B4: [0.5, 0.092, 39],
}
const LAMP = { 14: 'table', 13: 'tubes', 12: 'laptop', 11: 'tubes', 10: 'angle', 9: 'angle', 8: 'globe', 7: 'globe', 6: 'banker', 5: 'dome', 4: 'dome', 3: 'pendant', 2: 'pendant', 1: 'fridge' }
export const lampOf = floor => LAMP[floor] || (floor[0] === 'B' ? 'bulb' : 'table')

// From deep in a corner (0) to right beside the lamp (1).
export function tones(floor) {
  const [l, c, h] = LIGHT[floor] || LIGHT[1]
  const deep = lch(l - 0.27, c * 0.86, h - 14), dim = lch(l - 0.12, c * 1.02, h - 6), full = lch(l, c, h)
  // A bare bulb's yellower than a good lamp.
  const pale = floor[0] === 'B' ? lch(l + 0.2, c * 0.98, h + 26) : lch(Math.min(0.975, l + 0.13), c * 0.62, h + (92 - h) * 0.3)
  const stops = [deep, dim, full, pale]
  return t => { const k = clamp(t) * 3, i = Math.min(2, Math.floor(k)); return mix(stops[i], stops[i + 1], k - i) }
}

// How much light reaches a dot, by the kind of lamp and where it is.
function glow(kind, lx, ly, w) {
  if (kind === 'tubes') return (x, y) => clamp(1.02 - y / 58 - Math.max(0, Math.abs(x - lx) - w * 0.36) / 40)
  if (kind === 'pendant') return (x, y) => { const d = Math.hypot(x - lx, (y - ly) * 0.8); return clamp(1.12 / (1 + (d / 17) ** 1.6) * (y < ly ? 0.55 : 1) + 0.16) }
  if (kind === 'banker' || kind === 'dome') return (x, y) => { const d = Math.hypot(x - lx, y - ly); return clamp(1.1 / (1 + (d / 15) ** 1.7) * (y < ly ? 0.72 : 1) + 0.15) }
  if (kind === 'fridge') return (x, y) => clamp(1.05 - Math.abs(x - lx) / 44 - Math.abs(y - ly) / 95)
  return (x, y) => clamp(1.12 / (1 + (Math.hypot(x - lx, y - ly) / 16) ** 1.65) + 0.14)
}

// Things a room can be told apart by.
const POTS = [['#1c9c97', '#6fd6cf'], ['#e4572e', '#ff9b77'], ['#8a5bbf', '#c6a2ea'], ['#3f5fa8', '#86a6ee'], ['#d99a1f', '#ffd27a']]

export function furnish(who, floor, w, place) {
  const kind = lampOf(floor), roll = dice(seedOf(who.id)), right = place % 2 === 1, spare = w - 34
  const pot = POTS[Math.floor(roll() * POTS.length)]
  const seat = kind === 'fridge' ? (right ? -5 : 5) : ['pendant', 'tubes', 'bulb'].includes(kind) ? 1 : right ? -2 : 3
  const size = floor[0] === 'B' ? DOWNSTAIRS : UPSTAIRS, special = SPECIAL[who.id]
  const nx = special?.seat ?? Math.round(spare / 2) + seat + (spare ? (right ? -3 : 3) : 0)
  return { ...size, kind, right, pot, nx, ny: size.seat, w, floor, who, special }
}

export function litRoom(room, person, swing = 0) {
  const { kind, right, pot, nx, ny, w, floor, tall: h, desk: top, special } = room, tone = tones(floor)
  const L = special?.lamp === false ? null : LAMPS[kind]
  let lx, ly, px = 0, py = 0, flip = false
  if (L && L.hangs) {
    px = kind === 'tubes' ? Math.round((w - 25) / 2) : right ? 1 : w - L.rows[0].length - 1
    py = 0
    if (kind === 'bulb') px = right ? 3 + swing : w - 6 + swing
    lx = px + L.at[0]; ly = py + L.at[1]
  } else if (L) {
    const lw = L.rows[0].length
    flip = right
    px = right ? w - lw : 0
    py = top - L.rows.length
    lx = flip ? px + lw - 1 - L.at[0] : px + L.at[0]; ly = py + L.at[1]
  } else if (kind === 'fridge') { px = right ? w - 10 : 0; py = top - 14; lx = right ? w - 5 : 5; ly = py + 6 }
  else if (kind === 'laptop') { px = right ? w - 10 : 1; py = top - 6; lx = right ? w - 7 : 7; ly = 10 }
  if (special?.lamp === false) { lx = 80; ly = 11 }
  const light = special?.light?.(w) || glow(kind, lx, ly, w)
  const [c, g] = sheet(w, h)
  // Whatever's in a room is lit by it too.
  const lay = (draw, bright = 0.1) => {
    const [s, k] = sheet(w, h), full = tone(0.7)
    draw(k); k.globalCompositeOperation = 'source-atop'
    k.drawImage(dots(w, h, (x, y) => { const v = light(x, y); return v > 0.55 ? [...full, bright + (v - 0.55) * 0.22] : [...mix(tone(0), [24, 10, 40], 0.45), 0.1 + (0.55 - v) * 0.62] }), 0, 0)
    g.drawImage(s, 0, 0)
  }
  g.drawImage(dots(w, h, (x, y) => { const v = tone(light(x, y)); return y === 0 ? mix(v, [20, 14, 24], 0.28) : v }), 0, 0)

  if (special?.things) lay(special.things(room), 0.04)
  // Somebody between a lamp and a wall leaves a shadow on it.
  if (person) {
    const [s, k] = sheet(w, h), away = lx < nx + 16 ? 1 : -1
    k.drawImage(person, nx + away * 3, ny + (ly < 14 ? 3 : 1))
    k.globalCompositeOperation = 'source-in'; k.fillStyle = css(tone(0)); k.fillRect(0, 0, w, h)
    g.globalAlpha = 0.5; g.drawImage(s, 0, 0); g.globalAlpha = 1
  }
  if (L) { g.save(); if (flip) { g.translate(px * 2 + L.rows[0].length, 0); g.scale(-1, 1) } g.drawImage(lamp(kind, ...pot), px, py); g.restore() }
  else if (kind === 'fridge') stamp(g, px, py, FRIDGE, INK, right)
  else if (kind === 'laptop') stamp(g, right ? w - 12 : 0, 3, ARM, INK, right)
  if (person) lay(k => k.drawImage(person, nx, ny))
  desk(g, w, top, h, tone, light)
  if (kind === 'laptop') stamp(g, px, py + 1, LAPTOP, INK)
  if (special?.front) lay(special.front(room), 0.04)
  return c
}

function desk(g, w, top, h, tone, light) {
  g.drawImage(dots(w, h - top, (x, y) => {
    const v = light(x, top)
    if (y === 0) return mix(tone(0.55 + v * 0.45), [255, 250, 235], 0.32)
    if (y === 1) return mix(tone(0.3 + v * 0.55), [120, 60, 30], 0.22)
    if (y === 2) return mix(tone(0), [30, 12, 20], 0.62)
    return mix(tone(0.05 + v * 0.3), [60, 22, 30], y === h - top - 1 ? 0.62 : 0.36)
  }), 0, top)
}

// Nights again, but only the laptop's on.
export function screenRoom(room, person) {
  const { right, nx, ny, w, tall: h, desk: top } = room, [c, g] = sheet(w, h), lx = right ? w - 8 : 8, ly = top - 5
  const light = (x, y) => clamp(1.15 / (1 + (Math.hypot(x - lx, y - ly) / 13) ** 1.7))
  g.drawImage(dots(w, h, (x, y) => mix([10, 13, 28], [74, 128, 190], light(x, y) * 0.8)), 0, 0)
  const [s, k] = sheet(w, h)
  k.drawImage(person, nx, ny); k.globalCompositeOperation = 'source-atop'
  k.drawImage(dots(w, h, (x, y) => { const v = light(x, y); return [...mix([8, 12, 34], [130, 190, 255], v), 0.82 - v * 0.45] }), 0, 0)
  g.drawImage(s, 0, 0)
  g.drawImage(dots(w, h - top, (x, y) => mix([12, 14, 28], [96, 150, 210], y === 0 ? light(x, top) * 0.9 : y < 3 ? light(x, top) * 0.4 : 0.03)), 0, top)
  stamp(g, right ? w - 10 : 1, top - 5, LAPTOP, INK)
  return c
}

// What a lit window does to the concrete round it: strong on the sill, less above, faint beside.
const REACH = 7
const spills = new Map()
export function spill(floor, w, tall, slab) {
  const key = [floor, w, tall].join()
  if (!spills.has(key)) {
    const c = tones(floor)(0.66), W = w + REACH * 2, H = tall + slab * 2
    spills.set(key, dots(W, H, (i, j) => {
      const x = i - REACH, y = j - slab, out = Math.max(0, x < 0 ? -x : x - w + 1), fade = out ? (1 - out / (REACH + 1)) ** 2 : 1
      let a = 0
      if (y >= tall) a = [0.7, 0.5, 0.27, 0.16, 0.07][y - tall] * fade
      else if (y < 0) a = [0.07, 0.12, 0.2, 0.34, 0.5][y + slab] * fade
      else if (out) a = [0, 0.2, 0.13, 0.05][out] || 0
      return a ? [...c, a] : null
    }))
  }
  return { picture: spills.get(key), reach: REACH }
}

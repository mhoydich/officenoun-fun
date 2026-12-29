// Puts the pictures together: who's lit, who's looking where, what's landed on the desk, and the owl going past.
import { clamp, css, dots, mix, rgb, seedOf, sheet } from './paint.js'
import { SLAB, WIDE } from './plan.js'
import { furnish, litRoom, screenRoom, spill } from './rooms.js'
import { layOut, put } from './money.js'
import { fall, rise, screen, swing, unwell } from './lights.js'
import { bright } from './dance.js'
import { SCORE } from './sound.js'

const DIM = [124, 132, 164], INKY = [9, 10, 18]
const DROP = 150          // how long a coin takes to come down
export const landing = k => 170 + k * 46

// One window and everything it remembers.
export function cell(spot, row, person, head, eyes) {
  const own = (seedOf(person.id) % 997) / 997, room = furnish(person, row.floor, spot.w, spot.place)
  const plain = person.eyes === undefined ? ['#ffffff', '#000000'] : person.eyes, rims = person.rims || [person.rim, person.rim]
  return { id: person.id, person, row, x: spot.x, w: spot.w, place: spot.place, room, own, head, eyes,
    white: plain && rgb(plain[0]), black: plain && rgb(plain[1]), lids: rims.map(r => css(mix(rgb(r), [18, 14, 26], r === '#000000' ? 0.02 : 0.28).map((v, i) => r === '#000000' ? [52, 48, 62][i] : v))),
    on: false, real: false, since: -1e9, off: -1e9, ping: -1e9, blink: 0, gx: 1, gy: 0, lid: 0, coins: null, seen: new Map() }
}

// When every light's on they get to dance. This is when they started, and where the beat's got to.
let began = 0
export const dance = at => { began = at }
export const beatAt = now => began ? (now - began) / 1000 / SCORE.beat : -1

// The lights are down while the whole building's moving, because bright floors going past are as good as flashing,
// and some people can't look at flashing. This is when it set off.
let off = -1e9
export const setOff = at => { off = at }
const down = t => t < 0 || t > 1080 ? 1 : t < 170 ? 1 - 0.73 * t / 170 : 0.27 + 0.73 * clamp((t - 830) / 250)

// However bright a window is right now.
export const level = (c, now) => glow(c, now) * down(now - off)
function glow(c, now) {
  if (began && c.on) return bright(beatAt(now), c.row.index, c.place, (c.x + c.w / 2) / WIDE)
  if (!c.on) return fall(c.room.kind, now - c.off) * (now - c.off < 400 ? 1 : 0)
  let b = rise(c.room.kind, now - c.since, c.own)
  if (c.row.floor === '13' && now - c.since > 1400) b *= unwell(now)
  const p = now - c.ping
  if (p >= 0 && p < 320) b += 0.16 * (1 - p / 320) ** 2
  return b
}

const picture = (c, key, make) => { if (!c.seen.has(key)) c.seen.set(key, make()); return c.seen.get(key) }
export function lit(c, sway = 0) { return picture(c, sway, () => litRoom(c.room, c.head, sway)) }

export function change(c, cents) {
  const suite = c.w > 100, room = suite ? c.w - c.room.nx - 42 : c.w - (c.w < 40 ? 10 : 16)
  c.coins = cents > 0 ? layOut(cents, room, suite ? room : c.w - 3) : null
  c.seen.delete('desk')
}
// Coins go on the other side of the desk from the lamp.
export function pocket(c) {
  const { right, w, desk } = c.room, wide = c.coins.wide
  const x = c.w > 100 ? Math.round(c.room.nx + 38) : right ? 2 : w - wide - 2
  return [Math.max(1, x), desk + 1]
}
function settled(c) {
  return picture(c, 'desk', () => { const [s, g] = sheet(c.w, c.room.tall); if (c.coins) { const [x, y] = pocket(c); for (const p of c.coins.pieces) put(g, p, x, y) } return s })
}

export function makeScene(canvas, rows, bx, shell) {
  const g = canvas.getContext('2d')
  g.imageSmoothingEnabled = false
  const [base, b] = sheet(canvas.width, canvas.height)
  shell(b)
  // In the dark there's nothing to see of anybody but their glasses.
  for (const row of rows) for (const c of row.list) {
    b.globalAlpha = 0.5; b.drawImage(c.eyes, bx + c.x + c.room.nx, row.y + c.room.ny); b.globalAlpha = 1
    if (c.room.special?.dark) { b.save(); b.translate(bx + c.x, row.y); c.room.special.dark(b); b.restore() }
  }
  g.drawImage(base, 0, 0)
  const [spare, sg] = sheet(WIDE, 48)

  function eyes(c, x, y, b) {
    if (!c.white) return
    const k = clamp(b), white = mix(mix(DIM, c.white, 0.18), c.white, k), black = mix(mix(INKY, c.black, 0.35), c.black, k)
    for (const [side, dx] of [[0, 11], [1, 18]]) {
      const ex = x + c.room.nx + dx, ey = y + c.room.ny + 12
      if (c.lid === 2) { g.fillStyle = c.lids[side]; g.globalAlpha = 0.45 + 0.55 * k; g.fillRect(ex, ey, 4, 4); g.globalAlpha = 1; continue }
      g.fillStyle = css(white); g.fillRect(ex, ey, 4, 4)
      g.fillStyle = css(black); g.fillRect(ex + c.gx, ey + (c.gy > 0 ? 1 : 0), 2, c.gy ? 3 : 4)
      if (c.lid === 1) { g.fillStyle = c.lids[side]; g.globalAlpha = 0.45 + 0.55 * k; g.fillRect(ex, ey, 4, 2); g.globalAlpha = 1 }
    }
  }

  function window(c, y, now, torch) {
    const x = bx + c.x, bright = level(c, now), ms = now - c.since
    if (c.on && c.room.kind === 'laptop' && ms < 700) { g.globalAlpha = screen(ms); g.drawImage(picture(c, 'screen', () => screenRoom(c.room, c.head)), x, y); g.globalAlpha = 1 }
    if (bright > 0) {
      const pic = lit(c, c.room.kind === 'bulb' && c.on ? swing(ms) : 0)
      g.globalAlpha = Math.min(1, bright); g.drawImage(pic, x, y)
      if (c.coins) {
        if (!c.on || ms > landing(c.coins.pieces.length) + DROP) g.drawImage(settled(c), x, y)
        else {
          const [px, py] = pocket(c)
          c.coins.pieces.forEach((p, k) => { const t = (ms - landing(k)) / DROP + 1; if (t > 0) { const up = t < 1 ? Math.round(15 * (1 - t * t)) : t < 1.35 ? 1 : 0; put(g, p, x + px, y + py - up) } })
        }
      }
      if (bright > 1.01) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(0.4, bright - 1); g.drawImage(pic, x, y); g.globalCompositeOperation = 'source-over' }
      g.globalAlpha = 1
    }
    eyes(c, x, y, Math.max(bright, c.on && c.room.kind === 'laptop' && ms < 700 ? 0.6 : 0))
    if (torch && bright < 0.9) beam(c, x, y, torch)
  }

  // The torch only shows what it lands on.
  function beam(c, x, y, t) {
    const dx = t.x - c.x, from = t.dir > 0 ? dx : dx - CONE.w
    if (from > c.w || from + CONE.w < 0) return
    sg.clearRect(0, 0, WIDE, 48); sg.globalCompositeOperation = 'source-over'
    sg.drawImage(cone(t.dir), from, t.y - 24)
    sg.globalCompositeOperation = 'source-in'
    sg.drawImage(lit(c), 0, 0)
    g.drawImage(spare, 0, 0, c.w, c.room.tall, x, y, c.w, c.room.tall)
    const f = (c.room.nx + 16 - dx) * t.dir
    if (f > 8 && f < CONE.w - 6) { g.save(); g.beginPath(); g.rect(x, y, c.w, c.room.tall); g.clip(); eyes(c, x, y, 0.8); g.restore() }
  }

  return {
    canvas, rows, bx, base, g,
    // Puts a corner of the picture back the way it was, and lets somebody draw over it.
    patch(x, y, w, h, over) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.clearRect(x, y, w, h); g.drawImage(base, x, y, w, h, x, y, w, h); over?.(g); g.restore() },
    paint(row, now, owl) {
      const i = rows.indexOf(row), y = row.y - SLAB, h = row.tall + SLAB * 2
      g.save(); g.beginPath(); g.rect(bx - 1, y, WIDE + 2, h); g.clip()
      g.clearRect(bx - 1, y, WIDE + 2, h); g.drawImage(base, bx - 1, y, WIDE + 2, h, bx - 1, y, WIDE + 2, h)
      const torch = owl && owl.torch
      for (const c of row.list) window(c, row.y, now, torch)
      if (owl) for (const c of [...row.list, ...(row.door ? [row.door] : [])]) {
        g.save(); g.beginPath(); g.rect(bx + c.x, row.y, c.w, row.tall); g.clip()
        if (c === row.door) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.34; g.drawImage(cone(torch.dir), bx + torch.x - (torch.dir > 0 ? 0 : CONE.w), row.y + torch.y - 24); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1 }
        owl.draw(g, bx, row.y, c === row.door ? 0 : level(c, now)); g.restore()
      }
      g.globalCompositeOperation = 'lighter'
      for (const r of [rows[i - 1], row, rows[i + 1]]) if (r) for (const c of r.list) {
        const v = Math.min(1.25, level(c, now) + (c.on && c.room.kind === 'laptop' && now - c.since < 330 ? 0.15 : 0))
        if (v > 0.01) { const s = spill(r.floor, c.w, r.tall, SLAB); g.globalAlpha = Math.min(1, v * 0.8); g.drawImage(s.picture, bx + c.x - s.reach, r.y - SLAB) }
      }
      g.restore()
    },
  }
}

// The cone of a torch: strong near the hand, gone by the next desk.
const CONE = { w: 62, h: 48 }
const cones = new Map()
export function cone(dir) {
  if (!cones.has(dir)) cones.set(dir, dots(CONE.w, CONE.h, (i, j) => {
    const x = dir > 0 ? i : CONE.w - 1 - i, y = j - 24 + x * 0.12, half = 2.2 + x * 0.36, edge = half - Math.abs(y), far = Math.hypot(x, y) / (CONE.w - 1)
    if (edge <= 0 || far >= 1) return null
    return [255, 255, 255, (edge < 1.2 ? 0.35 : 1) * 0.94 * (1 - far ** 3.2)]
  }))
  return cones.get(dir)
}

// The petty cash tin, with the lid off, looking straight down into it. You can push the money about.
import { css, dice, dots, sheet } from './paint.js'
import { face, shade, spread } from './faces.js'
import { isNote } from './money.js'

const WALL = 5                       // the tin's edge
const DRAG = { coin: 150, note: 330 } // how quickly each one stops, in dots a second, a second
const THUMB = 7                      // how big a finger is, pushing

export function makeTin(canvas, ears, still) {
  const g = canvas.getContext('2d')
  let W = 0, H = 0, bx = 0, tw = 0, th = 0, back = null, list = [], raf = 0, last = 0, shown = false
  const thumbs = new Map()

  // The tin's drawn sitting in the ground, because that's how far down we are.
  function draw() {
    const roll = dice(96), [c, k] = sheet(W, H)
    k.drawImage(dots(W, H, (x, y) => { const r = roll(); return [27, 19, 16].map(q => q * (r < 0.05 ? 1.4 : r > 0.95 ? 0.7 : 1)) }), 0, 0)
    for (let i = 0; i < W / 7; i++) { const x = roll() * W | 0, y = roll() * H | 0, w = 2 + roll() * 5 | 0; k.fillStyle = '#3a2e2a'; k.fillRect(x, y, w, Math.ceil(w * 0.6)); k.fillStyle = '#4d3f39'; k.fillRect(x, y, w - 1, 1) }
    const box = (x, y, w, h, ink) => { k.fillStyle = ink; k.fillRect(bx + x, y, w, h) }, y = 9
    // The lid's behind it, folded back, with the lock.
    box(4, y - 6, tw - 8, 6, '#6f2418'); box(4, y - 6, tw - 8, 1, '#b4523a'); box(tw / 2 - 5 | 0, y - 5, 10, 4, '#c9973f'); box((tw / 2 | 0) - 1, y - 4, 2, 2, '#3a2410')
    box(18, y - 2, 12, 3, '#8a8f99'); box(tw - 30, y - 2, 12, 3, '#8a8f99')
    // The box.
    box(0, y, tw, th, '#8e2f1f'); box(0, y, tw, 1, '#e07a55'); box(0, y, 1, th, '#c65f40'); box(tw - 1, y, 1, th, '#5c1c12'); box(0, y + th - 1, tw, 1, '#4a150d')
    box(3, y + 3, tw - 6, th - 6, '#5c1c12'); box(4, y + 4, tw - 8, th - 8, '#23343a')
    k.drawImage(dots(tw - 10, th - 10, (i, j) => { const r = roll(), edge = Math.min(i, j * 1.0), far = Math.min(tw - 11 - i, th - 11 - j); return [44, 66, 70].map(q => q * (edge < 5 ? 0.62 + edge * 0.07 : 1) * (far < 1 ? 1.14 : 1) * (r < 0.03 ? 0.88 : r > 0.985 ? 1.12 : 1)) }), bx + 5, y + 5)
    // Scratches from sixty years of being shaken.
    for (let i = 0; i < 16; i++) { const x = 8 + roll() * (tw - 30) | 0, q = 8 + roll() * (th - 18) | 0; k.fillStyle = css([150, 178, 176], 0.14); k.fillRect(bx + x, y + q, 3 + roll() * 9 | 0, 1) }
    back = c
  }

  function lay(cents, wide) {
    W = canvas.width = wide; tw = Math.min(wide - 8, 236); bx = Math.floor((wide - tw) / 2)
    const s = spread(cents, tw - WALL * 2 - 10)
    th = Math.max(74, s.tall + WALL * 2 + 14)
    H = canvas.height = th + 9 + 14
    list = s.list.map(q => { const coin = !isNote(q.v), w = q.f.width, h = q.f.height; return { v: q.v, wad: q.wad, f: q.f, s: shade(q), coin, w, h, r: w / 2, x: bx + WALL + 6 + q.x + w / 2 + Math.floor((tw - WALL * 2 - 12 - s.wide) / 2), y: 9 + WALL + 7 + q.y + h / 2, vx: 0, vy: 0, held: null } })
    draw(); paint()
  }

  function paint() {
    g.drawImage(back, 0, 0)
    for (const notes of [true, false]) for (const p of list) if (p.coin !== notes) {
      const x = Math.round(p.x - p.w / 2), y = Math.round(p.y - p.h / 2), up = p.held ? 1 : 0
      g.globalAlpha = 0.45; g.drawImage(p.s, x + 1 + up, y + 1 + up); g.globalAlpha = 1; g.drawImage(p.f, x - up, y - up)
    }
  }

  // One step of a two-hundredth of a second. Coins knock into coins, walls stop everything, and it all slows down.
  let heard = 0
  function clink(p, hard, now) { if (hard < 26 || now - heard < 18) return; heard = now; ears.coin(p.v, (p.x / W - 0.5) * 1.4, Math.min(1.6, 0.35 + hard / 190)) }
  function step(dt, now) {
    for (const p of list) {
      if (p.held) { const t = p.held; p.vx = (t.x + p.gx - p.x) * 22; p.vy = (t.y + p.gy - p.y) * 22 }
      else { const v = Math.hypot(p.vx, p.vy), slow = Math.max(0, v - (p.coin ? DRAG.coin : DRAG.note) * dt) / (v || 1); p.vx *= slow; p.vy *= slow }
      p.x += p.vx * dt; p.y += p.vy * dt
    }
    const coins = list.filter(p => p.coin)
    // A bare finger shoves whatever's in its way.
    for (const t of thumbs.values()) if (!t.has) for (const p of coins) {
      const dx = p.x - t.x, dy = p.y - t.y, d = Math.hypot(dx, dy) || 1, over = p.r + THUMB - d
      if (over > 0) { const nx = dx / d, ny = dy / d, push = Math.max(0, t.vx * nx + t.vy * ny), have = p.vx * nx + p.vy * ny; p.x += nx * over; p.y += ny * over; if (push > have) { p.vx += nx * (push - have); p.vy += ny * (push - have) } }
    }
    for (let i = 0; i < coins.length; i++) for (let j = i + 1; j < coins.length; j++) {
      const a = coins[i], b = coins[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, over = a.r + b.r - d
      if (over <= 0) continue
      const nx = dx / d, ny = dy / d, ma = a.held ? 1e6 : a.r * a.r, mb = b.held ? 1e6 : b.r * b.r, all = ma + mb
      a.x -= nx * over * mb / all; a.y -= ny * over * mb / all; b.x += nx * over * ma / all; b.y += ny * over * ma / all
      const meet = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
      if (meet > 0) { const j2 = meet * 1.42 / all; a.vx -= nx * j2 * mb; a.vy -= ny * j2 * mb; b.vx += nx * j2 * ma; b.vy += ny * j2 * ma; clink(a.r < b.r ? a : b, meet, now) }
    }
    // Coins ride along on a note that's being moved.
    for (const n of list) if (!n.coin && n.held) for (const p of coins) if (!p.held && Math.abs(p.x - n.x) < n.w / 2 && Math.abs(p.y - n.y) < n.h / 2) { p.vx += (n.vx - p.vx) * 0.12; p.vy += (n.vy - p.vy) * 0.12 }
    for (const p of list) {
      const hw = p.w / 2, hh = p.h / 2, x0 = bx + WALL + hw, x1 = bx + tw - WALL - hw, y0 = 9 + WALL + hh, y1 = 9 + th - WALL - hh
      if (p.x < x0 || p.x > x1) { if (p.coin) clink(p, Math.abs(p.vx) * 0.7, now); p.x = p.x < x0 ? x0 : x1; p.vx *= -0.3 }
      if (p.y < y0 || p.y > y1) { if (p.coin) clink(p, Math.abs(p.vy) * 0.7, now); p.y = p.y < y0 ? y0 : y1; p.vy *= -0.3 }
    }
  }
  function run(now) {
    raf = 0
    let left = Math.min(0.05, (now - last) / 1000); last = now
    for (; left > 0; left -= 0.005) step(Math.min(0.005, left), now)
    for (const t of thumbs.values()) { t.vx *= 0.8; t.vy *= 0.8 }
    paint()
    if (thumbs.size || list.some(p => Math.hypot(p.vx, p.vy) > 0.5)) raf = requestAnimationFrame(run)
  }
  function go() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(run) } }

  const at = e => { const r = canvas.getBoundingClientRect(), k = canvas.width / r.width; return [(e.clientX - r.left) * k, (e.clientY - r.top) * k] }
  const under = (x, y) => { for (const coin of [true, false]) for (let i = list.length - 1; i >= 0; i--) { const p = list[i]; if (p.coin === coin && !p.held && (coin ? Math.hypot(p.x - x, p.y - y) < p.r + 2 : Math.abs(p.x - x) < p.w / 2 && Math.abs(p.y - y) < p.h / 2)) return p } return null }
  // A finger that lands on money has hold of it. Anywhere else and the page can still scroll.
  canvas.addEventListener('touchstart', e => { const t = e.changedTouches[0], [x, y] = at(t); if (under(x, y)) e.preventDefault() }, { passive: false })
  canvas.addEventListener('pointerdown', e => {
    const [x, y] = at(e), p = under(x, y), t = { x, y, vx: 0, vy: 0, t: e.timeStamp, has: p }
    if (p) { p.held = t; p.gx = p.x - x; p.gy = p.y - y; list.push(...list.splice(list.indexOf(p), 1)); if (p.coin) ears.coin(p.v, 0, 0.5); else ears.coin(p.v, 0, 1) }
    thumbs.set(e.pointerId, t); try { canvas.setPointerCapture(e.pointerId) } catch {}
    go()
  })
  canvas.addEventListener('pointermove', e => { const t = thumbs.get(e.pointerId); if (!t) return; const [x, y] = at(e), dt = Math.max(4, e.timeStamp - t.t) / 1000; t.vx = t.vx * 0.4 + (x - t.x) / dt * 0.6; t.vy = t.vy * 0.4 + (y - t.y) / dt * 0.6; t.x = x; t.y = y; t.t = e.timeStamp; go() })
  const lift = e => { const t = thumbs.get(e.pointerId); if (!t) return; thumbs.delete(e.pointerId); if (t.has) { t.has.held = null; const v = Math.hypot(t.has.vx, t.has.vy), most = 420; if (v > most) { t.has.vx *= most / v; t.has.vy *= most / v } } go() }
  canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift)

  // The first time it's seen, it lands.
  function drop() {
    if (shown || still()) return
    shown = true
    const roll = dice(Date.now() | 0)
    for (const p of list) if (p.coin) { p.vx = (roll() - 0.5) * 70; p.vy = (roll() - 0.5) * 50 }
    go()
  }
  return { lay, drop, get pieces() { return list } }
}

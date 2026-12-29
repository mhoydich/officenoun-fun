// The petty cash tin, with the lid off, looking straight down into it. You can push the money about.
import { clamp, css, dice, dots, sheet } from './paint.js'
import { face, shade, spread } from './faces.js'
import { isNote } from './money.js'

const WALL = 5                       // the tin's edge
const OVER = 21, UNDER = 14          // how much dirt there is above it and below
const DRAG = { coin: 150, note: 330 } // how quickly each one stops, in dots a second, a second
const THUMB = 7, HAND = 3            // how big a finger is, pushing, and a mouse's hand

export function makeTin(canvas, ears, still) {
  const g = canvas.getContext('2d')
  let W = 0, H = 0, bx = 0, tw = 0, th = 0, back = null, list = [], raf = 0, last = 0, shown = false
  const thumbs = new Map()

  // The tin's drawn sitting in the ground, because that's how far down we are.
  function draw() {
    const roll = dice(96), [c, k] = sheet(W, H)
    // It's only a bit rougher than the page around it, and it smooths out before it gets to the edge.
    const rough = y => 0.05 * clamp(Math.min(y / (OVER - 6), (H - y) / UNDER))
    k.drawImage(dots(W, H, (x, y) => { const r = roll(), n = rough(y); return [27, 19, 16].map(q => q * (r < n ? 1.4 : r > 1 - n ? 0.7 : 1)) }), 0, 0)
    for (let i = 0; i < W / 7; i++) { const x = roll() * W | 0, y = 8 + roll() * (H - 18) | 0, w = 2 + roll() * 5 | 0; k.fillStyle = '#3a2e2a'; k.fillRect(x, y, w, Math.ceil(w * 0.6)); k.fillStyle = '#4d3f39'; k.fillRect(x, y, w - 1, 1) }
    const box = (x, y, w, h, ink) => { k.fillStyle = ink; k.fillRect(bx + x, y, w, h) }, y = OVER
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
    // Its edges are in line with the words over it, wherever there's room for all of them.
    const p = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--p')) || 2
    W = canvas.width = wide; tw = Math.min(wide - 8, Math.floor(620 / p)); bx = Math.floor((wide - tw) / 2)
    const s = spread(cents, tw - WALL * 2 - 10)
    th = Math.max(74, s.tall + WALL * 2 + 14)
    H = canvas.height = th + OVER + UNDER
    list = s.list.map(q => { const coin = !isNote(q.v), w = q.f.width, h = q.f.height; return { v: q.v, wad: q.wad, f: q.f, s: shade(q), coin, w, h, r: w / 2, x: bx + WALL + 6 + q.x + w / 2 + Math.floor((tw - WALL * 2 - 12 - s.wide) / 2), y: OVER + WALL + 7 + q.y + h / 2, vx: 0, vy: 0, held: null, met: new Map() } })
    draw(); paint()
  }

  function paint() {
    g.drawImage(back, 0, 0)
    for (const notes of [true, false]) for (const p of list) if (p.coin !== notes) {
      const x = Math.round(p.x - p.w / 2), y = Math.round(p.y - p.h / 2), up = p.held ? 1 : 0
      g.globalAlpha = 0.45; g.drawImage(p.s, x + 1 + up, y + 1 + up); g.globalAlpha = 1; g.drawImage(p.f, x - up, y - up)
    }
  }

  // Money knocks when it comes up against something. Held there, it's quiet.
  let heard = 0
  function clink(p, what, hard, now) {
    const there = now - (p.met.get(what) ?? -99) < 60
    p.met.set(what, now)
    if (there || !p.coin || hard < 26 || now - heard < 18) return
    heard = now; ears.coin(p.v, (p.x / W - 0.5) * 1.4, Math.min(1.6, 0.35 + hard / 190))
  }
  // One step of a two-hundredth of a second. Coins knock into coins, walls stop everything, and it all slows down.
  function step(dt, now) {
    for (const p of list) {
      if (p.held) { const t = p.held; p.vx = (t.x + p.gx - p.x) * 22; p.vy = (t.y + p.gy - p.y) * 22 }
      else { const v = Math.hypot(p.vx, p.vy), slow = Math.max(0, v - (p.coin ? DRAG.coin : DRAG.note) * dt) / (v || 1); p.vx *= slow; p.vy *= slow }
      p.x += p.vx * dt; p.y += p.vy * dt
    }
    const coins = list.filter(p => p.coin)
    // A bare finger shoves whatever's in its way. The coin it's just put down stays put until it's clear of it.
    for (const t of thumbs.values()) if (!t.has) for (const p of coins) {
      const dx = p.x - t.x, dy = p.y - t.y, d = Math.hypot(dx, dy) || 1, over = p.r + t.size - d
      if (p === t.left) { if (over < -6) t.left = null; continue }
      if (over > 0) { const nx = dx / d, ny = dy / d, out = t.loose ? Math.min(over, 0.8) : over, push = Math.max(0, t.vx * nx + t.vy * ny), have = p.vx * nx + p.vy * ny; p.x += nx * out; p.y += ny * out; if (push > have) { p.vx += nx * (push - have); p.vy += ny * (push - have) } }
    }
    for (let i = 0; i < coins.length; i++) for (let j = i + 1; j < coins.length; j++) {
      const a = coins[i], b = coins[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, over = a.r + b.r - d
      if (over <= 0) continue
      const nx = dx / d, ny = dy / d, ma = a.held ? 1e6 : a.r * a.r, mb = b.held ? 1e6 : b.r * b.r, all = ma + mb
      a.x -= nx * over * mb / all; a.y -= ny * over * mb / all; b.x += nx * over * ma / all; b.y += ny * over * ma / all
      const meet = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
      if (meet > 0) { const j2 = meet * 1.42 / all; a.vx -= nx * j2 * mb; a.vy -= ny * j2 * mb; b.vx += nx * j2 * ma; b.vy += ny * j2 * ma }
      a.r < b.r ? clink(a, b, meet, now) : clink(b, a, meet, now)
    }
    // Coins ride along on a note that's being moved.
    for (const n of list) if (!n.coin && n.held) for (const p of coins) if (!p.held && Math.abs(p.x - n.x) < n.w / 2 && Math.abs(p.y - n.y) < n.h / 2) { p.vx += (n.vx - p.vx) * 0.12; p.vy += (n.vy - p.vy) * 0.12 }
    for (const p of list) {
      const hw = p.w / 2, hh = p.h / 2, x0 = bx + WALL + hw, x1 = bx + tw - WALL - hw, y0 = OVER + WALL + hh, y1 = OVER + th - WALL - hh
      if (p.x < x0 || p.x > x1) { clink(p, 'x', Math.abs(p.vx) * 0.7, now); p.x = p.x < x0 ? x0 : x1; p.vx *= -0.3 }
      if (p.y < y0 || p.y > y1) { clink(p, 'y', Math.abs(p.vy) * 0.7, now); p.y = p.y < y0 ? y0 : y1; p.vy *= -0.3 }
    }
  }
  function run(now) {
    raf = 0
    let left = Math.min(0.05, (now - last) / 1000); last = now
    for (; left > 0; left -= 0.005) step(Math.min(0.005, left), now)
    for (const t of thumbs.values()) { t.vx *= 0.8; t.vy *= 0.8 }
    paint()
    const moving = p => Math.hypot(p.vx, p.vy) > 0.5
    if (list.some(moving) || [...thumbs.values()].some(t => !t.loose || moving(t))) raf = requestAnimationFrame(run)
  }
  function go() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(run) } }

  const at = e => { const r = canvas.getBoundingClientRect(), k = canvas.width / r.width; return [(e.clientX - r.left) * k, (e.clientY - r.top) * k, k] }
  const under = (x, y, near = 2) => { for (const coin of [true, false]) for (let i = list.length - 1; i >= 0; i--) { const p = list[i]; if (p.coin === coin && !p.held && (coin ? Math.hypot(p.x - x, p.y - y) < p.r + near : Math.abs(p.x - x) < p.w / 2 && Math.abs(p.y - y) < p.h / 2)) return p } return null }
  const hand = (e, x, y, has) => { const mouse = e.pointerType === 'mouse', t = { x, y, cx: e.clientX, cy: e.clientY, vx: 0, vy: 0, t: e.timeStamp, has, size: mouse ? HAND : THUMB }; thumbs.set(e.pointerId, t); return t }
  // A finger that lands on money has hold of it. Anywhere else and the page can still scroll.
  canvas.addEventListener('touchstart', e => { const t = e.changedTouches[0], [x, y] = at(t); if (under(x, y)) e.preventDefault() }, { passive: false })
  canvas.addEventListener('pointerdown', e => {
    const [x, y] = at(e), p = under(x, y, e.pointerType === 'mouse' ? HAND + 2 : 2), t = hand(e, x, y, p)
    if (p) { p.held = t; p.gx = p.x - x; p.gy = p.y - y; list.push(...list.splice(list.indexOf(p), 1)); if (p.coin) ears.coin(p.v, 0, 0.5); else ears.coin(p.v, 0, 1) }
    try { canvas.setPointerCapture(e.pointerId) } catch {}
    go()
  })
  const lift = e => {
    const t = thumbs.get(e.pointerId), p = t?.has; if (!t) return
    // It leaves as fast as the finger was going, so if you'd stopped, that's where it stays.
    if (p) { const v = Math.hypot(t.vx, t.vy), k = Math.min(1, 420 / (v || 1)); p.held = null; p.vx = t.vx * k; p.vy = t.vy * k }
    if (e.pointerType === 'mouse') { t.left = p; t.has = null; t.loose = true } else thumbs.delete(e.pointerId)
    go()
  }
  // A mouse pushes without being pressed, the same as it puts the lights on. When it's the page that's
  // moved, and not the mouse, nothing gets pushed.
  canvas.addEventListener('pointermove', e => {
    let t = thumbs.get(e.pointerId)
    const mouse = e.pointerType === 'mouse', [x, y, k] = at(e), dx = t ? e.clientX - t.cx : 0, dy = t ? e.clientY - t.cy : 0
    if (!t) { if (!mouse) return; t = hand(e, x, y, null); t.loose = true }
    // A menu can open on top and keep the letting go to itself.
    if (mouse && !e.buttons && !t.loose) lift(e)
    const dt = Math.max(4, e.timeStamp - t.t) / 1000
    t.vx = t.vx * 0.4 + dx * k / dt * 0.6; t.vy = t.vy * 0.4 + dy * k / dt * 0.6
    t.x = x; t.y = y; t.cx = e.clientX; t.cy = e.clientY; t.t = e.timeStamp
    if (dx || dy || !t.loose) go()
  })
  canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift)
  canvas.addEventListener('pointerleave', e => { if (thumbs.get(e.pointerId)?.loose) thumbs.delete(e.pointerId) })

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

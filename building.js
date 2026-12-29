import { sheet } from './js/paint.js'
import { ROOF, SLAB, WIDE, basement, tower } from './js/plan.js'
import { roof, shell, sign } from './js/tower.js'
import { block, counter, earth, lobby, pavement, storage } from './js/street.js'
import { cell, change, landing, level, makeScene } from './js/scene.js'
import { makeSky } from './js/sky.js'
import { makeCaption } from './js/caption.js'
import { between, windowAt } from './js/finger.js'
import { ROUND, owlAt, rounds } from './js/owl.js'
import { centsOf } from './js/money.js'
import { swing, unwell } from './js/lights.js'

const $ = id => document.getElementById(id), root = document.documentElement
const still = matchMedia('(prefers-reduced-motion: reduce)')
const read = async (path, how) => { const r = await fetch(path, how); if (!r.ok) throw new Error(path + ' ' + r.status); return r.json() }
const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })
const later = (ms, f) => setTimeout(f, ms)

const [staff, faces, specs] = await Promise.all([read('data/staff.json'), image('art/staff.png'), image('art/glasses.png')])
const people = new Map(staff.staff.map(s => [s.id, s]))
const crop = (from, n) => { const [c, g] = sheet(32, 32); g.drawImage(from, n % 12 * 32, Math.floor(n / 12) * 32, 32, 32, 0, 0, 32, 32); return c }
const plans = { up: tower(staff.floors), down: basement(staff.floors) }
const wings = [
  { el: $('tower'), plan: plans.up },
  { el: $('basement'), plan: plans.down },
].map(w => ({ ...w, canvas: w.el.querySelector('canvas'), rows: w.plan.rows, scene: null, top: 0 }))
const cells = []
for (const w of wings) for (const row of w.rows) {
  row.wing = w
  row.list = row.spots.map(s => { const who = people.get(s.id); return cell(s, row, who, crop(faces, who.sprite), crop(specs, who.sprite)) })
  cells.push(...row.list)
}
const byId = new Map(cells.map(c => [c.id, c]))

// Where everything goes on this screen.
const sky = makeSky($('far'), $('near')), letters = sign()
let p = 2, bx = 0, wide = 0, shift = 0, sign0 = null
function lay() {
  p = parseFloat(getComputedStyle(root).getPropertyValue('--p')) || 2
  const vw = root.clientWidth, big = vw >= 1100 && vw > innerHeight, words = $('words')
  wide = Math.ceil(vw / p); bx = Math.floor((wide - WIDE) / 2); shift = Math.round((vw - wide * p) / 2)
  root.classList.toggle('big', big)
  words.style.minHeight = ''
  if (!big) words.style.minHeight = Math.ceil(Math.max(words.offsetHeight + 14, innerHeight * 0.4) / p) * p + 'px'
  for (const w of wings) { const c = w.canvas; c.width = wide; c.height = w.plan.tall; c.style.width = wide * p + 'px'; c.style.height = w.plan.tall * p + 'px'; c.style.marginLeft = shift + 'px' }
  const top = wings[0].el.offsetTop, roofline = Math.round(top / p) + ROOF - SLAB - 3
  const H = Math.ceil(Math.max(innerHeight, vw < 600 ? innerHeight * 1.3 : 0) / p) + 1, hy = big ? Math.round(H * 0.5) : roofline - 4
  const boxes = [...words.children].map(el => { const r = el.getBoundingClientRect(); return [r.left / p, (r.top + scrollY) / p, r.right / p, (r.bottom + scrollY) / p] })
  for (const c of [$('far'), $('near')]) { c.style.width = wide * p + 'px'; c.style.marginLeft = shift + 'px' }
  sky.lay({ width: wide, height: H, horizon: hy, tall: big ? hy : roofline, big, keep: boxes, moonAt: big ? [Math.round(bx + WIDE + (wide - bx - WIDE) * 0.5), Math.round(hy * 0.34)] : [Math.round(32 / p) + 5, Math.round(32 / p) + 3] })
  $('far').style.height = H * p + 'px'; $('near').style.height = $('near').height * p + 'px'
  wings[0].scene = makeScene(wings[0].canvas, wings[0].rows, bx, g => {
    sign0 = roof(g, bx, letters); block(g, bx, plans.up, wide); shell(g, bx, plans.up, big ? 1 : -1); lobby(g, bx, plans.up, wide); pavement(g, bx, plans.up, wide); counter(g, bx, plans.up.lobby)
    for (const l of letters.lit) g.drawImage(l.picture, sign0.x + l.x, sign0.y)
  })
  wings[1].scene = makeScene(wings[1].canvas, wings[1].rows, bx, g => { earth(g, bx, plans.down, wide); for (const r of plans.down.rows) storage(g, bx, r) })
  for (const w of wings) { w.top = w.canvas.getBoundingClientRect().top + scrollY; for (const r of w.rows) { r.key = null; for (const c of r.list) { const [h, k] = hit(c); h.style.cssText = ''; Object.assign(h.style, { left: shift + (bx + c.x) * p + 'px', top: r.y * p + 'px', width: c.w * p + 'px', height: r.tall * p + 'px' }) } } }
  climb()
}
const hits = new Map()
function hit(c) {
  if (!hits.has(c)) {
    const b = document.createElement('button')
    b.type = 'button'; b.tabIndex = -1; b.dataset.id = c.id
    c.row.wing.el.append(b); hits.set(c, b)
  }
  return [hits.get(c)]
}
function climb() { sky.climb((wings[0].top - scrollY) / p + plans.up.ground - sky.horizon); wake(); skyDue = 0 }

// ---- the lights ----
const label = c => `${c.person.name}, ${c.on ? 'light on' : 'light off'}`
function put(c, on, now = performance.now(), delay = 0) {
  if (c.on === on) return false
  c.on = on
  if (on) { c.since = now + delay; c.blink = now + delay + 330 + c.own * 420 } else c.off = now
  hits.get(c)?.setAttribute('aria-label', label(c))
  wake()
  return true
}
const line = c => { const s = c.person, dot = /[.?!]$/.test(s.name) ? ' ' : '. '; const same = s.line.toLowerCase().startsWith(s.name.toLowerCase()); return (same ? '' : s.name + dot) + s.line + (s.note ? ' ' + s.note + '.' : '') }
let touched = 0
function pass(c, order = 0) {
  const now = performance.now(), fresh = put(c, true, now, order * 14)
  touched = now
  if (!fresh) c.ping = now + order * 14
  caption.ask({ text: line(c), who: c })
  wake()
  return fresh
}

// ---- fingers ----
const fingers = new Map(), gaze = { x: 0, y: 0, at: -1e9 }
const spot = (w, e) => ({ x: (e.clientX - shift) / p - bx, y: (e.clientY + scrollY - w.top) / p })
function look(e) { gaze.x = (e.clientX - shift) / p; gaze.y = (e.clientY + scrollY) / p; gaze.at = performance.now(); wake() }
for (const w of wings) {
  w.el.addEventListener('pointerdown', e => {
    if (e.button) return
    const at = spot(w, e), c = windowAt(w.rows, at.x, at.y)
    fingers.set(e.pointerId, { at, c, was: !!c && c.on, from: [e.clientX, e.clientY], t: performance.now(), far: false })
    look(e)
    if (c && e.pointerType !== 'mouse') pass(c)
  })
  w.el.addEventListener('pointermove', e => {
    const mouse = e.pointerType === 'mouse', now = performance.now()
    let f = fingers.get(e.pointerId)
    if (!f) { if (!mouse) return; const at = spot(w, e); f = { at, c: null, from: [e.clientX, e.clientY], t: now, far: true, seen: now }; fingers.set(e.pointerId, f) }
    if (mouse && now - (f.seen || 0) > 250) f.at = spot(w, e)
    f.seen = now
    if (Math.hypot(e.clientX - f.from[0], e.clientY - f.from[1]) > 9) f.far = true
    const path = e.getCoalescedEvents?.() || [], met = []
    for (const q of path.length ? path : [e]) { const at = spot(w, q); for (const c of between(w.rows, f.at, at)) if (c !== (met.at(-1) || f.c)) met.push(c); f.at = at }
    met.forEach((c, i) => pass(c, i))
    if (met.length) f.c = met.at(-1)
    look(e)
  })
  const done = (e, tap) => {
    const f = fingers.get(e.pointerId)
    if (e.pointerType !== 'mouse') fingers.delete(e.pointerId)
    if (!f) return
    handled = performance.now()
    if (tap && f.c && !f.far && performance.now() - f.t < 700 && (e.pointerType === 'mouse' || f.was)) open(f.c)
    if (e.pointerType === 'mouse') f.far = true
  }
  w.el.addEventListener('pointerup', e => done(e, true))
  w.el.addEventListener('pointercancel', e => done(e, false))
  w.el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') fingers.delete(e.pointerId) })
  w.el.addEventListener('click', e => {
    if (performance.now() - handled < 700 && e.detail) return
    const c = byId.get(e.target.closest('button')?.dataset.id)
    if (c) c.on && !fresh(c) ? open(c) : pass(c)
  })
}
let handled = -1e9
const fresh = c => performance.now() - c.since < 60
function open(c) { console.info('open', c.id) }

// ---- the owl ----
const walk = [...[...plans.down.rows].reverse().map(r => ({ floor: r.floor, cells: r.list, row: r })), { floor: 'street', cells: [] }, ...[...plans.up.rows].reverse().map(r => ({ floor: r.floor, cells: r.list, row: r }))]
const { legs, visits } = rounds(walk), rowOf = new Map(walk.map(f => [f.floor, f.row]))
const frames = [1, -1].map(dir => staff.owl.map(n => { const [c, g] = sheet(32, 32); if (dir < 0) { g.translate(32, 0); g.scale(-1, 1) } g.drawImage(crop(faces, n), 0, 0); const [d, k] = sheet(32, 32); k.drawImage(c, 0, 0); k.globalCompositeOperation = 'source-atop'; k.fillStyle = 'rgba(9,11,26,.62)'; k.fillRect(0, 0, 32, 32); return [c, d] }))
let owl = null, rounded = Date.now()
function rove(clock) {
  owl = owlAt(legs, clock)
  for (const c of cells) if (c.on && !c.real) { const v = visits.get(c.id); if (Math.floor((clock - v) / ROUND) > Math.floor((rounded - v) / ROUND)) put(c, false) }
  rounded = clock
}
function owlOn(row) {
  if (!owl || rowOf.get(owl.floor) !== row || owl.kind === 'stairs' || owl.kind === 'lift' || owl.kind === 'desk') return null
  const pics = frames[owl.dir > 0 ? 0 : 1][owl.step], y = row.tall - 32
  return { torch: { x: owl.x + (owl.dir > 0 ? 24 : 7), y: y + 24, dir: owl.dir }, key: owl.x + owl.step * 1000 + owl.dir * 5000 + 1, draw(g, bx, top, bright) { g.globalAlpha = 1; g.drawImage(pics[1], bx + owl.x, top + y); if (bright > 0) { g.globalAlpha = Math.min(1, bright); g.drawImage(pics[0], bx + owl.x, top + y); g.globalAlpha = 1 } } }
}
const whereabouts = () => {
  const o = owlAt(legs, Date.now())
  if (o.kind === 'desk') return "the owl's at his desk."
  if (o.kind === 'stairs') return "the owl's on the stairs."
  if (o.kind === 'lift') return "the owl's in the elevator."
  return o.floor.startsWith('B') ? "the owl's in the basement." : `the owl's on ${o.floor}.`
}

// ---- eyes ----
function eyes(c, now) {
  const calm = 1500 + c.own * 1500, ago = now - gaze.at
  if (ago < calm) {
    const dx = gaze.x - (bx + c.x + c.room.nx + 16.5), dy = gaze.y - (c.row.wing.top / p + c.row.y + c.room.ny + 14)
    c.gx = dx < -9 ? 0 : dx > 9 ? 2 : 1; c.gy = dy < -15 ? -1 : dy > 17 ? 1 : 0
  } else {
    // Back to work, which is mostly looking down.
    const beat = Math.floor((now + c.own * 9000) / (2100 + c.own * 2600)), h = Math.imul(beat ^ Math.floor(c.own * 1e6), 0x9e3779b1) >>> 0
    c.gx = [2, 1, 2, 0, 2, 1][h % 6]; c.gy = h % 11 < 6 ? 1 : 0
  }
  const t = now - c.blink
  if (t > 135) { c.blink = now + (c.own * 1e4 + now) % 100 < 14 ? now + 160 : now + 1900 + ((now * 7.31 + c.own * 5e4) % 5200); c.lid = 0 }
  else c.lid = t < 0 ? 0 : t < 34 || t > 98 ? 1 : 2
}

// ---- pictures ----
const inView = w => { const a = (scrollY - w.top) / p - 6, b = a + innerHeight / p + 12; return w.rows.filter(r => r.y + r.tall > a && r.y - SLAB < b) }
let raf = 0, nap = 0, skyDue = 0
function wake() { if (!raf && !document.hidden) { clearTimeout(nap); nap = 0; raf = requestAnimationFrame(frame) } }
function frame(now) {
  raf = 0
  let busy = false
  rove(Date.now())
  for (const w of wings) for (const row of inView(w)) {
    const o = owlOn(row)
    let key = o ? o.key : 0
    for (const c of row.list) {
      eyes(c, now)
      const ms = now - c.since, b = level(c, now), end = c.coins ? landing(c.coins.pieces.length) + 220 : 0
      const moving = (c.on && ms < Math.max(760, end)) || (!c.on && now - c.off < 200) || now - c.ping < 330 || c.lid
      if (moving) busy = true
      key = (Math.imul(key, 31) + Math.round(b * 60) * 64 + c.gx * 16 + (c.gy + 1) * 4 + c.lid + (c.on && c.room.kind === 'bulb' ? swing(ms) * 4096 : 0) + (c.on && ms < end ? Math.floor(now) * 65536 : 0)) | 0
    }
    if (key !== row.key) { row.key = key; w.scene.paint(row, now, o) }
  }
  if (now > skyDue) { skyDue = now + 90; sky.draw(Date.now(), still.matches) }
  if (busy || now - gaze.at < 200) raf = requestAnimationFrame(frame)
  else nap = later(70, () => { nap = 0; wake() })
}

const caption = makeCaption({ box: $('caption'), live: $('live'), button: $('open'), idle: whereabouts })
lay(); caption.idle(); setInterval(() => caption.idle(), 1000)
for (const c of cells) { change(c, 0); put(c, false) }
addEventListener('scroll', climb, { passive: true })
let last = root.clientWidth
addEventListener('resize', () => { if (root.clientWidth !== last || root.classList.contains('big')) { last = root.clientWidth; lay(); wake() } })
document.fonts?.ready.then(() => { lay(); wake() })
document.addEventListener('visibilitychange', wake)

// The money. Without it the lights still work.
try {
  const now = await read('data/now.json', { cache: 'no-cache' })
  for (const c of cells) { const v = now.coins[c.id]; if (v) { change(c, centsOf(v.sol, now.solUsd)); if (v.lastOther && Date.now() - Date.parse(v.lastOther) < 86400000) { c.real = true; put(c, true) } } }
} catch (e) { console.info('no change today', e.message) }
wake()

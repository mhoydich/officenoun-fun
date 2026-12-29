// The building. Puts the pictures, the lights, the sound and the words together, and listens for fingers.
import { clamp, sheet } from './js/paint.js'
import { CEILING, LOBBY, ROOF, SLAB, WIDE, basement, tower } from './js/plan.js'
import { roof, shell, sign } from './js/tower.js'
import { BOARD, CLOCK, OWLDESK, block, counter, earth, hands, lobby, pavement, storage } from './js/street.js'
import { beatAt, cell, change, dance, lands, level, lit, makeScene, setOff, sunk } from './js/scene.js'
import * as steps from './js/dance.js'
import { makeSky } from './js/sky.js'
import { makeAcross } from './js/across.js'
import { makeCaption } from './js/caption.js'
import { between, setOffFrom, wasTap, windowAt } from './js/finger.js'
import { makeGuard } from './js/guard.js'
import { inside, tidy, together } from './js/money.js'
import { COOL, keepStill, steady, swing } from './js/lights.js'
import { SCORE, ready } from './js/sound.js'
import { makeEars } from './js/ears.js'
import { makeFile } from './js/file.js'
import { makeTin } from './js/tin.js'
import { andTheRest, cash, counted, floorName, inWords, onDesk, spoken, stillDark, subtitle, wall } from './js/words.js'

const DAY = 86400000, HALF_HOUR = 1800000
const $ = id => document.getElementById(id), root = document.documentElement, later = setTimeout
const still = matchMedia('(prefers-reduced-motion: reduce)')
const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })
async function read(path, how) { const r = await fetch(path, how); if (!r.ok) throw new Error(`${path} ${r.status}`); return r.json() }
// Properties go in more, attributes in marks.
function make(tag, more, marks = {}) { const e = Object.assign(document.createElement(tag), more); for (const k in marks) e.setAttribute(k, marks[k]); return e }

// ---------------------------------------------------------------- everybody

const [staff, faces, specs] = await Promise.all([read('data/staff.json'), image('art/staff.png'), image('art/glasses.png')])
  .catch(e => { root.classList.add('plain'); throw e })
root.classList.add('up')
const people = new Map(staff.staff.map(s => [s.id, s]))
const crop = (from, n) => { const [c, g] = sheet(32, 32); g.drawImage(from, n % 12 * 32, Math.floor(n / 12) * 32, 32, 32, 0, 0, 32, 32); return c }
const plans = { up: tower(staff.floors), down: basement(staff.floors) }
const wings = [{ el: $('tower'), plan: plans.up }, { el: $('basement'), plan: plans.down }]
  .map(w => ({ ...w, canvas: w.el.querySelector('canvas'), rows: w.plan.rows, scene: null, top: 0 }))
const rows = wings.flatMap(w => w.rows), cells = []
rows.forEach((row, index) => {
  row.index = index; row.wing = wings.find(w => w.rows.includes(row))
  row.el = make('div', { className: 'floor' }, { role: 'group', 'aria-label': floorName(row) })
  row.list = row.spots.map(s => { const who = people.get(s.id); return cell(s, row, who, crop(faces, who.sprite), crop(specs, who.sprite)) })
  for (const c of row.list) {
    c.button = make('button', { type: 'button', tabIndex: -1 }, { 'data-id': c.id })
    row.el.append(c.button); cells.push(c)
  }
  row.wing.el.append(row.el)
})
const byId = new Map(cells.map(c => [c.id, c]))
const named = c => c.button.setAttribute('aria-label', `${spoken(c.person)}, ${c.on ? 'light on. opens the file' : 'light off'}`)
cells.forEach(named); cells[0].button.tabIndex = 0

// The two things in the basement that aren't windows: the years on the ceilings, and a locked door.
const INSIDE = `${staff.storage} more in here.`, cellar = plans.down.rows.at(-1)
const years = plans.down.rows.map(r => make('span', { className: 'year', textContent: r.name }, { 'aria-hidden': 'true' }))
const door = make('button', { type: 'button', className: 'door' }, { 'aria-label': `a locked door. ${INSIDE}` })
door.append(make('span', { textContent: INSIDE })); cellar.el.append(door); wings[1].el.append(...years)

// ---------------------------------------------------------------- where everything goes

const sky = makeSky($('far'), $('near')), letters = sign()
let p = 2, bx = 0, shift = 0, view = '', big = false, roofAt = null, scrolled = -1e9
// The words go on top on a phone, and beside the building wherever there's room. On a wide screen there's sky on both sides.
const layout = () => matchMedia('(min-width: 1100px) and (min-aspect-ratio: 1/1)').matches ? 'big' : matchMedia('(min-width: 560px) and (min-aspect-ratio: 13/10)').matches ? 'side' : ''
const place = (el, x, y, w, h) => Object.assign(el.style, { left: x * p + 'px', top: y * p + 'px', width: w * p + 'px', height: h * p + 'px' })
const size = (c, more) => Object.assign(c.style, { width: c.width * p + 'px', height: c.height * p + 'px', marginLeft: shift + 'px', ...more })

function lay() {
  p = parseFloat(getComputedStyle(root).getPropertyValue('--p')) || 2
  const vw = root.clientWidth, words = $('words'), wide = Math.ceil(vw / p)
  view = layout(); big = view === 'big'
  for (const v of ['big', 'side']) root.classList.toggle(v, v === view)
  root.classList.toggle('beside', !!view)
  bx = view === 'side' ? wide - WIDE - Math.ceil(parseFloat(getComputedStyle(words).marginRight) / p) : Math.floor((wide - WIDE) / 2)
  shift = Math.round((vw - wide * p) / 2)
  root.style.setProperty('--mid', shift + (bx + WIDE / 2) * p + 'px')
  road()
  // The words get whatever they need, and the roof comes in under them on a whole dot.
  words.style.minHeight = ''
  if (!view) words.style.minHeight = Math.ceil(Math.max(words.offsetHeight + 12, innerHeight * 0.4) / p) * p + 'px'
  for (const w of wings) { w.canvas.width = wide; w.canvas.height = w.plan.tall; size(w.canvas) }
  tops()

  const roofline = Math.round(wings[0].top / p) + ROOF - SLAB - 3
  const tall = Math.ceil(Math.max(innerHeight, vw < 600 ? innerHeight * 1.3 : 0) / p) + 1, foot = (words.getBoundingClientRect().bottom + scrollY) / p
  // The town keeps its lights out of the words.
  const horizon = view ? Math.round(Math.max(tall * 0.62, foot + 14)) : roofline - 4
  const keep = [...words.children].map(el => { const r = el.getBoundingClientRect(); return [r.left / p, (r.top + scrollY) / p, r.right / p, (r.bottom + scrollY) / p] })
  const corner = Math.round(32 / p), notch = view ? 0 : Math.round((parseFloat(getComputedStyle(words).paddingTop) - 64) / p)
  sky.lay({ width: wide, clear: Math.floor(vw / p), height: tall, horizon, tall: view ? horizon : roofline, big: !!view, keep, glide: view === 'side' ? 0.04 : big ? 0.17 : 0.2, moonAt: big ? [Math.round(bx + WIDE + (wide - bx - WIDE) * 0.52), Math.round(horizon * 0.3)] : [corner + 5, corner + notch + 3] })
  size($('far')); size($('near'))

  wings[0].scene = makeScene(wings[0].canvas, wings[0].rows, bx, g => {
    roofAt = roof(g, bx, letters); block(g, bx, plans.up, wide, big ? 1 : -1); shell(g, bx, plans.up, big ? 1 : -1)
    lobby(g, bx, plans.up, wide); pavement(g, bx, plans.up, wide); counter(g, bx, plans.up.lobby)
    for (const l of letters.lit) g.drawImage(l.picture, roofAt.x + l.x, roofAt.y)
  })
  wings[1].scene = makeScene(wings[1].canvas, wings[1].rows, bx, g => { earth(g, bx, plans.down, wide); storage(g, bx, cellar) })
  const left = shift / p + bx
  for (const row of rows) { row.key = null; place(row.el, left, row.y, WIDE, row.tall); for (const c of row.list) place(c.button, c.x, 0, c.w, row.tall) }
  place(door, cellar.door.x, 0, cellar.door.w, cellar.tall)
  plans.down.rows.forEach((r, i) => Object.assign(years[i].style, { left: (left + 4) * p + 'px', top: (r.y - 11) * p + 'px', lineHeight: 9 * p + 'px' }))
  place($('read-board'), left + BOARD.x, plans.up.lobby + BOARD.y, BOARD.w, BOARD.h)
  deskKey = signKey = lampKey = clockKey = null
  layTin()
  climb()
}
// How far down the page each part of the building starts. Opening the board pushes the basement down.
function tops() { for (const w of wings) w.top = w.canvas.getBoundingClientRect().top + scrollY }
// There's room for both of the things written on the road, unless somebody likes their words bigger. Then they go
// under it, one below the other.
function road() {
  const lines = ['#board summary', '#out a'].map(q => document.querySelector(q)).map(el => { const r = document.createRange(); r.selectNodeContents(el); return [...r.getClientRects()] })
  const long = lines.flat().reduce((sum, r) => sum + r.width, 0), tall = Math.max(...lines.flat().map(r => r.height)), mid = parseFloat(root.style.getPropertyValue('--mid'))
  root.classList.toggle('crowded', long + 8 > Math.min(root.clientWidth, mid + 86 * p) - mid + 82 * p || tall > 25 * p - 6)
}
// The further down the page, the nearer the ground. Where there's reading to be done, the line at the foot keeps out of it,
// and it does that sooner when all it has to say is where the owl is. That goes for the words at the top as well, and on a
// low phone for the first dark floor under them, because that's where you're told to begin. Once the last floor's past the
// middle of the screen there's no line at all. After the last word it's back, and it's the way up.
function climb() {
  const board = $('board'), names = board.querySelector('.felt').getBoundingClientRect(), ends = wings[1].top + plans.down.tall * p - scrollY
  const past = ends < innerHeight / 2, reading = past || (board.open && names.top < innerHeight - 60 && names.bottom > innerHeight - 20), last = scrollY + innerHeight > root.scrollHeight - 90
  sky.climb((wings[0].top - scrollY) / p + plans.up.ground - sky.horizon)
  root.classList.toggle('away', scrollY > 40)
  const under = !big && (view ? $('words').lastElementChild.getBoundingClientRect().bottom + 4 : base(rows[1])) > $('foot').getBoundingClientRect().bottom - 34
  root.classList.toggle('deep', !last && (reading || under || !!waiting || (!chasing && ends < innerHeight - 50)))
  root.classList.toggle('past', !last && past)
  // A line that's fading out keeps its words until it's gone.
  if (reading && (last || !past) && performance.now() - passed > 700) caption.rest()
  scrolled = performance.now(); skyDue = 0; wake()
}
// From across the street it all looks smaller, so there's more of the ground to see.
const across = makeAcross({ tower: $('tower'), where: () => ({ top: wings[0].top, kerb: (plans.up.ground + 9) * p }), off: setOff, back() { tops(); climb() } })
function rise() {
  const r = wings[0].canvas.getBoundingClientRect(), size = r.height / wings[0].canvas.offsetHeight
  sky.climb((r.top / p + plans.up.ground * size - sky.horizon) / size); skyDue = 0
}

// ---------------------------------------------------------------- the lights

const ears = makeEars($('sound'))
const caption = makeCaption({ box: $('caption'), live: $('live'), button: $('open'), idle, still: () => still.matches })
let touched = false, held = null, guest = null, sent = false, party = false, owed = false, truce = -1e9, passed = -1e9, waiting = null
let lately = 0, chasing = false      // the last floor you were on, and whether you've been all the way down and are after the ones he's put out
// On a phone, this far down the screen is as low as a floor can be without the words getting in front of it.
const sill = () => $('foot').getBoundingClientRect().bottom - 102
const base = row => row.wing.top + (row.y + row.tall) * p - scrollY

const about = c => ({ text: subtitle(c.person), get till() { return onDesk(c.person, inside(money, c.id)) }, who: c })

function put(c, on, now = performance.now(), wait = 0) {
  if (c.on === on) return false
  const nap = dozing(c, now)
  c.on = on
  if (on) {
    c.since = now + wait; c.caught = -1e9; c.blink = c.since + 330 + c.own * 420
    // Somebody who's asleep is caught, as soon as the light's on to stay and we've had time to see them.
    if (nap > 1) { c.lid = nap; c.caught = c.since + Math.max(BEAT, steady(c.room.kind, c.own)); c.blink = c.caught + STARTLED }
  } else c.off = c.near = now
  named(c); wake()
  return true
}
// A finger's gone past somebody. order is how many it's gone past since the last time we looked.
function pass(c, order = 0) {
  const now = performance.now(), wait = order * 14, fresh = put(c, true, now, wait)
  touched = true; passed = now; lately = c.row.index
  if (c !== guest) guest = null
  if (fresh && c !== guest && c.row === cellar) { chasing = true; climb() }
  if (fresh) {
    ears.light(c, true, wait); ears.note(c, false, wait); ears.coins(c, lands(c), wait)
    if (navigator.vibrate && navigator.userActivation?.hasBeenActive && !still.matches) navigator.vibrate(4)
    const words = guard.noticed(c, Date.now())
    if (words) speak(words, c.row)
  } else {
    // It brightens a little to say it's been noticed, but never fast enough to flash, however hard somebody scrubs.
    if (now - c.ping > 450 && now - c.since > 1000) c.ping = now + wait
    ears.note(c, true, wait)
  }
  // The words keep off a floor while there's a finger on it.
  const line = about(c)
  if (c === guest) Object.assign(line, { stay: true, hint: `you can put the rest on. run your ${$('with').textContent} along a floor.` })
  if (!view && pressed() && base(c.row) > sill() + 1) waiting = line; else { waiting = null; caption.ask(line) }
  if (fresh && !party && cells.every(q => q.on)) everything()
  wake()
  return fresh
}
// Every light in the building. That's worth crossing the street for.
function everything() {
  chasing = false
  const words = { text: "that's every light in the building. the owl's on his way up." }
  if (still.matches) { caption.say(words); return }
  // Anybody who's reading a file gets their show when they've put it back.
  if (file.who) { owed = true; return }
  party = true
  later(() => { root.classList.add('party'); across.go(); dance(performance.now() + 60); ears.show(); wake() }, 420)
  // The words come in while the last note's still ringing. Then they go, and there's nothing on the screen but the building.
  later(() => { root.classList.remove('party'); caption.say(words); later(() => { if (across.over) root.classList.add('clean') }, 4400) }, 780 + 16 * SCORE.beat * 1000)
  later(() => { dance(0); party = false; truce = performance.now() + 8000; wake() }, 480 + SCORE.long * 1000)
}
// Nobody's touched anything, so one comes on by itself. That's all the help there is.
function nudge() {
  if (touched) return
  later(nudge, 12000)
  if (document.hidden || file.who) return
  const mid = scrollY + innerHeight * 0.62, far = ({ row }) => Math.abs(row.wing.top + (row.y + row.tall / 2) * p - mid)
  const dark = cells.filter(c => !c.on), near = Math.min(...dark.map(far)), any = dark.filter(c => far(c) === near), c = any[Math.floor(Math.random() * any.length)]
  if (c && near < innerHeight * 0.4) { put(c, true); later(() => { if (!c.real && c !== caption.who) put(c, false) }, 1700) }
}

// ---------------------------------------------------------------- fingers

const fingers = new Map(), gaze = { x: 0, y: 0, at: -1e9 }
let handled = -1e9, tapped = null, hailed = null
const spot = (w, e) => ({ x: (e.clientX - shift) / p - bx, y: (e.clientY + scrollY - w.top) / p })
const onScreen = e => ({ clientX: e.clientX, clientY: e.clientY })
const slack = e => e.pointerType === 'mouse' ? 1 : 22
const pressed = () => [...fingers.values()].some(f => !f.mouse)
// What was kept back while there was a finger on the floor behind it.
function heard() { if (waiting && !pressed()) { caption.ask(waiting); waiting = null; climb() } caption.lifted() }
// That floor's done, so the next dark one comes to where the finger is, once they've all been up for a bit and nobody's
// done anything else. If it isn't done it only comes out from where the words go. The page never rolls back up.
const LOOK = 700   // how long everybody on it gets looked at first
let done = null, rest = 0, coming = -1e9
function toGo(row) {
  const next = rows[row.index + 1], lit = r => r.list.every(c => c.on)
  return view || still.matches ? 0 : Math.max(0, base(next && lit(row) && !lit(next) ? next : row) - sill())
}
function bringUp() {
  const by = file.who || party || across.over || performance.now() - scrolled < 300 ? 0 : toGo(done)
  done = null
  if (by) { coming = performance.now(); scrollTo({ top: scrollY + by, behavior: 'smooth' }) }
}
// A finger that comes down while the floor's still on its way up stops it there, so nothing moves under it.
addEventListener('pointerdown', () => { if (performance.now() - coming < 1200) { coming = -1e9; scrollTo({ top: scrollY, behavior: 'instant' }) } }, { capture: true, passive: true })
for (const e of ['touchend', 'touchcancel']) addEventListener(e, e => { if (done && !e.touches.length) { clearTimeout(rest); rest = later(bringUp, LOOK) } }, { capture: true, passive: true })
for (const e of ['pointerdown', 'keydown', 'wheel']) addEventListener(e, () => { done = null; clearTimeout(rest) }, { capture: true, passive: true })
function look(e) { gaze.x = (e.clientX - shift) / p; gaze.y = (e.clientY + scrollY) / p; gaze.at = performance.now(); wake() }

// Somebody who taps twice has a second tap for whatever's just got there, or just come out from under it. It's not for that.
addEventListener('click', e => { if (e.detail && file.turning(e.timeStamp)) { tapped = hailed = null; e.preventDefault(); e.stopImmediatePropagation() } }, true)

// There are two buttons at the foot, but a wipe that starts on one goes straight through to the building. It has to be a tap.
const theirs = () => { if (caption.who) open(caption.who) }
const onLine = e => [$('go'), $('open')].find(line => {
  const r = line.getBoundingClientRect()
  return r.width > 0 && getComputedStyle(line).visibility === 'visible' && e.clientX > r.left - 13 && e.clientX < r.right + 13 && e.clientY > r.top - 12 && e.clientY < r.bottom + 12
})
addEventListener('pointerdown', e => { hailed = e.button || across.busy ? null : onLine(e) }, { capture: true, passive: true })
addEventListener('click', e => {
  const line = hailed
  if (!line || !e.detail || onLine(e) !== line) return
  hailed = tapped = null
  e.preventDefault(); e.stopPropagation()
  if (line === $('go')) caption.go?.(true); else theirs()
}, true)
$('go').addEventListener('click', () => caption.go?.(false)); $('open').addEventListener('click', theirs)

// What it says when there's nobody to talk about. Once you've been all the way down it's how many are still dark,
// because he'll have been round behind you, and which are nearest to where you were.
function idle() {
  const clock = Date.now(), dark = chasing ? cells.filter(c => !c.on) : []
  if (!dark.length || dark.length * 2 > cells.length) return { text: guard.where(clock), way: 'go and see him', go: seeOwl }
  const off = c => Math.abs(c.row.index - lately), c = dark.reduce((a, b) => off(b) < off(a) ? b : a), him = guard.at(clock)
  const place = floor => floor[0] === 'B' ? 'B' : floor, same = floor => place(floor) === place(c.row.floor)
  return {
    ...stillDark(dark.length, dark.filter(d => same(d.row.floor)).length, c.row.floor, same(him.floor) && (him.kind === 'walk' || him.kind === 'look')),
    way: 'go there', soon: true,
    // On a phone it comes to where the finger is, like the next floor down does.
    go(finger) { if (view) face(c.row, 0.45, calmly()); else scrollTo({ top: scrollY + base(c.row) - sill(), behavior: calmly() }); if (!finger) land(c) },
  }
}
// If he isn't on a floor he's at his desk.
function seeOwl(finger) {
  const on = guard.bound(Date.now()), row = rows.find(r => r.floor === on)
  face(row || downstairs, 0.45, calmly())
  if (!finger) land(row?.list[0])
}
const calmly = () => still.matches ? 'instant' : 'smooth'
// Whoever pressed a key is taken there as well as the page.
function land(c) { if (c) stand(c); (c ? c.button : $('board').querySelector('summary')).focus({ preventScroll: true }) }

for (const w of wings) {
  w.el.addEventListener('pointerdown', e => {
    if (e.button) return
    const mouse = e.pointerType === 'mouse', now = performance.now(), at = spot(w, e), c = windowAt(w.rows, at.x, at.y, slack(e))
    // A finger that's only stopping the page from rolling doesn't want a file.
    fingers.set(e.pointerId, { mouse, at, c, was: !!c && c.on && (mouse || now - scrolled > 160), from: [e.clientX, e.clientY], t: e.timeStamp, far: false, seen: now, last: onScreen(e) })
    look(e)
    if (c && !hailed && !(mouse && c.on)) pass(c)
  })
  const move = e => {
    if (across.busy) return
    const mouse = e.pointerType === 'mouse', now = performance.now()
    let f = fingers.get(e.pointerId)
    if (!f) { if (!mouse) return; f = { mouse, at: spot(w, e), c: null, from: [e.clientX, e.clientY], t: e.timeStamp, far: true, seen: now, last: onScreen(e) }; fingers.set(e.pointerId, f) }
    f.at = setOffFrom(f, now, q => spot(w, q)); f.last = onScreen(e); f.seen = now
    if (Math.hypot(e.clientX - f.from[0], e.clientY - f.from[1]) > 9) f.far = true
    if (hailed && !f.far) return
    hailed = null
    // Every window between here and the last place we saw it, however fast it went. The one it's still
    // on only counts if the owl's just turned it off.
    const path = e.getCoalescedEvents?.() || [], met = []
    for (const q of path.length ? path : [e]) {
      const at = spot(w, q), moved = at.x !== f.at.x || at.y !== f.at.y
      for (const c of between(w.rows, f.at, at, slack(e))) if (met.length ? c !== met.at(-1) : c !== f.c || (moved && !c.on)) met.push(c)
      f.at = at
    }
    met.forEach((c, i) => pass(c, i))
    if (met.length) f.c = met.at(-1)
    look(e)
  }
  w.el.addEventListener('pointermove', move)
  const lift = (e, tap) => {
    const f = fingers.get(e.pointerId), now = performance.now()
    if (e.pointerType !== 'mouse' || !tap) fingers.delete(e.pointerId)
    if (!f) return
    // The file waits for the click that comes next, or that click would land on the paper.
    handled = now
    tapped = tap && wasTap(f, e) ? f.c : null
    if (tap && (f.far || waiting) && f.c && !f.mouse) done = f.c.row
    // If the floor's about to go up, the words let everybody on it be seen first.
    if (waiting && done && toGo(done)) later(heard, LOOK + 120); else heard()
    f.far = true
  }
  w.el.addEventListener('pointerup', e => lift(e, true))
  w.el.addEventListener('pointercancel', e => lift(e, false))
  // A quick pull can be off the building before we've heard that it moved.
  w.el.addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse') return; if (e.buttons && fingers.has(e.pointerId)) move(e); fingers.delete(e.pointerId) })
  // Keyboards and screen readers press the buttons themselves.
  w.el.addEventListener('click', e => {
    const finger = e.detail && performance.now() - handled < 700, c = finger ? tapped : byId.get(e.target.closest('button')?.dataset.id)
    tapped = null
    if (across.busy) { across.come(); return }
    if (!c) return
    stand(c); if (finger || c.on) open(c); else pass(c)
  })
  w.el.addEventListener('keydown', e => {
    const c = byId.get(e.target.dataset.id), to = c && !e.metaKey && !e.ctrlKey && !e.altKey ? next(c, e.key) : false
    if (to === false) return
    e.preventDefault()
    if (!to) return
    stand(to); to.button.focus({ preventScroll: true }); to.button.scrollIntoView({ block: 'nearest', behavior: calmly() })
    Object.assign(gaze, { at: performance.now(), x: bx + to.x + to.w / 2, y: to.row.wing.top / p + to.row.y + 14 })
    pass(to)
  })
  w.el.addEventListener('focusin', e => { if ((!touched || sent) && e.target.matches('[data-id]:focus-visible')) { sent = false; caption.say({ text: 'the arrow keys put the lights on. enter opens a file.' }) } })
}
// Only one window at a time can be tabbed to: the last one you were at.
function stand(c) { for (const q of cells) q.button.tabIndex = q === c ? 0 : -1 }
// Where an arrow goes. Nowhere's null, and any other key's false.
function next(c, key) {
  const { list, index } = c.row, mid = c.x + c.w / 2
  if (key === 'ArrowLeft') return list[c.place - 1] || null
  if (key === 'ArrowRight') return list[c.place + 1] || null
  if (key === 'Home') return list[0]
  if (key === 'End') return list.at(-1)
  if (key !== 'ArrowUp' && key !== 'ArrowDown') return false
  const row = rows[index + (key === 'ArrowDown' ? 1 : -1)], off = q => Math.abs(q.x + q.w / 2 - mid)
  return row ? [...row.list].sort((a, b) => off(a) - off(b))[0] : null
}

const downstairs = { wing: wings[0], y: plans.up.lobby, tall: LOBBY }
let rattled = -1e9
door.addEventListener('click', () => { rattled = performance.now(); ears.thud(); caption.say({ text: "it's locked." }); wake() })
$('read-board').addEventListener('click', () => { $('board').open = true; $('board').scrollIntoView({ block: 'start', behavior: calmly() }) })
// It's a long way back up from the end of the list, so there's a way out down there as well.
const shut = make('button', { type: 'button', className: 'shut', textContent: 'shut the board' })
$('board').querySelector('.felt').append(shut)
shut.addEventListener('click', () => { $('board').open = false; $('board').querySelector('summary').focus({ preventScroll: true }); face(downstairs, 0.45, 'instant') })

// ---------------------------------------------------------------- files

// Going back puts the page where it was. We do that ourselves, so it can be seen happening.
history.scrollRestoration = 'manual'
let came = null      // whose file was asked for, how far down the page we were, and what was pressed
let going = 0, after = null  // when the browser was told to go back, and what's waiting until it has
const file = makeFile({
  dialog: $('file'), ears, still: () => still.matches, money: () => money,
  floorOf: id => byId.get(id).row,
  beside: id => { const i = cells.indexOf(byId.get(id)); return [cells[i - 1]?.person, cells[i + 1]?.person] },
  // No picture we can use means a photo of them at their desk.
  drawn(who) { const c = byId.get(who.id), [s, g] = sheet(34, 34); g.drawImage(lit(c), -Math.max(0, Math.min(c.w - 34, c.room.nx - 1)), 1 - c.room.ny); return s },
  go: id => { history.replaceState(history.state, '', '#' + encodeURIComponent(id)); route() },
  // The building's on its way back to where it was before the paper's all the way off it.
  going: ms => { if (held && held === came?.c) glide(came.y, ms) },
  gone() {
    const c = held, from = came, back = c && from && c === from.c; held = came = null
    if (location.hash.length > 1 && !history.state?.sent) { if (history.state?.file) { going = performance.now(); history.back() } else history.replaceState(null, '', location.pathname + location.search) }
    ;(back && from.by || c?.button)?.focus({ preventScroll: true })
    if (owed) { owed = false; later(() => { if (!party && !file.who && cells.every(q => q.on)) everything() }, 500) }
  },
})
function open(c, by) {
  // A busy browser takes a moment to go back, and it'd take this file back with it.
  if (going && performance.now() - going < 2000) { after = () => open(c, by); return }
  came ||= { c, y: scrollY, by }
  if (hashed() !== c || history.state?.sent) history.pushState({ file: true }, '', '#' + encodeURIComponent(c.id))
  route()
}
// Four of them have the same ticker, so that finds the first of those.
function hashed() { try { const id = decodeURIComponent(location.hash.slice(1)), big = id.toUpperCase(); return byId.get(id) || byId.get(big) || cells.find(c => c.person.ticker === big) || null } catch { return null } }
// Whoever's in the address, their file's out. Unless it's the address you came with, which is only their window.
function route() {
  const c = hashed()
  if (!c || history.state?.sent) { file.shut(); return }
  across.come(true)
  held = c; stand(c)
  if (c.on) caption.ask(about(c)); else pass(c)
  file.open(c.person)
  bring(c)
}
// Rolls the page there in exactly this long. If it's more than a screen or so away, it's just there.
let rolling = 0
function glide(to, ms) {
  const from = scrollY, t0 = performance.now(), jump = top => scrollTo({ top, behavior: 'instant' })
  cancelAnimationFrame(rolling)
  if (!ms || Math.abs(to - from) > innerHeight * 1.2) return jump(to)
  const roll = now => { const t = clamp((now - t0) / ms); jump(from + (to - from) * t * t * (3 - 2 * t)); if (t < 1) rolling = requestAnimationFrame(roll) }
  rolling = requestAnimationFrame(roll)
}
// Keeps whoever it is in sight, beside the paper or over the top of it. On a phone that's one whole floor.
function bring(c, now) {
  const { wing, y, tall } = c.row, top = view ? wing.top + (y + tall / 2) * p - innerHeight / 2 : wing.top + (y - (wing === wings[0] ? SLAB : CEILING + 1)) * p
  cancelAnimationFrame(rolling)
  scrollTo({ top: Math.max(0, top), behavior: now ? 'instant' : calmly() })
}
// This much of the screen's above the middle of a floor, and there's always some of the building below it.
const face = (row, part, behavior) => scrollTo({ top: Math.max(0, Math.min(row.wing.top + (row.y + row.tall / 2) * p - innerHeight * part, wings[1].top + plans.down.tall * p - innerHeight * 0.6)), behavior })
// Somebody's been sent to a window. It's dark when they get there. Everybody looks round at it, and its light comes on.
// What it says about them stays until somebody does something, and for a minute the owl leaves them alone.
let stood = 0
function show(row) { face(row, 0.42, 'instant'); stood = scrollY }
function arrive(c) {
  guest = c; touched = sent = true; stand(c); show(c.row)
  history.replaceState({ sent: true }, '')
  later(() => { if (guest === c) { Object.assign(gaze, { x: bx + c.x + c.w / 2, y: c.row.wing.top / p + c.row.y + 20, at: performance.now() + 3000 }); wake() } }, 450)
  later(() => pass(c), 900)
  const leave = () => { guest = null }
  later(leave, 60000)
  for (const e of ['pointerdown', 'keydown', 'wheel']) addEventListener(e, () => { leave(); caption.free() }, { capture: true, passive: true, once: true })
  addEventListener('scroll', () => { if (Math.abs(scrollY - stood) > 24) { leave(); caption.free() } }, { passive: true })
}
addEventListener('popstate', () => { const next = after; going = 0; after = null; route(); next?.() })
addEventListener('hashchange', route)
// Putting a file back takes you back to the board, if that's where you were.
$('board').addEventListener('click', e => {
  const a = e.target.closest('a'), c = a && byId.get(decodeURIComponent(a.hash.slice(1)))
  if (c && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); open(c, a) }
})

// ---------------------------------------------------------------- the owl

const asFloor = row => ({ floor: row.floor, cells: row.list })
const guard = makeGuard([...plans.down.rows.map(asFloor).reverse(), { floor: 'street', cells: [] }, ...plans.up.rows.map(asFloor).reverse()])
// Three pictures of him each way, by the light of a room and in the dark.
const frames = [1, -1].map(dir => staff.owl.map(n => {
  const [c, g] = sheet(32, 32), [d, k] = sheet(32, 32)
  if (dir < 0) { g.translate(32, 0); g.scale(-1, 1) }
  g.drawImage(crop(faces, n), 0, 0)
  k.drawImage(c, 0, 0); k.globalCompositeOperation = 'source-atop'; k.fillStyle = 'rgba(9,11,26,.5)'; k.fillRect(0, 0, 32, 32)
  return [c, d]
}))
const says = $('says')
let owl = null, bubble = 0
const seen = row => { if (across.over) return row.wing === wings[0]; const y = row.wing.top + row.y * p - scrollY; return y > -row.tall * p && y < innerHeight }

function rove(clock) {
  owl = guard.at(clock, still.matches)
  const got = guard.passed(clock, cells).filter(c => c.on && !c.real && c !== held && c !== guest)
  // He'll let anybody have their show, and a good look at it.
  if (party || performance.now() < truce) return
  for (const c of got) {
    put(c, false)
    if (got.length > 2 || !seen(c.row)) continue
    ears.owl(c)
    const words = guard.did(c, clock); if (words) speak(words, c.row)
  }
}
function owlOn(row) {
  if (!owl || owl.floor !== row.floor || (owl.kind !== 'walk' && owl.kind !== 'look') || guard.outside(owl.x)) return null
  const [bright, dim] = frames[owl.dir > 0 ? 0 : 1][owl.step], y = row.tall - 32, { x, dir, step } = owl
  return {
    key: x + step * 1000 + dir * 5000 + 1, torch: { x: x + (dir > 0 ? 24 : 7), y: y + 24, dir },
    draw(g, left, top, light) { g.globalAlpha = 1; g.drawImage(dim, left + x, top + y); if (light > 0) { g.globalAlpha = Math.min(1, light); g.drawImage(bright, left + x, top + y); g.globalAlpha = 1 } },
  }
}
// From across the street he looks smaller, but he doesn't talk any quieter.
function speak(words, row) { says.textContent = words; (across.over ? document.body : row.wing.el).append(says); says.hidden = false; clearTimeout(bubble); bubble = later(() => { says.hidden = true }, 2600); follow() }
function follow() {
  if (says.hidden) return
  const row = rows.find(r => r.floor === owl.floor), far = says.parentElement === document.body
  if (!row || far !== across.over || (far && row.wing !== wings[0]) || (owl.kind !== 'walk' && owl.kind !== 'look')) { says.hidden = true; return }
  let x = shift + (bx + owl.x + 16) * p, y = (row.y + row.tall - 34) * p
  if (far) [x, y] = across.seen(x, y)
  x = Math.min(root.clientWidth - says.offsetWidth - 6, Math.max(6, x - says.offsetWidth / 2)); y -= says.offsetHeight
  says.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
}

// ---------------------------------------------------------------- eyes

const BEAT = 80, JUMP = 90, STARTLED = 640, BUSY = 2600
// How far somebody's nodded off. With less motion nobody does, and nor does anybody you've been sent to.
const dozing = (c, now) => c.on || c === guest || still.matches ? 0 : sunk(c, now - c.near)
// Where somebody's looking, and how many rows their eyes have shut. True in the middle of a blink.
function eyes(c, now) {
  const beat = beatAt(now), caught = now - c.caught, ago = now - gaze.at
  const dx = gaze.x - (bx + c.x + c.room.nx + 16.5), dy = gaze.y - (c.row.wing.top / p + c.row.y + c.room.ny + 14)
  c.up = 0; c.wide = false
  if (beat >= 0) { c.lid = steps.lids(beat) * 2; c.gx = steps.eyes(beat); c.gy = 0; return c.lid > 0 }
  // Nobody nods off with a finger near, but once they've gone it takes a light to wake them.
  if (ago < 300 && Math.hypot(dx, dy) < 56 && dozing(c, now) < 4) c.near = now
  if (caught >= 0) c.lid = dozing(c, now)
  if (c.lid) { c.gx = c.gy = 1; return false }
  if (caught < STARTLED || ago < 1500 + c.own * 1500) { c.gx = dx < -9 ? 0 : dx > 9 ? 2 : 1; c.gy = dy < -15 ? -1 : dy > 17 ? 1 : 0 }
  else {
    // Back to work, which is mostly looking down.
    const turn = Math.floor((now + c.own * 9000) / (2100 + c.own * 2600)), h = Math.imul(turn ^ Math.floor(c.own * 1e6), 0x9e3779b1) >>> 0
    c.gx = [2, 1, 2, 0, 2, 1][h % 6]; c.gy = h % 11 < 6 ? 1 : 0
  }
  if (caught < STARTLED) { c.wide = true; if (caught < JUMP) c.up = 1; if (ago > 3000) { c.gx = 1; c.gy = 0 } return false }
  // Nobody's ever worked as hard as somebody who's just been caught.
  if (caught < BUSY) { c.gx = Math.floor(caught / 330) % 3; c.gy = 1 }
  const t = now - c.blink
  if (t > 135) { c.blink = now + ((c.own * 1e4 + now) % 100 < 14 ? 160 : 1900 + (now * 7.31 + c.own * 5e4) % 5200); return false }
  c.lid = t < 0 ? 0 : t < 34 || t > 98 ? 2 : 4
  return c.lid > 0
}

// ---------------------------------------------------------------- pictures

let raf = 0, nap = 0, skyDue = 0, deskKey = null, signKey = null, lampKey = null, clockKey = null
function wake() { if (!raf && !document.hidden) { clearTimeout(nap); raf = requestAnimationFrame(frame) } }
const near = (wing, y, tall) => { if (wing === wings[0] ? across.busy : across.over) return wing === wings[0]; const a = wing.top + y * p - scrollY; return a + tall * p > -12 && a < innerHeight + 12 }

// Only the floors on the screen get looked at, and only the ones where something's changed get painted.
function frame(now) {
  raf = 0
  const clock = Date.now(), beat = beatAt(now)
  let busy = beat >= 0, walking = false, blinking = false
  rove(clock)
  for (const row of rows) {
    if (!near(row.wing, row.y - SLAB, row.tall + SLAB * 2)) continue
    const o = owlOn(row), shaking = row === cellar && now - rattled < 420
    let key = o ? o.key : 0
    for (const c of row.list) {
      if (eyes(c, now)) blinking = true
      const ms = now - c.since, end = c.coins ? lands(c)(c.coins.pieces.length) + 220 : 0
      if ((c.on && ms < Math.max(760, end)) || (!c.on && now - c.off < COOL + 30) || now - c.ping < 330) busy = true
      const looks = ((c.gx * 3 + c.gy + 1) * 5 + c.lid) * 4 + c.wide * 2 + c.up, swings = c.on && c.room.kind === 'bulb' ? swing(ms) : 0, falls = c.on && ms < end ? Math.floor(now) : 0
      key = (Math.imul(Math.imul(key, 31) + looks, 31) + Math.round(level(c, now) * 60) + swings * 4096 + falls * 65536) | 0
    }
    if (o) walking = true
    if (shaking) { key = now; busy = true }
    if (key === row.key) continue
    row.key = key
    row.wing.scene.paint(row, now, o)
    if (shaking) wings[1].scene.patch(bx + cellar.door.x, cellar.y, cellar.door.w, cellar.tall, g => storage(g, bx, cellar, Math.round(Math.sin(now / 21) * 1.4)))
  }
  fittings(now, beat)
  follow()
  if (across.moving) { rise(); busy = true }
  // There's no sky to be seen from any further down than the street.
  if (now > skyDue && (across.busy || wings[0].top + plans.up.ground * p > scrollY)) { skyDue = now + 90; sky.draw(clock, still.matches) }
  if (busy || now - gaze.at < 200) raf = requestAnimationFrame(frame)
  else { clearTimeout(nap); nap = later(wake, walking || blinking ? 34 : 90) }
}
// The sign, the red light on the mast, the clock in the lobby, and whether he's at his desk.
function fittings(now, beat) {
  const { scene } = wings[0], { lit: on, dark, wide, tall } = letters
  if (near(wings[0], 0, ROOF)) {
    const tired = !still.matches && Math.sin(now / 5300) > 0.985 && Math.floor(now / 170) % 3 === 0
    const key = on.map((l, k) => +(beat >= 0 ? steps.letters(beat, k, on.length) : !(tired && k === on.length - 2))).join('')
    if (key !== signKey) { signKey = key; scene.patch(roofAt.x - 1, roofAt.y, wide + 2, tall, g => dark.forEach((l, k) => { if (key[k] === '0') g.drawImage(l.picture, roofAt.x + l.x, roofAt.y) })) }
    const { x, y } = roofAt.beacon, lamp = still.matches || now % 2400 < 900
    if (lamp !== lampKey) {
      lampKey = lamp
      scene.patch(x - 2, y - 2, 5, 5, g => { if (!lamp) return; g.fillStyle = 'rgba(255,74,54,.22)'; g.fillRect(x - 1, y - 2, 3, 5); g.fillRect(x - 2, y - 1, 5, 3); g.fillStyle = '#ff5a42'; g.fillRect(x, y, 1, 1) })
    }
  }
  const top = plans.up.lobby, there = owl.kind === 'desk', five = Math.floor(Date.now() / 300000)
  if (five !== clockKey && near(wings[0], top, LOBBY)) {
    clockKey = five
    scene.patch(bx + CLOCK.x, top + CLOCK.y, CLOCK.size, CLOCK.size, g => hands(g, bx, top, wall(five * 300000)))
  }
  if (there !== deskKey && near(wings[0], top, LOBBY)) {
    deskKey = there
    scene.patch(bx + OWLDESK.x - 1, top + 1, 47, LOBBY - 1, g => { if (there) { g.drawImage(frames[1][0][0], bx + OWLDESK.x + 9, top + OWLDESK.y - 23); counter(g, bx, top, true) } })
  }
}

// ---------------------------------------------------------------- the money

const tin = makeTin($('tin'), ears, () => still.matches)
let money = null, asked = -1e9
async function count() {
  asked = Date.now()
  const said = await read('data/now.json', { cache: 'no-cache' }).then(tidy).catch(() => null)
  if (!said) return
  money = said
  for (const c of cells) {
    const v = money.coins[c.id]
    if (!v) continue
    change(c, inside(money, c.id)?.cents || 0); c.row.key = null
    // A clock that's slow can't be right about what day it is, if it says it's before we looked.
    c.real = !!v.lastOther && Math.max(Date.now(), Date.parse(money.read) || 0) - Date.parse(v.lastOther) < DAY
    if (c.real && !c.on) { const now = performance.now(); put(c, true, now - 5000); c.blink = now + 900 + c.own * 3000 }
  }
  layTin(); file.again(); caption.again(); wake()
}
// Everything that has any money in it, put together, in cash. OFFICENOUN isn't in here. It has a line of its own, and so
// do the ones without any.
function layTin() {
  const held = who => who.map(s => inside(money, s.id)).filter(Boolean), sorts = (...kinds) => staff.staff.filter(s => kinds.includes(s.kind))
  const desks = sorts('curve', 'desk'), got = held(desks), whole = got.length === desks.length, cents = together(got), lines = []
  tin.lay(cents, wings[0].canvas.width); size($('tin'))
  if (got.length) {
    const all = make('span', { className: 'whole', textContent: `${whole ? 'all' : 'the'} ${inWords(got.length)}` })
    lines.push([`${cash(cents)}. that's everything in `, all, whole ? ', put together.' : ' we could read, put together.'])
    lines.push(...andTheRest(staff, id => inside(money, id)), counted(held(staff.staff)))
    // It takes a finger, so there's no use saying it to anybody who's having this read to them.
    lines.push([make('span', { textContent: 'you can push it about.' }, { 'aria-hidden': true })])
  } else lines.push("we couldn't count it just now. we'll look again in a bit.")
  $('tin-says').replaceChildren(...lines.map(words => { const p = make('p'); p.append(...[words].flat()); return p }))
}
if ('IntersectionObserver' in window) new IntersectionObserver((list, me) => { if (tin.pieces.length && list.some(s => s.isIntersecting)) { tin.drop(); me.disconnect() } }, { threshold: 0.6 }).observe($('tin'))

// ---------------------------------------------------------------- good evening

if (matchMedia('(hover: hover) and (pointer: fine)').matches) $('with').textContent = 'mouse'
$('board').open = false
keepStill(still.matches); still.addEventListener?.('change', () => { keepStill(still.matches); wake() })
for (const c of cells) c.near = performance.now()
rove(Date.now()); lay()
addEventListener('scroll', () => { if (!across.moved()) climb() }, { passive: true })
if ('ResizeObserver' in window) { const moved = new ResizeObserver(() => { if (across.busy) return; tops(); climb(); requestAnimationFrame(() => { road(); caption.fit() }) }); moved.observe($('words')); moved.observe($('lobby')) }
// A phone's address bar comes and goes. That isn't a new size.
const measure = () => `${root.clientWidth} ${layout()} ${big ? innerHeight : ''}`
let last = measure()
addEventListener('resize', () => { if (measure() !== last) { across.come(true); lay(); last = measure(); if (held) bring(held, true) } else across.settle() })
document.fonts?.ready.then(() => { lay(); caption.fit(); if (held) bring(held, true); else if (guest) show(guest.row) })
document.addEventListener('visibilitychange', () => { if (document.hidden) return; wake(); if (Date.now() - asked > HALF_HOUR) count() })
setInterval(count, HALF_HOUR)
if (hashed()) arrive(hashed())
// There's nothing at the foot of the screen before somebody's joke.
const hum = () => { if (!guest || caption.who) caption.idle() }
hum(); setInterval(hum, 1000)
later(nudge, 5000)
await count()

// While nobody's doing anything, get the pictures and the sounds ready, a little at a time.
const jobs = [...cells.map(c => () => lit(c)), ...cells.filter(c => c.nod !== null).map(c => () => lit(c, 0, 1))], sounds = ready()
function potter() {
  const until = performance.now() + 5
  while (performance.now() < until) { if (jobs.length) jobs.shift()(); else if (sounds.next().done) return }
  later(potter, 24)
}
potter()

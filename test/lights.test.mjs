// Who's asleep, how the lights behave, what the line at the foot does during a wipe, and how much gets painted.

import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { makeCaption } from '../js/caption.js'
import { heap } from '../js/faces.js'
import { COOL, fall, keepStill, rise, steady } from '../js/lights.js'
import { change } from '../js/money.js'
import { basement, tower } from '../js/plan.js'
import { cell, lands, landing, sunk } from '../js/scene.js'
import { makeSky } from '../js/sky.js'

const { staff, floors } = JSON.parse(readFileSync(new URL('../data/staff.json', import.meta.url), 'utf8'))
const everybody = () => [...tower(floors).rows, ...basement(floors).rows].flatMap(row => row.spots.map(s => cell(s, row, staff.find(c => c.id === s.id))))

test('about one in four nod off in the dark, slowly, one after another, and it is always the same ones', () => {
  const all = everybody(), sleepers = all.filter(c => sunk(c, 1e6)), names = list => list.map(c => c.id)
  assert.ok(sleepers.length > all.length * 0.15 && sleepers.length < all.length * 0.35, `${sleepers.length} of ${all.length}`)
  assert.deepEqual(names(everybody().filter(c => sunk(c, 1e6))), names(sleepers))
  const went = sleepers.map(c => {
    let was = 0, half = 0, shut = null
    for (let quiet = 0; quiet < 20000; quiet += 50) {
      const rows = sunk(c, quiet)
      assert.ok(rows === was || rows === was + 1, `${c.id} goes from ${was} to ${rows}`)
      if (rows) assert.ok(quiet > 5900, `${c.id} doesn't wait`)
      if (rows === 2) half += 50
      if (rows === 4) shut ??= quiet
      was = rows
    }
    assert.ok(half >= 2000 && shut, `${c.id} drops off`)
    return shut
  }).sort((a, b) => a - b)
  assert.ok(went.at(-1) - went[0] > 5000)
  for (const t of went) assert.ok(went.filter(q => q >= t && q < t + 500).length < sleepers.length / 3, `too many of them at ${t}`)
})

test('nobody is caught until their light is on to stay', () => {
  for (const kind of ['tubes', 'dome', 'pendant', 'globe', 'banker', 'bulb', 'fridge', 'laptop', 'lamp']) for (let own = 0; own < 1; own += 0.05) {
    const from = steady(kind, own)
    for (let ms = from + 1; ms < from + 1500; ms += 7) assert.ok(rise(kind, ms, own) > 0.55, `${kind}, ${ms} ms`)
    assert.ok(from < 500, kind)
  }
  assert.equal(rise('laptop', steady('laptop') - 1), 0)
  keepStill(true); assert.equal(steady('laptop'), 0); keepStill(false)
})

test('a light that goes off cools down and never comes back up on the way', () => {
  for (const kind of ['tubes', 'dome', 'bulb', 'laptop']) {
    let was = 1
    for (let ms = 0; ms <= COOL + 100; ms++) { const b = fall(kind, ms); assert.ok(b <= was && b >= 0, `${kind}, ${ms} ms`); was = b }
    assert.equal(fall(kind, COOL), 0)
  }
  assert.ok(fall('bulb', 60) > 0.5 && fall('tubes', 60) === 0)
})

test('no coin lands on a desk before there is a light to see it by', () => {
  for (const c of everybody()) {
    const first = lands(c)(0)
    assert.ok(first > steady(c.room.kind === 'laptop' ? 'laptop' : '', c.own), c.id)
    if (c.room.kind !== 'laptop') assert.equal(first, landing(0), c.id)
  }
  assert.ok(everybody().some(c => c.room.kind === 'laptop'))
})

test('a big pile of money has every cent in it, and fits on a phone', () => {
  let tallest = 0
  for (let cents = 100000; cents < 1300000; cents += 7717) for (const room of [98, 126, 150]) {
    const { list, wide, tall } = heap(cents, room)
    assert.equal(list.reduce((sum, p) => sum + p.v * (p.wad ? 10 : 1), 0), cents)
    assert.equal(cents, change(cents).reduce((sum, p) => sum + p.v * p.n, 0))
    assert.ok(wide <= room && list.every(p => p.x >= 0 && p.y >= 0), `${cents} in ${room} is ${wide} wide`)
    if (cents < 1000000 && room === 126) tallest = Math.max(tallest, tall)
  }
  // Two pixels to a dot.
  assert.ok(tallest * 2 <= 270, `${tallest * 2} pixels tall`)
})

// ---- the line at the foot, with a page and a clock that are only pretend ----

function foot(t, idle = () => ({ text: "the owl's on 9.", way: 'go and see him' })) {
  const el = (...children) => { const on = new Set(); return { children, on, hidden: false, style: {}, textContent: '', classList: { add: c => on.add(c), remove: c => on.delete(c), toggle: (c, yes) => yes ? on.add(c) : on.delete(c) }, setAttribute() {}, append(...x) { this.textContent += x.map(v => v.textContent ?? v).join('') }, after(e) { this.next = e } } }
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 })
  t.mock.method(performance, 'now', () => Date.now())
  globalThis.document = { createElement: () => el(), createRange: () => ({ selectNodeContents() {}, getClientRects: () => [] }) }
  globalThis.getComputedStyle = () => ({})
  const words = el(), box = el(words, el(el(), el(), el(), el()), el()), live = el(), log = [], heard = []
  const line = makeCaption({ box, live, button: el(), idle })
  const now = () => { const said = box.hidden ? null : box.on.has('quiet') ? box.children[2].textContent : words.textContent; if (said !== log.at(-1)?.said) log.push({ said, at: Date.now() - 1000 }); if (live.textContent && live.textContent !== heard.at(-1)) heard.push(live.textContent) }
  return { line, log, heard, hint: () => box.next, wait(ms) { for (; ms > 0; ms -= 10) { t.mock.timers.tick(10); now() } }, get said() { return log.at(-1)?.said } }
}
// A finger going along a floor of five in half a second, or however long it takes.
const HOLD = 450
function wipe(f, floor, ms = 500) {
  for (let i = 0; i < 5; i++) { f.line.ask({ text: `${floor}${'abcde'[i]}`, who: {} }); f.wait(ms / 5) }
  f.line.lifted()
}

test('one floor wiped is one line, and it is the last one the finger was on', t => {
  for (const ms of [250, 500, 900]) {
    const f = foot(t); f.line.idle(); wipe(f, 9, ms); f.wait(HOLD)
    assert.equal(f.said, '9e', `in ${ms} ms`)
    f.wait(1500)
    assert.deepEqual(f.heard, ['9e'], `in ${ms} ms`)
    assert.ok(f.log.length <= (ms > 800 ? 4 : 3), f.log.map(l => l.said).join(', '))
    t.mock.reset(); t.mock.timers.reset()
  }
})

test('five floors wiped one after another never flicker past, and only the last is read out', t => {
  const f = foot(t); f.line.idle()
  for (const floor of [8, 7, 6, 5, 4]) { wipe(f, floor, 480); f.wait(120) }
  f.wait(1500)
  const lines = f.log.filter(l => /^\d/.test(l.said))
  assert.ok(lines.length <= 6, lines.map(l => l.said).join(', '))
  for (const [i, l] of lines.entries()) if (lines[i + 1]) assert.ok(lines[i + 1].at - l.at >= 400, `${l.said} was only up for ${lines[i + 1].at - l.at} ms`)
  assert.equal(lines.at(-1).said, '4e')
  assert.deepEqual(f.heard, ['4e'])
})

test("somebody's joke stays for whoever was sent to it, and the hint comes later without moving it", t => {
  const f = foot(t); f.line.ask({ text: 'brb. that was tuesday.', who: {}, stay: true, hint: 'you can put the rest on.' }); f.wait(1000)
  assert.equal(f.said, 'brb. that was tuesday.')
  // It has its room from the start.
  assert.ok(!f.hint().hidden && !f.hint().on.has('on'))
  f.wait(4000); assert.ok(f.hint().on.has('on'))
  // The money gets counted again while it's up there.
  f.wait(60000); f.line.idle(); f.line.again(); f.wait(1000); assert.equal(f.said, 'brb. that was tuesday.')
  assert.deepEqual(f.heard, ['brb. that was tuesday.', 'you can put the rest on.'])
  // As soon as they've done something it's a line like any other.
  f.line.free(); assert.ok(!f.hint().on.has('on')); f.wait(8000); assert.equal(f.said, "the owl's on 9.")
})

// A line that's been up long enough goes. Somebody new can be asked for just as it does.
test('whoever is asked for as the last line goes is still heard', t => {
  for (let after = 3500; after < 5000; after += 40) {
    const f = foot(t); f.line.ask({ text: 'nine', who: {} }); f.line.lifted(); f.wait(after)
    f.line.ask({ text: 'eight', who: {} }); f.wait(700)
    assert.equal(f.said, 'eight', `after ${after} ms`)
    t.mock.reset(); t.mock.timers.reset()
  }
})

// Chrome keeps words hidden if they start to fade in just as the panel round them stops being hidden, unless the rule was about them too.
test('whatever hides the line at the foot hides its words by name', () => {
  const css = readFileSync(new URL('../building.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const hides = [...css.matchAll(/([^{}]*)\{([^{}]*)\}/g)].filter(([, who, how]) => /#(foot|caption)\b/.test(who) && /visibility:\s*hidden/.test(how)).map(([, who]) => who.trim())
  assert.ok(hides.length >= 2)
  for (const who of hides) assert.match(who, /#(foot|caption\.quiet) \*/, who)
})

// ---- the sky ----

test('the sky is only painted when something in it has moved', () => {
  let calls = []
  const canvas = (width = 1, height = 1) => {
    const c = { width, height, getBoundingClientRect: () => ({ bottom: 100 }), getContext: () => g }
    const area = (w, h) => calls.push([c, w * h])
    const g = { drawImage: (p, ...a) => area(...(a.length > 4 ? [a[6], a[7]] : [p.width, p.height])), fillRect: (x, y, w, h) => area(w, h), clearRect: (x, y, w, h) => area(w, h), createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }
    return c
  }
  globalThis.document = { createElement: () => canvas() }
  const far = canvas(), near = canvas(), sky = makeSky(far, near)
  const painted = (now, still = false) => { calls = []; sky.draw(now, still); return calls.filter(([c]) => c === far || c === near).reduce((sum, [, n]) => sum + n, 0) }
  sky.lay({ width: 195, clear: 195, height: 500, horizon: 160, tall: 164, moonAt: [21, 19], big: false, keep: [], glide: 0.2 })
  const whole = 195 * 500, quiet = 40000   // there's no plane 40 seconds after one's come in
  assert.ok(painted(quiet) >= whole)
  let much = 0
  for (let ms = 100; ms < 20000; ms += 100) much += painted(quiet + ms)
  assert.ok(much > 0 && much < 100, `${much} dots of star in twenty seconds`)
  for (let ms = 0; ms < 60000; ms += 100) assert.equal(painted(quiet + ms, true), 0)
  // Up or down, and it's all different.
  sky.climb(300); assert.ok(painted(quiet) >= whole); assert.equal(painted(quiet), 0)
  // A plane's worth of sky is all that a plane costs.
  let most = 0
  for (let ms = 64000; ms < 97000; ms += 100) most = Math.max(most, painted(ms))
  assert.ok(most > 0 && most < 600, `${most} dots for a plane`)
})

test('nothing reads a picture back, because careful browsers hand over noise instead', () => {
  const here = new URL('../', import.meta.url), files = ['building.js', ...readdirSync(new URL('js/', here)).map(f => 'js/' + f)]
  for (const f of files) assert.doesNotMatch(readFileSync(new URL(f, here), 'utf8'), /getImageData|toDataURL|toBlob/, f)
})

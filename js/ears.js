// Stands between the building and the sound. Nothing plays until somebody's touched the page,
// and nothing plays at all if they've said no.
import { sheet, stamp } from './paint.js'
import { WIDE } from './plan.js'
import { makeSound } from './sound.js'

const KEPT = 'sound', CLERK = 0      // the first drawing on the sheet is the one with a calculator for a head
const recall = () => { try { return localStorage.getItem(KEPT) !== 'off' } catch { return true } }
const keep = on => { try { localStorage.setItem(KEPT, on ? 'on' : 'off') } catch {} }

const HORN = ['...#', '..##', '####', '####', '####', '####', '####', '..##', '...#']
const WAVES = ['', '...#', '.#..#', '..#.#', '..#.#', '..#.#', '.#..#', '...#'], CROSS = ['', '', '.#...#', '..#.#', '...#', '..#.#', '.#...#']

export function makeEars(button) {
  let ctx = null, sound = null, wanted = recall(), last = null, lastAt = -1e9, woken = false, slept = false
  const words = button.querySelector('span'), [horn, ink] = sheet(10, 9), mouse = matchMedia('(hover: hover) and (pointer: fine)').matches
  button.querySelector('i').append(horn)
  // A mouse can light the whole building without once pressing anything, and until it does there's no sound to be on.
  const asleep = () => wanted && mouse && !woken
  function show() {
    button.setAttribute('aria-pressed', String(wanted && !asleep())); words.textContent = asleep() ? 'click for sound' : wanted ? 'sound on' : 'sound off'
    ink.clearRect(0, 0, 10, 9); stamp(ink, 0, 0, HORN, { '#': '#fbf1dc' }); stamp(ink, 4, 0, wanted ? WAVES : CROSS, { '#': asleep() ? '#4b4a68' : wanted ? '#ffd98a' : '#8f88a0' })
  }
  show()

  // A phone only lets a page make a noise once a finger's lifted. So this runs on every lift, tap and key.
  function rouse() {
    if (!wanted || document.hidden) return
    if (!ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext
      if (!Ctx) return
      // Mixes in with whatever's already playing, and the ring switch still has the last word.
      try { if (navigator.audioSession) navigator.audioSession.type = 'ambient' } catch {}
      ctx = new Ctx({ latencyHint: 'interactive' }); sound = makeSound(ctx)
      ctx.addEventListener('statechange', first); first()
    }
    if (ctx.state !== 'running') ctx.resume().then(first, () => {})
  }
  // The first wipe was silent, so the last floor gets rung once, now that it can be.
  function first() {
    if (woken || !ctx || ctx.state !== 'running') return
    woken = true; show()
    if (last && performance.now() - lastAt < 6000) sound.floor(last)
  }
  // Whether this press is the one that wakes it up. Noted before anything else hears about it.
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { slept = asleep() }, { capture: true, passive: true })
  for (const e of ['pointerup', 'touchend', 'mousedown', 'click', 'keydown']) addEventListener(e, rouse, { capture: true, passive: true })
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (wanted) ctx.resume().catch(() => {}) })
  button.addEventListener('click', () => {
    if (slept) { slept = false; if (!last) { last = '1'; lastAt = performance.now(); if (woken) sound.floor(last) } return }
    wanted = !wanted; keep(wanted); show()
    if (wanted) { rouse(); if (woken) sound.floor('1') } else if (ctx) { sound.hush(); setTimeout(() => { if (!wanted) ctx.suspend() }, 250) }
  })

  const ready = () => wanted && ctx && ctx.state === 'running'
  const side = c => ((c.x + c.w / 2) / WIDE - 0.5) * 0.85
  const soon = ms => ctx.currentTime + 0.003 + ms / 1000
  return {
    light(c, on, ms = 0) { if (ready()) { sound.click(on, soon(ms), { pan: side(c) }); if (on && c.person.sprite === CLERK) sound.beeps(soon(ms), { pan: side(c) }) } },
    owl(c) { if (ready()) sound.click(false, soon(0), { pan: side(c), deep: true, gain: 0.9 }) },
    note(c, soft, ms = 0) { last = c.row.floor; lastAt = performance.now(); if (ready()) sound.note(c.row.floor, c.place, c.row.list.length, { at: soon(ms), pan: side(c), soft }) },
    coins(c, landing, ms = 0) { if (ready() && c.coins) c.coins.pieces.forEach((q, k) => sound.coin(q.v, soon(ms + landing(k)), { pan: side(c), gain: q.thud ? 1.2 : 1 })) },
    coin(v, pan, gain) { if (ready()) sound.coin(v, soon(0), { pan, gain }) },
    thud() { if (ready()) sound.thud(soon(0), { pan: 0.2 }) },
    paper() { if (ready()) sound.paper(soon(0)) },
    show() { return ready() ? sound.show(soon(60)) : 0 },
    get awake() { return !!ready() },
    get wanted() { return wanted },
  }
}

// Everything you can hear. Hand it any audio context, a live one or an offline one, and it plays into that.
// Nothing's recorded: the glass, the switches and the coins are worked out here the first time they're wanted.
import { clamp, dice } from './paint.js'

// A floor is a chord, left to right. The left hand walks down the scale from the roof to the street,
// then four, five, home. Under the street it goes into the minor, where the old coins are.
export const CHORDS = {
  15: [74, 81, 86, 90, 93], 14: [74, 78, 81, 85, 88], 13: [79], 12: [73, 76, 81, 83, 88], 11: [71, 74, 78, 81, 85], 10: [69, 74, 78, 83, 86], 9: [67, 71, 74, 78, 81], 8: [66, 69, 74, 76, 81], 7: [64, 67, 71, 74, 78],
  6: [62, 69, 71, 74, 78], 5: [61, 64, 69, 71, 76], 4: [59, 62, 66, 69, 76], 3: [55, 62, 66, 71, 74], 2: [57, 62, 64, 67, 71], 1: [50, 57, 62, 66, 71],
  B1: [53, 57, 60, 64, 67], B2: [50, 57, 62, 65, 69], B3: [46, 53, 57, 62, 65], B4: [45, 57, 62, 65],
}
// The clerk with a calculator for a head beeps when his light comes on, twice, on the same note, like they do.
// He has a desk on five floors, and D is in the chord on all of them.
export const BEEPS = [98, 98]
const hertz = m => 440 * 2 ** ((m - 69) / 12)

// Struck glass: one clear note that drops quickly and then hangs, a little of the octave, and a tick of something
// higher that's gone at once. Each line is how high, how loud, how long.
const RATE = 44100
const quiet = (n, rate) => new AudioBuffer({ length: Math.max(1, n), numberOfChannels: 1, sampleRate: rate })
const GLASS = [[1, 0.56, 1], [1.0013, 0.13, 0.9], [1, 0.42, 0.2], [2.004, 0.17, 0.42], [2.76, 0.12, 0.17], [5.41, 0.085, 0.055], [8.95, 0.03, 0.022]]
function glass(midi) {
  const rate = 24000, f = hertz(midi), long = clamp(2.5 * (440 / f) ** 0.42, 1.2, 3.4), n = Math.floor(rate * long * 1.15), buf = quiet(n, rate), d = buf.getChannelData(0)
  // Little speakers can't do the bottom octave, so low notes lean on their overtones. High ones let go of theirs,
  // because ears are sharpest just there.
  const low = clamp((60 - midi) / 20), high = clamp((midi - 72) / 24)
  for (const [ratio, loud, life] of GLASS) {
    if (f * ratio > rate * 0.45) continue
    const w = 2 * Math.PI * f * ratio / rate, c = Math.cos(w), s = Math.sin(w), fade = Math.exp(-6.9 / (rate * long * life))
    let x = 0, y = loud * (ratio > 1.5 && ratio < 3 ? 1 + low * 2.4 : 1) * (ratio > 1.5 ? 1 - high * 0.65 : 1)
    for (let i = 0; i < n; i++) { d[i] += x; const nx = (x * c + y * s) * fade; y = (y * c - x * s) * fade; x = nx }
  }
  const soft = Math.floor(rate * 0.008)
  for (let i = 0; i < soft; i++) d[i] *= Math.sin(i / soft * Math.PI / 2) ** 2
  for (let i = 0, k = Math.floor(rate * 0.12); i < k; i++) d[n - 1 - i] *= i / k
  return buf
}

// A cheap little speaker with two things to say.
function beep(midi) {
  const rate = RATE, n = Math.floor(rate * 0.065), buf = quiet(n, rate), d = buf.getChannelData(0), w = 2 * Math.PI * hertz(midi) / rate
  for (let i = 0; i < n; i++) d[i] = (Math.sin(w * i) + Math.sin(3 * w * i) / 3 + Math.sin(5 * w * i) / 5) * Math.min(1, i / (rate * 0.002), (n - i) / (rate * 0.006))
  return buf
}

// Thirteen's tube, trying to start: tink, tink, and then it hums until it's settled down.
function tube() {
  const rate = 24000, n = Math.floor(rate * 1.9), buf = quiet(n, rate), d = buf.getChannelData(0), w = 2 * Math.PI * 120 / rate
  const lit = t => t < 0.05 ? 1 : t < 0.16 ? 0 : t < 0.2 ? 0.8 : t < 0.34 ? 0 : Math.min(1, (t - 0.34) / 0.03) * (t < 0.66 ? 1 : 0.22 + 0.78 * Math.exp(-(t - 0.66) * 14)) * Math.exp(-Math.max(0, t - 0.66) * 1.9)
  let a = 0, held = 0
  for (let i = 0; i < n; i++) {
    let v = 0; for (let k = 1; k < 13; k++) v += Math.sin(k * w * i + k * k) / k ** 0.85
    a += (lit(i / rate) - a) * 0.012; held += (roll() * 2 - 1 - held) * 0.2
    d[i] = (v * 0.28 + held * 0.16) * a
  }
  for (const at of [0, 0.16, 0.34]) for (let i = 0, from = Math.floor(at * rate); i < 700; i++) d[from + i] += Math.sin(i * 2 * Math.PI * 3300 / rate) * 0.55 * Math.exp(-i / 60)
  return buf
}

// A sheet of paper coming out of a folder, or going back into it. What you hear is its edge catching on hundreds of
// little fibres, a few of them hard, and hardly any breath in between. Going in, it stops against the fold.
function slide(back) {
  const rate = RATE, long = back ? 0.2 : 0.27, n = Math.floor(rate * (long + 0.05)), buf = quiet(n, rate), d = buf.getChannelData(0)
  let low = 0, band = 0, push = 0
  for (let i = 0; i < n; i++) {
    const t = i / (rate * long), swell = t < 1 ? Math.sin(Math.PI * t ** (back ? 1.3 : 0.7)) ** 1.3 : 0, f = back ? 4200 - 1700 * t : 2600 + 1800 * t
    push += (roll() - push) * 0.0022   // a hand isn't a machine
    const catches = roll() < 0.02 * swell ? (roll() * 2 - 1) * (0.25 + 3.2 * roll() ** 5) : 0
    const k = 2 * Math.sin(Math.PI * Math.min(f, rate / 7) / rate)
    band += k * (catches + (roll() * 2 - 1) * 0.035 * swell - low - 1.1 * band); low += k * band
    d[i] = band * clamp(0.4 + (push - 0.3) * 3, 0.3, 1.4)
  }
  if (back) for (let i = 0, from = Math.floor(rate * long * 0.94), held = 0; i < 500 && from + i < n; i++) { held += (roll() * 2 - 1 - held) * 0.3; d[from + i] += held * 0.5 * Math.exp(-i / 90) }
  let top = 0; for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(d[i]))
  for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] / (top || 1) * 2.6)
  return buf
}

// Something small being hit: a few short rings and a puff of noise. hits are [when, how hard].
function knock({ hits, rings, noise, dull = 0.4, long }) {
  const rate = RATE, n = Math.floor(rate * long), buf = quiet(n, rate), d = buf.getChannelData(0)
  for (const [at, hard] of hits) {
    const from = Math.floor(at * rate)
    for (const [f, loud, life] of rings) { const w = 2 * Math.PI * f * (0.965 + roll() * 0.07) / rate, turn = roll() * 0.6, a = hard * loud * (0.75 + roll() * 0.5); for (let i = 0; i + from < n; i++) { const e = Math.exp(-i / (life * rate)); if (e < 0.001) break; d[i + from] += a * e * Math.sin(w * i + turn) } }
    let held = 0; const life = noise[1] * rate
    for (let i = 0; i + from < n && i < life * 7; i++) { held += (roll() * 2 - 1 - held) * dull; d[i + from] += hard * noise[0] * held * Math.exp(-i / life) }
  }
  for (let i = 0, k = Math.floor(rate * 0.0004); i < k; i++) d[i] *= i / k
  let top = 0; for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(d[i]))
  for (let i = 0; i < n; i++) d[i] /= top || 1
  return buf
}

// ---- the box of things to hit ----
const roll = dice(1962), panes = new Map(), kits = new Map()
// A wall switch: the spring gives, and then it snaps over.
const rocker = low => () => ({ long: 0.08, dull: 0.75, hits: [[0, 0.42 + roll() * 0.2], [0.0105 + roll() * 0.007, 1]], rings: [[1560 * low, 0.7, 0.0042], [2880 * low, 0.75, 0.0026], [4300 * low, 0.4, 0.0015], [690 * low, 0.5, 0.0068], [330 * low, 0.3, 0.008]], noise: [1.2, 0.0009] })
const metal = (f, life) => () => ({ long: 0.3, dull: 0.8, hits: [[0, 1], [0.021 + roll() * 0.012, 0.36], [0.047 + roll() * 0.02, 0.14]], rings: [[f, 1, life], [f * 1.47, 0.6, life * 0.7], [f * 2.09, 0.5, life * 0.5], [f * 2.71, 0.34, life * 0.34], [470, 0.4, 0.018], [830, 0.4, 0.013]], noise: [0.9, 0.0009] })
// What it's called, how many different ones there are, and how to make one.
const BOX = {
  on: [14, rocker(1)], off: [8, rocker(0.8)],
  // The guard does it with his whole hand.
  deep: [6, () => ({ long: 0.2, dull: 0.3, hits: [[0, 0.45], [0.014 + roll() * 0.006, 1]], rings: [[168, 1, 0.026], [94, 0.9, 0.042], [410, 0.45, 0.009], [1480, 0.6, 0.0042], [2760, 0.55, 0.0028]], noise: [1, 0.0014] })],
  c25: [4, metal(2350, 0.05)], c10: [4, metal(4600, 0.034)], c5: [4, metal(2950, 0.03)], c1: [4, metal(3900, 0.017)],
  note: [5, () => ({ long: 0.09, dull: 0.2, hits: [[0, 0.6], [0.012 + roll() * 0.01, 1]], rings: [], noise: [1, 0.009] })],
  wad: [4, () => ({ long: 0.12, dull: 0.12, hits: [[0, 1]], rings: [[132, 1, 0.02], [205, 0.5, 0.014]], noise: [0.9, 0.006] })],
  // A big door that gives a little and then doesn't: the panel, and the bolt in its plate.
  thud: [3, () => ({ long: 0.34, dull: 0.06, hits: [[0, 0.6], [0.15, 1]], rings: [[96, 1, 0.04], [181, 0.6, 0.03], [402, 0.25, 0.02]], noise: [0.75, 0.008] })],
  bolt: [3, () => ({ long: 0.3, dull: 0.7, hits: [[0.02, 0.3], [0.146, 1], [0.17, 0.75], [0.197 + roll() * 0.006, 0.45], [0.232, 0.2]], rings: [[2050, 1, 0.017], [3170, 0.7, 0.012], [1240, 0.5, 0.016], [4480, 0.4, 0.007]], noise: [0.5, 0.001] })],
}
// Any one of them, and never the one you just heard.
function pick(name) {
  const [count, recipe] = BOX[name]
  if (!kits.has(name)) kits.set(name, { list: [], last: -1 })
  const k = kits.get(name)
  let i = Math.floor(roll() * count)
  if (i === k.last) i = (i + 1) % count
  k.last = i
  return (k.list[i] ||= knock(recipe()))
}
let keys = null, hum = null
const sheets = []
const PANE = 5     // one pane does for the notes either side of it
function pane(midi) { if (!panes.has(midi)) panes.set(midi, glass(midi)); return panes.get(midi) }
// The room it all happens in: not big, a bit dark, with a few hard walls close by.
const rooms = new Map()
function echo(rate) {
  if (!rooms.has(rate)) {
    const n = Math.floor(rate * 1.1), buf = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: rate })
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch); let held = 0
      for (let i = 0; i < n; i++) { const t = i / rate, dark = 0.5 * Math.exp(-t * 4) + 0.06; held += (roll() * 2 - 1 - held) * dark; d[i] = held * Math.exp(-t * 6.2) * Math.min(1, t / 0.012) * 0.055 }
      for (const [t, a] of [[0.011, 0.16], [0.019, 0.12], [0.027, 0.1], [0.041, 0.07]]) d[Math.floor(rate * (t + ch * 0.0023))] += a * (ch ? -1 : 1) * 0.5
    }
    rooms.set(rate, buf)
  }
  return rooms.get(rate)
}
// Makes them ahead of time, one at a time, so nobody waits for one. Call it until it says it's done.
export function* ready() {
  for (const name of ['on', 'c25', 'c1', 'c10', 'c5', 'deep', 'note', 'off', 'wad', 'thud', 'bolt']) for (let i = 0; i < BOX[name][0]; i++) { pick(name); yield }
  for (const m of [75, 70, 80, 65, 85, 60, 90, 95, 55, 50, 45]) { pane(m); yield }
  for (const back of [0, 1]) { sheets[back] ||= slide(back); yield }
  hum ||= tube(); yield
  // Nearly every phone and computer runs at one of these two.
  for (const rate of [48000, 44100]) { echo(rate); yield }
}

const LATE = 0.055     // how long a lamp takes to answer its switch
export function makeSound(ctx, { to = ctx.destination, loud = 0.75 } = {}) {
  const ringing = []
  // How many windows went on in about the last half a second. One on its own is none.
  let crowd = 0, crowdAt = 0
  const rush = at => Math.max(0, crowd * Math.exp(-Math.max(0, at - crowdAt) / 0.5) - 1)
  // Everything goes through one small room, then a hand on the volume that never lets it get away.
  const out = ctx.createGain(), dry = ctx.createGain(), wet = ctx.createGain(), hall = ctx.createConvolver(), press = ctx.createDynamicsCompressor(), cap = ctx.createWaveShaper()
  hall.normalize = false; hall.buffer = echo(ctx.sampleRate)
  out.gain.value = loud; wet.gain.value = 0.5
  press.threshold.value = -13; press.knee.value = 12; press.ratio.value = 7; press.attack.value = 0.004; press.release.value = 0.2
  const curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 1.1) / Math.tanh(1.1) * 0.86 }
  cap.curve = curve
  dry.connect(press); wet.connect(hall); hall.connect(press); press.connect(cap); cap.connect(out); out.connect(to)

  function play(buf, at, { gain = 1, rate = 1, pan = 0, room = 0.2, tone = 0 }) {
    const s = ctx.createBufferSource(), g = ctx.createGain(); let end = g
    s.buffer = buf; s.playbackRate.value = rate; g.gain.setValueAtTime(gain, at)
    s.connect(g)
    if (tone) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = tone; g.connect(f); end = f }
    if (ctx.createStereoPanner && pan) { const q = ctx.createStereoPanner(); q.pan.value = clamp(pan, -1, 1); end.connect(q); end = q }
    end.connect(dry)
    if (room) { const w = ctx.createGain(); w.gain.value = room; end.connect(w); w.connect(wet) }
    s.start(at)
    return { s, g }
  }

  // One pane of glass. Whatever would rub up against it lets go first.
  function ring(midi, at, { gain = 0.13, pan = 0, old = 0, room = 0.55, cents = 0, tune = false, hang = 1 } = {}) {
    const busy = tune ? 0 : rush(at), most = tune ? 24 : busy > 2 ? 6 : 14
    for (let i = ringing.length - 1; i >= 0; i--) {
      const v = ringing[i], gap = Math.abs(v.midi - midi)
      if (v.until < at) { ringing.splice(i, 1); continue }
      if (v.at > at) continue   // it hasn't started, and stopping it now would mean nobody ever heard it
      if (gap < 2 || gap === 13 || (gap === 2 && Math.min(v.midi, midi) < 70) || ringing.length - i > most) { v.g.gain.cancelScheduledValues(at); v.g.gain.setTargetAtTime(0, at, gap ? 0.11 : 0.03); v.s.stop(at + 0.5); ringing.splice(i, 1) }
    }
    const near = Math.round(midi / PANE) * PANE
    const v = play(pane(near), at, { gain, rate: 2 ** ((midi - near) / 12 + (cents + (roll() - 0.5) * 3) / 1200), pan, room, tone: old ? 2400 : midi > 76 && busy > 1 ? Math.max(3600, 9000 - (busy - 1) * 1600) : 0 })
    // A window's note is struck and then steps back, so there's room to hear the change land.
    if (hang < 1) v.g.gain.setTargetAtTime(gain * hang, at + 0.05, 0.06)
    if (busy > 1) v.g.gain.setTargetAtTime(0, at + 0.3, 0.25)
    ringing.push({ ...v, midi, at, until: at + 3 })
    return v
  }

  let filed = false
  // The more there is going on, the softer each one is.
  function polite(at) { crowd = crowd * Math.exp(-Math.max(0, at - crowdAt) / 0.5) + 1; crowdAt = at; return 1 / Math.sqrt(1.3 + (crowd - 1) * 0.6) }

  const me = {
    ctx, out,
    // The switch going over. on is the light, not the lever.
    click(on, at = ctx.currentTime, { pan = 0, gain = 1, deep = false } = {}) {
      play(pick(deep ? 'deep' : on ? 'on' : 'off'), at, { gain: gain * (deep ? 0.42 : 0.23 / Math.sqrt(1 + rush(at) * 0.35)) * (0.82 + roll() * 0.36), rate: 0.93 + roll() * 0.14, pan, room: deep ? 0.4 : 0.12 })
    },
    // Somebody's window. place counts from the left. soft is for one that was already lit.
    note(floor, place, count, { at = ctx.currentTime, pan = 0, soft = false } = {}) {
      const chord = CHORDS[floor]; if (!chord) return
      // The switch goes first, and the glass answers it.
      if (!soft) at += LATE
      const base = (soft ? 0.06 : 0.112) * polite(at) * (0.9 + roll() * 0.2), old = floor[0] === 'B'
      if (floor === '13') {
        if (!soft) play(hum ||= tube(), at, { gain: 0.042, pan, room: 0.12, tone: 3400 })
        const v = ring(chord[0], at + (soft ? 0 : 0.68), { gain: base * 0.55, pan, cents: -40, hang: 0.5 }); wobble(v, at, base * 0.1); return
      }
      // Fewer people on a floor means more of the chord each.
      const from = Math.floor(place * chord.length / count), mine = chord.slice(from, Math.max(from + 1, Math.floor((place + 1) * chord.length / count)))
      mine.forEach((m, i) => ring(m, at + i * 0.052, { gain: base * (old ? 1.35 : 1 - clamp((m - 74) / 48)) / mine.length ** 0.35, pan: pan + (i - (mine.length - 1) / 2) * 0.12, old, room: old ? 0.8 : 0.5, cents: old ? (roll() - 0.5) * 16 : 0, hang: old ? 0.55 : 0.32 }))
    },
    // A whole floor at once, near enough. For when the sound wakes up late.
    floor(floor, at = ctx.currentTime) { (CHORDS[floor] || []).forEach((m, i, all) => ring(m, at + 0.02 + i * 0.045, { gain: 0.07 * (1 - clamp((m - 74) / 48)), pan: (i / Math.max(1, all.length - 1) - 0.5) * 0.7, old: floor[0] === 'B', cents: floor === '13' ? -38 : 0 })) },
    // The clerk's two. They wait for the glass, and there's no room round them at all.
    beeps(at = ctx.currentTime, { pan = 0 } = {}) { keys ||= BEEPS.map(beep); keys.forEach((b, i) => play(b, at + 0.42 + i * 0.135, { gain: 0.05, pan, room: 0 })) },
    // Change landing. v is what it's worth, in cents.
    coin(v, at, { pan = 0, gain = 1 } = {}) {
      if (v >= 10000 && gain > 1) play(pick('wad'), at, { gain: 0.12, pan, rate: 0.9 + roll() * 0.2 })
      else if (v >= 100) play(pick('note'), at, { gain: 0.035 * gain, pan, rate: 0.85 + roll() * 0.3 })
      else play(pick('c' + v), at + LATE, { gain: 0.09 / Math.sqrt(1 + rush(at) * 0.6) * { 25: 1, 10: 0.8, 5: 0.85, 1: 0.8 }[v] * gain * (0.75 + roll() * 0.5), rate: 0.96 + roll() * 0.08, pan, room: 0.25 })
    },
    thud(at = ctx.currentTime, { pan = 0 } = {}) { play(pick('thud'), at, { gain: 0.22, pan, room: 0.6 }); play(pick('bolt'), at, { gain: 0.12, pan, room: 0.6 }) },
    // Out, and then back in.
    paper(at = ctx.currentTime) { const back = filed ? 1 : 0; filed = !filed; play(sheets[back] ||= slide(back), at, { gain: 0.1, rate: 0.94 + roll() * 0.12, room: 0.1 }) },
    ring,
    // Eight seconds of tune, for when every light's on. Returns when each thing happens, so the lights can keep time.
    show(at = ctx.currentTime) { return tune(at) },
    hush(t = 0.05) { for (const v of ringing.splice(0)) { v.g.gain.setTargetAtTime(0, ctx.currentTime, t); v.s.stop(ctx.currentTime + t * 8) } },
  }
  // Thirteen's tube buzzes, so its note does too.
  function wobble({ s, g }, at, deep) {
    const o = ctx.createOscillator(), a = ctx.createGain(), b = ctx.createGain(); o.frequency.value = 5.3; a.gain.value = 0.004; b.gain.value = deep
    o.connect(a); a.connect(s.playbackRate); o.connect(b); b.connect(g.gain); o.start(at); o.stop(at + 3)
  }

  function tune(at) {
    // All three hands, in the order they come down, so that nobody lets go of a note that's still to be played.
    // The last chord's rolled from the bottom, and the top of it lands on the beat with the lights.
    const end = SCORE.lead.at(-1)[0]
    const all = [
      ...SCORE.bass.map(([t, m]) => t < end ? [t, m, { gain: 0.12, room: 0.3 }] : [t - 0.3, m, { gain: 0.12, room: 0.6 }]),
      ...SCORE.chords.flatMap(([t, ms]) => ms.map((m, i) => t < end ? [t + i * 0.008, m, { gain: 0.034, pan: (i - 1) * 0.4, room: 0.4 }] : [t - 0.24 + i * 0.06, m, { gain: 0.05, pan: (i - 1) * 0.3, room: 0.8 }])),
      ...SCORE.lead.map(([t, m, g]) => [t, m, { gain: t < end ? 0.165 * g : 0.15, pan: (m - 80) / 40, room: t < end ? 0.55 : 0.9 }]),
    ].sort((a, b) => a[0] - b[0])
    for (const [t, m, how] of all) ring(m, at + t, { ...how, tune: true })
    for (const [t, g] of SCORE.clicks) me.click(true, at + t, { gain: 0.53 * g, pan: g > 0.8 ? 0.2 : -0.2 })
    return SCORE.long
  }
  return me
}

// The tune the building knows. A beat's a bit under half a second, and there are sixteen of them and a last one.
const BEAT = 60 / 124
const song = () => {
  const lead = [], bass = [], chords = [], clicks = []
  const tuneful = [
    [0, 81], [0.5, 86], [1, 90, 1.1], [2, 88], [2.5, 86], [3, 85, 1.1],
    [4, 83], [4.5, 85], [5, 86, 1.1], [6, 81], [7, 78],
    [8, 79], [8.5, 81], [9, 83, 1.1], [10, 86], [10.5, 88], [11, 90, 1.1],
    [12, 91], [12.5, 90], [13, 88, 1.1], [14, 83], [14.5, 85], [15, 88], [15.5, 85],
    [16, 86, 1.25],
  ]
  for (const [b, m, g = 0.9] of tuneful) lead.push([b * BEAT, m, g])
  const under = [[50, [66, 69, 74]], [49, [64, 69, 73]], [47, [66, 71, 74]], [45, [66, 69, 74]], [43, [67, 71, 74]], [42, [66, 69, 74]], [40, [67, 71, 74]], [45, [64, 67, 74]]]
  under.forEach(([m, c], i) => { bass.push([i * 2 * BEAT, m + 12]); bass.push([(i * 2 + 1) * BEAT, m + 19 > 62 ? m + 12 : m + 19]); chords.push([(i * 2 + 0.5) * BEAT, c]); chords.push([(i * 2 + 1.5) * BEAT, c]) })
  bass.push([16 * BEAT, 50]); chords.push([16 * BEAT, [62, 66, 69, 74]])
  for (let b = 0; b < 16; b += 0.5) clicks.push([b * BEAT, b % 1 ? 1 : 0.6])
  return { lead, bass, chords, clicks, beat: BEAT, long: 16 * BEAT + 1.6 }
}
export const SCORE = song()

// Nobody can listen to the building in here, but we can look at what it's going to play.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { BEEPS, CHORDS, SCORE, makeSound } from '../js/sound.js'

const { floors, staff } = JSON.parse(readFileSync(new URL('../data/staff.json', import.meta.url), 'utf8'))
const lived = floors.filter(f => f.who.length), sorted = list => [...list].sort((a, b) => a - b)

test('every window on a floor has a note of its own, and they go up from left to right', () => {
  assert.deepEqual(Object.keys(CHORDS).sort(), lived.map(f => f.floor).sort())
  for (const { floor, who } of lived) {
    assert.ok(CHORDS[floor].length >= who.length, `floor ${floor} has more people than notes`)
    assert.deepEqual(CHORDS[floor], [...new Set(sorted(CHORDS[floor]))], floor)
  }
})

test('the left hand walks down from the roof, then goes four, five, home', () => {
  const left = lived.map(f => f.floor).filter(f => f[0] !== 'B' && f !== '13').map(f => CHORDS[f][0]), walk = left.slice(0, -2)
  assert.deepEqual(walk, sorted(walk).reverse())
  assert.deepEqual(left.slice(-3).map(m => m % 12), [7, 9, 2])   // g, a and d
})

test('the calculator beeps the two notes that are in the chord on all of his floors', () => {
  const his = lived.filter(f => f.who.some(id => staff.find(c => c.id === id).sprite === 0)).map(f => f.floor)
  assert.deepEqual(his, ['15', '10', '9', '6', '3'])
  const shared = [...Array(12).keys()].filter(note => his.every(f => CHORDS[f].some(m => m % 12 === note)))
  assert.deepEqual(sorted(BEEPS.map(m => m % 12)), shared)
})

// A sound card that only writes things down.
function card() {
  globalThis.AudioBuffer ||= class { constructor({ length, numberOfChannels = 1, sampleRate }) { Object.assign(this, { length, numberOfChannels, sampleRate, ch: Array.from({ length: numberOfChannels }, () => new Float32Array(length)) }) } getChannelData(i) { return this.ch[i] } }
  const played = [], dial = () => ({ value: 1, setValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} })
  const part = more => ({ connect: to => to, start() {}, stop() {}, ...Object.fromEntries(['gain', 'frequency', 'pan', 'playbackRate', 'threshold', 'knee', 'ratio', 'attack', 'release'].map(k => [k, dial()])), ...more })
  const ctx = { currentTime: 0, sampleRate: 48000, destination: part() }
  for (const k of ['Gain', 'Convolver', 'DynamicsCompressor', 'WaveShaper', 'BiquadFilter', 'StereoPanner', 'Oscillator']) ctx['create' + k] = () => part()
  ctx.createBuffer = (n, length, sampleRate) => new AudioBuffer({ numberOfChannels: n, length, sampleRate })
  ctx.createBufferSource = () => { const s = part({ stops: Infinity, start(t) { s.starts = t; played.push(s) }, stop(t) { s.stops = t } }); return s }
  return { ctx, played }
}

test('every note of the tune is heard, and the last one most of all', () => {
  for (const busy of [0, 40]) {
    const { ctx, played } = card(), me = makeSound(ctx), at = busy * 0.05
    for (let i = 0; i < busy; i++) me.note('9', i % 5, 5, { at: i * 0.05 })
    const before = played.length; me.show(at)
    const tune = played.slice(before), notes = SCORE.lead.length + SCORE.bass.length + SCORE.chords.flatMap(([, ms]) => ms).length
    assert.equal(tune.length, notes + SCORE.clicks.length)
    for (const s of tune) assert.ok(s.stops - s.starts > 0.45, `the note at ${(s.starts - at).toFixed(2)} s is let go ${(s.stops - s.starts).toFixed(2)} s after it starts`)
    const end = SCORE.lead.at(-1)[0], last = tune.filter(s => s.starts - at > end - 0.31 && s.buffer.length > 12000)   // not the ticks
    assert.ok(Math.abs(Math.max(...last.map(s => s.starts)) - at - end) < 0.001, 'the top of the last chord lands on the beat')
    assert.equal(last.filter(s => s.stops === Infinity).length, 6, 'and all of it rings out')
  }
})

test('the more windows there are at once, the fewer notes are left ringing', () => {
  const left = gap => { const { ctx, played } = card(), me = makeSound(ctx); for (let i = 0; i < 60; i++) me.note(['14', '9', '4'][i % 3], i % 5, 5, { at: i * gap }); return played.filter(s => s.stops === Infinity && s.starts > 59 * gap - 2.5).length }
  const [rush, stroll] = [left(0.05), left(0.4)]
  assert.ok(rush <= 7, `${rush} left ringing in a rush`); assert.ok(stroll >= 5, `only ${stroll} left ringing on a stroll`)
})

// Nobody can listen to the building in here, but we can look at what it's going to play.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { BEEPS, CHORDS } from '../js/sound.js'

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

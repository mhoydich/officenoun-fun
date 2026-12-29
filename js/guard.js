// The owl on this page. Where he is comes off the clock. What he makes of it is up to him.
import { WIDE } from './plan.js'
import { ROUND, owlAt, rounds } from './owl.js'

const STARE = 1300        // how long he looks at whatever just came on
const HURRY = 46          // how quickly he makes the time up again, in dots a second
const HUSH = 8000         // how long before he'll say anything else

export function makeGuard(floors) {
  const { legs, visits } = rounds(floors)
  let done = Date.now(), turned = null, spoke = -1e9, first = true, off = 0
  const said = new Map()

  const round = (id, clock) => Math.floor((clock - visits.get(id)) / ROUND)
  return {
    // Where he is, and which way he's facing.
    at(clock, still) {
      const o = owlAt(legs, clock)
      if (still) return o.kind === 'walk' ? { ...o, x: Math.round(o.x1), step: 0, kind: 'look' } : o
      if (!turned) return o
      const ago = clock - turned.at
      if (o.floor !== turned.floor || (o.kind !== 'walk' && o.kind !== 'look')) { turned = null; return o }
      if (ago < STARE) return { ...o, x: turned.x, dir: turned.dir, step: 0, kind: 'look', turned: true }
      const gap = o.x - turned.x, left = Math.abs(gap) - (ago - STARE) / 1000 * HURRY
      if (left <= 0.5) { turned = null; return o }
      return { ...o, x: Math.round(o.x - Math.sign(gap) * left), kind: 'walk', step: [1, 0, 2, 0][Math.floor(ago / 90) % 4] }
    },
    // Everybody whose light he's got to since we last asked.
    passed(clock, cells) {
      if (turned && clock - turned.at < STARE) return []
      const list = cells.filter(c => round(c.id, clock) > round(c.id, done))
      done = clock
      return list
    },
    // Somebody's put a light on. If it's on his floor, he'd like a word. Gives back what he says, if anything.
    noticed(c, clock) {
      const o = this.at(clock)
      if (o.floor !== c.row.floor || (o.kind !== 'walk' && o.kind !== 'look')) return null
      const mid = c.x + c.w / 2 - 16
      if (Math.abs(mid - o.x) > 8) turned = { at: clock, x: o.x, floor: o.floor, dir: mid > o.x ? 1 : -1 }
      if (clock - spoke < HUSH && !(said.get(c.id) > clock - 60000)) return null
      spoke = clock
      if (said.get(c.id) > clock - 90000) return 'again.'
      return 'who did that.'
    },
    // He's just turned one off.
    did(c, clock) {
      said.set(c.id, clock); off++
      if (clock - spoke < HUSH) return null
      if (first) { first = false; spoke = clock; return "that's my job." }
      if (off % 9 === 0) { spoke = clock; return 'i can do this all night.' }
      return null
    },
    // Which floor to go to if you'd like to see him. If he's between two, it's the one he's about to walk in on.
    bound(clock) {
      let o = owlAt(legs, clock)
      while (o.kind === 'stairs' || o.kind === 'lift') o = owlAt(legs, o.to + 1)
      return o.floor
    },
    where(clock) {
      const o = owlAt(legs, clock)
      if (o.kind === 'desk') return "the owl's at his desk."
      if (o.kind === 'stairs') return "the owl's on the stairs."
      if (o.kind === 'lift') return "the owl's in the elevator."
      return o.floor[0] === 'B' ? "the owl's in the basement." : `the owl's on ${o.floor}.`
    },
    outside: x => x < -31 || x > WIDE - 1,
  }
}

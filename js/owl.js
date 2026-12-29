// The owl does the rounds once every six minutes. Where he is comes from the clock and nothing else,
// so he's in the same place on every phone.
import { EDGE, GAP, WIDE } from './plan.js'

export const ROUND = 360000
const LOOK = 1050, DESK = 21000, LIFT = 7000
const OUT = 26           // how far past the end wall he is when he's on the stairs

// floors come in the order he walks them: the lowest basement first, the roof last, with the lobby as a floor with nobody on it.
export function rounds(floors) {
  const legs = [], visits = new Map(), looks = floors.reduce((n, f) => n + f.cells.length, 0)
  const walkers = floors.filter(f => f.cells.length).length
  const spare = ROUND - DESK - LIFT - looks * LOOK, stairs = 1500
  const pace = (spare - stairs * walkers) / walkers   // how long the walking takes on one floor
  let t = 0, dir = 1
  const add = (ms, leg) => { legs.push({ from: t, to: t + ms, ...leg }); t += ms }
  for (const f of floors) {
    if (!f.cells.length) { add(DESK, { floor: f.floor, kind: 'desk', x0: 0, x1: 0, dir: 1 }); continue }
    const cells = dir > 0 ? f.cells : [...f.cells].reverse(), start = dir > 0 ? -OUT : WIDE + OUT - 32, end = dir > 0 ? WIDE + OUT - 32 : -OUT
    // He stops just short of a window, so his torch has it all to itself.
    const stops = cells.map(c => dir > 0 ? c.x - 25 : c.x + c.w - 7), all = Math.abs(end - start)
    let x = start
    stops.forEach((s, i) => {
      const to = i === 0 ? start + dir * 4 : s
      add(pace * Math.abs(to - x) / all, { floor: f.floor, kind: 'walk', x0: x, x1: to, dir, cell: cells[i].id })
      add(LOOK, { floor: f.floor, kind: 'look', x0: to, x1: to, dir, cell: cells[i].id })
      visits.set(cells[i].id, t - 120)
      x = to
    })
    add(pace * Math.abs(end - x) / all, { floor: f.floor, kind: 'walk', x0: x, x1: end, dir })
    add(stairs, { floor: f.floor, kind: 'stairs', x0: end, x1: end, dir })
    dir = -dir
  }
  add(ROUND - t, { floor: floors.at(-1).floor, kind: 'lift', x0: end(dir), x1: end(dir), dir })
  function end(d) { return d < 0 ? WIDE + OUT - 32 : -OUT }
  return { legs, visits }
}

export function owlAt(legs, ms) {
  const t = ((ms % ROUND) + ROUND) % ROUND
  let lo = 0, hi = legs.length - 1
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (legs[m].from <= t) lo = m; else hi = m - 1 }
  const leg = legs[lo], k = (t - leg.from) / Math.max(1, leg.to - leg.from), x = leg.x0 + (leg.x1 - leg.x0) * k
  // A step is four dots. Standing still he has both feet on the floor.
  const step = leg.kind === 'walk' ? [1, 0, 2, 0][Math.floor(Math.abs(x - leg.x0) / 4) % 4] : 0
  return { ...leg, x: Math.round(x), step, k, t }
}
export { EDGE, GAP }

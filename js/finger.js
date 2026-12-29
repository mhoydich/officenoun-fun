// Which window is under a finger, and every window it went past since we last heard from it.
import { GAP, SLAB, WIDE } from './plan.js'

// slack is how far off the end of a floor still counts, because a finger's bigger than the edge of a phone.
export function windowAt(rows, x, y, slack = 0) {
  for (const row of rows) {
    if (y < row.y - SLAB / 2 || y >= row.y + row.tall + SLAB / 2) continue
    for (const c of row.list) if (x >= c.x - GAP / 2 && x < c.x + c.w + GAP / 2) return c
    const first = row.list[0], last = row.list.at(-1)
    return x < first.x ? (x > -slack ? first : null) : x < WIDE + slack && !row.door ? last : null
  }
  return null
}

// Where one set off from. The page may have gone by under a mouse that was resting, so after a while it's that place on
// the screen that counts. It's never the place it's got to: the page may only have been busy, and it's been past somebody since.
export const setOffFrom = (f, now, spot) => f.mouse && now - f.seen > 250 ? spot(f.last) : f.at

// Whether that was a tap on somebody whose light was on already. It goes by the finger's own time, and not by when we got
// round to it: the first one to lift starts the sound, and that can hold a page up for longer than a tap takes.
export const wasTap = (f, e) => f.was && !f.far && e.timeStamp - f.t < 700

// Fingers get reported a few times a frame at best. A quick one can cross three windows between two reports.
export function between(rows, a, b, slack) {
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 3)), list = []
  for (let i = 1; i <= steps; i++) {
    const c = windowAt(rows, a.x + (b.x - a.x) * i / steps, a.y + (b.y - a.y) * i / steps, slack)
    if (c && c !== list.at(-1)) list.push(c)
  }
  return list
}

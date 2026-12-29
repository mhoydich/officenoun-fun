// Which window is under a finger, and every window it went past since we last heard from it.
import { GAP, SLAB } from './plan.js'

export function windowAt(rows, x, y) {
  for (const row of rows) {
    if (y < row.y - SLAB / 2 || y >= row.y + row.tall + SLAB / 2) continue
    for (const c of row.list) if (x >= c.x - GAP / 2 && x < c.x + c.w + GAP / 2) return c
    // The piers belong to whoever's next to them, so the edge of the screen still counts.
    const first = row.list[0], last = row.list.at(-1)
    return x < first.x ? first : x < last.x + last.w + 40 && !row.door ? last : null
  }
  return null
}

// Fingers get reported a few times a frame at best. A quick one can cross three windows between two reports.
export function between(rows, a, b) {
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 3)), list = []
  for (let i = 1; i <= steps; i++) {
    const c = windowAt(rows, a.x + (b.x - a.x) * i / steps, a.y + (b.y - a.y) * i / steps)
    if (c && c !== list.at(-1)) list.push(c)
  }
  return list
}

// Where everything stands, in drawn pixels. Nothing here draws.
export const WIDE = 184        // the building, edge to edge
export const EDGE = 3          // the pier at either end
export const GAP = 2           // a fin between two windows
export const SLAB = 5          // the concrete between two floors
export const TALL = 40         // a window, top to bottom
export const PITCH = SLAB + TALL
export const ROOF = 38         // from the top of the sign to the top of the first window
export const LOBBY = 56
export const STREET = 36        // the pavement, and as much of the road as we need
export const LOW = 35          // a basement window, top to bottom
export const CEILING = 12      // and the concrete over it
export const CRUST = 26        // earth between the street and the first basement

// Shares a floor out between however many people are on it.
export function windows(count) {
  const room = WIDE - EDGE * 2 - GAP * (count - 1), list = []
  for (let i = 0, x = EDGE; i < count; i++) {
    const w = Math.floor(room * (i + 1) / count) - Math.floor(room * i / count)
    list.push({ x, w })
    x += w + GAP
  }
  return list
}

// The floors above the street, roof first.
export function tower(floors) {
  const up = floors.filter(f => !f.floor.startsWith('B') && f.who.length)
  const rows = up.map((f, i) => ({ floor: f.floor, name: f.name, y: ROOF + i * PITCH, tall: TALL, spots: windows(f.who.length).map((c, k) => ({ ...c, id: f.who[k], place: k })) }))
  const lobby = ROOF + rows.length * PITCH
  return { rows, lobby, ground: lobby + LOBBY, tall: lobby + LOBBY + STREET }
}

// The floors below it, newest first. The last one has a locked door as well as a window.
export function basement(floors) {
  const down = floors.filter(f => f.floor.startsWith('B') && f.who.length)
  const rows = down.map((f, i) => {
    const last = i === down.length - 1, spots = windows(f.who.length + (last ? 1 : 0)).map((c, k) => ({ ...c, id: f.who[k] || null, place: k }))
    return { floor: f.floor, name: f.name, y: CRUST + i * (LOW + CEILING), tall: LOW, spots: spots.filter(c => c.id), door: spots.find(c => !c.id) }
  })
  return { rows, tall: CRUST + rows.length * (LOW + CEILING) + 4 }
}

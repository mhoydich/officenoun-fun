// The bottom of the building: the lobby, the pavement, the rest of the block, and everything underneath.
import { clamp, css, dice, dots, mix, rgb, sheet, stamp } from './paint.js'
import { CEILING, CRUST, EDGE, LOBBY, SLAB, STREET, WIDE } from './plan.js'
import { NIGHT, glass } from './tower.js'

export const OWLDESK = { x: 134, y: 37 }      // where his counter starts, from the lobby's top left
export const BOARD = { x: 10, y: 9, w: 31, h: 33 }
export const CLOCK = { x: 122, y: 11, size: 7 }

export function lobby(g, bx, plan, wide) {
  const top = plan.lobby, floor = plan.ground, put = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(bx + x, top + y, w, h) }
  // One lamp on the night desk, one strip over the board, and the rest of it dark wood.
  const near = (x, y, a, b, r) => 1 / (1 + (Math.hypot(x - a, (y - b) * 1.1) / r) ** 1.9)
  g.drawImage(dots(WIDE - 6, LOBBY, (x, y) => {
    const v = clamp(near(x, y, 157, 26, 19) * 1.05 + near(x, y, 24, 6, 15) * 0.75 + near(x, y, 88, 4, 20) * 0.28)
    const slat = y < LOBBY - 9 && x % 6 === 0 ? 0.78 : 1
    if (y >= LOBBY - 9) { const shine = clamp(near(x, LOBBY - 9, 157, LOBBY - 9, 24) * 0.6 + near(x, LOBBY - 9, 24, LOBBY - 9, 20) * 0.35); return mix([24, 17, 32], [214, 120, 104], shine * (1 - (y - LOBBY + 9) / 16)).map(q => q * ((x + y * 3) % 23 === 0 ? 1.2 : 1)) }
    const c = v < 0.5 ? mix([26, 17, 33], [138, 60, 74], v * 2) : mix([138, 60, 74], [255, 196, 128], v * 2 - 1)
    return c.map(q => q * slat)
  }), bx + 3, top)
  // The directory board. The real one's underneath, in words.
  put(10, 9, 31, 33, '#8a642c'); put(10, 9, 31, 1, '#e0b060'); put(11, 10, 29, 31, '#0c0b12')
  const roll = dice(82)
  for (let r = 0; r < 14; r++) for (let c = 0; c < 2; c++) { put(13 + c * 14, 12 + r * 2, 2, 1, '#e2b765'); put(16 + c * 14, 12 + r * 2, 3 + Math.floor(roll() * 6), 1, '#a99f95') }
  put(17, 5, 17, 2, '#ffe9b0'); put(17, 4, 17, 1, '#8a642c')
  // The revolving door.
  put(72, 6, 40, 4, '#39405f'); put(72, 6, 40, 1, NIGHT.line); put(73, 10, 38, 1, '#0d0f1b')
  g.drawImage(dots(36, LOBBY - 11, (x, y) => { const e = Math.abs(x - 17.5) / 18, c = mix([34, 25, 44], [92, 74, 100], e ** 3); return [...c, 0.72] }), bx + 74, top + 11)
  for (const x of [74, 82, 101, 109]) put(x, 11, 1, LOBBY - 11, x === 74 || x === 109 ? '#59618a' : '#454c70')
  put(91, 11, 2, LOBBY - 11, '#6b74a0'); put(83, 32, 7, 1, '#c9973f'); put(94, 32, 6, 1, '#c9973f')
  // A clock without its hands, because they move, and the hooks where the keys go.
  put(122, 10, 7, 9, '#241b2c'); put(121, 11, 9, 7, '#241b2c'); put(123, 11, 5, 7, '#efe4cc'); put(122, 12, 7, 5, '#efe4cc')
  for (const [x, y] of [[125, 11], [128, 14], [125, 17], [122, 14]]) put(x, y, 1, 1, '#c4b08c')
  for (let k = 0; k < 10; k++) { put(166 + (k % 5) * 2, 9 + Math.floor(k / 5) * 5, 1, 2, k === 7 ? '#241b2c' : '#e2b765') }
  // Columns, because it's 1962.
  for (const x of [0, 60, 118, WIDE - 3]) { put(x, 0, 3, LOBBY, NIGHT.body); put(x, 0, 1, LOBBY, NIGHT.line); put(x + 2, 0, 1, LOBBY, NIGHT.deep) }
  put(3, 0, WIDE - 6, 1, '#0d0f1b')
}
// The counter goes in front of him, so it's drawn after he is.
export function counter(g, bx, top, on) {
  const put = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(bx + x, top + y, w, h) }, { x, y } = OWLDESK
  put(x, y, 44, 2, '#f1b27a'); put(x, y + 2, 44, LOBBY - y - 2, '#4a2436'); put(x, y + 2, 44, 1, '#7d3f4c')
  for (let k = 0; k < 7; k++) put(x + 3 + k * 6, y + 5, 1, LOBBY - y - 7, '#3a1b2c')
  // His lamp, his little televisions, his mug.
  put(x + 33, y - 9, 9, 3, '#138a4e'); put(x + 34, y - 10, 7, 1, '#35b873'); put(x + 34, y - 6, 7, 1, '#fff6cf'); put(x + 37, y - 5, 1, 4, '#c9973f'); put(x + 35, y - 1, 5, 1, '#c9973f')
  put(x + 2, y - 7, 9, 7, '#1d1b28'); put(x + 3, y - 6, 7, 4, on ? '#5a7f8c' : '#7fb0b8'); put(x + 4, y - 5, 2, 1, '#c8f0ea'); put(x + 7, y - 4, 2, 1, '#38505c')
  put(x + 14, y - 3, 3, 3, '#efe4cc'); put(x + 17, y - 2, 1, 1, '#efe4cc')
}

// The hands. The short one's the hours.
export function hands(g, bx, top, [hours, minutes]) {
  const whole = v => Math.sign(v) * Math.round(Math.abs(v) + 1e-9)
  g.fillStyle = '#241b2c'
  for (const [turn, long] of [[(hours + minutes / 60) / 12, 2], [minutes / 60, 3]]) for (let k = 0; k <= long; k++) {
    g.fillRect(bx + CLOCK.x + 3 + whole(Math.sin(turn * Math.PI * 2) * k), top + CLOCK.y + 3 - whole(Math.cos(turn * Math.PI * 2) * k), 1, 1)
  }
}

export function pavement(g, bx, plan, wide) {
  const y = plan.ground, roll = dice(1917), lampX = bx + 46
  const pool = (x, r) => clamp(1 - Math.abs(x - lampX - 13) / r) ** 1.5
  g.drawImage(dots(wide, STREET, (x, j) => {
    const lit = pool(x, 58), door = clamp(1 - Math.abs(x - bx - 156) / 50) ** 2 * 0.34, v = clamp(lit * 0.75 + door)
    if (j < 9) { const joint = (x - bx + 400) % 23 === 0 || j === 0 ? 0.72 : 1, grit = 1 + (roll() - 0.5) * 0.08; return mix([44, 46, 64], [226, 168, 110], v * (1 - j / 30)).map(q => q * joint * grit) }
    if (j < 11) return mix([70, 74, 98], [246, 200, 140], v * 0.8).map(q => j === 10 ? q * 0.42 : q)
    const wet = clamp(lit * (1 - (j - 11) / 22) * 0.4)
    return mix([19, 20, 30], [150, 104, 74], wet).map(q => q * (1 + (roll() - 0.5) * 0.12))
  }), 0, y)
  // The street lamp, with a bit of its own light round its head.
  const put = (x, dy, w, h, c) => { g.fillStyle = c; g.fillRect(lampX + x, y + dy, w, h) }
  g.drawImage(dots(21, 19, (i, j) => [255, 208, 140, 0.34 * clamp(1 - Math.hypot(i - 10, (j - 8) * 1.1) / 10) ** 1.6]), lampX + 3, y - 54)
  put(0, -47, 2, 51, '#2c3149'); put(0, -47, 1, 51, '#5c668f'); put(-1, 3, 4, 2, '#1c2033')
  put(0, -49, 12, 1, '#5c668f'); put(1, -48, 11, 1, '#2c3149'); put(9, -49, 8, 2, '#3a4160'); put(10, -47, 6, 1, '#fff0c0')
  // A hydrant.
  const hx = bx + 118; const q = (x, dy, w, h, c) => { g.fillStyle = c; g.fillRect(hx + x, y + dy, w, h) }
  q(1, -5, 3, 1, '#ffb27a'); q(0, -4, 5, 7, '#c8452f'); q(0, -4, 1, 7, '#f08a62'); q(-1, -2, 7, 2, '#a5341f'); q(0, 3, 5, 1, '#6f2317')
}

// The rest of the block, either side. Only a wide screen gets to see it. moon is which side of us that's on.
export function block(g, bx, plan, wide, moon) {
  const y = plan.ground, roll = dice(1911), left = bx - 4, right = bx + WIDE + 4
  const put = (x, up, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), y - up, Math.round(w), h) }
  const palm = (x, up, lean) => {
    for (let k = 0; k < up; k++) { const tx = x + lean * (k / up) ** 2, w = k < 5 ? 3 : 2; put(tx, k + 1, w, 1, k % 5 === 0 ? '#1c1d2c' : '#141522'); put(moon > 0 ? Math.round(tx) + w - 1 : tx, k + 1, 1, 1, '#23283d') }
    const tx = Math.round(x + lean), ty = y - up
    for (const [dx, dy, n] of [[-1, -0.55, 11], [1, -0.55, 11], [-1, 0.05, 12], [1, 0.05, 12], [-0.5, -1, 8], [0.6, -1, 8], [-0.8, 0.6, 9], [0.8, 0.6, 9]]) for (let k = 0; k < n; k++) { const f = k / n; g.fillStyle = k % 2 ? '#10121d' : '#23283d'; g.fillRect(Math.round(tx + dx * k), Math.round(ty + dy * k * 0.6 + f * f * 5), 2, 1 + (k % 3 === 0)) }
  }
  const shop = (x, w, up, wall, kind) => {
    put(x, up, w, up, wall); put(x - 1, up, w + 2, 4, '#2d324c'); put(x - 1, up, w + 2, 1, '#4c5577')
    const n = Math.floor(w / 26)
    if (up > 36) for (let i = 0; i < n; i++) { const wx = x + 6 + i * (w - 12) / n, on = roll() < 0.2; put(wx, up - 7, 12, 14, on ? '#c98a4a' : '#0c0f1b'); put(wx, up - 7, 12, 1, '#2f344c'); put(wx + 6, up - 7, 1, 14, '#2f344c'); if (on) put(wx + 1, up - 8, 5, 6, '#e8b06a') }
    put(x + 4, 20, w - 8, 18, kind === 'open' ? '#3d2f35' : '#0d101c'); put(x + 4, 20, w - 8, 1, '#3a405c')
    for (let i = 0; i <= n; i++) put(x + 4 + i * (w - 9) / n, 20, 1, 18, '#30354d')
    put(x + 2, 26, w - 3, 1, '#2d324c')
    for (let i = 0; i < w - 4; i += 6) { put(x + 2 + i, 25, 3, 5, '#4b2c3c'); put(x + 5 + i, 25, 3, 5, '#6d6872') }
  }
  // Going west there's the sea; going east there's more of the same.
  const seaside = [[70, 46, '#191c2c', 'shut'], [92, 34, '#1d1a28', 'open'], [58, 40, '#171a29', 'shut']], inland = [[96, 38, '#1b1a29', 'shut'], [64, 50, '#181b2b', 'shut'], [110, 32, '#1d1b27', 'open']]
  let x = left
  for (const [w, up, c, kind] of seaside) { x -= w + 10; if (x + w > -20) { palm(x + w + 4, 74 + roll() * 26, roll() * 8 - 4); shop(x, w, up, c, kind) } }
  x = right + 8
  for (const [w, up, c, kind] of inland) { if (x < wide + 20) { palm(x - 5, 70 + roll() * 30, roll() * 8 - 4); shop(x, w, up, c, kind) } x += w + 12 }
  // Wires. There are always wires.
  for (const [a, b, h] of [[-10, left - 2, 58], [right + 2, wide + 10, 60]]) for (let i = a; i < b; i++) { const t = (i - a) / (b - a), sag = Math.sin(((t * 2) % 1) * Math.PI) * 5; g.fillStyle = '#24273c'; g.fillRect(i, Math.round(y - h + sag), 1, 1) }
}

// ---- downstairs ----
// The last of it's the colour the page goes on in.
const SOIL = [[40, 30, 26], [34, 24, 21], [29, 20, 18], [24, 16, 15], [27, 19, 16]]
export function earth(g, bx, plan, wide) {
  const roll = dice(2019), rows = plan.rows, all = plan.tall
  g.drawImage(dots(wide, all, (x, y) => {
    if (y < 5) return [22, 23, 33].map(q => q * (y === 0 ? 0.8 : 1 + (roll() - 0.5) * 0.2))
    if (y < 8) return roll() < 0.5 ? [58, 56, 60] : [40, 38, 44]
    const wob = Math.sin(x / 17) * 2.4 + Math.sin(x / 7.3 + 2) * 1.2, k = clamp((y - 8 + wob) / (all - 8)) * 4.2, i = Math.min(4, Math.floor(k)), seam = k - i < 0.05 && i ? 1.28 : 1
    const r = roll(), rough = 0.05 * clamp((all - y) / 10); return SOIL[i].map(q => q * seam * (r < rough ? 1.35 : r > 1 - rough ? 0.72 : 1))
  }), 0, 0)
  const put = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h) }
  // Stones, a bone, and roots off whatever's growing upstairs.
  for (let i = 0; i < wide / 3; i++) { const x = Math.floor(roll() * wide), y = 12 + Math.floor(roll() * (all - 16)), w = 2 + Math.floor(roll() * 5); put(x, y, w, Math.ceil(w * 0.6), '#3a302e'); put(x, y, w - 1, 1, '#564944') }
  // The box the basement sits in.
  const left = bx - 5, right = bx + WIDE + 4, last = rows.at(-1)
  put(left, CRUST - CEILING - 1, right - left + 1, last.y + last.tall + SLAB - CRUST + CEILING + 2, '#34323d')
  for (let y = CRUST - CEILING; y < last.y + last.tall + SLAB; y += 7) { put(left, y, 1, 4, '#504d5b'); put(right, y, 1, 4, '#24222b') }
  for (const row of rows) {
    const y = row.y - CEILING
    g.drawImage(dots(WIDE, CEILING, (x, j) => { const r = roll(), c = j === 0 ? [86, 82, 94] : j === CEILING - 1 ? [21, 19, 27] : j > CEILING - 4 ? [47, 45, 55] : [61, 58, 69]; return c.map(q => q * (r < 0.04 ? 0.8 : r > 0.97 ? 1.18 : 1)) }), bx, y)
    for (const s of [...row.spots, ...(row.door ? [row.door] : [])]) {
      if (s.x > EDGE) { put(bx + s.x - 2, row.y, 1, row.tall, '#57535f'); put(bx + s.x - 1, row.y, 1, row.tall, '#1c1a22') }
      g.drawImage(dots(s.w, row.tall, (i, j) => { const brick = (j % 5 === 4 || (i + (Math.floor(j / 5) % 2) * 5) % 10 === 9) ? 0.7 : 1; return (j === 0 ? [8, 7, 11] : [17, 14, 18].map(q => q * brick)) }), bx + s.x, row.y)
    }
  }
  // Pipes down the outside, with a drip or two of rust.
  for (const [x, c] of [[left - 6, '#4a5a5c'], [left - 11, '#5a4038'], [right + 4, '#5a4038'], [right + 9, '#4a5a5c']]) if (x > -3 && x < wide) {
    const end = all - 13, joint = y => { put(x - 1, y, 5, 3, css(mix(rgb(c), [0, 0, 0], 0.25))); put(x - 1, y, 5, 1, css(mix(rgb(c), [255, 255, 255], 0.2))) }
    put(x, 8, 3, end - 8, c); put(x, 8, 1, end - 8, css(mix(rgb(c), [255, 255, 255], 0.22))); put(x + 2, 8, 1, end - 8, css(mix(rgb(c), [0, 0, 0], 0.45)))
    for (let y = 30; y < end; y += 47) joint(y)
    joint(end)
  }
}

// The door at the bottom.
export function storage(g, bx, row, ajar = 0) {
  const s = row.door; if (!s) return
  const x = bx + s.x + Math.round(s.w / 2) - 15 + ajar, y = row.y + 2, h = row.tall - 2, put = (i, j, w, k, c) => { g.fillStyle = c; g.fillRect(x + i, y + j, w, k) }
  put(-3, -1, 36, h + 1, '#23212b'); put(-3, -1, 36, 1, '#4a4756')
  g.drawImage(dots(30, h, (i, j) => { const c = [74, 80, 88], rivet = (i === 2 || i === 27) && j % 7 === 3; return rivet ? [122, 130, 138] : c.map(q => q * (i === 0 ? 1.3 : i === 29 ? 0.6 : j === 0 ? 1.25 : (i * 7 + j * 13) % 41 === 0 ? 0.82 : 1)) }), x, y)
  // A slot at eye height, a bar across, and a padlock the size of a sandwich.
  put(8, 7, 14, 4, '#0b0a10'); put(8, 6, 14, 1, '#2e333a')
  put(-2, 16, 34, 3, '#39404a'); put(-2, 16, 34, 1, '#79828e')
  put(12, 18, 6, 6, '#c9973f'); put(12, 18, 6, 1, '#f2cd7c'); put(13, 14, 1, 4, '#9aa3ad'); put(16, 14, 1, 4, '#9aa3ad'); put(13, 13, 4, 1, '#c4ccd4'); put(14, 20, 2, 2, '#4a3212')
}

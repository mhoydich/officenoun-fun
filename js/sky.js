// The sky over El Segundo, looking north after dark: the sea on the left, the airport ahead, the city's light on the right.
import { clamp, css, dice, dots, mix, sheet, stamp } from './paint.js'

// Where the moon is in its month, from the date. 0 is new, 0.5 is full. Good to an hour or two.
export function moonAge(date) {
  const T = (date / 86400000 + 2440587.5 - 2451545) / 36525, r = Math.PI / 180, s = d => Math.sin(d * r)
  const D = 297.8501921 + 445267.1114034 * T, M = 357.5291092 + 35999.0502909 * T, m = 134.9633964 + 477198.8675055 * T
  const turn = D + 6.289 * s(m) - 2.1 * s(M) + 1.274 * s(2 * D - m) + 0.658 * s(2 * D) + 0.214 * s(2 * m) + 0.11 * s(D)
  return ((turn / 360) % 1 + 1) % 1
}

const SEAS = [[-0.34, -0.36, 0.3], [0.1, -0.42, 0.2], [0.36, -0.24, 0.24], [-0.5, 0.08, 0.26], [0.42, 0.1, 0.16], [-0.12, 0.42, 0.18], [0.12, -0.08, 0.14]]
export function moon(age, r = 9) {
  const turn = age * 2 * Math.PI, waxing = age < 0.5, k = Math.cos(waxing ? turn : 2 * Math.PI - turn), size = r * 2 + 1, tilt = -0.38
  return dots(size, size, (i, j) => {
    const x0 = (i - r) / (r + 0.35), y0 = (j - r) / (r + 0.35), d = Math.hypot(x0, y0)
    if (d > 1) return null
    const x = x0 * Math.cos(tilt) - y0 * Math.sin(tilt), y = x0 * Math.sin(tilt) + y0 * Math.cos(tilt), edge = Math.sqrt(Math.max(0, 1 - y * y))
    const past = waxing ? x - k * edge : -x - k * edge
    let shade = 0
    for (const [a, b, q] of SEAS) shade = Math.max(shade, clamp(1.25 - Math.hypot(x0 - a, y0 - b) / q))
    const face = mix([250, 244, 224], [206, 202, 198], clamp(shade) * 0.8)
    return past > 0 ? mix(mix([120, 116, 124], face, 0.35), face, clamp(past * 5 + 0.25)) : mix([30, 33, 54], face, 0.05)
  })
}

const STOPS = [[0, [92, 56, 34]], [0.05, [80, 49, 35]], [0.13, [56, 38, 41]], [0.27, [32, 29, 48]], [0.5, [17, 20, 41]], [1, [7, 9, 22]]]
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
// up is 0 at the horizon and 1 at the top of the picture.
export function air(up, across) {
  let i = 0
  while (i < STOPS.length - 2 && up > STOPS[i + 1][0]) i++
  const [a, ca] = STOPS[i], [b, cb] = STOPS[i + 1], c = mix(ca, cb, clamp((up - a) / (b - a)))
  // The city's over to the right, so that's where the sky's dirtiest. Over the sea there's nobody to light it.
  const city = 0.5 + 0.5 * clamp(across * 1.35), clean = mix([7, 9, 22], [22, 26, 48], Math.exp(-up * 9))
  return mix(clean, c, city)
}

const ARCH = ['.....aaaaa.....', '...aa..d..aa...', '..a..ddddd..a..', '.a...DdDdD...a.', '.a....ddd....a.', 'a......d......a', 'a......d......a']
const CAB = ['..t..', '.ttt.', 'ggggg', 'ggggg', '.ttt.', '..t..', '.ttt.', '..t..', '.ttt.', '..t..', '..t..', '..t..']
const PLANE = ['..........tt', '.........tt.', '.fffffffffff', 'nfofofofoff.', '....wwww....', '......www...']

export function makeSky(far, near) {
  let W = 0, H = 0, hy = 0, wide = false, back = null, scape = null, runway = null, lamps = [], stars = [], bright = [], high = 700, moonX = 0, moonY = 0, slope = 0.2
  const g = far.getContext('2d'), n = near.getContext('2d'), [jet, j] = sheet(12, 6)
  stamp(j, 0, 0, PLANE, { f: '#4a465c', t: '#6a6480', o: '#e7c58a', w: '#35324a', n: '#77718c' })

  // horizon and tall are in dots from the top. keep is boxes of words that stars stay out of. clear is as wide as the page can be without it sliding about.
  // glide is how steeply they come in to land.
  function lay({ width, clear, height, horizon, tall, moonAt, big, keep, glide }) {
    slope = glide
    W = far.width = width; H = far.height = height; hy = horizon; wide = big
    near.width = clear; near.height = tall; [moonX, moonY] = moonAt
    back = dots(W, Math.max(1, hy), (x, y) => { const c = air((hy - y) / hy, x / W), j = (BAYER[(y & 3) * 4 + (x & 3)] / 15 - 0.5) * 2.4; return c.map(v => v + j) })
    skyline()
    const roll = dice(8), many = big ? 46 : 26
    stars = []
    for (let tries = 0; stars.length < many && tries < 900; tries++) {
      const x = Math.floor(roll() * W), y = Math.floor(roll() * Math.min(tall, hy) * 0.86), b = roll()
      if (Math.hypot(x - moonX, y - moonY) < 22 || keep.some(k => x > k[0] - 5 && x < k[2] + 5 && y > k[1] - 5 && y < k[3] + 5) || stars.some(s => Math.hypot(s.x - x, s.y - y) < 13)) continue
      if (roll() < y / hy * 0.8) continue
      stars.push({ x, y, b: 0.25 + b * b * 0.75, c: stars.length % 7 === 3 ? [255, 214, 170] : [214, 222, 255] })
    }
    for (const s of stars) star(s)
    bright = stars.filter(s => s.b > 0.5)
    n.drawImage(moon(moonAge(Date.now())), moonX - 9, moonY - 9)
    town()
    from = seen = faint = null
  }
  function star(s, k = 1) { n.clearRect(s.x, s.y, 1, 1); n.fillStyle = css(s.c, s.b * k); n.fillRect(s.x, s.y, 1, 1) }

  // Everything on the horizon that doesn't move: hills, the airport, downtown a long way off.
  function skyline() {
    const [c, k] = sheet(W, 40), roll = dice(33), y0 = 34
    const hill = x => { const t = x / W; return Math.max(0, 5.2 * Math.sin(clamp((t - 0.1) / 0.62) * Math.PI) ** 0.7 + 1.3 * Math.sin(x / 9) * clamp((t - 0.14) * 5) * clamp((0.8 - t) * 5) + 0.7 * Math.sin(x / 3.7)) }
    for (let x = 0; x < W; x++) { const h = Math.round(hill(x)); if (h > 0) { k.fillStyle = css(mix([24, 22, 36], [54, 36, 34], clamp(x / W * 1.2) * 0.6)); k.fillRect(x, y0 - h, 1, h) } if (h > 2 && roll() < 0.09) { k.fillStyle = css([255, 206, 140], 0.25 + roll() * 0.3); k.fillRect(x, y0 - 1 - Math.floor(roll() * (h - 1)), 1, 1) } }
    // Downtown.
    const dx = Math.round(W * 0.88)
    for (const [x, h] of [[-9, 4], [-7, 6], [-5, 5], [-3, 9], [-1, 7], [1, 11], [3, 8], [5, 9], [7, 5], [9, 6]]) { k.fillStyle = '#2e2430'; k.fillRect(dx + x, y0 - h, 2, h); k.fillStyle = css([255, 214, 150], 0.4); for (let j = 1; j < h; j += 2) if (roll() < 0.6) k.fillRect(dx + x + (roll() < 0.5 ? 0 : 1), y0 - j, 1, 1) }
    // The refinery's stacks.
    const rx = Math.round(W * 0.71)
    for (const [x, h] of [[0, 7], [4, 10], [6, 5], [11, 8], [15, 4]]) { k.fillStyle = '#251f2c'; k.fillRect(rx + x, y0 - h, 1, h); k.fillStyle = h > 6 ? '#e2452f' : '#ffd9a0'; k.fillRect(rx + x, y0 - h, 1, 1); k.fillStyle = css([255, 220, 160], 0.55); k.fillRect(rx + x + 1, y0 - 2, 1, 1) }
    // The airport: the arches, the tower, and a long string of lights.
    const ax = Math.round(W * (wide ? 0.2 : 0.25))
    stamp(k, ax, y0 - 7, ARCH, { a: '#a9a0b4', d: '#8b8399', D: '#ffd27a' })
    stamp(k, ax + 24, y0 - 12, CAB, { t: '#77708a', g: '#9fe0d2' })
    k.fillStyle = '#1a1722'; k.fillRect(ax - 10, y0, Math.round(W * 0.5), 1)
    scape = c
    const [r, q] = sheet(W, 2)
    for (let i = 0; i < W * 0.46; i += 3) { const k = i / 3; q.fillStyle = k % 9 === 4 ? '#5fd08a' : k % 7 === 2 ? '#6fa8ff' : k % 2 ? '#ffe3b0' : '#b98a55'; q.fillRect(ax - 8 + i, k % 4 === 1 ? 1 : 0, 1, 1) }
    runway = r
  }

  // The streetlights of the town, laid out on the ground and seen from however high up we are.
  function town() {
    const roll = dice(310), block = 190
    lamps = []
    for (let i = 0; i < (wide ? 900 : 260); i++) {
      const far = 0.02 * (0.62 / 0.02) ** roll(), z = 1 / far, spread = (W * 0.5 + 60) * z
      let x = (roll() * 2 - 1) * spread, along = z
      if (roll() < 0.6) x = Math.round(x / block) * block + 8
      else along = Math.round(z * 1.6) / 1.6
      const kind = roll(), b = 0.35 + roll() * 0.65, s = 1 / along, c = kind < 0.62 ? [255, 182, 98] : kind < 0.86 ? [255, 234, 200] : kind < 0.93 ? [255, 106, 82] : [150, 220, 210]
      lamps.push({ x, s, ink: css(c, b * clamp(0.35 + s * 7)), glow: s > 0.12 && css(c, b * 0.13) })
    }
    lamps.sort((a, b) => a.s - b.s)
  }

  function ground() {
    if (hy >= H) return
    const cx = W * 0.5, shore = high > 1 ? 2.1 : 9
    g.drawImage(dotsGround(cx, shore), 0, hy)
    for (const l of lamps) {
      const x = Math.round(cx + l.x * l.s), y = Math.round(hy + 1 + high * l.s)
      if (y >= H || x < 0 || x >= W || x < cx - W * 0.26 - (y - hy) * shore + 3) continue
      g.fillStyle = l.ink; g.fillRect(x, y, 1, 1)
      if (l.glow) { g.fillStyle = l.glow; g.fillRect(x - 1, y + 1, 3, 1); g.fillRect(x - 1, y, 1, 1); g.fillRect(x + 1, y, 1, 1) }
    }
    g.drawImage(runway, 0, hy + 1)
  }
  let turf = null, turfKey = ''
  function dotsGround(cx, shore) {
    const key = [W, H, hy, shore].join()
    if (key !== turfKey) {
      turfKey = key
      const roll = dice(77)
      turf = dots(W, H - hy, (x, y) => {
        const coast = cx - W * 0.26 - y * shore, d = clamp(y / (H - hy))
        if (x < coast) { const lap = roll() < 0.05 * (1 - d) && y > 0; return lap ? [70, 70, 92] : mix([40, 38, 54], [10, 14, 30], clamp(d * 3 + 0.12)) }
        if (x < coast + 1.5 && y > 1) return mix([84, 82, 104], [22, 24, 42], clamp(d * 3))
        return mix([27, 21, 27], [10, 11, 20], clamp(d * 2.2))
      })
    }
    return turf
  }

  // One comes in about every minute. They always land from the right.
  const EVERY = 64000
  function plane(now) {
    const t = now % EVERY, take = wide ? 47000 : 33000
    if (t > take) return null
    const end = Math.round(W * (wide ? 0.27 : 0.33)), start = W + 14, k = t / take, x = Math.round(start + (end - start - 40) * k), drop = Math.max(0, x - end)
    const y = Math.round(hy - 5 - drop * slope), flash = t % 1150, strobe = flash < 60 || (flash > 130 && flash < 190), red = t % 1400 < 120
    return { x, y, strobe, red, key: [x, y, strobe, red].join() }
  }
  // Puts back the bit of sky it was in front of.
  function behind({ x, y }) {
    const l = Math.max(0, x - 4), w = Math.min(W, x + 13) - l
    if (w > 0) for (const [picture, top] of [[back, 0], [scape, hy - 34], [turf, hy]]) {
      const t = Math.max(y - 1, top), h = Math.min(y + 6, H, top + (picture?.height || 0)) - t
      if (h > 0) g.drawImage(picture, l, t - top, w, h, l, t, w, h)
    }
  }

  // Every few seconds one of the brighter stars goes faint for a moment and comes back.
  const WAIT = 5200, WINK = 900
  let faint = null
  function twinkle(now, still) {
    const k = still || now % WAIT > WINK ? 0 : Math.round(Math.sin(now % WAIT / WINK * Math.PI) * 3)
    const s = k && bright[(Math.imul(Math.floor(now / WAIT), 0x9e3779b1) >>> 0) % bright.length] || null
    if ((s === (faint?.s || null) && k === (faint?.k || 0)) || near.getBoundingClientRect().bottom < 0) return
    if (faint) star(faint.s)
    if (s) star(s, 1 - k * 0.25)
    faint = s && { s, k }
  }

  // The whole picture's only painted again when we've gone up or down. The rest of the time it's only the plane, if there is one.
  let from = null, seen = null
  function draw(now, still) {
    const p = still ? null : plane(now)
    if (from !== high) { from = high; seen = null; g.drawImage(back, 0, 0); g.drawImage(scape, 0, hy - 34); ground() }
    if (p?.key !== seen?.key) {
      if (seen) behind(seen)
      if (p) {
        g.drawImage(jet, p.x, p.y)
        g.fillStyle = '#fffbe8'; g.fillRect(p.x - 1, p.y + 4, 2, 1); g.fillStyle = 'rgba(255,248,220,.35)'; g.fillRect(p.x - 4, p.y + 4, 3, 1)
        if (p.red) { g.fillStyle = '#ff4a36'; g.fillRect(p.x + 6, p.y + 1, 1, 1) }
        if (p.strobe) { g.fillStyle = '#ffffff'; g.fillRect(p.x + 11, p.y - 1, 1, 1) }
      }
      seen = p
    }
    twinkle(now, still)
  }
  return { lay, draw, climb: h => { high = Math.max(6, h) }, get horizon() { return hy } }
}

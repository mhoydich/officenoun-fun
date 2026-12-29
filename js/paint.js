// Colours and small drawing helpers. Everything here works in drawn pixels, never screen ones.

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export { clamp }

// A colour by how light, how strong and which hue, so floors can be neighbours on purpose.
export function lch(l, c, h) {
  const a = c * Math.cos(h * Math.PI / 180), b = c * Math.sin(h * Math.PI / 180)
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S, -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S, -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S]
    .map(v => Math.round(255 * clamp(v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)))
}

export const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
export const css = (c, alpha = 1) => `rgba(${c.map(Math.round).join(',')},${alpha})`

// Numbers that look thrown but come out the same every time.
export function dice(a) {
  return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
}
export function seedOf(text) { let h = 2166136261; for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619); return h >>> 0 }

export function sheet(w, h) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, w); c.height = Math.max(1, h)
  const g = c.getContext('2d')
  g.imageSmoothingEnabled = false
  return [c, g]
}

// Paints a picture one dot at a time. at(x, y) gives [r, g, b] or [r, g, b, alpha], or nothing for a hole.
export function dots(w, h, at) {
  const [c, g] = sheet(w, h), im = g.createImageData(w, h), d = im.data
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    const v = at(x, y)
    if (v) { d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2]; d[i + 3] = v.length > 3 ? 255 * v[3] : 255 }
  }
  g.putImageData(im, 0, 0)
  return c
}

// Draws a little picture written out as rows of letters, one letter to a dot. A space or a full stop is a hole.
export function stamp(g, x, y, rows, ink, flip = false) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      let k = i
      while (k + 1 < row.length && row[k + 1] === row[i]) k++
      const c = ink[row[i]]
      if (c) { g.fillStyle = c; g.fillRect(flip ? x + row.length - 1 - k : x + i, y + j, k - i + 1, 1) }
      i = k
    }
  })
}

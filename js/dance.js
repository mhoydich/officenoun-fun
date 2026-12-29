// What the lights do for eight seconds when every one of them's on. Time is in beats, sixteen of them and a last one.
import { clamp } from './paint.js'

const DARK = 0.13
const away = (a, b, round) => { const d = Math.abs((((a - b) % round) + round) % round); return Math.min(d, round - d) }

// How bright one window is. floor counts down from the roof, across goes from 0 to 1.
export function bright(beat, floor, place, across) {
  if (beat < 0) return 1
  // Up the building, five floors to a beat, so there's always one going past whatever you can see.
  if (beat < 4) return DARK + (1.1 - DARK) * clamp(1.35 - away(floor, -beat * 5, 5) * 0.75)
  // Along the floors, every other one the other way.
  if (beat < 8) return DARK + (1.1 - DARK) * clamp(1.3 - away(floor % 2 ? across : 1 - across, beat, 1) * 3.6)
  // Every other window, turn about.
  if (beat < 12) { const half = beat * 2; return (floor + place + Math.floor(half)) % 2 ? 1.08 - 0.25 * (half % 1) : DARK + 0.12 * (1 - half % 1) }
  // Everybody together, a bit more each time. Twice a second and no more, because some people can't look at flashing.
  if (beat < 16) return clamp(0.26 + Math.floor(beat - 12) * 0.2) * (1 - 0.4 * (beat % 1)) + 0.1
  return 1 + 0.32 * Math.exp(-(beat - 16) * 1.4)
}
// Everybody blinks together, on the first beat of every bar.
export const lids = beat => { const t = beat % 4; return beat < 0 ? 0 : t < 0.09 || (t > 0.24 && t < 0.33) ? 1 : t < 0.33 ? 2 : 0 }
// And in between they look about in time.
export const eyes = beat => [0, 2, 0, 2, 1, 1, 0, 2][Math.floor(beat * 2) % 8]
// The letters on the roof take turns.
export const letters = (beat, k, of) => beat < 0 || beat >= 12 ? (beat >= 12 && beat < 16 ? (beat * 2) % 1 < 0.5 : true) : beat < 8 ? Math.floor(beat * 4) % of !== k : (k + Math.floor(beat * 2)) % 2 === 0

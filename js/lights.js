// How a light comes on and goes off. Every kind of lamp has its own way of doing it,
// but all of them are on by the time the next picture's drawn. Nothing on this page goes on and off
// more than three times in a second, because some people can't look at flashing.
import { clamp } from './paint.js'

const ease = t => 1 - (1 - clamp(t)) ** 3
const settle = (ms, over, by) => ms < 40 ? 0.86 + ms / 40 * (over - 0.86) : over + (1 - over) * ease((ms - 40) / by)

const LAMP = 330            // how long the lamp waits after the laptop
const third = own => own > 0.7 ? 340 : own > 0.4 ? 235 : 290   // when a tube catches for good, at its own pace
const pace = own => 0.8 + own * 0.6

// ms since the switch, and a number from 0 to 1 that's this window's own.
const RISE = {
  tubes(ms, own) {
    const t = ms / pace(own)
    if (t < 55) return 0.94
    if (t < 112) return 0.1
    if (t < 150) return 0.8
    if (t < third(own)) return 0.16
    return 1 + 0.12 * (1 - ease((t - 235) / 260))
  },
  // Twice, like a message arriving.
  dome: ms => ms < 58 ? 1.08 : ms < 116 ? 0.34 : 1 + 0.16 * (1 - ease((ms - 116) / 260)),
  // Somebody turning up a dimmer.
  pendant: ms => 0.6 + 0.4 * ease(ms / 380),
  globe: ms => 0.72 + 0.34 * ease(ms / 170) - 0.06 * ease((ms - 170) / 240),
  banker: ms => settle(ms, 1.14, 300),
  bulb: ms => ms < 60 ? 0.8 + ms / 60 * 0.45 : ms < 150 ? 1.25 - (ms - 60) / 90 * 0.38 : 1 - 0.13 * (1 - ease((ms - 150) / 200)),
  fridge: ms => ms < 90 ? 0.7 + ms / 90 * 0.4 : 1 + 0.1 * (1 - ease((ms - 90) / 220)),
  // The laptop first, then the lamp.
  laptop: ms => ms < LAMP ? 0 : settle(ms - LAMP, 1.1, 240),
}
// Some people have asked their phone to keep still. Then a light just comes on.
let calm = false
export const keepStill = yes => { calm = yes }
export const rise = (kind, ms, own) => ms < 0 ? 0 : calm ? clamp(0.6 + ms / 150) : (RISE[kind] || (m => settle(m, 1.16, 240)))(ms, own)
// How long that is after the switch, before the light's on to stay.
export const steady = (kind, own) => calm ? 0 : kind === 'laptop' ? LAMP : kind === 'dome' ? 116 : kind === 'tubes' ? third(own) * pace(own) : 0
// What a laptop does to a face, before and after.
export const screen = ms => ms < 0 || calm ? 0 : clamp(0.8 + ms / 120)
// Going off, a wire takes a moment to cool, and it's redder while it does.
export const COOL = 240
export const fall = (kind, ms) => ms < 0 ? 1 : kind === 'tubes' ? (ms < 24 ? 0.5 : 0) : clamp(1 - ms / COOL) ** 1.8

// The light on thirteen has never been right. It dips, never more than about twice a second, and some minutes are worse than others.
export function unwell(now) {
  if (calm) return 1
  const slot = Math.floor(now / 460), t = now - slot * 460, h = Math.imul(slot ^ 0x5bd1e995, 0x27d4eb2f) >>> 0
  const bad = Math.sin(now / 1730) + Math.sin(now / 811 + 2) > 0.9 ? 0.8 : 0.07
  if ((h % 1000) / 1000 > bad) return 1
  const from = (h >>> 10) % 300, long = 40 + (h >>> 20) % 90
  return t > from && t < from + long ? 0.24 : t >= from + long && t < from + long + 60 ? 0.8 : 1
}
// A bulb on a wire, some time after it was knocked. In dots, from side to side.
export const swing = ms => calm ? 0 : Math.round(3.4 * Math.exp(-ms / 2600) * Math.sin(ms / 235))

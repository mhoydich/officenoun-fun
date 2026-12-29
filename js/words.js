// How the page says things: names, dates, floors and amounts. Always El Segundo time, always lower case.
import { centsOf } from './money.js'

const HERE = 'America/Los_Angeles'
const part = (date, how) => new Intl.DateTimeFormat('en-US', { timeZone: HERE, ...how }).format(date).toLowerCase().replace(/\s/g, ' ')

// The am or pm stays with its time.
export const clock = date => part(date, { hour: 'numeric', minute: '2-digit' }).replace(' ', '\u00a0')
// The hours and the minutes, for the clock in the lobby.
export const wall = date => part(date, { hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).split(':').map(Number)
export function day(date) {
  const year = { year: 'numeric' }, same = part(date, year) === part(Date.now(), year)
  return part(date, { month: 'long', day: 'numeric', ...(same ? {} : year) })
}
export const born = date => `${part(date, { weekday: 'long' })} ${part(date, { month: 'long', day: 'numeric', year: 'numeric' })}, ${clock(date)}`
export const readAt = date => `${clock(date)} on ${day(date)}`

const ONES = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
export const inWords = n => n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '')
export const many = n => n.toLocaleString('en-US')

export const cash = cents => cents < 100 ? (cents === 1 ? '1 cent' : `${cents} cents`) : '$' + many(Math.floor(cents / 100)) + '.' + String(cents % 100).padStart(2, '0')
export const sol = n => `${n >= 100 ? n.toFixed(1) : n >= 1 ? n.toFixed(2) : n >= 0.001 ? n.toFixed(4) : n.toFixed(6)} sol`
export function share(part) {
  const p = part * 100
  return p < 0.1 ? 'less than 0.1%' : p > 99.9 ? 'nearly all' : `${p.toFixed(1).replace(/\.0$/, '')}%`
}

const stop = text => /[.?!]$/.test(text) ? text : text + '.'
// What somebody's called when it's read out. The Chinese names have their meaning to be read instead.
export const spoken = who => who.say || who.name
export const floorName = f => f.floor[0] === 'B' ? `basement ${f.floor.slice(1)}, ${f.name.replace(', and storage', '')}` : f.floor === '13' ? 'floor 13, alone' : `floor ${f.floor}, ${f.name}`
// A name, or the first thing a line says, without the small word in front.
const bare = text => text.toLowerCase().replace(/^(a|an|the) /, '').replace(/[.?!]\s*$/, '')
const opening = line => line.match(/^[^.?!]*[.?!]?\s*/)[0]
// One line about somebody, like a subtitle. If the first thing it says has the name in it, that's introduction enough.
export const subtitle = who => (bare(opening(who.line)).includes(bare(who.name)) ? '' : stop(who.name) + ' ') + who.line
// The same line for underneath their name, where it doesn't need to say who they are again.
export function joke(who) {
  const first = opening(who.line), again = [who.name, who.say || who.name].some(n => bare(n) === bare(first))
  return again && first.length < who.line.length ? who.line.slice(first.length) : who.line
}
// What goes along when somebody sends a window to somebody.
export const sending = (who, url) => ({ title: `${spoken(who)}, office noun`, text: subtitle(who) + (who.note ? ' ' + stop(who.note) : ''), url })

// What goes under the caption, in three parts: what's on their desk, how much sol that is and when it was read, and
// their note. If we couldn't read it, it says nothing about it.
const HALF_A_DAY = 43200000
export function onDesk(who, held, usd) {
  const note = who.note ? stop(who.note) : ''
  if (who.kind === 'old') return ['nothing on the desk.', '', note]
  if (!held || !(usd > 0)) return ['', '', note]
  const cents = centsOf(held.sol, usd), at = Date.parse(held.read), when = Date.now() - at < HALF_A_DAY ? `at ${clock(at)}` : `on ${day(at)}`
  return [`${held.sol <= 0 ? 'nothing' : cents < 1 ? 'less than a cent' : cash(cents)} on the desk.`, held.sol <= 0 ? '' : `${sol(held.sol)} ${when}.`, note]
}

// How many windows are still dark, and where to find some of them. The second part's what you press.
export function stillDark(all, here, floor, owl) {
  const who = here < all ? (here === 1 ? "one's" : `${inWords(here)} are`) : all === 1 ? "it's" : "they're"
  return { text: `${inWords(all)} still dark.`, link: `${who} ${floor[0] === 'B' ? 'in the basement' : `on ${floor}`}${owl ? ', with the owl' : ''}.` }
}

// What's in it. Anybody can make a pool for any coin, and somebody's made OFFICENOUN a second one, so its own
// pool isn't quite all the money there is.
export const inIt = (sol, cents, pool) => sol <= 0 ? "nothing. there's no money in it." : cents < 1 ? "less than a cent. that's all the money really in it."
  : `${cash(cents)}. ${pool ? "that's the sol in its own pool. we don't count the ones other people have made." : "that's all the money really in it."}`

// How many of an old one have left the office. One of them left whole, on the day it was made.
const allGone = who => who.out >= who.made
export const wentOut = who => !who.out ? 'none of them.' : `${allGone(who) ? 'all ' : ''}${many(who.out)} of them.`
export const promise = who => `we made this coin, ${allGone(who) ? "we don't hold any" : 'we hold some'}, and it promises nothing.`

// When the money was read. The price of sol is read on its own, so when that's from another time, we say so.
// Anybody whose own clock says something else is told whose time it is.
const HOUR = 3600000
const mine = (date, timeZone) => new Intl.DateTimeFormat('en-US', { day: 'numeric', hour: 'numeric', minute: 'numeric', timeZone }).format(date)
const ours = date => mine(date) === mine(date, HERE) ? '' : ', el segundo time'
const priceFrom = (at, priced) => Math.abs(at - priced) > HOUR ? ` the price of sol is from ${readAt(priced)}.` : ''
export const read = (at, priced) => `read at ${readAt(at)}${ours(at)}.${priceFrom(at, priced)}`
export function counted(times, priced) {
  const first = Math.min(...times), last = Math.max(...times)
  return `counted at ${readAt(last)}${ours(last)}.${last - first > HOUR ? ` some of it hasn't been counted since ${readAt(first)}.` : ''}${priceFrom(last, priced)}`
}

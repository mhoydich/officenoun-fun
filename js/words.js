// How the page says things: names, dates, floors and amounts. Always El Segundo time, always lower case.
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
export const amount = (n, kind) => `${n >= 100 ? n.toFixed(1) : n >= 1 ? n.toFixed(2) : n >= 0.001 ? n.toFixed(4) : n.toFixed(6)} ${kind}`
export function share(part) {
  const p = part * 100
  return p < 0.1 ? 'less than 0.1%' : p > 99.9 ? 'nearly all' : `${p.toFixed(1).replace(/\.0$/, '')}%`
}

const stop = text => /[.?!]$/.test(text) ? text : text + '.'
// What somebody's called when it's read out. The Chinese names have their meaning to be read instead.
export const spoken = who => who.say || who.name
export const floorName = f => f.floor[0] === 'B' ? `basement ${f.floor.slice(1)}, ${f.name.replace(', and storage', '')}` : f.floor === '13' ? 'floor 13, alone' : `floor ${f.floor}, ${f.name}`
// A name, or the first thing a line says, without the small word in front or the desk behind.
const bare = text => text.toLowerCase().replace(/^(a|an|the) /, '').replace(/[.?!]\s*$/, '').replace(/ desk$/, '')
const opening = line => line.match(/^[^.?!]*[.?!]?\s*/)[0]
// One line about somebody, like a subtitle. If the first thing it says has the name in it, that's introduction enough.
export const subtitle = who => (bare(opening(who.line)).includes(bare(who.name)) ? '' : stop(who.name) + ' ') + who.line
// The same line for underneath their name, where it doesn't need to say who they are again. names is what's written above
// it. In a file that's what a Chinese name means as well.
export function joke(who, names = [who.name, who.say || who.name]) {
  const first = opening(who.line), again = names.some(n => bare(n) === bare(first))
  return again && first.length < who.line.length ? who.line.slice(first.length) : who.line
}
// What goes along when somebody sends a window to somebody.
export const sending = (who, url) => ({ title: `${spoken(who)}, office noun`, text: subtitle(who) + (who.note ? ' ' + stop(who.note) : ''), url })

// What goes under the caption, in three parts: what's on their desk, how much sol that is and when it was read, and
// their note. If we couldn't read it, it says nothing about it. OFFICENOUN's money is in its pool, and it says so.
const HALF_A_DAY = 43200000
export function onDesk(who, held) {
  const note = who.note ? stop(who.note) : ''
  if (who.kind === 'old') return ['nothing on the desk.', '', note]
  if (!held) return ['', '', note]
  const where = who.kind === 'pool' ? 'in its own pool' : 'on the desk', { much, kind, cents, read } = held, when = Date.now() - read < HALF_A_DAY ? `at ${clock(read)}` : `on ${day(read)}`
  return [`${much <= 0 ? 'nothing' : cents < 1 ? 'less than a cent' : cash(cents)} ${where}.`, much <= 0 ? '' : `${amount(much, kind)} ${when}.`, note]
}

// How many windows are still dark, and where to find some of them. The second part's what you press.
export function stillDark(all, here, floor, owl) {
  const who = here < all ? (here === 1 ? "one's" : `${inWords(here)} are`) : all === 1 ? "it's" : "they're"
  return { text: `${inWords(all)} still dark.`, link: `${who} ${floor[0] === 'B' ? 'in the basement' : `on ${floor}`}${owl ? ', with the owl' : ''}.` }
}

// What's in it. Anybody can make a pool for any coin, and somebody's made OFFICENOUN a second one, so its own
// pool isn't quite all the money there is. Nobody but the office is holding the pool of a coin that's marked as ours.
export const inIt = (who, { much, cents }) => much <= 0 ? "nothing. there's no money in it." : `${cents < 1 ? 'less than a cent' : cash(cents)}. ${
  who.kind === 'pool' ? "that's the sol in its own pool. we don't count the ones other people have made." : `that's all the money really in it${who.pool === 'ours' ? ', and the office could take it out' : ''}.`}`

// When it was last traded, and whose trade that was if we know. Some of them are ours.
export const lastTrade = ({ last, byUs }) => day(Date.parse(last)) + (typeof byUs === 'boolean' ? `. that was ${byUs ? 'us' : 'somebody else'}.` : '')

// How many of an old one have left the office. One of them left whole, on the day it was made.
const allGone = who => who.out >= who.made
export const wentOut = who => !who.out ? 'none of them.' : `${allGone(who) ? 'all ' : ''}${many(who.out)} of them.`
// Every trade pays the office a little, except when it's one of the old ones.
export const promise = who => `we made this coin, ${allGone(who) ? "we don't hold any" : 'we hold some'}, ${who.kind === 'old' ? '' : "we get a small fee when it's traded, "}and it promises nothing.`

// When the money was read. What a sol costs is read on its own, so when that's from another time, we say so. The same
// goes for eth and bnb.
// Anybody whose own clock says something else is told whose time it is.
const HOUR = 3600000
const mine = (date, timeZone) => new Intl.DateTimeFormat('en-US', { day: 'numeric', hour: 'numeric', minute: 'numeric', timeZone }).format(date)
const ours = date => mine(date) === mine(date, HERE) ? '' : ', el segundo time'
const priceFrom = (at, priced, kind) => Math.abs(at - priced) > HOUR ? ` the price of ${kind} is from ${readAt(priced)}.` : ''
export const read = (at, priced, kind) => `read at ${readAt(at)}${ours(at)}.${priceFrom(at, priced, kind)}`
// Where the ones are that aren't in the tin: OFFICENOUN with its own money, the old ones, and the ones in storage. inside
// gives what's in one of them, or nothing if it wasn't read. The last line's only there when everybody was, and when they
// really do come to as many as we say we've made.
export function andTheRest({ staff, made, storage }, inside) {
  const of = (...kinds) => staff.filter(c => kinds.includes(c.kind)), pools = of('pool'), desks = of('curve', 'desk'), old = of('old').length
  const lines = pools.filter(c => inside(c.id)).map(c => `${c.name} keeps its own money: ${cash(inside(c.id).cents)}, up in the corner office.`)
  if ([...pools, ...desks].every(c => inside(c.id)) && desks.length + pools.length + old + storage === made)
    lines.push(`${inWords(old)} old ones never had a market, and ${inWords(storage)} more are locked in storage. that's ${made === 100 ? 'the hundred' : `all ${many(made)}`}.`)
  return lines
}
// Everything that's been read, for the tin.
export function counted(desks) {
  const times = desks.map(held => held.read), prices = new Map(desks.map(held => [held.kind, held.priced]))
  const first = Math.min(...times), last = Math.max(...times)
  return `counted at ${readAt(last)}${ours(last)}.${last - first > HOUR ? ` some of it hasn't been counted since ${readAt(first)}.` : ''}${[...prices].map(([kind, priced]) => priceFrom(last, priced, kind)).join('')}`
}

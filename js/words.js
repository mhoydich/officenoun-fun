// How the page says things: names, dates, floors and amounts. Always El Segundo time, always lower case.
const HERE = 'America/Los_Angeles'
const part = (date, how) => new Intl.DateTimeFormat('en-US', { timeZone: HERE, ...how }).format(date).toLowerCase().replace(/\s/g, ' ')

// The am or pm stays with its time.
export const clock = date => part(date, { hour: 'numeric', minute: '2-digit' }).replace(' ', '\u00a0')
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
// One line about somebody, like a subtitle. If the line already starts with the name, that's introduction enough.
export function subtitle(who) {
  const bare = who.line.toLowerCase().replace(/^(a|an|the) /, ''), name = who.name.toLowerCase()
  return (bare.startsWith(name) ? '' : stop(who.name) + ' ') + who.line + (who.note ? ' ' + stop(who.note) : '')
}

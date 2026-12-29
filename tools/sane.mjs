// Whether a set of numbers makes sense. The reader asks before it writes any down, and so do the tests.

const TIME = /^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\dZ$/
const DAY = 24 * 60 * 60 * 1000

// What the money in a coin is, or nothing for the old ones, which never had any.
export const KINDS = ['sol', 'eth', 'bnb']
export const kindOf = c => c.kind === 'old' ? null : { Solana: 'sol', 'BNB Chain': 'bnb' }[c.chain] || 'eth'
// What one of each could cost, in dollars, at the very least and at the very most.
const COSTS = { sol: [1, 10000], eth: [10, 100000], bnb: [1, 100000] }
// A pump.fun curve is finished at about 85 SOL and Flap's at about 16 BNB, so more than that in a curve is a
// mistake. A pool can have any amount in it.
const most = c => c.kind === 'pool' || kindOf(c) === 'eth' ? 100000 : 100

// Gives back a list of what's wrong, empty when nothing is. With `missing`, coins that haven't been read
// yet are allowed to be left out.
export function problemsWith(now, staff, { missing = false, clock = Date.now() } = {}) {
  const wrong = [], read = staff.staff.filter(kindOf)
  const time = (what, t, none = false) => {
    if (t === null && none) return true
    const ok = typeof t === 'string' && TIME.test(t) && !Number.isNaN(Date.parse(t)) && Date.parse(t) <= clock + 10 * 60 * 1000
    if (!ok) wrong.push(`${what} is ${t}`)
    return ok
  }
  if (!now || typeof now !== 'object' || !now.coins) return ['it has no coins in it']
  time('read', now.read)
  for (const kind of KINDS) {
    const usd = now[`${kind}Usd`], when = now[`${kind}UsdRead`], [least, top] = COSTS[kind]
    // Until somebody has read what an ETH or a BNB costs there's nothing about it at all.
    if (kind !== 'sol' && usd === undefined && when === undefined) continue
    time(`${kind}UsdRead`, when)
    if (!(usd > least && usd < top)) wrong.push(`${kind === 'eth' ? 'an' : 'a'} ${kind.toUpperCase()} is ${usd} dollars`)
  }
  for (const id of Object.keys(now.coins)) if (!read.some(c => c.id === id)) wrong.push(`${id} isn't one of ours that has any money in it`)
  for (const c of read) {
    const n = now.coins[c.id], kind = kindOf(c), desk = c.kind === 'desk'
    if (!n) { if (!missing) wrong.push(`${c.id} is missing`); continue }
    if (!(Number.isFinite(n[kind]) && n[kind] >= 0 && n[kind] < most(c)) || KINDS.some(k => k !== kind && k in n)) wrong.push(`${c.id} has ${n[kind]} ${kind.toUpperCase()} in it`)
    if (!(Number.isFinite(n.others) && n.others >= 0 && n.others <= 1)) wrong.push(`${c.id} is ${n.others} somebody else's`)
    // The desks on other chains have a mark, which changes when somebody trades. When we can't find out what the
    // last trade was, they leave it out.
    if (desk && !(typeof n.mark === 'string' && n.mark)) wrong.push(`${c.id} has no mark`)
    const lost = desk && !('last' in n)
    if (!time(`${c.id} read`, n.read) || !lost && !time(`${c.id} last`, n.last, true) || !time(`${c.id} lastOther`, n.lastOther, true)) continue
    if (n.read > now.read) wrong.push(`${c.id} was read after everything was`)
    if (n.last && (n.last > n.read || Date.parse(n.last) < Date.parse(c.started) - 60000)) wrong.push(`${c.id} was last traded at ${n.last}, which can't be right`)
    // Whose the last trade was is left out unless we're certain, so if it's there it's yes or no.
    if ('byUs' in n && !(n.last && typeof n.byUs === 'boolean')) wrong.push(`${c.id} says ${n.byUs} about whether its last trade was ours`)
    if (n.lastOther && !lost && (!n.last || n.lastOther > n.last)) wrong.push(`${c.id} was traded by somebody else after its last trade`)
    if (n.lastOther && Date.parse(n.read) - Date.parse(n.lastOther) > DAY) wrong.push(`${c.id} has an old trade down as somebody else's today`)
  }
  return wrong
}

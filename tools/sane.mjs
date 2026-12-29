// Whether a set of numbers makes sense. The reader asks before it writes any down, and so do the tests.

const TIME = /^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\dZ$/
const DAY = 24 * 60 * 60 * 1000

// Gives back a list of what's wrong, empty when nothing is. With `missing`, coins that haven't been read
// yet are allowed to be left out.
export function problemsWith(now, staff, { missing = false, clock = Date.now() } = {}) {
  const wrong = [], solana = staff.staff.filter(c => c.chain === 'Solana')
  const time = (what, t, none = false) => {
    if (t === null && none) return true
    const ok = typeof t === 'string' && TIME.test(t) && !Number.isNaN(Date.parse(t)) && Date.parse(t) <= clock + 10 * 60 * 1000
    if (!ok) wrong.push(`${what} is ${t}`)
    return ok
  }
  if (!now || typeof now !== 'object' || !now.coins) return ['it has no coins in it']
  time('read', now.read); time('solUsdRead', now.solUsdRead)
  if (!(now.solUsd > 1 && now.solUsd < 10000)) wrong.push(`a SOL is ${now.solUsd} dollars`)
  for (const id of Object.keys(now.coins)) if (!solana.some(c => c.id === id)) wrong.push(`${id} isn't one of ours on Solana`)
  for (const c of solana) {
    const n = now.coins[c.id]
    if (!n) { if (!missing) wrong.push(`${c.id} is missing`); continue }
    // A pump.fun curve is finished at about 85 SOL, so more than that in a curve is a mistake.
    if (!(Number.isFinite(n.sol) && n.sol >= 0 && n.sol < (c.kind === 'pool' ? 100000 : 100))) wrong.push(`${c.id} has ${n.sol} SOL in it`)
    if (!(Number.isFinite(n.others) && n.others >= 0 && n.others <= 1)) wrong.push(`${c.id} is ${n.others} somebody else's`)
    if (!time(`${c.id} read`, n.read) || !time(`${c.id} last`, n.last, true) || !time(`${c.id} lastOther`, n.lastOther, true)) continue
    if (n.read > now.read) wrong.push(`${c.id} was read after everything was`)
    if (n.last && (n.last > n.read || Date.parse(n.last) < Date.parse(c.started) - 60000)) wrong.push(`${c.id} was last traded at ${n.last}, which can't be right`)
    if (n.lastOther && (!n.last || n.lastOther > n.last)) wrong.push(`${c.id} was traded by somebody else after its last trade`)
    if (n.lastOther && Date.parse(n.read) - Date.parse(n.lastOther) > DAY) wrong.push(`${c.id} has an old trade down as somebody else's today`)
  }
  return wrong
}

#!/usr/bin/env node
// Reads the chains and writes data/now.json: the money that's really in each coin, how much of it is
// somebody else's, and when it was last traded.
//
//   node tools/read.mjs                      brings data/now.json up to date
//   node tools/read.mjs --old some.json      starts from that file wherever it's newer than ours
//   node tools/read.mjs --dry                says what it found and writes nothing
//
// If a coin can't be read it keeps its last numbers and the time of them. If nothing can be read the
// whole file stays as it was. It never writes a zero, or a null, that means "don't know".

import { readFileSync, writeFileSync, renameSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { CLOCK, ORCA_SOL, PYTH_SOL, READERS, clockIn, placeOf, priceOfSol, reader, whatsInIt } from './chain.mjs'
import { lastTrades, whatMoved } from './trades.mjs'
import { AWAY, PLACES, everything, hex, listOf, priceOf, the, whatHappened, whatsThere, worthOpening } from './desks.mjs'
import { KINDS, problemsWith } from './sane.mjs'

// The office's own wallet on Solana. It's here so that our trades can be told from other people's.
export const OFFICE = '4MwBgQYUL6sc1ke9mUUq3xPKcMhQjheufYbHo954vReh'
const DAY = 24 * 60 * 60

const iso = seconds => new Date(seconds * 1000).toISOString().slice(0, 19) + 'Z'
const secs = text => Date.parse(text) / 1000
// Whether the last trade was ours goes next to when it was, and only if we're certain.
const whose = (last, byUs) => last && byUs !== undefined ? { byUs } : {}

// ---------------------------------------------------------------- the money

const accountsOf = c => [c.place.curve, c.place.mint, c.place.vault, c.place.ours, c.place.solVault].filter(Boolean)

function inGroups(coins, room) {
  const groups = [[]]
  let used = 0
  for (const c of coins) {
    const n = accountsOf(c).length
    if (used + n > room) { groups.push([]); used = 0 }
    groups.at(-1).push(c); used += n
  }
  return groups.filter(g => g.length)
}

async function accounts(r, wanted, now) {
  const all = [CLOCK, ...wanted], said = await r.ask('getMultipleAccounts', [all, { encoding: 'base64' }])
  const got = Object.fromEntries(all.map((a, i) => [a, said.value[i]])), at = clockIn(got)
  if (Math.abs(now - at) > 10 * 60) throw new Error(`${r.name} is ${Math.round((now - at) / 60)} minutes behind`)
  return { got, at }
}

// A coin's accounts are always asked for together, along with the chain's clock, so its numbers all
// belong to the same moment and we know which moment it was.
async function readMoney(coins, readers, now, say) {
  const money = {}
  let price = null
  for (const r of readers) {
    let misses = 0
    const ask = async wanted => { try { return await accounts(r, wanted, now) } catch (e) { misses++; say(`${r.name} didn't answer: ${e.message}`) } }
    if (!price) {
      const p = await ask([PYTH_SOL, ORCA_SOL])
      if (p) try { price = { usd: priceOfSol(p.got, p.at), at: p.at } } catch (e) { say(`no price of SOL from ${r.name}: ${e.message}`) }
    }
    for (const group of inGroups(coins.filter(c => !money[c.id]), r.most - 1)) {
      if (misses > 1) break // it's having a bad day, so leave it alone and ask the next one
      const a = await ask(group.flatMap(accountsOf))
      if (a) for (const c of group) try { money[c.id] = { ...whatsInIt(c.place, a.got), at: a.at } } catch (e) { say(`${c.id}: ${e.message}`) }
    }
    r.down = misses > 1
  }
  return { money, price }
}

// ---------------------------------------------------------------- the trades

// Whether a list of transactions goes right up to the numbers we have. The newest one that touched the
// curve's coins has to have left just as many as we counted there.
async function goesUpTo(coins, list, look) {
  for (const t of list) { const { after } = await look(t); if (after?.coins !== undefined) return after.coins === coins }
  return false
}

// The last trade by anybody, with whose it was if that's certain, and the last by somebody else, going back as
// far as `since`. The first reader goes back as far as it remembers, and the next one carries on from there if
// it has to.
//
// A server's lists can be a few seconds behind its accounts. If we believed one that's behind, we'd miss a
// trade and never look again, because next time the money would be the same. So the newest transaction should
// have left as many in the curve as we counted, which is `coins`. `fits` is whether it did. A list that
// doesn't fit is only any use when we aren't being `strict`.
async function readTrades(c, since, at, coins, strict, readers, say) {
  const found = { last: null, lastOther: null, byUs: undefined, fits: false }
  let opened = 0, before, why = new Error('nobody remembers that far back')
  const done = () => {
    say(`${c.id}: opened ${opened}, last trade ${found.last ? iso(found.last) : 'none'}, by somebody else ${found.lastOther ? iso(found.lastOther) : 'none'}`)
    return found
  }
  for (const r of readers) if (!r.down) try {
    const memory = await r.remembers(), seen = {}
    const look = t => seen[t.signature] ??= r.ask('getTransaction', [t.signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 1 }]).then(tx => {
      if (!tx) throw new Error(`${r.name} doesn't have one of its own transactions`)
      opened++
      return whatMoved(tx, c.place, OFFICE)
    })
    // Lists come a page at a time, newest first. Once we know the last trade, only today matters.
    for (let page = 0; ; page++) {
      if (page > 9) throw new Error('too much has happened to look through')
      const some = await r.ask('getSignaturesForAddress', [c.place.curve, { limit: 1000, ...(before && { before }) }])
      const back = found.last ? Math.max(since, at - DAY) : since
      const list = some.filter(t => !t.err && t.blockTime >= back && t.blockTime <= at)
      if (!before) found.fits = await goesUpTo(coins, list, look)
      if (strict && !found.fits) throw new Error(`${r.name}'s list isn't up to date yet`)
      const here = await lastTrades(list, look, at - DAY)
      if (!found.last) ({ last: found.last, byUs: found.byUs } = here)
      found.lastOther ??= here.lastOther
      const oldest = some.at(-1)
      if (found.lastOther || oldest && (oldest.blockTime < since || found.last && oldest.blockTime < at - DAY)) return done()
      before = oldest?.signature || before
      if (some.length < 1000) break
    }
    if (memory <= since) return done()
  } catch (e) { why = e; if (e.final) break }
  throw why
}

// Everybody on Solana. A coin that couldn't be read just isn't in `fresh`.
async function readSolana({ coins, readers, now, say, roll }) {
  const { money, price } = await readMoney(coins, readers, now, say)
  const fresh = {}

  // One at a time, and in a different order every time, so if we run out of time it isn't always the same
  // ones that wait.
  const line = coins.filter(c => money[c.id]).map(c => [roll(), c]).sort((a, b) => a[0] - b[0]).map(([, c]) => c)
  for (const c of line) try {
    const { sol, others, coins: left, at } = money[c.id], o = c.old
    if (o && secs(o.read) > at) throw new Error('what we have is newer')
    let last = o ? o.last : null, lastOther = o ? o.lastOther : null, byUs = o?.byUs
    // If the money and the shares are exactly what they were, to the last billionth, nobody has traded
    // it and there's nothing to look up. (Curves round every trade in their own favour, so buying and
    // selling the same coins never leaves things quite as they were.)
    if (!o || o.sol !== sol || o.others !== others) {
      // A list that still doesn't fit after an hour isn't slow. Somebody has given the curve something
      // without going through it, and that's no reason to wait.
      const strict = o && o.sol !== sol && at - secs(o.read) < 60 * 60
      const found = await readTrades(c, o ? secs(o.read) - 10 * 60 : secs(c.started) - 60, at, left, strict, readers, say)
      if (found.last && !(last && secs(last) > found.last)) { last = iso(found.last); byUs = found.byUs }
      if (found.lastOther) lastOther = iso(found.lastOther)
      // The money has changed and the list doesn't go up to that, so there may have been another one since.
      if (!found.fits && o?.sol !== sol) byUs = undefined
    }
    if (lastOther && secs(lastOther) < at - DAY) lastOther = null
    fresh[c.id] = { sol, others, last, ...whose(last, byUs), lastOther, read: iso(at) }
  } catch (e) { say(`${c.id} keeps its last numbers: ${e.message}`) }
  return { fresh, price }
}

// ---------------------------------------------------------------- the four desks on other chains

// The last trade by anybody, with whose it was if that's certain, and the last by somebody else, going back from
// the moment of the reading as far as `since`, or as far as this reader can. `whole` is whether that was all the way.
//
// The newest one has to have left things just as they are now. If it didn't, the list's behind, and believing
// it would mean missing a trade. `seen` is whether we came to that one.
async function tradesAway(c, { at, block, left }, since, r) {
  const back = Math.max(since, at - r.back), found = { last: null, lastOther: null, byUs: undefined, whole: back === since, seen: false, opened: 0 }
  const open = async (method, params) => {
    const it = await r.ask(method, params)
    if (!it) throw new Error(`${r.name} has lost something it told us about`)
    return it
  }
  const timeOf = async n => Number((await open('eth_getBlockByNumber', [hex(n), false])).timestamp)
  let to = block, early = at, pace = PLACES[c.id].pace
  // A stretch at a time, newest first. Once we know the last trade, only today matters.
  while (early > back && !(found.last && early < at - DAY)) {
    // How long a block takes is only a guess, so the first one says what time it really was.
    const from = Math.max(1, to - Math.min(r.list, Math.ceil((early - back) / pace) + 10))
    const list = await open('eth_getLogs', [{ ...listOf(c), fromBlock: hex(from), toBlock: hex(to) }])
    for (const hash of worthOpening(c, list)) {
      if (found.opened === 40) return found // that's plenty, and when in doubt they're ours
      const did = whatHappened(c, await open('eth_getTransactionReceipt', [hash]))
      found.opened++
      if (did.left && !found.seen) {
        if (did.left !== left) throw new Error(`${r.name}'s list isn't up to date yet`)
        found.seen = true
      }
      if (!did.trade || did.ours && found.last) continue
      const when = await timeOf(did.block)
      if (!found.last) { found.last = when; found.byUs = did.byUs }
      if (!did.ours) return { ...found, lastOther: when }
    }
    const began = await timeOf(from)
    pace = (early - began) / (to - from) || pace
    early = began; to = from - 1
  }
  return found
}

// One desk's reading. Everything about it comes from its own chain, so when that one's down nobody else waits
// for it. Two of them bring the price of an ETH or a BNB along.
async function readDesk(c, { old: o, readers, now, say }) {
  const { kind, price: priced } = PLACES[c.id]
  let there, price
  for (const r of readers) {
    let got, at
    try {
      got = await everything(c, r); at = Number(the('time', got))
      if (Math.abs(now - at) > 10 * 60) throw new Error(`it's ${Math.round((now - at) / 60)} minutes behind`)
    } catch (e) { say(`${r.name} didn't answer: ${e.message}`); continue }
    if (priced && !price) try { price = { usd: priceOf(c, got, at), at } } catch (e) { say(`no price of ${kind.toUpperCase()} from ${r.name}: ${e.message}`) }
    if (!there) try { there = { ...whatsThere(c, got), block: Number(the('block', got)), at } } catch (e) { say(`${c.id}: ${e.message}`) }
    if (there && (price || !priced)) break
  }
  if (!there) return { price }
  try {
    const { much, others, mark, at } = there
    if (o && secs(o.read) > at) throw new Error('what we have is newer')
    let last = o?.last, lastOther = o?.lastOther, byUs = o?.byUs
    // If the mark's just what it was nobody has traded it, however long it's been, and there's nothing to look up.
    if (o?.mark !== mark) {
      const since = o ? secs(o.read) - 60 : secs(c.started) - 60
      let found, why = new Error('nobody lists what happened')
      for (const r of readers) if (r.list && !found) try {
        const all = await tradesAway(c, there, since, r)
        if (o?.mark && all.whole && !all.seen) throw new Error(`${r.name}'s list isn't up to date yet`)
        found = all
      } catch (e) { why = e }
      // We'd rather wait and look again than say something wrong. After a whole day waiting isn't helping.
      if (!found && o && at - secs(o.read) < DAY) throw why
      if (found?.last) last = iso(found.last)
      // Somebody's been, and nobody can tell us when any more. So it says nothing about it until the next time.
      else if (!found?.whole) last = undefined
      // Whose it was only goes down if that trade's the one that left things as they are, or we've seen what did.
      byUs = found?.seen ? found.byUs : undefined
      if (found?.lastOther) lastOther = iso(found.lastOther)
      say(`${c.id}: opened ${found?.opened ?? 0}, last trade ${last || "is something we didn't see"}, by somebody else ${lastOther || 'none'}`)
    }
    if (!lastOther || secs(lastOther) < at - DAY) lastOther = null
    return { price, fresh: { [kind]: much, others, ...(last && { last }), ...whose(last, byUs), lastOther, read: iso(at), mark } }
  } catch (e) { say(`${c.id} keeps its last numbers: ${e.message}`) }
  return { price }
}

// ---------------------------------------------------------------- the whole reading

// Takes the staff list and the last numbers, and gives back the new ones. All five chains are read at once.
export async function takeReading({ staff, old, readers, away = {}, now = Date.now() / 1000, say = () => {}, roll = Math.random }) {
  const coins = staff.staff.filter(c => c.chain === 'Solana').map(c => ({ ...c, place: placeOf(c, OFFICE), old: old?.coins?.[c.id] }))
  const desks = staff.staff.filter(c => c.kind === 'desk'), fresh = {}, prices = {}
  await Promise.all([
    readSolana({ coins, readers, now, say, roll }).then(here => { Object.assign(fresh, here.fresh); prices.sol = here.price }),
    ...desks.map(async c => {
      const there = await readDesk(c, { old: old?.coins?.[c.id], readers: away[c.chain] || [], now, say })
      if (there.fresh) fresh[c.id] = there.fresh
      prices[PLACES[c.id].kind] ??= there.price
    }),
  ])

  const read = Object.keys(fresh).length, of = coins.length + desks.length
  if (!read) return { now: old, read, of }
  const kept = Object.fromEntries(staff.staff.map(c => [c.id, fresh[c.id] || old?.coins?.[c.id]]).filter(([, v]) => v))
  const newest = Math.max(...Object.values(kept).map(v => secs(v.read)))
  return { read, of, now: { ...heading(iso(newest), kind => {
    const p = prices[kind], was = old && secs(old[`${kind}UsdRead`])
    return p && !(was > p.at) ? { [`${kind}Usd`]: p.usd, [`${kind}UsdRead`]: iso(p.at) } : old
  }), coins: kept } }
}

// What stands above the coins: when it was read, and what one of each kind of money costs, always in the same order.
// The price of an ETH or a BNB is left out until somebody has read one, so a file from before we had desks there
// is as good as any other.
function heading(read, priceIn) {
  const top = { read }
  for (const kind of KINDS) for (const key of [`${kind}Usd`, `${kind}UsdRead`]) {
    const it = priceIn(kind)?.[key]
    if (kind === 'sol' || it !== undefined) top[key] = it ?? null
  }
  return top
}

// For every coin and every price, whichever of two files read it last. When that one doesn't say whose the last trade
// was and the other one does, and nobody has traded in between, it's still true, so it's kept. Every trade changes the
// money, and the mark if there is one.
export function newerOf(a, b) {
  if (!a || !b) return a || b
  const coins = { ...a.coins }
  for (const [id, v] of Object.entries(b.coins)) {
    const [late, early = {}] = !coins[id] || v.read > coins[id].read ? [v, coins[id]] : [coins[id], v]
    const quiet = [...KINDS, 'last', 'mark'].every(key => late[key] === early[key])
    coins[id] = quiet && 'byUs' in early ? { ...early, ...late } : late
  }
  return { ...heading(b.read > a.read ? b.read : a.read, kind => (b[`${kind}UsdRead`] || '') > (a[`${kind}UsdRead`] || '') ? b : a), coins }
}

// One coin to a line, so people can read it too.
export const written = now => `{
${Object.entries(heading(now.read, () => now)).map(([key, v]) => `  ${JSON.stringify(key)}: ${JSON.stringify(v)},`).join('\n')}
  "coins": {
${Object.entries(now.coins).map(([id, v]) => `    ${JSON.stringify(id)}: ${JSON.stringify(v)}`).join(',\n')}
  }
}
`

// The tests give it another folder and pretend readers. Nobody else needs to.
export async function main(args, { root = new URL('../', import.meta.url), begun = Date.now(), clock = begun,
  readers = READERS.map(r => reader(r, { stop: begun + 45000 })),
  away = Object.fromEntries(Object.entries(AWAY).map(([chain, list]) => [chain, list.map(r => reader(r, { stop: begun + 45000 }))])),
  say = console.log } = {}) {
  const path = fileURLToPath(new URL('data/now.json', root)), dry = args.includes('--dry')
  const staff = JSON.parse(readFileSync(new URL('data/staff.json', root), 'utf8'))
  const open = file => {
    try {
      const now = JSON.parse(readFileSync(file, 'utf8'))
      for (const id in now.coins) if (!staff.staff.some(c => c.id === id)) delete now.coins[id] // somebody who has left
      const wrong = problemsWith(now, staff, { missing: true, clock })
      if (wrong.length) throw new Error(wrong[0])
      return now
    } catch (e) { say(`not using ${file}: ${e.message}`); return null }
  }
  const save = now => { if (!dry) { writeFileSync(path + '.new', written(now)); renameSync(path + '.new', path) } }

  // What we have to fall back on goes in place first, so it's there whatever happens next.
  const ours = open(path), old = newerOf(ours, args.includes('--old') ? open(args[args.indexOf('--old') + 1]) : null)
  if (old && (!ours || written(old) !== written(ours))) save(old)

  const { now, read, of } = await takeReading({ staff, old, readers, away, now: clock / 1000, say })
  const asked = [...readers, ...Object.values(away).flat()].filter(r => r.asked).map(r => `${r.asked} to ${r.name}`)
  say(`read ${read} of ${of} in ${((Date.now() - begun) / 1000).toFixed(1)} seconds. questions asked: ${asked.join(', ')}`)
  const wrong = now ? problemsWith(now, staff, { missing: true, clock }) : ['there are no numbers at all']
  if (wrong.length) { say(`not writing that down: ${wrong.join('; ')}`); return 1 }
  if (read) save(now)
  return read ? 0 : 1
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv.slice(2))

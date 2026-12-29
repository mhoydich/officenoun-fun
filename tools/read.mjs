#!/usr/bin/env node
// Reads the chain and writes data/now.json: the money that's really in each coin, how much of it is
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
import { problemsWith } from './sane.mjs'

// The office's own wallet. It's here so that our trades can be told from other people's.
export const OFFICE = '4MwBgQYUL6sc1ke9mUUq3xPKcMhQjheufYbHo954vReh'
const DAY = 24 * 60 * 60

const iso = seconds => new Date(seconds * 1000).toISOString().slice(0, 19) + 'Z'
const secs = text => Date.parse(text) / 1000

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
    if (!price) try { const { got, at } = await accounts(r, [PYTH_SOL, ORCA_SOL], now); price = { usd: priceOfSol(got, at), at } } catch (e) { say(`no price of SOL from ${r.name}: ${e.message}`) }
    for (const group of inGroups(coins.filter(c => !money[c.id]), r.most - 1)) {
      if (misses >= 4) break // it's having a bad day, so leave it alone
      try {
        const { got, at } = await accounts(r, group.flatMap(accountsOf), now)
        for (const c of group) try { money[c.id] = { ...whatsInIt(c.place, got), at } } catch (e) { say(`${c.id}: ${e.message}`) }
      } catch (e) { misses++; say(`${group.map(c => c.id).join(' and ')} not read by ${r.name}: ${e.message}`) }
    }
  }
  return { money, price }
}

// ---------------------------------------------------------------- the trades

// The last trade by anybody and the last by somebody else, going back as far as `since`. The first
// reader goes back as far as it remembers, and the next one carries on from there if it has to.
async function readTrades(c, since, at, readers, say) {
  const found = { last: null, lastOther: null }
  let opened = 0, before, why = new Error('nobody remembers that far back')
  const done = () => {
    say(`${c.id}: opened ${opened}, last trade ${found.last ? iso(found.last) : 'none'}, by somebody else ${found.lastOther ? iso(found.lastOther) : 'none'}`)
    return found
  }
  for (const r of readers) try {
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
      const here = await lastTrades(some.filter(t => !t.err && t.blockTime >= back && t.blockTime <= at), look, at - DAY)
      found.last ??= here.last; found.lastOther ??= here.lastOther
      const oldest = some.at(-1)
      if (found.lastOther || oldest && (oldest.blockTime < since || found.last && oldest.blockTime < at - DAY)) return done()
      before = oldest?.signature || before
      if (some.length < 1000) break
    }
    if (memory <= since) return done()
  } catch (e) { why = e; if (e.final) break }
  throw why
}

// ---------------------------------------------------------------- the whole reading

// Takes the staff list and the last numbers, and gives back the new ones.
export async function takeReading({ staff, old, readers, now = Date.now() / 1000, say = () => {} }) {
  const coins = staff.staff.filter(c => c.chain === 'Solana').map(c => ({ ...c, place: placeOf(c, OFFICE), old: old?.coins?.[c.id] }))
  const { money, price } = await readMoney(coins, readers, now, say)
  const fresh = {}

  // One at a time, and the ones that have waited longest go first, so if we run out of time it's a
  // different coin that waits each time.
  const line = coins.filter(c => money[c.id]).sort((a, b) => (a.old ? secs(a.old.read) : 0) - (b.old ? secs(b.old.read) : 0))
  for (const c of line) try {
    const { sol, others, at } = money[c.id], o = c.old
    if (o && secs(o.read) > at) throw new Error('what we have is newer')
    let last = o ? o.last : null, lastOther = o ? o.lastOther : null
    // If the money and the shares are exactly what they were, to the last billionth, nobody has traded
    // it and there's nothing to look up. (Curves round every trade in their own favour, so buying and
    // selling the same coins never leaves things quite as they were.)
    if (!o || o.sol !== sol || o.others !== others) {
      const found = await readTrades(c, o ? secs(o.read) - 10 * 60 : secs(c.started) - 60, at, readers, say)
      if (found.last && !(last && secs(last) > found.last)) last = iso(found.last)
      if (found.lastOther) lastOther = iso(found.lastOther)
    }
    if (lastOther && secs(lastOther) < at - DAY) lastOther = null
    fresh[c.id] = { sol, others, last, lastOther, read: iso(at) }
  } catch (e) { say(`${c.id} keeps its last numbers: ${e.message}`) }

  const read = Object.keys(fresh).length
  if (!read) return { now: old, read, of: coins.length }
  const kept = Object.fromEntries(coins.map(c => [c.id, fresh[c.id] || c.old]).filter(([, v]) => v))
  const newest = Math.max(...Object.values(kept).map(v => secs(v.read)))
  const p = price && !(old && secs(old.solUsdRead) > price.at) ? { solUsd: price.usd, solUsdRead: iso(price.at) }
    : { solUsd: old?.solUsd ?? null, solUsdRead: old?.solUsdRead ?? null }
  return { read, of: coins.length, now: { read: iso(newest), ...p, coins: kept } }
}

// For every coin, whichever of two files read it last.
export function newerOf(a, b) {
  if (!a || !b) return a || b
  const coins = { ...a.coins }
  for (const [id, v] of Object.entries(b.coins)) if (!coins[id] || v.read > coins[id].read) coins[id] = v
  const p = b.solUsdRead > a.solUsdRead ? b : a
  return { read: b.read > a.read ? b.read : a.read, solUsd: p.solUsd, solUsdRead: p.solUsdRead, coins }
}

// One coin to a line, so people can read it too.
export const written = now => `{
  "read": ${JSON.stringify(now.read)},
  "solUsd": ${JSON.stringify(now.solUsd)},
  "solUsdRead": ${JSON.stringify(now.solUsdRead)},
  "coins": {
${Object.entries(now.coins).map(([id, v]) => `    ${JSON.stringify(id)}: ${JSON.stringify(v)}`).join(',\n')}
  }
}
`

// The tests give it another folder and pretend readers. Nobody else needs to.
export async function main(args, { root = new URL('../', import.meta.url), begun = Date.now(), clock = begun,
  readers = READERS.map(r => reader(r, { stop: begun + 45000 })), say = console.log } = {}) {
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

  const { now, read, of } = await takeReading({ staff, old, readers, now: clock / 1000, say })
  say(`read ${read} of ${of} in ${((Date.now() - begun) / 1000).toFixed(1)} seconds, with ${readers.map(r => `${r.asked} questions to ${r.name}`).join(' and ')}`)
  const wrong = now ? problemsWith(now, staff, { missing: true, clock }) : ['there are no numbers at all']
  if (wrong.length) { say(`not writing that down: ${wrong.join('; ')}`); return 1 }
  if (read) save(now)
  return read ? 0 : 1
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv.slice(2))

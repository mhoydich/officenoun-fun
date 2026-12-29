// Was it a trade, whose was it, and which was the last one? tools/trades.mjs says how we decide.

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { lastTrades, whatMoved } from '../tools/trades.mjs'
import { dice } from './pretend.mjs'

// These really happened. They're cut down to the parts we look at, and every address is swapped for a
// plain word. `says` is what the exchange wrote down about each one at the time, which our rule never
// sees, so this is two separate answers to the same question.
const saved = JSON.parse(readFileSync(new URL('saved/trades.json', import.meta.url), 'utf8'))

for (const { what, says, place, tx } of saved) test(`for real: ${what}`, () => {
  const { trade } = whatMoved(tx, place, 'office')
  if (!says) return assert.equal(trade, null)
  assert.equal(trade.kind, says.kind)
  assert.equal(trade.ours, says.ours); assert.equal(trade.byUs, says.ours)
  assert.equal(trade.at, tx.blockTime)
  assert.ok(Math.abs(trade.coins - says.coins) < 0.000002, `${trade.coins} coins, and the exchange says ${says.coins}`)
})

// The rest are made up. Each account has what it held before and after.
const PUMP = { type: 'pump', mint: 'coin', curve: 'curve', vault: "curve's coins", solVault: null }
const POOL = { type: 'pumpswap', mint: 'coin', curve: 'curve', vault: "curve's coins", solVault: "curve's money" }
const OWNERS = { "curve's coins": 'curve', "curve's money": 'curve', "office's coins": 'office' }

function made({ signer = 'somebody', money = [50, 50], place = PUMP, err = null, ...accounts }) {
  const held = { ...accounts, ...(place === POOL && { "curve's money": money }) }, names = [signer, 'curve', ...Object.keys(held)]
  const list = side => Object.entries(held).filter(([, h]) => h[side] !== undefined).map(([name, h]) => ({
    accountIndex: names.indexOf(name), mint: name === "curve's money" ? 'SOL' : 'coin', owner: OWNERS[name] || name, uiTokenAmount: { amount: String(h[side]) },
  }))
  return {
    blockTime: 1000, transaction: { message: { accountKeys: names.map((pubkey, i) => ({ pubkey, signer: i === 0 })) } },
    meta: { err, preBalances: [9, money[0]], postBalances: [9, money[1]], preTokenBalances: list(0), postTokenBalances: list(1) },
  }
}
const judge = o => whatMoved(made(o), o.place || PUMP, 'office').trade

const NOT_TRADES = {
  'giving some to a friend': { a: [50, 0], b: [0, 50] },
  'giving some back to the curve': { "curve's coins": [100, 150], a: [50, 0] },
  'burning some': { a: [50, 0] },
  'burning some while the fees are collected': { "curve's coins": [100, 100], a: [50, 0], money: [50, 40] },
  'collecting the fees': { "curve's coins": [100, 100], money: [50, 40] },
  'sending the curve money for nothing': { "curve's coins": [100, 100], money: [50, 60] },
  'putting coins and money into a pool': { place: POOL, "curve's coins": [100, 150], a: [50, 0], money: [50, 75] },
  'taking coins and money out of a pool': { place: POOL, "curve's coins": [150, 100], a: [0, 50], money: [75, 50] },
  'making a coin and not buying any': { "curve's coins": [undefined, 1000], money: [0, 2] },
  'buying some and selling the same ones in one go': { "curve's coins": [100, 100], a: [0, 0], money: [50, 51] },
  'a buy that failed': { "curve's coins": [100, 60], a: [0, 40], money: [50, 90], err: { InstructionError: [3, 'Custom'] } },
}
for (const [what, o] of Object.entries(NOT_TRADES)) test(`not a trade: ${what}`, () => assert.equal(judge(o), null))

test('a buy and a sale are what they look like', () => {
  assert.equal(judge({ "curve's coins": [100, 60], a: [undefined, 40], money: [50, 90] }).kind, 'buy')
  assert.equal(judge({ "curve's coins": [60, 100], a: [40, undefined], money: [90, 50] }).kind, 'sale')
  assert.equal(judge({ place: POOL, "curve's coins": [100, 60], a: [0, 40], money: [50, 90] }).kind, 'buy')
})

test("it's ours if the office signed it, or if they were the office's coins", () => {
  const buy = { "curve's coins": [100, 60], money: [50, 90] }, sale = { "curve's coins": [60, 100], money: [90, 50] }
  assert.equal(judge({ ...buy, a: [0, 40] }).ours, false)
  assert.equal(judge({ ...buy, a: [0, 40], signer: 'office' }).ours, true)
  assert.equal(judge({ ...buy, "office's coins": [0, 40] }).ours, true)
  assert.equal(judge({ ...sale, "office's coins": [40, 0] }).ours, true)
  // Somebody else's sale is still theirs when the office only holds some of the same coin.
  assert.equal(judge({ ...sale, a: [40, 0], "office's coins": [7, 7] }).ours, false)
})

test('"that was us" is only for when we are certain', () => {
  const buy = { "curve's coins": [100, 60], money: [50, 90] }, sale = { "curve's coins": [60, 100], money: [90, 50] }, says = o => { const { ours, byUs } = judge(o); return [ours, byUs] }
  // The office signed it, whoever the coins were for.
  assert.deepEqual(says({ ...buy, "office's coins": [0, 40], signer: 'office' }), [true, true])
  assert.deepEqual(says({ ...buy, a: [0, 40], signer: 'office' }), [true, true])
  // The office's own coins were sold, whoever took them there.
  assert.deepEqual(says({ ...sale, "office's coins": [40, 0] }), [true, true])
  // It has nothing to do with the office, even if the office has some too.
  assert.deepEqual(says({ ...buy, a: [0, 40] }), [false, false])
  assert.deepEqual(says({ ...sale, a: [40, 0], "office's coins": [7, 7] }), [false, false])
  // Somebody bought us some. Some of them were ours and some weren't. Ours went the other way. Nobody can say.
  assert.deepEqual(says({ ...buy, "office's coins": [0, 40] }), [true, undefined])
  assert.deepEqual(says({ ...buy, a: [0, 30], "office's coins": [0, 10] }), [true, undefined])
  assert.deepEqual(says({ ...sale, a: [30, 0], "office's coins": [10, 0] }), [true, undefined])
  assert.deepEqual(says({ ...sale, a: [45, 0], "office's coins": [2, 7] }), [false, undefined])
})

// Made-up histories, to see that the quick way of finding the last trade finds the same one as opening
// every transaction would.
function history(random, size) {
  const list = []
  let sol = 1000, coins = 1000000
  // Now and then nobody can be certain whose it was.
  const somebodys = n => { const ours = random() < 0.6; return { ours, byUs: n % 5 ? ours : undefined } }
  for (let i = 0; i < size; i++) {
    const before = { sol, coins }, dice = random(), t = { blockTime: 100000 + i * 100, signature: String(i) }
    let trade = null, touched = true
    if (dice < 0.03) { const n = 1 + Math.floor(random() * 50); sol += n; coins -= n * 7; trade = { at: t.blockTime, ...somebodys(n) } }
    else if (dice < 0.05 && sol > 60) { const n = 1 + Math.floor(random() * 50); sol -= n; coins += n * 7; trade = { at: t.blockTime, ...somebodys(n) } }
    else if (dice < 0.07) sol += 1 // money with no coins, like fees
    else if (dice < 0.2) touched = false
    list.unshift({ ...t, moved: touched ? { before, after: { sol, coins }, trade } : { before: null, after: null, trade: null } })
  }
  return list
}

test('the quick way finds the same trade as the slow way', async () => {
  let length = 0
  for (let seed = 1; seed <= 400; seed++) {
    const random = dice(seed), list = history(random, 1 + Math.floor(random() * 300)), dayAgo = 100000 + Math.floor(random() * 30000)
    const trades = list.map(t => t.moved.trade).filter(Boolean)
    const last = trades[0]?.at ?? null, lastOther = trades.find(t => !t.ours && t.at >= dayAgo)?.at ?? null
    const found = await lastTrades(list, async t => t.moved, dayAgo)
    assert.deepEqual([found.last, found.lastOther, found.byUs], [last, lastOther, trades[0]?.byUs], `history number ${seed}`)
    length += list.length
  }
  assert.ok(length > 40000, 'the histories are too short to prove anything')
})

test('a pool that robots touch all day takes a few looks and not thousands', async () => {
  const then = { sol: 1, coins: 9 }, since = { sol: 5, coins: 5 }
  const list = Array.from({ length: 5000 }, (_, i) => {
    const same = i < 4321 ? since : then
    return { blockTime: 9000 - i, moved: { before: same, after: same, trade: null } }
  })
  list[4321].moved = { before: then, after: since, trade: { at: list[4321].blockTime, ours: false } }
  let looks = 0
  const { last } = await lastTrades(list, async t => (looks++, t.moved), 0)
  assert.equal(last, list[4321].blockTime)
  assert.ok(looks < 60, `it took ${looks} looks`)
})

// The four desks on other chains. Are we looking in the right place, do we read what's there correctly, and
// whatever goes wrong, does a desk come out with all of its new numbers or all of its old ones?

import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { AWAY, CALLED, PLACES, WALLETS, bundled, priceOf, questions, unbundled, whatHappened, whatsThere, words } from '../tools/desks.mjs'
import { newerOf, takeReading, written } from '../tools/read.mjs'
import { problemsWith } from '../tools/sane.mjs'
import { keccak } from './addresses.mjs'
import { DAY, HOUR, dice, iso } from './pretend.mjs'
import { Away, OURS, SOMEBODY, desks, real } from './pretend-desks.mjs'

const IDS = desks.staff.map(c => c.id), POOLS = IDS.filter(id => PLACES[id].pool), BNB = 'OFFICEDESK-BNB', ETHEREUM = 'OFFICEDESK-ETHEREUM', ROBINHOOD = 'OFFICEDESK-ROBINHOOD', BASE = 'OFFICEDESK-BASE'
const desk = id => desks.staff.find(c => c.id === id)
const bytes = (...list) => Buffer.from(list.map(([n, size = 32]) => BigInt.asUintN(size * 8, BigInt(n)).toString(16).padStart(size * 2, '0')).join(''), 'hex')
const answers = id => Object.fromEntries(Object.keys(questions(desk(id))).map((name, i) => [name, unbundled(real.now[id].said)[i]]))
const pieces = n => BigInt(Math.round(n * 1e9)) * 10n ** 9n

// ---------------------------------------------------------------- the right place

test('everything we ask for goes by its right name', () => {
  assert.equal(keccak(''), 'c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470')
  assert.equal(keccak('a'.repeat(200)), '96ea54061def936c4be90b518992fdc6f12f535068a256229aca54267b4d084d')
  for (const [name, code] of Object.entries(CALLED)) { assert.match(code, /^([0-9a-f]{8}|[0-9a-f]{64})$/); assert.ok(keccak(name).startsWith(code), name) }
})

for (const id of POOLS) test(`${id} is where we think: a pool of plain ETH and this coin, with one pot in it`, () => {
  const { pool, shelf, pot, from, to } = PLACES[id], { fee, spacing, hooks, owner, salt } = real.now[id].born
  // A pool goes by the hash of the two things that are in it, with the plain money first, and how it's set up.
  assert.equal('0x' + keccak(bytes([0], [desk(id).address], [fee], [spacing], [hooks])), pool)
  assert.equal('0x' + keccak(bytes([pool], [6])), shelf)
  assert.equal('0x' + keccak(bytes(['0x' + keccak(bytes([owner, 20], [from, 3], [to, 3], [salt]))], [BigInt(shelf) + 6n])), pot)
  assert.ok(from < to && from % spacing === 0 && to % spacing === 0)
})

test('nothing we ask needs a key, and nobody is asked for more than they give', () => {
  assert.deepEqual(Object.keys(AWAY).sort(), desks.staff.map(c => c.chain).sort())
  for (const r of Object.values(AWAY).flat()) { assert.match(r.url, /^https:\/\/[\w.-]+$/); assert.ok(r.pause >= 100); assert.equal(!r.list, !r.back) }
  for (const list of Object.values(AWAY)) assert.ok(list[0].list, 'the first one has to be one that lists what happened')
})

// ---------------------------------------------------------------- what's there

for (const id of IDS) {
  test(`${id} has in it what it should`, () => {
    const { asked, said, says } = real.now[id], got = answers(id)
    // The question's the very one that was asked, so the answer belongs to it.
    assert.equal(createHash('sha256').update(bundled(Object.values(questions(desk(id))))).digest('hex'), asked)
    assert.ok(unbundled(said).every(Boolean))
    const { much, others, mark, left } = whatsThere(desk(id), got)
    assert.equal(much, Math.round(Number(says.exactly) / 1e9) / 1e9)
    assert.deepEqual({ others, mark, left }, { others: says.others, mark: says.mark, left: says.left })
    assert.deepEqual([Number(got.time[0]), Number(got.block[0])], [says.at, says.block])
  })

  test(`${id} is left alone when something's off`, () => {
    const here = Object.keys(questions(desk(id))).filter(name => !['time', 'block', 'feed', 'market'].includes(name))
    for (const name of here) for (const gone of [null, undefined, []]) assert.throws(() => whatsThere(desk(id), { ...answers(id), [name]: gone }), /nothing was said/, name)
    assert.throws(() => whatsThere(desk(id), { ...answers(id), supply: [0n] }))
    assert.throws(() => whatsThere(desk(id), { ...answers(id), kept: [2n * 10n ** 27n] }), /don't add up/)
    // Somebody who answers nought to everything doesn't know. That mustn't look like a desk with nothing on it.
    const nought = Array(12).fill(0n), all = names => Object.fromEntries(names.map(name => [name, nought]))
    assert.throws(() => whatsThere(desk(id), all(here)))
    assert.throws(() => whatsThere(desk(id), { ...answers(id), ...all(PLACES[id].pool ? ['price', 'live', 'pot'] : ['curve']) }), /no pool there|left its curve/)
  })

  test(`${id}: crumbs aren't somebody, and one whole coin is`, () => {
    const others = missing => { const got = answers(id); return whatsThere(desk(id), { ...got, kept: [got.kept[0] - missing] }).others }
    assert.equal(others(3380n), 0); assert.equal(others(pieces(1)), 1e-9); assert.equal(others(pieces(1000000)), 0.001)
  })
}

test("money in the pool that isn't in our pot means we don't know", () => {
  for (const id of POOLS) for (const change of [live => live + 1n, live => live - 1n, live => live * 2n, () => 0n]) {
    const got = answers(id)
    assert.throws(() => whatsThere(desk(id), { ...got, live: [change(got.live[0])] }), /isn't only our pot/)
  }
})

test('a pot with nothing in it has nothing in it', () => {
  for (const id of POOLS) assert.deepEqual(whatsThere(desk(id), { ...answers(id), live: [0n], pot: [0n] }).much, 0)
})

// Done by hand, or at least a long way round, with four hundred bits: how many ETH there are between two ticks.
const root = tick => {
  const one = 1n << 400n, square = n => { let x = 1n << BigInt(n.toString(2).length + 1 >> 1); for (;;) { const y = (x + n / x) >> 1n; if (y >= x) return x; x = y } }
  let r = one, by = square(10001n * one / 10000n * one)
  for (let t = BigInt(Math.abs(tick)); t; t >>= 1n) { if (t & 1n) r = r * by / one; by = by * by / one }
  return (tick < 0 ? one * one / r : r) >> 304n
}
const between = (pot, low, high) => ((pot << 96n) * (root(high) - root(low))) / root(high) / root(low)

test('the price goes somewhere the pot does not cover', () => {
  const at = (id, tick, live = 0n) => { const got = answers(id); return whatsThere(desk(id), { ...got, price: [root(tick) | BigInt.asUintN(24, BigInt(tick)) << 160n], live: [live] }).much }
  for (const id of POOLS) {
    const { from, to } = PLACES[id], pot = answers(id).pot[0]
    // Everybody has sold, so all of it's coins again. That's true from the last tick up.
    assert.equal(at(id, to), 0); assert.equal(at(id, to + 1), 0); assert.equal(at(id, to + 5000), 0)
    assert.throws(() => at(id, to + 1, pot), /isn't only our pot/)
    assert.throws(() => at(id, to - 1, 0n), /isn't only our pot/)
    // One tick down from there it's working again, and has this much in it.
    assert.ok(Math.abs(at(id, to - 1, pot) - Number(between(pot, to - 1, to)) / 1e18) < 1e-9)
    assert.ok(Math.abs(at(id, to - 40000, pot) / (Number(between(pot, to - 40000, to)) / 1e18) - 1) < 1e-9, `${id} ${from}`)
  }
  // Somebody has bought every coin in the pot on Ethereum, so all of it's ETH, and it stays that much however far it goes.
  const all = Number(between(answers(ETHEREUM).pot[0], 120000, 195600)) / 1e18
  assert.ok(all > 140 && all < 141)
  for (const tick of [119999, 100000, 0]) assert.ok(Math.abs(at(ETHEREUM, tick) - all) < 2e-9 * all, String(tick))
})

test("a coin that has left flap's curve says so", () => {
  const got = answers(BNB)
  for (const status of [0n, 2n, 3n, 4n]) assert.throws(() => whatsThere(desk(BNB), { ...got, curve: got.curve.with(0, status) }), /left its curve/)
  assert.throws(() => whatsThere(desk(BNB), { ...got, curve: got.curve.with(9, 5n) }), /isn't sold for bnb/)
})

test('the price of an ETH and a BNB', () => {
  for (const id of [ETHEREUM, BNB]) {
    const got = answers(id), { at, chainlink } = real.now[id].says, { every } = PLACES[id].price, change = (name, n, by) => ({ ...got, [name]: got[name].with(n, BigInt(Math.round(Number(got[name][n]) * by))) })
    assert.equal(priceOf(desk(id), got, at), Math.round(chainlink * 100) / 100)
    assert.equal(priceOf(desk(id), change('feed', 1, 1.02), at), Math.round(chainlink * 102) / 100)
    for (const off of [1.04, 0.96, 0, 1000]) assert.throws(() => priceOf(desk(id), change('feed', 1, off), at), /don't agree/)
    assert.throws(() => priceOf(desk(id), change('market', 0, 0), at), /don't agree/)
    // It's allowed to be as late as it said it might be, and a quarter of an hour more.
    const written = Number(got.feed[3])
    assert.ok(priceOf(desk(id), got, written + every + 14 * 60)); assert.throws(() => priceOf(desk(id), got, written + every + 16 * 60), /minutes old/)
    for (const name of ['feed', 'market']) assert.throws(() => priceOf(desk(id), { ...got, [name]: null }, at), /nothing was said/)
  }
  assert.deepEqual([PLACES[ETHEREUM].price.every, PLACES[BNB].price.every], [3600, 27])
})

// ---------------------------------------------------------------- what counts as a trade

for (const { what, id, address, whose, receipt } of real.happened) test(`for real: ${what}`, () => {
  const { trade, ours, byUs, block } = whatHappened({ ...desk(id), ...(address && { address }) }, receipt)
  assert.equal(trade, !!whose); assert.equal(block, Number(receipt.blockNumber))
  if (whose) assert.deepEqual([ours, byUs], [whose === 'ours', whose === 'ours'])
})

test("nine tenths of flap's tax is ours, like it says in that file", () => {
  // There had only been one trade. A hundredth of what was paid is the tax, and this is what had come to us out of
  // it. They don't round quite the way we do, so one of the smallest pieces is neither here nor there.
  const { receipt } = real.happened.find(h => h.id === BNB), bought = receipt.logs.find(l => l.topics[0].endsWith(CALLED['TokenBought(uint256,address,address,uint256,uint256,uint256,uint256)']))
  const tax = words(bought.data)[4] / 100n, got = answers(BNB), ours = got['tax paid'][0] + got['tax waiting'][0]
  assert.ok([0n, 1n].includes(ours - (tax - tax / 10n)), String(ours))
})

test("not trades: a present, buying and selling the same ones in one go, and somebody else's coin", () => {
  for (const id of IDS) {
    const a = new Away(desk(id))
    a.give(pieces(5), OURS, SOMEBODY).give(pieces(2), SOMEBODY, PLACES[id].keeper)
    for (const { receipt } of a.happened) assert.equal(whatHappened(a.c, receipt).trade, false)
    const got = a.buy(pieces(0.01)); a.sell(got)
    const [one, two] = a.happened.slice(-2).map(h => h.receipt)
    assert.equal(whatHappened(a.c, one).trade, true); assert.equal(whatHappened(a.c, two).trade, true)
    assert.equal(whatHappened(a.c, { ...one, logs: [...one.logs, ...two.logs] }).trade, false)
    // The same contract has everybody else's pools and curves in it too.
    const other = PLACES[id].pool ? one.logs.map(l => l.topics[1] === PLACES[id].pool ? { ...l, topics: l.topics.with(1, '0x' + '7'.repeat(64)) } : l)
      : one.logs.map(l => ({ ...l, data: l.data.replaceAll(a.c.address.slice(2).toLowerCase(), '7'.repeat(40)) }))
    assert.notDeepEqual(other, one.logs)
    const { trade, left } = whatHappened(a.c, { ...one, logs: other })
    assert.deepEqual([trade, left], [false, null])
  }
})

test("it's ours if one of our wallets sent it, or if the coins came to us", () => {
  for (const id of IDS) {
    const whose = how => { const a = new Away(desk(id)); a.buy(pieces(0.01), how); const { ours, byUs } = whatHappened(a.c, a.happened[0].receipt); return [ours, byUs] }
    assert.deepEqual(whose({}), [false, false])
    for (const who of WALLETS) assert.deepEqual(whose({ who }), [true, true])
    assert.deepEqual(whose({ sender: OURS }), [true, true])
    // Somebody bought us some. That's good enough to leave the light off, and not to say it was us.
    assert.deepEqual(whose({ who: OURS, sender: SOMEBODY }), [true, undefined])
  }
})

test('the pretend chain does what the real one did', () => {
  // Three strangers bought some on Robinhood Chain and sold all of it again. Every step comes out at the same price
  // to the last of thirty-one digits, and the money at the end is the same to a billionth. The price isn't.
  const a = new Away(desk(ROBINHOOD)), [[launch, , left], ...then] = real.history
  a.root = BigInt(left); a.money = BigInt(launch)
  const before = a.truth()
  for (const [money, coins, after] of then) {
    if (BigInt(money) > 0n) assert.equal(a.buy(BigInt(money)), -BigInt(coins)); else assert.ok(a.sell(BigInt(coins)) >= -BigInt(money))
    assert.equal(String(a.root), after)
  }
  assert.equal(a.truth().eth, before.eth); assert.notEqual(a.truth().mark, before.mark)
})

// ---------------------------------------------------------------- whole readings

const NOW = Math.max(...IDS.map(id => real.now[id].says.at))
const each = (all, how) => Object.fromEntries(IDS.map(id => [id, how(all[id], id)]))
// The first server lists what happened and the second one doesn't, like the real ones.
const two = (a, first = {}, second = {}) => [a.server(first), a.server({ name: 'second', list: 0, ...second })]
const down = { fail: () => 503 }
const servers = (all, how = a => two(a)) => Object.fromEntries(IDS.map(id => [desk(id).chain, how(all[id], id)]))
const take = (all, old, away = servers(all), more = {}) => takeReading({ staff: desks, old, readers: [], away, now: all[BASE].now, ...more })
const truth = all => each(all, a => a.truth())
const at = (all, now) => { for (const id of IDS) all[id].at(now); return all }

// Some history for the four, and a good reading of it to start from.
async function started(how) {
  const all = at(each({}, (_, id) => new Away(desk(id), how)), NOW + 12 * HOUR), now = NOW + 12 * HOUR
  for (const id of IDS) all[id].buy(pieces(0.06), { who: OURS, at: now - 9 * HOUR })
  for (const id of [ROBINHOOD, BNB]) all[id].buy(pieces(0.003), { at: now - 5 * HOUR })
  const { now: first, read } = await take(all, null)
  assert.equal(read, 4)
  return { all, first: { ...first, solUsd: 59.77, solUsdRead: iso(now) }, now }
}

test('the first reading ever gets everything right', async () => {
  const { all, first, now } = await started()
  assert.deepEqual(first.coins, truth(all)); assert.equal(first.read, iso(now))
  assert.deepEqual([first.ethUsd, first.ethUsdRead, first.bnbUsd, first.bnbUsdRead], [1545.3, iso(now), 459.27, iso(now)])
  assert.deepEqual(problemsWith(first, desks, { clock: now * 1000 }), [])
  assert.ok(first.coins[ROBINHOOD].lastOther && !first.coins[BASE].lastOther)
})

test('when nothing has happened, one question each is enough, even after a month', async () => {
  const { all, first, now } = await started()
  for (const later of [HOUR / 2, 30 * DAY]) {
    const away = servers(at(all, now + later)), { now: then } = await take(all, first, away)
    assert.deepEqual(then.coins, truth(all))
    for (const list of Object.values(away)) assert.deepEqual(list.map(r => r.questions), [{ eth_call: 1 }, {}])
  }
})

test('somebody buys, and it is down as somebody else', async () => {
  const { all, first, now } = await started()
  at(all, now + 1800); for (const id of IDS) all[id].buy(pieces(0.001))
  const { now: then } = await take(all, first)
  assert.deepEqual(then.coins, truth(all))
  for (const id of IDS) assert.ok(then.coins[id].last === then.coins[id].lastOther && then.coins[id].last > first.coins[id].last)
})

test('we buy, and no light goes on for it', async () => {
  const { all, first, now } = await started()
  at(all, now + 1800); for (const id of IDS) all[id].buy(pieces(0.001), { who: OURS })
  const { now: then } = await take(all, first)
  assert.deepEqual(then.coins, truth(all))
  for (const id of IDS) assert.equal(then.coins[id].lastOther, first.coins[id].lastOther)
})

test('somebody buys and then we do, and both are remembered', async () => {
  const { all, first, now } = await started()
  at(all, now + 1800); for (const id of IDS) { all[id].buy(pieces(0.001), { at: now + 900 }); all[id].buy(pieces(0.002), { who: OURS }) }
  const { now: then } = await take(all, first)
  assert.deepEqual(then.coins, truth(all))
  for (const id of IDS) assert.ok(then.coins[id].lastOther < then.coins[id].last)
})

test('somebody buys and sells every bit of it again, so the money is the same, and we still saw them', async () => {
  const { all, first, now } = await started()
  at(all, now + 1800); for (const id of IDS) all[id].sell(all[id].buy(pieces(0.004), { at: now + 600 }), { at: now + 700 })
  const { now: then } = await take(all, first)
  assert.deepEqual(then.coins, truth(all))
  for (const id of IDS) { assert.equal(then.coins[id].others, first.coins[id].others); assert.notEqual(then.coins[id].lastOther, first.coins[id].lastOther) }
  for (const id of POOLS) assert.equal(then.coins[id].eth, first.coins[id].eth)
})

test('coins given away change whose it is, and nobody traded', async () => {
  const { all, first, now } = await started()
  at(all, now + 1800); for (const id of IDS) all[id].give(pieces(1000000), OURS, SOMEBODY)
  const { now: then } = await take(all, first)
  assert.deepEqual(then.coins, truth(all))
  for (const id of IDS) { assert.ok(then.coins[id].others > first.coins[id].others); assert.equal(then.coins[id].last, first.coins[id].last) }
})

test("a trade isn't lost among a lot of people giving each other coins", async () => {
  const { all, first, now } = await started(), away = servers(at(all, now + 1800))
  for (const id of IDS) { all[id].buy(pieces(0.001), { at: now + 60 }); for (let i = 0; i < 100; i++) all[id].give(pieces(1), SOMEBODY, '0x' + '2'.repeat(40), now + 100 + i) }
  assert.deepEqual((await take(all, first, away)).now.coins, truth(all))
  for (const [r] of Object.values(away)) assert.equal(r.questions.eth_getTransactionReceipt, 1)
})

test("after a day somebody else's trade stops counting, without asking anybody", async () => {
  const { all, first, now } = await started()
  const { now: then } = await take(at(all, now + 20 * HOUR), first)
  assert.deepEqual(then.coins, truth(all))
  assert.deepEqual([then.coins[ROBINHOOD].last, then.coins[ROBINHOOD].lastOther], [first.coins[ROBINHOOD].last, null])
})

test('it says whose the last trade was, and only when that is certain', async () => {
  const { all, first, now } = await started(), says = async () => { const { now: then } = await take(all, first); assert.deepEqual(then.coins, truth(all)); return IDS.map(id => then.coins[id].byUs) }
  at(all, now + 1800); for (const id of IDS) all[id].buy(pieces(0.001), { at: now + 900 })
  assert.deepEqual(await says(), Array(4).fill(false))
  for (const id of IDS) all[id].buy(pieces(0.001), { who: OURS, at: now + 1000 })
  assert.deepEqual(await says(), Array(4).fill(true))
  for (const id of IDS) all[id].buy(pieces(0.001), { who: OURS, sender: SOMEBODY, at: now + 1100 })
  assert.deepEqual(await says(), Array(4).fill(undefined))
})

test('somebody buys and sells the same ones in one go, and after that it only says when the last trade was', async () => {
  const { all, first, now } = await started()
  at(all, now + 1800)
  for (const id of IDS) {
    const a = all[id]; a.sell(a.buy(pieces(0.004)))
    const [one, two] = a.happened.splice(-2); a.trades.splice(-2); a.write(now + 1740, SOMEBODY, [...one.receipt.logs, ...two.receipt.logs])
  }
  const { now: then } = await take(all, first)
  for (const id of IDS) { const { byUs, ...rest } = all[id].truth(); assert.equal(typeof byUs, 'boolean'); assert.notEqual(rest.mark, first.coins[id].mark); assert.deepEqual(then.coins[id], rest, id) }
})

test('the pot is emptied, and there is nothing on that desk', async () => {
  const { all, first, now } = await started(), a = at(all, now + 1800)[ETHEREUM]
  a.got.pot = [0n]; a.got.live = [0n]; a.money = 0n
  const { now: then } = await take(all, first)
  assert.deepEqual(then.coins, truth(all))
  assert.deepEqual([then.coins[ETHEREUM].eth, then.coins[ETHEREUM].last], [0, first.coins[ETHEREUM].last])
  assert.deepEqual(problemsWith(then, desks, { clock: (now + 1800) * 1000 }), [])
})

test("somebody puts money of their own in the pool, so that desk keeps its last numbers and the others don't", async () => {
  const { all, first, now } = await started()
  at(all, now + 1800)[ETHEREUM].got.live = [all[ETHEREUM].pot + 5n]
  const { now: then, read } = await take(all, first)
  assert.equal(read, 3); assert.deepEqual(then.coins, { ...truth(all), [ETHEREUM]: first.coins[ETHEREUM] })
  // What an ETH costs comes from the same place, and there's nothing wrong with that.
  assert.equal(then.ethUsdRead, iso(now + 1800))
})

test('one chain is down, and only its own desk waits', async () => {
  for (const id of IDS) for (const trouble of [503, 'nonsense', 'silence']) {
    const { all, first, now } = await started()
    at(all, now + 1800); for (const other of IDS) all[other].buy(pieces(0.001))
    const away = servers(all, (a, who) => who === id ? two(a, { fail: () => trouble }, { fail: () => trouble }) : two(a)), { now: then, read } = await take(all, first, away)
    assert.equal(read, 3); assert.deepEqual(then.coins, { ...truth(all), [id]: first.coins[id] })
    // Everybody else's money is still counted at the last price we had.
    assert.deepEqual([then.ethUsd, then.ethUsdRead], [first.ethUsd, id === ETHEREUM ? first.ethUsdRead : iso(now + 1800)])
    assert.deepEqual([then.bnbUsd, then.bnbUsdRead], [first.bnbUsd, id === BNB ? first.bnbUsdRead : iso(now + 1800)])
    // Nobody who doesn't answer is asked more than twice.
    for (const r of away[desk(id).chain]) assert.ok(r.asked <= 2)
  }
})

test("the first one doesn't answer, and the second does", async () => {
  const { all, first, now } = await started()
  at(all, now + 1800)
  assert.deepEqual((await take(all, first, servers(all, a => two(a, down)))).now.coins, truth(all))
  // The second can say what's there, but not who was here. So if anybody was, the desk waits for the first.
  for (const id of IDS) all[id].buy(pieces(0.001))
  assert.deepEqual((await take(all, first, servers(all, a => two(a, down)))).now, first)
  assert.deepEqual((await take(at(all, now + 3600), first)).now.coins, truth(all))
})

test('everything is down, and the old numbers stay just as they were', async () => {
  const { all, first, now } = await started()
  const { now: then, read } = await take(at(all, now + 1800), first, servers(all, a => two(a, down, down)))
  assert.equal(read, 0); assert.equal(then, first)
  assert.deepEqual(await take(all, null, servers(all, a => two(a, down, down))), { now: null, read: 0, of: 4 })
})

test('half of the questions fail, and nothing comes out wrong', async () => {
  const { all, first, now } = await started()
  at(all, now + 1800); for (const id of IDS) { all[id].buy(pieces(0.001), { at: now + 900 }); all[id].buy(pieces(0.002), { who: OURS }) }
  const right = truth(all), trouble = [500, 429, 'nonsense', 503]
  let fresh = 0, kept = 0
  for (let seed = 1; seed <= 60; seed++) {
    const roll = dice(seed), fail = () => roll() < 0.5 && trouble[Math.floor(roll() * 4)]
    const { now: then } = await take(all, first, servers(all, a => two(a, { fail }, { fail, list: 50000 })))
    for (const id of IDS) {
      const isNew = then.coins[id].read === right[id].read
      isNew ? fresh++ : kept++
      assert.deepEqual(then.coins[id], isNew ? right[id] : first.coins[id], `${id}, time number ${seed}`)
    }
    assert.ok(then.ethUsd === first.ethUsd && then.bnbUsd === first.bnbUsd)
    assert.deepEqual(problemsWith(then, desks, { clock: (now + 1800) * 1000 }), [])
  }
  assert.ok(fresh > 40 && kept > 40, `${fresh} new and ${kept} kept, so this proved nothing`)
})

test('half of the answers go missing, and nobody is given a zero or coins that are not theirs', async () => {
  let fresh = 0
  for (let seed = 1; seed <= 60; seed++) {
    const { all, first, now } = await started(), roll = dice(seed)
    at(all, now + 1800); for (const id of IDS) all[id].buy(pieces(0.001))
    // Mostly none are missing or a few are, or it would never get through.
    const change = got => { const most = roll() * 0.5; for (const name in got) if (roll() < most) got[name] = null; return got }
    const { now: then } = await take(all, first, servers(all, a => two(a, { change }, { change, list: 50000 })))
    for (const id of IDS) { const isNew = then.coins[id].read === iso(now + 1800); fresh += isNew; assert.deepEqual(then.coins[id], isNew ? all[id].truth() : first.coins[id], id) }
    assert.deepEqual([then.ethUsd, then.bnbUsd], [first.ethUsd, first.bnbUsd])
  }
  assert.ok(fresh > 40 && fresh < 200, String(fresh))
})

test("a list that's behind the money isn't believed", async () => {
  const { all, first, now } = await started(), late = { behind: 100 }
  at(all, now + 1800); for (const id of IDS) { all[id].buy(pieces(0.001), { who: OURS, at: now + 900 }); all[id].buy(pieces(0.002)) }
  assert.deepEqual((await take(all, first, servers(all, a => [a.server(late), a.server()]))).now.coins, truth(all))
  // Nobody's is up to date, so they wait, and the trade isn't lost.
  assert.deepEqual((await take(all, first, servers(all, a => two(a, late)))).now, first)
  assert.deepEqual((await take(at(all, now + 3600), first)).now.coins, truth(all))
})

test("a list with nothing in it isn't believed when something has changed", async () => {
  const { all, first, now } = await started()
  at(all, now + 1800); for (const id of IDS) all[id].buy(pieces(0.002))
  assert.deepEqual((await take(all, first, servers(all, a => two(a, { behind: 100 })))).now, first)
  assert.deepEqual((await take(all, first)).now.coins, truth(all))
})

test('a server that is an hour behind is not believed either', async () => {
  const { all, first, now } = await started(), late = { change: got => ({ ...got, time: [BigInt(now + 1800 - HOUR)] }) }
  at(all, now + 1800)
  assert.deepEqual((await take(all, first, servers(all, a => two(a, late)))).now.coins, truth(all))
  assert.equal((await take(all, first, servers(all, a => two(a, late, late)))).read, 0)
  const { now: then, read } = await take(at(all, now - 300), first)
  assert.equal(read, 0); assert.equal(then, first)
})

test("blocks don't take as long as we thought", async () => {
  for (const by of [0.2, 0.7, 1.4, 6]) {
    const all = at(each({}, (_, id) => new Away(desk(id), { pace: PLACES[id].pace * by })), NOW + 12 * HOUR), now = NOW + 12 * HOUR
    for (const id of IDS) all[id].buy(pieces(0.06), { at: now - 9 * HOUR })
    const away = servers(all, a => two(a, { list: 4000000 }))
    assert.deepEqual((await take(all, null, away)).now.coins, truth(all), String(by))
    // It only has to be wrong once to know better.
    for (const [r] of Object.values(away)) assert.ok(r.questions.eth_getLogs <= 3, `${by} times as long, and it asked ${r.questions.eth_getLogs} times`)
  }
})

test('a lot of our own trades are gone through without asking when each of them was', async () => {
  const { all, first, now } = await started(), away = servers(at(all, now + 1800))
  for (const id of IDS) { all[id].buy(pieces(0.001), { at: now + 60 }); for (let i = 0; i < 20; i++) all[id].buy(pieces(0.0001), { who: OURS, at: now + 100 + i * 60 }) }
  assert.deepEqual((await take(all, first, away)).now.coins, truth(all))
  for (const [r] of Object.values(away)) assert.deepEqual([r.questions.eth_getTransactionReceipt, r.questions.eth_getBlockByNumber], [21, 2])
  // If there's no end to them, that's enough after a while. When in doubt they're all ours.
  for (const id of IDS) for (let i = 0; i < 60; i++) all[id].buy(pieces(0.0001), { who: OURS, at: now + 1400 + i })
  const { now: then } = await take(all, first)
  for (const id of IDS) assert.deepEqual(then.coins[id], { ...all[id].truth(), lastOther: first.coins[id].lastOther })
})

test('a long time is gone through a stretch at a time, and never more at once than they give', async () => {
  const { all, first, now } = await started(), three = 3 * DAY, away = servers(at(all, now + three), a => two(a, { list: 40000, back: 4 * DAY }))
  for (const id of IDS) all[id].buy(pieces(0.001), { who: OURS, at: now + 2 * HOUR })
  assert.deepEqual((await take(all, first, away)).now.coins, truth(all))
  assert.ok(away.Base[0].questions.eth_getLogs > 20)
})

// The one on BNB Chain remembers about an hour. If the timer leaves a few out, there's a stretch nobody can tell us about.
test("somebody was here while nobody was looking, so it says nothing about when", async () => {
  const { all, first, now } = await started(), short = { back: HOUR, forgets: 1.1 * HOUR, list: 8000 }, a = all[BNB]
  const look = old => take(all, old, servers(all, a => two(a, short)))
  at(all, now + 4 * HOUR); a.buy(pieces(0.001), { at: now + HOUR })
  const { now: then } = await look(first), { last, byUs, ...rest } = a.truth()
  assert.deepEqual(then.coins[BNB], { ...rest, lastOther: first.coins[BNB].lastOther })
  assert.deepEqual(problemsWith(then, desks, { clock: (now + 4 * HOUR) * 1000 }), [])
  // It stays like that for as long as nobody comes. And then it knows again.
  const { now: quiet } = await look(then, at(all, now + 5 * HOUR))
  assert.ok(!('last' in quiet.coins[BNB]) && !('byUs' in quiet.coins[BNB]))
  at(all, now + 6 * HOUR); a.buy(pieces(0.001))
  assert.deepEqual((await look(quiet)).now.coins[BNB], a.truth())
})

test("somebody was here while nobody was looking, and somebody's been since", async () => {
  const { all, first, now } = await started(), short = { back: HOUR, forgets: 1.1 * HOUR, list: 8000 }, a = all[BNB]
  at(all, now + 4 * HOUR); a.buy(pieces(0.001), { at: now + HOUR }); a.buy(pieces(0.001), { at: now + 3.5 * HOUR })
  assert.deepEqual((await take(all, first, servers(all, a => two(a, short)))).now.coins[BNB], a.truth())
})

test('waiting for a list that never comes stops after a day', async () => {
  const { all, first, now } = await started()
  for (const id of IDS) all[id].buy(pieces(0.001), { at: now + 600 })
  const look = () => take(all, first, servers(all, a => two(a, { list: 0 })))
  assert.deepEqual((await look(at(all, now + 23 * HOUR))).now, first)
  const { now: then } = await look(at(all, now + 25 * HOUR))
  for (const id of IDS) { const { last, byUs, ...rest } = all[id].truth(); assert.deepEqual(then.coins[id], { ...rest, lastOther: null }) }
})

test('after the last moment nothing more is asked', async () => {
  const { all, first, now } = await started(), stop = Date.now() - 1, away = servers(at(all, now + 1800), a => two(a, { stop }, { stop }))
  assert.equal((await take(all, first, away)).read, 0)
  for (const r of Object.values(away).flat()) assert.equal(r.asked, 0)
})

test('nobody who has turned a question down is asked it again', async () => {
  const { all, first, now } = await started(), away = servers(at(all, now + 1800), a => two(a, { forgets: 60 }))
  for (const id of IDS) all[id].buy(pieces(0.001))
  await take(all, first, away)
  for (const list of Object.values(away)) assert.equal(list[0].questions.eth_getLogs, 1)
})

test('of two files, every desk and every price comes from the newer one', async () => {
  const { all, first, now } = await started()
  at(all, now + 1800); for (const id of IDS) all[id].buy(pieces(0.001))
  const { now: second } = await take(all, first), before = { read: first.read, solUsd: first.solUsd, solUsdRead: first.solUsdRead, coins: {} }
  assert.deepEqual(newerOf(first, second), second); assert.deepEqual(newerOf(second, first), second)
  const mixed = { ...first, ethUsd: 2000, ethUsdRead: iso(now + 9000), coins: { ...first.coins, [BNB]: second.coins[BNB] } }
  const both = newerOf(mixed, second)
  assert.deepEqual([both.ethUsd, both.bnbUsdRead, both.coins], [2000, second.bnbUsdRead, second.coins])
  // Whose the last trade was is kept from the older one, unless somebody's been since.
  const { byUs, ...quiet } = { ...first.coins[BNB], read: second.read }, busy = { ...quiet, mark: second.coins[BNB].mark }
  assert.equal(typeof byUs, 'boolean'); assert.notEqual(busy.mark, quiet.mark)
  for (const [late, kept] of [[quiet, { ...quiet, byUs }], [busy, busy]]) assert.deepEqual(newerOf(first, { ...second, coins: { ...second.coins, [BNB]: late } }).coins[BNB], kept)
  // A file from before there were any desks doesn't get in the way, and doesn't gain anything by being copied.
  assert.deepEqual(newerOf(before, first), first); assert.deepEqual(newerOf(first, before), first)
  assert.deepEqual(newerOf(before, before), before); assert.equal(written(before), written(newerOf(before, before)))
  assert.deepEqual(JSON.parse(written(second)), second); assert.doesNotMatch(written(before), /eth|bnb/)
})

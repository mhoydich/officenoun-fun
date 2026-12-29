// Whole readings, on a pretend chain. Whatever goes wrong, a coin comes out with all of its new numbers
// or all of its old ones. Never a mixture, never a guess, and never a zero that means "don't know".

import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { CLOCK, ORCA_SOL } from '../tools/chain.mjs'
import { OFFICE, main, newerOf, takeReading, written } from '../tools/read.mjs'
import { problemsWith } from '../tools/sane.mjs'
import { Chain, DAY, HOUR, dice, iso, put, staff } from './pretend.mjs'
import { Away, desks } from './pretend-desks.mjs'

const IDS = staff.staff.map(c => c.id), BUSY = 'OFFICENOUN'
const down = { fail: () => 503 }

// The first server remembers twenty hours, like the real one, and the second remembers everything.
const two = (chain, first = {}, second = {}) => [
  chain.server({ back: 20 * HOUR, ...first }), chain.server({ name: 'second', most: 100, ...second })]
const take = (chain, old, readers = two(chain)) => takeReading({ staff, old, readers, now: chain.now })
const truth = chain => Object.fromEntries(IDS.map(id => [id, chain.truth(id)]))

// Some history for the eight coins, from the day each was made, and a good reading of it to start from.
async function started() {
  const chain = new Chain(), now = chain.now
  for (const [i, c] of staff.staff.entries()) {
    chain.move(c.id, { who: OFFICE, coins: 100000, sol: 0.01, at: Date.parse(c.started) / 1000 })
    if (i % 2) chain.move(c.id, { coins: 50000, sol: 0.005, at: now - 30 * HOUR })
    if (i % 4 === 1) chain.move(c.id, { coins: -20000, sol: -0.002, at: now - 5 * HOUR })
  }
  const { now: first, read } = await take(chain, null)
  assert.equal(read, 8)
  return { chain, first }
}

test('the first reading ever gets everything right', async () => {
  const { chain, first } = await started()
  assert.deepEqual(first.coins, truth(chain))
  assert.equal(first.read, iso(chain.now))
  assert.deepEqual(problemsWith(first, staff, { clock: chain.now * 1000 }), [])
  assert.ok(IDS.some(id => first.coins[id].lastOther) && IDS.some(id => !first.coins[id].lastOther))
})

test('when nothing has happened, it only looks at the money', async () => {
  const { chain, first } = await started(), readers = two(chain.at(chain.now + 1800))
  const { now } = await take(chain, first, readers)
  assert.deepEqual(now.coins, truth(chain))
  assert.deepEqual(readers.map(r => Object.keys(r.questions)), [['getMultipleAccounts'], []])
})

test('somebody buys, and it is down as somebody else', async () => {
  const { chain, first } = await started()
  chain.at(chain.now + 1800).move('REPLYALL', { coins: 700, sol: 0.0001 })
  const { now } = await take(chain, first), c = now.coins.REPLYALL
  assert.deepEqual(now.coins, truth(chain))
  assert.equal(c.last, iso(chain.now - 60)); assert.equal(c.lastOther, c.last)
})

test('we buy, and no light goes on for it', async () => {
  const { chain, first } = await started()
  chain.at(chain.now + 1800).move('UNDO', { who: OFFICE, coins: 700, sol: 0.0001 })
  const { now } = await take(chain, first), c = now.coins.UNDO
  assert.deepEqual(now.coins, truth(chain))
  assert.equal(c.last, iso(chain.now - 60)); assert.equal(c.lastOther, first.coins.UNDO.lastOther)
})

test('somebody buys and then we do, and both are remembered', async () => {
  const { chain, first } = await started()
  chain.at(chain.now + 1800).move('FLOOR13', { coins: 700, sol: 0.0001, at: chain.now - 900 }).move('FLOOR13', { who: OFFICE, coins: 5, sol: 0.0001 })
  const c = (await take(chain, first)).now.coins.FLOOR13
  assert.deepEqual([c.last, c.lastOther], [iso(chain.now - 60), iso(chain.now - 900)])
})

test('it says whose the last trade was, and only when that is certain', async () => {
  const { chain, first } = await started()
  chain.at(chain.now + 1800).move('REPLYALL', { coins: 700, sol: 0.0001 }).move('UNDO', { who: OFFICE, coins: 700, sol: 0.0001 }).move('FLOOR13', { who: OFFICE, signer: 'somebody', coins: 700, sol: 0.0001 })
  const { now } = await take(chain, first), { REPLYALL, UNDO, FLOOR13 } = now.coins
  assert.deepEqual(now.coins, truth(chain))
  assert.deepEqual([REPLYALL.byUs, UNDO.byUs], [false, true])
  // Somebody bought us some. No light goes on for that, and it isn't down as ours or as theirs.
  assert.equal(FLOOR13.last, iso(chain.now - 60)); assert.ok(!('byUs' in FLOOR13)); assert.equal(FLOOR13.lastOther, first.coins.FLOOR13.lastOther)
  assert.deepEqual(problemsWith(now, staff, { clock: chain.now * 1000 }), [])
})

test('whose it was stays as it was until somebody trades', async () => {
  const { chain, first } = await started(), { ours } = chain.places.UNDO, { byUs, ...was } = first.coins.REPLYALL
  assert.ok(IDS.every(id => typeof first.coins[id].byUs === 'boolean'))
  // We give some away. That isn't a trade.
  put(chain.at(chain.now + 2 * HOUR).got, ours, 64, 5e6)
  const { now } = await take(chain, { ...first, coins: { ...first.coins, REPLYALL: was } })
  assert.notEqual(now.coins.UNDO.others, first.coins.UNDO.others); assert.equal(now.coins.UNDO.byUs, first.coins.UNDO.byUs)
  // Numbers from before anybody wrote it down don't say, and that stays the same too.
  assert.deepEqual(now.coins, { ...truth(chain), REPLYALL: { ...was, read: iso(chain.now) } })
})

test('fees are collected, and that is no trade', async () => {
  const { chain, first } = await started()
  chain.at(chain.now + 1800).move(BUSY, { who: 'the exchange', sol: -0.5 })
  const { now } = await take(chain, first)
  assert.deepEqual(now.coins, truth(chain))
  assert.equal(now.coins[BUSY].last, first.coins[BUSY].last); assert.ok(now.coins[BUSY].sol < first.coins[BUSY].sol)
})

test("after a day somebody else's trade stops counting, without asking anybody", async () => {
  const { chain, first } = await started()
  chain.at(chain.now + 1800).move('REPLYALL', { coins: 700, sol: 0.0001 })
  const then = (await take(chain, first)).now
  const readers = two(chain.at(chain.now + DAY)), { now } = await take(chain, then, readers)
  assert.equal(then.coins.REPLYALL.lastOther, then.coins.REPLYALL.last)
  assert.deepEqual([now.coins.REPLYALL.last, now.coins.REPLYALL.lastOther], [then.coins.REPLYALL.last, null])
  assert.equal(readers[0].questions.getTransaction, undefined)
})

test('three thousand robots knock, and it takes a few looks', async () => {
  const { chain, first } = await started()
  chain.at(chain.now + 1800).move(BUSY, { coins: 9, sol: 0.1, at: chain.now - 1700 }).knock(BUSY, 3000, chain.now - 1600, 0.5)
  const readers = two(chain), { now } = await take(chain, first, readers)
  assert.deepEqual(now.coins, truth(chain))
  assert.ok(readers[0].questions.getTransaction < 60, `it took ${readers[0].questions.getTransaction}`)
})

test('our own trade on top, two thousand robots, and somebody else underneath', async () => {
  const { chain, first } = await started()
  chain.at(chain.now + 1800).move(BUSY, { coins: 9, sol: 0.1, at: chain.now - 1700 }).knock(BUSY, 2000, chain.now - 1600, 0.7).move(BUSY, { who: OFFICE, coins: 5, sol: 0.1 })
  const { now } = await take(chain, first), c = now.coins[BUSY]
  assert.deepEqual(now.coins, truth(chain))
  assert.deepEqual([c.last, c.lastOther], [iso(chain.now - 60), iso(chain.now - 1700)])
})

test('an attempt that failed is never even opened', async () => {
  const { chain, first } = await started()
  chain.at(chain.now + 1800).move('REPLYALL', { coins: 700, sol: 0.0001, at: chain.now - 90 }).move('REPLYALL', { coins: 700, sol: 0.0001, err: 'too slow' })
  const readers = two(chain), { now } = await take(chain, first, readers)
  assert.deepEqual(now.coins, truth(chain))
  assert.equal(readers[0].questions.getTransaction, 1)
})

test('a trade from before the first server can remember is found by asking the second', async () => {
  const { chain, first } = await started()
  chain.at(chain.now + 26 * HOUR).move('REPLYALL', { coins: 700, sol: 0.0001, at: chain.now - 23 * HOUR })
  assert.deepEqual((await take(chain, first)).now.coins, truth(chain))
  // And if the second isn't there, we don't pretend to know.
  const { now } = await take(chain, first, two(chain, {}, down))
  assert.deepEqual(now.coins.REPLYALL, first.coins.REPLYALL)
})

test('something newer than the numbers waits for next time', async () => {
  const { chain, first } = await started()
  chain.at(chain.now + 1800).move('REPLYALL', { coins: 700, sol: 0.0001 })
  const right = truth(chain), before = { ...chain.got }, then = { change: () => before }
  chain.move('REPLYALL', { who: 'the future', at: chain.now + 20, coins: 5, sol: 0.0001 })
  assert.deepEqual((await take(chain, first, two(chain, then, then))).now.coins, right)
})

test("a list that's behind the money isn't believed", async () => {
  const { chain, first } = await started(), late = { behind: 100 }
  chain.at(chain.now + 1800).move('REPLYALL', { who: OFFICE, coins: 700, sol: 0.0001, at: chain.now - 700 }).move('REPLYALL', { coins: 9, sol: 0.0001 })
  // The other server's list is up to date, so that one's used.
  assert.deepEqual((await take(chain, first, two(chain, late))).now.coins, truth(chain))
  // Neither is, so the coin waits, and the trade isn't lost.
  const { now } = await take(chain, first, two(chain, late, late))
  assert.deepEqual(now.coins, { ...truth(chain), REPLYALL: first.coins.REPLYALL })
  assert.deepEqual((await take(chain.at(chain.now + 1800), now)).now.coins, truth(chain))
})

test("when it's been too long to wait, a list that's behind still can't say whose the last trade was", async () => {
  const { chain, first } = await started(), late = { behind: 100 }
  chain.at(chain.now + 2 * HOUR).move('REPLYALL', { who: OFFICE, coins: 700, sol: 0.0001, at: chain.now - 700 })
  for (const id of ['REPLYALL', 'UNDO']) chain.move(id, { coins: 9, sol: 0.0001 })
  const { now } = await take(chain, first, two(chain, late, late)), says = (n, id) => [n.coins[id].last, n.coins[id].byUs]
  assert.deepEqual([says(now, 'REPLYALL'), says(now, 'UNDO')], [[iso(chain.now - 700), undefined], [first.coins.UNDO.last, undefined]])
  // Nobody comes, so there's nothing to look up, and it goes on not saying. Then somebody does.
  const { now: quiet } = await take(chain.at(chain.now + 1800), now)
  for (const id of ['REPLYALL', 'UNDO']) assert.ok(!('byUs' in quiet.coins[id]), id)
  for (const id of ['REPLYALL', 'UNDO']) chain.move(id, { coins: 5, sol: 0.0001 })
  assert.deepEqual((await take(chain, quiet)).now.coins, truth(chain))
})

test('money dropped into the pool without a word holds things up for an hour and no longer', async () => {
  const { chain, first } = await started(), box = chain.places[BUSY].solVault
  put(chain.at(chain.now + 1800).got, box, 64, Math.round(first.coins[BUSY].sol * 1e9) + 5e6)
  const { now } = await take(chain, first)
  assert.deepEqual(now.coins[BUSY], first.coins[BUSY])
  // By then nobody can say that it wasn't a trade, so it doesn't say whose the last one was any more.
  const { now: then } = await take(chain.at(chain.now + 1800), now), { byUs, ...rest } = chain.truth(BUSY)
  assert.equal(byUs, first.coins[BUSY].byUs); assert.deepEqual(then.coins, { ...truth(chain), [BUSY]: rest })
})

test('a server that never answers is left alone after two tries', async () => {
  const { chain, first } = await started()
  chain.at(chain.now + 1800).move('HEARTBEAT', { coins: 700, sol: 0.0001 })
  const readers = two(chain, { fail: () => 'silence' })
  assert.deepEqual((await take(chain, first, readers)).now.coins, truth(chain))
  assert.deepEqual(readers[0].questions, { getMultipleAccounts: 2 })
})

test('one server is down, and the other does the work', async () => {
  const { chain, first } = await started()
  chain.at(chain.now + 1800).move('HEARTBEAT', { coins: 700, sol: 0.0001 })
  for (const readers of [two(chain, down), two(chain, {}, down)]) assert.deepEqual((await take(chain, first, readers)).now.coins, truth(chain))
})

test('everything is down, and the old numbers stay just as they were', async () => {
  const { chain, first } = await started()
  const { now, read } = await take(chain.at(chain.now + 1800), first, two(chain, down, down))
  assert.equal(read, 0); assert.equal(now, first)
  assert.deepEqual(await take(chain, null, two(chain, down, down)), { now: null, read: 0, of: 8 })
})

test('half of the questions fail, and nothing comes out wrong', async () => {
  const { chain, first } = await started()
  chain.at(chain.now + 1800)
  for (const id of ['REPLYALL', BUSY, 'DESKPAY']) chain.move(id, { coins: 700, sol: 0.0001, at: chain.now - 700 }).move(id, { who: OFFICE, coins: 5, sol: 0.0001 })
  chain.knock(BUSY, 50, chain.now - 50)
  const right = truth(chain), trouble = [500, 429, 'nonsense', 503]
  let fresh = 0, kept = 0
  for (let seed = 1; seed <= 60; seed++) {
    const roll = dice(seed), fail = () => roll() < 0.5 && trouble[Math.floor(roll() * 4)]
    const { now } = await take(chain, first, two(chain, { fail }, { fail }))
    for (const id of IDS) {
      const isNew = now.coins[id].read === right[id].read
      isNew ? fresh++ : kept++
      assert.deepEqual(now.coins[id], isNew ? right[id] : first.coins[id], `${id}, time number ${seed}`)
    }
    assert.ok(now.solUsd === first.solUsd && [first.solUsdRead, iso(chain.now)].includes(now.solUsdRead))
    assert.deepEqual(problemsWith(now, staff, { clock: chain.now * 1000 }), [])
  }
  assert.ok(fresh > 100 && kept > 10, `${fresh} new and ${kept} kept, so this proved nothing`)
})

test('accounts go missing from the answers, and nobody is given coins that are not theirs', async () => {
  let fresh = 0
  for (let seed = 1; seed <= 40; seed++) {
    const { chain, first } = await started(), roll = dice(seed)
    chain.at(chain.now + HOUR).move('REPLYALL', { coins: 1000, sol: 0.001 })
    const change = got => { for (const a in got) if (a !== CLOCK && roll() < 0.2) got[a] = null; return got }
    const { now } = await take(chain, first, [chain.server({ change })])
    for (const id of IDS) { const is = now.coins[id].read === iso(chain.now); fresh += is; assert.deepEqual(now.coins[id], is ? chain.truth(id) : first.coins[id], id) }
  }
  assert.ok(fresh > 40 && fresh < 300)
})

test('the trades of one coin cannot be looked up, so it keeps all of its old numbers', async () => {
  const { chain, first } = await started()
  chain.at(chain.now + 1800).move('REPLYALL', { coins: 700, sol: 0.0001 })
  const fail = method => method === 'getSignaturesForAddress' && 500
  const { now, read } = await take(chain, first, two(chain, { fail }, { fail }))
  assert.equal(read, 7)
  assert.deepEqual(now.coins, { ...truth(chain), REPLYALL: first.coins.REPLYALL })
})

test('a coin that has left its curve, or has gone missing, keeps its old numbers', async () => {
  const { chain, first } = await started()
  put(chain.at(chain.now + 1800).got, chain.places.UNDO.curve, 48, 1, 'writeUInt8')
  chain.got[chain.places.REPLYALL.mint] = null
  const { now, read } = await take(chain, first)
  assert.equal(read, 6)
  assert.deepEqual(now.coins, { ...truth({ truth: id => ['UNDO', 'REPLYALL'].includes(id) ? first.coins[id] : chain.truth(id) }) })
})

test('no agreement on the price of SOL, so the last price stays, with its own time', async () => {
  const { chain, first } = await started()
  const readers = two(chain.at(chain.now + 1800), { change: got => { put(got, ORCA_SOL, 65, 2n ** 60n); return got } }, { change: got => { got[ORCA_SOL] = null; return got } })
  const { now, read } = await take(chain, first, readers)
  assert.equal(read, 8)
  assert.deepEqual([now.solUsd, now.solUsdRead], [first.solUsd, first.solUsdRead])
})

test('a server that is an hour behind is not believed', async () => {
  const { chain, first } = await started()
  const late = { change: got => { put(got, CLOCK, 32, chain.now - HOUR, 'writeBigInt64LE'); return got } }
  chain.at(chain.now + 1800)
  assert.deepEqual((await take(chain, first, two(chain, late))).now.coins, truth(chain))
  assert.equal((await take(chain, first, two(chain, late, late))).read, 0)
})

test('an answer from before the one we have changes nothing', async () => {
  const { chain, first } = await started()
  chain.at(chain.now - 300)
  const { now, read } = await take(chain, first)
  assert.equal(read, 0); assert.equal(now, first)
})

test("when there's never enough time for everybody, everybody still gets a turn", async () => {
  const { chain, first } = await started(), roll = dice(1), had = new Set()
  let old = first
  for (let i = 0; i < 20; i++) {
    chain.at(chain.now + 1800)
    for (const id of IDS) chain.move(id, { coins: 700, sol: 0.0001 })
    // Only enough answers for the money and a few coins' trades.
    const readers = two(chain, { fail: (method, params, n) => n > 13 && 500 }, { fail: method => method !== 'getMultipleAccounts' && 500 })
    const { now, read } = await takeReading({ staff, old, readers, now: chain.now, roll })
    assert.ok(read > 0 && read < 8)
    for (const id of IDS) if (now.coins[id].read === iso(chain.now)) { had.add(id); assert.deepEqual(now.coins[id], chain.truth(id)) } else assert.deepEqual(now.coins[id], old.coins[id])
    old = now
  }
  assert.equal(had.size, 8)
})

test('after the last moment nothing more is asked', async () => {
  const { chain, first } = await started(), stop = Date.now() - 1
  const readers = two(chain.at(chain.now + 1800), { stop }, { stop })
  assert.equal((await take(chain, first, readers)).read, 0)
  assert.deepEqual(readers.map(r => r.asked), [0, 0])
})

test('of two files, every coin comes from the newer one', async () => {
  const { chain, first } = await started()
  const { now: second } = await take(chain.at(chain.now + 1800), first)
  const mixed = { ...first, coins: { ...first.coins, UNDO: second.coins.UNDO } }
  assert.deepEqual(newerOf(first, second), second); assert.deepEqual(newerOf(second, first), second)
  assert.deepEqual(newerOf(mixed, first).coins.UNDO, second.coins.UNDO)
  assert.equal(newerOf(null, first), first); assert.equal(newerOf(first, null), first)
  assert.deepEqual(JSON.parse(written(second)), second)
})

// The same numbers, from before anybody wrote down whose the last trade was.
const silent = now => ({ ...now, coins: Object.fromEntries(Object.entries(now.coins).map(([id, { byUs, ...c }]) => [id, c])) })

test("of two files, the older one can still say whose the last trade was, if nobody's traded since", async () => {
  const { chain, first } = await started()
  const { now: second } = await take(chain.at(chain.now + 1800).move('REPLYALL', { coins: 700, sol: 0.0001 }), first), late = silent(second)
  const both = { ...second, coins: { ...second.coins, REPLYALL: late.coins.REPLYALL } }
  for (const got of [newerOf(first, late), newerOf(late, first)]) assert.equal(written(got), written(both))
  assert.ok(!('byUs' in both.coins.REPLYALL) && 'byUs' in both.coins.UNDO)
  // If the money's different, or the time, it could be another trade. Giving some away isn't one.
  for (const [key, v, kept] of [['sol', 0.5, {}], ['last', iso(chain.now - 90), {}], ['others', 0.5, { byUs: first.coins.UNDO.byUs }]]) {
    const other = { ...late.coins.UNDO, [key]: v }
    assert.notEqual(v, late.coins.UNDO[key]); assert.deepEqual(newerOf(first, { ...late, coins: { ...late.coins, UNDO: other } }).coins.UNDO, { ...other, ...kept }, key)
  }
})

// The whole program, in a folder of its own.
async function room(t) {
  const { chain, first } = await started(), folder = mkdtempSync(join(tmpdir(), 'numbers-'))
  t.after(() => rmSync(folder, { recursive: true }))
  mkdirSync(join(folder, 'data')); writeFileSync(join(folder, 'data/staff.json'), JSON.stringify(staff))
  const file = join(folder, 'data/now.json'), root = pathToFileURL(folder + '/')
  chain.at(chain.now + 1800).move('REPLYALL', { coins: 700, sol: 0.0001 })
  return {
    chain, first, file, up: () => readFileSync(file, 'utf8'), old: join(folder, 'published.json'),
    hire: more => writeFileSync(join(folder, 'data/staff.json'), JSON.stringify({ staff: [...staff.staff, ...more] })),
    run: (args, readers = two(chain), more = {}) => main(args, { root, readers, clock: chain.now * 1000, say: () => {}, ...more }),
  }
}

test('the file: a good reading is written down', async t => {
  const { chain, first, file, run, up } = await room(t)
  writeFileSync(file, written(first))
  assert.equal(await run(['--dry']), 0); assert.equal(up(), written(first))
  assert.equal(await run([]), 0); assert.deepEqual(JSON.parse(up()).coins, truth(chain))
})

test('the file: when nothing can be read, not a letter of it changes', async t => {
  const { chain, first, file, run, up } = await room(t)
  writeFileSync(file, written(first))
  assert.equal(await run([], two(chain, down, down)), 1); assert.equal(up(), written(first))
})

test('the file: what was published is used when it is newer, even if nothing can be read', async t => {
  const { chain, first, file, old, run, up } = await room(t), { now: second } = await take(chain, first)
  writeFileSync(file, written(first)); writeFileSync(old, written(second))
  assert.equal(await run(['--old', old], two(chain, down, down)), 1); assert.equal(up(), written(second))
  writeFileSync(file, written(second)); writeFileSync(old, written(first))
  assert.equal(await run(['--old', old], two(chain, down, down)), 1); assert.equal(up(), written(second))
})

test('the file: numbers published without whose the last trade was do not wipe it out', async t => {
  const { chain, first, file, old, run, up } = await room(t), late = silent((await take(chain, first)).now)
  for (const readers of [[down, down], []]) {
    writeFileSync(file, written(first)); writeFileSync(old, written(late))
    assert.equal(await run(['--old', old], two(chain, ...readers)), readers.length ? 1 : 0)
    // Somebody traded REPLYALL in between, and that one stays unsaid until the next time.
    assert.deepEqual(JSON.parse(up()).coins, { ...truth(chain), REPLYALL: late.coins.REPLYALL })
  }
})

test('the file: something broken where the published numbers should be does no harm', async t => {
  const { chain, first, file, old, run, up } = await room(t)
  for (const bad of ['<html>not found</html>', '', '{}', '{"coins":{}}', written({ ...first, solUsd: -1 }), written({ ...first, coins: { ...first.coins, UNDO: { ...first.coins.UNDO, sol: 5000 } } })]) {
    writeFileSync(file, written(first)); writeFileSync(old, bad)
    assert.equal(await run(['--old', old], two(chain, down, down)), 1); assert.equal(up(), written(first))
  }
  assert.equal(await run(['--old', old]), 0); assert.deepEqual(JSON.parse(up()).coins, truth(chain))
})

test('the file: somebody who has left the building is dropped, and somebody new is read', async t => {
  const { chain, first, file, run, up } = await room(t), { UNDO, ...rest } = first.coins
  writeFileSync(file, written({ ...first, coins: { ...rest, GONE: UNDO } }))
  assert.equal(await run([]), 0); assert.deepEqual(JSON.parse(up()).coins, truth(chain))
})

test('the file: numbers from before there were any desks on other chains are as good as any', async t => {
  const { chain, first, file, old, run, up, hire } = await room(t), there = desks.staff.map(c => new Away(c).at(chain.now)), before = written(first)
  for (const a of there) a.buy(10n ** 15n)
  const away = (more = {}) => ({ away: Object.fromEntries(there.map(a => [a.c.chain, [a.server(more)]])) }), IDEAL = Object.fromEntries(there.map(a => [a.c.id, a.truth()]))
  assert.doesNotMatch(before, /eth|bnb|OFFICEDESK/)
  hire(desks.staff)
  // Nothing can be read, so it stays just as it was, down to the last letter.
  writeFileSync(file, before)
  assert.equal(await run([], two(chain, down, down), away(down)), 1); assert.equal(up(), before)
  // Only the desks can. They go in next to everybody's old numbers.
  assert.equal(await run([], two(chain, down, down), away()), 0)
  const some = JSON.parse(up())
  assert.deepEqual(some.coins, { ...first.coins, ...IDEAL }); assert.deepEqual([some.solUsd, some.solUsdRead], [first.solUsd, first.solUsdRead])
  assert.ok(some.ethUsd > 0 && some.bnbUsd > 0)
  // Only Solana can. The desks aren't in it at all, and nothing says nought.
  writeFileSync(file, before)
  assert.equal(await run([], two(chain), away(down)), 0)
  assert.deepEqual(JSON.parse(up()).coins, truth(chain)); assert.doesNotMatch(up(), /eth|bnb|OFFICEDESK/)
  // Everything can, and what's published is the older one.
  writeFileSync(file, JSON.stringify(some)); writeFileSync(old, before)
  assert.equal(await run(['--old', old], two(chain), away()), 0)
  assert.deepEqual(JSON.parse(up()).coins, { ...truth(chain), ...IDEAL })
  assert.equal(up(), written(JSON.parse(up())))
})

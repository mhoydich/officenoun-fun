// What the page says about a coin, and how it counts.

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { makeGuard } from '../js/guard.js'
import { change, inside, tidy, together } from '../js/money.js'
import { ROUND } from '../js/owl.js'
import { basement, tower } from '../js/plan.js'
import * as scene from '../js/scene.js'
import { amount, andTheRest, cash, clock, counted, day, inIt, joke, lastTrade, onDesk, promise, read, readAt, sending, stillDark, subtitle, wall, wentOut } from '../js/words.js'

const json = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const { staff, floors } = json('../data/staff.json'), now = json('../data/now.json')
const find = id => staff.find(c => c.id === id)
const at = Date.parse('2026-12-29T09:20:00Z'), before = Date.parse('2026-12-26T05:50:00Z')
// The numbers on file, with whatever's missing made up. A file from before the four new desks hasn't got them.
const FOUR = { 'OFFICEDESK-ROBINHOOD': { eth: 0.0643 }, 'OFFICEDESK-BASE': { eth: 0.0635 }, 'OFFICEDESK-BNB': { bnb: 0.2126 }, 'OFFICEDESK-ETHEREUM': { eth: 0.0642 } }
const spare = { others: 0, last: null, lastOther: null, read: now.read }, full = { ...now, coins: { ...now.coins } }
for (const kind of ['eth', 'bnb']) if (!(now[`${kind}Usd`] > 0)) Object.assign(full, { [`${kind}Usd`]: { eth: 1545.3, bnb: 458.67 }[kind], [`${kind}UsdRead`]: now.read })
for (const c of staff) if (c.kind !== 'old') full.coins[c.id] ||= { ...(FOUR[c.id] || { sol: 0.0118 }), ...spare }

// A clock somewhere else, and what's said to whoever has it. Ours is in El Segundo, and GitHub's computers are on UTC.
const CLOCKS = { 'America/Los_Angeles': '', UTC: ', el segundo time', 'Asia/Tokyo': ', el segundo time' }
function everywhere(look) {
  const own = process.env.TZ
  try { for (const [zone, said] of Object.entries(CLOCKS)) { process.env.TZ = zone; look(said) } } finally { if (own === undefined) delete process.env.TZ; else process.env.TZ = own }
}

test('the tin has exactly what the desks add up to', () => {
  const desks = staff.filter(c => ['curve', 'desk'].includes(c.kind)).map(c => inside(full, c.id)), pieces = desks.flatMap(held => change(held.cents))
  assert.equal(desks.length, 66)
  assert.equal(together(desks), pieces.reduce((sum, p) => sum + p.v * p.n, 0))
  // Three desks with 0.4 of a cent have nothing on them, so there's nothing in the tin either.
  const bit = { solUsd: 1, solUsdRead: now.read, coins: { PING: { sol: 0.004, ...spare } } }
  assert.equal(together(Array(3).fill(inside(bit, 'PING'))), 0)
})

test('the tin says where the rest of the hundred are, but only when it really comes to that', () => {
  const list = json('../data/staff.json'), says = (n, more) => andTheRest({ ...list, ...more }, id => inside(n, id))
  const without = id => { const { [id]: gone, ...coins } = full.coins; assert.ok(gone); return { ...full, coins } }
  const own = `office noun keeps its own money: ${cash(inside(full, 'OFFICENOUN').cents)}, up in the corner office.`
  const rest = "thirteen old ones never had a market, and twenty more are locked in storage. that's the hundred."
  assert.deepEqual(says(full), [own, rest])
  assert.equal(66 + 1 + 13 + 20, list.made) // the four numbers it gives, the tin's own among them
  // Somebody hasn't been read, so nobody can say it's all there. If it's OFFICENOUN, nothing's said about its money.
  for (const id of ['PING', 'OFFICEDESK-BNB']) assert.deepEqual(says(without(id)), [own], id)
  assert.deepEqual(says({ ...full, ethUsd: undefined }), [own])
  assert.deepEqual(says(without('OFFICENOUN')), [])
  // The list says one thing and we say another.
  for (const more of [{ storage: 19 }, { made: 99 }, { staff: staff.filter(c => c.id !== 'HELLO') }, { staff: [...staff, { ...find('PING') }] }]) assert.deepEqual(says(full, more), [own])
  // Somebody makes another one, and puts it away.
  assert.equal(says(full, { made: 101, storage: 21 })[1], "thirteen old ones never had a market, and twenty-one more are locked in storage. that's all 101.")
})

test('what a coin has in it is worked out at its own price, whichever chain it is on', () => {
  const prices = { solUsd: 60, solUsdRead: '2026-12-29T09:00:00Z', ethUsd: 1500, ethUsdRead: '2026-12-29T09:10:00Z', bnbUsd: 450, bnbUsdRead: '2026-12-29T09:05:00Z' }
  const n = { read: '2026-12-29T09:20:00Z', ...prices, coins: { PING: { sol: 0.0118, ...spare }, 'OFFICEDESK-BASE': { eth: 0.0642, ...spare }, 'OFFICEDESK-BNB': { bnb: 0.2126, ...spare } } }
  assert.deepEqual(inside(n, 'PING'), { much: 0.0118, kind: 'sol', cents: 71, read: Date.parse(now.read), priced: Date.parse(prices.solUsdRead) })
  assert.deepEqual(inside(n, 'OFFICEDESK-BASE'), { much: 0.0642, kind: 'eth', cents: 9630, read: Date.parse(now.read), priced: Date.parse(prices.ethUsdRead) })
  assert.deepEqual(inside(n, 'OFFICEDESK-BNB'), { much: 0.2126, kind: 'bnb', cents: 9567, read: Date.parse(now.read), priced: Date.parse(prices.bnbUsdRead) })
  assert.deepEqual([amount(0.0642, 'eth'), amount(0.2126, 'bnb'), amount(0.0118, 'sol')], ['0.0642 eth', '0.2126 bnb', '0.0118 sol'])
  // Without a price there's nothing to say, and nothing's ever worked out at somebody else's.
  for (const [id, kind] of [['PING', 'sol'], ['OFFICEDESK-BASE', 'eth'], ['OFFICEDESK-BNB', 'bnb']]) assert.equal(inside({ ...n, [`${kind}Usd`]: undefined }, id), null)
  for (const nothing of [inside(n, 'UNDO'), inside(null, 'PING'), inside({}, 'PING')]) assert.equal(nothing, null)
})

test('numbers from before the new desks still work, and the page says it could not read those', () => {
  const { solUsd, solUsdRead, read } = now, old = { read, solUsd, solUsdRead, coins: Object.fromEntries(Object.entries(now.coins).filter(([, c]) => 'sol' in c)) }
  for (const c of staff) assert.equal(Boolean(inside(old, c.id)), Boolean(old.coins[c.id]), c.id)
  assert.deepEqual(onDesk(find('OFFICEDESK-BASE'), inside(old, 'OFFICEDESK-BASE')), ['', '', ''])
})

// Made-up numbers for everybody, so these don't depend on what's really in there today.
const good = { read: '2026-12-29T09:20:00Z', solUsd: 60, solUsdRead: '2026-12-29T09:19:00Z', ethUsd: 1500, ethUsdRead: '2026-12-29T09:19:00Z', bnbUsd: 450, bnbUsdRead: '2026-12-29T09:19:00Z', coins: Object.fromEntries(staff.filter(c => c.kind !== 'old').map((c, i) => [c.id, {
  [c.chain === 'Solana' ? 'sol' : c.chain === 'BNB Chain' ? 'bnb' : 'eth']: i % 7 / 90, others: i % 5 / 4, last: i % 6 ? '2026-12-29T08:13:00Z' : null, ...(i % 6 > 1 && i % 6 < 5 && { byUs: i % 6 < 4 }), lastOther: i % 6 === 1 ? '2026-12-29T08:13:00Z' : null, read: '2026-12-29T09:20:00Z' }])) }

test('numbers that are any good get to the page just as they are', () => {
  assert.deepEqual(tidy(good), good)
  // A desk on another chain doesn't always know when it was last traded, and that isn't the same as never.
  const { last, ...lost } = good.coins['OFFICEDESK-BNB'], some = { ...good, coins: { 'OFFICEDESK-BNB': { ...lost, mark: '1 2 3' } } }
  assert.deepEqual(tidy(some), some)
})

test("rubbish in the numbers never gets as far as the page, and doesn't spoil the rest", () => {
  // Everything the page says about anybody, going by whatever it's been given. It mustn't fall over or say anything daft.
  const DAFT = /NaN|undefined|null|infinity|invalid|object|\$-|-\d+(\.\d+)? (cents|sol|eth|bnb)|e\+/i
  const say = n => staff.map(c => {
    const held = inside(n, c.id), v = n.coins[c.id]
    const said = [...onDesk(c, held), held && inIt(c, held), held && read(held.read, held.priced, held.kind), held && counted([held]), v?.last && lastTrade(v), v?.lastOther && day(Date.parse(v.lastOther))]
    for (const text of said) if (text) assert.doesNotMatch(text, DAFT, c.id)
    return held
  })
  const each = change => ({ ...good, coins: Object.fromEntries(Object.entries(good.coins).map(([id, v]) => [id, change(v)])) }), every = value => each(v => Object.fromEntries(Object.keys(v).map(k => [k, value])))
  const top = more => ({ ...good, ...more }), dates = value => ({ solUsdRead: value, ethUsdRead: value, bnbUsdRead: value })
  for (const nothing of [null, undefined, '', 'hello', 5, true, [], {}, { coins: null }, { coins: 'x' }]) assert.equal(tidy(nothing), null)
  for (const useless of [each(() => null), each(() => 5), each(() => []), each(() => 'x'), every('abc'), every(null), every(-3), every(1e30), every([]), every({}), top({ coins: [1, 2, 3] }), top({ solUsd: 'lots', ethUsd: 0, bnbUsd: -5 }), top({ solUsd: null, ethUsd: NaN, bnbUsd: Infinity }), top(dates('noon')), top(dates(5)), each(v => ({ ...v, read: 'yesterday' })), each(v => ({ ...v, read: 7 }))])
    assert.deepEqual(say(tidy(useless)).filter(Boolean), [], JSON.stringify(useless).slice(0, 200))
  // The money's all right in these, and only the rest of it is wrong.
  for (const bad of ['x', 3, null, {}, '2099-01-01T00:00:00Z', '<b>hi</b>']) {
    const n = tidy(each(v => ({ ...v, last: bad, byUs: true, lastOther: bad, others: bad === 3 ? 3 : 'x' })))
    assert.equal(say(n).filter(Boolean).length, 67)
    for (const v of Object.values(n.coins)) { assert.deepEqual([v.last, v.lastOther, v.others], [null, null, null]); assert.ok(!('byUs' in v)) }
  }
  // Only a plain yes or no says whose a trade was.
  for (const bad of ['true', 'x', 0, 1, null, [], {}]) {
    const { byUs, ...rest } = good.coins.UNDO, { UNDO } = tidy({ ...good, coins: { UNDO: { ...rest, last: good.read, byUs: bad } } }).coins
    assert.deepEqual(UNDO, { ...rest, last: good.read }); assert.equal(lastTrade(UNDO), day(at))
  }
  // One that's broken, and everybody else is as they were.
  const { PING, ...others } = tidy({ ...good, coins: { ...good.coins, PING: { sol: 'x' }, constructor: 5, SOMEBODY: null } }).coins, { PING: was, ...rest } = good.coins
  assert.equal(PING, undefined); assert.ok(was); assert.deepEqual(others, rest)
})

test('nobody has more change than fits in their window, however much there is of it', () => {
  let counted = 0
  for (const row of [...tower(floors).rows, ...basement(floors).rows]) for (const spot of row.spots) {
    const c = scene.cell(spot, row, find(spot.id)), own = inside(full, spot.id)?.cents || 0
    for (const cents of [own, 1, 94, 2499, 28894, 98894, 412394, 1288894]) {
      scene.change(c, cents)
      if (!cents) { assert.equal(c.coins, null); continue }
      const [x] = scene.pocket(c), { pieces } = c.coins
      assert.equal(pieces.reduce((sum, p) => sum + p.v * (p.thud ? 10 : 1), 0), cents, `${c.id}, ${cents}`)
      for (const p of pieces) assert.ok(x + p.x >= 0 && x + p.x + p.w <= c.w, `${c.id}, ${cents}: a ${p.v} at ${x + p.x}, and the window's ${c.w} wide`)
      counted++
    }
  }
  assert.ok(counted > 400)
})

test('a file never says we hold some of a coin that has all left, and owns up to the fee when there is one', () => {
  // The office is down as the maker of everything made on pump.fun, of DESKPAY and of the four new desks, and
  // whoever that is gets a little of every trade. We looked at each of them on the chain. Nobody pays anybody
  // for the old ones.
  const paid = []
  for (const c of staff) {
    const none = c.kind === 'old' && c.out === c.made, fee = c.kind !== 'old'
    assert.equal(promise(c), `we made this coin, ${none ? "we don't hold any" : 'we hold some'}, ${fee ? "we get a small fee when it's traded, " : ''}and it promises nothing.`, c.id)
    if (c.kind === 'old') assert.equal(wentOut(c) === 'none of them.', c.out === 0, c.id)
    if (fee) paid.push(c)
  }
  assert.equal(paid.length, 67)
  assert.equal(wentOut(find('CALI')), 'all 10,000 of them.')
  assert.equal(wentOut(find('HAMBURGER')), '203 of them.')
})

test('a window that is sent to somebody says where the coin is not offered', () => {
  for (const c of staff) {
    const { title, text, url } = sending(c, 'https://officenoun.fun/#' + encodeURIComponent(c.id))
    assert.ok(title && text.includes(c.line) && url.startsWith('https://officenoun.fun/#'), c.id)
    if (c.note) assert.ok(text.endsWith(`${c.note}.`), c.id)
  }
  assert.equal(staff.filter(c => c.note).length, 5)
})

test('everybody says who they are once', () => {
  for (const c of staff) {
    const name = c.name.replace(/^(a|an|the) /, '')
    assert.equal(subtitle(c).split(name).length, 2, subtitle(c))
    // Their file has their name over the line already. It says the rest of it, and there always is some.
    assert.ok(c.line.endsWith(joke(c)) && joke(c).length > 9, c.id)
    // A sentence can have the name in it. But the name's never all that the first one says, there or on the board.
    for (const said of [joke(c), joke(c, [c.name])]) for (const end of ['.', '?', '!', ' desk.']) assert.ok(!said.replace(/^(a|an|the) /, '').startsWith(name + end), `${c.name}: ${said}`)
  }
  assert.equal(subtitle(find('MODEL')), 'the model. a little house, not a listing.')
  assert.equal(joke(find('MODEL')), 'a little house, not a listing.')
  assert.equal(subtitle(find('CIRCLEBACK')), "let's circle back. we won't.")
  assert.equal(joke(find('CIRCLEBACK')), "let's circle back. we won't.")
  assert.equal(subtitle(find('DRAFTING')), 'the drafting desk. final, final two, final this time.')
  assert.equal(joke(find('DRAFTING')), 'final, final two, final this time.')
  assert.equal(subtitle(find('OFFICENOUN')), 'office noun. the main one, on pump.fun. it got the corner office.')
  // The board doesn't have what a Chinese name means on it, so there the line has to say it.
  const goat = staff.find(c => c.say && joke(c) !== c.line)
  assert.equal(joke(goat, [goat.name]), goat.line)
})

test('a caption never gives an amount without its sol and when it was read, or one we could not read', () => {
  for (const c of staff) {
    const held = inside(full, c.id), [money, small, note] = onDesk(c, held && { ...held, read: Date.now() - 60000 })
    assert.equal(note, c.note ? `${c.note}.` : '', c.id)
    if (c.kind === 'old') { assert.deepEqual([money, small], ['nothing on the desk.', ''], c.id); continue }
    assert.equal(money, `${held.much > 0 ? held.cents < 1 ? 'less than a cent' : cash(held.cents) : 'nothing'} ${c.kind === 'pool' ? 'in its own pool' : 'on the desk'}.`, c.id)
    if (held.much > 0) assert.match(small, new RegExp(`^[\\d.]+ ${c.kind !== 'desk' ? 'sol' : c.chain === 'BNB Chain' ? 'bnb' : 'eth'} at \\d+:\\d\\d\u00a0[ap]m\\.$`), c.id)
    assert.deepEqual(onDesk(c, null), ['', '', note], c.id)
  }
  const ping = find('PING'), was = Date.now() - 1000, old = Date.parse('2026-12-26T05:50:00Z'), sol = (much, read) => onDesk(ping, { much, kind: 'sol', cents: Math.round(much * 6000), read })
  assert.equal(sol(0.0118, was)[1], `0.0118 sol at ${clock(was)}.`)
  assert.equal(sol(0.0118, old)[1], `0.0118 sol on ${day(old)}.`)
  assert.equal(sol(0.0001, old)[0], '1 cent on the desk.')
  assert.equal(sol(0.00001, old)[0], 'less than a cent on the desk.')
  assert.deepEqual(sol(0, old).slice(0, 2), ['nothing on the desk.', ''])
  assert.equal(onDesk(find('OFFICENOUN'), { much: 107.373120065, kind: 'sol', cents: 639944, read: was })[0], '$6,399.44 in its own pool.')
})

test('a time says whose it is, to anybody whose own clock says something else', () => {
  let looked = 0
  everywhere(said => { looked++; assert.equal(read(at, at, 'sol'), `read at 1:20\u00a0am on ${readAt(at).split(' on ')[1]}${said}.`) })
  assert.equal(looked, 3)
})

test('the clock in the lobby is on El Segundo time, wherever it is being looked at from', () => everywhere(() => {
  assert.deepEqual(wall(at), [1, 20])
  assert.deepEqual(wall(before), [21, 50])
  assert.deepEqual(wall(Date.parse('2026-07-04T07:05:00Z')), [0, 5])
}))

test('an old price is not passed off as a new one', () => everywhere(said => {
  assert.equal(read(at, at - 60000, 'sol'), `read at ${readAt(at)}${said}.`)
  for (const kind of ['sol', 'eth', 'bnb']) assert.equal(read(at, before, kind), `read at ${readAt(at)}${said}. the price of ${kind} is from ${readAt(before)}.`)
}))

test('the tin owns up when some of it was counted long before the rest', () => everywhere(said => {
  const desk = (read, priced = at, kind = 'sol') => ({ kind, read, priced })
  assert.equal(counted([desk(at), desk(at - 9000)]), `counted at ${readAt(at)}${said}.`)
  assert.equal(counted([desk(at), desk(before)]), `counted at ${readAt(at)}${said}. some of it hasn't been counted since ${readAt(before)}.`)
  assert.equal(counted([desk(at, before), desk(at, before)]), `counted at ${readAt(at)}${said}. the price of sol is from ${readAt(before)}.`)
  assert.equal(counted([desk(at), desk(at, before, 'eth'), desk(at, at, 'bnb'), desk(at, before, 'eth')]), `counted at ${readAt(at)}${said}. the price of eth is from ${readAt(before)}.`)
}))

test('nobody says that a pool is all the money there is, because other people can make one too', () => {
  const says = (id, much, cents) => inIt(find(id), { much, cents })
  assert.equal(says('OFFICENOUN', 104.2, 622277), "$6,222.77. that's the sol in its own pool. we don't count the ones other people have made.")
  assert.equal(says('PING', 0.0118, 71), "71 cents. that's all the money really in it.")
  assert.equal(says('PING', 0.0001, 0), "less than a cent. that's all the money really in it.")
  assert.equal(says('PING', 0, 0), "nothing. there's no money in it.")
  // The office is holding one pool itself, so that one has to own up.
  assert.deepEqual(staff.filter(c => /take it out/.test(says(c.id, 0.0645, 9972))).map(c => c.id), ['OFFICEDESK-ETHEREUM'])
  assert.equal(says('OFFICEDESK-ETHEREUM', 0.0645, 9972), "$99.72. that's all the money really in it, and the office could take it out.")
  const print = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(print, /that's all there is, apart from any pool somebody else has made\./)
})

test('the last trade says whose it was when we know, and only the day when we do not', () => everywhere(() => {
  const last = '2026-12-28T07:30:00Z'
  assert.equal(lastTrade({ last, byUs: true }), `${day(Date.parse(last))}. that was us.`)
  assert.equal(lastTrade({ last, byUs: false }), `${day(Date.parse(last))}. that was somebody else.`)
  assert.equal(lastTrade({ last }), day(Date.parse(last)))
  assert.match(day(Date.parse(last)), /^december 27\b/) // it was still the day before in El Segundo
}))

test('the line about the owl takes you where he is, or where he is about to be', () => {
  const asFloor = r => ({ floor: r.floor, cells: r.spots }), up = tower(floors).rows.map(asFloor).reverse(), down = basement(floors).rows.map(asFloor).reverse()
  const guard = makeGuard([...down, { floor: 'street', cells: [] }, ...up]), all = [...up, ...down].map(r => r.floor), seen = new Set()
  for (let t = 0; t < ROUND; t += 250) {
    const said = guard.where(t), to = guard.bound(t), on = guard.at(t)
    assert.ok(to === 'street' || all.includes(to), `${said} ${to}`)
    if (/ on \d/.test(said)) assert.equal(said, `the owl's on ${to}.`)
    else if (/desk/.test(said)) assert.equal(to, 'street')
    else if (/basement/.test(said)) assert.match(to, /^B/)
    else assert.equal(guard.at([...Array(120)].map((_, i) => t + i * 250).find(later => !['stairs', 'lift'].includes(guard.at(later).kind))).floor, to)
    seen.add(on.kind)
  }
  for (const kind of ['desk', 'walk', 'look', 'stairs', 'lift']) assert.ok(seen.has(kind), kind)
})

test('what is still dark is counted, and it says where', () => {
  const said = (...how) => { const { text, link } = stillDark(...how); return `${text} ${link}` }
  assert.equal(said(1, 1, '9', false), "one still dark. it's on 9.")
  assert.equal(said(1, 1, 'B2', true), "one still dark. it's in the basement, with the owl.")
  assert.equal(said(4, 4, '10', true), "four still dark. they're on 10, with the owl.")
  assert.equal(said(6, 1, '13', false), "six still dark. one's on 13.")
  assert.equal(said(23, 5, '2', false), 'twenty-three still dark. five are on 2.')
})

// What the page says about a coin, and how it counts.

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { makeGuard } from '../js/guard.js'
import { change, inside, together } from '../js/money.js'
import { ROUND } from '../js/owl.js'
import { basement, tower } from '../js/plan.js'
import * as scene from '../js/scene.js'
import { amount, cash, clock, counted, day, inIt, joke, onDesk, promise, read, readAt, sending, stillDark, subtitle, wall, wentOut } from '../js/words.js'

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
  }
  assert.equal(subtitle(find('MODEL')), 'the model. a little house, not a listing.')
  assert.equal(joke(find('MODEL')), 'a little house, not a listing.')
  assert.equal(subtitle(find('CIRCLEBACK')), "let's circle back. we won't.")
  assert.equal(joke(find('CIRCLEBACK')), "let's circle back. we won't.")
})

test('a caption never gives an amount without its sol and when it was read, or one we could not read', () => {
  for (const c of staff) {
    const held = inside(full, c.id), [money, small, note] = onDesk(c, held && { ...held, read: Date.now() - 60000 })
    assert.equal(note, c.note ? `${c.note}.` : '', c.id)
    if (c.kind === 'old') { assert.deepEqual([money, small], ['nothing on the desk.', ''], c.id); continue }
    assert.equal(money, `${held.much > 0 ? held.cents < 1 ? 'less than a cent' : cash(held.cents) : 'nothing'} on the desk.`, c.id)
    if (held.much > 0) assert.match(small, new RegExp(`^[\\d.]+ ${c.kind !== 'desk' ? 'sol' : c.chain === 'BNB Chain' ? 'bnb' : 'eth'} at \\d+:\\d\\d\u00a0[ap]m\\.$`), c.id)
    assert.deepEqual(onDesk(c, null), ['', '', note], c.id)
  }
  const ping = find('PING'), was = Date.now() - 1000, old = Date.parse('2026-12-26T05:50:00Z'), sol = (much, read) => onDesk(ping, { much, kind: 'sol', cents: Math.round(much * 6000), read })
  assert.equal(sol(0.0118, was)[1], `0.0118 sol at ${clock(was)}.`)
  assert.equal(sol(0.0118, old)[1], `0.0118 sol on ${day(old)}.`)
  assert.equal(sol(0.0001, old)[0], '1 cent on the desk.')
  assert.equal(sol(0.00001, old)[0], 'less than a cent on the desk.')
  assert.deepEqual(sol(0, old).slice(0, 2), ['nothing on the desk.', ''])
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

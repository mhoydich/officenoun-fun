// What the page says about a coin, and how it counts.

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { makeGuard } from '../js/guard.js'
import { centsOf, change, together } from '../js/money.js'
import { ROUND } from '../js/owl.js'
import { basement, tower } from '../js/plan.js'
import * as scene from '../js/scene.js'
import { cash, clock, counted, day, inIt, joke, onDesk, promise, read, readAt, sending, stillDark, subtitle, wall, wentOut } from '../js/words.js'

const json = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const { staff, floors } = json('../data/staff.json'), now = json('../data/now.json')
const find = id => staff.find(c => c.id === id)
const at = Date.parse('2026-12-29T09:20:00Z'), before = Date.parse('2026-12-26T05:50:00Z')

// A clock somewhere else, and what's said to whoever has it. Ours is in El Segundo, and GitHub's computers are on UTC.
const CLOCKS = { 'America/Los_Angeles': '', UTC: ', el segundo time', 'Asia/Tokyo': ', el segundo time' }
function everywhere(look) {
  const own = process.env.TZ
  try { for (const [zone, said] of Object.entries(CLOCKS)) { process.env.TZ = zone; look(said) } } finally { if (own === undefined) delete process.env.TZ; else process.env.TZ = own }
}

test('the tin has exactly what the desks add up to', () => {
  const desks = staff.filter(c => c.kind === 'curve' && now.coins[c.id]).map(c => now.coins[c.id].sol)
  const pieces = desks.flatMap(sol => change(centsOf(sol, now.solUsd)))
  assert.ok(desks.length > 50)
  assert.equal(together(desks, now.solUsd), pieces.reduce((sum, p) => sum + p.v * p.n, 0))
  // Three desks with 0.4 of a cent have nothing on them, so there's nothing in the tin either.
  assert.equal(together([0.004, 0.004, 0.004], 1), 0)
})

test('nobody has more change than fits in their window, however much there is of it', () => {
  let counted = 0
  for (const row of [...tower(floors).rows, ...basement(floors).rows]) for (const spot of row.spots) {
    const c = scene.cell(spot, row, find(spot.id)), held = now.coins[spot.id], own = held ? centsOf(held.sol, now.solUsd) : 0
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

test('a file never says we hold some of a coin that has all left', () => {
  for (const c of staff) {
    const none = c.kind === 'old' && c.out === c.made
    assert.equal(promise(c), `we made this coin, ${none ? "we don't hold any" : 'we hold some'}, and it promises nothing.`, c.id)
    if (c.kind === 'old') assert.equal(wentOut(c) === 'none of them.', c.out === 0, c.id)
  }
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
    const held = now.coins[c.id], [money, small, note] = onDesk(c, held && { ...held, read: new Date(Date.now() - 60000).toISOString() }, now.solUsd)
    assert.equal(note, c.note ? `${c.note}.` : '', c.id)
    if (c.kind === 'old') { assert.deepEqual([money, small], ['nothing on the desk.', ''], c.id); continue }
    assert.equal(money, `${cash(centsOf(held.sol, now.solUsd))} on the desk.`, c.id)
    assert.match(small, /^[\d.]+ sol at \d+:\d\d\u00a0[ap]m\.$/, c.id)
    assert.deepEqual([onDesk(c, undefined, now.solUsd), onDesk(c, held, undefined)], [['', '', note], ['', '', note]], c.id)
  }
  const ping = find('PING'), was = Date.now() - 1000, old = '2026-12-26T05:50:00Z'
  assert.equal(onDesk(ping, { sol: 0.0118, read: new Date(was).toISOString() }, 60)[1], `0.0118 sol at ${clock(was)}.`)
  assert.equal(onDesk(ping, { sol: 0.0118, read: old }, 60)[1], `0.0118 sol on ${day(Date.parse(old))}.`)
  assert.equal(onDesk(ping, { sol: 0.0001, read: old }, 60)[0], '1 cent on the desk.')
  assert.equal(onDesk(ping, { sol: 0.00001, read: old }, 60)[0], 'less than a cent on the desk.')
  assert.deepEqual(onDesk(ping, { sol: 0, read: old }, 60).slice(0, 2), ['nothing on the desk.', ''])
})

test('a time says whose it is, to anybody whose own clock says something else', () => {
  let looked = 0
  everywhere(said => { looked++; assert.equal(read(at, at), `read at 1:20\u00a0am on ${readAt(at).split(' on ')[1]}${said}.`) })
  assert.equal(looked, 3)
})

test('the clock in the lobby is on El Segundo time, wherever it is being looked at from', () => everywhere(() => {
  assert.deepEqual(wall(at), [1, 20])
  assert.deepEqual(wall(before), [21, 50])
  assert.deepEqual(wall(Date.parse('2026-07-04T07:05:00Z')), [0, 5])
}))

test('an old price of SOL is not passed off as a new one', () => everywhere(said => {
  assert.equal(read(at, at - 60000), `read at ${readAt(at)}${said}.`)
  assert.equal(read(at, before), `read at ${readAt(at)}${said}. the price of sol is from ${readAt(before)}.`)
}))

test('the tin owns up when some of it was counted long before the rest', () => everywhere(said => {
  assert.equal(counted([at, at - 9000], at), `counted at ${readAt(at)}${said}.`)
  assert.equal(counted([at, before], at), `counted at ${readAt(at)}${said}. some of it hasn't been counted since ${readAt(before)}.`)
  assert.equal(counted([at, at], before), `counted at ${readAt(at)}${said}. the price of sol is from ${readAt(before)}.`)
}))

test('nobody says that a pool is all the money there is, because other people can make one too', () => {
  assert.equal(inIt(104.2, 622277, true), "$6,222.77. that's the sol in its own pool. we don't count the ones other people have made.")
  assert.equal(inIt(0.0118, 71, false), "71 cents. that's all the money really in it.")
  assert.equal(inIt(0.0001, 0, false), "less than a cent. that's all the money really in it.")
  assert.equal(inIt(0, 0, false), "nothing. there's no money in it.")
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

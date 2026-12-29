// What the page says about a coin, and how it counts.

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { centsOf, change, together } from '../js/money.js'
import { counted, inIt, joke, promise, read, readAt, sending, subtitle, wentOut } from '../js/words.js'

const json = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const { staff } = json('../data/staff.json'), now = json('../data/now.json')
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

test('a time says whose it is, to anybody whose own clock says something else', () => {
  let looked = 0
  everywhere(said => { looked++; assert.equal(read(at, at), `read at 1:20\u00a0am on ${readAt(at).split(' on ')[1]}${said}.`) })
  assert.equal(looked, 3)
})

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

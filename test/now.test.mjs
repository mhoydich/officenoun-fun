// The numbers on file make sense, and numbers that don't are turned away.
//
// These run before every time the site goes up, on numbers that were read a moment ago. So nothing in here
// may fail just because something surprising but true has happened, or the site would stop on the day it
// got interesting.

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { kindOf, problemsWith } from '../tools/sane.mjs'
import { written } from '../tools/read.mjs'

const file = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const list = JSON.parse(file('../data/staff.json')), text = file('../data/now.json'), now = JSON.parse(text)
const DAY = 24 * 60 * 60 * 1000
const read = list.staff.filter(kindOf), desks = read.filter(c => c.kind === 'desk')

test('the numbers on file make sense', t => {
  assert.deepEqual(problemsWith(now, list, { missing: true }), [])
  // Somebody new may not have been read yet. The page says so itself, and a push shouldn't have to wait.
  const waiting = read.filter(c => !now.coins[c.id]).map(c => c.id)
  if (waiting.length) t.diagnostic(`not read yet: ${waiting.join(', ')}`)
})

test('they are laid out as the page expects, one coin to a line', () => {
  // Until somebody has read what an ETH or a BNB costs, there's nothing about it.
  assert.deepEqual(Object.keys(now), ['read', 'solUsd', 'solUsdRead', 'ethUsd', 'ethUsdRead', 'bnbUsd', 'bnbUsdRead', 'coins'].filter(key => !/^(eth|bnb)/.test(key) || key in now))
  for (const [id, n] of Object.entries(now.coins)) {
    const c = read.find(c => c.id === id), desk = c.kind === 'desk'
    // A desk on another chain has a mark as well, and leaves out its last trade when nobody can say when that was.
    // Whose the last trade was comes right after it, for anybody we're certain about.
    assert.deepEqual(Object.keys(n), [kindOf(c), 'others', ...(desk && !('last' in n) ? [] : ['last']), ...('byUs' in n ? ['byUs'] : []), 'lastOther', 'read', ...(desk ? ['mark'] : [])], id)
  }
  assert.equal(text, written(now))
})

test('three kinds of money', () => {
  assert.deepEqual(desks.map(c => [c.id, kindOf(c)]), [['OFFICEDESK-ROBINHOOD', 'eth'], ['OFFICEDESK-BASE', 'eth'], ['OFFICEDESK-BNB', 'bnb'], ['OFFICEDESK-ETHEREUM', 'eth']])
  for (const c of list.staff) if (c.kind !== 'desk') assert.equal(kindOf(c), c.kind === 'old' ? null : 'sol', c.id)
})

test("numbers that can't be right are turned away", () => {
  // Everybody with something in it, so there's something to spoil. Whoever hasn't been read borrows a neighbour's.
  const clock = Date.parse(now.read) + 60000, solana = read.find(c => c.kind === 'curve').id, desk = desks[0].id, when = now.read
  const some = c => ({ [kindOf(c)]: 0.05, others: 0, last: c.started, lastOther: null, read: when, ...(c.kind === 'desk' && { mark: '1' }) })
  const good = () => structuredClone({ ...now, ethUsd: 1545.3, ethUsdRead: when, bnbUsd: 459.27, bnbUsdRead: when, coins: Object.fromEntries(read.map(c => [c.id, now.coins[c.id] || some(c)])) })
  const later = new Date(clock + DAY).toISOString().slice(0, 19) + 'Z'
  const BAD = {
    'below zero': (n, c, kind) => { c[kind] = -0.1 }, 'far too much': (n, c, kind) => { c[kind] = 5e6 }, 'not a number': (n, c, kind) => { c[kind] = null }, 'words': (n, c, kind) => { c[kind] = '0.1' },
    "somebody else's kind of money": (n, c, kind) => { delete c[kind]; c[kind === 'sol' ? 'eth' : 'sol'] = 0.1 }, 'two kinds of money': (n, c, kind) => { c[kind === 'bnb' ? 'eth' : 'bnb'] = 0.1 },
    'more than all of it': (n, c) => { c.others = 1.01 }, 'less than none of it': (n, c) => { c.others = -0.01 }, 'no share at all': (n, c) => { delete c.others },
    'read tomorrow': (n, c) => { c.read = later }, 'read never': (n, c) => { c.read = null }, 'a time nobody can read': (n, c) => { c.read = 'yesterday' },
    'traded before it was made': (n, c) => { c.last = '2020-01-01T00:00:00Z' }, 'traded after it was read': (n, c) => { c.last = later },
    'traded by somebody else but by nobody': (n, c) => { c.last = null; c.lastOther = c.read }, "somebody else's trade is days old": (n, c) => { c.lastOther = c.last = '2026-12-20T00:00:00Z' },
    'no word about somebody else': (n, c) => { delete c.lastOther },
    'maybe by us': (n, c) => { c.byUs = 'maybe' }, 'by nobody knows whom': (n, c) => { c.byUs = null }, 'by us, but never': (n, c) => { c.last = c.lastOther = null; c.byUs = true },
    'free sol': n => { n.solUsd = 0 }, 'no price': n => { n.solUsd = null }, 'no price time': n => { n.solUsdRead = null }, 'no time': n => { n.read = '' },
    'free eth': n => { n.ethUsd = 0 }, 'an eth for nothing': n => { n.ethUsd = null }, 'an eth from no time at all': n => { delete n.ethUsdRead }, 'only the time of a bnb': n => { delete n.bnbUsd }, 'a bnb for a million': n => { n.bnbUsd = 1e6 },
    'a coin we never made': (n, c) => { n.coins.SOMEBODY = c }, 'one of the old ones': (n, c) => { n.coins.HELLO = c }, 'somebody missing': (n, c, kind, id) => { delete n.coins[id] },
  }
  const wrong = (change, id) => { const n = good(); change(n, n.coins[id], kindOf(read.find(c => c.id === id)), id); return problemsWith(n, list, { clock }).length }
  assert.deepEqual(problemsWith(good(), list, { clock }), [])
  for (const id of [solana, desk, 'OFFICEDESK-BNB']) for (const [what, change] of Object.entries(BAD)) assert.ok(wrong(change, id) > 0, `${id}: ${what}`)
  // A curve can't have very much in it, and a pool can.
  for (const [id, much, bad] of [[solana, 500, true], ['OFFICEDESK-BNB', 500, true], [desk, 500, false], ['OFFICENOUN', 500, false]]) assert.equal(wrong((n, c, kind) => { c[kind] = much }, id) > 0, bad, id)
  // Whose the last trade was can be ours, or somebody else's, or left out.
  for (const id of [solana, desk]) for (const said of [{ byUs: true }, { byUs: false }, {}]) assert.equal(wrong((n, c) => { delete c.byUs; Object.assign(c, { last: c.read, lastOther: null }, said) }, id), 0, id)
  // Only a desk may say nothing about its last trade, and it always has to have a mark.
  const lost = (n, c) => { delete c.last; delete c.byUs }
  assert.equal(wrong(lost, desk), 0); assert.ok(wrong(lost, solana) > 0)
  for (const mark of [undefined, '', 5]) assert.ok(wrong((n, c) => { c.mark = mark }, desk) > 0)
  for (const nothing of [null, undefined, 'no', {}, []]) assert.ok(problemsWith(nothing, list, { clock }).length > 0)
})

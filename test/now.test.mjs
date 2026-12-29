// The numbers on file make sense, and numbers that don't are turned away.
//
// These run before every time the site goes up, on numbers that were read a moment ago. So nothing in here
// may fail just because something surprising but true has happened, or the site would stop on the day it
// got interesting.

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { problemsWith } from '../tools/sane.mjs'
import { written } from '../tools/read.mjs'

const file = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const list = JSON.parse(file('../data/staff.json')), text = file('../data/now.json'), now = JSON.parse(text)
const DAY = 24 * 60 * 60 * 1000
const onSolana = list.staff.filter(c => c.chain === 'Solana')

test('the numbers on file make sense', t => {
  assert.deepEqual(problemsWith(now, list, { missing: true }), [])
  // Somebody new may not have been read yet. The page says so itself, and a push shouldn't have to wait.
  const waiting = onSolana.filter(c => !now.coins[c.id]).map(c => c.id)
  if (waiting.length) t.diagnostic(`not read yet: ${waiting.join(', ')}`)
})

test('they are laid out as the page expects, one coin to a line', () => {
  assert.deepEqual(Object.keys(now), ['read', 'solUsd', 'solUsdRead', 'coins'])
  for (const [id, c] of Object.entries(now.coins)) assert.deepEqual(Object.keys(c), ['sol', 'others', 'last', 'lastOther', 'read'], id)
  assert.equal(text, written(now))
})

test("numbers that can't be right are turned away", () => {
  const clock = Date.parse(now.read) + 60000, id = onSolana[1].id, whole = Object.fromEntries(onSolana.map(c => [c.id, now.coins[c.id] || now.coins[id]]))
  const good = () => structuredClone({ ...now, coins: whole }), later = new Date(clock + DAY).toISOString().slice(0, 19) + 'Z'
  const wrong = change => { const n = good(); change(n, n.coins[id]); return problemsWith(n, list, { clock }).length }
  assert.equal(wrong(() => {}), 0)
  const BAD = {
    'below zero': (n, c) => { c.sol = -0.1 }, 'far too much for a curve': (n, c) => { c.sol = 500 }, 'not a number': (n, c) => { c.sol = null }, 'words': (n, c) => { c.sol = '0.1' },
    'more than all of it': (n, c) => { c.others = 1.01 }, 'less than none of it': (n, c) => { c.others = -0.01 }, 'no share at all': (n, c) => { delete c.others },
    'read tomorrow': (n, c) => { c.read = later }, 'read never': (n, c) => { c.read = null }, 'a time nobody can read': (n, c) => { c.read = 'yesterday' },
    'traded before it was made': (n, c) => { c.last = '2020-01-01T00:00:00Z' }, 'traded after it was read': (n, c) => { c.last = later },
    'traded by somebody else but by nobody': (n, c) => { c.last = null; c.lastOther = c.read }, "somebody else's trade is days old": (n, c) => { c.lastOther = c.last = '2026-12-20T00:00:00Z' },
    'free sol': n => { n.solUsd = 0 }, 'no price': n => { n.solUsd = null }, 'no price time': n => { n.solUsdRead = null }, 'no time': n => { n.read = '' },
    'a coin we never made': (n, c) => { n.coins.SOMEBODY = c }, 'one of the old ones': (n, c) => { n.coins.HELLO = c }, 'somebody missing': n => { delete n.coins[id] },
  }
  for (const [what, change] of Object.entries(BAD)) assert.ok(wrong(change) > 0, what)
  for (const nothing of [null, undefined, 'no', {}, []]) assert.ok(problemsWith(nothing, list, { clock }).length > 0)
})

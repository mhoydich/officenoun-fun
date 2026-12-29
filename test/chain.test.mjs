// Are we looking in the right place on the chain, and reading what's there correctly?

import test from 'node:test'
import assert from 'node:assert/strict'
import { ORCA_SOL, PYTH_SOL, PROGRAM, clockIn, placeOf, priceOfSol, toAddress, toBytes, whatsInIt } from '../tools/chain.mjs'
import { OFFICE } from '../tools/read.mjs'
import { accounts, put, saved, staff } from './pretend.mjs'

const bytes = account => Buffer.from(account.data[0], 'base64')
const at = (account, from) => toAddress(bytes(account).subarray(from, from + 32))

test('an address and its bytes are the same thing', () => {
  for (const a of ['11111111111111111111111111111111', ...Object.values(PROGRAM), ...staff.staff.map(c => c.address)]) assert.equal(toAddress(toBytes(a)), a)
  assert.throws(() => toBytes('0OIl')) // four letters no address uses
  assert.throws(() => toBytes('z'.repeat(50)))
})

for (const c of staff.staff) {
  const place = placeOf(c, OFFICE)

  // We work out where a coin keeps things. The real accounts say whose they are, so they can tell us
  // whether we worked it out right.
  test(`${c.id} keeps its coins where we think`, () => {
    const got = accounts()
    assert.equal(at(got[place.vault], 0), c.address)
    assert.equal(at(got[place.ours], 0), c.address)
    if (place.type === 'meteora') {
      assert.equal(at(got[place.curve], 136), c.address)
      assert.equal(at(got[place.curve], 168), place.vault)
      assert.equal(at(got[place.curve], 200), place.solVault)
    } else assert.equal(at(got[place.vault], 32), place.curve)
  })

  test(`${c.id} has in it what it should`, () => {
    const { sol, others } = whatsInIt(place, accounts())
    assert.deepEqual({ sol, others }, saved.coins[c.id].says)
  })

  test(`${c.id} is left alone when something's off`, () => {
    for (const part of ['mint', 'curve', 'vault', 'ours', 'solVault']) if (place[part]) {
      const gone = accounts(), swapped = accounts()
      gone[place[part]] = null; swapped[place[part]] = { ...swapped[place[part]], owner: PROGRAM.orca }
      assert.throws(() => whatsInIt(place, gone), undefined, `no ${part}`)
      assert.throws(() => whatsInIt(place, swapped), undefined, `somebody else's ${part}`)
    }
    const other = accounts(), odd = staff.staff.find(o => o !== c && placeOf(o, OFFICE).type === place.type)
    if (odd) { other[place.vault] = other[placeOf(odd, OFFICE).vault]; assert.throws(() => whatsInIt(place, other), /another coin/) }
    const many = accounts()
    put(many, place.vault, 64, 2n ** 62n)
    assert.throws(() => whatsInIt(place, many), /don't add up/)
  })
}

test("nobody else has any means nobody, down to a millionth of a coin", () => {
  const place = placeOf(staff.staff.find(s => s.id === 'REPLYALL'), OFFICE), got = accounts()
  assert.equal(whatsInIt(place, got).others, 0)
  put(got, place.vault, 64, bytes(got[place.vault]).readBigUInt64LE(64) - 1n)
  assert.ok(whatsInIt(place, got).others > 0)
})

test('a coin that has left its curve says so', () => {
  const place = placeOf(staff.staff.find(s => s.id === 'REPLYALL'), OFFICE), got = accounts()
  put(got, place.curve, 48, 1, 'writeUInt8')
  assert.throws(() => whatsInIt(place, got), /left its curve/)
})

test('fees waiting in the pool are not part of what is in it', () => {
  const place = placeOf(staff.staff.find(s => s.kind === 'pool'), OFFICE), got = accounts(), before = whatsInIt(place, got).sol
  put(got, place.curve, 271, 2e9); put(got, place.curve, 279, 1e9)
  assert.ok(Math.abs(before - whatsInIt(place, got).sol - 3) < 1e-9)
})

test('the clock and the price of SOL', () => {
  const got = accounts(), now = clockIn(got)
  assert.equal(now, saved.says.clock)
  assert.equal(priceOfSol(got, now), saved.says.pyth)
})

test('no price when the two disagree, or when it is old, or when it is the price of something else', () => {
  const now = saved.says.clock, change = (...args) => { const got = accounts(); put(got, ...args); return got }
  const level = Math.round(saved.says.pyth * 1e8)
  assert.equal(priceOfSol(change(PYTH_SOL, 73, Math.round(level * 1.02)), now), Math.round(saved.says.pyth * 102) / 100)
  for (const off of [1.04, 0.96, 0, 1000]) assert.throws(() => priceOfSol(change(PYTH_SOL, 73, Math.round(level * off)), now), /don't agree/)
  assert.throws(() => priceOfSol(accounts(), now + 16 * 60), /minutes old/)
  assert.throws(() => priceOfSol(change(PYTH_SOL, 41, 0, 'writeUInt8'), now), /isn't Pyth's/)
  assert.throws(() => priceOfSol(change(ORCA_SOL, 101, 0, 'writeUInt8'), now), /isn't Orca's/)
})

// Whose lights a finger or a mouse puts on.

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { between, setOffFrom, wasTap } from '../js/finger.js'
import { PITCH, WIDE, basement, tower } from '../js/plan.js'

const { floors } = JSON.parse(readFileSync(new URL('../data/staff.json', import.meta.url), 'utf8'))
const [up, down] = [tower, basement].map(plan => plan(floors).rows.map(r => ({ ...r, list: r.spots })))
const met = (rows, a, b, slack) => between(rows, a, b, slack).map(c => c.id)

test('a wipe goes past everybody on the floor once, when all we heard was where it started and where it ended', () => {
  for (const rows of [up, down]) for (const row of rows) {
    const left = { x: 2, y: row.y + 12 }, right = { x: WIDE - 2, y: row.y + 20 }, all = row.list.map(c => c.id)
    assert.deepEqual(met(rows, left, right, 22), all, row.floor)
    assert.deepEqual(met(rows, right, left, 22), [...all].reverse(), row.floor)
  }
})

test("a mouse has still been past everybody when the page was too busy to notice, and it's only from where it was", () => {
  const row = up.find(r => r.list.length === 5), y = row.y + 12, spot = e => ({ x: e.clientX, y: e.clientY }), all = row.list.map(c => c.id)
  const f = { mouse: true, at: { x: 10, y }, last: { clientX: 10, clientY: y }, seen: 0 }
  for (const now of [8, 250, 251, 5000]) assert.deepEqual(met(up, setOffFrom(f, now, spot), { x: WIDE - 10, y }, 1), all, `${now} ms later`)
  // The page has gone up three floors under a mouse that was resting. Nobody on those three gets woken up for it.
  const gone = e => ({ x: e.clientX, y: e.clientY + 3 * PITCH }), third = up[up.indexOf(row) + 3]
  assert.deepEqual(met(up, setOffFrom(f, 5000, gone), { x: 16, y: y + 3 * PITCH }, 1), [third.list[0].id])
  // A finger can't rest and be somewhere else, so it always goes from the last place we heard of.
  assert.deepEqual(setOffFrom({ ...f, mouse: false }, 5000, gone), f.at)
})

test('how long a tap took is the time the finger was down, however long the page took to notice', () => {
  const f = { was: true, far: false, t: 5000 }, up = ms => ({ timeStamp: f.t + ms })
  for (const ms of [0, 60, 250, 699]) assert.ok(wasTap(f, up(ms)), `${ms} ms`)
  // Held down, or gone along the floor, or on a window that was dark, it isn't one.
  assert.ok(!wasTap(f, up(700)) && !wasTap(f, up(4000)))
  assert.ok(!wasTap({ ...f, far: true }, up(60)) && !wasTap({ ...f, was: false }, up(60)))
})

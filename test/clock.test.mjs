// The clock, with a pretend GitHub.

import test from 'node:test'
import assert from 'node:assert/strict'
import { tick, github, HALF_AN_HOUR } from '../tools/clock.mjs'

const MINUTE = 60e3, HOUR = 60 * MINUTE, DAY = 24 * HOUR, now = Date.parse('2027-01-08T12:00:00Z')
const at = ms => new Date(ms).toISOString()

// One go at it: how long this run has been waiting, what else is about, and when somebody last pushed something.
async function go({ waited = HALF_AN_HOUR + 20e3, others = [], pushed = 3 * DAY, me = { id: 50, created_at: at(now - waited) } } = {}) {
  const started = []
  const ask = async path => path === '' ? { pushed_at: at(now - pushed) }
    : path === '/actions/runs/50' ? me
    : path.startsWith('/actions/workflows/clock.yml/runs?') ? { workflow_runs: [...others, { ...me, status: 'in_progress' }] } : assert.fail(path)
  const said = await tick({ ask, start: async (workflow, inputs) => { started.push(inputs ? `${workflow} ${JSON.stringify(inputs)}` : workflow) }, run: 50, now })
  return { said, started }
}
const NUMBERS = 'lights.yml {"timer":"true"}'

test('it reads the numbers, and goes round again', async () => {
  assert.deepEqual((await go()).started, [NUMBERS, 'clock.yml'])
  assert.deepEqual((await go({ others: [{ id: 40, status: 'completed' }, { id: 60, status: 'completed' }] })).started, [NUMBERS, 'clock.yml'])
})

test('it never goes round without having waited', async () => {
  for (const waited of [0, 5e3, MINUTE, 20 * MINUTE]) assert.deepEqual((await go({ waited })).started, [NUMBERS], `${waited / MINUTE} minutes`)
  for (const created_at of [undefined, null, 'yesterday']) assert.deepEqual((await go({ me: { id: 50, created_at } })).started, [NUMBERS])
})

test('it leaves it to the next one if there is one, and never to an older one', async () => {
  for (const status of ['waiting', 'queued', 'pending', 'requested', 'in_progress']) {
    assert.deepEqual((await go({ others: [{ id: 60, status }] })).started, [NUMBERS], status)
    assert.deepEqual((await go({ others: [{ id: 40, status }] })).started, [NUMBERS, 'clock.yml'], status)
  }
})

test('it stops when nobody has been here for 60 days', async () => {
  assert.deepEqual((await go({ pushed: 59 * DAY })).started, [NUMBERS, 'clock.yml'])
  assert.deepEqual((await go({ pushed: 61 * DAY })).started, [NUMBERS])
})

test('three months of it, with pushes, GitHub’s own timer, and GitHub falling over', async () => {
  let seed = 7
  const chance = () => (seed = seed * 48271 % 2147483647) / 2147483647
  const runs = [], waiting = [], read = []
  let time = now, pushed = now, id = 0, most = 0, stops = 0
  const add = () => { const run = { id: ++id, created_at: at(time), status: 'waiting', due: time + HALF_AN_HOUR + chance() * 2 * MINUTE }; runs.push(run); waiting.push(run) }
  const ask = async path => path === '' ? { pushed_at: at(pushed) } : path.startsWith('/actions/runs/') ? runs[Number(path.split('/').pop()) - 1] : { workflow_runs: runs.slice(-50).reverse() }
  const start = async workflow => {
    if (chance() < 0.01) { stops++; throw new Error('GitHub fell over') }
    if (workflow === 'lights.yml') read.push(time); else add()
  }
  let push = time, timer = time + 3 * HOUR
  while (time < now + 92 * DAY) {
    waiting.sort((a, b) => a.due - b.due)
    time = Math.min(waiting[0]?.due ?? Infinity, push, timer)
    if (time === push) { pushed = time; read.push(time); add(); push = time < now + 25 * DAY ? time + chance() * 40 * HOUR : Infinity }
    else if (time === timer) { if (time - pushed < 60 * DAY) add(); timer = time + (3 + 5 * chance()) * HOUR }
    else {
      const run = waiting.shift()
      run.status = 'in_progress'
      await tick({ ask, start, run: run.id, now: time }).catch(() => {})
      run.status = 'completed'
    }
    most = Math.max(most, waiting.length)
  }
  const lively = read.filter(t => t < pushed + 59 * DAY), gaps = lively.slice(1).map((t, i) => t - lively[i])
  assert.ok(stops > 5, 'it fell over a few times')
  assert.ok(gaps.filter(gap => gap > 35 * MINUTE).length <= stops + 1, 'half an hour apart, unless GitHub fell over')
  assert.ok(Math.max(...gaps) < 9 * HOUR, 'and then its own timer starts it again')
  assert.ok(most <= 6, `there are never a lot of them: ${most}`)
  assert.ok(lively.length < 84 * 48 * 1.35, 'and it never goes any faster')
  assert.ok(read.at(-1) < pushed + 61 * DAY && waiting.length === 0, 'it stops when it has gone quiet')
})

test('GitHub gets asked properly, and more than once', async () => {
  const asked = [], waits = [], answers = [new Error('no line'), { ok: false, status: 502 }, { ok: true, json: async () => ({ id: 3 }) }]
  const get = async (url, options) => { asked.push([url, options]); const a = answers.shift(); if (a instanceof Error) throw a; return a }
  const hub = github({ repo: 'somebody/site', key: 'a key', get, wait: async ms => { waits.push(ms) } })
  assert.deepEqual(await hub.ask('/actions/runs/3'), { id: 3 })
  assert.deepEqual([asked.length, waits], [3, [2000, 8000]])
  assert.equal(asked[2][0], 'https://api.github.com/repos/somebody/site/actions/runs/3')
  assert.equal(asked[2][1].headers.authorization, 'Bearer a key')
  answers.push({ ok: true })
  await hub.start('lights.yml', { timer: 'true' })
  assert.equal(asked[3][0], 'https://api.github.com/repos/somebody/site/actions/workflows/lights.yml/dispatches')
  assert.deepEqual([asked[3][1].method, JSON.parse(asked[3][1].body)], ['POST', { ref: 'main', inputs: { timer: 'true' } }])
  answers.push(...Array(5).fill({ ok: false, status: 403 }))
  await assert.rejects(hub.start('clock.yml'), e => /clock\.yml\/dispatches said 403/.test(e.message) && !e.message.includes('a key'))
})

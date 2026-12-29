#!/usr/bin/env node
// What happens when the half hour's up: the numbers get read again, and the clock gets wound again.
//
// GitHub has timers of its own, but it only goes through them when it isn't busy. Ours said every half hour, and it
// went off about every six. So clock.yml waits for half an hour, and then this starts lights.yml, and then another
// clock.yml, which waits for half an hour. Nobody's machine is kept running while it waits.
//
// It has to be sure to stop. It never goes round without having waited, it never goes round twice at once, and it
// leaves off when nobody's pushed anything for 60 days, which is when GitHub would switch off a timer.

import { fileURLToPath } from 'node:url'

const MINUTE = 60e3, DAY = 24 * 60 * MINUTE
export const HALF_AN_HOUR = 30 * MINUTE, QUIET = 60 * DAY

// `ask` reads something about the repository from GitHub, and `start` starts one of its workflows.
export async function tick({ ask, start, run, now = Date.now() }) {
  const [me, all, us] = await Promise.all([ask(`/actions/runs/${run}`), ask('/actions/workflows/clock.yml/runs?per_page=50'), ask('')])
  await start('lights.yml', { timer: 'true' })
  // If somebody takes the wait off, it isn't going to go round and round as fast as it can.
  if (!(now - Date.parse(me.created_at) > HALF_AN_HOUR * 0.8)) return 'nobody made it wait, so it stops here'
  // Somebody's pushed something since, or GitHub got round to the timer after all, so there's one behind this one.
  if (all.workflow_runs.some(r => r.id > me.id && r.status !== 'completed')) return "there's another one waiting, so it stops here"
  if (!(now - Date.parse(us.pushed_at) < QUIET)) return "nobody's been here for 60 days, so it stops here"
  await start('clock.yml')
  return 'and again in half an hour'
}

// GitHub, with a few goes at it. Once the clock stops it might be hours before anything starts it.
export function github({ repo, key, home = 'https://api.github.com', get = fetch, wait = ms => new Promise(done => setTimeout(done, ms)), goes = 5 }) {
  async function call(path, options) {
    for (let go = 1; ; go++) {
      let why
      try {
        const answer = await get(`${home}/repos/${repo}${path}`, { ...options, signal: AbortSignal.timeout(20000),
          headers: { authorization: `Bearer ${key}`, accept: 'application/vnd.github+json', 'user-agent': 'officenoun.fun' } })
        if (answer.ok) return answer
        why = `${path || '/'} said ${answer.status}`
      } catch (e) { why = `${path || '/'}: ${e.name}` }
      if (go === goes) throw new Error(why)
      await wait(go * go * 2000)
    }
  }
  return {
    ask: async path => (await call(path)).json(),
    start: async (workflow, inputs = {}) => { await call(`/actions/workflows/${workflow}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: 'main', inputs }) }) }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { GITHUB_REPOSITORY: repo, GITHUB_RUN_ID: run, GH_TOKEN: key } = process.env
  console.log(await tick({ ...github({ repo, key }), run: Number(run) }))
}

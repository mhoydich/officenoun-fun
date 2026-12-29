// The three workflows, as far as they can be checked without GitHub.

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const open = name => readFileSync(new URL(`../.github/workflows/${name}.yml`, import.meta.url), 'utf8').replace(/^\s*#.*$/gm, '')
const lights = open('lights'), clock = open('clock'), wake = open('wake')

test('a push always works, whatever GitHub has switched off', () => {
  for (const text of [lights, wake]) { assert.doesNotMatch(text, /schedule|cron/); assert.match(text, /^  push:\n    branches: \[main\]$/m) }
  assert.equal(clock.match(/- cron:/g).length, 1)
})

test('only somebody pushing something wakes the clock', () => {
  // GitHub switches timers off after 60 quiet days, and nothing in its rules says a workflow may switch
  // itself back on to get round that. The clock stops by itself then as well: see clock.test.mjs.
  assert.doesNotMatch(lights + clock, /\/enable|gh /)
  assert.match(wake, /disabled_inactivity/)
  assert.deepEqual(wake.match(/^on:\n((?: .*\n)+)/m)[1].trim().split(/\n\s*/), ['push:', 'branches: [main]'])
})

test('the clock waits, and what it starts is there', () => {
  assert.match(clock, /^    environment: half-an-hour$/m)
  assert.match(clock, /run: node tools\/clock\.mjs$/m)
  assert.match(lights, /^  workflow_dispatch:\n    inputs:\n      timer:\n/m)
  assert.match(clock, /^  workflow_dispatch:$/m)
  assert.match(lights, /go: \$\{\{ !inputs\.timer \|\| steps\.read\.outcome == 'success' \}\}/)
})

test('the site is packed for wherever it is really going up', () => {
  assert.match(lights, /SITE: \$\{\{ steps\.pages\.outputs\.base_url \}\}\n\s+run: node tools\/pack\.mjs "\$RUNNER_TEMP\/site" "\$SITE"\n/)
})

test('nobody is allowed more than their job needs', () => {
  const allowed = text => [...text.matchAll(/^ {6}([\w-]+): (read|write)$/gm)].map(m => `${m[1]} ${m[2]}`)
  assert.deepEqual(allowed(lights), ['contents read', 'pages read', 'pages write', 'id-token write'])
  assert.deepEqual(allowed(clock), ['actions write', 'contents read'])
  assert.deepEqual(allowed(wake), ['actions write'])
  for (const text of [lights, clock, wake]) { assert.match(text, /^permissions: \{\}$/m); assert.doesNotMatch(text, /secrets\.|pull_request/) }
})

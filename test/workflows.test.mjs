// The two workflows, as far as they can be checked without GitHub.

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const open = name => readFileSync(new URL(`../.github/workflows/${name}.yml`, import.meta.url), 'utf8').replace(/^\s*#.*$/gm, '')
const lights = open('lights'), wake = open('wake')

test('the timer does not keep itself going', () => {
  // GitHub switches timers off after 60 quiet days, and nothing in its rules says a workflow may switch
  // itself back on to get round that. Only somebody's push does.
  assert.equal(lights.match(/- cron:/g).length, 1)
  assert.doesNotMatch(lights, /actions: write|\/enable|gh workflow/)
  assert.doesNotMatch(wake, /schedule|cron/)
  assert.match(wake, /disabled_inactivity/)
})

test('the site is packed for wherever it is really going up', () => {
  assert.match(lights, /SITE: \$\{\{ steps\.pages\.outputs\.base_url \}\}\n\s+run: node tools\/pack\.mjs "\$RUNNER_TEMP\/site" "\$SITE"\n/)
})

test('nobody is allowed more than their job needs', () => {
  const allowed = text => [...text.matchAll(/^ {6}([\w-]+): (read|write)$/gm)].map(m => `${m[1]} ${m[2]}`)
  assert.deepEqual(allowed(lights), ['contents read', 'pages read', 'pages write', 'id-token write'])
  assert.deepEqual(allowed(wake), ['actions write'])
  for (const text of [lights, wake]) { assert.match(text, /^permissions: \{\}$/m); assert.doesNotMatch(text, /secrets\.|pull_request/) }
})

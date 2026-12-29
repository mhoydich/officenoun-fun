// The staff list: who's in the building, where they sit, and whether everything about them checks out.

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { keccak, wellFormed } from './addresses.mjs'

const json = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const list = json('../data/staff.json'), { staff } = list
const find = id => staff.find(c => c.id === id)

// Who sits where, from the top down. Everybody's name plate is in here and nobody else's.
const FLOORS = `
15 | the corner office | OFFICENOUN
14 | the originals | DRUM, ALLOW, PRINT, TEAMMOON, TEAMOO
13 | thirteen | FLOOR13
12 | nights | 你先睡, 老板是人, 不包涨, 打工羊, 收到
11 | the machine room | HANDSHAKE, HANDOFF, TICKET, HEARTBEAT, QUEUE
10 | the drawing office | ARCHITECT, BLUEPRINT, ZONING, SITEPLAN, OFFICEDESK-ROBINHOOD
9 | the drawing office | SCALE, MODEL, DRAFTING, PUNCHLIST, OFFICEDESK-BASE
8 | real estate | ORANGEFARM, OCEANFRONT, PUBGOODS, EMPTYLOT, COMMONS
7 | real estate | HARBOR, DESERT, ISLAND, RIDGE, CARTO
6 | payroll | FRANKLIN, BENJAMINS, BACON, DESKPAY, OFFICEDESK-BNB
5 | messages | PING, NUDGE, UNMUTE, SNOOZE, UNDO
4 | messages | SHIPIT, BRB, LGTM, KUDOS, PERMYLAST
3 | meetings | CIRCLEBACK, FRIDAY, CAMOFF, REPLYGUY, OFFICEDESK-ETHEREUM
2 | meetings | REPLYALL, BADGE, INBOX, MUTE, STANDUP
1 | the kitchen | OOO, CASUAL, COOLER, COFFEE, FIVEPM
B1 | 2022 | CALI, ELSEG
B2 | 2019 and 2020 | HAMBURGER, HOTPOTATO, OKBOOMER, SONNET18, DUNKONYOU
B3 | 2019 | POTTA, 2SWIM, FISHCLUB, HELLO, GRATITUDE
B4 | 2019, and storage | ACIDWINE
`.trim().split('\n').map(row => row.split(' | ')).map(([floor, name, who]) => ({ floor, name, who: who.split(', ') }))
// The four that look like OFFICENOUN and aren't. They've got one ticker between them, and a chain each.
const desks = staff.filter(c => c.kind === 'desk')

test('everybody is on the right floor, in the right order', () => assert.deepEqual(list.floors, FLOORS))

test('the counts are right', () => {
  assert.deepEqual([list.made, list.shown, list.storage], [100, 80, 20])
  assert.equal(staff.length, 80)
  const count = (key, value) => staff.filter(c => c[key] === value).length
  assert.deepEqual(['Solana', 'Ethereum', 'Tezos', 'Robinhood Chain', 'Base', 'BNB Chain'].map(c => count('chain', c)), [63, 12, 2, 1, 1, 1])
  assert.deepEqual(['curve', 'pool', 'desk', 'old'].map(k => count('kind', k)), [62, 1, 4, 13])
})

test('the list goes down the building one window at a time, and so do the drawings', () => {
  assert.deepEqual(staff.map(c => c.id), FLOORS.flatMap(f => f.who))
  assert.deepEqual(staff.filter(c => c.kind !== 'desk').map(c => c.sprite), [...Array(76).keys()])
  assert.deepEqual(list.owl, [76, 77, 78])
  assert.equal(new Set(staff.map(c => c.address)).size, 80)
})

test('the four new desks have the corner office\'s face, and the last window in the row', () => {
  assert.deepEqual(desks.map(c => c.id), ['ROBINHOOD', 'BASE', 'BNB', 'ETHEREUM'].map(chain => `OFFICEDESK-${chain}`))
  const same = ({ sprite, rim, rims, eyes, picture }) => ({ sprite, rim, rims, eyes, picture })
  for (const c of desks) {
    assert.deepEqual(same(c), same(find('OFFICENOUN')), c.id)
    const row = FLOORS.find(f => f.who.includes(c.id)).who
    assert.equal(row.indexOf(c.id), 4, c.id); assert.equal(row.length, 5, c.id)
  }
  // First to last was seven minutes and ten seconds, which is what the first one says.
  const times = desks.map(c => Date.parse(c.started)).sort()
  assert.equal(times.at(-1) - times[0], 430000)
  assert.equal(desks.find(c => Date.parse(c.started) === times.at(-1)).id, 'OFFICEDESK-ETHEREUM')
})

const COLOUR = /^#[0-9a-f]{6}$/, TIME = /^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\dZ$/
const NEEDED = ['id', 'name', 'ticker', 'line', 'started', 'chain', 'kind', 'address', 'pump', 'chainLink', 'picture', 'sprite', 'rim', 'made', 'out', 'note']
const SOMETIMES = ['say', 'lang', 'wide', 'rims', 'eyes', 'launch', 'pool', 'about']

test('everybody has all of their details, and nothing we have not heard of', () => {
  for (const c of staff) {
    assert.deepEqual(NEEDED.filter(k => !(k in c)), [], c.id)
    assert.deepEqual(Object.keys(c).filter(k => !NEEDED.includes(k) && !SOMETIMES.includes(k)), [], c.id)
    assert.equal(c.ticker, c.kind === 'desk' ? 'OFFICEDESK' : c.id)
    for (const text of [c.id, c.name, c.line, ...(c.note === null ? [] : [c.note])]) assert.ok(typeof text === 'string' && text && text === text.trim(), c.id)
    assert.ok(c.line.length < 100, `${c.id} goes on a bit`)
    assert.ok(TIME.test(c.started) && Date.parse(c.started) < Date.now(), c.id)
    assert.ok(COLOUR.test(c.rim), c.id)
    if ('rims' in c) assert.ok(c.rims.length === 2 && c.rims.every(r => COLOUR.test(r)), c.id)
    if (c.eyes) assert.ok(c.eyes.length === 2 && c.eyes.every(r => COLOUR.test(r)), c.id)
    assert.ok(Number.isInteger(c.made) && c.made > 0, c.id)
    const old = c.kind === 'old'
    assert.equal(c.chain === 'Solana', c.kind === 'curve' || c.kind === 'pool', c.id)
    assert.ok(old ? Number.isInteger(c.out) && c.out >= 0 && c.out <= c.made : c.out === null, c.id)
    assert.ok(old ? c.started < '2023' : c.started > '2026-11', c.id)
  }
})

test('the hash we check addresses with is the right one', () => {
  // The two answers everybody uses to test it.
  assert.equal(keccak(''), 'c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470')
  assert.equal(keccak('abc'), '4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45')
})

test('every address is a real one, and a slip of one letter is caught', () => {
  for (const c of staff) {
    assert.ok(wellFormed[c.chain](c.address), `${c.id} ${c.address}`)
    if (c.chain === 'Solana') continue // these have no way of catching it, which is why there's a second copy below
    const at = [...c.address].findLastIndex(l => /[a-zA-Z]/.test(l)), other = c.address[at] === 'a' ? 'b' : 'a'
    assert.ok(!wellFormed[c.chain](c.address.slice(0, at) + other + c.address.slice(at + 1)), c.id)
  }
})

test('every address is the one in the second copy', () => {
  // That copy wasn't made from the staff list. The ones on Solana and the four new desks come from the
  // office's public lists on officenoun.xyz, and the old ones from the office's own records, checked
  // against what each contract calls itself.
  const copy = json('saved/addresses.json'), same = c => c.address.startsWith('0x') ? c.address.toLowerCase() : c.address
  assert.deepEqual(Object.fromEntries(staff.map(c => [c.id, same(c)])), copy)
})

test('everybody is called what their coin is called', () => {
  // Read off the chain on December 29, 2026, and not by our own reader. The old ones call themselves
  // something long, so they go by a shorter name here.
  const { names, desks: four } = json('saved/says.json')
  assert.deepEqual(Object.fromEntries(staff.filter(c => !['old', 'desk'].includes(c.kind)).map(c => [c.id, c.name])), Object.fromEntries(Object.entries(names).map(([id, name]) => [id, name.toLowerCase()])))
  // The four new desks are all called what OFFICENOUN's called, so here each goes by the chain it's on.
  assert.deepEqual(Object.fromEntries(desks.map(c => [c.id, { name: names.OFFICENOUN, ticker: c.ticker, made: c.made }])), four)
  for (const c of desks) assert.equal(c.name, `office desk, ${c.chain.toLowerCase()}`)
})

test('how many of the old ones there are, and how many have left, is what the chain says', () => {
  // `out` is how many aren't in a wallet of the office's. All of CALI left on the day it was made, and
  // ELSEG has only ever moved from one of our wallets to another.
  const { old } = json('saved/says.json')
  assert.deepEqual(Object.fromEntries(staff.filter(c => c.kind === 'old').map(c => [c.id, { made: c.made, out: c.out }])), old)
})

test('nothing anybody says goes out of date', () => {
  for (const c of staff) assert.doesNotMatch(c.line, /\b(next|this|last) (week|month|year)\b|\b(today|tonight|tomorrow)\b/, c.id)
})

test('every link goes to the right coin', () => {
  const PLACES = {
    Solana: a => `https://solscan.io/token/${a}`, Ethereum: a => `https://etherscan.io/token/${a}`, Tezos: a => `https://tzkt.io/${a}`,
    'Robinhood Chain': a => `https://robinhoodchain.blockscout.com/token/${a}`, Base: a => `https://basescan.org/token/${a}`, 'BNB Chain': a => `https://bscscan.com/token/${a}`,
  }
  // Three of the new desks were launched on somebody's site. The one on Ethereum wasn't, so the office has its pool.
  const LAUNCHED = { 'Robinhood Chain': a => ({ on: 'pons', page: `https://ponsfamily.com/launchpad/${a}` }), Base: a => ({ on: 'clanker', page: `https://www.clanker.world/clanker/${a}` }), 'BNB Chain': a => ({ on: 'flap', page: `https://flap.sh/bnb/${a}` }) }
  for (const c of staff) {
    assert.equal(c.chainLink, PLACES[c.chain](c.address), c.id)
    // Everything on Solana is on pump.fun, except for one that isn't.
    assert.equal(c.pump, c.chain === 'Solana' && c.id !== 'DESKPAY' ? `https://pump.fun/coin/${c.address}` : null, c.id)
    assert.deepEqual(c.launch, LAUNCHED[c.chain]?.(c.address), c.id)
    assert.deepEqual([c.pool, c.about], c.kind !== 'desk' ? [undefined, undefined] : [c.launch ? undefined : 'ours', 'https://officenoun.xyz/officedesk/'], c.id)
  }
})

test('the five Chinese coins always say where they are not offered', () => {
  const five = staff.filter(c => /\p{Script=Han}/u.test(c.id))
  assert.deepEqual(five.map(c => c.id), FLOORS.find(f => f.floor === '12').who)
  for (const c of five) assert.deepEqual([c.note, c.lang, Boolean(c.say)], ['not offered in mainland china', 'zh-Hans', true], c.id)
  assert.deepEqual(staff.filter(c => c.note || c.lang || c.say).map(c => c.id), five.map(c => c.id))
})

test('nobody shouts, and nobody makes the old ones sound rare', () => {
  for (const c of staff) {
    for (const text of [c.name, c.line, c.say || '', c.note || '']) {
      assert.equal(text, text.toLowerCase(), c.id)
      assert.doesNotMatch(text, /[!\u2014\u2013]|\p{Extended_Pictographic}/u, c.id)
    }
    // More of the old ones can still be made, so we never say how many there will be. Only how many so far.
    if (c.kind === 'old') assert.doesNotMatch(c.line, /\b(only|ever|never|rare|scarce|limited|capped|last (one|few)|no more|all there (is|are|will))\b/, c.id)
  }
})

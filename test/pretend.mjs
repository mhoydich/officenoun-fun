// A pretend chain to try the reader on. It starts from what eight of our coins really looked like on
// December 29, 2026, and then the tests do things to it: buy, sell, knock on the door, break a server.

import { readFileSync } from 'node:fs'
import { CLOCK, ORCA_SOL, PYTH_SOL, SOL, placeOf, reader } from '../tools/chain.mjs'
import { OFFICE } from '../tools/read.mjs'

export const HOUR = 3600, DAY = 24 * HOUR
const json = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))

// Real answers from the chain. Every part we never look at is blanked out, and so is the owner of the
// office's coins. `says` is what the numbers should come to, worked out separately.
export const saved = json('saved/accounts.json')
const everybody = json('../data/staff.json').staff
export const staff = { staff: Object.keys(saved.coins).map(id => everybody.find(c => c.id === id)) }
export const iso = seconds => new Date(seconds * 1000).toISOString().slice(0, 19) + 'Z'

// The saved accounts, by address, the way the reader gets them.
export function accounts() {
  const all = { [CLOCK]: saved.clock, [PYTH_SOL]: saved.pyth, [ORCA_SOL]: saved.orca }
  for (const c of staff.staff) {
    const place = placeOf(c, OFFICE)
    for (const part of ['mint', 'curve', 'vault', 'ours', 'solVault']) if (saved.coins[c.id][part]) all[place[part]] = saved.coins[c.id][part]
  }
  return Object.fromEntries(Object.entries(all).map(([a, { owner, data }]) => [a, { owner, data: [data, 'base64'] }]))
}

// Changes a number inside an account.
export function put(got, address, at, value, write = 'writeBigUInt64LE') {
  const bytes = Buffer.from(got[address].data[0], 'base64')
  bytes[write](write.startsWith('writeBig') ? BigInt(value) : value, at)
  got[address] = { ...got[address], data: [bytes.toString('base64'), 'base64'] }
}
const number = (got, address, at) => Number(Buffer.from(got[address].data[0], 'base64').readBigUInt64LE(at))

export class Chain {
  constructor(now = saved.says.clock) {
    this.got = accounts()
    this.places = Object.fromEntries(staff.staff.map(c => [c.id, placeOf(c, OFFICE)]))
    this.list = {} // everything that ever touched a curve, oldest first
    this.trades = {}
    this.count = 0
    this.at(now)
  }

  // Sets the time. Pyth's price is always half a minute old, as in real life.
  at(now) {
    this.now = now
    put(this.got, CLOCK, 32, now, 'writeBigInt64LE')
    put(this.got, PYTH_SOL, 93, now - 30, 'writeBigInt64LE')
    return this
  }

  // Somebody buys, or sells if the numbers are below zero. No coins and no money is a robot knocking. `who` is
  // whose coins they are, and `signer` is whoever signed for it.
  move(id, { who = 'somebody', signer = who, coins = 0, sol = 0, at = this.now - 60, err = null }) {
    const p = this.places[id], got = this.got, mine = who === OFFICE
    const money = p.type === 'pump' ? [p.curve, 32] : p.type === 'meteora' ? [p.curve, 240] : [p.solVault, 64]
    const lamports = Math.round(sol * 1e9), units = Math.round(coins * 1e6)
    const vault = number(got, p.vault, 64), had = number(got, ...money), account = mine ? p.ours : `${who}'s coins`
    const theirs = mine ? number(got, p.ours, 64) : 1e12
    if (!err) {
      put(got, p.vault, 64, vault - units); put(got, ...money, had + lamports)
      if (p.type === 'meteora') put(got, p.solVault, 64, number(got, p.solVault, 64) + lamports)
      if (mine) put(got, p.ours, 64, theirs + units)
    }
    const keys = [signer, p.curve, p.vault, p.solVault || 'nothing', account], rent = 2000000, change = err ? 0 : 1
    const side = k => [
      { accountIndex: 2, mint: p.mint, owner: p.curve, uiTokenAmount: { amount: String(vault - units * k) } },
      { accountIndex: 4, mint: p.mint, owner: who, uiTokenAmount: { amount: String(theirs + units * k) } },
      ...p.solVault ? [{ accountIndex: 3, mint: SOL, owner: p.curve, uiTokenAmount: { amount: String(had + lamports * k) } }] : [],
    ]
    const tx = {
      blockTime: at, transaction: { message: { accountKeys: keys.map((pubkey, i) => ({ pubkey, signer: i === 0 })) } },
      meta: { err, preBalances: [0, had + rent, 0, 0, 0], postBalances: [0, had + rent + lamports * change, 0, 0, 0], preTokenBalances: side(0), postTokenBalances: side(change) },
    }
    ;(this.list[p.curve] ??= []).push({ signature: `number ${++this.count}`, blockTime: at, err, tx })
    if (coins && !err) (this.trades[id] ??= []).push({ at, ours: [who, signer].includes(OFFICE), byUs: signer === OFFICE || mine && (coins < 0 || undefined) })
    return this
  }

  // What a perfect reader would say about a coin right now.
  truth(id) {
    const p = this.places[id], got = this.got, supply = number(got, p.mint, 36)
    const sol = p.type === 'pump' ? number(got, p.curve, 32) : p.type === 'meteora' ? number(got, p.curve, 240) : number(got, p.solVault, 64)
    const trades = (this.trades[id] || []).filter(t => t.at <= this.now), last = trades.at(-1), other = trades.findLast(t => !t.ours && t.at >= this.now - DAY)
    return {
      sol: sol / 1e9, others: Math.round((supply - number(got, p.vault, 64) - number(got, p.ours, 64)) / supply * 1e9) / 1e9,
      last: last ? iso(last.at) : null, ...(last && last.byUs !== undefined && { byUs: last.byUs }), lastOther: other ? iso(other.at) : null, read: iso(this.now),
    }
  }

  knock(id, times, from, every = 1) { for (let i = 0; i < times; i++) this.move(id, { who: 'robot', at: from + i * every }); return this }

  // Somebody to ask.
  //   back     how many seconds it remembers
  //   behind   how many seconds late its lists are. Below zero they have everything, even the future
  //   fail     returns a status, or 'nonsense', or 'silence', which is no answer at all
  //   change   what it does to the accounts before it hands them over
  server({ name = 'first', most = 10, back = Infinity, behind = -HOUR, fail = () => 0, stop, change = got => got } = {}) {
    const asked = {}
    let questions = 0
    const answers = {
      getMultipleAccounts: ([list]) => {
        if (list.length > most) throw new Error('that is too many at once')
        const got = change({ ...this.got }) || this.got
        return { context: { slot: 1 }, value: list.map(a => got[a] || null) }
      },
      getSignaturesForAddress: ([address, { limit, before }]) => {
        const all = (this.list[address] || []).filter(t => t.blockTime >= this.now - back && t.blockTime <= this.now - behind).reverse()
        const from = before ? all.findIndex(t => t.signature === before) + 1 : 0
        if (before && !from) return [] // it has never heard of that one, and says nothing
        return all.slice(from, from + limit).map(({ signature, blockTime, err }) => ({ signature, blockTime, err }))
      },
      getTransaction: ([signature]) => Object.values(this.list).flat().find(t => t.signature === signature && t.blockTime >= this.now - back)?.tx || null,
      getFirstAvailableBlock: () => back === Infinity ? 0 : 7,
      getBlockTime: () => this.now - back,
    }
    const fetch = async (url, { body, signal }) => {
      const { method, params } = JSON.parse(body), trouble = fail(method, params, ++questions)
      asked[method] = (asked[method] || 0) + 1
      if (trouble === 'silence') return new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason)))
      if (trouble === 'nonsense') return new Response('<html>back soon</html>')
      if (trouble) return new Response('no', { status: trouble })
      try { return Response.json({ jsonrpc: '2.0', id: 1, result: answers[method](params) }) } catch (e) { return Response.json({ error: { message: e.message } }) }
    }
    return Object.assign(reader({ name, url: 'https://nowhere.invalid', most, pause: 0 }, { fetch, rest: 1, patience: 30, stop }), { questions: asked })
  }
}

// A small dice that rolls the same way every time, so a test that fails today fails tomorrow too.
export function dice(seed) {
  let n = seed * 7919 + 12345
  return () => { n = n * 48271 % 2147483647; return n / 2147483647 }
}

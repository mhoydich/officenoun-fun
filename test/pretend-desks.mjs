// Pretend chains to try the desks' reader on, one for each desk. They start from what the real ones said on
// December 29, 2026, and then the tests do things to them: buy, sell, empty the pot, break a server, forget.
//
// They do their sums in whole numbers, the way Uniswap and Flap do. The reader doesn't, so when the two agree
// that means something.

import { readFileSync } from 'node:fs'
import { reader } from '../tools/chain.mjs'
import { BUNDLE, CALLED, PLACES, WALLETS, questions, unbundled, words } from '../tools/desks.mjs'
import { DAY, iso } from './pretend.mjs'

const json = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
export const real = json('saved/desks.json')
export const desks = { staff: json('../data/staff.json').staff.filter(c => c.kind === 'desk') }
export const OURS = WALLETS[0], SOMEBODY = '0x' + '1'.repeat(40)

const E18 = 10n ** 18n, Q96 = 1n << 96n
const row = n => BigInt.asUintN(256, BigInt(n)).toString(16).padStart(64, '0'), rows = list => '0x' + list.map(row).join('')
const topic = name => '0x' + CALLED[Object.keys(CALLED).find(full => full.startsWith(name + '('))], named = address => '0x' + row(address)
const billionths = n => Math.round(Number(n) / 1e9) / 1e9
const tickAt = root => Math.floor(Math.log(Number(root) / 2 ** 96) / Math.log(1.0001) * 2)

export class Away {
  // `pace` is how many seconds a block really takes here, whatever the reader believes.
  constructor(c, { pace = PLACES[c.id].pace } = {}) {
    const { said, says } = real.now[c.id], answers = unbundled(said)
    Object.assign(this, { c, place: PLACES[c.id], pace, start: says, money: BigInt(says.exactly), elsewhere: 0n, happened: [], trades: [], count: 0 })
    this.got = Object.fromEntries(Object.keys(questions(c)).map((name, i) => [name, answers[i]]))
    this.at(says.at)
  }

  blockAt(time) { return this.start.block + Math.floor((time - this.start.at) / this.pace) }
  timeOf(block) { return Math.floor(this.start.at + (block - this.start.block) * this.pace) }

  // Sets the time. Chainlink's price is always twenty seconds old.
  at(now) {
    this.now = now
    this.got.time = [BigInt(now)]; this.got.block = [BigInt(this.blockAt(now))]
    if (this.got.feed) this.got.feed = this.got.feed.with(3, BigInt(now - 20))
    return this
  }

  get root() { return this.got.price[0] & (1n << 160n) - 1n }
  set root(root) { this.got.price = [root | BigInt.asUintN(24, BigInt(tickAt(root))) << 160n] }
  get pot() { return this.got.pot[0] }

  // Somebody buys for so much ETH or BNB, or sells so many coins, in the smallest pieces of either. Gives back what
  // they got for it.
  buy(paid, how = {}) {
    if (this.place.pool) {
      const before = this.root, top = this.pot * Q96, after = (top * before + top + paid * before - 1n) / (top + paid * before)
      this.root = after
      return this.#trade(paid, this.pot * (before - after) / Q96, how)
    }
    // A fee and a tax of 1% each come out of it first. We get nine tenths of the tax, and it waits for a while.
    const [, held, out, , , r, h, k] = this.got.curve, now = held + paid * 98n / 100n, after = 1000000000n * E18 + h - k * E18 / (now + r)
    this.got.curve = this.got.curve.with(1, now).with(2, after)
    this.got['tax waiting'] = [this.got['tax waiting'][0] + paid / 100n * 9n / 10n]
    return this.#trade(now - held, after - out, how, paid)
  }
  sell(coins, how = {}) {
    if (this.place.pool) {
      const before = this.root, after = before + coins * Q96 / this.pot
      this.root = after
      return this.#trade(-(this.pot * Q96 * (after - before) / after / before), -coins, how)
    }
    const [, held, out, , , r, h, k] = this.got.curve, now = k * E18 / (1000000000n * E18 + h - out + coins) - r
    this.got.curve = this.got.curve.with(1, now).with(2, out - coins)
    this.got['tax waiting'] = [this.got['tax waiting'][0] + (held - now) / 100n * 9n / 10n]
    return this.#trade(now - held, -coins, how)
  }
  #trade(money, coins, { who = SOMEBODY, at = this.now - 60, sender = who }, paid = money) {
    const { place, c } = this, bought = coins > 0n, size = bought ? coins : -coins
    this.money += money
    this.got.kept = [this.got.kept[0] - coins]
    if (WALLETS.includes(who)) this.got.ours = [this.got.ours[0] + coins]; else this.elsewhere += coins
    this.trades.push({ at: this.timeOf(this.blockAt(at)), ours: WALLETS.includes(who) || WALLETS.includes(sender), byUs: WALLETS.includes(sender) || (WALLETS.includes(who) ? undefined : false) })
    const moved = { address: c.address.toLowerCase(), topics: [topic('Transfer'), named(bought ? place.keeper : who), named(bought ? who : place.keeper)], data: rows([size]) }
    this.write(at, sender, place.pool ? [
      { address: place.keeper, topics: [topic('Swap'), place.pool, named('0x99')], data: rows([-money, coins, this.root, this.pot, tickAt(this.root), 0]) }, moved,
    ] : [
      moved, { address: place.keeper, topics: [topic('FlapTokenCirculatingSupplyChanged')], data: rows([c.address, this.got.curve[2]]) },
      { address: place.keeper, topics: [topic(bought ? 'TokenBought' : 'TokenSold')], data: rows([at, c.address, who, size, paid < 0n ? -paid : paid, 0, 5]) },
    ])
    return bought ? coins : -money
  }
  // Somebody gives somebody some coins. Nobody pays for them.
  give(coins, from, to, at = this.now - 60) {
    const has = who => WALLETS.includes(who) ? 'ours' : who === this.place.keeper ? 'kept' : null
    for (const [who, more] of [[from, -coins], [to, coins]]) if (has(who)) this.got[has(who)] = [this.got[has(who)][0] + more]; else this.elsewhere += more
    this.write(at, from, [{ address: this.c.address.toLowerCase(), topics: [topic('Transfer'), named(from), named(to)], data: rows([coins]) }])
    return this
  }
  write(at, from, logs) {
    const block = this.blockAt(at), hash = '0x' + row(++this.count)
    this.happened.push({ at, block, hash, receipt: { from, blockNumber: '0x' + block.toString(16), transactionHash: hash, logs } })
    this.happened.sort((a, b) => a.block - b.block)
  }

  // What a perfect reader would say right now.
  truth() {
    const trades = this.trades.filter(t => t.at <= this.now).sort((a, b) => a.at - b.at), last = trades.at(-1), other = trades.findLast(t => !t.ours && t.at >= this.now - DAY)
    const [, held, out] = this.got.curve || []
    return {
      [this.place.kind]: billionths(this.money), others: Math.round(Number(this.elsewhere) / 1e18) / 1e9, ...(last && { last: iso(last.at) }), ...(last && last.byUs !== undefined && { byUs: last.byUs }),
      lastOther: other ? iso(other.at) : null, read: iso(this.now), mark: this.place.pool ? String(this.root) : `${held} ${out} ${this.got['tax paid'][0] + this.got['tax waiting'][0]}`,
    }
  }

  // Somebody to ask.
  //   list     how many blocks it looks through at a time, or nothing if it won't
  //   forgets  how many seconds back it remembers
  //   behind   how many seconds late its lists are
  //   fail     returns a status, or 'nonsense', or 'silence', which is no answer at all
  //   change   what it does to the answers before it hands them over
  server({ name = 'first', list = 50000, back = 2 * DAY, forgets = Infinity, behind = 0, fail = () => 0, change = got => got, stop } = {}) {
    const asked = {}, archive = Object.assign(new Error('Archive requests require a personal token'), { code: -32602 })
    let questionsSoFar = 0
    const remembers = block => { if (this.timeOf(block) < this.now - forgets) throw archive }
    const answers = {
      eth_call: ([{ to, data }]) => {
        if (to !== BUNDLE) throw new Error('nobody lives there')
        const known = new Map(Object.entries(questions(this.c)).map(([n, [who, what]]) => [BigInt(who) + what, n])), got = change({ ...this.got })
        // Opens the bundle by following its own numbers, and puts the answers in one just like it.
        const w = words('0x' + data.slice(10)), first = Number(w[0]) / 32, start = first + 1
        const parts = Array.from({ length: Number(w[first]) }, (_, i) => {
          const at = start + Number(w[start + i]) / 32, text = at + Number(w[at + 2]) / 32, length = Number(w[text])
          const name = known.get(w[at] + rows(w.slice(text + 1, text + 1 + Math.ceil(length / 32))).slice(2, 2 + length * 2)), said = name && got[name]
          return said ? [1, 64, said.length * 32, ...said] : [0, 64, 0]
        })
        let where = parts.length * 32
        return rows([32, parts.length, ...parts.map(p => { const here = where; where += p.length * 32; return here }), ...parts.flat()])
      },
      eth_getLogs: ([{ address, topics, fromBlock, toBlock }]) => {
        const from = Number(fromBlock), to = Number(toBlock)
        if (!list) throw Object.assign(new Error('limit exceeded'), { code: -32005 })
        if (to - from > list) throw Object.assign(new Error(`exceed maximum block range: ${list}`), { code: -32701 })
        remembers(from)
        return this.happened.filter(h => h.block >= from && h.block <= to && h.at <= this.now - behind).flatMap(h => h.receipt.logs.filter(l => l.address === address.toLowerCase() && topics.every((t, i) => l.topics[i] === t))
          .map(l => ({ ...l, transactionHash: h.hash, blockNumber: h.receipt.blockNumber })))
      },
      eth_getTransactionReceipt: ([hash]) => { const h = this.happened.find(h => h.hash === hash); if (h) remembers(h.block); return h ? h.receipt : null },
      eth_getBlockByNumber: ([block]) => ({ timestamp: '0x' + this.timeOf(Number(block)).toString(16) }),
    }
    const fetch = async (url, { body, signal }) => {
      const { method, params } = JSON.parse(body), trouble = fail(method, params, ++questionsSoFar)
      asked[method] = (asked[method] || 0) + 1
      if (trouble === 'silence') return new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason)))
      if (trouble === 'nonsense') return new Response('<html>back soon</html>')
      if (trouble) return new Response('no', { status: trouble })
      try { return Response.json({ jsonrpc: '2.0', id: 1, result: answers[method](params) }) } catch (e) { return Response.json({ error: { code: e.code, message: e.message } }) }
    }
    return Object.assign(reader({ name, url: 'https://nowhere.invalid', pause: 0, ...(list && { list, back }) }, { fetch, rest: 1, patience: 30, stop }), { questions: asked })
  }
}

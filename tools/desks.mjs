// Everything the reader has to know about the four desks on other chains: where each one's money is, how to
// ask for all of it in one question, and what the answers mean. chain.mjs does the same for Solana.

import { agreed } from './chain.mjs'

// The office's wallets on these chains. They're here so that our coins and our trades can be told from
// other people's.
export const WALLETS = ['0xcd55ec2f939f1f21df03771b8658a53d7d3d485d', '0xdada1cfdeca6557a3760ec99a17bbb3d14cbeef1']

// ---------------------------------------------------------------- what things are called

// A question goes by the first four bytes of the hash of its name, and something that has happened goes by
// the whole hash. The tests work every one of these out again.
export const CALLED = {
  'aggregate3((address,bool,bytes)[])': '82ad56cb',
  'getCurrentBlockTimestamp()': '0f28c97d',
  'getBlockNumber()': '42cbb15c',
  'arbBlockNumber()': 'a3b1b31d',
  'totalSupply()': '18160ddd',
  'balanceOf(address)': '70a08231',
  'extsload(bytes32)': '1e2eaeaf',
  'getTokenV5(address)': '5c4bc504',
  'totalQuoteSentToMarketing()': '209d2b04',
  'marketQuoteBalance()': '5d6cafd5',
  'latestRoundData()': 'feaf968c',
  'slot0()': '3850c7bd',
  'Transfer(address,address,uint256)': 'ddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef',
  'Swap(bytes32,address,int128,int128,uint160,uint128,int24,uint24)': '40e9cecb9f5f1f1c5b9c97dec2917b7ee92e57ba5563708daca94dd84ad7112f',
  'TokenBought(uint256,address,address,uint256,uint256,uint256,uint256)': 'a800a2038683844fac66747f771bfdfae862eb28b16bcfa387afa9fbacce8ff7',
  'TokenSold(uint256,address,address,uint256,uint256,uint256,uint256)': '03a4693e592f5e75dc7c136acb39b146d2b4966c0e509c34f362dee02b3b861a',
  'FlapTokenCirculatingSupplyChanged(address,uint256)': '115c78ad17c4763fb97bca94f3e59dc8cb2e59c9d3862f24a694ec401200f562',
}
const event = name => '0x' + CALLED[Object.keys(CALLED).find(full => full.startsWith(name + '('))]
const MOVED = event('Transfer'), SWAP = event('Swap'), BOUGHT = event('TokenBought'), SOLD = event('TokenSold'), OUT = event('FlapTokenCirculatingSupplyChanged')

// ---------------------------------------------------------------- where everything is

// Three of them are pools on Uniswap, of plain ETH and the coin. All the pools on a chain are in one contract,
// each on a shelf of its own. There's one pot of money in each of ours, and it only covers some prices.
//   keeper    the contract the pools are in, which holds the coins that are in ours
//   pool      which of them is ours
//   shelf     where the contract keeps what it knows about it
//   pot       where it keeps the pot
//   from, to  the prices the pot covers, in ticks. A tick is a hundredth of a percent
//
// The fourth is on Flap's curve.
//   keeper    Flap's own contract, which holds the coins and the BNB
//   tax       the one that takes the tax out of every trade
//
// `price` is where we look up what an ETH or a BNB costs. `every` is how often Chainlink says it will write
// down a new one, in seconds, even if the price hasn't moved. `usd` turns the other pool's price into dollars.
// `pace` is about how many seconds a block takes.
export const PLACES = {
  'OFFICEDESK-ROBINHOOD': {
    kind: 'eth', pace: 0.13, keeper: '0x8366a39cc670b4001a1121b8f6a443a643e40951',
    pool: '0x28315b90edecd3f172c5c17bb3e2d2f7a3150b2837f2446f5ad347722ebd8915',
    shelf: '0x1d800610ab28051ae17446b51fbede50aa132bfddf05e3d3fa3e34aedfafd688',
    pot: '0x3d28ca68a6121322a0fb5fdb38c89850d0310c1953a20dbcafc80e1de2e83949', from: -887200, to: 191400,
  },
  'OFFICEDESK-BASE': {
    kind: 'eth', pace: 0.2, keeper: '0x498581ff718922c3f8e6a244956af099b2652b2b',
    pool: '0x15fb10243e87ec17081e6c0f8e54233d1f65fec0ff954f55fa8de0c78237e6ca',
    shelf: '0x294ac63fd05dbb3dbdf54132a12fcce73498ac4b1caf92528f1ef873fa111f34',
    pot: '0xde13c5a4fcadc9c96d526cd821dc979be32351c2a260b4dd5fc599f01943d58c', from: -887200, to: 198000,
  },
  'OFFICEDESK-ETHEREUM': {
    kind: 'eth', pace: 12, keeper: '0x000000000004444c5dc75cb358380d2e3de08a90',
    pool: '0xe7e0ebac34529c1dda7535e6cc38b77d4c478554dbd0758d34bbca1fe0555b88',
    shelf: '0x496e3b5a109df36671ea00aef52e952c9d0198cad79273aedfffc70bd540fe75',
    pot: '0xc032328c0126ce04c6d6d8e27809753132493836d729af6f3a42e5590c407084', from: 120000, to: 195600,
    // Uniswap's busiest pool of USDC and ETH. USDC has six decimal places and ETH has eighteen.
    price: { feed: '0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419', every: 3600, pool: '0x88e6A0c2dDD26FEEb64F039a2c41296FcB3f5640', usd: root => 1e12 / root ** 2 },
  },
  'OFFICEDESK-BNB': {
    kind: 'bnb', pace: 0.45, keeper: '0xe2ce6ab80874fa9fa2aae65d277dd6b8e65c9de0', tax: '0x03f042c80ced76e0894441c9e008451e8bd5d45b',
    // PancakeSwap's busiest pool of USDT and BNB. Here both of them have eighteen.
    price: { feed: '0x0567F2323251f0Aab15c8dFb1967E4e8A7D42aeE', every: 27, pool: '0x172fcD41E0913e95784454622d1c3724f546f849', usd: root => 1 / root ** 2 },
  },
}

// Who to ask on each chain. None of them needs a key. The second is only asked when the first doesn't answer.
//   list   how many blocks it will look through at a time for things that happened. The ones without it won't
//   back   how far back that goes, in seconds, or as far as it's polite to ask
export const AWAY = {
  // PublicNode's terms say scripts are welcome, for any use.
  'Ethereum': [{ name: "publicnode's ethereum", url: 'https://ethereum-rpc.publicnode.com', pause: 120, list: 7000, back: 24 * 3600 }],
  'Base': [
    { name: "publicnode's base", url: 'https://base-rpc.publicnode.com', pause: 120, list: 50000, back: 48 * 3600 },
    { name: "base's own", url: 'https://mainnet.base.org', pause: 1100 },
  ],
  'BNB Chain': [
    { name: "publicnode's bnb chain", url: 'https://bsc-rpc.publicnode.com', pause: 120, list: 8000, back: 3600 },
    { name: "bnb chain's own", url: 'https://bsc-dataseed.bnbchain.org', pause: 1100 },
  ],
  // This one's own reader comes first, because it's the only one that lists what has happened.
  'Robinhood Chain': [
    { name: "robinhood chain's own", url: 'https://rpc.mainnet.chain.robinhood.com', pause: 500, list: 500000, back: 14 * 24 * 3600 },
    { name: "publicnode's robinhood chain", url: 'https://robinhood-rpc.publicnode.com', pause: 120 },
  ],
}

// ---------------------------------------------------------------- asking for all of it at once

// Everything on these chains is written in rows of 32 bytes. This makes one, and `words` reads them.
const word = n => BigInt.asUintN(256, BigInt(n)).toString(16).padStart(64, '0')
export const words = text => (text.replace(/^0x/, '').match(/.{64}/g) || []).map(w => BigInt('0x' + w))
export const hex = n => '0x' + n.toString(16)

// There's a contract on all four chains, at the same address on each, that takes a bundle of questions and
// asks them all in the same block. So everything we're told belongs to one moment, and it says which moment
// that was. Any of the questions can fail without spoiling the others.
export const BUNDLE = '0xcA11bde05977b3631167028862bE2a173976CA11'
export function bundled(questions) {
  const parts = questions.map(([to, data]) => word(to) + word(1) + word(96) + word(data.length / 2) + data.padEnd(Math.ceil(data.length / 64) * 64, '0'))
  let at = parts.length * 32
  const where = parts.map(p => { const here = at; at += p.length / 2; return word(here) })
  return '0x' + CALLED['aggregate3((address,bool,bytes)[])'] + word(32) + word(parts.length) + where.join('') + parts.join('')
}
// The answers, in the same order: the words of each one, or null if it failed.
export function unbundled(answer) {
  const bytes = answer.replace(/^0x/, ''), number = at => Number('0x' + bytes.slice(at * 2, at * 2 + 64)), list = number(0), start = list + 32
  return Array.from({ length: number(list) }, (_, i) => {
    const one = start + number(start + i * 32), data = one + number(one + 32), length = number(data)
    return number(one) ? words(bytes.slice((data + 32) * 2, (data + 32 + length) * 2)) : null
  })
}

const question = (to, name, ...about) => [to, CALLED[name] + about.map(word).join('')]
// What we ask about a desk. Every question has a name, so that its answer has one too.
export function questions(c) {
  const p = PLACES[c.id], holds = wallet => question(c.address, 'balanceOf(address)', wallet), shelf = n => question(p.keeper, 'extsload(bytes32)', n)
  return {
    time: question(BUNDLE, 'getCurrentBlockTimestamp()'),
    // Robinhood Chain gives Ethereum's block number when it's asked the usual way. Its own is at 0x64.
    block: c.chain === 'Robinhood Chain' ? question('0x' + '64'.padStart(40, '0'), 'arbBlockNumber()') : question(BUNDLE, 'getBlockNumber()'),
    supply: question(c.address, 'totalSupply()'),
    kept: holds(p.keeper), ours: holds(WALLETS[0]), 'ours too': holds(WALLETS[1]),
    ...(p.pool ? { price: shelf(p.shelf), live: shelf(BigInt(p.shelf) + 3n), pot: shelf(p.pot) } : {
      curve: question(p.keeper, 'getTokenV5(address)', c.address),
      'tax paid': question(p.tax, 'totalQuoteSentToMarketing()'), 'tax waiting': question(p.tax, 'marketQuoteBalance()'),
    }),
    ...(p.price && { feed: question(p.price.feed, 'latestRoundData()'), market: question(p.price.pool, 'slot0()') }),
  }
}
export async function everything(c, r) {
  const all = questions(c), names = Object.keys(all)
  const said = unbundled(await r.ask('eth_call', [{ to: BUNDLE, data: bundled(Object.values(all)) }, 'latest']))
  if (said.length !== names.length) throw new Error(`${r.name} answered something we didn't ask`)
  return Object.fromEntries(names.map((name, i) => [name, said[i]]))
}
export function the(name, got, n = 0) {
  const it = got[name]?.[n]
  if (it === undefined) throw new Error(`nothing was said about the ${name}`)
  return it
}

// ---------------------------------------------------------------- what the answers mean

// Uniswap keeps a price as its square root, times 2^96, in the low 160 bits. A tick is where it is, roughly.
const rootIn = slot => slot & (1n << 160n) - 1n, plain = root => Number(root) / 2 ** 96, atTick = tick => 1.0001 ** (tick / 2)

// The money that's really in a coin, in ETH or BNB, how much of the coin is somebody else's, and
//   mark   something that's never quite the same again once anybody has traded
//   left   the part of it that a trade's own receipt has in it too, so the two can be held side by side
export function whatsThere(c, got) {
  const { pool, from, to } = PLACES[c.id], supply = the('supply', got)
  const elsewhere = supply - the('kept', got) - the('ours', got) - the('ours too', got)
  let much, mark, left
  if (pool) {
    // What the pot could pay out in ETH if everybody sold. There's none left at the last tick it covers. Fees
    // waiting to be collected are kept apart, and aren't in this number.
    const slot = the('price', got), root = rootIn(slot), tick = Number(BigInt.asIntN(24, slot >> 160n)), pot = the('pot', got) & (1n << 128n) - 1n
    if (!root) throw new Error("there's no pool there")
    // The money at work should be exactly what's in our one pot, or none when the price is somewhere the pot
    // doesn't cover. If it isn't, somebody has put some in or taken some out, and we can't tell what's there.
    if (the('live', got) !== (tick >= from && tick < to ? pot : 0n)) throw new Error("the pool isn't only our pot any more")
    much = Number(pot) * (1 / Math.min(Math.max(plain(root), atTick(from)), atTick(to)) - 1 / atTick(to))
    // Uniswap rounds in its own favour, so buying and selling the same coins never brings the price back to
    // quite the same number. The money can come back to the same, to a billionth, so that's no use for this.
    mark = left = String(root)
  } else {
    if (the('curve', got) !== 1n) throw new Error('it has left its curve')
    if (the('curve', got, 9)) throw new Error("it isn't sold for bnb")
    much = Number(the('curve', got, 1)); left = String(the('curve', got, 2))
    // Every trade here pays a tax, so all the tax there's been goes up every time.
    mark = [the('curve', got, 1), left, the('tax paid', got) + the('tax waiting', got)].join(' ')
  }
  if (!(much >= 0) || supply <= 0n || elsewhere < 0n) throw new Error("the numbers don't add up")
  // To the nearest billionth, which is one whole coin. The launch sites' own contracts end up with crumbs far
  // smaller than that from rounding, and a crumb isn't somebody.
  return { much: Math.round(much / 1e9) / 1e9, others: Number((elsewhere * 10n ** 9n + supply / 2n) / supply) / 1e9, mark, left }
}

// Dollars to an ETH or a BNB, from two places, the same way as for SOL. Chainlink's is the middle of what many
// exchanges say. It gets a quarter of an hour longer than it promised, and then it's too old.
export function priceOf(c, got, now) {
  const { every, usd } = PLACES[c.id].price, age = now - Number(the('feed', got, 3))
  if (age > every + 15 * 60) throw new Error(`Chainlink's price is ${Math.round(age / 60)} minutes old`)
  return agreed(Number(the('feed', got, 1)) / 1e8, usd(plain(rootIn(the('market', got)))))
}

// Where to look for trades. Uniswap lists the ones in our pool. Flap doesn't list a coin's trades on their own,
// but the coin lists everybody it moves to and from, and a trade always has Flap at one end.
export const listOf = c => PLACES[c.id].pool ? { address: PLACES[c.id].keeper, topics: [SWAP, PLACES[c.id].pool] } : { address: c.address, topics: [MOVED] }
// The transactions in one of those lists that are worth opening, newest first. The receipts say which were trades.
export const worthOpening = (c, list) => [...new Set(list.filter(l => PLACES[c.id].pool || l.topics.slice(1).some(t => BigInt(t) === BigInt(PLACES[c.id].keeper))).map(l => l.transactionHash).reverse())]

// What one transaction did to a coin, from its receipt. The rule's the same as on Solana, in trades.mjs:
//   trade   money went in and coins came out, or the other way round. Somebody who buys and sells the same
//           coins in one go ends where they started, and that isn't one
//   ours    one of our wallets sent it, or was at either end of the coins that moved
//   byUs    true if one of our wallets sent it, false if they had nothing to do with it, and otherwise not there
//   left    what it left behind
export function whatHappened(c, receipt) {
  const { keeper, pool } = PLACES[c.id], coin = BigInt(c.address), signed = w => BigInt.asIntN(256, w)
  const sent = WALLETS.includes(receipt.from.toLowerCase())
  let money = 0n, coins = 0n, left = null, ours = sent
  for (const { address, topics, data } of receipt.logs) {
    const w = words(data)
    if (BigInt(address) === coin && topics[0] === MOVED) ours ||= topics.slice(1).some(t => WALLETS.some(wallet => BigInt(wallet) === BigInt(t)))
    if (address.toLowerCase() !== keeper) continue
    if (topics[0] === SWAP && topics[1] === pool) { money -= signed(w[0]); coins -= signed(w[1]); left = String(w[2]) }
    if (topics[0] === BOUGHT && w[1] === coin) { money += w[4]; coins -= w[3] }
    if (topics[0] === SOLD && w[1] === coin) { money -= w[4]; coins += w[3] }
    if (topics[0] === OUT && w[0] === coin) left = String(w[1])
  }
  return { trade: money > 0n && coins < 0n || money < 0n && coins > 0n, ours, byUs: sent || (ours ? undefined : false), left, block: Number(receipt.blockNumber) }
}

// Everything the reader has to know about Solana: how addresses work, where a coin keeps its money,
// how to read those accounts, and how to ask for them politely.

import { createHash } from 'node:crypto'

// ---------------------------------------------------------------- addresses

const LETTERS = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'

// An address is 32 bytes written in base 58.
export function toBytes(address) {
  let n = 0n
  for (const letter of address) {
    const digit = LETTERS.indexOf(letter)
    if (digit < 0) throw new Error(`${address} has a letter that addresses never use`)
    n = n * 58n + BigInt(digit)
  }
  const bytes = Buffer.from(n.toString(16).padStart(64, '0'), 'hex')
  if (bytes.length !== 32) throw new Error(`${address} isn't 32 bytes long`)
  return bytes
}

export function toAddress(bytes) {
  let n = BigInt('0x' + Buffer.from(bytes).toString('hex')), out = ''
  while (n > 0n) { out = LETTERS[Number(n % 58n)] + out; n /= 58n }
  for (const b of bytes) { if (b) break; out = '1' + out }
  return out
}

// Programs keep things at addresses worked out from a few words and other addresses, so we work them
// out too, and don't have to keep a list. The rule: hash the words with a number from 255 down, and
// take the first answer that couldn't be anybody's wallet, meaning it isn't a point on the ed25519 curve.
const P = 2n ** 255n - 19n
const D = 37095705934669439343138083508754565189542113879843219016388785533085940283555n

function power(base, times) {
  let out = 1n
  for (base %= P; times; times >>= 1n, base = base * base % P) if (times & 1n) out = out * base % P
  return out
}

function couldBeAWallet(bytes) {
  const y = BigInt('0x' + Buffer.from(bytes).reverse().toString('hex')) & (1n << 255n) - 1n
  const y2 = y * y % P
  return power((y2 + P - 1n) * (D * y2 + 1n), (P - 1n) / 2n) <= 1n
}

export function addressFrom(words, program) {
  const parts = words.map(w => typeof w === 'string' ? Buffer.from(w) : w)
  for (let n = 255; n >= 0; n--) {
    const hash = createHash('sha256')
    for (const p of [...parts, Buffer.from([n]), toBytes(program), Buffer.from('ProgramDerivedAddress')]) hash.update(p)
    const bytes = hash.digest()
    if (!couldBeAWallet(bytes)) return toAddress(bytes)
  }
  throw new Error('no address found')
}

// ---------------------------------------------------------------- who's who on the chain

export const PROGRAM = {
  pump: '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P',      // pump.fun's curves
  pumpswap: 'pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA',  // pump.fun's pools
  meteora: 'dbcij3LWUppWqq96dh6gJWwBifmcGfLSB5D4DuSMaqN',   // Meteora's curves
  token: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',     // most coins on Solana
  token2022: 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb', // the newer kind, which pump.fun uses
  accounts: 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL', // where a wallet keeps each coin
  orca: 'whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc',
  pyth: 'rec5EKMGg6MxZYaMdyBfgwp4d5rB9T1VQH5pJv5LtFJ',
}
export const SOL = 'So11111111111111111111111111111111111111112'
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'

// The chain's own clock, and two prices of SOL that live on the chain. Pyth's is the middle of what
// many exchanges say, and it's put there for anybody to read. Orca's is what SOL is changing hands for
// in its biggest pool of SOL and USDC. Neither needs a key and nobody else's website is involved.
export const CLOCK = 'SysvarC1ock11111111111111111111111111111111'
export const PYTH_SOL = '7UVimffxr9ow1uXYxsr4LHAcV58mLzhmwaeKvJ1pjLiE'
export const ORCA_SOL = 'Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE'
const PYTH_SOL_FEED = 'ef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d'

// One coin of ours isn't on pump.fun. Its curve is Meteora's, and this is where it is.
const METEORA_CURVES = { DESKPAY: 'BW6mPdVx74YMXG6JsEoyhLXEcXkHytwJXiBZZHJe6zhT' }

const accountOf = (owner, mint, kind) => addressFrom([toBytes(owner), toBytes(kind), toBytes(mint)], PROGRAM.accounts)

// Where a coin's things are kept.
//   curve     the curve, or the pool once a coin has left its curve
//   vault     the coins that are still in it
//   solVault  the SOL that's in it, where that has an account of its own (a pump.fun curve holds its SOL itself)
//   ours      the office's own coins
export function placeOf(coin, office) {
  const mint = coin.address, m = toBytes(mint)
  if (coin.kind === 'pool') {
    const authority = addressFrom(['pool-authority', m], PROGRAM.pump)
    const curve = addressFrom(['pool', Buffer.from([0, 0]), toBytes(authority), m, toBytes(SOL)], PROGRAM.pumpswap)
    return {
      type: 'pumpswap', mint, curve, vault: accountOf(curve, mint, PROGRAM.token2022),
      solVault: accountOf(curve, SOL, PROGRAM.token), ours: accountOf(office, mint, PROGRAM.token2022),
    }
  }
  if (METEORA_CURVES[coin.id]) {
    const curve = METEORA_CURVES[coin.id], vault = of => addressFrom(['token_vault', toBytes(of), toBytes(curve)], PROGRAM.meteora)
    return { type: 'meteora', mint, curve, vault: vault(mint), solVault: vault(SOL), ours: accountOf(office, mint, PROGRAM.token) }
  }
  const curve = addressFrom(['bonding-curve', m], PROGRAM.pump)
  return { type: 'pump', mint, curve, vault: accountOf(curve, mint, PROGRAM.token2022), solVault: null, ours: accountOf(office, mint, PROGRAM.token2022) }
}

// ---------------------------------------------------------------- reading accounts

const tag = name => createHash('sha256').update('account:' + name).digest().subarray(0, 8)
const key = (b, at) => toAddress(b.subarray(at, at + 32))
const u64 = (b, at) => Number(b.readBigUInt64LE(at))
const u128 = (b, at) => Number(b.readBigUInt64LE(at) + (b.readBigUInt64LE(at + 8) << 64n))

// The bytes of an account, once we're sure it's the kind of account we think it is.
function open(account, program, name) {
  if (!account) throw new Error(`there's no ${name} there`)
  if (account.owner !== program) throw new Error(`that ${name} belongs to another program`)
  const bytes = Buffer.from(account.data[0], 'base64')
  if (name !== 'mint' && name !== 'token account' && !bytes.subarray(0, 8).equals(tag(name))) throw new Error(`that isn't a ${name}`)
  return bytes
}

// How many of a coin exist, in millionths.
const supplyOf = (account, kind) => u64(open(account, kind, 'mint'), 36)

// How many a token account holds. All of the ones we ask about are there, the office's own as well, because
// it holds some of every coin in the building. So if one's missing, something's wrong with the answer.
// Taking it for a zero would make all of the office's coins look like somebody else's.
function holds(account, kind, mint) {
  const b = open(account, kind, 'token account')
  if (key(b, 0) !== mint) throw new Error('that token account is for another coin')
  return u64(b, 64)
}

// The money that's really in a coin, in SOL, how much of the coin is somebody else's, and how many coins
// are still in the curve or the pool, in millionths.
export function whatsInIt(place, got) {
  const kind = place.type === 'meteora' ? PROGRAM.token : PROGRAM.token2022
  const supply = supplyOf(got[place.mint], kind)
  const inCurve = holds(got[place.vault], kind, place.mint)
  const ours = holds(got[place.ours], kind, place.mint)
  let lamports
  if (place.type === 'pump') {
    // A pump.fun curve starts out with pretend SOL in it, to set the first price. We only count the
    // real part, which is what it could pay out if everybody sold. Fees waiting to be collected are
    // kept apart by the curve and aren't in this number.
    const b = open(got[place.curve], PROGRAM.pump, 'BondingCurve')
    if (b[48]) throw new Error('it has left its curve, so its kind in staff.json should be "pool"')
    lamports = u64(b, 32)
  } else if (place.type === 'meteora') {
    const b = open(got[place.curve], PROGRAM.meteora, 'VirtualPool')
    if (key(b, 136) !== place.mint) throw new Error('that curve is for another coin')
    lamports = u64(b, 240)
    if (lamports > holds(got[place.solVault], PROGRAM.token, SOL)) throw new Error("the curve doesn't have as much as it says")
  } else {
    // A pool keeps fees that are waiting to be collected in the same place as its own SOL, so they come off.
    const b = open(got[place.curve], PROGRAM.pumpswap, 'Pool')
    if (key(b, 43) !== place.mint || key(b, 75) !== SOL) throw new Error('that pool is for another pair')
    if (key(b, 139) !== place.vault || key(b, 171) !== place.solVault) throw new Error('that pool keeps its money somewhere else')
    const waiting = b.length >= 287 ? u64(b, 271) + u64(b, 279) : 0
    lamports = holds(got[place.solVault], PROGRAM.token, SOL) - waiting
  }
  const elsewhere = supply - inCurve - ours
  if (lamports < 0 || supply <= 0 || elsewhere < 0) throw new Error("the numbers don't add up")
  // Nobody's last crumb gets rounded away. When the page says nobody else has any, that has to mean nobody.
  const others = elsewhere && Math.max(1, Math.round(elsewhere / supply * 1e9)) / 1e9
  return { sol: lamports / 1e9, others, coins: inCurve }
}

export const clockIn = got => Number(open(got[CLOCK], 'Sysvar1111111111111111111111111111111111111', 'mint').readBigInt64LE(32))

// What two places say one of something costs, in dollars. If they're more than 3% apart one of them is wrong,
// we can't tell which, and it's better to keep the old price and say how old it is.
export function agreed(one, other) {
  if (!(one > 0 && other > 0) || Math.abs(one - other) / Math.min(one, other) > 0.03) throw new Error(`the two prices don't agree: ${one} and ${other}`)
  return Math.round(one * 100) / 100
}

export function priceOfSol(got, now) {
  const p = open(got[PYTH_SOL], PROGRAM.pyth, 'PriceUpdateV2')
  if (p[40] !== 1 || p.subarray(41, 73).toString('hex') !== PYTH_SOL_FEED) throw new Error("that isn't Pyth's price of SOL")
  const pyth = Number(p.readBigInt64LE(73)) * 10 ** p.readInt32LE(89), age = now - Number(p.readBigInt64LE(93))
  if (age > 15 * 60) throw new Error(`Pyth's price is ${Math.round(age / 60)} minutes old`)
  const o = open(got[ORCA_SOL], PROGRAM.orca, 'Whirlpool')
  if (key(o, 101) !== SOL || key(o, 181) !== USDC) throw new Error("that isn't Orca's pool of SOL and USDC")
  return agreed(pyth, (u128(o, 65) / 2 ** 64) ** 2 * 1000) // SOL has nine decimal places and USDC six
}

// ---------------------------------------------------------------- asking

const nap = ms => new Promise(done => setTimeout(done, ms))

// Two public readers of the chain. Neither needs a key. We go to the first for everything it can
// answer, and to the second only when the first doesn't answer or doesn't remember that far back.
//   most   how many accounts it gives at a time
//   pause  the least time between two questions of the same kind, in milliseconds
export const READERS = [
  // PublicNode says this is free, scripts included, with no account. It remembers a bit less than a day.
  { name: 'publicnode', url: 'https://solana-rpc.publicnode.com', most: 10, pause: 120 },
  // Solana's own. It remembers everything, and allows ten questions of a kind in ten seconds.
  { name: 'solana', url: 'https://api.mainnet.solana.com', most: 100, pause: 1100 },
]

// Turns one of those into something you can ask. Questions wait their turn. One that gets a bad answer is
// asked once more after a rest. One that gets no answer at all isn't, because then it's time to ask
// somebody else. Nor is one that's been turned down. After `stop`, a time in milliseconds, nothing more is
// asked.
const TURNED_DOWN = [-32601, -32602, -32701] // we don't do that, not like that, and not that much at a time
export function reader({ name, url, pause, ...more }, { fetch = globalThis.fetch, stop = Infinity, rest = 1500, patience = 6000 } = {}) {
  const next = {}
  let asked = 0
  async function once(method, params) {
    const start = Math.max(Date.now(), next[method] || 0)
    if (start > stop) throw Object.assign(new Error('ran out of time'), { final: true })
    next[method] = start + pause
    if (start > Date.now()) await nap(start - Date.now())
    asked++
    const answer = await fetch(url, {
      method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(patience),
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    })
    if (!answer.ok) {
      // Told to slow down, every question of that kind waits, not only this one.
      const wait = answer.status === 429 ? Number(answer.headers.get('retry-after')) * 1000 || 3 * rest : rest
      next[method] = Math.max(next[method], Date.now() + wait)
      throw new Error(`${name} said ${answer.status}`)
    }
    const said = await answer.json()
    if (said.error || said.result === undefined) throw Object.assign(new Error(`${name} said ${said.error?.message || 'nothing'}`), { refused: TURNED_DOWN.includes(said.error?.code) })
    return said.result
  }
  async function ask(method, params) {
    try { return await once(method, params) } catch (e) {
      if (e.final || e.refused || e.name === 'TimeoutError') throw e
      await nap(rest)
      return once(method, params)
    }
  }
  // The time of the oldest thing it remembers. Asked about anything older, it doesn't say that it has
  // forgotten. It says there was nothing.
  let since
  const remembers = () => since ??= ask('getFirstAvailableBlock', []).then(first => first ? ask('getBlockTime', [first]) : 0)
  return { name, ...more, ask, remembers, get asked() { return asked } }
}

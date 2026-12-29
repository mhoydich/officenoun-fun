// Whether an address is one at all. Each chain has its own way of catching a slip of the pen.

import { createHash } from 'node:crypto'
import { toBytes } from '../tools/chain.mjs'

// Ethereum's hash. It's nearly the SHA-3 that Node knows, but not quite.
export function keccak(text) {
  const M = (1n << 64n) - 1n, turn = (x, n) => n ? (x << BigInt(n) | x >> BigInt(64 - n)) & M : x
  const given = Buffer.from(text), all = Buffer.alloc(given.length - given.length % 136 + 136), s = Array(25).fill(0n)
  given.copy(all); all[given.length] ^= 0x01; all[all.length - 1] ^= 0x80
  for (let at = 0; at < all.length; at += 136) {
    for (let i = 0; i < 17; i++) s[i] ^= all.readBigUInt64LE(at + i * 8)
    for (let round = 0, r = 1; round < 24; round++) {
      const c = [0, 1, 2, 3, 4].map(x => s[x] ^ s[x + 5] ^ s[x + 10] ^ s[x + 15] ^ s[x + 20])
      for (let i = 0; i < 25; i++) s[i] ^= c[(i + 4) % 5] ^ turn(c[(i + 1) % 5], 1)
      let x = 1, y = 0, last = s[1]
      for (let t = 0; t < 24; t++) { // turn every lane but the first, and move them round
        const next = (2 * x + 3 * y) % 5
        x = y; y = next
        const was = s[x + 5 * y]
        s[x + 5 * y] = turn(last, (t + 1) * (t + 2) / 2 % 64); last = was
      }
      for (let row = 0; row < 25; row += 5) {
        const a = s.slice(row, row + 5)
        for (let i = 0; i < 5; i++) s[row + i] = a[i] ^ ~a[(i + 1) % 5] & M & a[(i + 2) % 5]
      }
      for (let j = 0; j < 7; j++) { // every round has a number of its own, out of a small register
        if (r & 1) s[0] ^= 1n << BigInt((1 << j) - 1)
        r = r << 1 ^ (r >> 7) * 0x171
      }
    }
  }
  const out = Buffer.alloc(32)
  for (let i = 0; i < 4; i++) out.writeBigUInt64LE(s[i], i * 8)
  return out.toString('hex')
}

const LETTERS = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
const sha = bytes => createHash('sha256').update(bytes).digest()

export const wellFormed = {
  // 32 bytes in base 58, which is all that Solana asks.
  Solana(address) { try { return toBytes(address).length === 32 } catch { return false } },
  // Capitals and small letters have to agree with the address's own hash.
  Ethereum(address) {
    if (!/^0x[0-9a-fA-F]{40}$/.test(address)) return false
    const small = address.slice(2).toLowerCase(), hash = keccak(small)
    return address === '0x' + [...small].map((c, i) => parseInt(hash[i], 16) > 7 ? c.toUpperCase() : c).join('')
  },
  // A contract starts with KT1, and its last four bytes are a hash of the rest.
  Tezos(address) {
    if (!/^KT1[1-9A-HJ-NP-Za-km-z]{33}$/.test(address)) return false
    let n = 0n
    for (const c of address) n = n * 58n + BigInt(LETTERS.indexOf(c))
    const b = Buffer.from(n.toString(16).padStart(54, '0'), 'hex')
    return b.length === 27 && b.subarray(0, 3).equals(Buffer.from([2, 90, 121])) && sha(sha(b.subarray(0, 23))).subarray(0, 4).equals(b.subarray(23))
  },
}
// These do it the way Ethereum does.
for (const chain of ['Robinhood Chain', 'Base', 'BNB Chain']) wellFormed[chain] = wellFormed.Ethereum

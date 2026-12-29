// What counts as a trade, whose it was, and how to find the last one.
//
// A trade is one transaction that went through, in which
//   1. the coins in the curve (or the pool) changed,
//   2. people's wallets ended up with more of the coin and there's more money in the curve (a buy),
//      or people's wallets ended up with less of it and there's less money in the curve (a sale).
//
// We go by what moved and not by what the program calls itself, because the exchanges keep bringing out
// new kinds of buy and sell. Going by what moved leaves out everything that only looks like a trade:
//   an attempt that failed            nothing moved
//   a robot touching a pool all day   it goes through, and nothing moved
//   sending coins to a friend         the curve's coins didn't change
//   sending coins to the curve        no money came out for them
//   burning coins                     the same
//   fees being collected              money came out of the curve and no coins moved
//   putting money into a pool         coins and money went the same way
//   making a coin nobody bought yet   the coins went to the curve and nobody's wallet has any
// Somebody who buys and sells the same coins in a single transaction ends where they started, and
// that isn't counted either.
//
// It's the office's trade if the office's wallet signed it, or if the coins that moved were the
// office's. Otherwise it's somebody else's. When in doubt it's ours, because a light that's on has to
// mean that somebody else was really there.
//
// That won't do for saying "that was us" out loud. So `byUs` is only there when it's certain. It's true
// if the office's wallet signed it, or if all the coins that were sold were the office's. It's false if
// the office didn't sign it and none of its coins moved. Somebody could buy a few and have them sent to
// the office, and then it's neither.

// What one transaction did to a coin. `before` and `after` are what was in the curve, or null when the
// transaction never touched it.
export function whatMoved(tx, place, office) {
  const keys = tx.transaction.message.accountKeys.map(k => k.pubkey)
  // Everybody's balance of one coin, by account. One that's missing on one side was empty on that side.
  const held = {}
  const note = (list, side) => {
    for (const b of list || []) {
      const h = held[b.mint + keys[b.accountIndex]] ??= { mint: b.mint, account: keys[b.accountIndex], owner: b.owner, before: 0, after: 0, seen: 0 }
      h[side] = Number(b.uiTokenAmount.amount); h.seen++
    }
  }
  note(tx.meta.preTokenBalances, 'before'); note(tx.meta.postTokenBalances, 'after')
  const all = Object.values(held), at = keys.indexOf(place.curve)
  const vault = all.find(h => h.account === place.vault)
  const money = place.solVault ? all.find(h => h.account === place.solVault)
    : at < 0 ? null : { before: tx.meta.preBalances[at], after: tx.meta.postBalances[at] }
  const side = s => money ? { sol: money[s], coins: vault?.[s] } : null
  const moved = { before: side('before'), after: side('after'), trade: null }
  if (tx.meta.err || !vault || !money) return moved

  const wallets = all.filter(h => h.mint === place.mint && h.account !== place.vault)
  const toPeople = wallets.reduce((sum, w) => sum + w.after - w.before, 0), toCurve = money.after - money.before
  const changed = vault.before !== vault.after
  const buy = changed && toPeople > 0 && toCurve > 0, sale = changed && toPeople < 0 && toCurve < 0
  if (!buy && !sale) return moved

  const signed = tx.transaction.message.accountKeys.some(k => k.signer && k.pubkey === office), our = w => w.owner === office
  const went = wallets.filter(w => buy ? w.after > w.before : w.after < w.before), touched = wallets.some(w => our(w) && w.after !== w.before)
  const certain = signed || sale && went.every(our)
  moved.trade = {
    at: tx.blockTime, kind: buy ? 'buy' : 'sale', ours: signed || went.some(our), byUs: certain || (touched ? undefined : false),
    coins: Math.abs(toPeople) / 1e6, sol: Math.abs(toCurve) / 1e9,
  }
  return moved
}

const same = (a, b) => a.sol === b.sol && (a.coins === undefined || b.coins === undefined || a.coins === b.coins)

// The next transaction back that changed what's in the curve, or `end` if there isn't one.
//
// Robots can touch a pool hundreds of times in a minute without changing anything, and it would be rude
// to open them all. If the balance before one transaction is the same as the balance before a much older
// one, nothing happened in between. So we go back in longer and longer jumps until the balance is
// different, then halve the gap until we have the transaction that did it.
async function nextChange(list, from, end, look) {
  const start = (await look(list[from])).before
  if (!start) return from + 1
  let near = from
  const quiet = async k => {
    // One that never touched the curve didn't change it either, so ask the one after it.
    for (; k > near; k--) { const { before } = await look(list[k]); if (before) return same(before, start) }
    return true
  }
  for (let step = 1; ; step *= 2) {
    let far = Math.min(near + step, end - 1)
    if (far === near) return end
    if (await quiet(far)) { near = far; continue }
    while (far - near > 1) { const middle = (near + far) >> 1; if (await quiet(middle)) near = middle; else far = middle }
    return far
  }
}

// Goes back through a coin's transactions until it has the last trade by anybody, with whose it was if
// that's certain, and the last one by somebody else if there was one in the last day.
//   list    transactions that went through, newest first: { signature, blockTime }
//   look    opens one and says what moved
//   dayAgo  the time a day ago, in seconds
export async function lastTrades(list, look, dayAgo) {
  const today = list.filter(t => t.blockTime >= dayAgo).length
  let last = null, lastOther = null, byUs
  for (let i = 0, end = list.length; i < end;) {
    const { trade } = await look(list[i])
    if (trade) {
      if (last === null) ({ at: last, byUs } = trade)
      if (!trade.ours) { if (trade.at >= dayAgo) lastOther = trade.at; break }
      end = today // from here on only somebody else's matters, and only if it was in the last day
      if (i >= end) break
    }
    i = await nextChange(list, i, end, look)
  }
  return { last, lastOther, byUs }
}

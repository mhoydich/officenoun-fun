// Somebody's file: one sheet of paper, printed in Jost and filled in by typewriter.
import { sheet as blank, stamp } from './paint.js'
import { layDown } from './faces.js'
import { inside } from './money.js'
import { amount, born, cash, day, floorName, inIt, joke, many, promise, read, sending, share, spoken, wentOut } from './words.js'

// The one coin that's left pump.fun's curve, and when.
const LEFT = { OFFICENOUN: '2026-12-21T04:51:24Z' }
const SAME = { OFFICENOUN: 'other coins use the same name. four of them are ours too, on floors 10, 9, 6 and 3. this one is the one at this address, all of it.' }
// Those four, and what one of them charges. The coin's own code only starts the year when it leaves the curve.
const DESKS = "four of our coins have this name, on floors 10, 9, 6 and 3, and each has a chain of its own. nothing joins them up, so this one can't move to another chain. none of them is OFFICENOUN."
const TAX = { 'OFFICEDESK-BNB': "every trade pays a 1% tax. the office gets nine tenths of it, and flap keeps the rest. it stops a year after the coin leaves flap's curve." }

function el(tag, more = {}, ...inside) {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(more)) k === 'class' ? (e.className = v) : k in e ? (e[k] = v) : e.setAttribute(k, v)
  e.append(...inside.filter(x => x != null && x !== false))
  return e
}
// The same as a birthday, without the day of the week.
const left = iso => born(Date.parse(iso)).replace(/^\w+ /, '').replace(/, (?=\d+:)/, ' at ')
const typed = (label, ...inside) => el('div', { class: 'row' }, el('dt', {}, label), el('dd', {}, ...inside))
const link = (href, words) => el('a', { href, target: '_blank', rel: 'noopener noreferrer' }, words)

// A paperclip, as much of it as you see from this side.
const WIRE = ['#..#..#', '#..#..#', '#..#..#', '#..#..#', '#..#..#', '#..#..#', '#..#..#', '#..#..#', '#..#..#', '#..#..#', '#..#..#', '#..#..#', '#..#..#', '...#..#', '...#..#', '...#..#', '....##.']
function paperclip() {
  const [c, g] = blank(8, 18)
  c.className = 'clip'
  stamp(g, 1, 1, WIRE, { '#': 'rgba(70,50,30,.28)' }); stamp(g, 0, 0, WIRE, { '#': '#8d949c' }); stamp(g, 0, 0, WIRE.map(r => r.replace(/#(?=..)/, '@')), { '@': '#c5ccd2' })
  return c
}

const OUT = 280, BACK = 220     // how long the paper takes to come out, and to go back
const PATIENCE = 1500           // how long a picture has to turn up

// drawn(who) gives a canvas of them at their desk. floorOf says which floor they're on, and beside who's either side.
// going(ms) hears when it starts to go back and how long that'll take, and gone() when it has.
export function makeFile({ dialog, drawn, floorOf, beside, money, ears, still, go, going, gone }) {
  let who = null

  function petty(p) {
    const held = inside(money(), p.id)
    if (p.kind === 'old') return [el('p', {}, 'none. it never had a market of its own.')]
    if (!held) return [el('p', {}, "we couldn't read it. we'll look again in a bit.")]
    const { much, kind, cents } = held
    const canvas = el('canvas', { role: 'img', 'aria-label': cents ? `${cash(cents)}, laid out in notes and coins` : 'nothing' })
    canvas.dataset.cents = cents
    return [el('p', {}, inIt(p, held)), cents > 0 && canvas, el('p', { class: 'read' }, `${much > 0 ? amount(much, kind) + ', ' : ''}${read(held.read, held.priced, kind)}`)]
  }
  function whose(p) {
    if (p.kind === 'old') return null
    const v = money()?.coins?.[p.id]
    if (!v || v.others == null) return "we couldn't check."
    return v.others > 0 ? `${share(v.others)} of it's somebody else's.` : 'us. nobody else has any.'
  }

  // The coin's own picture. The paper's blank until it's here, and if it isn't soon there's a photo of them at their desk.
  function photo(p) {
    const shot = el('figure', { class: 'shot' }, paperclip()), snap = () => { shot.classList.add('snap'); shot.prepend(drawn(p)) }
    if (!p.picture) { snap(); return shot }
    const img = new Image(), late = setTimeout(snap, PATIENCE)
    img.alt = `the coin's own picture: ${spoken(p)}`; img.decoding = 'async'; img.src = p.picture
    img.decode().then(() => {
      clearTimeout(late); img.className = 'over'; shot.append(img)
      const settle = () => { shot.classList.remove('snap'); shot.querySelector('canvas:not(.clip)')?.remove() }
      if (still()) settle(); else img.animate([{ opacity: 0 }, { opacity: 1 }], 140).onfinish = settle
    }, () => { if (!shot.classList.contains('snap')) { clearTimeout(late); snap() } })
    return shot
  }

  function sheet(p, shot = photo(p)) {
    const v = money()?.coins?.[p.id], status = el('span', { class: 'did', role: 'status' }), [before, after] = beside(p.id)
    const copy = el('button', { type: 'button', class: 'copy' }, 'copy it')
    copy.addEventListener('click', async () => { copy.textContent = await toClipboard(p.address, address) ? 'copied' : "it's picked out. copy it from there"; setTimeout(() => { copy.textContent = 'copy it' }, 2600) })
    const address = el('span', { class: 'address' }, p.address)
    const send = el('button', { type: 'button', class: 'link' }, 'send somebody to this window')
    send.addEventListener('click', async () => {
      const url = new URL('#' + encodeURIComponent(p.id), location.href).href
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        try { await navigator.share(sending(p, url)); status.textContent = 'sent from your phone.' } catch (e) { if (e.name !== 'AbortError') status.textContent = await toClipboard(url) ? 'the link\'s copied. paste it to somebody.' : url }
      } else status.textContent = await toClipboard(url) ? "the link's copied. paste it to somebody." : url
    })
    const step = (word, q) => { if (!q) return null; const b = el('button', { type: 'button', class: 'link' }, `${word}: `, el('span', q.lang ? { lang: q.lang } : {}, q.name)); b.addEventListener('click', () => go(q.id)); return b }
    // There's one at the top, and one where your thumb is when you've read to the end.
    const back = how => { const b = el('button', { type: 'button', class: how }, 'put it back'); b.addEventListener('click', shut); return b }
    const named = el('h2', { id: 'file-name', tabIndex: -1, ...(p.lang ? { lang: p.lang } : {}) }, p.name)

    return el('div', { class: 'paper' },
      el('div', { class: 'top' }, shot, el('div', {}, back('back'), named, p.say && el('p', { class: 'means' }, p.say), p.ticker !== p.name && el('p', { class: 'ticker' }, p.ticker))),
      el('p', { class: 'joke' }, joke(p)),
      el('p', { class: 'ways send' }, send, status),
      el('dl', {},
        typed('started', born(Date.parse(p.started))),
        LEFT[p.id] && typed('left', `pump.fun's curve, on ${left(LEFT[p.id])}. it's had a pool of its own since.`),
        typed('works on', floorName(floorOf(p.id))),
        typed('petty cash', ...petty(p)),
        whose(p) && typed('belongs to', whose(p)),
        p.kind === 'old' && typed('made so far', many(p.made)),
        p.kind === 'old' && p.out != null && typed('left the office', wentOut(p)),
        v?.last && typed('last in', day(Date.parse(v.last))),
        p.note && typed('note', el('span', { class: 'red' }, p.note + '.')),
        TAX[p.id] && typed('tax', TAX[p.id]),
        p.kind === 'desk' && typed('same name', DESKS),
        typed('address', address, SAME[p.id] && el('p', { class: 'red' }, SAME[p.id]), copy)),
      el('p', { class: 'promise' }, promise(p)),
      el('p', { class: 'ways' }, p.pump && link(p.pump, 'its page on pump.fun'), p.launch && link(p.launch.page, `its page on ${p.launch.on}`), link(p.chainLink, 'see it on the chain'), p.about && link(p.about, 'our own page about all four')),
      el('p', { class: 'ways' }, step('before', before), step('after', after)),
      el('p', { class: 'ways' }, back('link')))
  }
  // The money's laid out to fit the paper, so it can only be done once the paper's there.
  function count() {
    const p = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--p')) || 2
    for (const c of dialog.querySelectorAll('canvas[data-cents]')) { layDown(c, +c.dataset.cents, Math.floor(c.parentElement.clientWidth / p) - 1); c.style.width = c.width * p + 'px' }
    const clip = dialog.querySelector('.clip'); if (clip) clip.style.width = clip.width * p + 'px'
  }
  const wide = () => document.documentElement.classList.contains('beside'), side = () => document.documentElement.classList.contains('side')
  function slide(from, to, ms, ease) { return dialog.animate([{ transform: from }, { transform: to }], { duration: ms, easing: ease, fill: 'both' }) }
  const off = () => side() ? 'translateX(-110%)' : wide() ? 'translateX(110%)' : 'translateY(105%)'
  // turned is when it last came out or went back, and leaving's while it's on its way.
  let moving = null, leaving = false, turned = -1e9

  function open(p) {
    const again = dialog.open && who
    if (again === p && !leaving) return
    who = p; leaving = false
    dialog.replaceChildren(sheet(p))
    document.documentElement.classList.add('reading')
    if (!dialog.open) { dialog.showModal(); turned = performance.now() }
    if (again) dialog.querySelector('h2').focus({ preventScroll: true })
    dialog.scrollTop = 0
    count(); ears.paper()
    moving?.cancel(); moving = null
    if (!still()) moving = again ? slide(wide() ? 'translateX(14px)' : 'translateY(14px)', 'none', 180, 'ease-out') : slide(off(), 'none', OUT, 'cubic-bezier(.2,.9,.25,1)')
  }
  function shut() {
    if (!dialog.open || leaving) return
    leaving = true; turned = performance.now(); ears.paper()
    document.documentElement.classList.remove('reading'); going(still() ? 0 : BACK)
    if (still()) return away()
    moving = slide('none', off(), BACK, 'cubic-bezier(.32,0,.67,1)')
    moving.onfinish = () => { away(); moving?.cancel(); moving = null }
  }
  // A busy browser can be slow to say it's shut, and there could be another one out by then. So nobody waits to be told.
  function away() {
    if (dialog.open) dialog.close()
    if (!who) return
    who = null; leaving = false
    document.documentElement.classList.remove('reading'); dialog.replaceChildren(); gone()
  }
  dialog.addEventListener('cancel', e => { e.preventDefault(); shut() })
  dialog.addEventListener('close', () => { if (!dialog.open) away() })
  dialog.addEventListener('keydown', e => {
    const q = !e.metaKey && !e.ctrlKey && !e.altKey && who && !leaving && { ArrowLeft: beside(who.id)[0], ArrowRight: beside(who.id)[1] }[e.key]
    if (q) { e.preventDefault(); go(q.id) }
  })
  // Anywhere off the paper puts it back, and there's nothing there to select.
  dialog.addEventListener('click', e => { if (e.target === dialog) shut() })
  dialog.addEventListener('mousedown', e => { if (e.target === dialog) e.preventDefault() })
  addEventListener('resize', () => { if (dialog.open) count() })

  return { open, shut, again() { if (who) { const y = dialog.scrollTop; dialog.replaceChildren(sheet(who, dialog.querySelector('.shot'))); count(); dialog.scrollTop = y } }, get who() { return who }, turning: at => at - turned < 400 && at - turned > -1500 }
}

async function toClipboard(text, shown) {
  try { await navigator.clipboard.writeText(text); return true } catch {}
  if (!shown) return false
  const r = document.createRange(); r.selectNodeContents(shown); const s = getSelection(); s.removeAllRanges(); s.addRange(r)
  try { return document.execCommand('copy') } catch { return false }
}

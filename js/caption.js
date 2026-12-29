// The line at the foot of the screen, like a subtitle, and under it what's on their desk. It waits for the finger
// to settle on somebody or go, holds long enough to be read, and never gets more than a moment behind. When there's
// nobody to talk about it says where the owl is, or where it's still dark, and that's a button that takes you there.
import { clamp } from './paint.js'

const SETTLE = 90, HOLD = 420, LATE = 700
const HEARD = 650        // a line's only read out when it's been up for this long and the finger hasn't gone on to somebody else
const LATER = 3400       // and this is how long somebody has with a joke before they're told what else they can do

export function makeCaption({ box, live, button, idle, still = () => false }) {
  let shown = null, said = '', at = 0, want = null, since = 0, last = -1e9, timer = 0, away = 0, told = 0, more = 0
  const [text, under, go] = box.children, parts = [...under.children].slice(0, 3), hint = document.createElement('p')
  hint.id = 'hint'; hint.hidden = box.hidden = true; box.after(hint)
  const all = line => [line.text, line.link, ...(line.till || [])].filter(Boolean).join(' ')
  const tell = (words, ms = HEARD) => { clearTimeout(told); told = setTimeout(() => { if (live.textContent !== words) live.textContent = words }, ms) }
  // A browser keeps a box as wide as it can be once its words have wrapped. This takes it in to the longest line.
  function fit() {
    for (const panel of [box, hint]) {
      panel.style.width = ''
      const style = getComputedStyle(panel), lines = (panel === box ? [...box.children] : [hint]).flatMap(p => { const r = document.createRange(); r.selectNodeContents(p); return [...r.getClientRects()] }).filter(b => b.width)
      if (lines.length) panel.style.width = Math.ceil(Math.max(...lines.map(b => b.right)) - Math.min(...lines.map(b => b.left)) + 1 + parseFloat(style.paddingLeft) + parseFloat(style.paddingRight)) + 'px'
    }
  }
  function show(line, heard) {
    const words = all(line), same = shown && said === words
    want = null; since = 0; shown = line; said = words
    if (!same) {
      at = performance.now()
      const [on, off] = line.quiet ? [go, text] : [text, go]
      box.hidden = false
      on.textContent = line.text; off.textContent = ''; on.hidden = false; off.hidden = true
      if (line.link) { const u = document.createElement('u'); u.textContent = line.link; on.append(' ', u) }
      if (line.quiet) go.setAttribute('aria-label', `${words} ${line.way}`)
      parts.forEach((e, i) => { e.textContent = line.till?.[i] || '' })
      button.hidden = under.hidden = !line.who
      box.classList.toggle('quiet', !!line.quiet)
      // It has its room from the start, so nothing moves when it comes.
      clearTimeout(more); hint.classList.remove('on'); hint.textContent = line.hint || ''; hint.hidden = !line.hint
      if (line.hint) more = setTimeout(() => { hint.classList.add('on'); tell(line.hint) }, LATER)
      fit()
      if (!still()) for (const e of box.children) e.animate?.([{ opacity: 0, transform: 'translateY(3px)' }, { opacity: 1, transform: 'none' }], { duration: 120, easing: 'ease-out' })
    }
    // Once the hint's been read out as well, there's no going back to the joke.
    if (!line.quiet && !(same && line.hint && live.textContent === line.hint)) tell(words, heard)
    linger(line)
  }
  // Nobody stays up for ever, and not for as long when there's somewhere you're wanted. Unless it's what you came for.
  function linger(line) {
    clearTimeout(away)
    if (!line.quiet && !line.stay) away = setTimeout(() => { const next = quiet(); show(next); if (next.soon) tell(said) }, quiet().soon ? 1500 + said.length * 32 : 3600 + said.length * 60)
  }
  const quiet = () => ({ ...idle(), quiet: true })
  const held = now => shown && !shown.quiet ? Math.max(0, at + HOLD - now) : 0
  function soon(ms) { clearTimeout(timer); timer = setTimeout(() => want && show(want), ms) }
  return {
    // Somebody's under the finger.
    ask(line) {
      const now = performance.now(), pace = now - last
      last = now
      if (shown && said === all(line) && !want) { linger(line); return }
      want = line; since = since || now; clearTimeout(told)
      // On the way along a floor nobody's settled until they've been over a window for longer than they were over the last.
      if (now - since > LATE) { clearTimeout(timer); show(line) } else soon(Math.min(since + LATE - now, Math.max(pace < 300 ? clamp(pace * 1.6, 150, 260) : SETTLE, held(now))))
    },
    // The finger's gone, so whoever it was on last is the one.
    lifted() { if (want) soon(held(performance.now())) },
    // Something worth saying straight away.
    say(line) { clearTimeout(timer); show(line, 0) },
    // Whoever was sent here has done something, so theirs is a line like any other now.
    free() {
      clearTimeout(more); hint.classList.remove('on')
      for (const line of [want, shown]) if (line?.stay) { line.stay = false; if (line === shown) linger(line) }
    },
    // Somebody's gone off to read something else.
    rest() { if (want || (shown && !shown.quiet)) { clearTimeout(timer); clearTimeout(away); show(quiet()) } },
    // Only heard when there's nothing better on.
    idle() { if ((!shown || shown.quiet) && !want) show(quiet()) },
    // The money's been counted, so whoever's up there might have something else on their desk.
    again() { if (shown?.who && !want) show(shown) },
    get who() { return shown && shown.who },
    get go() { return shown && shown.go },
    fit,
  }
}

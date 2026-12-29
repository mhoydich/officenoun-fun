// The line at the foot of the screen, like a subtitle, and under it what's on their desk. It waits for the finger
// to settle on somebody, holds long enough to be read, and never gets more than a second behind. When there's
// nobody to talk about it says where the owl is, and that's a button that takes you to him.
const SETTLE = 130, HOLD = 650, LATE = 1000

export function makeCaption({ box, live, button, idle }) {
  let shown = null, said = '', at = 0, want = null, since = 0, timer = 0, away = 0
  const [text, under, owl] = box.children, parts = [...under.children].slice(0, 3)
  const all = line => [line.text, ...(line.till || [])].filter(Boolean).join(' ')
  // A browser keeps a box as wide as it can be once its words have wrapped. This takes it in to the longest line.
  function fit() {
    box.style.width = ''
    const style = getComputedStyle(box), lines = [...box.children].flatMap(p => { const r = document.createRange(); r.selectNodeContents(p); return [...r.getClientRects()] }).filter(b => b.width)
    if (lines.length) box.style.width = Math.ceil(Math.max(...lines.map(b => b.right)) - Math.min(...lines.map(b => b.left)) + 1 + parseFloat(style.paddingLeft) + parseFloat(style.paddingRight)) + 'px'
  }
  function show(line) {
    const words = all(line), same = shown && said === words
    want = null; since = 0; shown = line; said = words
    if (!same) {
      at = performance.now()
      const [on, off] = line.quiet ? [owl, text] : [text, owl]
      on.textContent = line.text; off.textContent = ''; on.hidden = false; off.hidden = true
      if (line.quiet) owl.setAttribute('aria-label', `${line.text} go and see him`)
      parts.forEach((e, i) => { e.textContent = line.till?.[i] || '' })
      button.hidden = under.hidden = !line.who
      box.classList.toggle('quiet', !!line.quiet)
      fit()
      if (!line.quiet) live.textContent = words
    }
    linger(line)
  }
  function linger(line) { clearTimeout(away); if (!line.quiet) away = setTimeout(() => show({ text: idle(), quiet: true }), 3600 + said.length * 60) }
  return {
    // Somebody's under the finger.
    ask(line) {
      const now = performance.now()
      if (shown && said === all(line) && !want) { linger(line); return }
      want = line; since = since || now
      clearTimeout(timer)
      const wait = Math.max(SETTLE, shown && !shown.quiet ? at + HOLD - now : 0)
      if (now - since > LATE) show(line)
      else timer = setTimeout(() => want && show(want), Math.min(wait, since + LATE - now))
    },
    // Something worth saying straight away.
    say(line) { clearTimeout(timer); show(line) },
    // Somebody's gone off to read something else.
    rest() { if (want || (shown && !shown.quiet)) { clearTimeout(timer); clearTimeout(away); show({ text: idle(), quiet: true }) } },
    // Only heard when there's nothing better on.
    idle() { if ((!shown || shown.quiet) && !want) show({ text: idle(), quiet: true }) },
    // The money's been counted, so whoever's up there might have something else on their desk.
    again() { if (shown?.who && !want) show(shown) },
    get who() { return shown && shown.who },
    fit,
  }
}

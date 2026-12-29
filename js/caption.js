// The line at the foot of the screen, like a subtitle. It waits for the finger to settle on somebody,
// holds long enough to be read, and never gets more than a second behind.
const SETTLE = 130, HOLD = 650, LATE = 1000

export function makeCaption({ box, live, button, idle }) {
  let shown = null, at = 0, want = null, since = 0, timer = 0, away = 0
  const text = box.querySelector('span')
  function show(line) {
    want = null; since = 0
    if (shown && shown.text === line.text) { shown = line; linger(line); return }
    shown = line; at = performance.now()
    text.textContent = line.text
    button.hidden = !line.who
    box.classList.toggle('quiet', !!line.quiet)
    if (!line.quiet) live.textContent = line.text
    linger(line)
  }
  function linger(line) { clearTimeout(away); if (!line.quiet) away = setTimeout(() => show({ text: idle(), quiet: true }), 3600 + line.text.length * 60) }
  return {
    // Somebody's under the finger.
    ask(line) {
      const now = performance.now()
      if (shown && shown.text === line.text && !want) { linger(line); return }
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
    get who() { return shown && shown.who },
  }
}

// Across the street, which is far enough away to see the whole building at once. That's where you're taken when
// every light's on, and you stay until you touch something. Then you're back where you were, and that touch does nothing else.
const STEP = 900        // how long it takes to get there, or back. The stylesheet has the same.
const DEAF = 1600       // anybody who's still wiping when it starts doesn't mean to leave
const LEAVES = /^(.|Tab|Enter|Escape|Backspace|Arrow\w+|Home|End|Page\w+)$/

// where() says how far down the page the building starts, and how far down the building the kerb is.
// off() hears whenever it sets off, and back() once it's all the way back.
export function makeAcross({ tower, where, off, back }) {
  const root = document.documentElement, glass = document.createElement('div'), down = new Set()
  let over = false, size = 1, top = 0, since = -1e9, last = -1e9, keys = null
  // Nothing under the glass can be touched.
  glass.id = 'glass'; glass.hidden = true; glass.setAttribute('aria-hidden', 'true'); document.body.append(glass)

  // The kerb goes just above the bottom of the screen, wherever the page has got to.
  function settle() {
    const w = where()
    size = Math.min(1, (innerHeight - 28) / w.kerb); top = innerHeight - 6 - w.kerb * size
    tower.style.transform = `translateY(${top - (w.top - scrollY)}px) scale(${size})`
  }
  function go() {
    over = true; since = performance.now(); glass.hidden = false; off(since)
    root.classList.remove('coming'); root.classList.add('stepped')
    // The road stays behind. It's rolled up on the way, so nobody sees it go.
    tower.style.clipPath = 'inset(0)'; void tower.offsetWidth
    tower.style.clipPath = `inset(0 0 ${tower.offsetHeight - where().kerb}px)`
    settle()
    keys = new AbortController()
    addEventListener('keydown', key, { capture: true, signal: keys.signal })
  }
  function come(atOnce) {
    if (glass.hidden) return
    if (over) { over = false; since = performance.now(); if (!atOnce) off(since); root.classList.remove('stepped', 'clean'); root.classList.add('coming'); tower.style.transform = '' }
    if (!atOnce) return clear()
    tower.style.transition = 'none'; void tower.offsetWidth; tower.style.transition = ''
    finish()
  }
  // The glass stays up until it's all the way back and nothing's being pressed.
  function clear() {
    if (over || glass.hidden) return
    const now = performance.now(), gone = now - since
    if (gone < STEP || (gone < STEP + 3000 && (down.size || now - last < 350))) setTimeout(clear, 40); else finish()
  }
  function finish() {
    if (glass.hidden) return
    glass.hidden = true; down.clear(); keys.abort(); root.classList.remove('coming'); tower.style.clipPath = ''
    back()
  }
  function nudged() { last = performance.now(); if (over && last - since > DEAF) come() }
  // A picture of the screen, the volume and so on aren't for the page.
  function key(e) {
    if (e.metaKey || e.ctrlKey || e.altKey || !LEAVES.test(e.key)) return
    if (over && e.target.id === 'sound' && (e.key === 'Enter' || e.key === ' ')) return
    e.preventDefault(); e.stopPropagation(); nudged()
  }
  glass.addEventListener('pointerdown', e => { down.add(e.pointerId); nudged() })
  for (const e of ['pointerup', 'pointercancel']) glass.addEventListener(e, q => { down.delete(q.pointerId); last = performance.now() })
  glass.addEventListener('wheel', e => { e.preventDefault(); nudged() }, { passive: false })

  return {
    go, come,
    // The page moved, or the screen changed its height. Early on that's only what was left of a wipe.
    moved() { if (!over) return false; if (performance.now() - since > DEAF) come(); else settle(); return true },
    settle() { if (over) settle() },
    // Where something on the building is on the screen.
    seen: (x, y) => [root.clientWidth / 2 + (x - root.clientWidth / 2) * size, top + y * size],
    // Whether we're there, whether we're on the way, and whether the page is anybody's to touch.
    get over() { return over }, get moving() { return performance.now() - since < STEP + 60 }, get busy() { return !glass.hidden },
  }
}

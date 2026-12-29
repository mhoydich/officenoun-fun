// Pulls everything a person might read or hear out of the site's files.

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
const plain = text => text.replace(/&(\w+|#\d+|#x[\da-f]+);/gi, (all, e) =>
  e[0] !== '#' ? NAMED[e.toLowerCase()] ?? all : String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)))

// A page's tags with their attributes, its words, and whatever styles and scripts are written inside it.
export function inPage(page) {
  const tags = [], words = [], styles = [], scripts = []
  const without = (name, list) => page = page.replace(new RegExp(`(<${name}\\b[^>]*>)([^]*?)</${name}>`, 'gi'), (_, tag, inside) => { list.push(inside); return tag })
  without('style', styles); without('script', scripts)
  const text = page.replace(/<!--[^]*?-->|<!doctype[^>]*>/gi, '').replace(/<(\/?)([a-z][\w-]*)((?:"[^"]*"|'[^']*'|[^"'>])*)>/gi, (_, end, tag, inside) => {
    tag = tag.toLowerCase()
    if (!end) {
      const all = { tag }
      for (const [, key, a, b, c] of inside.matchAll(/([^\s=>"'/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) all[key.toLowerCase()] = plain(a ?? b ?? c ?? '')
      tags.push(all)
    }
    return ['a', 'b', 'i', 'em', 'strong', 'span', 'small'].includes(tag) ? '' : '\n' // these don't end a line
  })
  words.push(...plain(text).split('\n'))
  for (const t of tags) {
    for (const key of ['alt', 'title', 'aria-label', 'aria-description', 'placeholder', 'label', 'value']) words.push(t[key] || '')
    if (t.tag === 'meta' && /^(description$|application-name$|apple-|og:|twitter:)/.test(t.name || t.property || '')) words.push(t.content || '')
  }
  return { tags, styles, scripts, words: words.map(w => w.replace(/\s+/g, ' ').trim()).filter(Boolean) }
}

// Every piece of text in quotes in a script, leaving out comments. Anything between ${ and } is read as
// script again, and leaves a gap in the text.
export function inScript(js) {
  const found = []
  let i = 0
  const string = quote => {
    let text = ''
    for (i++; i < js.length && js[i] !== quote; i++) {
      if (js[i] === '\\') { const e = js[++i]; text += { n: '\n', t: '\t' }[e] ?? (e === 'u' ? (i += 4, String.fromCharCode(parseInt(js.slice(i - 3, i + 1), 16))) : e) }
      else if (quote === '`' && js[i] === '$' && js[i + 1] === '{') { i += 2; script('}'); text += ' ' }
      else text += js[i]
    }
    i++
    found.push(text)
  }
  function script(end) {
    let before = '', deep = 0 // what came just before, which says whether a slash divides or starts a pattern
    while (i < js.length) {
      const c = js[i], two = js.slice(i, i + 2)
      if (c === end && !deep) return
      if (c === '{') deep++; else if (c === '}') deep--
      if (two === '//') { i = js.indexOf('\n', i); if (i < 0) i = js.length }
      else if (two === '/*') i = js.indexOf('*/', i) + 2
      else if (c === '"' || c === "'" || c === '`') { string(c); before = 'x' }
      else if (c === '/' && (!before || /[(,=:[!&|?{};+\-*%~^<>]$|\b(return|typeof|case|in|of|do|else)$/.test(before))) {
        for (let set = false; js[++i] !== '/' || set;) { if (js[i] === '\\') i++; else if (js[i] === '[') set = true; else if (js[i] === ']') set = false; if (i >= js.length) break }
        i++; before = 'x'
      }
      else { if (/\s/.test(c)) { if (/\w$/.test(before) && /\w/.test(js[i + 1] || '')) before += ' ' } else before = (before + c).slice(-12); i++ }
    }
  }
  script()
  return found
}

// Words that a stylesheet puts on the page.
export const inStyle = css => [...css.replace(/\/\*[^]*?\*\//g, '').matchAll(/content\s*:\s*("[^"]*"|'[^']*')/g)].map(m => m[1].slice(1, -1)).filter(Boolean)

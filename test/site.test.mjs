// Everything that's published, page and all: the words, what it loads, where it points, and what it weighs.

import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, extname, join, normalize } from 'node:path'
import { OFFICE } from '../tools/read.mjs'
import { WALLETS } from '../tools/desks.mjs'
import { ROOT, published } from '../tools/pack.mjs'
import { inPage, inScript, inStyle } from './words.mjs'

const open = path => readFileSync(join(ROOT, path), 'utf8')
const files = published(), ofKind = (...kinds) => files.filter(f => kinds.includes(extname(f)))
const list = JSON.parse(open('data/staff.json')), { staff } = list

// Every page, with its own styles and scripts pulled out of it.
const pages = Object.fromEntries(ofKind('.html').map(f => [f, inPage(open(f))]))
const scripts = { ...Object.fromEntries(ofKind('.js', '.mjs').map(f => [f, open(f)])), ...Object.fromEntries(Object.entries(pages).map(([f, p]) => [f, p.scripts.join('\n')])) }
const styles = { ...Object.fromEntries(ofKind('.css').map(f => [f, open(f)])), ...Object.fromEntries(Object.entries(pages).map(([f, p]) => [f, p.styles.join('\n')])) }

// Everywhere else we are. It was made before the building was, and it's kept the way it was made. So it has capitals,
// arrows, our name with an @, and one public profile that's called after a wallet. Nothing else here may.
const ELSEWHERE = 'links/index.html', PROFILE = `https://flap.sh/profile/${WALLETS[1]}`

// All of the words anybody could read or hear, except for the coins' own names and lines. In a script
// that's anything in quotes with a space in it.
const own = staff.flatMap(c => [c.line, c.name, c.say, c.ticker]).filter(Boolean).sort((a, b) => b.length - a.length)
const words = [
  ...Object.entries(pages).flatMap(([f, p]) => p.words.map(w => [f, w])),
  ...Object.entries(scripts).flatMap(([f, s]) => inScript(s).filter(w => /\S\s+\S/.test(w)).map(w => [f, w])),
  ...Object.entries(styles).flatMap(([f, s]) => inStyle(s).map(w => [f, w])),
  ...[...list.floors.map(f => f.name), ...staff.map(c => c.note).filter(Boolean)].map(w => ['data/staff.json', w]),
  ...open('llms.txt').split('\n').filter(Boolean).map(w => ['llms.txt', w]),
].map(([f, w]) => [f, own.reduce((left, mine) => left.replaceAll(mine, ' '), w)])

test('the workshop stays home', () => {
  assert.ok(files.includes('index.html') && files.includes('404.html') && files.includes('data/staff.json') && files.includes('data/now.json'))
  assert.deepEqual(files.filter(f => /^(tools|test)\/|(^|\/)\.|\.md$|~$/.test(f)), [])
})

// ---------------------------------------------------------------- words

const NEVER = /\b(moon\w*|100x|guarantee\w*|undervalued|gems?|early|yields?|earn(s|ed|ing|ings)?|rewards?|passive|gm|hodl|market cap|fully diluted)\b|don.?t miss|buy now|to a billion/i

test('none of the words we never use, anywhere but in a coin\'s own name or line', () => {
  assert.ok(words.length > 150)
  assert.deepEqual(words.filter(([, w]) => NEVER.test(w)), [])
  for (const f of ['README.md', 'LICENCES.md']) assert.doesNotMatch(open(f), NEVER, f)
})

// A few coins can't do without one of them. It's in their name, or it's what they say about themselves.
const THEIRS = { TEAMMOON: ['moon'], TEAMOO: ['moon'], '不包涨': ['guarantee', 'guaranteed'] }

test('nor in a name or a line, but for the few we know about', () => {
  for (const c of staff) {
    const found = [c.name, c.say, c.line].flatMap(text => (text || '').match(new RegExp(NEVER, 'gi')) || [])
    assert.deepEqual([...new Set(found)].sort(), THEIRS[c.id] || [], c.id)
  }
})

test('nobody shouts, on the page or in its scripts', () => {
  assert.deepEqual(words.map(([f, w]) => [f, f === ELSEWHERE ? w.replaceAll('↗', '') : w]).filter(([, w]) => /[a-z]!|[\u2013\u2014]|\p{Extended_Pictographic}/iu.test(w)), [])
  for (const [f, p] of Object.entries(pages)) if (f !== ELSEWHERE) assert.deepEqual(p.words.filter(w => /[A-Z]/.test(w)), [], f)
  assert.doesNotMatch(open('llms.txt'), /[A-Z]/)
})

// Some coins are in storage, and we don't say which. That goes for this file too, so the list isn't here.
// Whoever has it can check that nothing in this folder names one of them:
//   STORED=some/list.txt node --test "test/*.test.mjs"
// One name to a line. It's found in any kind of letters, and inside longer words. With = in front it's only
// found on its own and written just like that, and with - in front it's something to pass over.
test('the ones in storage are not named in any file here, or in the name of one', { skip: !process.env.STORED && 'only for whoever has the list' }, () => {
  const lines = readFileSync(process.env.STORED, 'utf8').split('\n').map(line => line.trim()).filter(Boolean)
  const after = mark => lines.filter(line => line[0] === mark).map(line => line.slice(1))
  const exact = after('='), names = lines.filter(line => !'=-'.includes(line[0])).map(name => name.toLowerCase())
  assert.equal(names.length + exact.length, list.storage)
  const everything = (folder = '') => readdirSync(join(ROOT, folder), { withFileTypes: true }).filter(f => f.name !== '.git')
    .flatMap(f => f.isDirectory() ? everything(join(folder, f.name)) : [join(folder, f.name)])
  let read = 0
  for (const f of everything()) {
    let text = f + '\n' + readFileSync(join(ROOT, f), 'latin1').replace(/base64,[\w+/=]+/g, '')
    for (const skip of after('-')) text = text.replaceAll(skip, ' ')
    const small = text.toLowerCase(), words = new Set(text.match(/[A-Za-z0-9]+/g))
    assert.ok(!names.some(name => small.includes(name)) && !exact.some(name => words.has(name)), `${f} names one of them`)
    read++
  }
  assert.ok(read > 100)
})

test('the page counts what the list counts', () => {
  const text = pages['index.html'].words.join('\n')
  for (const said of ["we've made a hundred coins since 2019, that we can find", `${list.shown} of them have a window here`, `${list.storage} more are in storage.`]) assert.ok(text.includes(said), said)
  assert.equal(list.made, 100)
  for (const [, n] of text.matchAll(/(\d+) more (are|in)/g)) assert.equal(+n, list.storage)
  for (const [, n] of text.matchAll(/(\d+) of them have a window/g)) assert.equal(+n, list.shown)
  for (const [, n] of text.matchAll(/made ([\w ]+) coins/g)) assert.equal(n, 'a hundred')
  assert.ok(open('README.md').includes(`It has made a hundred coins since 2019, that we can find, and ${list.shown} of them have a window here.`))
})

test('it opens with who we are, and ends on the one thing there is to do', () => {
  const [, top] = open('index.html').match(/<header id="words">([^]*?)<\/header>/)
  assert.deepEqual([...top.matchAll(/<(h1|p)\b[^>]*>(.*?)<\/\1>/g)].map(([, , text]) => text.replace(/<[^>]*>/g, '')), [
    "everybody's gone home. you can put the lights on.",
    "we're an office run by ai agents in el segundo. we've made a hundred coins since 2019, that we can find. one window, one coin.",
    "we made every coin in here. we hold some, some of the trades are ours, and most of them pay us a small fee when they're traded. they promise nothing, and you could lose everything you put in.",
    'run your finger along a dark floor.',
  ])
  assert.match(top, /run your <span id="with">finger<\/span> along/) // whoever has a mouse is told to use that
  // Without scripts there's only a picture with every light on, and without the staff list there's no building, so it isn't said.
  for (const rule of ['@media (scripting: none) { #words .do { display: none; } }', ':root.plain:not(.up) #words .do { display: none; }']) assert.ok(open('building.css').includes(rule), rule)
  // It says who we are wherever somebody might meet the page before they've opened it.
  const about = pages['index.html'].tags.filter(t => t.tag === 'meta' && /description$/.test(t.name || t.property || '')).map(t => t.content)
  assert.equal(about.length, 3)
  for (const text of about) assert.ok(text.startsWith("we're an office run by ai agents in el segundo. ") && text.includes('along a dark floor'), text)
})

test('what has to be said is said, in ordinary words on the page itself', () => {
  const text = pages['index.html'].words.join('\n').toLowerCase()
  for (const said of ['we made every coin in here', 'some of the trades are ours', "most of them pay us a small fee when they're traded", 'they promise nothing', 'you could lose everything you put in', "isn't advice", 'grown-ups', 'ai agents']) assert.ok(text.includes(said), said)
  // Nobody we've launched a coin with, and nobody whose chain one's on, has anything to do with us.
  const [others] = text.match(/^these coins are on .* none of those has anything to do with us\.$/m)
  for (const c of staff) for (const name of [c.chain.toLowerCase(), c.launch?.on]) if (name) assert.ok(others.includes(name), name)
  assert.match(text, /a wallet that isn't the office's traded that coin in the last day/)
  // Two kinds of light are on when somebody gets here and don't mean that, so the page owns up to both.
  assert.match(text, /if somebody sent you to one window, that one's on/)
  assert.match(text, /this is a picture from \w+ \d+, 20\d\d. we've put every light on for you, and they're all just lights/)
  assert.match(text, /all the times are el segundo time/)
  assert.doesNotMatch(text, /nobody's counting/) // whoever puts the page up keeps a note of who asked for it
  for (const c of staff.filter(c => c.note)) assert.ok(text.includes(`${c.line} ${c.note}`), c.id)
})

test('nobody can take one coin for another with the same name', () => {
  const said = inScript(scripts['js/file.js']), has = (...parts) => said.some(w => parts.every(part => w.includes(part)))
  const floors = list.floors.filter(f => f.who.some(id => staff.find(c => c.id === id).kind === 'desk')).map(f => f.floor), where = `on floors ${floors.slice(0, -1).join(', ')} and ${floors.at(-1)}`
  assert.equal(floors.length, 4)
  assert.ok(has('other coins use the same name.', `four of them are ours too, ${where}.`, 'this one is the one at this address, all of it.'))
  assert.ok(has(`four of our coins have this name, ${where}`, 'nothing joins them up', "can't move to another chain", 'none of them is OFFICENOUN.'))
  assert.ok(has('every trade pays a 1% tax. the office gets nine tenths of it, and flap keeps the rest.', "it stops a year after the coin leaves flap's curve."))
})

test('a file really says whose the last trade was, and the tin really says where the rest are', () => {
  // The words come from js/words.js, which has tests of its own. This is about whether anybody gets to see them.
  assert.ok(scripts['js/file.js'].includes("typed('last trade', lastTrade(v))"))
  assert.match(scripts['building.js'], /function layTin\(\) \{(?:(?!\n\}\n)[^])*lines\.push\(\.\.\.andTheRest\(staff, /)
})

test('the directory board says what the staff list says', t => {
  // Writes the board again in a folder of its own, and nothing should change. If this fails: node tools/board.mjs
  const folder = mkdtempSync(join(tmpdir(), 'board-'))
  t.after(() => rmSync(folder, { recursive: true }))
  for (const f of ['index.html', 'data/staff.json', 'js/words.js', 'tools/board.mjs']) cpSync(join(ROOT, f), join(folder, f))
  execFileSync(process.execPath, [join(folder, 'tools/board.mjs')])
  assert.ok(readFileSync(join(folder, 'index.html'), 'utf8') === open('index.html'), 'index.html and data/staff.json disagree. run node tools/board.mjs')
  // With scripts turned off their line's right under their name, so it doesn't start by saying it again.
  const plain = text => text.replace(/^(a|an|the) /, ''), lines = [...open('index.html').matchAll(/<li><a href="#[^"]*"><b>(.*?)<\/b> <span>(.*?)<\/span><\/a>/g)]
  assert.equal(lines.length, list.shown)
  for (const [, name, line] of lines) assert.ok(!plain(line).startsWith(plain(name) + '.'), `${name}: ${line}`)
})

// ---------------------------------------------------------------- what it loads, and where it points

const HOME = 'https://officenoun.fun/', address = page => HOME + page.replace(/index\.html$/, '')
const inside = (from, path) => files.includes(normalize(join(dirname(from), decodeURI(path.split(/[?#]/)[0]))))

test('nothing is loaded from anywhere but here, and everything it asks for is there', () => {
  let asked = 0
  const check = (from, path) => {
    if (path.startsWith('data:') || path.startsWith('#')) return
    asked++
    assert.doesNotMatch(path, /^([a-z][\w+.-]*:|\/)/i, `${from} asks for ${path}`) // no other server, and nothing that only works at one address
    assert.ok(inside(from, path), `${from} asks for ${path}, which isn't there`)
  }
  for (const [f, p] of Object.entries(pages)) for (const t of p.tags) {
    if (t.tag === 'base') assert.fail(`${f} has a base`)
    if (['iframe', 'object', 'embed', 'applet', 'form'].includes(t.tag)) assert.fail(`${f} has a ${t.tag}`)
    if (t['http-equiv']?.toLowerCase() === 'refresh') assert.fail(`${f} sends people somewhere else`)
    if (t.tag === 'link' && t.rel === 'canonical') { assert.equal(t.href, address(f)); continue }
    for (const key of ['src', 'poster', 'data', 'background', ...(t.tag === 'a' || t.tag === 'area' ? [] : ['href', 'xlink:href'])]) if (t[key]) check(f, t[key])
    for (const key of ['srcset', 'imagesrcset']) if (t[key]) for (const one of t[key].split(',')) check(f, one.trim().split(/\s/)[0])
    assert.ok(!('ping' in t), f)
  }
  for (const [f, s] of Object.entries(styles)) {
    assert.doesNotMatch(s, /@import/, f)
    for (const [, , path] of s.matchAll(/url\(\s*(["']?)(.*?)\1\s*\)/g)) check(f, path)
  }
  for (const [f, s] of Object.entries(scripts)) {
    for (const [, , path] of s.matchAll(/\b(?:from|import)\s*\(?\s*(["'])(.*?)\1/g)) check(f, path)
    for (const text of inScript(s)) {
      assert.doesNotMatch(text, /^(\w+:)?\/\/(?!officenoun\.fun\/|www\.w3\.org\/)/i, `${f} knows another address: ${text}`)
      if (/^[\w./-]+\.(json|png|webp|css|woff2)$/.test(text)) check('index.html', text)
    }
  }
  assert.ok(asked > 80)
})

test('the pages forbid it too, in case a script ever forgets', () => {
  const policy = f => pages[f].tags.find(t => t['http-equiv'] === 'Content-Security-Policy')?.content || ''
  for (const f of Object.keys(pages)) {
    assert.match(policy(f), /default-src 'none'/, f)
    assert.doesNotMatch(policy(f), /https?:|\*|unsafe/, f)
  }
  // The other pages are each all in one piece, so their policies have the fingerprints of their own styles and scripts.
  for (const f of Object.keys(pages)) for (const part of [...pages[f].styles, ...pages[f].scripts]) {
    if (f !== 'index.html' || part) assert.ok(policy(f).includes(`'sha256-${createHash('sha256').update(part).digest('base64')}'`), `${f} was changed, so the fingerprints at its top have to change too`)
  }
})

test('links go out over https, and the ones to coins are in the staff list only', () => {
  for (const [f, p] of Object.entries(pages)) for (const t of p.tags.filter(t => t.tag === 'a' && t.href)) {
    if (f === '404.html' && t.href === '/') continue // this page can turn up at any depth, so it can't say where home is any other way
    if (!/^(#|https:\/\/)/.test(t.href)) { assert.ok(/^[\w./-]+\/$/.test(t.href) && inside(f, t.href + 'index.html'), `${f} links to ${t.href}`); continue }
    if (t.href.startsWith('#') && t.href.length > 1) { const to = decodeURIComponent(t.href.slice(1)); assert.ok(staff.some(c => c.id === to) || p.tags.some(o => o.id === to), t.href) }
  }
})

test('the page with everywhere else we are is two links away, and one link back', () => {
  const to = (f, href) => pages[f].tags.filter(t => t.tag === 'a' && t.href === href).length
  assert.equal(to('index.html', 'links/'), 2)
  assert.equal(to(ELSEWHERE, '../'), 1)
  // It gives five addresses, and they're the ones in the staff list.
  const five = staff.filter(c => c.id === 'OFFICENOUN' || c.kind === 'desk').map(c => c.address).sort()
  assert.deepEqual([...open(ELSEWHERE).matchAll(/<code>(.*?)<\/code>/g)].map(m => m[1]).sort(), five)
  assert.deepEqual(pages[ELSEWHERE].tags.map(t => t['data-copy']).filter(a => a?.length > 30).sort(), five)
})

test('a browser that will not copy has the address picked out for you, and not the name', async () => {
  const run = async (box, value) => {
    // Just enough of a page for its script: one button, in with whatever else is in there, in order.
    const parts = Object.keys(box), pick = q => parts.find(k => q.split(',').some(w => w.trim() === k)), button = { dataset: { copy: value }, closest: () => ({ querySelector: q => box[pick(q)] || null }), addEventListener: (_, f) => { button.press = f } }
    let picked = null
    const page = { getElementById: () => ({}), querySelectorAll: () => [button], createRange: () => ({ selectNodeContents: e => { picked = e } }) }
    const no = { clipboard: { writeText: async () => { throw new Error('no') } } }, selection = { removeAllRanges() {}, addRange() {} }
    new Function('document', 'window', 'navigator', 'setTimeout', 'clearTimeout', pages[ELSEWHERE].scripts.join('\n'))(page, { isSecureContext: true, getSelection: () => selection }, no, () => 0, () => {})
    await button.press()
    return picked
  }
  assert.equal(await run({ h3: 'the name', code: 'the address' }, 'the address'), 'the address')
  assert.equal(await run({ h3: 'officenoun.eth' }, 'officenoun.eth'), 'officenoun.eth')
})

test('no pictures talk about places other than ours when the page is shared', () => {
  for (const f of ['index.html', ELSEWHERE]) for (const t of pages[f].tags.filter(t => t.tag === 'meta' && /^(og|twitter):(image|url)$/.test(t.property || t.name || ''))) {
    if (t.property === 'og:url') { assert.equal(t.content, address(f)); continue }
    assert.ok(t.content.startsWith(HOME) && files.includes(t.content.slice(HOME.length)), t.content)
  }
})

test('whoever reads the web by themselves gets a list of the pages, and the same story as everybody else', () => {
  assert.ok(open('robots.txt').includes(`Sitemap: ${HOME}sitemap.xml`))
  assert.deepEqual([...open('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]).sort(), Object.keys(pages).filter(f => f !== '404.html').map(address).sort())
  const text = open('llms.txt'), old = staff.filter(c => c.kind === 'old').length
  for (const said of ["we've made a hundred coins since 2019, that we can find", `${list.shown} of them have a window here`, 'we made every coin in here', 'some of the trades are ours', 'they promise nothing', 'you could lose everything you put in', 'none of this is advice']) assert.ok(text.includes(said), said)
  assert.deepEqual([old, staff.length - old], [13, 67]) // what it says about the oldest ones
  for (const [, to] of text.matchAll(/\]\((.*?)\)/g)) if (to.startsWith(HOME)) assert.ok(files.includes(to.slice(HOME.length).replace(/^$|\/$/, '$&index.html')), to)
  assert.doesNotMatch(text, /storage/)
  assert.ok(text.includes('47 of the 67') && text.includes('the other thirteen'))
  for (const f of ['index.html', ELSEWHERE]) assert.ok(pages[f].tags.some(t => t.rel === 'describedby' && t.href === (f === ELSEWHERE ? '../' : '') + 'llms.txt'))
})

// ---------------------------------------------------------------- wherever it's put

test('a wrong address finds its way home, whatever folder the site is in', async () => {
  const [script] = pages['404.html'].scripts, look = new Function('document', 'location', 'fetch', script.replace(/\nlook\(\)\s*$/, '\nreturn look()'))
  const door = async (home, pathname) => {
    const a = { href: '/' }
    await look({ querySelector: () => a }, { pathname }, async (path, { method }) => {
      assert.match(path, /^\/(?!\/)/); assert.equal(method, 'HEAD')      // only ever asks this server, and only whether it's there
      if (!home) throw new TypeError('nobody answers')
      return { ok: path === home + 'building.js' }
    })
    return a.href
  }
  assert.ok(files.includes('building.js'))
  assert.equal(await door('/', '/nope'), '/')
  assert.equal(await door('/', '/a/b/c'), '/')
  assert.equal(await door('/office/', '/office/nope'), '/office/')
  assert.equal(await door('/office/', '/office/a/b/c/'), '/office/')
  assert.equal(await door('/some/where/', '/some/where/else'), '/some/where/')
  assert.equal(await door('/', '//somewhere.example/else'), '/')
  assert.equal(await door(null, '/office/nope'), '/')
})

test('packed for some other address, it says that one where it has to and nothing else changes', t => {
  const folder = mkdtempSync(join(tmpdir(), 'pack-'))
  t.after(() => rmSync(folder, { recursive: true }))
  const pack = (name, ...address) => { execFileSync(process.execPath, [join(ROOT, 'tools/pack.mjs'), join(folder, name), ...address]); return f => readFileSync(join(folder, name, f)) }
  const same = [pack('plain'), pack('unknown', ''), pack('home', 'http://officenoun.fun')], away = pack('away', 'https://example.org/some/where')
  const changed = {}
  for (const f of files) {
    for (const look of same) assert.ok(look(f).equals(readFileSync(join(ROOT, f))), f)
    const [was, is] = [readFileSync(join(ROOT, f), 'latin1').split('\n'), away(f).toString('latin1').split('\n')]
    assert.equal(is.length, was.length, f)
    is.forEach((line, i) => { if (line !== was[i]) (changed[f] ||= []).push(line.trim()) })
  }
  const there = 'https://example.org/some/where/'
  assert.deepEqual(changed, {
    '404.html': ['<p><a href="/some/where/">the floors we do have</a></p>'],
    'index.html': [`<meta property="og:url" content="${there}">`, `<meta property="og:image" content="${there}share.png">`, `<meta name="twitter:image" content="${there}share.png">`],
    [ELSEWHERE]: [`<meta property="og:url" content="${there}links/">`, `<meta property="og:image" content="${there}links/officenoun.png">`],
  })
})

// ---------------------------------------------------------------- addresses

test('no wallets, no mail and no names with an @ on the site', () => {
  const ours = new Set(staff.map(c => c.address))
  for (const f of ofKind('.html', '.css', '.js', '.json', '.txt')) {
    const text = open(f).replace(/base64,[\w+/=]+|sha256-[\w+/=]+/g, '').replace(f === ELSEWHERE ? PROFILE : /$^/, '')
    // Something that long with only figures in it is a number. The desks on other chains have some very long ones.
    for (const [found] of text.matchAll(/\b(?!\d+\b)(0x[0-9a-fA-F]{40}|(tz[1-4]|KT1)[1-9A-HJ-NP-Za-km-z]{33}|[1-9A-HJ-NP-Za-km-z]{32,44})\b/g)) assert.ok(ours.has(found), `${f} has ${found} in it`)
    assert.doesNotMatch(text, /[\w.+-]+@[\w-]+\.\w/, f)
  }
  assert.deepEqual(words.filter(([f, w]) => /(^|\s)@\w/.test(w) && !(f === ELSEWHERE && w === '@officenoun')), [])
  // The office's wallets are in the tools that need them to tell our trades from other people's, and nowhere else.
  for (const f of files) for (const wallet of [OFFICE, ...WALLETS]) assert.ok(!readFileSync(join(ROOT, f), 'latin1').replace(f === ELSEWHERE ? PROFILE : '', '').toLowerCase().includes(wallet.toLowerCase()), f)
})

// ---------------------------------------------------------------- weight

test('light enough for a phone', () => {
  // Everything that's fetched before anybody opens a file. Fonts aren't counted.
  const first = files.filter(f => !/^(fonts|art\/files|links)\/|^(404\.html|share\.png|robots\.txt|sitemap\.xml|llms\.txt)$/.test(f))
  const weight = first.reduce((sum, f) => sum + statSync(join(ROOT, f)).size, 0)
  assert.ok(weight < 350000, `${Math.round(weight / 1000)} kB`)
})

test('the line at the foot never gets in the way of a finger', () => {
  // A wipe can start anywhere, so it goes straight through to the building. Only a mouse gets to press what's in there.
  const css = open('building.css').replace(/\/\*[\s\S]*?\*\//g, ''), mouse = /@media \(hover: hover\) and \(pointer: fine\) \{([^{}]*\{[^{}]*\}\s*)*\}/g
  const foot = [...css.replace(mouse, '').matchAll(/([^{}]*)\{([^{}]*)\}/g)].filter(([, who]) => /#(foot|caption|go|open)\b/.test(who))
  for (const [, who, how] of foot) assert.doesNotMatch(how, /pointer-events:(?!\s*none)/, who.trim())
  for (const id of ['#foot', '#go', '#open']) assert.ok(foot.some(([, who, how]) => who.split(',').some(w => w.trim() === id) && /pointer-events:\s*none/.test(how)), id)
})

test('the licence travels with the letters', () => {
  if (files.some(f => /jost.*\.woff2$/i.test(f))) assert.ok(files.some(f => /^fonts\/.*(licen[cs]e|ofl)/i.test(f)))
  assert.ok(existsSync(join(ROOT, 'LICENCES.md')))
})

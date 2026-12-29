#!/usr/bin/env node
// What goes on the site: everything in here except the workshop and the notes about it.
//
//   node tools/pack.mjs some/new/folder            copies the site there, ready to be put up
//   node tools/pack.mjs some/new/folder address    the same, for when it's going up at some other address

import { cpSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = fileURLToPath(new URL('../', import.meta.url))
const WORKSHOP = ['tools', 'test', 'README.md', 'LICENCES.md']

// Every file on the site, as a path from the top. Anything starting with a dot stays home too.
export function published(folder = '') {
  return readdirSync(join(ROOT, folder), { withFileTypes: true }).flatMap(f => {
    const path = join(folder, f.name)
    if (f.name.startsWith('.') || WORKSHOP.includes(path)) return []
    return f.isDirectory() ? published(path) : [path]
  }).sort()
}

// When somebody shares a page, the card gets its link and its picture from tags that have to say a whole address. In
// here they say officenoun.fun. This makes them say where the page is really going to be, or the card would show
// whatever's at officenoun.fun instead. The canonical address stays, because that's the one it's all for. The front
// door on the 404 page is the other thing that can't be said without knowing.
export function moved(page, address) {
  const home = new URL(address.replace(/\/*$/, '/'))
  home.protocol = 'https:'
  return page.replace(/(<meta (?:property|name)="(?:og:url|og:image|twitter:image)" content=")https:\/\/officenoun\.fun\//g, (_, tag) => tag + home.href)
    .replace('<a href="/">', () => `<a href="${home.pathname}">`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [folder, address] = process.argv.slice(2), to = resolve(folder || '')
  if (!folder || existsSync(to)) { console.log('say which new folder to put it in'); process.exit(1) }
  const files = published()
  for (const f of files) cpSync(join(ROOT, f), join(to, f))
  if (address) for (const f of files.filter(f => f.endsWith('.html'))) writeFileSync(join(to, f), moved(readFileSync(join(to, f), 'utf8'), address))
  console.log(`${files.length} files in ${to}${address ? `, for ${address}` : ''}`)
}

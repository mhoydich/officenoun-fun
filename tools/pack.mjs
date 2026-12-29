#!/usr/bin/env node
// What goes on the site: everything in here except the workshop and the notes about it.
//
//   node tools/pack.mjs some/new/folder     copies the site there, ready to be put up

import { cpSync, existsSync, readdirSync } from 'node:fs'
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

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const to = resolve(process.argv[2] || '')
  if (!process.argv[2] || existsSync(to)) { console.log('say which new folder to put it in'); process.exit(1) }
  const files = published()
  for (const f of files) cpSync(join(ROOT, f), join(to, f))
  console.log(`${files.length} files in ${to}`)
}

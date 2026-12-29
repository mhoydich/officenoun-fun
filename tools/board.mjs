#!/usr/bin/env node
// Writes the directory board into index.html from data/staff.json, so everybody's name is there as ordinary words.
// Run it again whenever staff.json changes:  node tools/board.mjs
// Everybody's line goes on it too, for people who've got scripts turned off. For everybody else it's only names.
import { readFileSync, writeFileSync } from 'node:fs'
import { joke } from '../js/words.js'

const here = new URL('..', import.meta.url), page = new URL('index.html', here)
const staff = JSON.parse(readFileSync(new URL('data/staff.json', here), 'utf8')), who = new Map(staff.staff.map(s => [s.id, s]))
const safe = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
const place = f => f.floor[0] === 'B' ? `basement ${f.floor.slice(1)}. ${f.name}` : f.name === 'thirteen' ? '13' : `${f.floor}. ${f.name}`

function person(id) {
  const s = who.get(id), name = s.lang ? `<span lang="${s.lang}">${safe(s.name)}</span>` : safe(s.name)
  return `          <li><a href="#${encodeURIComponent(id)}"><b>${name}</b> <span>${safe(joke(s, [s.name]))}${s.note ? ` ${safe(s.note)}.` : ''}</span></a></li>`
}
// Something that's true of everybody on a floor goes under its name, because it has to be there with the lines or without them.
const same = f => { const notes = new Set(f.who.map(id => who.get(id).note)), [note] = notes; return notes.size === 1 && note ? `<p>${safe(note)}.</p>` : '' }
const board = staff.floors.filter(f => f.who.length).map(f => `        <section><h3>${safe(place(f))}</h3>${same(f)}<ul>\n${f.who.map(person).join('\n')}\n        </ul></section>`).join('\n')
const text = readFileSync(page, 'utf8'), from = text.indexOf('<!-- board -->'), to = text.indexOf('<!-- /board -->')
if (from < 0 || to < from) throw new Error('index.html has lost its board markers')
const next = `${text.slice(0, from)}<!-- board -->\n      <div class="felt">\n${board}\n      </div>\n      ${text.slice(to)}`
if (next !== text) writeFileSync(page, next)
console.log(next === text ? 'the board was already right' : `the board has ${staff.staff.length} people on it`)

// The lamps and the furniture, written out one letter to a dot.
import { sheet, stamp } from './paint.js'

// What each letter is when the light's on. Rooms add their own.
export const INK = {
  k: '#14131c', K: '#2b2833', w: '#fffaf0', W: '#e9dfca', b: '#c9973f', B: '#8f6424', y: '#fff6cf', Y: '#ffe48a',
  g: '#138a4e', G: '#35b873', d: '#0c5f37', r: '#e2432f', R: '#ff8468', q: '#a92a20', o: '#7fd0d8', O: '#c9f3ef', l: '#4fae6b', L: '#e8d98a',
  s: '#fff0c4', S: '#ffd98a', c: '#6f6a78', C: '#a9a3ad', n: '#2f6fb0', N: '#9cd0ff', m: '#3d3a4a', M: '#5d596d', t: '#1c9c97', u: '#e0a92b', v: '#d9d2c4',
}

export const LAMPS = {
  // A coloured shade on a white pot. The originals have these.
  table: { at: [4, 6], rows: ['..PPppp..', '..Ppppp..', '.PPppppp.', '.Ppppppp.', '.ppppppp.', '.yyyyyyy.', '....B....', '....b....', '...wwW...', '..wwwWW..', '..wwwWW..', '..wwwWW..', '...wWW...', '..BBBBB..'] },
  // Payroll's green ones, with a chain to pull.
  banker: { at: [5, 4], rows: ['...GGGGG...', '..gGGgggg..', '.gGGgggggg.', 'dgggggggggd', '.yyyyyyyyy.', '.....b..B..', '.....b..B..', '.....b..b..', '.....b.....', '....bBb....', '..bbbbbbb..', '..BBBBBBB..'] },
  // The drawing office leans over its work.
  angle: { at: [10, 6], rows: ['......CC.....', '.....Crrr....', '....C.rRrr...', '...C..rRrrr..', '...C.rrRrrrr.', '..C..yyyyyyy.', '.CC..........', '.C...........', '..C..........', '...C.........', '....C........', '....C........', '...CC........', '..qrrrq......', '..qqqqq......'] },
  // The world, lit up. Real estate likes to point at it.
  globe: { at: [5, 5], rows: ['....bbb....', '..booooob..', '.boOLLoool.', '.oOLLLoLLoo', 'boOLLoLLLLo', 'booOLooLLoo', 'boooooloLoo', '.ooLLooolo.', '.booLLoool.', '..bboLoob..', '....bbbb...', '.....B.....', '....bbb....', '..BBBBBBB..'] },
  // Messages have the one that looks like a mushroom.
  dome: { at: [5, 4], rows: ['...rRrrr...', '..rRRrrrr..', '.rrRrrrrrr.', '.rrrrrrrrr.', 'qrrrrrrrrrq', '.yyyyyyyyy.', '....wWv....', '....wWv....', '....wWv....', '....wWv....', '...wwWvv...', '..qqqqqqq..'] },
  // Hangs over the table where the meetings go on.
  pendant: { at: [6, 6], hangs: true, rows: ['......K......', '......K......', '.....tKt.....', '...ttTttt....', '..ttTtttttt..', '.ttTttttttttt', '.yyyyyyyyyyy.'] },
  // Tubes. They never catch first time.
  tubes: { at: [15, 2], hangs: true, rows: ['....C...............C....', 'CCCCCCCCCCCCCCCCCCCCCCCCC', '.wwwwwwwwwwwwwwwwwwwwwww.'] },
  // Just a bulb on a wire.
  bulb: { at: [1, 11], hangs: true, rows: ['.K.', '.K.', '.K.', '.K.', '.K.', '.K.', '.K.', 'KBK', 'bbb', 'yyy', 'www', 'yyy', '.y.'] },
}

const FRIDGE = ['.wwwwwwwww', 'wOOOOOOOOW', 'wOrrOwwwOW', 'wOrrOwwwOW', 'wCCCCCCCCW', 'wOOuuOOOOW', 'wOuuuuOlOW', 'wOuuuuOlOW', 'wCCCCCCCCW', 'wONNNOOOOW', 'wONNNOrrOW', 'wONNNOrrOW', 'wCCCCCCCCW', 'wWWWWWWWWW', 'wWWWWWWWWW', 'wWWWWWWWWW', 'wWWWWWWWWW', '.K......K.']
// The back of a laptop, and the lamp over it, on an arm from the wall. Nights have those.
const LAPTOP = ['mmmmmmmmm', 'mNNNKNNNm', 'mNkNNNkNm', 'mNNNKNNNm', 'mmmmmmmmm', 'CCCCCCCCC']
const ARM = ['K...........', 'KKKKKKKK....', 'K......K....', '......KMK...', '.....KMKKK..', '....KMKKKKK.', '...KKKKKKKKK', '.....wwwww..', '......www...']

export { ARM, FRIDGE, LAPTOP }

// One lamp as a picture of its own.
const kept = new Map()
export function lamp(kind, pot = '#1c9c97', shine = '#6fd6cf') {
  const key = kind + pot
  if (!kept.has(key)) {
    const { rows } = LAMPS[kind], [c, g] = sheet(rows[0].length, rows.length)
    stamp(g, 0, 0, rows, { ...INK, p: pot, P: shine, T: shine, ...(kind === 'pendant' ? { t: pot } : {}) })
    kept.set(key, c)
  }
  return kept.get(key)
}

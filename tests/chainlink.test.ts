import { existsSync, readFileSync } from 'node:fs'
import vm from 'node:vm'
import { describe, expect, it } from 'vitest'
import { mergeNotes } from '../src/lib/results'

const read = (p: string) => readFileSync(new URL(`../public/games/chainlink/${p}`, import.meta.url), 'utf8')
type Board = { words: string[]; row: number; shown: number[]; got: (number | null)[] }
const ctx: Record<string, unknown> = {}
vm.runInNewContext(read('logic.js'), ctx)
const C = ctx.KruChain as {
  newBoard(w: string[]): Board
  mask(w: string, n: number): string
  worth(w: string, n: number): number
  done(b: Board): boolean
  correct(b: Board): number
  wrong(b: Board): string | null
  swap(g: { board: Board; match: { i: number; other: Board | null } }): boolean
  pick(ids: string[], used: (i: string) => boolean, total: (i: string) => number, random?: () => number): string | null
  count(m: unknown[], id: string): number
}
const chains = JSON.parse(read('chains.json')) as { id: string; level: string; words: string[] }[]

describe('Chainlink chains', () => {
  it('has 10 boards for M.1 and M.2 and 40 for M.3, 10 words each, unique ids and no repeated link', () => {
    for (const [l, n] of [['M.1', 10], ['M.2', 10], ['M.3', 40]] as const) expect(chains.filter((c) => c.level === l)).toHaveLength(n)
    expect(new Set(chains.map((c) => c.id)).size).toBe(60)
    const links = new Set<string>()
    for (const c of chains) {
      expect(c.words, c.id).toHaveLength(10)
      expect(new Set(c.words).size, c.id).toBe(10)
      for (const w of c.words) expect(w, c.id).toMatch(/^[A-Z]{2,9}$/)
      c.words.slice(1).forEach((w, i) => links.add(`${c.words[i]} ${w}`))
    }
    expect(links.size).toBe(540)
  })
})

describe('Chainlink rules', () => {
  const words = chains.find((c) => c.id === 'M.3-01')!.words // RAIN BOW TIE ...
  it('shows the first letter and a dash for each other letter', () => {
    expect(C.mask('BOAT', 1)).toBe('B_ _ _')
    expect(C.mask('BOAT', 2)).toBe('BO_ _')
    expect(C.mask('BOAT', 4)).toBe('BOAT')
  })
  it('scores 3, minus 1 per extra letter, never below 1, and 0 when all show', () => {
    expect([1, 2, 3, 4, 5].map((n) => C.worth('STATION', n))).toEqual([3, 2, 1, 1, 1])
    expect(C.worth('BOW', 2)).toBe(2)
    expect(C.worth('BOW', 3)).toBe(0)
    expect([C.worth('UP', 1), C.worth('UP', 2)]).toEqual([3, 0])
  })
  it('gives words 1 and 10, solves 2-9 in order, and moves on when every letter shows', () => {
    const b = C.newBoard(words)
    expect(b.shown[0]).toBe(words[0].length)
    expect(b.shown[9]).toBe(words[9].length)
    expect(C.wrong(b)).toBe('letter')
    expect(C.correct(b)).toBe(2)
    expect(C.wrong(b)).toBe('letter') // TIE: TI_
    expect(C.wrong(b)).toBe('gone')
    expect([b.row, b.got[2]]).toEqual([3, 0])
    while (!C.done(b)) C.correct(b)
    expect(b.row).toBe(9)
    expect(C.correct(b)).toBe(0)
    expect(C.wrong(b)).toBe(null)
  })
  it('swaps 1-on-1 players between their own boards until the other board is finished', () => {
    const a = C.newBoard(words), b = C.newBoard(words)
    const g = { board: a, match: { i: 0, other: b } }
    expect(C.swap(g)).toBe(true)
    expect([g.board === b, g.match.other === a, g.match.i]).toEqual([true, true, 1])
    while (!C.done(a)) C.correct(a)
    expect(C.swap(g)).toBe(false)
    expect([g.board === b, g.match.i]).toEqual([true, 1])
  })
  it('picks an unused board, the least played first, and null when all are used', () => {
    const total = (id: string) => ({ a: 2, b: 0, c: 1 })[id] ?? 0
    expect(C.pick(['a', 'b', 'c'], (i) => i === 'b', total)).toBe('c')
    expect(C.pick(['a', 'b'], () => true, total)).toBe(null)
    expect(C.count([{ plays: [{ id: 'a' }, { id: 'b' }] }, { plays: [{ id: 'a' }] }, null], 'a')).toBe(2)
  })
})

describe('Chainlink around the game', () => {
  const app = read('app.js').replace(/\r\n/g, '\n')
  it('has no Peek in class mode and never restores the key after a reload', () => {
    expect(app).toContain("$('peek').hidden = !duel || over")
    expect(app).toContain("if (S.phase === 'key') S.phase = 'gate'")
  })
  it('can skip a board done before, remembered so it does not come back', () => {
    expect(read('index.html')).toContain('id="skipBtn"')
    expect(app).toContain('Kru.saveKeep(keep);\n      }\n      newClassBoard()')
    expect(app).toContain('P.mark(S.history, S.names, taken[i])')
  })
  it('records answer counts, and Undo restores them', () => {
    expect(app).toContain('Kru.count(S, t.id, S.whoKey, isRight)')
    expect(app).toContain('S.stats = o.stats')
  })
  it('does not double its board note when a game is finished twice', () => {
    const once = mergeNotes('Good class', 'Chainlink: M.2-01')
    expect(mergeNotes(once, 'Chainlink: M.2-01, M.2-02')).toBe('Good class · Chainlink: M.2-01, M.2-02')
  })
})

describe('Chainlink and Think Tank: How to play clips (Henry, Dec 31)', () => {
  const read = (p: string) => readFileSync(new URL(`../public/games/${p}`, import.meta.url), 'utf8')
  const intro = (g: string) => (JSON.parse(read(`${g}/content.json`)) as { intro: { title: string; clip?: string; later?: string }[] }).intro

  it('every clip is recorded and Settings lists them', () => {
    for (const g of ['chainlink', 'think-tank-showdown']) {
      const clips = intro(g).filter((s) => s.clip)
      for (const s of clips) expect(existsSync(new URL(`../public/games/${g}/${s.clip}`, import.meta.url)), `${g} ${s.title}`).toBe(true)
      expect(read(`${g}/app.js`)).toContain('KruIntro.menu(INTRO')
    }
  })

  it('Think Tank shows each round type the first time it comes up', () => {
    expect(intro('think-tank-showdown').filter((s) => s.later).map((s) => s.later)).toEqual(['answer', 'rebus', 'logic', 'wager'])
    expect(read('think-tank-showdown/app.js')).toContain('then: function () { teach(kind); }')
  })
})

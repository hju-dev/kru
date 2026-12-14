import { readFileSync } from 'node:fs'
import { createContext, runInContext } from 'node:vm'
import { describe, expect, it } from 'vitest'

// Dec 2026: Wildcards in every quiz game with turns (Typhoon has its own tests).
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

/* eslint-disable @typescript-eslint/no-explicit-any */
function engine() {
  const ctx: Record<string, any> = { document: { createElement: () => ({}) } }
  ctx.window = ctx
  createContext(ctx)
  for (const f of ['kru-mini.js', 'kru-duels.js', 'kru-dice.js']) runInContext(read(`public/games/shared/${f}`), ctx)
  return ctx
}

function setUp(set: Record<string, unknown> = {}) {
  const e = engine()
  const store = e.KruMini.fix(undefined, { bonus: 5 })
  Object.assign(store.set, { on: true, when: 'surprise', every: 2, wildCount: 3 }, set)
  return { e, store, host: e.KruMini.host({ store: () => store }) }
}

describe('the shared host', () => {
  it('set to rounds, one is due every chosen number of rounds, and a round is never counted twice', () => {
    const { store, host } = setUp({ when: 'rounds' })
    host.round(1)
    expect(store.due).toBe(false)
    host.round(2)
    expect(store.due).toBe(true)
    store.due = false // played
    host.round(2)
    expect(store.due).toBe(false)
  })
  it('the chosen number of Wildcards always turns up, one waiting at a time', () => {
    const { store, host } = setUp()
    let found = 0
    for (let left = 10; left > 0; left--) {
      if (host.wildcard('a', left, () => 0.999)) found++
      store.wild = null // played
    }
    expect(found).toBe(3)
    expect(store.used).toBe(3)
    const again = setUp()
    expect(again.host.wildcard('a', 1, () => 0)).toBe(true)
    expect(again.host.wildcard('b', 1, () => 0)).toBe(false)
  })
  it('only the chosen timing does anything', () => {
    const rounds = setUp({ when: 'rounds' })
    expect(rounds.host.wildcard('a', 1, () => 0)).toBe(false)
    const surprise = setUp()
    surprise.host.round(2)
    expect(surprise.store.due).toBe(false)
  })
  it('nothing is due when switched off', () => {
    const { store, host } = setUp({ on: false })
    host.round(2)
    expect(host.wildcard('a', 1, () => 0)).toBe(false)
    expect(host.waiting()).toBe(false)
    expect(store.used).toBe(0)
  })
  it('Undo takes back a card that was not played', () => {
    const { store, host } = setUp()
    host.wildcard('a', 1, () => 0)
    host.undone()
    expect([store.wild, store.used]).toEqual([null, 0])
    const rounds = setUp({ when: 'rounds' })
    rounds.host.round(2)
    rounds.host.undone()
    expect(rounds.store.due).toBe(false)
    rounds.host.round(2) // played again after the Undo
    expect(rounds.store.due).toBe(true)
  })
  it('records what the game really gave, and caps a short track', () => {
    const e = engine()
    const store = e.KruMini.fix(undefined, { bonus: 30, cap: 5 })
    for (const id of e.KruMini.games()) if (id !== 'rps') store.set.off[id] = true
    const asked: number[] = []
    const req: any = { order: ['a', 'b'], activeTeamId: 'a', store, content: {}, onAward: (_: string, n: number) => (asked.push(n), 2) }
    e.KruMini.begin(req, () => 0)
    while (store.active.step === 'pick') e.KruMini.act(req, 'picked', 'S1', 0)
    for (let i = 0; i < 2; i++) e.KruMini.act(req, 'won', '0', 0)
    expect(asked).toEqual([5])
    expect(store.awards.map((a: any) => a.points)).toEqual([2])
  })
  it('the points steppers follow each game’s scale', () => {
    const { e } = setUp()
    expect(e.KruMini.range('bonus', { bonus: 5 }).step).toBe(1)
    expect(e.KruMini.range('bonus', { bonus: 1500 })).toMatchObject({ step: 250 })
    expect(e.KruMini.range('bonus', { bonus: 1500 }).max).toBeGreaterThanOrEqual(1500)
  })
})

describe('the games that have them', () => {
  const PAGES = ['typhoon', 'quiz-island', 'race-board', 'christmas-race-board', 'fortress', 'quiz-battle', 'think-tank-showdown']
  it('load the shared scripts, the picker and the styles', () => {
    for (const g of PAGES) {
      const html = read(`public/games/${g}/index.html`)
      for (const f of ['kru-mini.js', 'kru-duels.js', 'kru-dice.js', 'kru-mini.css', 'kru-picker.js', 'kru-picker.css', 'kru-menu.js'])
        expect(html, `${g} ${f}`).toContain(`/games/shared/${f}`)
    }
  })
  it('send the points to the Sheet’s Notes and offer the menu entry', () => {
    for (const g of ['quiz-island', 'race-board', 'fortress']) {
      const js = read(`public/games/${g}/app.js`)
      expect(js, g).toContain('host.notes(teams)')
      expect(js, g).toContain('host.menu(')
      expect(js, g).toContain('host.undone()')
      expect(js, g).toContain('host.stop()')
    }
  })
  it('Battle of Wits and Think Tank offer them between rounds; Battle of Readers, on the same engine, does not', () => {
    const engine = read('public/games/shared/kru-battle.js')
    for (const s of ['host.notes(teams)', 'host.menu(', 'host.stop()', "else if (d === 'nextround') between();"]) expect(engine).toContain(s)
    expect(read('public/games/quiz-battle/app.js')).toContain('mini: {')
    expect(read('public/games/battle-of-readers/app.js')).not.toContain('mini: {')
    const tank = read('public/games/think-tank-showdown/app.js')
    for (const s of ['host.notes(teams)', 'host.menu(', 'host.stop()', 'between();']) expect(tank).toContain(s)
  })
  it('Memory Tiles is gone: no page asks for its files (Henry, Dec 14)', () => {
    for (const g of PAGES) expect(read(`public/games/${g}/index.html`), g).not.toMatch(/kru-memory|kru-mini-art/)
    expect(engine().KruMini.games()).not.toContain('memory')
  })
  it('North Pole Grand Prix has the question-level row its settings need', () => {
    expect(read('public/games/christmas-race-board/index.html')).toContain('id="tierRow"')
  })
})

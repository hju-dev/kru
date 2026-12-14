import { readFileSync } from 'node:fs'
import { createContext, runInContext } from 'node:vm'
import { describe, expect, it } from 'vitest'

// Dec 2026: the Wildcard duels (kru-duels.js), Dice Push Your Luck (kru-dice.js) and Typhoon's Wildcard squares.
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

/* eslint-disable @typescript-eslint/no-explicit-any */
function engine() {
  const ctx: Record<string, any> = {}
  ctx.window = ctx
  createContext(ctx)
  for (const f of ['kru-mini.js', 'kru-duels.js', 'kru-dice.js']) runInContext(read(`public/games/shared/${f}`), ctx)
  return ctx
}
const plain = (x: unknown) => JSON.parse(JSON.stringify(x))
const DUELS = ['three', 'lucky', 'rps', 'highlow', 'odd', 'dice-duel']

/** A game about to be played: only `id` switched on. `by` = the team an event chose, null after a round. */
function game(id: string, by: string | null = 'a', order = ['a', 'b', 'c']) {
  const e = engine()
  const store = e.KruMini.fix(undefined, { bonus: 30, pip: 2 })
  for (const other of e.KruMini.games()) if (other !== id) store.set.off[other] = true
  const scores: Record<string, number> = {}
  const req: any = { order, activeTeamId: by, store, content: {}, onAward: (t: string, p: number) => { scores[t] = (scores[t] || 0) + p } }
  e.KruMini.begin(req, () => 0)
  return { e, req, store, scores }
}
type G = ReturnType<typeof game>
/** One tap, with the random number it will draw. */
const tap = (g: G, action: string, value?: unknown, random = 0) => g.e.KruMini.act(g.req, action, value === undefined ? undefined : String(value), 0, () => random)
const active = (g: G) => g.store.active
const pickAll = (g: G) => { while (active(g).step === 'pick') tap(g, 'picked', 'S' + (active(g).i + 1)) }
/** A die face as the random number that rolls it. */
const face = (n: number) => (n - 1) / 6 + 0.01

describe('one pool of Wildcards', () => {
  const e = engine()
  it('holds every game, whichever way it comes up, each with its own name on the settings button', () => {
    expect(plain(e.KruMini.games()).sort()).toEqual([...DUELS, 'dice'].sort())
    const src = read('public/games/shared/kru-duels.js') + read('public/games/shared/kru-dice.js')
    expect(src).toContain("short: 'Dice (all)'")
    expect(src).toContain("short: 'Dice duel'")
    const g = game('rps')
    g.store.set.off = {}
    for (const by of ['a', null]) {
      const seen = new Set<string>()
      g.store.played = []
      for (let i = 0; i < 7; i++) {
        g.store.active = null
        g.store.last = null
        g.req.activeTeamId = by
        g.e.KruMini.begin(g.req, () => i / 7)
        seen.add(active(g).game)
      }
      expect(seen.size).toBe(7)
    }
  })
  it('a game switched off is never chosen; with nothing on, the host goes on', () => {
    const g = game('rps')
    expect(active(g).game).toBe('rps')
    for (const id of g.e.KruMini.games()) g.store.set.off[id] = true
    g.store.active = null
    expect(g.e.KruMini.begin(g.req)).toBe(false)
  })
  it('never the same game twice in a row', () => {
    const g = game('rps')
    g.store.set.off = {}
    g.store.last = 'three'
    g.store.played = ['three']
    g.store.active = null
    g.e.KruMini.begin(g.req, () => 0)
    expect(active(g).game).not.toBe('three')
  })
  it('no game comes back until every game that is on has had a turn; a New Game starts over', () => {
    const g = game('rps')
    g.store.set.off = { odd: true }
    g.store.played = []
    g.store.last = null
    const next = (r: number) => {
      g.store.active = null
      g.e.KruMini.begin(g.req, () => r)
      return active(g).game as string
    }
    for (const r of [0, 0.5, 0.99]) {
      const round = Array.from({ length: 6 }, () => next(r))
      expect(new Set(round).size).toBe(6)
      expect(round).not.toContain('odd')
      const again = next(r)
      expect(again).not.toBe(round[5])
      g.store.played = []
    }
    next(0)
    const saved = g.e.KruMini.fix(plain(g.store))
    expect(plain(saved.played)).toEqual(plain(g.store.played))
    expect(plain(g.e.KruMini.fresh(saved).played)).toEqual([])
    expect(plain(g.e.KruMini.fix({ last: 'rps' }).played)).toEqual(['rps'])
  })
  it('after a round nobody is the chosen team, so the duelists change', () => {
    const g = game('rps', null)
    const first: string[] = []
    for (let i = 0; i < 3; i++) {
      first.push(active(g).order[0])
      g.store.active = null
      g.e.KruMini.begin(g.req, () => 0)
    }
    expect(new Set(first).size).toBeGreaterThan(1)
    expect(active(g).order[0]).not.toBe(active(g).order[1])
  })
})

describe('the Notes line', () => {
  const { KruMini } = engine()
  const a = (name: string, t: number, points: number) => ({ name, teamId: String(t), points })
  const label = (id: string) => 'T' + id
  it('adds up each team over every game', () => {
    expect(KruMini.notes([a('Dice Push Your Luck', 1, 20), a('Dice Push Your Luck', 1, 6), a('Lucky Draw', 2, 30)], label))
      .toBe('Wildcard: Dice, Lucky Draw (T1 +26, T2 +30)')
  })
  it('a busy six-team game still fits the 200-character box', () => {
    const all = [1, 2, 3, 4, 5, 6]
    const list = [...all.map((t) => a('Odd One Out', t, 190)), ...all.map((t) => a('Dice Push Your Luck', t, 156)),
      a('Lucky Draw', 1, 30), a('Three-in-a-Row', 2, 30), a('Rock-Paper-Scissors', 3, 30), a('Higher or Lower', 4, 30),
      a('Odd One Out', 5, 30), a('Lucky Draw', 6, 30)]
    const line = KruMini.notes(list, label)
    expect(line.length).toBeLessThanOrEqual(200)
    expect(line).toContain('Wildcard: ')
    expect(line).toContain('T1 +376')
  })
})

describe('who duels', () => {
  const { KruDuels } = engine()
  it('the Wildcard team meets every other team once before any repeats', () => {
    const store: any = { data: {} }
    const met = [0, 1, 2].map(() => KruDuels.opponents(store, ['a', 'b', 'c', 'd'], 'a', () => 0)[1])
    expect(met.sort()).toEqual(['b', 'c', 'd'])
    expect(KruDuels.opponents(store, ['a', 'b', 'c', 'd'], 'a', () => 0)[1]).toBe('b')
  })
  it('never against itself, even when it is the only one still waiting', () => {
    const store: any = { data: { queue: ['b'] } }
    expect(plain(KruDuels.opponents(store, ['a', 'b', 'c'], 'b', () => 0))).toEqual(['b', 'a'])
  })
  it('one student is named for each team before the game starts', () => {
    const g = game('rps')
    tap(g, 'picked', 'S1')
    expect(active(g).step).toBe('pick')
    tap(g, 'picked', 'S2')
    expect([active(g).step, Object.values(active(g).who)]).toEqual(['play', ['S1', 'S2']])
  })
  it('Skip pays nothing', () => {
    const g = game('rps')
    pickAll(g)
    expect([tap(g, 'skip'), g.scores]).toEqual([true, {}])
  })
})

describe('Three-in-a-Row', () => {
  const win = (g: G) => { for (const c of [0, 3, 1, 4, 2]) tap(g, 'cell', c) }
  const draw = (g: G) => { for (const c of [0, 1, 2, 4, 3, 5, 7, 6, 8]) tap(g, 'cell', c) }
  it('best of 3: the first move alternates and two round wins take it', () => {
    const g = game('three')
    pickAll(g)
    const [a, b] = active(g).order
    win(g) // a starts and wins
    expect([active(g).wins, active(g).ended.last]).toEqual([[1, 0], undefined])
    tap(g, 'next')
    expect(active(g).turn).toBe(1)
    for (const c of [0, 3, 6, 4, 1, 5]) tap(g, 'cell', c) // b starts, a takes the middle row
    tap(g, 'next')
    expect([active(g).step, plain(active(g).winners), g.scores]).toEqual(['result', [a], { [a]: 30 }])
    expect(g.scores[b]).toBeUndefined()
  })
  it('three drawn rounds pay nobody, and a taken square cannot be taken again', () => {
    const g = game('three')
    pickAll(g)
    tap(g, 'cell', 0)
    tap(g, 'cell', 0)
    expect(active(g).turn).toBe(1)
    for (const c of [1, 2, 4, 3, 5, 7, 6, 8]) tap(g, 'cell', c)
    for (let round = 1; round < 3; round++) { tap(g, 'next'); draw(g) }
    tap(g, 'next')
    expect([active(g).step, plain(active(g).winners), g.scores]).toEqual(['result', [], {}])
  })
})

describe('Lucky Draw', () => {
  const type = (g: G, n: number) => { for (const d of String(n)) tap(g, 'key', d); tap(g, 'ok') }
  it('every team plays, and the closest number wins', () => {
    const g = game('lucky')
    pickAll(g)
    expect(active(g).order).toEqual(['a', 'b', 'c'])
    type(g, 10); type(g, 55); type(g, 100)
    tap(g, 'draw', undefined, 0.6) // 61
    expect([active(g).target, plain(active(g).winners), g.scores]).toEqual([61, ['b'], { b: 30 }])
  })
  it('an exact tie pays both', () => {
    const g = game('lucky')
    pickAll(g)
    type(g, 40); type(g, 60); type(g, 99)
    tap(g, 'draw', undefined, 0.49) // 50
    expect(plain(active(g).winners)).toEqual(['a', 'b'])
  })
  it('only 1 to 100, never a number already taken, and no draw before everyone', () => {
    const g = game('lucky')
    pickAll(g)
    tap(g, 'key', '0')
    expect(active(g).typed).toBe('')
    tap(g, 'key', '1'); tap(g, 'key', '0'); tap(g, 'key', '0'); tap(g, 'key', '1')
    expect(active(g).typed).toBe('100')
    tap(g, 'ok')
    tap(g, 'draw')
    expect(active(g).target).toBe(0)
    type(g, 100)
    expect([active(g).i, Object.keys(active(g).nums)]).toEqual([1, ['a']])
  })
})

describe('Rock-Paper-Scissors and Higher or Lower', () => {
  it('two won throws take Rock-Paper-Scissors; the same throw twice changes nothing', () => {
    const g = game('rps')
    pickAll(g)
    tap(g, 'won', 0); tap(g, 'tie'); tap(g, 'won', 1); tap(g, 'won', 1)
    expect([plain(active(g).winners), g.scores]).toEqual([[active(g).order[1]], { [active(g).order[1]]: 30 }])
  })
  it('the next card is never the same number, and stays between A and K', () => {
    const { KruDuels } = engine()
    for (let card = 1; card <= 13; card++) for (let k = 0; k < 12; k++) {
      const n = KruDuels.nextCard(card, () => k / 12)
      expect(n !== card && n >= 1 && n <= 13).toBeTruthy()
    }
  })
  it('a right call passes the turn, the first miss loses', () => {
    const g = game('highlow')
    pickAll(g)
    const card = active(g).cards[0] // random 0 above: an A
    expect(card).toBe(1)
    tap(g, 'call', 'high', 0.5)
    expect([active(g).turn, active(g).step]).toEqual([1, 'play'])
    tap(g, 'call', 'high', 0) // down to A: wrong
    expect(plain(active(g).winners)).toEqual([active(g).order[0]])
  })
})

describe('Odd One Out', () => {
  it('a wrong number is crossed off; the right one asks which team called it', () => {
    const g = game('odd')
    pickAll(g)
    const odd = active(g).odd
    tap(g, 'first', 1) // nothing to claim yet
    tap(g, 'shape', (odd + 1) % 24)
    expect([active(g).wrong.length, active(g).found, active(g).step]).toEqual([1, false, 'play'])
    tap(g, 'shape', odd)
    tap(g, 'first', 1)
    expect(plain(active(g).winners)).toEqual([active(g).order[1]])
  })
})

describe('Dice Push Your Luck duel', () => {
  it('a 1 loses the lot; the bigger kept total wins', () => {
    const g = game('dice-duel')
    pickAll(g)
    tap(g, 'stop') // nothing to keep yet
    tap(g, 'roll', undefined, face(6)); tap(g, 'roll', undefined, face(1))
    expect([active(g).turn, active(g).pot]).toEqual([1, [0, 0]])
    tap(g, 'roll', undefined, face(2)); tap(g, 'stop')
    expect([plain(active(g).winners), g.scores]).toEqual([[active(g).order[1]], { [active(g).order[1]]: 30 }])
  })
  it('the same total is a draw', () => {
    const g = game('dice-duel')
    pickAll(g)
    for (let k = 0; k < 2; k++) { tap(g, 'roll', undefined, face(4)); tap(g, 'stop') }
    expect([plain(active(g).winners), g.scores]).toEqual([[], {}])
  })
})

describe('Dice Push Your Luck for the class', () => {
  const start = (mem?: string) => {
    const g = game('dice', null)
    if (mem) { g.store.active = null; g.e.KruMini.begin(g.req, () => 0) }
    return g
  }
  it('takes turns between one die for everyone and a die for each team', () => {
    const g = start()
    expect(active(g).kind).toBe('one')
    tap(g, 'done')
    g.e.KruMini.begin(g.req, () => 0)
    expect(active(g).kind).toBe('each')
    tap(g, 'done')
    g.e.KruMini.begin(g.req, () => 0)
    expect(active(g).kind).toBe('one')
  })
  it('one die: every team gets what the student keeps, once', () => {
    const g = start()
    tap(g, 'picked', 'S1')
    tap(g, 'roll', undefined, face(5)); tap(g, 'roll', undefined, face(3))
    tap(g, 'stop'); tap(g, 'stop')
    expect([active(g).step, g.scores]).toEqual(['result', { a: 16, b: 16, c: 16 }])
  })
  it('one die: a 1 and nobody gets anything', () => {
    const g = start()
    tap(g, 'picked', 'S1')
    tap(g, 'roll', undefined, face(5)); tap(g, 'roll', undefined, face(1))
    expect([active(g).step, active(g).pot, g.scores]).toEqual(['result', 0, {}])
  })
  it('own dice: each team keeps or loses its own, and a reload cannot pay twice', () => {
    const g = start('each')
    expect(active(g).kind).toBe('each')
    tap(g, 'roll', 'a', face(6)); tap(g, 'stop', 'a')
    tap(g, 'roll', 'b', face(4)); tap(g, 'roll', 'b', face(1))
    g.req.store = plain(g.store) // what the phone saved
    g.store = g.req.store
    tap(g, 'stop', 'a'); tap(g, 'roll', 'b', face(6))
    tap(g, 'stop', 'c') // stopping with nothing is allowed
    expect([active(g).step, g.scores]).toEqual(['result', { a: 12 }])
  })
})

describe('Typhoon Wildcard squares', () => {
  const ctx: Record<string, any> = { module: { exports: {} } }
  ctx.window = ctx
  createContext(ctx)
  runInContext(read('public/games/typhoon/logic.js'), ctx)
  const L = ctx.module.exports
  it('a whole board gives exactly the chosen number, wherever they fall', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const random = L.rng(seed)
      let used = 0
      for (let hidden = 16; hidden > 0; hidden--) if (L.wildcard(3 - used, hidden, random)) used++
      expect(used).toBe(3)
    }
  })
  it('none left, none found; Undo gives the Wildcard back', () => {
    expect(L.wildcard(0, 5, () => 0)).toBe(false)
    const game = { history: [], wild: null, wildUsed: 1, scores: {}, mini: {} }
    const after = { ...game, history: L.remember([], game), wild: 'a', wildUsed: 2 }
    expect([L.undo(after).wild, L.undo(after).wildUsed]).toEqual([null, 1])
  })
})

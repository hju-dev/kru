import { readFileSync } from 'node:fs'
import { createContext, runInContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { mergeNotes } from '../src/lib/results'

// Dec 2026: the shared mini game system (kru-mini.js) and Memory Tiles (kru-memory.js).
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const json = <T>(p: string) => JSON.parse(read(p)) as T

interface Set_ { on: boolean; every: number; turns: number; size: string; persistent: boolean; match: number; clear: number }
interface Tile { p: number; t?: string; pic?: string }
interface Board { set: string; name: string; size: string; tiles: Tile[]; found: number[] }
interface Active { game: string; mode: string; order: string[]; i: number; step: string; open: number[]; who: string; until: number; got: Record<string, number>; clearedBy: string | null }
interface Award { game: string; name: string; mode: string; teamId: string; points: number }
interface Store { set: Set_; active: Active | null; data: { memory?: { board: Board | null; lastSet?: string } }; picked: Record<string, string[]>; awards: Award[]; last: string | null }
interface Pairs { id: string; kind?: string; name: string; todo?: string; pairs: [string, string][] }
interface Req { mode: string; order: string[]; store: Store; content: { memory: Pairs[] }; onAward: (id: string, points: number, reason: string) => void }
interface Mini {
  fix(s: unknown, d?: Partial<Set_>): Store
  fresh(old: unknown, d?: Partial<Set_>): Store
  due(rounds: number, set: Set_): boolean
  pickGame(pool: string[], last: string | null, random: () => number): string | null
  turnOrder(ids: string[], next: string, turns: number): string[]
  notes(a: Award[], label: (id: string) => string): string
  register(def: { id: string; name: string; setup: () => object | null; act: () => void }): void
  begin(req: Req, random?: () => number): boolean
  act(req: Req, action: string, value?: unknown, now?: number): boolean
}
interface Memory {
  newBoard(sets: Pairs[], size: string, last: string | undefined, random: () => number): Board | null
  setsFor(builtIn: unknown, unit: unknown, level: string): Pairs[]
}

function engine() {
  const ctx: Record<string, unknown> = {}
  ctx.window = ctx
  createContext(ctx)
  for (const f of ['kru-mini.js', 'kru-mini-art.js', 'kru-memory.js']) runInContext(read(`public/games/shared/${f}`), ctx)
  return ctx as unknown as { KruMini: Mini; KruMemory: Memory; KruMiniArt: Record<string, string> }
}
const PAIRS = json<{ levels: Record<string, Pairs[]> }>('public/games/shared/pairs.json')
const art = engine().KruMiniArt
const plain = <T>(x: T) => JSON.parse(JSON.stringify(x)) as T

function game(set: Partial<Set_> = {}, order = ['a', 'b', 'c']) {
  const e = engine()
  const store = e.KruMini.fix(undefined, { on: true, match: 20, clear: 30, ...set })
  const scores: Record<string, number> = {}
  const reasons: string[] = []
  const req: Req = {
    mode: 'break', order, store, content: { memory: PAIRS.levels['M.1'] },
    onAward: (id, p, why) => { scores[id] = (scores[id] || 0) + p; reasons.push(why) },
  }
  return { e, req, store, scores, reasons }
}
const board = (s: Store) => s.data.memory!.board!
const pairAt = (b: Board, p: number) => b.tiles.map((t, i) => ({ t, i })).filter((x) => x.t.p === p).map((x) => x.i)
const missAt = (b: Board) => { const first = b.tiles.findIndex((t) => !b.found.includes(t.p)); return [first, b.tiles.findIndex((t) => !b.found.includes(t.p) && t.p !== b.tiles[first].p)] }
/** One whole turn: pick a student, tap two tiles, judge. */
function turn(g: ReturnType<typeof game>, tiles: number[], verdict: 'yes' | 'no' | 'next') {
  g.e.KruMini.act(g.req, 'picked', 'S1', 1000)
  for (const i of tiles) g.e.KruMini.act(g.req, 'tile', String(i))
  g.e.KruMini.act(g.req, verdict)
}

describe('mini games: the shared rules', () => {
  const e = engine()
  it('a break is due after every 1, 2 or 3 rounds, only when switched on', () => {
    const at = (every: number) => [1, 2, 3, 4, 5, 6].filter((r) => e.KruMini.due(r, { ...e.KruMini.fix({}).set, on: true, every }))
    expect([at(1), at(2), at(3)]).toEqual([[1, 2, 3, 4, 5, 6], [2, 4, 6], [3, 6]])
    expect(e.KruMini.due(2, e.KruMini.fix({}).set)).toBe(false) // off by default
  })
  it('never picks the same mini game twice in a row when there is another', () => {
    for (const r of [0, 0.4, 0.99]) expect(e.KruMini.pickGame(['memory', 'other'], 'memory', () => r)).toBe('other')
    expect(e.KruMini.pickGame(['memory'], 'memory', () => 0)).toBe('memory')
  })
  it('teams take their turns from the one that is next, once or twice', () => {
    expect(plain(e.KruMini.turnOrder(['a', 'b', 'c'], 'b', 1))).toEqual(['b', 'c', 'a'])
    expect(plain(e.KruMini.turnOrder(['a', 'b', 'c'], 'c', 2))).toEqual(['c', 'a', 'b', 'c', 'a', 'b'])
  })
  it('a new game keeps the settings and nothing else', () => {
    const old = e.KruMini.fix(undefined, { match: 20 })
    old.set.on = true; old.set.every = 3; old.awards.push({ game: 'memory', name: 'Memory Tiles', mode: 'break', teamId: 'a', points: 20 }); old.picked.a = ['1']
    const next = e.KruMini.fresh(old, { match: 20, clear: 30 })
    expect([next.set.on, next.set.every, next.awards.length, Object.keys(next.picked).length]).toEqual([true, 3, 0, 0])
  })
  it('writes one Notes line per mini game, empty when nothing was won', () => {
    const a = (teamId: string, points: number, mode = 'break', name = 'Memory Tiles') => ({ game: 'x', name, mode, teamId, points })
    expect(e.KruMini.notes([a('a', 20), a('c', 20), a('a', 30), a('b', 30, 'wildcard', 'Lucky Draw')], (id) => 'T' + ({ a: 1, b: 2, c: 3 } as Record<string, number>)[id]))
      .toBe('Mini game: Memory Tiles (T1 +50, T3 +20) · Wildcard: Lucky Draw (T2 +30)')
    expect(e.KruMini.notes([], String)).toBe('')
  })
  it('the game summary joins typed notes and is never doubled', () => {
    const s = 'Mini game: Memory Tiles (T1 +20)'
    expect(mergeNotes('', s)).toBe(s)
    expect(mergeNotes('Friday', s)).toBe('Friday · ' + s)
    expect(mergeNotes('Friday · ' + s, 'Mini game: Memory Tiles (T1 +40)')).toBe('Friday · Mini game: Memory Tiles (T1 +40)')
    expect(mergeNotes('Friday', undefined)).toBe('Friday')
    expect(mergeNotes('x'.repeat(199), s)).toHaveLength(200)
  })
  it('a pool with nothing to play lets the host go on', () => {
    const g = game()
    g.req.content.memory = []
    expect(g.e.KruMini.begin(g.req)).toBe(false)
    expect(g.store.active).toBeNull()
  })
})

describe('Memory Tiles', () => {
  it('4 x 4 has 8 pairs, 3 x 4 has 6, each pair twice', () => {
    for (const [size, pairs] of [['4x4', 8], ['3x4', 6]] as const) {
      const g = game({ size })
      g.e.KruMini.begin(g.req)
      const b = board(g.store)
      expect(b.tiles).toHaveLength(pairs * 2)
      for (let p = 0; p < pairs; p++) expect(pairAt(b, p)).toHaveLength(2)
    }
  })
  it('a match counts only after ✓; ✗ and a miss give nothing and pass the turn', () => {
    const g = game()
    g.e.KruMini.begin(g.req)
    const b = board(g.store)
    g.e.KruMini.act(g.req, 'picked', 'S1', 1000)
    expect(g.store.active).toMatchObject({ step: 'choose', who: 'S1', until: 11000 })
    for (const i of pairAt(b, 0)) g.e.KruMini.act(g.req, 'tile', String(i))
    expect([g.store.active!.step, g.scores.a]).toEqual(['check', undefined])
    g.e.KruMini.act(g.req, 'yes')
    g.e.KruMini.act(g.req, 'yes') // a second tap changes nothing
    expect([g.scores.a, b.found, g.store.active!.i, g.store.active!.step]).toEqual([20, [0], 1, 'pick'])
    expect(g.reasons).toEqual(['Mini game: Memory Tiles (match)'])
    turn(g, pairAt(b, 1), 'no')
    turn(g, missAt(b), 'next')
    expect([g.scores.b, g.scores.c, b.found, g.store.active!.step]).toEqual([undefined, undefined, [0], 'result'])
    expect(g.e.KruMini.act(g.req, 'done')).toBe(true)
    expect(g.store.active).toBeNull()
  })
  it('a found tile or the same tile twice cannot be chosen', () => {
    const g = game()
    g.e.KruMini.begin(g.req)
    const b = board(g.store)
    turn(g, pairAt(b, 0), 'yes')
    g.e.KruMini.act(g.req, 'picked', 'S2', 0)
    const [down] = missAt(b)
    for (const i of [pairAt(b, 0)[0], down, down, 99]) g.e.KruMini.act(g.req, 'tile', String(i))
    expect(g.store.active!.open).toEqual([down])
  })
  it('clearing the board pays the bonus once and deals a fresh board at the next break', () => {
    const g = game({ size: '3x4', turns: 2 })
    g.e.KruMini.begin(g.req)
    g.store.active!.order = ['a', 'a', 'a', 'a', 'a', 'a', 'a']
    const first = board(g.store)
    for (let p = 0; p < 6; p++) turn(g, pairAt(board(g.store), p), 'yes')
    expect([g.scores.a, g.store.active!.step, g.store.active!.clearedBy, g.store.data.memory!.board]).toEqual([6 * 20 + 30, 'result', 'a', null])
    g.e.KruMini.act(g.req, 'done')
    g.e.KruMini.begin(g.req)
    expect(board(g.store).found).toEqual([])
    expect(board(g.store).set).not.toBe(first.set)
  })
  it('found pairs stay between breaks when the board is kept, and not when it is not', () => {
    for (const persistent of [true, false]) {
      const g = game({ persistent })
      g.e.KruMini.begin(g.req)
      turn(g, pairAt(board(g.store), 0), 'yes')
      const tiles = JSON.stringify(board(g.store).tiles)
      g.e.KruMini.act(g.req, 'done')
      g.e.KruMini.begin(g.req)
      expect([board(g.store).found, JSON.stringify(board(g.store).tiles) === tiles]).toEqual(persistent ? [[0], true] : [[], false])
    }
  })
  it('Skip keeps the points already won and pays nothing more', () => {
    const g = game()
    g.e.KruMini.begin(g.req)
    turn(g, pairAt(board(g.store), 0), 'yes')
    g.e.KruMini.act(g.req, 'picked', 'S2', 0)
    for (const i of pairAt(board(g.store), 1)) g.e.KruMini.act(g.req, 'tile', String(i))
    expect(g.e.KruMini.act(g.req, 'skip')).toBe(true)
    expect([g.store.active, g.scores, g.store.awards.length]).toEqual([null, { a: 20 }, 1])
  })
  it('a reload in the middle goes on from the same place and never pays twice', () => {
    const g = game()
    g.e.KruMini.begin(g.req)
    turn(g, pairAt(board(g.store), 0), 'yes')
    g.e.KruMini.act(g.req, 'picked', 'S2', 0)
    for (const i of pairAt(board(g.store), 1)) g.e.KruMini.act(g.req, 'tile', String(i))
    const again = game()
    again.req.store = plain(g.store) // what the phone saved
    expect(again.req.store.active).toMatchObject({ step: 'check', who: 'S2', i: 1 })
    again.e.KruMini.act(again.req, 'yes')
    expect([again.scores, again.req.store.awards.length]).toEqual([{ b: 20 }, 2])
  })
})

describe('pair sets', () => {
  const { KruMemory } = engine()
  it('every level has all five kinds, marked for the teacher to check, each big enough for 4 x 4', () => {
    for (const level of ['M.1', 'M.2', 'M.3']) {
      const sets = PAIRS.levels[level]
      expect(sets.map((s) => s.kind)).toEqual(['meaning', 'picture', 'past', 'qa', 'collocation'])
      for (const s of sets) {
        expect(s.todo).toBeTruthy()
        expect(s.pairs.length).toBeGreaterThanOrEqual(8)
        for (const side of [0, 1] as const) expect(new Set(s.pairs.map((p) => p[side])).size).toBe(s.pairs.length)
        for (const [a, b] of s.pairs) {
          expect(a && b && a.length <= 26 && b.length <= 26).toBeTruthy()
          if (s.kind === 'picture') expect(art[b]).toContain('<svg')
        }
        expect(KruMemory.newBoard([s], '4x4', undefined, Math.random)!.tiles).toHaveLength(16)
      }
    }
  })
  it('a lesson unit can bring its own pairs; an unknown level still gets a set', () => {
    const own = { pairs: [{ name: 'Unit words', pairs: PAIRS.levels['M.2'][0].pairs }] }
    expect(KruMemory.setsFor(PAIRS, own, 'M.1').map((s) => s.name)).toEqual(['Unit words'])
    expect(KruMemory.setsFor(PAIRS, {}, 'M.3')[0].id).toBe('m3-meaning')
    expect(KruMemory.setsFor(PAIRS, null, 'M.5')[0].id).toBe('m2-meaning')
  })
})

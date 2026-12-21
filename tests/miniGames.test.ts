import { readFileSync } from 'node:fs'
import { createContext, runInContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { mergeNotes } from '../src/lib/results'

// Dec 2026: the shared Mini Game system (kru-mini.js).
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

interface Set_ { on: boolean; every: number; bonus: number; pip: number }
interface Active { game: string; order: string[] }
interface Award { game: string; name: string; teamId: string; points: number }
interface Store { set: Set_; active: Active | null; data: Record<string, unknown>; picked: Record<string, string[]>; awards: Award[]; last: string | null }
interface Req { order: string[]; store: Store; content: Record<string, unknown>; onAward: (id: string, points: number, reason: string) => void }
interface Mini {
  fix(s: unknown, d?: Partial<Set_>): Store
  fresh(old: unknown, d?: Partial<Set_>): Store
  due(rounds: number, set: Set_): boolean
  pickGame(pool: string[], last: string | null, random: () => number, played?: string[]): string | null
  notes(a: Award[], label: (id: string) => string): string
  register(def: { id: string; name: string; setup: () => object | null; act: () => void }): void
  begin(req: Req, random?: () => number): boolean
  act(req: Req, action: string, value?: unknown, now?: number): boolean
}
function engine() {
  const ctx: Record<string, unknown> = {}
  ctx.window = ctx
  createContext(ctx)
  for (const f of ['kru-mini.js', 'kru-duels.js']) runInContext(read(`public/games/shared/${f}`), ctx)
  return ctx as unknown as { KruMini: Mini }
}

describe('Mini Games: the shared rules', () => {
  const e = engine()
  it('a game saved in the middle of an older screen is replaced, and never paid twice', () => {
    const open = e.KruMini.fix({ active: { game: 'lucky', order: ['a', 'b'], step: 'play' } })
    expect(open.active).toBeNull()
    expect((open as Store & { due: boolean }).due).toBe(true)
    const paid = e.KruMini.fix({ active: { game: 'lucky', order: ['a', 'b'], step: 'result' } })
    expect(paid.active).toBeNull()
    expect((paid as Store & { due: boolean }).due).toBe(false)
    const current = e.KruMini.fix({ active: { game: 'lucky', order: ['a', 'b'], step: 'play', v: 3 } })
    expect(current.active).not.toBeNull()
  })
  it('one comes after every chosen number of rounds, only when switched on; on and every round by default', () => {
    const at = (every: number) => [1, 2, 3, 4, 5, 6].filter((r) => e.KruMini.due(r, { ...e.KruMini.fix({}).set, every }))
    expect([at(1), at(2), at(3)]).toEqual([[1, 2, 3, 4, 5, 6], [2, 4, 6], [3, 6]])
    expect(e.KruMini.due(2, { ...e.KruMini.fix({}).set, on: false })).toBe(false)
    expect([e.KruMini.fix({}).set.on, e.KruMini.fix({}).set.every]).toEqual([true, 1])
  })
  it('a game saved with the old "When" setting loads: after rounds, and a waiting surprise is played', () => {
    const from = (set: Record<string, unknown>) => { const s = e.KruMini.fix({ set }).set as unknown as Record<string, unknown>; return [s.on, s.every, 'when' in s, 'wildOn' in s, 'wildCount' in s] }
    expect(from({ on: true, when: 'surprise', every: 3, wildCount: 3 })).toEqual([true, 1, false, false, false])
    expect(from({ on: true, when: 'rounds', every: 3, wildCount: 2 })).toEqual([true, 3, false, false, false])
    expect(from({ on: true, wildOn: false, every: 3 })).toEqual([true, 3, false, false, false])
    expect(from({ on: false, wildOn: true, every: 3 })).toEqual([true, 1, false, false, false])
    expect(from({ on: false, when: 'surprise' })).toEqual([false, 1, false, false, false])
    expect(e.KruMini.fix({ set: { on: true, every: 2 } }).set.every).toBe(2) // a new save is left alone
    const waiting = e.KruMini.fix({ wild: 'a', used: 1 }) as unknown as Record<string, unknown>
    expect([waiting.due, 'wild' in waiting, 'used' in waiting]).toEqual([true, false, false])
    expect(e.KruMini.fix({ last: { break: 'dice', wildcard: 'rps' } }).last).toBe('rps')
    expect(e.KruMini.fix({ last: 'dice' }).last).toBe('dice')
  })
  it('never picks the same game twice in a row when there is another', () => {
    for (const r of [0, 0.4, 0.99]) expect(e.KruMini.pickGame(['dice', 'other'], 'dice', () => r)).toBe('other')
    expect(e.KruMini.pickGame(['dice'], 'dice', () => 0)).toBe('dice')
  })
  it('a new game keeps the settings and nothing else', () => {
    const old = e.KruMini.fix(undefined, { bonus: 20 })
    old.set.on = true; old.set.every = 3; old.awards.push({ game: 'dice', name: 'Rock-Paper-Scissors', teamId: 'a', points: 20 }); old.picked.a = ['1']
    const next = e.KruMini.fresh(old, { bonus: 20 })
    expect([next.set.on, next.set.every, next.awards.length, Object.keys(next.picked).length]).toEqual([true, 3, 0, 0])
  })
  it('writes one Notes line with every game, empty when nothing was won', () => {
    const a = (teamId: string, points: number, name = 'Rock-Paper-Scissors') => ({ game: 'x', name, teamId, points })
    expect(e.KruMini.notes([a('a', 20), a('c', 20), a('a', 30), a('b', 30, 'Lucky Draw')], (id) => 'T' + ({ a: 1, b: 2, c: 3 } as Record<string, number>)[id]))
      .toBe('Mini Games: Rock-Paper-Scissors, Lucky Draw (T1 +50, T3 +20, T2 +30)')
    expect(e.KruMini.notes([], String)).toBe('')
  })
  it('the game summary joins typed notes and is never doubled', () => {
    const s = 'Mini Games: Rock-Paper-Scissors (T1 +20)'
    expect(mergeNotes('', s)).toBe(s)
    expect(mergeNotes('Friday', s)).toBe('Friday · ' + s)
    expect(mergeNotes('Friday · ' + s, 'Mini Games: Rock-Paper-Scissors (T1 +40)')).toBe('Friday · Mini Games: Rock-Paper-Scissors (T1 +40)')
    expect(mergeNotes('Friday · Mini game: Rock-Paper-Scissors (T1 +5)', s)).toBe('Friday · ' + s) // lines saved before the names changed
    expect(mergeNotes('Friday · Wildcard: Lucky Draw (T1 +5)', s)).toBe('Friday · ' + s)
    expect(mergeNotes('Friday', undefined)).toBe('Friday')
    expect(mergeNotes('x'.repeat(199), s)).toHaveLength(200)
  })
  it('a pool with nothing to play lets the host go on', () => {
    const store = e.KruMini.fix(undefined)
    for (const id of (e.KruMini as unknown as { games(): string[] }).games()) (store.set as unknown as { off: Record<string, boolean> }).off[id] = true
    const req: Req = { order: ['a'], store, content: {}, onAward: () => {} }
    expect(e.KruMini.begin(req)).toBe(false)
    expect(store.active).toBeNull()
  })
  it('a game saved in the middle of Memory Tiles is dropped, not played', () => {
    const store = e.KruMini.fix({ active: { game: 'memory', mode: 'break', order: ['a'] }, last: 'memory', set: { match: 20, turns: 2 } })
    const team = (id: string) => ({ id, members: [1, 2, 3].map((n) => ({ id: n, no: n, nick: id + n })) })
    const req = { order: ['a', 'b'], teams: [team('a'), team('b')], store, content: {}, onAward: () => {} } as unknown as Req
    store.active = null
    expect(e.KruMini.begin(req, () => 0)).toBe(true)
    expect((store.active as Active | null)!.game).toBe('lucky')
  })
})

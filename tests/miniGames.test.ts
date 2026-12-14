import { readFileSync } from 'node:fs'
import { createContext, runInContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { mergeNotes } from '../src/lib/results'

// Dec 2026: the shared Wildcard system (kru-mini.js).
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

interface Set_ { on: boolean; when: string; every: number; wildCount: number; bonus: number; pip: number }
interface Active { game: string; order: string[] }
interface Award { game: string; name: string; teamId: string; points: number }
interface Store { set: Set_; active: Active | null; data: Record<string, unknown>; picked: Record<string, string[]>; awards: Award[]; last: string | null }
interface Req { order: string[]; store: Store; content: Record<string, unknown>; onAward: (id: string, points: number, reason: string) => void }
interface Mini {
  fix(s: unknown, d?: Partial<Set_>): Store
  fresh(old: unknown, d?: Partial<Set_>): Store
  due(rounds: number, set: Set_): boolean
  pickGame(pool: string[], last: string | null, random: () => number, played?: string[]): string | null
  turnOrder(ids: string[], next: string): string[]
  notes(a: Award[], label: (id: string) => string): string
  register(def: { id: string; name: string; setup: () => object | null; act: () => void }): void
  begin(req: Req, random?: () => number): boolean
  act(req: Req, action: string, value?: unknown, now?: number): boolean
}
function engine() {
  const ctx: Record<string, unknown> = {}
  ctx.window = ctx
  createContext(ctx)
  for (const f of ['kru-mini.js', 'kru-duels.js', 'kru-dice.js']) runInContext(read(`public/games/shared/${f}`), ctx)
  return ctx as unknown as { KruMini: Mini }
}
const plain = <T>(x: T) => JSON.parse(JSON.stringify(x)) as T

describe('Wildcards: the shared rules', () => {
  const e = engine()
  it('one comes after every 1, 2 or 3 rounds, only when switched on and set to rounds', () => {
    const at = (every: number) => [1, 2, 3, 4, 5, 6].filter((r) => e.KruMini.due(r, { ...e.KruMini.fix({}).set, on: true, when: 'rounds', every }))
    expect([at(1), at(2), at(3)]).toEqual([[1, 2, 3, 4, 5, 6], [2, 4, 6], [3, 6]])
    expect(e.KruMini.due(2, e.KruMini.fix({}).set)).toBe(false) // off by default
    expect(e.KruMini.due(2, { ...e.KruMini.fix({}).set, on: true })).toBe(false) // surprise, not rounds
  })
  it('two old switches become one, with When saying which was on', () => {
    const from = (on: boolean, wildOn: boolean) => { const s = e.KruMini.fix({ set: { on, wildOn, every: 3 } }).set; return [s.on, s.when, s.every, 'wildOn' in s] }
    expect(from(false, false)).toEqual([false, 'surprise', 3, false])
    expect(from(true, false)).toEqual([true, 'rounds', 3, false])
    expect(from(false, true)).toEqual([true, 'surprise', 3, false])
    expect(from(true, true)).toEqual([true, 'surprise', 3, false])
    expect(e.KruMini.fix({ set: { on: true, when: 'rounds' } }).set.when).toBe('rounds') // a new save is left alone
    expect(e.KruMini.fix({ last: { break: 'dice', wildcard: 'rps' } }).last).toBe('rps')
    expect(e.KruMini.fix({ last: 'dice' }).last).toBe('dice')
  })
  it('never picks the same game twice in a row when there is another', () => {
    for (const r of [0, 0.4, 0.99]) expect(e.KruMini.pickGame(['dice', 'other'], 'dice', () => r)).toBe('other')
    expect(e.KruMini.pickGame(['dice'], 'dice', () => 0)).toBe('dice')
  })
  it('teams take their turns from the one that is next', () => {
    expect(plain(e.KruMini.turnOrder(['a', 'b', 'c'], 'b'))).toEqual(['b', 'c', 'a'])
    expect(plain(e.KruMini.turnOrder(['a', 'b', 'c'], 'c'))).toEqual(['c', 'a', 'b'])
  })
  it('a new game keeps the settings and nothing else', () => {
    const old = e.KruMini.fix(undefined, { bonus: 20 })
    old.set.on = true; old.set.every = 3; old.awards.push({ game: 'dice', name: 'Dice Push Your Luck', teamId: 'a', points: 20 }); old.picked.a = ['1']
    const next = e.KruMini.fresh(old, { bonus: 20 })
    expect([next.set.on, next.set.every, next.awards.length, Object.keys(next.picked).length]).toEqual([true, 3, 0, 0])
  })
  it('writes one Notes line with every game, empty when nothing was won', () => {
    const a = (teamId: string, points: number, name = 'Dice Push Your Luck') => ({ game: 'x', name, teamId, points })
    expect(e.KruMini.notes([a('a', 20), a('c', 20), a('a', 30), a('b', 30, 'Lucky Draw')], (id) => 'T' + ({ a: 1, b: 2, c: 3 } as Record<string, number>)[id]))
      .toBe('Wildcard: Dice, Lucky Draw (T1 +50, T3 +20, T2 +30)')
    expect(e.KruMini.notes([], String)).toBe('')
  })
  it('the game summary joins typed notes and is never doubled', () => {
    const s = 'Wildcard: Dice Push Your Luck (T1 +20)'
    expect(mergeNotes('', s)).toBe(s)
    expect(mergeNotes('Friday', s)).toBe('Friday · ' + s)
    expect(mergeNotes('Friday · ' + s, 'Wildcard: Dice Push Your Luck (T1 +40)')).toBe('Friday · Wildcard: Dice Push Your Luck (T1 +40)')
    expect(mergeNotes('Friday · Mini game: Dice Push Your Luck (T1 +5)', s)).toBe('Friday · ' + s) // a line saved before the merge
    expect(mergeNotes('Friday', undefined)).toBe('Friday')
    expect(mergeNotes('x'.repeat(199), s)).toHaveLength(200)
  })
  it('a pool with nothing to play lets the host go on', () => {
    const store = e.KruMini.fix(undefined)
    for (const id of ['dice']) (store.set as unknown as { off: Record<string, boolean> }).off[id] = true
    const req: Req = { order: ['a'], store, content: {}, onAward: () => {} }
    expect(e.KruMini.begin(req)).toBe(false)
    expect(store.active).toBeNull()
  })
  it('a game saved in the middle of Memory Tiles is dropped, not played', () => {
    const store = e.KruMini.fix({ active: { game: 'memory', mode: 'break', order: ['a'] }, last: 'memory', set: { match: 20, turns: 2 } })
    const req: Req = { order: ['a'], store, content: {}, onAward: () => {} }
    store.active = null
    expect(e.KruMini.begin(req, () => 0)).toBe(true)
    expect((store.active as Active | null)!.game).toBe('dice')
  })
})

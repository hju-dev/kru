import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { describe, expect, it } from 'vitest'

type History = Record<string, string[]>
type Match = { i: number; turns: number; pts: number[] }
let clock = 0
const ctx: Record<string, unknown> = {}
vm.runInNewContext(readFileSync(new URL('../public/games/shared/kru-pair.js', import.meta.url), 'utf8'), ctx)
const P = ctx.KruPair as {
  mark(h: History, names: string[], id: string): void
  draw(ids: string[], names: string[], h: History, n: number, random?: () => number): string[] | null
  forget(h: History, names: string[], ids?: string[]): void
  match(turns?: number): Match
  player(m: Match): number
  over(m: Match): boolean
  winner(pts: number[]): number | null
  push(list: string[], data: unknown): void
  pop(list: string[]): unknown
  countdown(secs: number, now: () => number): { left(): number; running(): boolean; start(): void; pause(): void; reset(s?: number): void }
  setupHtml(o: { names?: string[]; level: string }): string
  passHtml(o: { to: string; lines?: string[]; mirror?: boolean }): string
  resultHtml(names: string[], pts: number[]): string
}

describe('two players: no repeats', () => {
  it('draws only what neither has had, the least played first, whatever way the name is typed', () => {
    const h: History = {}
    P.mark(h, ['Ann', 'Ben'], 'a')
    P.mark(h, ['Cat'], 'b')
    expect(P.draw(['a', 'b', 'c'], [' ann ', 'BEN'], h, 2)).toEqual(['c', 'b'])
  })
  it('returns null when too few are left, and forget() starts only that list again', () => {
    const h: History = {}
    P.mark(h, ['Ann'], 'a')
    P.mark(h, ['Ann'], 'x')
    expect(P.draw(['a', 'b'], ['Ann', 'Ben'], h, 2)).toBeNull()
    P.forget(h, ['Ann', 'Ben'], ['a', 'b'])
    expect(h.ann).toEqual(['x'])
    P.forget(h, ['Ann'])
    expect(h.ann).toEqual([])
  })
})

describe('two players: turns, undo, countdown', () => {
  it('alternates and ends after an even number of turns', () => {
    const m = P.match(4)
    const seen: number[] = []
    for (;;) {
      seen.push(P.player(m))
      if (P.over(m)) break
      m.i++
    }
    expect(seen).toEqual([0, 1, 0, 1])
    expect([P.winner([1, 2]), P.winner([3, 2]), P.winner([2, 2])]).toEqual([1, 0, null])
  })
  it('undoes in reverse order, with copies', () => {
    const list: string[] = []
    const data = { pts: [1] }
    P.push(list, data)
    data.pts[0] = 5
    expect(P.pop(list)).toEqual({ pts: [1] })
    expect(P.pop(list)).toBeNull()
  })
  it('counts down by the clock, pauses and resets', () => {
    const c = P.countdown(60, () => clock)
    c.start()
    clock += 25_000
    expect(c.left()).toBe(35)
    c.pause()
    clock += 100_000
    expect([c.left(), c.running()]).toEqual([35, false])
    c.start()
    clock += 40_000
    expect([c.left(), c.running()]).toEqual([0, false])
    c.reset()
    expect(c.left()).toBe(60)
  })
})

describe('two players: screens', () => {
  it('escapes typed names and shows the chosen level', () => {
    const html = P.setupHtml({ names: ['<b>', 'B"'], level: 'M.3' })
    expect(html).toContain('value="&lt;b&gt;"')
    expect(html).toContain('data-level="M.3" aria-pressed="true"')
    expect(P.resultHtml(['<i>', 'B'], [2, 1])).toContain('&lt;i&gt; wins')
  })
  it('asks to stop mirroring only when the screen is secret from the TV', () => {
    expect(P.passHtml({ to: 'Ann' })).not.toContain('mirroring')
    expect(P.passHtml({ to: 'Ann', mirror: true })).toContain('Stop mirroring first')
  })
})

import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { describe, expect, it } from 'vitest'
import { findGame } from '../src/lib/games'

const read = (p: string) => readFileSync(new URL(`../public/games/match-me/${p}`, import.meta.url), 'utf8')
type Turn = { team: number; match: boolean | null }
const ctx: Record<string, unknown> = {}
vm.runInNewContext(read('logic.js'), ctx)
const M = ctx.KruMatch as {
  length(sides: number): number
  score(turns: Turn[], team?: number): number
  same(a: string, b: string): boolean
  question(list: string[], had: (q: string) => boolean, forget: (l: string[]) => void): string
}
const qs = JSON.parse(read('questions.json')) as Record<string, string[]>

describe('Match Me rules', () => {
  it('asks 10 questions, rounded up so every team gets the same number', () => {
    expect([2, 3, 4, 5, 6].map(M.length)).toEqual([10, 12, 12, 10, 12])
  })
  it('counts matches by team or together', () => {
    const turns = [{ team: 1, match: true }, { team: 2, match: false }, { team: 1, match: null }, { team: 2, match: true }]
    expect([M.score(turns), M.score(turns, 1), M.score(turns, 2)]).toEqual([2, 1, 1])
  })
  it('hints at the same answer however it is typed', () => {
    expect(M.same('A banana', 'bananas!')).toBe(true)
    expect(M.same('mango', 'banana')).toBe(false)
    expect(M.same('', '')).toBe(false)
  })
  it('starts the questions again when all are used', () => {
    let used = ['a']
    expect(M.question(['a'], (q) => used.includes(q), () => { used = [] })).toBe('a')
  })
})

describe('the Match Me questions', () => {
  it('has at least 60 per level, each once', () => {
    for (const level of ['M.1', 'M.2', 'M.3']) {
      expect(qs[level].length, level).toBeGreaterThanOrEqual(60)
      expect(new Set(qs[level]).size).toBe(qs[level].length)
    }
  })
  it('is set up for class and 1-on-1 and remembers what was asked', () => {
    expect(findGame('match-me')).toMatchObject({ duel: true, keepAs: 'match-me', noTeacher: true })
  })
})

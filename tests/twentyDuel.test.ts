import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { describe, expect, it } from 'vitest'
import { findGame } from '../src/lib/games'

const read = (p: string) => readFileSync(new URL(`../public/games/${p}`, import.meta.url), 'utf8')
type Turn = { used: number; over: boolean; got: boolean; points: number }
const ctx: Record<string, unknown> = {}
vm.runInNewContext(read('twenty-questions/logic.js'), ctx)
const R = ctx.KruTQ as { turn(): Turn; ask(t: Turn): Turn; guess(t: Turn): Turn
  another(list: { w: string }[], used: string[], current: string, random?: () => number): { w: string } | null }
const after = (questions: number) => {
  const t = R.turn()
  for (let i = 0; i < questions; i++) R.ask(t)
  return t
}

describe('20 Questions 1-on-1 rules', () => {
  it('scores 21 minus the questions used, counting the guess itself', () => {
    expect(R.guess(R.turn())).toMatchObject({ used: 1, points: 20, got: true, over: true })
    expect(R.guess(after(19))).toMatchObject({ used: 20, points: 1 })
  })
  it('shuffles to a word that is not the current one and not used, or null', () => {
    const list = [{ w: 'dog' }, { w: 'cat' }, { w: 'pig' }]
    expect(R.another(list, ['cat'], 'dog', () => 0)).toEqual({ w: 'pig' })
    expect(R.another(list, ['cat', 'pig'], 'dog')).toBe(null)
  })
  it('scores 0 and ends at question 20 without a right guess', () => {
    const t = after(20)
    expect(t).toMatchObject({ used: 20, over: true, got: false, points: 0 })
    expect(R.guess(t)).toMatchObject({ used: 20, points: 0 })
  })
})

describe('20 Questions 1-on-1 words', () => {
  const words = JSON.parse(read('twenty-questions/words.json')) as Record<string, { w: string; c: string }[]>
  it('has at least 50 words per level, each used only once, with a known category', () => {
    const all = ['M.1', 'M.2', 'M.3'].flatMap((l) => {
      expect(words[l].length, l).toBeGreaterThanOrEqual(50)
      for (const x of words[l]) expect(['Person', 'Animal', 'Place', 'Thing', 'Idea'], x.w).toContain(x.c)
      return words[l].map((x) => x.w)
    })
    expect(new Set(all).size).toBe(all.length)
  })
  it('is offered without a class and keeps its class modes', () => {
    expect(findGame('twenty-questions')).toMatchObject({ duel: true, modes: ['solo', 'group'], twoTeams: true })
  })
})

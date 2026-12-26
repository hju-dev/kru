import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { describe, expect, it } from 'vitest'
import { findGame } from '../src/lib/games'

const read = (p: string) => readFileSync(new URL(`../public/games/category-blitz/${p}`, import.meta.url), 'utf8')
type Cat = { c: string; no?: string }
type Round = { plays: { h: number; letter: string }[]; next: unknown; canReject: boolean; flipped?: boolean; voided?: boolean; done?: boolean }
const ctx: Record<string, unknown> = {}
vm.runInNewContext(read('logic.js'), ctx)
const B = ctx.KruBlitz as {
  LETTERS: string
  secs(random: () => number): number
  letter(cat: Cat, used: string[]): string
  category(list: Cat[], had: (c: string) => boolean, forget: (c: string[]) => void): Cat
  pass(r: Round, holders: number[], cat: Cat): void
  reject(r: Round): boolean
  caught(r: Round): number
  total(rounds: Round[], holder: number): number
  winners(rounds: Round[], holders: number[]): number[]
}
const cats = JSON.parse(read('categories.json')) as Record<string, Cat[]>
const fresh = (): Round => ({ plays: [{ h: 0, letter: 'A' }], next: null, canReject: false })

describe('Category Blitz rules', () => {
  it('hides a time of 20 to 45 seconds', () => {
    expect([B.secs(() => 0), B.secs(() => 0.9999)]).toEqual([20, 45])
  })
  it('never asks Q, X, Z, a left-out letter or a letter already used in the round', () => {
    expect(B.LETTERS).not.toMatch(/[QXZ]/)
    const only = { c: 't', no: B.LETTERS.slice(2) }
    for (let i = 0; i < 30; i++) expect(B.letter(only, ['A'])).toBe('B')
  })
  it('starts the categories again when all are used', () => {
    let used = ['a']
    expect(B.category([{ c: 'a' }], (c) => used.includes(c), () => { used = [] }).c).toBe('a')
  })
  it('sends a rejected answer back once, with the same letters both ways', () => {
    const r = fresh()
    B.pass(r, [0, 1], { c: 't' })
    const second = r.plays[1].letter
    expect(B.reject(r)).toBe(true)
    expect(r.plays).toEqual([{ h: 0, letter: 'A' }])
    expect(B.reject(r)).toBe(false)
    B.pass(r, [0, 1], { c: 't' })
    expect(r.plays[1]).toEqual({ h: 1, letter: second })
  })
  it('gives everyone but the caught side a point, and can move or cancel it', () => {
    const r = fresh()
    B.pass(r, [0, 1, 2], { c: 't' })
    r.done = true
    expect([0, 1, 2].map((h) => B.total([r], h))).toEqual([1, 0, 1])
    r.flipped = true
    expect(B.caught(r)).toBe(0)
    r.voided = true
    expect(B.total([r], 1)).toBe(0)
  })
  it('wins at 5 points', () => {
    const rounds = Array.from({ length: 5 }, () => ({ ...fresh(), done: true }))
    expect(B.winners(rounds.slice(0, 4), [0, 1])).toEqual([])
    expect(B.winners(rounds, [0, 1])).toEqual([1])
  })
})

describe('the Category Blitz lists', () => {
  it('has at least 50 categories per level, each once, with plenty of letters', () => {
    for (const level of ['M.1', 'M.2', 'M.3']) {
      expect(cats[level].length, level).toBeGreaterThanOrEqual(50)
      expect(new Set(cats[level].map((x) => x.c)).size, level).toBe(cats[level].length)
      for (const x of cats[level]) expect(B.LETTERS.split('').filter((l) => !(x.no ?? '').includes(l)).length, x.c).toBeGreaterThanOrEqual(13)
    }
  })
  it('is set up for class and 1-on-1 and remembers what was asked', () => {
    expect(findGame('category-blitz')).toMatchObject({ duel: true, keepAs: 'category-blitz', noTeacher: true, teamChoices: [2, 3, 4] })
  })
})

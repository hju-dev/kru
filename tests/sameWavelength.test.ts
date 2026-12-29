import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { describe, expect, it } from 'vitest'
import { findGame } from '../src/lib/games'

const read = (p: string) => readFileSync(new URL(`../public/games/same-wavelength/${p}`, import.meta.url), 'utf8')
type Turn = { team: number; target: number; guess: number; done: boolean }
type Scale = [string, string]
const ctx: Record<string, unknown> = {}
vm.runInNewContext(read('logic.js'), ctx)
const W = ctx.KruWave as {
  points(target: number, guess: number): number
  length(sides: number): number
  score(turns: Turn[], team?: number): number
  target(random: () => number): number
  id(s: Scale): string
  scale(list: Scale[], had: (k: string) => boolean, forget: (k: string[]) => void): Scale
  value(x: number, left: number, width: number): number
}
const scales = JSON.parse(read('scales.json')) as Record<string, Scale[]>

describe('Same Wavelength rules', () => {
  it('scores by how close the guess is, either side', () => {
    expect([0, 5, 6, 12, 13, 20, 21].map((off) => W.points(50, 50 + off))).toEqual([4, 4, 3, 3, 2, 2, 0])
    expect(W.points(50, 45)).toBe(4)
    expect(W.points(50, 29)).toBe(0)
  })
  it('gives every team the same number of turns', () => {
    expect([2, 3, 4, 5, 6].map(W.length)).toEqual([10, 12, 12, 10, 12])
  })
  it('counts revealed turns only', () => {
    const turns = [{ team: 1, target: 10, guess: 10, done: true }, { team: 2, target: 10, guess: 20, done: true }, { team: 1, target: 10, guess: 10, done: false }]
    expect([W.score(turns), W.score(turns, 1), W.score(turns, 2)]).toEqual([7, 4, 3])
  })
  it('keeps the target and the finger between 0 and 100', () => {
    expect([W.target(() => 0), W.target(() => 0.999999)]).toEqual([0, 100])
    expect([W.value(0, 40, 600), W.value(340, 40, 600), W.value(900, 40, 600)]).toEqual([0, 50, 100])
  })
  it('starts the scales again when all are used', () => {
    let used = ['a / b']
    expect(W.id(W.scale([['a', 'b']], (k) => used.includes(k), () => { used = [] }))).toBe('a / b')
  })
})

describe('the Same Wavelength scales', () => {
  it('has at least 50 pairs per level, each once', () => {
    for (const level of ['M.1', 'M.2', 'M.3']) {
      expect(scales[level].length, level).toBeGreaterThanOrEqual(50)
      expect(new Set(scales[level].map(W.id)).size).toBe(scales[level].length)
      expect(scales[level].every((s) => s.length === 2 && s[0] && s[1])).toBe(true)
    }
  })
  it('is set up for class and 1-on-1 and remembers what was used', () => {
    expect(findGame('same-wavelength')).toMatchObject({ duel: true, keepAs: 'same-wavelength', noTeacher: true })
  })
})

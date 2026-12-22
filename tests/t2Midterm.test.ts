import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { unitsFor } from '../src/lib/units'

// Term 2 midterm practice pack (Dec 22): 100 questions, 25 per tier, for M.3/2 and M.3/3 only.
type Q = { q: string; choices: string[]; answer: number; tier: string; why: string; read_aloud: string; concept: number }
const raw = readFileSync(new URL('../public/units/m3-english-t2-midterm-practice.json', import.meta.url), 'utf8')
const pack = JSON.parse(raw) as { games: string[]; classes: string[]; sets: { questions: Q[] }[] }
const qs = pack.sets.flatMap((s) => s.questions)

describe('M.3 English: Term 2 Midterm Practice', () => {
  it('has 100 questions, 25 per tier, every one complete', () => {
    expect(qs.length).toBe(100)
    for (const t of ['easy', 'medium', 'hard', 'impossible']) expect(qs.filter((q) => q.tier === t).length).toBe(25)
    for (const q of qs) {
      expect(q.choices.length, q.q).toBe(4)
      expect(new Set(q.choices).size, q.q).toBe(4)
      expect(q.choices[q.answer], q.q).toBeTruthy()
      expect(q.why && q.read_aloud, q.q).toBeTruthy()
      expect(q.read_aloud, q.q).not.toContain('____')
      expect(q.concept).toBeGreaterThanOrEqual(1)
      expect(q.concept).toBeLessThanOrEqual(17)
    }
  })
  it('spreads right answers over A-D in each tier, never three in a row', () => {
    for (const t of ['easy', 'medium', 'hard', 'impossible']) {
      const a = qs.filter((q) => q.tier === t).map((q) => q.answer)
      for (let i = 0; i < 4; i++) expect(a.filter((x) => x === i).length).toBeGreaterThanOrEqual(6)
      for (let i = 2; i < a.length; i++) expect(a[i] === a[i - 1] && a[i] === a[i - 2]).toBe(false)
    }
  })
  it('has no em-dashes and none of the banned names', () => {
    expect(raw).not.toMatch(/[\u2014\u2013]|Ploy|Mew/)
  })
  it('is offered to Typhoon, Quiz Island and Quiz Grand Prix for M.3/2 and M.3/3 only', () => {
    expect(pack.games).toEqual(expect.arrayContaining(['typhoon', 'quiz-island', 'race-board']))
    for (const g of pack.games) {
      for (const c of ['M.3/2', 'M.3/3']) expect(unitsFor('M.3', g, c).map((u) => u.id)).toContain('m3-english-t2-midterm-practice')
      expect(unitsFor('M.3', g, 'M.3/1').map((u) => u.id)).not.toContain('m3-english-t2-midterm-practice')
    }
  })
})

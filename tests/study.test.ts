import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  BADGES, LIVES, RUN_LENGTH, RUN_MIX, STUDY_CLASSES, TIERS, advance, answer, badgesEarned, buildRun, isOver, multiplier,
  newRunId, parsePack, pointsFor, startState, type StudyQuestion,
} from '../src/lib/study'

const pack = JSON.parse(readFileSync(new URL('../public/units/m3-english-t2-midterm-practice.json', import.meta.url), 'utf8'))
const pool = parsePack(pack)

/** a seedable random for repeatable tests */
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

describe('study rules', () => {
  it('reads the whole Term 2 pack: 100 questions, 25 per tier', () => {
    expect(pool).toHaveLength(100)
    for (const t of TIERS) expect(pool.filter((q) => q.tier === t)).toHaveLength(25)
    expect(pool.every((q) => q.choices.length === 4 && q.why)).toBe(true)
  })

  it('the class links map to the roster classes', () => {
    expect(STUDY_CLASSES).toEqual({ M32: 'M.3/2', M33: 'M.3/3' })
  })

  it('a run has 10 questions, easy first and impossible last, no repeats', () => {
    const { run } = buildRun(pool, [], seeded(1))
    expect(run).toHaveLength(RUN_LENGTH)
    expect(run.map((q) => q.tier)).toEqual(TIERS.flatMap((t) => Array(RUN_MIX[t]).fill(t)))
    expect(new Set(run.map((q) => q.id)).size).toBe(RUN_LENGTH)
  })

  it('every question is asked before any repeats', () => {
    let seen: number[] = []
    const asked: number[] = []
    // 25 easy questions / 3 per run: 8 runs use 24 of them, no repeats
    for (let i = 0; i < 8; i++) {
      const r = buildRun(pool, seen, seeded(i + 5))
      r.run.filter((q) => q.tier === 'easy').forEach((q) => asked.push(q.id))
      seen = r.seen
    }
    expect(new Set(asked).size).toBe(asked.length)
    // the ninth run has only one fresh easy question left; it must still give 3 different ones
    const ninth = buildRun(pool, seen, seeded(99))
    const easy = ninth.run.filter((q) => q.tier === 'easy')
    expect(easy).toHaveLength(3)
    expect(new Set(easy.map((q) => q.id)).size).toBe(3)
  })

  it('streak bonus grows by 10% and stops at x2', () => {
    expect(multiplier(0)).toBe(1)
    expect(multiplier(5)).toBeCloseTo(1.5)
    expect(multiplier(30)).toBe(2)
    expect(pointsFor('easy', 0)).toBe(10)
    expect(pointsFor('impossible', 10)).toBe(80)
  })

  it('the best possible run stays under the Sheet cap of 500 and 80 per answer', () => {
    const { run } = buildRun(pool, [], seeded(3))
    let st = startState()
    for (const q of run) st = advance(answer(st, q, q.answer).state)
    expect(st.score).toBeLessThanOrEqual(460)
    expect(st.correct).toBe(10)
    expect(Math.max(...TIERS.map((t) => pointsFor(t, 20)))).toBeLessThanOrEqual(80)
  })

  it('a wrong answer costs a life and ends the streak; three lives end the run', () => {
    const q: StudyQuestion = { id: 0, q: '?', choices: ['a', 'b', 'c', 'd'], answer: 1, tier: 'easy', why: '' }
    let st = answer(startState(), q, 1).state
    expect(st).toMatchObject({ streak: 1, score: 10, lives: LIVES })
    st = answer(st, q, 0).state
    expect(st).toMatchObject({ streak: 0, lives: LIVES - 1, bestStreak: 1, score: 10 })
    st = answer(answer(st, q, 0).state, q, 3).state
    expect(st.lives).toBe(0)
    expect(isOver(st, RUN_LENGTH)).toBe(true)
  })

  it('badges', () => {
    const { run } = buildRun(pool, [], seeded(7))
    let st = startState()
    for (const q of run) st = advance(answer(st, q, q.answer).state)
    expect(badgesEarned(st, 1).sort()).toEqual(['all-tiers', 'first-run', 'perfect', 'streak-10', 'streak-5'])
    expect(badgesEarned(st, 5)).toContain('runs-5')
    expect(badgesEarned(startState(), 1)).toEqual(['first-run'])
    expect(BADGES.map((b) => b.id)).toEqual(['first-run', 'streak-5', 'streak-10', 'perfect', 'all-tiers', 'runs-5'])
  })

  it('run ids are 6 to 40 letters and digits, and differ', () => {
    const a = newRunId()
    expect(a).toMatch(/^[a-z0-9]{6,40}$/)
    expect(newRunId(seeded(1), 1)).not.toBe(newRunId(seeded(2), 1))
  })
})

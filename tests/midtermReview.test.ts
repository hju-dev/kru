import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { loadSets } from '../src/lib/sets'

// Battle of Wits "Midterm Review" (Henry, Dec 16): a graph round and two review rounds.
const read = (path: string) => readFileSync(path, 'utf8')
type Q = { q: string; choices?: string[]; answer: number | string; why: string; quote?: string }
const mid = JSON.parse(read('public/games/quiz-battle/midterm.json'))['M.3'] as { graph: number; swap: Record<string, Q>; rounds: { questions: Q[] }[]; final: Q[] }

describe('Midterm Review', () => {
  it('has two review rounds of 5 questions after the graph round, each with an answer and a reason', () => {
    expect(mid.rounds).toHaveLength(2)
    for (const r of mid.rounds) expect(r.questions).toHaveLength(5)
    for (const q of [...mid.rounds.flatMap((r) => r.questions), ...Object.values(mid.swap)]) expect(q.why.length).toBeGreaterThan(5)
  })

  it('does not repeat the exam itself (the site is public)', () => {
    const text = JSON.stringify(mid)
    for (const exam of ['Rivertown', 'guilty for murder', 'police have arrested', 'sentenced to death by a court in 1968', 'fell slow', 'Norland', 'last execution in 2018']) expect(text).not.toContain(exam)
  })

  it('is listed first for M.3 in Battle of Wits, and not for other levels', async () => {
    const real = globalThis.fetch
    globalThis.fetch = (async (url: string) => new Response(read(`public${url}`))) as typeof fetch
    try {
      const sets = (await loadSets('quiz-battle', 'M.3', 'M.3/1', []))!
      expect(sets[0]).toMatchObject({ key: 'midterm', label: 'Midterm Review', sub: '3 rounds, 15 questions' })
      expect((await loadSets('quiz-battle', 'M.2', 'M.2/1', []))!.map((s) => s.key)).not.toContain('midterm')
    } finally {
      globalThis.fetch = real
    }
  })
})

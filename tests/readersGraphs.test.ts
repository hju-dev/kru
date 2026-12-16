import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { describe, expect, it } from 'vitest'
import { loadSets } from '../src/lib/sets'
import { SECTIONS } from '../src/lib/games'

// Battle of Readers graph rounds (Henry, Dec 16): a graph on screen, one question at a time.
const read = (path: string) => readFileSync(path, 'utf8')
type Q = { q: string; choices?: string[]; answer: number | string; why: string; chart?: { type: string; title: string; source: string } }
const data = JSON.parse(read('public/games/battle-of-readers/graphs.json'))['M.3'] as {
  rounds: { chart: NonNullable<Q['chart']>; questions: Q[] }[]
  final: (Q & { chart: NonNullable<Q['chart']> })[]
}
const win: { KruGraph?: (c: unknown) => string } = {}
vm.runInNewContext(read('public/games/battle-of-readers/graphs.js'), { window: win, Math })

describe('Battle of Readers graphs', () => {
  it('has a round of 5 questions for every graph, 30 in all', () => {
    expect(data.rounds).toHaveLength(6)
    for (const r of data.rounds) expect(r.questions).toHaveLength(5)
  })

  it('draws every graph with a title, a source and nothing missing', () => {
    for (const { chart } of [...data.rounds, ...data.final]) {
      const out = win.KruGraph!(chart)
      expect(out).toContain('<svg')
      expect(out).not.toMatch(/NaN|undefined|\[object/)
      expect(chart.source).toMatch(/^Source: /)
    }
  })

  it('gives every question an answer and a reason, with the right letter spread out', () => {
    const all = data.rounds.flatMap((r) => r.questions)
    for (const q of all) {
      expect(q.why.length).toBeGreaterThan(5)
      if (q.choices) expect(q.choices[q.answer as number]).toBeTruthy()
    }
    expect(new Set(all.filter((q) => q.choices).map((q) => q.answer)).size).toBeGreaterThanOrEqual(3)
  })

  it('is offered on the Sets screen for M.3 only', async () => {
    const real = globalThis.fetch
    globalThis.fetch = (async (url: string) => new Response(read(`public${url}`))) as typeof fetch
    try {
      expect((await loadSets('battle-of-readers', 'M.3', 'M.3/1', []))![0].key).toBe('graphs')
      expect((await loadSets('battle-of-readers', 'M.2', 'M.2/1', []))!.map((s) => s.key)).not.toContain('graphs')
    } finally {
      globalThis.fetch = real
    }
  })

  it('calls the first section Games', () => {
    expect(SECTIONS.find((s) => s.id === 'quizzes')!.title).toBe('Games')
  })
})

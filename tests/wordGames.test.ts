import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { describe, expect, it } from 'vitest'
import { findGame } from '../src/lib/games'

const read = (p: string) => readFileSync(new URL(`../public/games/${p}`, import.meta.url), 'utf8')
type Entry = { w: string; f: string[] }
type Item = { w: string; r: 'ok' | 'skip' | 'foul' }
const ctx: Record<string, unknown> = {}
vm.runInNewContext(read('shared/kru-words.js'), ctx)
const K = ctx.KruWords as {
  points(items: Item[]): number
  total(turns: { holder: unknown; items: Item[] }[], holder: unknown): number
  nextResult(kind: string, r: string): string
  pick(bank: Entry[], had: (w: string) => boolean, forget: (words: string[]) => void, seen: string[]): { entry: Entry; restarted: boolean } | null
}
const bank = JSON.parse(read('shared/word-bank.json')) as Record<string, Entry[]>

describe('Forehead and Off Limits rules', () => {
  it('adds 1 for correct, takes 1 for a forbidden word, and totals by holder', () => {
    const items: Item[] = [{ w: 'a', r: 'ok' }, { w: 'b', r: 'foul' }, { w: 'c', r: 'skip' }, { w: 'd', r: 'ok' }]
    expect(K.points(items)).toBe(1)
    expect(K.total([{ holder: 0, items }, { holder: 1, items: [] }, { holder: 0, items }], 0)).toBe(2)
  })
  it('cycles a mark on the recap', () => {
    expect(K.nextResult('forehead', 'skip')).toBe('ok')
    expect(K.nextResult('offlimits', 'ok')).toBe('foul')
  })
  it('gives only unused words, then starts the list again without repeating this turn', () => {
    const list = [{ w: 'a', f: [] }, { w: 'b', f: [] }]
    let used = ['a']
    const forget = () => { used = [] }
    expect(K.pick(list, (w) => used.includes(w), forget, [])).toMatchObject({ entry: { w: 'b' }, restarted: false })
    used = ['a', 'b']
    expect(K.pick(list, (w) => used.includes(w), forget, ['b'])).toMatchObject({ entry: { w: 'a' }, restarted: true })
  })
})

describe('the word bank', () => {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '')
  it('has at least 120 words per level, each once, with 3 different forbidden words that do not give it away', () => {
    const all = ['M.1', 'M.2', 'M.3'].flatMap((l) => {
      expect(bank[l].length, l).toBeGreaterThanOrEqual(120)
      for (const { w, f } of bank[l]) {
        expect(new Set(f.map(norm)).size, w).toBe(3)
        for (const x of f) expect(norm(x).includes(norm(w)) || norm(w).includes(norm(x)), `${w} / ${x}`).toBe(false)
      }
      return bank[l].map((e) => e.w)
    })
    expect(new Set(all).size).toBe(all.length)
  })
  it('uses American English', () => {
    expect(JSON.stringify(bank)).not.toMatch(/colour|favourite|holiday\b.*cinema|\bmum\b|\blorry\b|\bfootball pitch\b/i)
  })
  it('is shared by both games, in class and 1-on-1', () => {
    for (const slug of ['forehead', 'off-limits']) {
      expect(findGame(slug)).toMatchObject({ duel: true, keepAs: 'word-bank', noTeacher: true, levels: ['M.1', 'M.2', 'M.3'] })
    }
  })
})

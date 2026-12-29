import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

type Item = { type: 'tile'; relic: number; n: number } | { type: 'coins'; n: number } | { type: 'power'; kind: string }
interface Api {
  RELICS: { id: string; name: string; color: string; symbol: string }[]
  POWERS: string[]
  rng(seed: number): () => number
  deal(teams: number, random: () => number): Item[][]
  draw(chests: Item[][], team: number): { item: Item | null; chests: Item[][] }
}
const mod = { exports: {} as unknown as Api }
new Function('module', readFileSync(new URL('../public/games/relic-raiders/logic.js', import.meta.url), 'utf8'))(mod)
const R = mod.exports

const GAMES = 500
const tiles = (chest: Item[]) => chest.filter((i) => i.type === 'tile')

describe.each([3, 4, 5])('Relic Raiders chests, %i teams', (n) => {
  const games = Array.from({ length: GAMES }, (_, seed) => R.deal(n, R.rng(seed)))

  it('no chest can complete its own relic: 3 own tiles, 1 from each of the next two teams', () => {
    for (const chests of games) {
      chests.forEach((chest, i) => {
        const from = tiles(chest).map((t) => (t.relic - i + n) % n)
        expect(from.sort()).toEqual([0, 0, 0, 1, 2])
      })
    }
  })

  it('all 5 tiles of every relic exist exactly once', () => {
    const all = Array.from({ length: n }, (_, o) => [1, 2, 3, 4, 5].map((x) => `${o}:${x}`)).flat().sort()
    for (const chests of games) {
      expect(chests.flatMap(tiles).map((t) => `${t.relic}:${t.n}`).sort()).toEqual(all)
    }
  })

  it('every chest has 8 items: 5 tiles, one 3-coin card and 2 power-ups', () => {
    for (const chests of games) {
      expect(chests).toHaveLength(n)
      for (const chest of chests) {
        expect(chest).toHaveLength(8)
        expect(tiles(chest)).toHaveLength(5)
        expect(chest.filter((i) => i.type === 'coins')).toEqual([{ type: 'coins', n: 3 }])
        expect(chest.filter((i) => i.type === 'power')).toHaveLength(2)
      }
    }
  })

  it('power-ups are spread evenly over the four kinds', () => {
    for (const chests of games) {
      const kinds = chests.flat().flatMap((i) => (i.type === 'power' ? [i.kind] : []))
      const counts = R.POWERS.map((p) => kinds.filter((k) => k === p).length)
      expect(counts.reduce((a, b) => a + b)).toBe(n * 2)
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1)
    }
  })

  it('which numbers are given away changes between games, and draw order too', () => {
    const given = new Set(games.map((chests) => chests.flatMap((c, i) => tiles(c).filter((t) => t.relic !== i && t.relic === 0).map((t) => t.n)).sort().join()))
    expect(given.size).toBe(10) // every possible pair out of 5 turns up
    expect(new Set(games.map((chests) => chests[0][0].type))).toEqual(new Set(['tile', 'coins', 'power']))
  })

  it('a chest empties one item at a time without changing the earlier list', () => {
    const start = games[0]
    const before = JSON.stringify(start)
    let chests = start
    const out: Item[] = []
    for (let k = 0; k < 8; k++) {
      const r = R.draw(chests, 1)
      out.push(r.item!)
      chests = r.chests
    }
    expect(out).toEqual(start[1])
    expect(chests[1]).toEqual([])
    expect(R.draw(chests, 1).item).toBeNull()
    expect(JSON.stringify(start)).toBe(before)
    // undo = go back to the earlier list: the same item comes out again
    expect(R.draw(start, 1).item).toEqual(out[0])
  })
})

describe('Relic Raiders setup', () => {
  it('refuses 2 or 6 teams', () => {
    for (const n of [0, 2, 6, 3.5]) expect(() => R.deal(n, R.rng(1))).toThrow()
  })

  it('has five relics, each with its own color and symbol', () => {
    expect(R.RELICS.map((r) => r.name)).toEqual(['Sun', 'Serpent', 'Moon', 'Eagle', 'Star'])
    expect(new Set(R.RELICS.map((r) => r.color)).size).toBe(5)
    expect(new Set(R.RELICS.map((r) => r.symbol)).size).toBe(5)
  })
})

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import registry from '../games.json'

/** The app's screens show each game's character from public/art (Henry, Dec 29). */
describe('app art', () => {
  const games = ('games' in registry ? registry.games : registry) as { slug: string; status: string }[]
  const dir = join(__dirname, '..', 'public', 'art')

  it('has a picture for every ready game, plus the Favorites star', () => {
    const missing = [...games.filter((g) => g.status === 'ready').map((g) => g.slug), 'favorites'].filter((s) => !existsSync(join(dir, `${s}.svg`)))
    expect(missing).toEqual([])
  })

  it('keeps each picture self-contained', () => {
    for (const g of games.filter((g) => g.status === 'ready')) {
      const svg = readFileSync(join(dir, `${g.slug}.svg`), 'utf8')
      expect(svg, g.slug).toContain('xmlns="http://www.w3.org/2000/svg"')
      expect(svg, g.slug).not.toMatch(/<script|href="http|var\(--/)
    }
  })
})

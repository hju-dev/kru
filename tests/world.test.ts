import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import registry from '../games.json'
import { screenWorld, WORLDS } from '../src/lib/worlds'

/** The 3D look (Henry, Dec 31): every game and screen stands in a world rendered in Blender. */
const root = join(__dirname, '..')
const games = ('games' in registry ? registry.games : registry) as { slug: string; status: string; file: string }[]
const ready = games.filter((g) => g.status === 'ready')
const source = readFileSync(join(root, 'public/games/shared/kru-world.js'), 'utf8')

/** The list inside the games' plain script, read the way a CommonJS loader would. */
function pageWorlds(): Record<string, string> {
  const module = { exports: {} as { WORLDS: Record<string, string> } }
  new Function('module', 'window', source)(module, {})
  return module.exports.WORLDS
}

describe('worlds', () => {
  it('gives the app and the game pages the same world for every game', () => {
    expect(pageWorlds()).toEqual(WORLDS)
  })

  it('has a world for every ready game, with its picture', () => {
    expect(ready.filter((g) => !WORLDS[g.slug]).map((g) => g.slug)).toEqual([])
    const missing = [...new Set([...Object.values(WORLDS), 'cosmos'])].filter((w) => !existsSync(join(root, 'public/world', `${w}.webp`)))
    expect(missing).toEqual([])
  })

  it('is loaded by every game page', () => {
    const without = ready.filter((g) => {
      const html = readFileSync(join(root, g.file), 'utf8')
      return !html.includes('/games/shared/kru-world.js') || !html.includes('/games/shared/kru-world.css')
    })
    expect(without.map((g) => g.slug)).toEqual([])
  })

  it('picks the world from the screen', () => {
    expect(screenWorld('/')).toBe('cosmos')
    expect(screenWorld('/class/quiz-island')).toBe('island')
    expect(screenWorld('/library/speaking')).toBe('stage')
    expect(screenWorld('/admin/rosters')).toBe('cosmos')
  })

})

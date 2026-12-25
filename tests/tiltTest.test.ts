import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { describe, expect, it } from 'vitest'

const ctx: Record<string, unknown> = {}
vm.runInNewContext(readFileSync(new URL('../public/games/tilt-test/logic.js', import.meta.url), 'utf8'), ctx)
const T = ctx.KruTilt as { detector(): (z: number) => 'down' | 'up' | null }

describe('tilt detection', () => {
  const run = (zs: number[]) => {
    const read = T.detector()
    return zs.map(read).filter(Boolean)
  }
  it('counts a tilt once, and only again after the phone is upright', () => {
    expect(run([0, 8, 9.8, 5, 9, 1, -9])).toEqual(['down', 'up'])
  })
  it('ignores a phone picked up off a table and small wobbles', () => {
    expect(run([-9.8, -6, 0, 3, -5, 6])).toEqual([])
  })
})

import { readFileSync } from 'node:fs'
import { createContext, runInContext } from 'node:vm'
import { describe, expect, it } from 'vitest'

type Rides = {
  count: number
  pool: unknown[]
  CHOICES: unknown[]
  palette: string[]
  vehicle: (i: number, color: string) => string
  upgrade: (rides: Record<string, number>, colors: Record<string, string>) => void
}
function rides() {
  const ctx = createContext({ window: {} })
  runInContext(readFileSync('public/games/christmas-race-board/xmas-rides.js', 'utf8'), ctx)
  return (ctx.window as { KruRacing: Rides }).KruRacing
}

describe('North Pole rides', () => {
  const r = rides()
  it('ten rides in one pool, one colour each, so up to nine teams all have one to change to', () => {
    expect([r.count, r.pool.length, r.CHOICES.length]).toEqual([10, 10, 1])
    expect(new Set(r.palette).size).toBe(10)
  })
  it('every drawing wears the team colour and has moving parts', () => {
    for (let i = 0; i < r.count; i++) {
      const svg = r.vehicle(i, '#123456')
      expect(svg).toContain('#123456')
      expect(svg).toContain('class="xr-')
      expect(svg).not.toMatch(/NaN|undefined/)
    }
  })
  it('the snowman has one ski and two bright green poles', () => {
    expect(r.vehicle(2, '#123456').match(/stroke="#39ff14" stroke-width="3.5"/g)).toHaveLength(2)
  })
  it('a game saved with ten rides keeps every team colour and gets a ride that exists', () => {
    const saved: Record<string, number> = { a: 0, b: 9, c: 7, d: 3 }, colors: Record<string, string> = { d: '#000000' }
    const old = { a: r.palette[0], b: r.palette[9], c: r.palette[7], d: '#000000' }
    r.upgrade(saved, colors)
    expect(saved).toEqual({ a: 0, b: 1, c: 3, d: 2 })
    expect(colors).toEqual(old)
  })
})

import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'

// RedPoint initiatives (Henry, Dec 29): the numbers of the six play styles.
type Team = { init: string; streak?: number; revived?: boolean; ascended?: boolean }
type Init = {
  LIST: { id: string; name: string; tags: string[]; good: string[]; bad: string[] }[]
  hp(t: Team): number
  gold(t: Team, late: boolean, normal: number): number
  riskGold(t: Team, normal: number): number
  damage(t: Team): number
  price(t: Team): number
  heal(t: Team): number
  redirect(bombs: number): number
  copies(t: Team, cls: string): number
  canRevive(t: Team): boolean
}
const window = {} as { FtInit: Init }
runInNewContext(readFileSync(new URL('../public/games/fortress/initiatives.js', import.meta.url), 'utf8'), { window })
const I = window.FtInit
const team = (init: string, more: Partial<Team> = {}): Team => ({ init, ...more })

describe('RedPoint initiatives', () => {
  it('six of them, with Henry’s tags, strengths and drawbacks apart', () => {
    expect(I.LIST.map((x) => `${x.name}: ${x.tags.join(' - ')}`)).toEqual([
      'Achelous: Soloist Tank - DPS', 'Jadiel: HiSkill - DPS', 'Hylda: Nuker', 'Chryesis: Economist Support',
      'Hestia: Defensive Support - Nuker', 'Sushi: HiSkill - Soloist Nuker',
    ])
    for (const x of I.LIST) expect(x.good.length && x.bad.length, x.id).toBeTruthy()
  })
  it('HP: Patriot 1.3x, Tyrant 2x, Vanguard 0.8x and 1.2x in its last form', () => {
    expect([I.hp(team('')), I.hp(team('patriot')), I.hp(team('tyrant')), I.hp(team('vanguard')), I.hp(team('vanguard', { ascended: true }))])
      .toEqual([1, 1.3, 2, 0.8, 1.2])
  })
  it('gold: an initiative’s number replaces the normal 4.5x / 7.5x', () => {
    expect([0, 1, 2, 3].map((streak) => I.gold(team('officer', { streak }), true, 7.5))).toEqual([4, 6.5, 9, 9])
    expect([I.gold(team('inquisitor'), false, 4.5), I.gold(team('inquisitor'), true, 7.5)]).toEqual([5, 8])
    expect([I.gold(team('tyrant'), false, 4.5), I.gold(team('tyrant'), true, 7.5)]).toEqual([5, 12])
    expect(I.gold(team('patriot'), true, 7.5)).toBe(7.5)
    expect([I.riskGold(team('tyrant'), 5), I.riskGold(team('officer'), 5)]).toEqual([1, 5])
  })
  it('damage, prices, healing, the Vanguard’s share and revive, the Patriot’s copy', () => {
    expect([I.damage(team('brigadier')), I.damage(team('inquisitor')), I.damage(team('vanguard', { ascended: true }))]).toEqual([1.35, 0.8, 1.5])
    expect([I.price(team('brigadier')), I.price(team(''))]).toEqual([1.35, 1])
    expect([I.heal(team('vanguard')), I.heal(team('vanguard', { ascended: true }))]).toEqual([1.5, 1])
    expect([0, 2, 5, 9].map((n) => I.redirect(n))).toEqual([0, 0.08, 0.2, 0.2])
    expect([I.copies(team('patriot'), 'LQ'), I.copies(team('patriot'), 'Q'), I.copies(team('patriot'), 'HQ'), I.copies(team(''), 'LQ')]).toEqual([2, 2, 1, 1])
    expect([I.canRevive(team('vanguard')), I.canRevive(team('vanguard', { revived: true })), I.canRevive(team('vanguard', { ascended: true }))]).toEqual([true, false, false])
  })
})

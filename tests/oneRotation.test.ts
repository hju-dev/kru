import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Dec 18 (Henry): "I need all players on a team to go once before they get repeated." North Pole and Quiz Grand Prix
// pick students in three places (turn pop-up, Santa, Mini Games); all three use one rotation that outlives the game.
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
type Went = Record<string, number>
type Picker = { rotate: (went: Went, ids: string[], avoid?: string | null, random?: () => number) => string; took: (went: Went, id: string, at?: number) => void }
const win: { KruPicker?: Picker } = {}
new Function('window', read('public/games/shared/kru-picker.js'))(win)
const P = win.KruPicker!
const team = ['a', 'b', 'c', 'd', 'e']

describe('one rotation per team', () => {
  it('nobody goes twice until the whole team has gone, many rounds over', () => {
    const went: Went = {}
    let at = 1, last = ''
    for (let round = 0; round < 50; round++) {
      const seen = new Set<string>()
      for (let i = 0; i < team.length; i++) {
        const id = P.rotate(went, team)
        expect(seen.has(id)).toBe(false)
        if (i === 0) expect(id).not.toBe(last) // no back-to-back where one round ends and the next begins
        seen.add(id)
        last = id
        P.took(went, id, at++)
      }
    }
  })
  it('it survives being saved and loaded (a new game, a later lesson), and teams do not disturb each other', () => {
    let went: Went = {}
    const seen: string[] = []
    for (let i = 0; i < 5; i++) {
      went = JSON.parse(JSON.stringify(went)) as Went
      const id = P.rotate(went, team)
      seen.push(id)
      P.took(went, id, i + 1)
      P.took(went, P.rotate(went, ['x', 'y']), i + 100)
    }
    expect(new Set(seen).size).toBe(5)
  })
  it('reshuffled teams: those who have not gone come first', () => {
    const went: Went = { a: 1, b: 2 }
    expect(['c', 'd']).toContain(P.rotate(went, ['a', 'b', 'c', 'd']))
  })
  it('looking at a name does not use it up; a swap gives someone else who is still waiting', () => {
    const went: Went = { a: 1, b: 2, c: 3 }
    const first = P.rotate(went, team)
    const other = P.rotate(went, team, first)
    expect([first, other].sort()).toEqual(['d', 'e'])
    expect(Object.keys(went)).toEqual(['a', 'b', 'c'])
    expect(P.rotate({ a: 1, b: 2, c: 3, d: 4 }, team, 'e')).toBe('e') // the last one waiting stays
  })
  it('questions and Santa challenges go through it, and it stays on the phone for the class', () => {
    const js = read('public/games/race-board/app.js')
    expect(js).not.toContain('picker: { pick: nextStudent') // Dec 22 (Henry): Mini Games rotate on their own, apart from who answers
    expect(js.match(/pick: function \(avoid\) \{ return nextStudent\(t, avoid\); \}, went: studentWent,/g)).toHaveLength(2)
    expect(js).toContain('KEEP = Object.assign({}, session.keep);')
    expect(js).not.toMatch(/mpicked|xpick|saveKeep\(\{/)
    expect(read('public/games/christmas-race-board/xmas-stage.js')).toContain('if (chosen && o.went) o.went(chosen);')
  })
})

describe('Mini Games use the same rotation', () => {
  it('picks through the game, and marks only the students who play', () => {
    const w: Record<string, unknown> = {}
    new Function('window', read('public/games/shared/kru-mini.js'))(w)
    const Mini = w.KruMini as {
      register: (g: object) => void
      fix: (s: object, d: object) => Store
      act: (req: object, action: string, value?: string) => boolean
    }
    interface Store { active: { game: string; step: string; order: string[]; who: Record<string, string> } | null }
    Mini.register({ id: 't', name: 't', setup: () => null, rules: () => [], act: () => {}, view: () => ({}) })
    const members = (t: string) => team.map((n) => ({ key: t + n, nick: n }))
    const went: Went = {}
    const req = {
      teams: [{ id: '1', members: members('1') }],
      store: Mini.fix({}, {}),
      picker: {
        pick: (t: { members: { key: string }[] }, avoid?: string) => {
          const id = P.rotate(went, t.members.map((m) => m.key), avoid)
          return t.members.find((m) => m.key === id)
        },
        went: (m: { key: string }) => P.took(went, m.key),
      },
    }
    const seen: string[] = []
    for (let i = 0; i < team.length; i++) {
      req.store.active = { game: 't', step: 'pick', order: ['1'], who: {} }
      Mini.act(req, 'players')
      Mini.act(req, 'repick', '1')
      expect(Object.keys(went)).toHaveLength(i) // only shown so far
      Mini.act(req, 'rules')
      Mini.act(req, 'go')
      seen.push(req.store.active!.who['1'])
      expect(Object.keys(went)).toHaveLength(i + 1)
    }
    expect(new Set(seen).size).toBe(team.length)
  })
})

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import games from '../games.json'

// Let Me Explain Workshop (Henry, Dec 1). Placeholder names only: real groups and weaknesses are pasted on Henry's phone.
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
type Student = { key: string; no: number; nick: string }
interface Api {
  SKILLS: string[]
  parseGroups(text: string, s: Student[]): { groups: string[][]; unknown: string[]; missing: string[] }
  parseWeak(text: string, s: Student[]): { weak: Record<string, string[]>; unknown: string[] }
  order(g: string[], weak: Record<string, string[]>, skill: string): string[]
  lane(n: number): string
  turnAt(plan: { talk: number; fb: number }[], secs: number): { turn: number; part: string; left: number }
  PLANS: Record<string, Record<string, { talk: number; fb: number }[]>>
}
const mod = { exports: {} as unknown as Api }
new Function('module', read('public/games/let-me-explain/lesson.js'))(mod)
const L = mod.exports

// S1..S12, plus two students who share the nickname "S20" (numbers 20 and 21), and one with a two-word nickname
const roster: Student[] = [
  ...Array.from({ length: 12 }, (_, i) => ({ key: `${i + 1}:S${i + 1}`, no: i + 1, nick: `S${i + 1}` })),
  { key: '20:Student', no: 20, nick: 'Student' },
  { key: '21:Student', no: 21, nick: 'Student' },
  { key: '22:S Twenty-Two', no: 22, nick: 'S Twenty-Two' },
]

describe('Let Me Explain: reading the pasted groups', () => {
  it('both of Henry’s formats: tabs or spaces, a "(4)" size, (weakness) notes, headers and blank lines skipped', () => {
    const text = ['Trios - 3/2', '', 'Group', 'Members (primary weakness)', 'Trio\tMembers (primary weakness)',
      '1\tS1 (Voice), S2 (Gestures), S3 (Eye Contact)',
      '2 (4) S4 (Voice), S5 (Body), S6 (Gestures), S7 (Anxiety)',
      '3 Student 20 (Voice), Student 21 (Body), s twenty-two (Eye Contact)',
      '4 S8 (Voice), S99 (Body), S9 (Anxiety)'].join('\n')
    const r = L.parseGroups(text, roster)
    expect(r.groups).toEqual([['1:S1', '2:S2', '3:S3'], ['4:S4', '5:S5', '6:S6', '7:S7'], ['20:Student', '21:Student', '22:S Twenty-Two'], ['8:S8', '9:S9']])
    expect(r.unknown).toEqual(['S99'])
    expect(r.missing).toEqual(['10:S10', '11:S11', '12:S12'])
  })
})

describe('Let Me Explain: reading the pasted weaknesses', () => {
  it('the first two different skills on the line; ties and "all 80%" lines; Body = Posture; one skill only is fine', () => {
    const text = ['3/2 Weakness Scores', 'Student\tWeakest\t2nd weakest',
      'S1\tGestures 20%\tEye Contact 40%',
      'S2\tVoice 80%\tBody 90% (tie with Anxiety 90%)',
      'S3\tVoice, Body, Anxiety and Eye Contact all 80% (four-way tie)\t',
      'S4\tBody 80%\tNo other weakness (everything else is 100%)',
      'S5 Eye Contact 60% Voice 80% (tied with Body and Gestures 80%)',
      'Student 21\tAnxiety 80%\tVoice, Body and Eye Contact 90% (three-way tie)',
      'Nobody\tVoice 40%\tBody 60%'].join('\n')
    const r = L.parseWeak(text, roster)
    expect(r.weak).toEqual({
      '1:S1': ['gestures', 'eye'], '2:S2': ['voice', 'posture'], '3:S3': ['voice', 'posture'],
      '4:S4': ['posture'], '5:S5': ['eye', 'voice'], '21:Student': ['anxiety', 'voice'],
    })
    expect(r.unknown).toEqual(['Nobody'])
  })
})

describe('Let Me Explain: rounds', () => {
  it('focus students for the round speak first; the others keep the group order', () => {
    const weak = { a: ['voice', 'eye'], b: ['posture'], c: ['eye', 'anxiety'] }
    expect(L.order(['a', 'b', 'c'], weak, 'eye')).toEqual(['a', 'c', 'b'])
    expect(L.order(['a', 'b', 'c'], weak, 'posture')).toEqual(['b', 'a', 'c'])
    expect(L.order(['a', 'b', 'c'], weak, 'gestures')).toEqual(['a', 'b', 'c'])
  })
  it('groups of 2-3 use 3 x (60 + 20), groups of 4 use 4 x (45 + 15): both fill the same 4:00', () => {
    expect(L.lane(2)).toBe('trio'); expect(L.lane(3)).toBe('trio'); expect(L.lane(4)).toBe('quad')
    const sum = (p: { talk: number; fb: number }[]) => p.reduce((n, x) => n + x.talk + x.fb, 0)
    expect(sum(L.PLANS.round.trio)).toBe(240); expect(sum(L.PLANS.round.quad)).toBe(240)
    expect(L.turnAt(L.PLANS.round.trio, 0)).toEqual({ turn: 0, part: 'talk', left: 60 })
    expect(L.turnAt(L.PLANS.round.trio, 70)).toEqual({ turn: 0, part: 'fb', left: 10 })
    expect(L.turnAt(L.PLANS.round.trio, 100)).toEqual({ turn: 1, part: 'talk', left: 40 })
    expect(L.turnAt(L.PLANS.round.quad, 100)).toEqual({ turn: 1, part: 'talk', left: 5 })
    expect(L.turnAt(L.PLANS.round.trio, 240).part).toBe('done')
    expect(sum(L.PLANS.replay.trio)).toBeLessThanOrEqual(420); expect(sum(L.PLANS.replay.quad)).toBe(420)
  })
})

describe('Let Me Explain: the tool', () => {
  const app = read('public/games/let-me-explain/app.js')
  const c = JSON.parse(read('public/games/let-me-explain/content.json'))
  it('is a Speaking class tool with the whole roster and no points', () => {
    const g = (games as Record<string, unknown>[]).find((x) => x.slug === 'let-me-explain')!
    expect(g).toMatchObject({ title: 'Let Me Explain Workshop', section: 'speaking', classTool: true, fullRoster: true, results: 'scored', modes: ['solo'] })
    expect(app).toContain('Kru.finish([])')
    expect(app).not.toContain('Kru.score(')
  })
  it('the 12 screens follow the 50-minute plan: five rounds in order, then the replay and the reflection', () => {
    expect(c.steps.map((s: { id: string }) => s.id)).toEqual(['desks', 'plan', 'warm', 'groups', 'how', 'r1', 'r2', 'r3', 'r4', 'r5', 'replay', 'reflect'])
    expect(c.steps.filter((s: { round?: string }) => s.round).map((s: { round: string }) => s.round)).toEqual(['anxiety', 'posture', 'gestures', 'eye', 'voice'])
    for (const s of c.steps.filter((x: { round?: string }) => x.round)) {
      expect(s.steps.length, s.id).toBe(4); expect(s.check.length, s.id).toBeGreaterThanOrEqual(4); expect(s.icq.length, s.id).toBe(3)
    }
    expect(app).toContain('return [30, 240, 30][S.part];') // Read 0:30, Turns 4:00, Switch 0:30
  })
  it('weaknesses are kept on the phone and NEVER shown on a lesson screen (the TV mirrors the phone)', () => {
    expect(app).toContain('Kru.saveKeep(K)')
    const lesson = app.slice(app.indexOf('// LESSON (mirrored to the TV)'), app.indexOf('function render() {'))
    expect(lesson).not.toMatch(/LABEL|SHORT|\.wk|weak\[/)
    expect(lesson).toContain('L.order(g, K.weak, st.round)') // only used to put focus students first
    expect(JSON.stringify(c)).not.toMatch(/practise|colour|favourite/)
  })
  it('Next / Back only move when tapped; the lesson clock turns amber 2+ minutes behind the plan', () => {
    expect(app).toContain("c.className = 'clock' + (el > end + 120 ? ' late' : '');")
    expect(app).not.toMatch(/go\(1\);\s*\}\s*,\s*\d+/) // no automatic step change
  })
})

describe('Let Me Explain: changes after the first look (Dec 8)', () => {
  const app = read('public/games/let-me-explain/app.js')
  const c = JSON.parse(read('public/games/let-me-explain/content.json'))
  const rounds = c.steps.filter((x: { round?: string }) => x.round)
  it('two coaches, the teacher keeps time, groups of 2 or 3 only', () => {
    expect(c.roles.map((r: string[]) => r[0])).toEqual(['Speaker', 'Coach 1', 'Coach 2'])
    expect(JSON.stringify([c.roles, c.steps])).not.toMatch(/the timer|groups of 4|note cards/i)
    expect(app).not.toContain('groups of 4')
    expect(app).toContain("'<li class=\"brk'")
    expect(app).toContain("' of ' + n + ' · '")
  })
  it('every round has a coach list and a speaker list; round 3 uses no diagram', () => {
    for (const s of rounds) { expect(s.check.length, s.id).toBeGreaterThanOrEqual(4); expect(s.speaker.length, s.id).toBeGreaterThanOrEqual(4); expect(s.short, s.id).toBeTruthy() }
    expect(JSON.stringify([rounds[2].check, rounds[2].speaker])).not.toMatch(/diagram|point/i)
    expect(rounds[2].steps.join(' ')).toContain('at least 3 different gestures')
  })
  it('the warm-up is walked one step at a time', () => {
    expect(app).toContain("function partsOf(st) { return st.round ? 3 : st.id === 'warm' ? WARM.length : 1; }")
  })
})

describe('Let Me Explain: editing a name in Setup', () => {
  it('a pasted list matches the edited name as well as the roster name', () => {
    const edited = roster.map((s) => (s.key === '1:S1' ? { ...s, alias: 'Student One' } : s))
    expect(L.parseGroups('1 Student One, S2', edited).groups).toEqual([['1:S1', '2:S2']])
    expect(L.parseGroups('1 S1, S2', edited).groups).toEqual([['1:S1', '2:S2']])
  })
  it('is kept with the class on the phone and never changes the roster', () => {
    const app = read('public/games/let-me-explain/app.js')
    expect(app).toContain("['name', '✎ Name']")
    expect(app).toContain('if (K && K.names && K.names[k]) return K.names[k];')
    expect(app).not.toContain('Kru.saveTeams')
  })
})

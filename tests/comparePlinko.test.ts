import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import games from '../games.json'

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const json = <T>(p: string) => JSON.parse(read(`public/games/compare-plinko/${p}`)) as T

const mod = { exports: {} as any } // eslint-disable-line @typescript-eslint/no-explicit-any
new Function('module', read('public/games/compare-plinko/logic.js'))(mod)
const P = mod.exports

const config = json<any>('plinko_config.json') // eslint-disable-line @typescript-eslint/no-explicit-any
const content = json<any>('plinko_content.json') // eslint-disable-line @typescript-eslint/no-explicit-any
const schema = json<object>('plinko_content.schema.json')
const rules = P.rulesFrom(config)

const OPTS = { subjectMode: 'mixed', types: [] as string[], unit7: false, wheel: 'all', minutes: 0 }
const member = (n: number) => ({ key: `|${n}|s${n}`, no: n, nick: `S${n}` })
const teams = () => [
  { name: 'Team 1', no: '1', members: [1, 2, 3].map(member) },
  { name: 'Team 2', no: '2', members: [4, 5].map(member) },
]
/** a seeded stand-in for Math.random */
const rand = (seed = 7) => { let n = 0; return () => P.seeded(seed, n++) as number }
const newGame = (opts = OPTS) => { const S = P.fresh(123, { ...opts }); S.phase = 'ready'; return S }
let ids = 0
const info = () => ({ id: `r${++ids}`, date: '2026-12-14', session_id: 'x', class: 'M.1/1', team: 'Team 1', student: 'S1', subject_1: 'a cat', subject_2: 'a dog', adjective: 'big', adjective_type: 'double' })
/** grade and save the row, the way the game does */
function tap(S: any, n: number, rows: any[]) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const row = P.grade(S, n, rules, rows, info())
  return row ? P.upsert(rows, row) : rows
}

describe('content and config', () => {
  it('the content validates against the schema, and every adjective has a category with 2+ subjects', () => {
    expect(P.checkContent(content, schema)).toEqual([])
    expect(content.adjectives).toHaveLength(53)
    expect(content.subjects).toHaveLength(49)
  })
  it('the checker reports what is wrong', () => {
    const bad = { adjectives: [{ id: 'x', word: 'w', comparative: 'c', type: 'odd', applies: [] }], subjects: [{ id: 's', text: 't' }] }
    const problems = P.validate(bad, schema).join('\n')
    for (const part of ['retryHint', '"odd"', 'at least 1', '"category"']) expect(problems).toContain(part)
    const lonely = { adjectives: [{ id: 'x', word: 'w', comparative: 'c', type: 'e', applies: ['people'], retryHint: 'h' }], subjects: [] }
    expect(P.checkContent(lonely, schema)).toEqual(['x: no category with two subjects'])
  })
  it('the numbers come from the config, including the ones written in its sentences', () => {
    expect(rules).toMatchObject({ speakSeconds: 10, retrySeconds: 10, retries: 1, maxAfterRetry: 1, steal: 30, halfSteal: 15, roundTo: 5, cap: 100, floor: 0, animMax: 5 })
    expect(() => P.rulesFrom({ ...config, drop: { one: 'half' } })).toThrow(/config/)
  })
})

describe('cards', () => {
  it('always two different subjects from one category, and an adjective that fits it', () => {
    const r = rand()
    let used = { adj: [] as string[], subj: [] as string[] }
    for (let i = 0; i < 400; i++) {
      const c = P.dealCard(content, OPTS, used, r)
      used = c.used
      const adj = content.adjectives.find((a: { id: string }) => a.id === c.adj)
      expect(adj.applies).toContain(c.cat)
      expect(c.subj[0]).not.toBe(c.subj[1])
      for (const id of c.subj) expect(content.subjects.find((s: { id: string }) => s.id === id).category).toBe(c.cat)
    }
  })
  it('no adjective repeats until the pool runs out', () => {
    const r = rand(3)
    let used = { adj: [] as string[], subj: [] as string[] }
    const seen: string[] = []
    for (let i = 0; i < 15; i++) {
      const c = P.dealCard(content, { ...OPTS, subjectMode: 'people', types: ['long'] }, used, r)
      used = c.used
      seen.push(c.adj)
    }
    const pool = P.adjectivesFor(content, { types: ['long'] }, 'people').length
    expect(new Set(seen.slice(0, pool)).size).toBe(pool)
  })
  it('filters and presets only deal what they can: Unit 7 never picks animals', () => {
    expect(P.categoriesFor(content, { ...OPTS, unit7: true })).toEqual(['people', 'objects'])
    expect(P.categoriesFor(content, { ...OPTS, types: ['double'] })).toEqual(['animals', 'objects'])
    expect(P.categoriesFor(content, { ...OPTS, subjectMode: 'people', types: ['double'] })).toEqual([])
    expect(P.dealCard(content, { ...OPTS, subjectMode: 'people', types: ['double'] }, { adj: [], subj: [] }, rand())).toBeNull()
    for (const preset of config.presets) {
      expect(P.categoriesFor(content, { ...OPTS, ...P.presetOpts(preset) }).length, preset.name).toBeGreaterThan(0)
    }
  })
  it('each preset in the config deals what its name says', () => {
    const dealt = (i: number) => {
      const opts = { ...OPTS, ...P.presetOpts(config.presets[i]) }
      return content.adjectives.filter((a: { id: string }) => P.adjectivesFor(content, opts).some((x: { id: string }) => x.id === a.id))
    }
    expect(dealt(0)).toHaveLength(53)
    expect(dealt(1).map((a: { word: string }) => a.word)).toEqual(['strict', 'responsible', 'organized', 'independent'])
    expect(dealt(2).every((a: { type: string }) => a.type === 'long')).toBe(true)
    expect(P.presetOpts(config.presets[3]).subjectMode).toBe('people')
  })
})

describe('the wheel', () => {
  it('nobody speaks twice before everyone has, teams alternate, and uneven teams pass the turn', () => {
    const S = newGame()
    const T = teams()
    const r = rand(11)
    const who: string[] = [], sides: number[] = []
    let rows: unknown[] = []
    while (P.spin(S, T, {}, content, r)) {
      who.push(S.turn.key)
      sides.push(S.turn.side)
      rows = tap(S, 2, rows as never[])
      P.next(S)
    }
    expect(S.phase).toBe('over')
    expect(new Set(who).size).toBe(5)
    expect(who).toHaveLength(5)
    expect(sides).toEqual([0, 1, 0, 1, 0])
  })
  it('skips absent students', () => {
    const S = newGame()
    S.away = [member(1).key, member(2).key]
    for (let seed = 0; seed < 50; seed++) {
      S.phase = 'ready'
      P.spin(S, teams(), {}, content, rand(seed))
      expect(S.turn.key).toBe(member(3).key)
    }
  })
  it('"Not here" marks the student absent, keeps the turn on the team and grades nothing', () => {
    const S = newGame()
    P.spin(S, teams(), {}, content, rand())
    const gone = S.turn.key
    expect(P.notHere(S)).toBe(true)
    expect(S).toMatchObject({ phase: 'ready', turn: null, side: 0, away: [gone], spoken: [] })
  })
  it('"only not yet graded" takes only students with no row in the gradebook', () => {
    const S = newGame({ ...OPTS, wheel: 'ungraded' })
    const graded = P.gradedKeys([{ key: member(1).key }, { key: member(3).key }, { key: member(4).key }, { key: member(5).key }])
    for (let seed = 0; seed < 30; seed++) {
      S.phase = 'ready'
      S.side = 1 // team 2 has nobody left to grade, so the turn goes to team 1
      P.spin(S, teams(), graded, content, rand(seed))
      expect(S.turn.key).toBe(member(2).key)
    }
    S.phase = 'ready'
    expect(P.spin(S, teams(), { ...graded, [member(2).key]: true }, content, rand())).toBe(false)
    expect(S.phase).toBe('over')
  })
})

describe('grading and retry', () => {
  const start = () => { const S = newGame(); P.spin(S, teams(), {}, content, rand()); return S }
  it('2 and 1 are final at once and stored as first and final', () => {
    for (const n of [2, 1]) {
      const S = start()
      const rows = tap(S, n, [])
      expect(S.phase).toBe('graded')
      expect(rows).toMatchObject([{ first_score: n, final_score: n, retried: false }])
    }
  })
  it('0 opens one retry; a 2 on the retry is stored as 1, with the first attempt kept', () => {
    const S = start()
    let rows = tap(S, 0, [])
    expect(S.phase).toBe('retry')
    expect(rows).toMatchObject([{ first_score: 0, final_score: 0, retried: false }])
    rows = tap(S, 2, rows)
    expect(S.phase).toBe('graded')
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ first_score: 0, final_score: 1, retried: true })
    expect(tap(S, 2, rows)).toBe(rows) // no third try
  })
  it('0 twice is 0 with no drop; skipping the retry leaves 0', () => {
    const S = start()
    let rows = tap(S, 0, [])
    rows = tap(S, 0, rows)
    expect(rows[0]).toMatchObject({ first_score: 0, final_score: 0, retried: true })
    expect(P.drop(S, rules)).toBeNull()
    const T = start()
    tap(T, 0, [])
    expect(P.skipRetry(T)).toBe(true)
    expect(T.phase).toBe('graded')
  })
  it('tags and the note go into the same row', () => {
    const S = start()
    const rows = tap(S, 1, [])
    expect(P.annotate(S, rows, { tag: 'missing_than' }).error_tags).toEqual(['missing_than'])
    expect(P.annotate(S, rows, { note: 'quiet voice' }).note).toBe('quiet voice')
    expect(P.annotate(S, rows, { tag: 'missing_than' }).error_tags).toEqual([])
  })
})

describe('Plinko', () => {
  const slot = (kind: string, points = 0) => rules.slots.find((s: { kind: string; points: number }) => s.kind === kind && s.points === points)
  const land = (kind: string, points: number, o: Partial<{ half: boolean; double: boolean; own: number; other: number }> = {}) =>
    P.effect(slot(kind, points), rules, { half: false, double: false, own: 40, other: 100, ...o })

  it('nine slots in the config order, weights adding up to 100', () => {
    expect(rules.slots.map((s: { kind: string; points: number }) => (s.kind === 'points' ? s.points : s.kind))).toEqual([0, 0, 10, 10, 'steal', 'double', 50, 50, 100])
    expect(rules.slots.reduce((n: number, s: { weight: number }) => n + s.weight, 0)).toBe(config.plinko.weightSum)
    expect(config.plinko.weightSum).toBe(100)
  })
  it('the seeded choice follows the weights over a large sample', () => {
    const n = 100000, count = Array(9).fill(0)
    for (let i = 0; i < n; i++) count[P.pickSlot(rules.slots, P.seeded(42, i))]++
    rules.slots.forEach((s: { weight: number }, i: number) => expect(Math.abs(count[i] / n - s.weight / 100), `slot ${i}`).toBeLessThan(0.006))
    expect(P.pickSlot(rules.slots, 0)).toBe(0)
    expect(P.pickSlot(rules.slots, 0.999999)).toBe(8)
  })
  it('the ball path always ends above the chosen slot', () => {
    for (let s = 0; s < 9; s++) {
      for (let seed = 0; seed < 40; seed++) {
        const path = P.pathTo(s, rand(seed)) as number[]
        expect(path).toHaveLength(8)
        expect(4 + path.reduce((a, b) => a + b, 0) / 2).toBe(s)
      }
    }
  })
  it('full drop: points are added', () => {
    expect(land('points', 100)).toMatchObject({ own: 140, other: 100, gain: 100, double: false })
    expect(land('points', 0)).toMatchObject({ own: 40, gain: 0 })
  })
  it('half drop: halved and rounded down to a multiple of 5', () => {
    expect(land('points', 100, { half: true }).gain).toBe(50)
    expect(land('points', 50, { half: true }).gain).toBe(25)
    expect(land('points', 10, { half: true }).gain).toBe(5)
    expect(P.halve(30, rules)).toBe(15)
    expect(P.halve(25, rules)).toBe(10)
  })
  it('Steal takes min(30, the other score), 15 on a half drop', () => {
    expect(land('steal', 0)).toMatchObject({ own: 70, other: 70, gain: 30 })
    expect(land('steal', 0, { other: 10 })).toMatchObject({ own: 50, other: 0, gain: 10 })
    expect(land('steal', 0, { half: true })).toMatchObject({ own: 55, other: 85, gain: 15 })
    expect(land('steal', 0, { other: 0 })).toMatchObject({ own: 40, other: 0, gain: 0 })
  })
  it('Double doubles the next drop, capped at +100, and is never stacked', () => {
    expect(land('double', 0)).toMatchObject({ own: 40, gain: 0, double: true, used: false })
    expect(land('points', 10, { double: true })).toMatchObject({ gain: 20, double: false, used: true })
    expect(land('points', 100, { double: true }).gain).toBe(100)
    expect(land('points', 50, { double: true }).gain).toBe(100)
    expect(land('points', 50, { double: true, half: true }).gain).toBe(50) // halved first, then doubled
    expect(land('steal', 0, { double: true })).toMatchObject({ gain: 60, other: 40 })
    expect(land('points', 0, { double: true })).toMatchObject({ gain: 0, double: false }) // used up
    expect(land('double', 0, { double: true })).toMatchObject({ gain: 0, double: true })
  })
  it('scores never go below 0', () => {
    for (let own = 0; own <= 40; own += 10) {
      for (const s of rules.slots) {
        const res = P.effect(s, rules, { half: false, double: true, own, other: 5 })
        expect(res.own).toBeGreaterThanOrEqual(0)
        expect(res.other).toBeGreaterThanOrEqual(0)
      }
    }
  })
  it('a drop never changes the grade', () => {
    const S = newGame()
    P.spin(S, teams(), {}, content, rand())
    const rows = tap(S, 1, [])
    const before = JSON.stringify({ rows, first: S.turn.first, final: S.turn.final })
    const d = P.drop(S, rules)
    expect(d.half).toBe(true)
    expect(JSON.stringify({ rows, first: S.turn.first, final: S.turn.final })).toBe(before)
    expect(P.drop(S, rules)).toBeNull() // one drop per turn
  })
  it('place points for the Sheet: winner 5, other 3, tie 5 each, nothing scored 0', () => {
    expect(P.winners([50, 20])).toEqual([0])
    expect(P.winners([20, 20])).toEqual([0, 1])
    expect(P.placePoints([50, 20])).toEqual([5, 3])
    expect(P.placePoints([20, 20])).toEqual([5, 5])
    expect(P.placePoints([0, 0])).toEqual([0, 0])
  })
})

describe('undo', () => {
  it('restores scores, queue, Double flag and the gradebook row exactly, and the same drop lands again', () => {
    const S = newGame()
    S.scores = [30, 60]
    S.dbl = [true, false]
    P.spin(S, teams(), {}, content, rand())
    const before = JSON.stringify(S)
    let rows = tap(S, 2, [])
    const first = P.drop(S, rules)
    const after = JSON.stringify({ scores: S.scores, dbl: S.dbl })
    P.next(S)
    const undone = P.undo(S)
    expect(JSON.stringify(S)).toBe(before)
    expect(undone).toEqual({ rowId: rows[0].id, row: null })
    rows = P.without(rows, undone.rowId)
    expect(rows).toEqual([])
    tap(S, 2, rows)
    expect(P.drop(S, rules)).toMatchObject({ slot: first.slot, steps: first.steps })
    expect(JSON.stringify({ scores: S.scores, dbl: S.dbl })).toBe(after)
  })
  it('undoing a retry grade brings the first-attempt row back', () => {
    const S = newGame()
    P.spin(S, teams(), {}, content, rand())
    const rows = tap(S, 0, [])
    const atRetry = JSON.stringify(S)
    tap(S, 2, rows)
    const undone = P.undo(S)
    expect(undone.row).toEqual(rows[0])
    expect(JSON.stringify(S)).toBe(atRetry)
    expect(P.undo(S)).toEqual({ rowId: rows[0].id, row: null })
    expect(P.undo(S)).toBeNull()
  })
})

describe('gradebook and CSV', () => {
  const columns = config.gradebook.row as string[]
  const thai = 'ช้างตัวใหญ่'
  const rows = [
    { id: '1', key: 'a', date: '2026-12-14', session_id: 's', class: 'M.1/1', team: 'Team 1', student: thai, subject_1: 'a cat', subject_2: 'a dog', adjective: 'big', adjective_type: 'double', first_score: 0, retried: true, final_score: 1, error_tags: ['missing_than', 'other'], note: 'said "big", twice,\nthen stopped' },
    { id: '2', key: 'a', date: '2026-12-15', session_id: 't', class: 'M.1/1', team: 'Team 1', student: thai, subject_1: 'a bus', subject_2: 'a car', adjective: 'safe', adjective_type: 'e', first_score: 2, retried: false, final_score: 2, error_tags: ['missing_than'], note: '-er missing' },
  ]
  it('has a BOM, the config columns, one row per turn, and escapes commas, quotes, new lines and formulas', () => {
    const out = P.csv(rows, columns) as string
    expect(out.charCodeAt(0)).toBe(0xfeff)
    const lines = out.slice(1).split('\r\n')
    expect(lines[0]).toBe(columns.join(','))
    expect(lines).toHaveLength(rows.length + 2) // header, two turns, end of file
    expect(lines[1]).toBe(`2026-12-14,s,M.1/1,Team 1,${thai},a cat,a dog,big,double,0,yes,1,missing_than; other,"said ""big"", twice,\nthen stopped"`)
    expect(lines[2].endsWith(",2,no,2,missing_than,'-er missing")).toBe(true)
  })
  it('summarizes each student and lists who is not graded yet', () => {
    const list = P.summary(rows, [{ key: 'a', name: thai }, { key: 'b', name: 'S2' }])
    expect(list[0]).toMatchObject({ turns: 2, last: 2, best: 2 })
    expect(P.tagText(list[0].tags)).toBe('missing_than x2, other')
    expect(list.filter((s: { turns: number }) => !s.turns).map((s: { name: string }) => s.name)).toEqual(['S2'])
    expect((P.summaryText(list) as string).split('\n')[1]).toBe(`${thai}\t2\t2\t2\tmissing_than x2, other`)
  })
})

describe('what the class sees', () => {
  it('never holds the comparative before Reveal', () => {
    const S = newGame({ ...OPTS, types: ['irregular'] })
    const T = teams()
    P.spin(S, T, {}, content, rand())
    const adj = content.adjectives.find((a: { id: string }) => a.id === S.turn.card.adj)
    const see = () => JSON.stringify(P.publicView(S, content, rules, T, (k: string) => k))
    expect(see()).not.toContain(adj.comparative)
    tap(S, 0, [])
    expect(see()).toContain(adj.retryHint)
    expect(see()).not.toContain(adj.comparative)
    tap(S, 1, [])
    S.turn.reveal = true
    expect(see()).toContain(adj.comparative)
  })
})

describe('the game entry', () => {
  const g = (games as { slug: string; title: string; section: string; modes: string[]; fixedTeams?: number; levels: string[] }[]).find((x) => x.slug === 'compare-plinko')!
  it('is a two-team Speaking game for any class', () => {
    expect(g).toMatchObject({ title: 'Compare Plinko', section: 'speaking', modes: ['group'], fixedTeams: 2, levels: [] })
  })
  it('the teacher key is not shipped', () => {
    expect(() => json('plinko_content_key.md')).toThrow()
  })
})

describe('config values the screens spell out', () => {
  it('fails here, not silently, if the file changes them', () => {
    expect(config.turn.subjectsPerTurn).toBe(2)
    expect(config.turn.adjectivesPerTurn).toBe(1)
    expect(config.ending.options.join(' ')).toContain('10/15/20')
    expect(Object.keys(config.grading.scale).sort()).toEqual(['0', '1', '2'])
  })
})


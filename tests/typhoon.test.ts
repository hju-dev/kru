import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import games from '../games.json'

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const json = <T>(p: string) => JSON.parse(read(`public/games/typhoon/${p}`)) as T

type Scores = Record<string, number>
type Shields = Record<string, boolean>
interface Q { id: string; type: string; skill: string; difficulty: string; prompt: string; answer: string; options?: string[]; answer_letter?: string; chips?: string[] }
interface Grid { size: number; points: Record<string, number>; specials: Record<string, number> }
interface Game { scores: Scores; shields: Shields; order: string[]; opened?: Record<string, string>; used?: string[]; q?: string; rot?: number; turn?: number; passed?: boolean; history?: unknown[] }
type Off = Record<string, boolean>
interface Config { grids: Record<string, Grid>; effects: Record<string, Record<string, number>>; rotateTypes: string[]; defaults: Record<string, unknown>; pickTimer: Record<string, number> }
interface Api {
  deckFor(key: string, src: { unit?: unknown; builtIn?: unknown[]; fromSheet?: unknown[]; bank?: unknown[] }): { id: string; difficulty: string; type: string; answer: string; prompt: string; answer_letter?: string; explanation?: string; options?: string[] }[]
  rng(seed: number): () => number
  coords(size: number): string[]
  randomSquare(size: number, opened: Record<string, string>, r: () => number): string | null
  parseCoord(t: string, size: number): { col: number; row: number; index: number } | null
  bag(g: Grid): string[]
  layout(g: Grid, opened: Record<string, string>, r: () => number): Record<string, string>
  validate(bank: unknown, schema: unknown): string[]
  pronounParts(p: string): string[]
  remaining(q: Q[], used: string[], off: Off): Q[]
  shortfall(q: Q[], off: Off, g: Grid): number
  pick(q: Q[], used: string[], off: Off, types: string[], turn: number, r: () => number): Q | null
  turnsLeft(q: Q[], used: string[], off: Off, g: Grid, opened: Record<string, string>): number
  targets(tile: string, s: Scores, order: string[], me: string): string[]
  apply(tile: string, game: Game, me: string, target: string | null, e: Config['effects'], mode: string): { scores: Scores; shields: Shields; result: { kind: string; amount: number; blocked: boolean; none: boolean } }
  bonus(s: Scores, me: string, ok: boolean, e: Config['effects']): Scores
  remember(history: unknown[], g: Game): unknown[]
  undo(g: Game): Game | null
  ranking(s: Scores, order: string[]): { id: string; points: number; rank: number }[]
  placePoints(s: Scores, order: string[], table: number[]): { teamId: string; points: number }[]
  POWERS: string[]
  powerUsed(p: Powers, id: string, name: string): boolean
  powerLeft(p: Powers, id: string): number
  usePower(p: Powers, id: string, name: string): Powers
  fiftyPool(q: Q): string[]
  fifty(q: Q, random: () => number): string[]
  bump(s: Scores, id: string, n: number): Scores
}
type Powers = Record<string, Record<string, boolean>>
const mod = { exports: {} as unknown as Api }
new Function('module', read('public/games/typhoon/logic.js'))(mod)
const T = mod.exports

const config = json<Config>('config.json')
const bank = json<{ count: number; questions: Q[] }>('banks/unit7.json')
const schema = json<unknown>('banks/schema.json')
const g5 = config.grids['5x5']
const g6 = config.grids['6x6']
const E = config.effects
const order = ['t1', 't2', 't3']
const game = (scores: Scores = {}, shields: Shields = {}): Game => ({ scores, shields, order })
const open = (tile: string, g: Game, me = 't1', target: string | null = null, mode = 'half') => T.apply(tile, g, me, target, E, mode)

describe('Typhoon: the board', () => {
  it('5x5 and 6x6 hold exactly the tiles in the brief', () => {
    for (const [g, tiles, points, specials] of [[g5, 25, 440, 9], [g6, 36, 530, 15]] as const) {
      const bag = T.bag(g)
      expect(bag).toHaveLength(tiles)
      expect(g.size * g.size).toBe(tiles)
      expect(bag.filter((t) => /^p\d/.test(t)).reduce((n, t) => n + Number(t.slice(1)), 0)).toBe(points)
      expect(bag.filter((t) => !/^p\d/.test(t))).toHaveLength(specials)
    }
    expect(config.defaults.grid).toBe('5x5')
  })
  it('the square timer picks a random closed square, or none when the board is full', () => {
    const opened: Record<string, string> = {}
    T.coords(5).slice(0, 24).forEach((c) => { opened[c] = 'p10' })
    expect(T.randomSquare(5, opened, () => 0.99)).toBe('E5')
    expect(T.randomSquare(5, {}, () => 0)).toBe('A1')
    expect(T.randomSquare(5, {}, () => 0.9999)).toBe('E5')
    T.coords(5).forEach((c) => { opened[c] = 'p10' })
    expect(T.randomSquare(5, opened, Math.random)).toBeNull()
    expect(config.defaults.pickSecs).toBe(0)
    expect(config.pickTimer).toMatchObject({ default: 20, min: 10, max: 60 })
  })
  it('coordinates are column letter + row number', () => {
    expect(T.coords(5).slice(0, 6)).toEqual(['A1', 'B1', 'C1', 'D1', 'E1', 'A2'])
    expect(T.coords(6).at(-1)).toBe('F6')
    expect(T.parseCoord('c4', 5)).toEqual({ col: 2, row: 3, index: 17 })
    expect(T.parseCoord('F6', 5)).toBeNull()
    expect(T.parseCoord('Z9', 6)).toBeNull()
    for (const size of [5, 6]) T.coords(size).forEach((c, i) => expect(T.parseCoord(c, size)?.index).toBe(i))
  })
  it('the same seed gives the same board, another seed another one, always with the same tiles', () => {
    const a = T.layout(g6, {}, T.rng(1))
    expect(T.layout(g6, {}, T.rng(1))).toEqual(a)
    expect(T.layout(g6, {}, T.rng(2))).not.toEqual(a)
    expect(Object.keys(a)).toEqual(T.coords(6))
    expect(Object.values(a).sort()).toEqual(T.bag(g6).sort())
  })
  it('after a reload only the tiles that were not opened are dealt to the closed squares', () => {
    const opened = { A1: 'p100', B2: 'typhoon' }
    const rest = T.layout(g5, opened, T.rng(9))
    expect(Object.keys(rest)).toHaveLength(23)
    expect(rest.A1).toBeUndefined()
    expect(Object.values(rest)).not.toContain('p100')
    expect([...Object.values(rest), 'p100', 'typhoon'].sort()).toEqual(T.bag(g5).sort())
  })
})

describe('Typhoon: hidden tiles stay hidden', () => {
  const app = read('public/games/typhoon/app.js')
  it('the board layout is never saved, logged or put on window', () => {
    expect(app).not.toMatch(/console\./)
    expect(app).not.toMatch(/window\.\w*(layout|hidden)/i)
    expect(app).not.toMatch(/S\.(layout|hidden)/)
    expect(app).not.toMatch(/seed/i)
  })
  it('a closed square is built from its coordinate only', () => {
    const closed = /function closedTile\(c\) \{([\s\S]*?)\n {2}\}/.exec(app)?.[1] ?? ''
    expect(closed).toContain('data-c')
    expect(closed).not.toMatch(/hidden\b|HIDDEN|tile\[/)
  })
})

describe('Typhoon: the question bank', () => {
  it('matches the schema and every mc letter matches its answer', () => {
    expect(T.validate(bank, schema)).toEqual([])
    for (const q of bank.questions.filter((x) => x.type === 'mc')) expect(q.options!['ABCD'.indexOf(q.answer_letter!)], q.id).toBe(q.answer)
  })
  it('the validator notices broken banks', () => {
    const bad = (change: (b: { count: number; questions: Q[] }) => void) => {
      const copy = JSON.parse(JSON.stringify(bank))
      change(copy)
      return T.validate(copy, schema).join(' ')
    }
    expect(bad((b) => delete (b.questions[0] as Partial<Q>).answer)).toContain('"answer" is missing')
    expect(bad((b) => (b.questions[0].difficulty = 'medium'))).toContain('not allowed')
    expect(bad((b) => (b.questions.find((q) => q.type === 'mc')!.answer = 'nope'))).toContain('do not match')
    expect(bad((b) => (b.questions[0].chips = ['x']))).toContain('chips')
    expect(bad((b) => b.questions.pop())).toContain('count says')
  })
  it('one pronoun-focused bank with enough questions at every level for a 5x5 board', () => {
    expect(bank.count).toBe(140)
    expect(bank.questions.filter((q) => q.skill === 'pronouns')).toHaveLength(120)
    for (const [level, min] of [['easy', 25], ['regular', 25], ['hard', 25], ['impossible', 40]] as const) {
      expect(bank.questions.filter((q) => q.difficulty === level).length, level).toBeGreaterThanOrEqual(min)
    }
    expect(new Set(bank.questions.map((q) => q.prompt + q.answer + (q.options ?? []).join())).size).toBe(140)
  })
  it('American English', () => {
    expect(read('public/games/typhoon/banks/unit7.json')).not.toMatch(/\b(colour|favourite|neighbour|mum|maths|football|cinema|at the weekend)/i)
  })
  it('the highlighted pronoun goes back to normal case', () => {
    expect(T.pronounParts("Pim's siblings are noisy, but she loves THEM.")).toEqual(["Pim's siblings are noisy, but she loves ", 'them', '.'])
    expect(T.pronounParts('My neighbors have a dog. THEY walk it.')[1]).toBe('They')
  })
})

describe('Typhoon: choosing questions', () => {
  const play = (off: Off, turns: number, seed: number) => {
    const random = T.rng(seed)
    const used: string[] = []
    const seen: Q[] = []
    for (let i = 0; i < turns; i++) {
      const q = T.pick(bank.questions, used, off, config.rotateTypes, i, random)
      if (!q) break
      used.push(q.id)
      seen.push(q)
    }
    return seen
  }
  it('full 25 and 36 square games with misses: no repeats, no running out, every level and type', () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (const turns of [25, 36, 72]) {
        const seen = play({}, turns, seed)
        expect(seen).toHaveLength(turns)
        expect(new Set(seen.map((q) => q.id)).size).toBe(turns)
        if (turns >= 36) {
          expect(new Set(seen.map((q) => q.difficulty)).size).toBe(4)
          expect(new Set(seen.map((q) => q.type)).size).toBe(5)
        }
      }
    }
  })
  it('the level is random: about a quarter each', () => {
    const tally: Record<string, number> = {}
    for (let seed = 1; seed <= 400; seed++) {
      const d = play({}, 1, seed * 7919)[0].difficulty
      tally[d] = (tally[d] ?? 0) + 1
    }
    for (const n of Object.values(tally)) expect(n / 400).toBeGreaterThan(0.17)
    expect(Object.keys(tally)).toHaveLength(4)
  })
  it('switched-off levels are never asked; one level alone runs to its end and then stops', () => {
    const seen = play({ easy: true, regular: true, hard: true }, 100, 3)
    expect(seen).toHaveLength(40)
    expect(seen.every((q) => q.difficulty === 'impossible')).toBe(true)
  })
  it('types rotate while the level has them', () => {
    const q = T.pick(bank.questions, [], {}, config.rotateTypes, 3, T.rng(5))
    expect(q?.type).toBe('referent')
  })
  it('a board that cannot be filled is refused with the shortfall', () => {
    expect(T.shortfall(bank.questions, {}, g6)).toBe(0)
    expect(T.shortfall(bank.questions, { regular: true, hard: true, impossible: true }, g6)).toBe(37 - 30)
    expect(T.shortfall(bank.questions, { regular: true, hard: true, impossible: true }, g5)).toBe(0)
  })
  it('one question is held back for a hidden Bonus', () => {
    const used = bank.questions.slice(0, 139).map((q) => q.id)
    expect(T.turnsLeft(bank.questions, used, {}, g6, {})).toBe(0)
    expect(T.turnsLeft(bank.questions, used, {}, g6, { A1: 'bonus' })).toBe(1)
    expect(T.turnsLeft(bank.questions, used, {}, g5, {})).toBe(1)
  })
})

describe('Typhoon: tile effects', () => {
  it('points 10 to 100', () => {
    for (const p of [10, 20, 30, 50, 100]) expect(open(`p${p}`, game({ t1: 40 })).scores.t1).toBe(40 + p)
  })
  it('Typhoon half: the loss is rounded down to a multiple of 10', () => {
    for (const [have, keep] of [[0, 0], [10, 10], [30, 20], [50, 30], [100, 50], [170, 90]]) {
      expect(open('typhoon', game({ t1: have })).scores.t1, String(have)).toBe(keep)
    }
  })
  it('Typhoon all', () => {
    expect(open('typhoon', game({ t1: 170 }), 't1', null, 'all').scores.t1).toBe(0)
  })
  it('a Shield blocks the Typhoon once', () => {
    const r = open('typhoon', game({ t1: 90 }, { t1: true }))
    expect(r.scores.t1).toBe(90)
    expect(r.shields.t1).toBeUndefined()
    expect(r.result.blocked).toBe(true)
  })
  it('Steal takes up to 50', () => {
    expect(open('steal', game({ t1: 10, t2: 80 }), 't1', 't2').scores).toEqual({ t1: 60, t2: 30 })
    expect(open('steal', game({ t2: 20 }), 't1', 't2').scores).toEqual({ t1: 20, t2: 0 })
  })
  it('Steal: a shielded victim keeps the points and loses the Shield; nobody with points = nothing', () => {
    const r = open('steal', game({ t2: 80 }, { t2: true }), 't1', 't2')
    expect(r.scores).toEqual({ t2: 80 })
    expect(r.shields.t2).toBeUndefined()
    expect(T.targets('steal', { t1: 90 }, order, 't1')).toEqual([])
    expect(open('steal', game({ t1: 90 }), 't1', null).result.none).toBe(true)
  })
  it('Swap, Skip, and equal scores', () => {
    expect(open('swap', game({ t1: 10, t2: 70 }), 't1', 't2').scores).toEqual({ t1: 70, t2: 10 })
    expect(open('swap', game({ t1: 90, t2: 10 }), 't1', null).scores).toEqual({ t1: 90, t2: 10 })
    expect(T.targets('swap', { t1: 20, t2: 20, t3: 20 }, order, 't1')).toEqual([])
    expect(T.targets('swap', { t1: 20, t2: 50 }, order, 't1')).toEqual(['t2', 't3'])
  })
  it('Double is capped at +100', () => {
    expect(open('double', game({ t1: 40 })).scores.t1).toBe(80)
    expect(open('double', game({ t1: 250 })).scores.t1).toBe(350)
    expect(open('double', game()).result.none).toBe(true)
  })
  it('Shield: at most one; a second one is worth +20', () => {
    const first = open('shield', game({ t1: 30 }))
    expect(first.shields.t1).toBe(true)
    expect(first.scores.t1).toBe(30)
    const second = open('shield', game({ t1: 30 }, { t1: true }))
    expect(second.shields.t1).toBe(true)
    expect(second.scores.t1).toBe(50)
  })
  it('Bonus: +50 when right, nothing lost when wrong', () => {
    expect(T.bonus({ t1: 20 }, 't1', true, E).t1).toBe(70)
    expect(T.bonus({ t1: 20 }, 't1', false, E).t1).toBe(20)
  })
  it('Gift: +30 to another team, never to yourself', () => {
    expect(open('gift', game({ t1: 10 }), 't1', 't3').scores).toEqual({ t1: 10, t3: 30 })
    expect(open('gift', game(), 't1', 't1').result.none).toBe(true)
  })
  it('scores are always multiples of 10, never negative or NaN, over many random games', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const random = T.rng(seed)
      const g = seed % 2 ? g5 : g6
      let state = game()
      let me = 0
      for (const tile of Object.values(T.layout(g, {}, random))) {
        const id = order[me++ % 3]
        const list = T.targets(tile, state.scores, order, id)
        const r = T.apply(tile, state, id, list[Math.floor(random() * list.length)] ?? null, E, seed % 3 ? 'half' : 'all')
        state = { ...state, scores: r.scores, shields: r.shields }
        for (const v of Object.values(state.scores)) {
          expect(Number.isFinite(v)).toBe(true)
          expect(v).toBeGreaterThanOrEqual(0)
          expect(v % 10).toBe(0)
        }
      }
    }
  })
})

describe('Typhoon: undo and the winners', () => {
  const start: Game = { scores: { t1: 20, t2: 60 }, shields: { t2: true }, order, opened: {}, used: ['u7-01'], q: 'u7-02', rot: 1, turn: 0, passed: false, history: [] }
  it('one tap brings back the square, scores, shields and question', () => {
    const r = T.apply('steal', start, 't1', 't2', E, 'half')
    const after: Game = { ...start, history: T.remember(start.history!, start), scores: r.scores, shields: r.shields, opened: { C3: 'steal' }, used: ['u7-01', 'u7-02', 'u7-03'], q: 'u7-03', turn: 1 }
    const back = T.undo(after)!
    expect(back).toEqual(start)
    expect(T.undo(back)).toBeNull()
  })
  it('ties share the place', () => {
    expect(T.ranking({ t1: 50, t2: 90, t3: 90 }, order).map((t) => [t.id, t.rank])).toEqual([['t2', 1], ['t3', 1], ['t1', 3]])
    expect(T.ranking({}, order).map((t) => t.rank)).toEqual([1, 1, 1])
  })
  it('saves place points 5/3/2/1, never the game score', () => {
    const table = (config as unknown as { placePoints: number[] }).placePoints
    const six = ['t1', 't2', 't3', 't4', 't5', 't6']
    const saved = (s: Scores, o = six) => Object.fromEntries(T.placePoints(s, o, table).map((t) => [t.teamId, t.points]))
    expect(table).toEqual([5, 3, 2, 1])
    expect(saved({ t1: 300, t2: 200, t3: 100, t4: 50, t5: 20, t6: 0 })).toEqual({ t1: 5, t2: 3, t3: 2, t4: 1, t5: 1, t6: 1 })
    expect(saved({ t1: 90, t2: 90, t3: 10 }, order)).toEqual({ t1: 5, t2: 5, t3: 2 })
    expect(saved({}, order)).toEqual({ t1: 0, t2: 0, t3: 0 })
    expect(read('public/games/typhoon/app.js')).not.toContain('Kru.score(')
  })
})

describe('Typhoon: more traps and lucky squares', () => {
  const E2 = E as unknown as Record<string, Record<string, number>>
  it('Lightning takes 20 (never below 0); a Shield blocks it', () => {
    expect(open('lightning', { scores: { t1: 50 }, shields: {}, order }).scores.t1).toBe(30)
    expect(open('lightning', { scores: { t1: 10 }, shields: {}, order }).scores.t1).toBe(0)
    const blocked = open('lightning', { scores: { t1: 50 }, shields: { t1: true }, order })
    expect(blocked.scores.t1).toBe(50)
    expect(blocked.shields.t1).toBeUndefined()
  })
  it('Freeze makes the team miss a turn; a Shield blocks it', () => {
    expect((open('freeze', { scores: {}, shields: {}, order }).result as { skip?: boolean }).skip).toBe(true)
    expect((open('freeze', { scores: {}, shields: { t1: true }, order }).result as { skip?: boolean }).skip).toBeUndefined()
  })
  it('Treasure gives points and Go again gives a free pick', () => {
    expect(open('treasure', { scores: { t1: 10 }, shields: {}, order }).scores.t1).toBe(10 + E2.treasure.points)
    const again = open('goagain', { scores: { t1: 10 }, shields: {}, order })
    expect(again.scores.t1).toBe(10)
    expect((again.result as { again?: boolean }).again).toBe(true)
  })
  it('Recharge gives back a spent power-up, or points when nothing is spent', () => {
    const g = (powers: Powers) => ({ scores: { t1: 0 }, shields: {}, order, powers }) as unknown as Game
    expect((open('recharge', g({ t1: { free: true, risk: true } })).result as { restore?: string }).restore).toBe('free')
    const none = open('recharge', g({}))
    expect(none.scores.t1).toBe(E2.recharge.points)
  })
  it('the new tiles are on both boards', () => {
    for (const g of [g5, g6]) for (const t of ['lightning', 'freeze', 'treasure', 'goagain']) expect(g.specials[t]).toBeGreaterThan(0)
    expect(g6.specials.recharge).toBe(1)
  })
})

describe('Typhoon: every question pack', () => {
  const src = {
    unit: { sets: [{ name: 'Set A', questions: [
      { q: 'Pick one', choices: ['a', 'b', 'c', 'd'], answer: 2, tier: 'hard', why: 'Because c.' },
      { q: 'Is it so?', choices: ['True', 'False'], answer: 1 },
      { q: 'Say it', answer: 'the model answer', double: true },
    ] }, { name: 'Set B', questions: [{ q: 'Second', choices: ['x', 'y', 'z'], answer: 0, read_aloud: 'Say this.' }] }] },
    builtIn: [{ name: 'Topic', questions: [{ q: 'Built in', choices: ['1', '2', '3', '4'], answer: 3 }] }],
    fromSheet: [{ name: 'Mine', questions: [{ q: 'Sheet', choices: ['p', 'q'], answer: 1 }] }],
    bank: [{ q: 'Bank', choices: ['1', '2', '3', '4'], answer: 0 }],
  } as never
  it('a multiple-choice question becomes mc with the right letter and text', () => {
    const q = T.deckFor('unit', src)[0]
    expect(q).toMatchObject({ type: 'mc', answer_letter: 'C', answer: 'c', difficulty: 'hard', explanation: 'Because c.' })
  })
  it('True/False becomes tf; no choices becomes a said/written answer', () => {
    const d = T.deckFor('unit', src)
    expect(d[1]).toMatchObject({ type: 'tf', answer: 'False', difficulty: 'regular' })
    expect(d[2]).toMatchObject({ type: 'fill', answer: 'the model answer', difficulty: 'hard' })
  })
  it('decks: whole unit, one set, built in, bank and Sheet', () => {
    expect(T.deckFor('unit', src)).toHaveLength(4)
    expect(T.deckFor('unit:Set B', src)[0].explanation).toBe('Read aloud: Say this.')
    expect(T.deckFor('qb-all', src)).toHaveLength(1)
    expect(T.deckFor('qb:Topic', src)[0].answer_letter).toBe('D')
    expect(T.deckFor('bank', src)[0].difficulty).toBe('regular')
    expect(T.deckFor('sheet:Mine', src)[0].type).toBe('mc')
    expect(T.deckFor('unit:Nope', src)).toEqual([])
    const quoted = { unit: { sets: [{ name: 'W', questions: [{ q: 'Fix it.', quote: 'He have gone.', answer: 'He has gone.' }] }] } }
    expect(T.deckFor('unit', quoted as never)[0].prompt).toBe('Fix it. He have gone.')
  })
  it('ids are unique and stable', () => {
    const ids = T.deckFor('unit', src).map((q: { id: string }) => q.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(T.deckFor('unit', src).map((q: { id: string }) => q.id)).toEqual(ids)
  })
  it('every real unit pack turns into valid questions, and every pack lists typhoon', async () => {
    const fs = await import('node:fs')
    const index = JSON.parse(fs.readFileSync('public/units/index.json', 'utf8')).units as { id: string; games?: string[] }[]
    for (const u of index) {
      if (u.games && !u.games.includes('hot-seat-vocab') && !u.games.includes('message-relay')) expect(u.games, u.id).toContain('typhoon')
      const unit = JSON.parse(fs.readFileSync(`public/units/${u.id}.json`, 'utf8'))
      const d = T.deckFor('unit', { unit, builtIn: [], fromSheet: [], bank: [] } as never) as { type: string; options?: string[]; answer_letter?: string; answer: string; prompt: string }[]
      for (const q of d) {
        expect(q.prompt && q.answer, u.id).toBeTruthy()
        if (q.type === 'mc') expect(q.options![ 'ABCD'.indexOf(q.answer_letter!) ], u.id).toBe(q.answer)
      }
    }
  })
})

describe('Typhoon: power-ups and menu', () => {
  const mc = bank.questions.find((q) => q.type === 'mc') as Q
  const referent = bank.questions.find((q) => q.type === 'referent' && (q.chips as string[]).length >= 4) as Q | undefined
  it('has four power-ups, one of each per team', () => {
    expect(T.POWERS).toEqual(['fifty', 'time', 'free', 'risk'])
    let p: Powers = {}
    expect(T.powerLeft(p, 't1')).toBe(4)
    p = T.usePower(p, 't1', 'free')
    expect(T.powerUsed(p, 't1', 'free')).toBe(true)
    expect(T.powerUsed(p, 't2', 'free')).toBe(false)
    expect(T.powerLeft(p, 't1')).toBe(3)
  })
  it('50/50 hides two wrong answers and never the right one', () => {
    for (let i = 0; i < 20; i++) {
      const gone = T.fifty(mc, Math.random)
      expect(gone).toHaveLength(2)
      expect(gone).not.toContain(mc.answer_letter)
      expect(new Set(gone).size).toBe(2)
    }
    if (referent) expect(T.fifty(referent, Math.random)).not.toContain(referent.answer)
  })
  it('50/50 does nothing on questions without four choices', () => {
    for (const q of bank.questions.filter((x) => x.type === 'tf' || x.type === 'fill' || x.type === 'fix')) expect(T.fifty(q, Math.random)).toEqual([])
  })
  it('Risk it can take points but never goes below 0', () => {
    expect(T.bump({ t1: 50 }, 't1', -30)).toEqual({ t1: 20 })
    expect(T.bump({ t1: 20 }, 't1', -30)).toEqual({ t1: 0 })
    expect(T.bump({}, 't1', 20)).toEqual({ t1: 20 })
  })
  it('levels are chosen, not removed; the timers use the shared controls', () => {
    const app = read('public/games/typhoon/app.js')
    expect(app).not.toContain('tiersOff')
    expect(app).toContain('KruMenu.timer(')
    expect(app).toContain('KruMenu.stepper(')
    expect(app).toContain('KruPicker.member(')
  })
})

describe('Typhoon: in the library', () => {
  it('a group quiz for 2 to 6 teams', () => {
    const g = games.find((x) => x.slug === 'typhoon') as { section: string; modes: string[]; teamChoices: number[]; levels: string[] }
    expect(g.section).toBe('quizzes')
    expect(g.modes).toEqual(['group'])
    expect(g.teamChoices).toEqual([2, 3, 4, 5, 6])
    expect(g.levels).toEqual([])
  })
})

describe('rounds (mini games open between them)', () => {
  it('counts a round when the turn passes the last team, also over frozen teams', () => {
    const { roundsEnded } = mod.exports as unknown as { roundsEnded(from: number, steps: number, teams: number): number }
    // 3 teams: team 3 ends its turn; team 1 -> no; a freeze that jumps over the end; every team frozen
    expect([roundsEnded(2, 1, 3), roundsEnded(0, 1, 3), roundsEnded(1, 2, 3), roundsEnded(2, 4, 3), roundsEnded(0, 2, 0)]).toEqual([1, 0, 1, 2, 0])
  })
})

describe('Typhoon: answer cards and point prizes', () => {
  const X = T as unknown as {
    LINES: Record<string, string[]>
    nextLine: (state: object, list: string[], random: () => number) => string
    prizeTier: (n: number) => number
  }
  it('uses every line before one comes back, never twice in a row', () => {
    for (const list of Object.values(X.LINES)) {
      expect(new Set(list).size).toBe(list.length)
      expect(list.length).toBeGreaterThanOrEqual(12)
      // short enough for one line on the card
      for (const l of list) expect(l.length).toBeLessThanOrEqual(18)
      const state = {}
      let last = ''
      for (let round = 0; round < 3; round++) {
        const seen = list.map(() => X.nextLine(state, list, Math.random))
        expect(new Set(seen).size).toBe(list.length)
        expect(seen[0]).not.toBe(last)
        last = seen[seen.length - 1]
      }
    }
  })
  it('gives a cooler prize for more points', () => {
    expect([10, 20, 30, 40, 50, 60, 100, 200].map(X.prizeTier)).toEqual([1, 2, 3, 3, 4, 4, 5, 6])
  })
})

describe('Typhoon How to play clips and rules menu', () => {
  const read = (p: string) => readFileSync(new URL(`../public/games/typhoon/${p}`, import.meta.url), 'utf8')
  const intro = (JSON.parse(read('content.json')) as { intro: { title: string; clip: string; later?: string }[] }).intro
  it('every rule has a recorded clip', () => {
    for (const s of intro) expect(existsSync(new URL(`../public/games/typhoon/${s.clip}`, import.meta.url)), s.title).toBe(true)
  })
  it('lucky squares and the 6 x 6 ones wait until they are first opened; the rest play before the game', () => {
    expect(intro.filter((s) => s.later).map((s) => s.later)).toEqual(['treasure', 'goagain', 'recharge', 'bonus', 'gift'])
    expect(intro.filter((s) => !s.later)).toHaveLength(13)
    const js = read('app.js')
    expect(js).toContain('teach(under[c]')
    expect(js).toContain('KruIntro.menu : KruIntro.show)(INTRO_ALL')
    expect(js).toContain('seenRules: o.seenRules || {}')
  })
})

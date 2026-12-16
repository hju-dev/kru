import { readFileSync } from 'node:fs'
import { createContext, runInContext } from 'node:vm'
import { describe, expect, it } from 'vitest'

// Dec 2026: the Mini Game duels (kru-duels.js) and Dice Push Your Luck (kru-dice.js): every team plays every one.
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

/* eslint-disable @typescript-eslint/no-explicit-any */
function engine() {
  const ctx: Record<string, any> = {}
  ctx.window = ctx
  createContext(ctx)
  for (const f of ['kru-mini.js', 'kru-duels.js', 'kru-dice.js']) runInContext(read(`public/games/shared/${f}`), ctx)
  return ctx
}
const plain = <T>(x: T) => JSON.parse(JSON.stringify(x)) as T
const DUELS = ['three', 'lucky', 'rps', 'highlow', 'odd', 'dice-duel']
const letters = 'abcdefghij'.split('')

/** A game about to be played: only `id` switched on, `n` teams of three students. */
function game(id: string, n = 2, unit?: { one: string; many: string }) {
  const e = engine()
  const store = e.KruMini.fix(undefined, { bonus: 30, pip: 2 })
  for (const other of e.KruMini.games()) if (other !== id) store.set.off[other] = true
  const order = letters.slice(0, n)
  const teams = order.map((t) => ({ id: t, members: [1, 2, 3].map((k) => ({ id: k, no: k, nick: t.toUpperCase() + k })) }))
  const scores: Record<string, number> = {}
  const req: any = { teams, order, store, unit, content: {}, onAward: (t: string, p: number) => { scores[t] = (scores[t] || 0) + p } }
  e.KruMini.begin(req, () => 0)
  return { e, req, store, scores }
}
type G = ReturnType<typeof game>
/** One tap, with the random number it will draw. */
const tap = (g: G, action: string, value?: unknown, random = 0) => g.e.KruMini.act(g.req, action, value === undefined ? undefined : String(value), 0, () => random)
const active = (g: G) => g.store.active
/** Draw the students, read the rules, start. */
const begin = (g: G, random = 0) => { for (const a of ['players', 'rules', 'go']) tap(g, a, undefined, random) }
/** A die face as the random number that rolls it. */
const face = (n: number) => (n - 1) / 6 + 0.01

describe('one pool of Mini Games', () => {
  const e = engine()
  it('holds every game, each with its own name on the settings button', () => {
    expect(plain(e.KruMini.games()).sort()).toEqual([...DUELS, 'dice'].sort())
  })
  it('a game switched off is never chosen; with nothing on, the host goes on', () => {
    const g = game('rps')
    expect(active(g).game).toBe('rps')
    for (const id of g.e.KruMini.games()) g.store.set.off[id] = true
    g.store.active = null
    expect(g.e.KruMini.begin(g.req)).toBe(false)
  })
  it('no game comes back until every game that is on has had a turn; a New Game starts over', () => {
    const g = game('rps', 3)
    g.store.set.off = { odd: true }
    g.store.played = []
    g.store.last = null
    const next = (r: number) => {
      g.store.active = null
      g.e.KruMini.begin(g.req, () => r)
      return active(g).game as string
    }
    for (const r of [0, 0.5, 0.99]) {
      const round = Array.from({ length: 6 }, () => next(r))
      expect(new Set(round).size).toBe(6)
      expect(round).not.toContain('odd')
      expect(next(r)).not.toBe(round[5])
      g.store.played = []
    }
  })
  it('every team takes part in every duel, from 2 to 6 teams', () => {
    for (const id of DUELS) for (let n = 2; n <= 6; n++) {
      const g = game(id, n)
      expect(plain(active(g).order).sort(), id).toEqual(letters.slice(0, n))
      tap(g, 'players')
      expect(Object.keys(active(g).who).sort(), id).toEqual(letters.slice(0, n))
    }
  })
  it('draws the students first, then shows how to play, then starts', () => {
    const g = game('rps', 3)
    const steps = [active(g).step]
    for (const a of ['players', 'rules', 'go']) { tap(g, a); steps.push(active(g).step) }
    expect(steps).toEqual(['pick', 'who', 'rules', 'play'])
  })
  it('nobody in a team plays twice before the whole team has, and a name can be drawn again', () => {
    const g = game('rps')
    const seen: string[] = []
    for (let i = 0; i < 3; i++) {
      g.store.active = null
      g.e.KruMini.begin(g.req, () => 0)
      tap(g, 'players')
      seen.push(active(g).who.a)
    }
    expect([...seen].sort()).toEqual(['A1', 'A2', 'A3'])
    tap(g, 'repick', 'a')
    expect(active(g).who.a).toBe('A1') // a new round of the team
  })
  it('Skip pays nothing', () => {
    const g = game('rps')
    begin(g)
    expect([tap(g, 'skip'), g.scores]).toEqual([true, {}])
  })
  it('each duel has its own how-to-play lines', () => {
    expect((read('public/games/shared/kru-duels.js').match(/rules: function/g) ?? []).length).toBe(5)
    expect((read('public/games/shared/kru-dice.js').match(/rules: function|function rules/g) ?? []).length).toBe(2)
  })
})

describe('Three-in-a-Row', () => {
  const win = (g: G) => { for (const c of [0, 3, 1, 4, 2]) tap(g, 'cell', c) }
  const full = (g: G) => { for (const c of [0, 1, 2, 4, 3, 5, 7, 6, 8]) tap(g, 'cell', c) }
  it('two teams: best of 3 on 3 x 3, the first move alternates', () => {
    const g = game('three')
    begin(g)
    const [a] = active(g).order
    expect(active(g).board).toHaveLength(9)
    win(g)
    tap(g, 'next')
    expect(active(g).turn).toBe(1)
    for (const c of [0, 3, 6, 4, 1, 5]) tap(g, 'cell', c) // b starts, a takes the middle row
    tap(g, 'next')
    expect([active(g).step, plain(active(g).winners), g.scores]).toEqual(['result', [a], { [a]: 30 }])
  })
  it('two teams level after 3 rounds is a draw: both get the points', () => {
    const g = game('three')
    begin(g)
    for (let round = 0; round < 3; round++) { full(g); tap(g, 'next') }
    expect(active(g).winners).toHaveLength(2)
    expect(g.scores).toEqual({ a: 30, b: 30 })
  })
  it('more teams share one bigger board and take turns; three in a row wins', () => {
    for (const [n, size] of [[3, 4], [4, 5], [6, 7]]) {
      const g = game('three', n)
      begin(g)
      expect(active(g).board).toHaveLength(size * size)
    }
    const g = game('three', 3)
    begin(g)
    const first = active(g).order[0]
    for (const c of [0, 4, 8, 1, 5, 9, 2]) tap(g, 'cell', c)
    tap(g, 'next')
    expect([plain(active(g).winners), g.scores]).toEqual([[first], { [first]: 30 }])
  })
  it('finds lines in every direction on any size', () => {
    const { KruDuels } = engine()
    expect(KruDuels.lines(3)).toHaveLength(8)
    expect(KruDuels.lines(4)).toHaveLength(24)
  })
})

describe('Lucky Draw', () => {
  const type = (g: G, n: number) => { for (const d of String(n)) tap(g, 'key', d); tap(g, 'ok') }
  it('three or more teams: one draw, the closest number wins', () => {
    const g = game('lucky', 3)
    begin(g)
    const [x, y, z] = active(g).order
    type(g, 10); type(g, 55); type(g, 100)
    tap(g, 'draw', undefined, 0.6) // 61
    expect([active(g).target, plain(active(g).winners), g.scores]).toEqual([61, [y], { [y]: 30 }])
    expect([x, z]).not.toContain(y)
  })
  it('the same distance: both get the points', () => {
    const g = game('lucky', 3)
    begin(g)
    const [x, y] = active(g).order
    type(g, 40); type(g, 60); type(g, 99)
    tap(g, 'draw', undefined, 0.49) // 50
    expect(plain(active(g).winners)).toEqual([x, y])
    expect(g.scores).toEqual({ [x]: 30, [y]: 30 })
  })
  it('two teams: best of 3 draws', () => {
    const g = game('lucky', 2)
    begin(g)
    const [x] = active(g).order
    for (let k = 0; k < 2; k++) {
      type(g, 50); type(g, 90)
      tap(g, 'draw', undefined, 0.49)
      expect(active(g).step).toBe('play')
      tap(g, 'next')
    }
    expect([active(g).step, plain(active(g).winners), g.scores]).toEqual(['result', [x], { [x]: 30 }])
  })
  it('only 1 to 100, never a number already taken, and no draw before everyone', () => {
    const g = game('lucky', 3)
    begin(g)
    tap(g, 'key', '0')
    expect(active(g).typed).toBe('')
    tap(g, 'key', '1'); tap(g, 'key', '0'); tap(g, 'key', '0'); tap(g, 'key', '1')
    expect(active(g).typed).toBe('100')
    tap(g, 'ok')
    tap(g, 'draw')
    expect(active(g).target).toBe(0)
    type(g, 100)
    expect([active(g).i, Object.keys(active(g).nums)]).toHaveLength(2)
    expect(active(g).i).toBe(1)
  })
})

describe('Rock-Paper-Scissors is a knockout', () => {
  /** Plays it out, the first team of every match winning. Returns who was in each match. */
  function play(n: number, random = 0) {
    const g = game('rps', n)
    begin(g, random)
    const matches: string[][] = []
    const skipped: string[] = []
    for (let i = 0; i < 60 && active(g).step === 'play'; i++) {
      const a = active(g)
      if (a.phase === 'spin') { tap(g, 'spin', undefined, random); skipped.push(a.lucky); tap(g, 'next') }
      else if (a.phase === 'between') tap(g, 'next')
      else { matches.push(plain(a.pair)); tap(g, 'won', 0); tap(g, 'won', 0) }
      g.req.store = plain(g.req.store) // a reload between any two taps changes nothing
      g.store = g.req.store
    }
    return { g, matches, skipped }
  }
  it('every team plays, one winner, whatever the number of teams', () => {
    for (let n = 2; n <= 10; n++) for (const r of [0, 0.5, 0.99]) {
      const { g, matches } = play(n, r)
      expect(active(g).step, n + ' teams').toBe('result')
      expect(matches).toHaveLength(n - 1)
      expect(new Set(matches.flat()).size).toBe(n)
      expect(active(g).winners).toHaveLength(1)
      expect(Object.values(g.scores)).toEqual([30])
    }
  })
  it('3 and 5 teams: the spinner sends one team straight to the final', () => {
    for (const n of [3, 5]) {
      const { matches, skipped } = play(n)
      expect(skipped).toHaveLength(1)
      const playedBefore = matches.slice(0, -1).flat()
      expect(playedBefore).not.toContain(skipped[0])
      expect(matches[matches.length - 1]).toContain(skipped[0])
    }
  })
  it('an even number needs no spinner for 2 or 4 teams', () => {
    for (const n of [2, 4]) expect(play(n).skipped).toEqual([])
  })
  it('two won throws take a match; the same throw twice changes nothing', () => {
    const g = game('rps')
    begin(g)
    tap(g, 'won', 0); tap(g, 'tie'); tap(g, 'won', 1); tap(g, 'won', 1)
    expect(plain(active(g).winners)).toEqual([active(g).order[1]])
  })
  it('a match saved before the knockout keeps its throws', () => {
    const g = game('rps')
    g.store.active = { game: 'rps', step: 'play', order: ['a', 'b'], who: { a: 'A1', b: 'B1' }, wins: [1, 0], ties: 0 }
    tap(g, 'won', 0)
    expect(plain(active(g).winners)).toEqual(['a'])
  })
})

describe('Higher or Lower', () => {
  it('the next card is never the same number, and stays between A and K', () => {
    const { KruDuels } = engine()
    for (let card = 1; card <= 13; card++) for (let k = 0; k < 12; k++) {
      const n = KruDuels.nextCard(card, () => k / 12)
      expect(n !== card && n >= 1 && n <= 13).toBeTruthy()
    }
  })
  it('two teams: a right call passes the turn, the first miss loses, and every call is announced', () => {
    const g = game('highlow')
    begin(g)
    expect(active(g).cards[0]).toBe(1) // random 0: an A
    tap(g, 'call', 'high', 0.5)
    expect([active(g).turn, active(g).step, active(g).ev.title]).toEqual([1, 'play', 'CORRECT!'])
    tap(g, 'call', 'high', 0) // down to A: wrong
    expect(active(g).ev.title).toBe('WRONG!')
    expect(plain(active(g).winners)).toEqual([active(g).order[0]])
  })
  it('more teams: a miss knocks a team out and the last one in wins', () => {
    const g = game('highlow', 3)
    begin(g)
    const [x, y, z] = active(g).order
    tap(g, 'call', 'low', 0.5) // an A: nothing is lower, so x is out
    expect([plain(active(g).out), active(g).turn]).toEqual([[x], 1])
    tap(g, 'call', 'high', 0) // y misses too
    expect([plain(active(g).winners), g.scores]).toEqual([[z], { [z]: 30 }])
    expect(y).not.toBe(z)
  })
})

describe('Odd One Out', () => {
  const round = (g: G, k: number) => { tap(g, 'shape', active(g).odd); tap(g, 'first', k) }
  it('a wrong number is crossed off; two round wins take it', () => {
    const g = game('odd')
    begin(g)
    tap(g, 'shape', (active(g).odd + 1) % 24)
    expect([active(g).wrong.length, active(g).found]).toEqual([1, false])
    round(g, 1); round(g, 1)
    expect(plain(active(g).winners)).toEqual([active(g).order[1]])
  })
  it('both at the same time: both score, and level after 3 rounds both get the points', () => {
    const g = game('odd')
    begin(g)
    for (let k = 0; k < 3; k++) {
      tap(g, 'shape', active(g).odd)
      tap(g, 'same'); tap(g, 'first', 0); tap(g, 'first', 1); tap(g, 'give')
      if (active(g).step !== 'play') break
    }
    expect(active(g).winners).toHaveLength(2)
    expect(g.scores).toEqual({ a: 30, b: 30 })
  })
})

describe('Dice Push Your Luck duel', () => {
  const stop = (g: G, n: number) => { tap(g, 'roll', undefined, face(n)); tap(g, 'stop') }
  it('every team rolls; a 1 loses the lot; the biggest total wins', () => {
    const g = game('dice-duel', 3)
    begin(g)
    const [, y] = active(g).order
    tap(g, 'stop') // nothing to keep yet
    tap(g, 'roll', undefined, face(6)); tap(g, 'roll', undefined, face(1))
    expect([active(g).turn, active(g).pot]).toEqual([1, [0, 0, 0]])
    stop(g, 5); stop(g, 2)
    expect(active(g).over).toBe(true)
    tap(g, 'finish')
    expect([plain(active(g).winners), g.scores]).toEqual([[y], { [y]: 30 }])
  })
  it('the same total is a draw: both get the points', () => {
    const g = game('dice-duel')
    begin(g)
    stop(g, 4); stop(g, 4)
    tap(g, 'finish')
    expect([active(g).winners.length, g.scores]).toEqual([2, { a: 30, b: 30 }])
  })
})

describe('Dice Push Your Luck for the class', () => {
  const start = (each = false) => {
    const g = game('dice', 3)
    if (each) { g.store.active = null; g.e.KruMini.begin(g.req, () => 0) }
    if (active(g).step === 'pick') begin(g)
    else tap(g, 'go')
    return g
  }
  it('takes turns between one die for everyone and a die for each team', () => {
    const g = game('dice', 3)
    expect([active(g).kind, active(g).step]).toEqual(['one', 'pick'])
    tap(g, 'done')
    g.e.KruMini.begin(g.req, () => 0)
    expect([active(g).kind, active(g).step]).toEqual(['each', 'rules'])
  })
  it('one die: every team gets what the student keeps, once', () => {
    const g = start()
    tap(g, 'roll', undefined, face(5)); tap(g, 'roll', undefined, face(3))
    tap(g, 'stop'); tap(g, 'stop')
    expect([active(g).step, g.scores]).toEqual(['result', { a: 16, b: 16, c: 16 }])
  })
  it('one die: a 1 and nobody gets anything', () => {
    const g = start()
    tap(g, 'roll', undefined, face(5)); tap(g, 'roll', undefined, face(1))
    expect([active(g).step, active(g).pot, g.scores]).toEqual(['result', 0, {}])
  })
  it('own dice: each team keeps or loses its own, and a reload cannot pay twice', () => {
    const g = start(true)
    expect(active(g).kind).toBe('each')
    tap(g, 'roll', 'a', face(6)); tap(g, 'stop', 'a')
    tap(g, 'roll', 'b', face(4)); tap(g, 'roll', 'b', face(1))
    g.req.store = plain(g.store) // what the phone saved
    g.store = g.req.store
    tap(g, 'stop', 'a'); tap(g, 'roll', 'b', face(6))
    tap(g, 'stop', 'c') // stopping with nothing is allowed
    expect([active(g).step, g.scores]).toEqual(['result', { a: 12 }])
  })
})

describe('Santa passes the Challenge on', () => {
  const ctx: Record<string, any> = { document: {} }
  ctx.window = ctx
  createContext(ctx)
  runInContext(read('public/games/christmas-race-board/xmas-stage.js'), ctx)
  const turn = ctx.XmasStage.turnFor as (s: any, id: string, ids: string[], r?: () => number) => string
  it('no team gets a second one until every team has had one, and never two in a row', () => {
    for (let n = 2; n <= 5; n++) {
      let state: any = {}
      const ids = letters.slice(0, n)
      const got: string[] = []
      for (let i = 0; i < 40; i++) {
        got.push(turn(state, ids[(i * i) % n], ids, () => (i % 7) / 7))
        state = plain(state) // survives a reload
      }
      for (let i = 1; i < got.length; i++) expect(got[i]).not.toBe(got[i - 1])
      for (let i = 0; i + n <= got.length; i += n) expect(new Set(got.slice(i, i + n)).size).toBe(n)
    }
  })
  it('the team that landed keeps it when it may', () => {
    const state = {}
    expect(turn(state, 'a', ['a', 'b', 'c'])).toBe('a')
    expect(turn(state, 'a', ['a', 'b', 'c'], () => 0)).toBe('b')
  })
})

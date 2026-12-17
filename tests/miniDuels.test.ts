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

describe('Three-in-a-Row: a tic-tac-toe knockout', () => {
  /** The team that opens takes the top row. */
  const win = (g: G) => { for (const c of [0, 3, 1, 4, 2]) tap(g, 'cell', c) }
  const full = (g: G) => { for (const c of [0, 1, 2, 4, 3, 5, 7, 6, 8]) tap(g, 'cell', c) }
  const spin = (g: G) => { tap(g, 'spin'); tap(g, 'next') }
  it('two teams: straight to one match on 3 x 3; a draw is replayed and the other team opens', () => {
    const g = game('three')
    begin(g)
    const [, b] = active(g).order
    expect([active(g).phase, active(g).board.length, active(g).final]).toEqual(['match', 9, true])
    full(g)
    expect(active(g).ended.winner).toBeNull()
    tap(g, 'next')
    expect([active(g).step, active(g).turn]).toEqual(['play', 1])
    win(g)
    tap(g, 'next')
    expect([active(g).step, plain(active(g).winners), g.scores]).toEqual(['result', [b], { [b]: 30 }])
  })
  it('three teams: two are drawn to play, the third goes to the final', () => {
    const g = game('three', 3)
    begin(g)
    const [x, y, z] = active(g).order
    spin(g)
    tap(g, 'spin')
    expect([plain(active(g).picks), active(g).phase]).toEqual([[x, y], 'spun'])
    tap(g, 'next') // the one left over is shown on its own: it goes to the final
    expect([active(g).phase, active(g).bye, active(g).finalist]).toEqual(['bye', z, z])
    expect(read('public/games/shared/kru-duels.js')).toContain("var spun = a.phase === 'spun' || a.phase === 'bye';") // its button must go on
    tap(g, 'next')
    expect([plain(active(g).pair), active(g).final]).toEqual([[x, y], false])
    win(g); tap(g, 'next')
    expect([plain(active(g).pair), active(g).final]).toEqual([[x, z], true])
    win(g); tap(g, 'next')
    expect(g.scores).toEqual({ [x]: 30 })
  })
  it('five teams: two play, then the other three are drawn and the third goes to the final', () => {
    const g = game('three', 5)
    begin(g)
    spin(g); spin(g)
    expect([active(g).phase, active(g).pool.length]).toEqual(['match', 3])
    win(g); tap(g, 'next')
    spin(g); spin(g)
    expect([active(g).phase, active(g).toFinal, active(g).finalist]).toEqual(['bye', true, active(g).bye])
    const through = active(g).bye
    tap(g, 'next')
    win(g); tap(g, 'next')
    expect([active(g).phase, active(g).final]).toEqual(['match', false]) // the two match winners
    expect(active(g).pair).not.toContain(through)
    win(g); tap(g, 'next')
    expect([active(g).final, active(g).pair.includes(through)]).toEqual([true, true])
    win(g) // tic-tac-toe goes straight to the winner screen
    expect([active(g).step, active(g).winners.length]).toEqual(['result', 1])
  })
  it('three draws in a row in the final: both teams win the points; two are not enough', () => {
    const g = game('three')
    begin(g)
    const both = active(g).order
    for (let i = 0; i < 2; i++) { full(g); expect(active(g).step).toBe('play'); tap(g, 'next') }
    full(g)
    expect([active(g).step, plain(active(g).winners), g.scores]).toEqual(['result', plain(both), { [both[0]]: 30, [both[1]]: 30 }])
  })
  it('draws in a knockout match before the final are just played again', () => {
    const g = game('three', 3)
    begin(g)
    spin(g); spin(g); tap(g, 'next')
    for (let i = 0; i < 4; i++) { full(g); tap(g, 'next') }
    expect([active(g).step, active(g).final, g.scores]).toEqual(['play', false, {}])
  })
  it('from 2 to 6 teams it always ends with one winner', () => {
    for (let n = 2; n <= 6; n++) {
      const g = game('three', n)
      begin(g)
      for (let k = 0; k < 60 && active(g).step === 'play'; k++) {
        if (active(g).phase === 'spin') tap(g, 'spin')
        else if (active(g).phase === 'spun' || active(g).phase === 'bye') tap(g, 'next')
        else { win(g); tap(g, 'next') }
      }
      expect([active(g).step, active(g).winners.length], String(n)).toEqual(['result', 1])
    }
  })
  it('the first pop-up of the real game still shows after a practice', () => {
    const g = game('three')
    tap(g, 'players'); tap(g, 'rules'); tap(g, 'practice')
    win(g)
    const last = active(g).ev.n
    tap(g, 'real')
    win(g)
    expect(active(g).ev.n).toBeGreaterThan(last)
  })
  it('a practice round scores nothing and the real game starts clean', () => {
    const g = game('three', 3)
    tap(g, 'players'); tap(g, 'rules'); tap(g, 'practice')
    expect([active(g).practice, active(g).phase]).toEqual([true, 'match'])
    win(g)
    expect([active(g).practiceDone, active(g).step, g.scores]).toEqual([true, 'play', {}])
    tap(g, 'real')
    expect([active(g).practice, active(g).practiceDone, active(g).phase, active(g).step]).toEqual([undefined, undefined, 'spin', 'play'])
    expect(Object.keys(active(g).who)).toHaveLength(3)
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
      if (a.phase === 'spin') { tap(g, 'spin', undefined, random); tap(g, 'next') }
      else if (a.phase === 'spun') tap(g, 'next')
      else if (a.phase === 'bye') { if (a.toFinal) skipped.push(a.bye); tap(g, 'next') }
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
  it('2 and 4 teams send nobody straight to the final', () => {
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

describe('Odd One Out: one student at a time against the clock', () => {
  /** One turn: Start at 0, tap after `ms` (the right shape unless `miss`), then on to the next. */
  const turn = (g: G, ms: number, miss = false) => {
    const at = (action: string, now: number, value?: number) => g.e.KruMini.act(g.req, action, value === undefined ? undefined : String(value), now, () => 0)
    at('run', 1000)
    at('shape', 1000 + ms, miss ? (active(g).odd + 1) % 24 : active(g).odd)
    at('next', 0)
  }
  it('the fastest wins', () => {
    const g = game('odd', 3)
    begin(g)
    const [, y] = active(g).order
    turn(g, 5000); turn(g, 3000); turn(g, 4000)
    expect([plain(active(g).winners), g.scores]).toEqual([[y], { [y]: 30 }])
  })
  it('one tap only: a wrong shape is no time', () => {
    const g = game('odd', 2)
    begin(g)
    const [x, y] = active(g).order
    turn(g, 100, true); turn(g, 9000)
    expect(active(g).times[x]).toBeNull()
    expect(plain(active(g).winners)).toEqual([y])
  })
  it('a tie plays again, only the tied students', () => {
    const g = game('odd', 3)
    begin(g)
    const [x, y] = active(g).order
    turn(g, 3000); turn(g, 3040); turn(g, 8000) // the same to a tenth
    expect([plain(active(g).queue), active(g).tie, active(g).phase]).toEqual([[x, y], 1, 'ready'])
    turn(g, 4000); turn(g, 2000)
    expect(plain(active(g).winners)).toEqual([y])
  })
  it('nobody finds it: no winner', () => {
    const g = game('odd', 2)
    begin(g)
    turn(g, 100, true); turn(g, 100, true)
    expect([active(g).step, plain(active(g).winners), g.scores]).toEqual(['result', [], {}])
  })
  it('the practice round is for everyone and scores nothing', () => {
    const g = game('odd', 3)
    tap(g, 'players'); tap(g, 'rules'); tap(g, 'practice')
    expect(active(g).phase).toBe('practice')
    tap(g, 'shape', active(g).odd)
    expect([active(g).practiceDone, g.scores]).toEqual([true, {}])
    tap(g, 'real')
    expect([active(g).phase, active(g).i]).toEqual(['ready', 0])
  })
})

describe('Dice Push Your Luck, one roll each (Henry, Dec 17)', () => {
  const roll = (g: G, n: number) => tap(g, 'roll', undefined, face(n))
  const stop = (g: G) => tap(g, 'stop')
  it('one roll per turn, the rolls add up, and the first one is a must', () => {
    const g = game('dice-duel', 3)
    begin(g)
    stop(g) // no roll yet: not allowed
    expect([active(g).turn, plain(active(g).state)]).toEqual([0, ['in', 'in', 'in']])
    roll(g, 6)
    expect(active(g).turn).toBe(1)
    roll(g, 2); roll(g, 3)
    roll(g, 4)
    expect([plain(active(g).pot), active(g).turn]).toEqual([[10, 2, 3], 1])
  })
  it('a 1 puts you out; a stopped player is skipped; the highest total wins', () => {
    const g = game('dice-duel', 3)
    begin(g)
    const [x] = active(g).order
    roll(g, 6); roll(g, 2); roll(g, 3)
    roll(g, 5) // x: 11
    roll(g, 1) // y is out
    stop(g) // z stops on 3
    expect(plain(active(g).state)).toEqual(['in', 'bust', 'kept'])
    expect(active(g).over).toBe(true) // x is the only one rolling and already ahead
    tap(g, 'finish')
    expect([plain(active(g).winners), g.scores]).toEqual([[x], { [x]: 30 }])
  })
  it('the last one rolling carries on while somebody who stopped is ahead', () => {
    const g = game('dice-duel')
    begin(g)
    const [, y] = active(g).order
    roll(g, 2); roll(g, 6)
    roll(g, 2); stop(g) // x 4, y safe on 6
    expect([active(g).over, active(g).turn]).toEqual([false, 0])
    roll(g, 3) // x 7: ahead
    expect(active(g).over).toBe(true)
    tap(g, 'finish')
    expect(plain(active(g).winners)).not.toEqual([y])
  })
  it('one player left wins once they have rolled', () => {
    const g = game('dice-duel')
    begin(g)
    const [, y] = active(g).order
    roll(g, 1)
    expect(active(g).over).toBe(false)
    roll(g, 2)
    expect(active(g).over).toBe(true)
    tap(g, 'finish')
    expect(plain(active(g).winners)).toEqual([y])
  })
  it('the same total is a tie: both get the points; everybody out: nobody does', () => {
    const g = game('dice-duel')
    begin(g)
    roll(g, 4); roll(g, 4); stop(g); stop(g)
    tap(g, 'finish')
    expect([active(g).winners.length, g.scores]).toEqual([2, { a: 30, b: 30 }])
    const h = game('dice-duel')
    begin(h)
    roll(h, 1); roll(h, 1)
    tap(h, 'finish')
    expect([plain(active(h).winners), h.scores]).toEqual([[], {}])
  })
})

describe('Dice Push Your Luck for the class', () => {
  const start = () => {
    const g = game('dice', 3)
    begin(g)
    return g
  }
  it('adds the faces up and pays every team what the total is worth, once', () => {
    const g = start()
    tap(g, 'roll', undefined, face(5)); tap(g, 'roll', undefined, face(3))
    expect(active(g).total).toBe(8)
    tap(g, 'stop'); tap(g, 'stop')
    expect([active(g).step, g.scores]).toEqual(['result', { a: 16, b: 16, c: 16 }])
  })
  it('a 1 and nobody gets anything', () => {
    const g = start()
    tap(g, 'roll', undefined, face(5)); tap(g, 'roll', undefined, face(1))
    expect([active(g).step, active(g).pot, g.scores]).toEqual(['result', 0, {}])
  })
})

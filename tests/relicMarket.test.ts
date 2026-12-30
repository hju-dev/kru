import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'

// the same file the game loads
function load() {
  const window = {} as { RelicLogic: any } // eslint-disable-line @typescript-eslint/no-explicit-any
  runInNewContext(readFileSync(createRequire(import.meta.url).resolve('../public/games/relic-raiders/logic.js'), 'utf8'), { window })
  return window.RelicLogic
}
const L = load()
type Game = any // eslint-disable-line @typescript-eslint/no-explicit-any

const tile = (relic: number, n: number) => ({ type: 'tile', relic, n })
const piece = (relic: number, n: number) => ({ relic, n })
/** A Market with chosen bags, nothing else dug. */
function market(bags: unknown[][], phase = 'market1'): Game {
  return { ...L.newGame(bags.length, 1), phase, bags, chests: bags.map(() => []) }
}
const bags = () => [[tile(1, 2), { type: 'coins', n: 3 }], [tile(0, 4)], [tile(2, 1)]]

describe('Relic Raiders: the Market', () => {
  it('swaps pieces and coins, and Undo takes the deal back without rewinding the clock', () => {
    const g = market(bags())
    const after = L.trade(g, { team: 0, tiles: [piece(1, 2)], coins: 2 }, { team: 1, tiles: [piece(0, 4)] })
    expect(after.bags[0].map((i: Game) => i.relic ?? 'c')).toContain(0)
    expect(after.bags[1].some((i: Game) => i.relic === 1 && i.n === 2)).toBe(true)
    expect([0, 1, 2].map((t) => L.coins(after, t))).toEqual([6, 7, 5])
    const later = L.marketTick(after, 100)
    const undone = L.undo(later)
    expect(undone.bags).toEqual(g.bags)
    expect(L.coins(undone, 0)).toBe(8)
    expect(L.marketLeft(undone)).toBe(L.MARKET_TIME - 100)
  })
  it('refuses a deal a team cannot keep', () => {
    const g = market(bags())
    expect(L.dealProblem(g, { team: 0, tiles: [piece(2, 5)] }, { team: 1 }).why).toBe('tile')
    expect(L.dealProblem(g, { team: 1, coins: 9 }, { team: 0 }).why).toBe('coins')
    expect(L.dealProblem(g, { team: 1 }, { team: 0 }).why).toBe('empty')
    expect(L.dealProblem(g, { team: 1, coins: 1 }, { team: 1 }).why).toBe('same')
    expect(L.dealProblem({ ...g, phase: 'market2' }, { team: 0, turn: true }, { team: 1 }).why).toBe('turn')
    expect(L.trade(g, { team: 1, coins: 9 }, { team: 0 })).toBe(g)
  })
  it('a sold turn is answered by the buyer in Dig 2, once', () => {
    let g = L.trade(market(bags()), { team: 0, turn: true }, { team: 1, coins: 2 })
    expect(L.dealProblem(g, { team: 0, turn: true }, { team: 2 }).why).toBe('turn')
    g = L.next(g)
    expect(g.phase).toBe('dig2')
    expect(L.answering(g)).toBe(1)
    const steal = L.answer(g, false)
    expect(steal.opener).toBe(2) // the next team that is not the buyer
    const next = L.answer(g, true)
    expect(next.opener).toBe(1)
    expect(L.next(L.open(next)).tokens).toEqual({})
  })
  it('a Temple Duel: once a team; a wrong guess or a Shield uses it up', () => {
    const g = market([[{ type: 'coins', n: 3 }], [tile(0, 1)], [{ type: 'power', kind: 'shield' }, tile(0, 2)]])
    const missed = L.challenge(g, 0, 1, 5)
    expect(missed.outcome).toBe('missing')
    expect(L.canDuel(missed.game, 0)).toBe(false)
    const blocked = L.challenge(g, 0, 2, 2)
    expect(blocked.outcome).toBe('shield')
    expect(blocked.game.bags[2]).toEqual([tile(0, 2)])
    const fight = L.challenge(g, 0, 1, 1).game
    expect(L.next(fight)).toBe(fight) // settle the duel first
    expect(L.duelResult(fight, true).bags[0]).toContainEqual(tile(0, 1))
    const lost = L.duelResult(fight, false)
    expect([L.coins(lost, 0), L.coins(lost, 1)]).toEqual([5, 8])
    expect(L.undo(lost).bags).toEqual(g.bags)
    expect(L.canDuel(market([[], [], []]), 0)).toBe(true)
    expect(L.canDuel({ ...market([[], [], []]), paid: { 0: -3 } }, 0)).toBe(false)
  })
  it('the curse shortens the owner’s build and costs the holder points; scores never go below 0', () => {
    let g = market([[tile(1, 1), tile(1, 2)], [], []], 'market2')
    g = L.next(g)
    expect(g.phase).toBe('build')
    expect(g.lost).toEqual({ 1: 30 })
    expect(L.buildTime(g, 1)).toBe(300)
    const results = [{ team: 0, go: 1, done: true, time: 200, limit: 600, correct: 5 }, { team: 1, go: 2, done: false, time: 300, limit: 300, correct: 2 }, { team: 2, go: 1, done: true, time: 100, limit: 600, correct: 5 }]
    const scores = L.scores({ ...g, build: { ...g.build, results } })
    expect(scores.map((s: Game) => s.total)).toEqual([7 + 1 - 6, 2 + 1, 10 + 1])
  })
})

describe('Relic Raiders: what goes to the Sheet', () => {
  const ids = ['a', 'b', 'c', 'd', 'e']
  const finished = (times: (number | null)[], coins: number[] = []) => ({
    ...L.newGame(times.length, 1), phase: 'end', bags: times.map(() => []), paid: Object.fromEntries(times.map((_, t) => [t, (coins[t] ?? 0) - 5])),
    build: { results: times.map((time, team) => ({ team, go: 1, done: time !== null, time: time ?? 600, limit: 600, correct: 0 })) },
  })
  const points = (g: Game, n: number) => L.placePoints(g, ids.slice(0, n)).map((p: Game) => p.points)

  it('gives 5, 3, 2, 1 by final place, ties sharing the place', () => {
    expect(points(finished([100, 200, 300, 400, 500]), 5)).toEqual([5, 3, 2, 1, 1])
    expect(points(finished([null, null, null], [6, 6, 3]), 3)).toEqual([5, 5, 2])
  })
  it('gives nothing when nobody scored or the game is not finished', () => {
    expect(points(finished([null, null, null]), 3)).toEqual([0, 0, 0])
    expect(points(L.newGame(3, 1), 3)).toEqual([0, 0, 0])
  })
})

/** Whole games by computer players: every legal kind of move, at random, through the real rules. */
function play(seed: number) {
  const random = L.rng(seed), teams = 3 + (seed % 3)
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)]
  let g: Game = L.newGame(teams, seed), steps = 0, deals = 0, duels = 0
  const all = [...Array(teams).keys()]
  while (g.phase !== 'end') {
    if (++steps > 3000) throw new Error(`stuck in ${g.phase} ${g.step}, seed ${seed}`)
    if (g.phase === 'build') {
      const stage = g.build.stage
      if (stage === 'ready') g = L.look(g)
      else if (stage === 'look') g = L.begin(L.tick(g, 100), random)
      else if (stage === 'build') {
        for (const s of L.fix(g.build.pieces)) {
          if (random() < 0.2) break
          g = { ...g, build: { ...g.build, pieces: s.pieces } }
        }
        g = L.solved(g.build.pieces) ? L.check(g) : L.tick(g, g.build.left)
      } else g = L.nextTeam(g)
    } else if (L.marketing(g)) {
      for (let k = 0; k < 8; k++) {
        const [a, b] = L.shuffle(all, random)
        const offer = (t: number) => {
          const tiles = g.bags[t].filter((i: Game) => i.type === 'tile' && random() < 0.4)
          return { team: t, tiles, coins: Math.floor(random() * 3), turn: random() < 0.2 }
        }
        const next = L.trade(g, offer(a), offer(b))
        if (next !== g) deals++
        g = next
        if (random() < 0.25) {
          const r = L.challenge(g, a, b, 1 + Math.floor(random() * 5))
          if (r.outcome !== 'refused') duels++
          g = r.outcome === 'fight' ? L.duelResult(r.game, random() < 0.5) : r.game
        }
        if (random() < 0.1) g = L.undo(g) ?? g
      }
      g = L.next(L.marketTick(g, L.MARKET_TIME))
    } else if (g.step === 'ask' || g.step === 'steal') {
      if (g.step === 'steal' && L.whippers(g).length && random() < 0.5) g = L.whip(g, pick(L.whippers(g)))
      g = L.answer(g, random() < 0.65)
    } else if (g.step === 'open') g = L.open(g)
    else g = L.next(g)
    // nothing is ever made or lost by trading
    const items = [...g.bags.flat(), ...g.chests.flat()]
    const tiles = items.filter((i: Game) => i.type === 'tile').map((i: Game) => `${i.relic}-${i.n}`)
    if (new Set(tiles).size !== teams * 5 || tiles.length !== teams * 5) throw new Error(`pieces changed, seed ${seed}`)
    const coinCards = items.filter((i: Game) => i.type === 'coins').length
    const held = all.reduce((sum, t) => sum + L.coins(g, t), 0) + g.chests.flat().filter((i: Game) => i.type === 'coins').length * 3
    if (held !== teams * 5 + coinCards * 3) throw new Error(`coins changed, seed ${seed}`)
    if (all.some((t) => L.coins(g, t) < 0)) throw new Error(`coins below 0, seed ${seed}`)
  }
  return { deals, duels, scores: L.scores(g) }
}

describe('Relic Raiders: whole games by computer players', () => {
  it('600 random games with 3, 4 and 5 teams all reach the final score', () => {
    let deals = 0, duels = 0
    for (let seed = 1; seed <= 600; seed++) {
      const r = play(seed)
      deals += r.deals
      duels += r.duels
      for (const s of r.scores) expect(s.total).toBeGreaterThanOrEqual(0)
    }
    expect(deals).toBeGreaterThan(1000)
    expect(duels).toBeGreaterThan(500)
  }, 60000)
})

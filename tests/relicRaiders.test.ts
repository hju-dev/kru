import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

type Item = { type: 'tile'; relic: number; n: number } | { type: 'coins'; n: number } | { type: 'power'; kind: string }
interface Api {
  RELICS: { id: string; name: string; color: string; symbol: string }[]
  POWERS: string[]
  rng(seed: number): () => number
  deal(teams: number, random: () => number): Item[][]
  draw(chests: Item[][], team: number): { item: Item | null; chests: Item[][] }
  newGame(teams: number, seed: number): Game
  asker(g: Game): number
  answer(g: Game, correct: boolean): Game
  whippers(g: Game): number[]
  whip(g: Game, team: number): Game
  open(g: Game): Game
  next(g: Game): Game
  undo(g: Game): Game | null
  coins(g: Game, team: number): number
  counts(g: Game, team: number): { tiles: number; powers: number; coins: number }
}
interface Game {
  teams: number
  turnsPer: number
  phase: string
  turn: number
  step: string
  opener: number | null
  item: Item | null
  chests: Item[][]
  bags: Item[][]
  history: unknown[]
}
const mod = { exports: {} as unknown as Api }
new Function('module', readFileSync(new URL('../public/games/relic-raiders/logic.js', import.meta.url), 'utf8'))(mod)
const R = mod.exports

const GAMES = 500
const tiles = (chest: Item[]) => chest.filter((i) => i.type === 'tile')

describe.each([3, 4, 5])('Relic Raiders chests, %i teams', (n) => {
  const games = Array.from({ length: GAMES }, (_, seed) => R.deal(n, R.rng(seed)))

  it('no chest can complete its own relic: 3 own tiles, 1 from each of the next two teams', () => {
    for (const chests of games) {
      chests.forEach((chest, i) => {
        const from = tiles(chest).map((t) => (t.relic - i + n) % n)
        expect(from.sort()).toEqual([0, 0, 0, 1, 2])
      })
    }
  })

  it('all 5 tiles of every relic exist exactly once', () => {
    const all = Array.from({ length: n }, (_, o) => [1, 2, 3, 4, 5].map((x) => `${o}:${x}`)).flat().sort()
    for (const chests of games) {
      expect(chests.flatMap(tiles).map((t) => `${t.relic}:${t.n}`).sort()).toEqual(all)
    }
  })

  it('every chest has 8 items: 5 tiles, one 3-coin card and 2 power-ups', () => {
    for (const chests of games) {
      expect(chests).toHaveLength(n)
      for (const chest of chests) {
        expect(chest).toHaveLength(8)
        expect(tiles(chest)).toHaveLength(5)
        expect(chest.filter((i) => i.type === 'coins')).toEqual([{ type: 'coins', n: 3 }])
        expect(chest.filter((i) => i.type === 'power')).toHaveLength(2)
      }
    }
  })

  it('power-ups are spread evenly over the four kinds', () => {
    for (const chests of games) {
      const kinds = chests.flat().flatMap((i) => (i.type === 'power' ? [i.kind] : []))
      const counts = R.POWERS.map((p) => kinds.filter((k) => k === p).length)
      expect(counts.reduce((a, b) => a + b)).toBe(n * 2)
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1)
    }
  })

  it('which numbers are given away changes between games, and draw order too', () => {
    const given = new Set(games.map((chests) => chests.flatMap((c, i) => tiles(c).filter((t) => t.relic !== i && t.relic === 0).map((t) => t.n)).sort().join()))
    expect(given.size).toBe(10) // every possible pair out of 5 turns up
    expect(new Set(games.map((chests) => chests[0][0].type))).toEqual(new Set(['tile', 'coins', 'power']))
  })

  it('a chest empties one item at a time without changing the earlier list', () => {
    const start = games[0]
    const before = JSON.stringify(start)
    let chests = start
    const out: Item[] = []
    for (let k = 0; k < 8; k++) {
      const r = R.draw(chests, 1)
      out.push(r.item!)
      chests = r.chests
    }
    expect(out).toEqual(start[1])
    expect(chests[1]).toEqual([])
    expect(R.draw(chests, 1).item).toBeNull()
    expect(JSON.stringify(start)).toBe(before)
    // undo = go back to the earlier list: the same item comes out again
    expect(R.draw(start, 1).item).toEqual(out[0])
  })
})

describe('Relic Raiders setup', () => {
  it('refuses 2 or 6 teams', () => {
    for (const n of [0, 2, 6, 3.5]) expect(() => R.deal(n, R.rng(1))).toThrow()
  })

  it('has five relics, each with its own color and symbol', () => {
    expect(R.RELICS.map((r) => r.name)).toEqual(['Sun', 'Serpent', 'Moon', 'Eagle', 'Star'])
    expect(new Set(R.RELICS.map((r) => r.color)).size).toBe(5)
    expect(new Set(R.RELICS.map((r) => r.symbol)).size).toBe(5)
  })
})

/** Plays one turn: right answer, open, next. */
const win = (g: Game) => R.next(R.open(R.answer(g, true)))
const phase = (g: Game, name: string) => {
  while (g.phase === name) g = win(g)
  return g
}

describe('Relic Raiders dig rounds', () => {
  it('a right answer opens the asking team\'s own chest', () => {
    const g = R.newGame(4, 1)
    const o = R.open(R.answer(g, true))
    expect(o.step).toBe('shown')
    expect(o.item).toEqual(g.chests[0][0])
    expect(o.bags[0]).toEqual([g.chests[0][0]])
    expect(R.next(o)).toMatchObject({ turn: 1, step: 'ask' })
  })

  it('a wrong answer gives the next team one steal, from its own chest', () => {
    const g = R.newGame(3, 2)
    const steal = R.answer(g, false)
    expect(steal).toMatchObject({ step: 'steal', opener: 1, turn: 0 })
    expect(R.open(R.answer(steal, true)).bags[1]).toEqual([g.chests[1][0]])
    // a wrong steal ends the turn: no third team
    expect(R.answer(steal, false)).toMatchObject({ step: 'ask', turn: 1 })
  })

  it('goes dig 1, market 1, dig 2, last dig, market 2, build, and every item comes out', () => {
    for (const n of [3, 4, 5]) {
      let g = R.newGame(n, n)
      let turns = 0
      while (g.phase === 'dig1') {
        expect(R.asker(g)).toBe(turns % n)
        g = R.answer(R.answer(g, false), false) // a wrong steal moves straight on
        turns++
      }
      expect(turns).toBe(3 * n)
      expect(g.phase).toBe('market1')
      g = R.next(g)
      expect(g).toMatchObject({ phase: 'dig2', turn: 0 })
      g = phase(g, 'dig2')
      expect(g.phase).toBe('lastdig')
      while (g.phase === 'lastdig') g = R.next(R.open(g))
      expect(g.phase).toBe('market2')
      expect(g.chests.flat()).toEqual([])
      expect(g.bags.flat()).toHaveLength(n * 8)
      expect(R.next(g).phase).toBe('build')
    }
  })

  it('a Whip takes the steal and is used up', () => {
    const g = R.newGame(4, 5)
    g.bags[3] = [{ type: 'power', kind: 'whip' }]
    g.bags[1] = [{ type: 'power', kind: 'whip' }] // the team already stealing has no use for one
    const steal = R.answer(g, false)
    expect(R.whippers(steal)).toEqual([3])
    const used = R.whip(steal, 3)
    expect(used).toMatchObject({ step: 'steal', opener: 3 })
    expect(used.bags[3]).toEqual([])
    expect(R.whippers(used)).toEqual([])
    expect(R.undo(used)!.bags[3]).toHaveLength(1)
  })

  it('undo takes back a draw or an answer, and the same item comes out again', () => {
    const g = R.newGame(3, 9)
    const shown = R.open(R.answer(g, true))
    const back = R.undo(R.next(shown))!
    expect(back).toMatchObject({ step: 'open', turn: 0 })
    expect(back.bags[0]).toEqual([])
    expect(R.open(back).item).toEqual(shown.item)
    expect(R.undo(back)).toMatchObject({ step: 'ask', turn: 0 })
    expect(R.undo(R.undo(back)!)).toBeNull()
  })

  it('a right answer with an empty chest wins nothing', () => {
    const g = R.newGame(3, 4)
    g.chests[0] = []
    const o = R.open(R.answer(g, true))
    expect(o).toMatchObject({ step: 'shown', item: null })
    expect(R.next(o).turn).toBe(1)
  })

  it('counts 5 starting coins plus the coin card', () => {
    const g = R.newGame(3, 1)
    expect(R.coins(g, 0)).toBe(5)
    g.bags[0] = [{ type: 'coins', n: 3 }, { type: 'power', kind: 'shield' }]
    expect(R.counts(g, 0)).toEqual({ tiles: 0, powers: 1, coins: 8 })
  })
})

interface Piece { n: number; turn: number; back: boolean }
interface Result { team: number; done: boolean; time: number; limit: number; correct: number; rank?: number }
interface Build { team: number; stage: string; pieces: Piece[]; left: number; limit: number; results: Result[] }
type BG = Game & { build: Build; lost?: number[] }
const B = mod.exports as unknown as {
  rng: Api['rng']
  newGame(teams: number, seed: number): BG
  skipToBuild(g: BG): BG
  look(g: BG): BG
  begin(g: BG, random: () => number): BG
  scramble(random: () => number): Piece[]
  solved(p: Piece[]): boolean
  rotate(g: BG, i: number): BG
  flip(g: BG, i: number): BG
  swap(g: BG, i: number, j: number): BG
  check(g: BG): BG
  tick(g: BG, tenths: number): BG
  nextTeam(g: BG): BG
  lookTime(g: BG, team: number): number
  buildTime(g: BG, team: number): number
  inPlace(p: BG['build']['pieces'][number], i: number): boolean
  fix(pieces: BG['build']['pieces']): { kind: string; i: number; j?: number; pieces: BG['build']['pieces'] }[]
  ranking(r: Result[]): Result[]
}
/** A team at the building board, with no power-ups. */
const building = () => {
  const g = B.skipToBuild(B.newGame(3, 1))
  g.bags = g.bags.map((bag) => bag.filter((i) => i.type !== 'power'))
  return B.begin(B.look(g), B.rng(2))
}
/** Puts every piece right using only the three moves a student has. */
const solve = (g: BG) => {
  for (let i = 0; i < 5; i++) {
    g = B.swap(g, i, g.build.pieces.findIndex((p) => p.n === i + 1))
    if (g.build.pieces[i].back) g = B.flip(g, i)
    while (g.build.pieces[i].turn) g = B.rotate(g, i)
  }
  return g
}

describe('Relic Raiders building', () => {
  it('practice gives every team all its items', () => {
    const g = B.skipToBuild(B.newGame(4, 3))
    expect(g.phase).toBe('build')
    expect(g.chests.flat()).toEqual([])
    expect(g.bags.flat()).toHaveLength(32)
  })

  it('never lays the pieces out already solved, and uses every turn and both faces', () => {
    const seen = new Set<string>()
    for (let seed = 0; seed < 2000; seed++) {
      const p = B.scramble(B.rng(seed))
      expect(B.solved(p)).toBe(false)
      expect(p.map((x) => x.n).sort()).toEqual([1, 2, 3, 4, 5])
      p.forEach((x) => seen.add(`${x.turn}${x.back}`))
    }
    expect(seen.size).toBe(8)
  })

  it('15 s to look and 60 s to build; a Compass, an Hourglass and the Curse change them', () => {
    const g = B.skipToBuild(B.newGame(3, 1))
    g.bags = [[], [{ type: 'power', kind: 'compass' }, { type: 'power', kind: 'hourglass' }], []]
    expect([B.lookTime(g, 0), B.buildTime(g, 0)]).toEqual([150, 600])
    expect([B.lookTime(g, 1), B.buildTime(g, 1)]).toEqual([250, 750])
    g.lost = [30, 0, 99]
    expect(B.buildTime(g, 0)).toBe(300)
    expect(B.buildTime(g, 2)).toBe(150) // never less than 15 s
  })

  it('the blueprint does not start the build clock by running out', () => {
    let g = B.look(B.skipToBuild(B.newGame(3, 1)))
    g = B.tick(g, 999)
    expect(g.build).toMatchObject({ stage: 'look', left: 0 })
  })

  it('a right Check finishes with the time used', () => {
    let g = solve(building())
    g = B.check(B.tick(g, 250))
    expect(g.build.stage).toBe('done')
    expect(g.build.results).toHaveLength(1)
    expect(g.build.results[0]).toMatchObject({ team: 0, go: 1, done: true, time: 250, limit: 600, correct: 5 })
  })

  it('a wrong Check takes 5 s off the clock and the team keeps building', () => {
    let g = B.swap(solve(building()), 0, 1)
    g = B.check(B.tick(g, 100))
    expect(g.build).toMatchObject({ stage: 'build', left: 450 })
    g = B.check(B.swap(g, 0, 1))
    expect(g.build.results[0]).toMatchObject({ done: true, time: 150 })
  })

  it('a wrong Check with under 5 s left ends the turn', () => {
    let g = B.swap(solve(building()), 0, 1)
    g = B.check(B.tick(g, 570))
    expect(g.build).toMatchObject({ stage: 'done', left: 0 })
    expect(g.build.results[0]).toMatchObject({ done: false, correct: 3, time: 600 })
  })

  it('Mirror flips left to right as seen: a turned piece turns the other way', () => {
    let g = building()
    g = B.rotate(g, 0)
    const was = g.build.pieces[0]
    g = B.flip(g, 0)
    expect(g.build.pieces[0]).toEqual({ n: was.n, turn: (4 - was.turn) % 4, back: !was.back })
    expect(B.flip(g, 0).build.pieces[0]).toEqual(was)
  })

  it('out of time counts the pieces in place, then the next team, then the end', () => {
    let g = B.tick(solve(building()), 600)
    expect(g.build.results[0]).toMatchObject({ done: true, correct: 5 }) // built but not checked
    for (let t = 1; t < 3; t++) {
      g = B.nextTeam(g)
      expect(g.build).toMatchObject({ team: t, stage: 'ready' })
      g = B.tick(B.begin(B.look(g), B.rng(t)), 9999)
    }
    expect(B.nextTeam(g).build).toMatchObject({ go: 2, team: 1, stage: 'ready' })
  })

  it('Reveal: the moves solve any board and leave right pieces alone', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const pieces = B.scramble(B.rng(seed))
      const right = pieces.map((p, i) => (B.inPlace(p, i) ? i : -1)).filter((i) => i > -1)
      const steps = B.fix(pieces)
      expect(B.solved(steps[steps.length - 1].pieces)).toBe(true)
      for (const s of steps) expect(right).not.toContain(s.i)
      for (const s of steps) if (s.kind === 'swap') expect(right).not.toContain(s.j)
    }
    expect(B.fix([1, 2, 3, 4, 5].map((n) => ({ n, turn: 0, back: false })))).toEqual([])
  })

  it('a second go keeps the pieces and locks the right ones; then the game ends', () => {
    let g = solve(building())
    g = B.swap(g, 0, 1) // two wrong, three right
    g = B.tick(g, 600)
    expect(g.build.results[0]).toMatchObject({ done: false, correct: 3, go: 1 })
    const left = g.build.pieces
    for (let t = 1; t < 3; t++) g = B.check(solve(B.begin(B.look(B.nextTeam(g)), B.rng(t))))
    g = B.begin(B.look(B.nextTeam(g)), B.rng(9))
    expect(g.build).toMatchObject({ go: 2, team: 0, locked: [2, 3, 4] })
    expect(g.build.pieces).toEqual(left)
    expect(B.rotate(g, 2)).toBe(g)
    expect(B.flip(g, 3)).toBe(g)
    expect(B.swap(g, 0, 4)).toBe(g)
    g = B.check(B.swap(g, 0, 1))
    expect(g.build.results).toHaveLength(3)
    expect(g.build.results.find((r) => r.team === 0)).toMatchObject({ done: true, go: 2 })
    expect(B.nextTeam(g).phase).toBe('end') // only one second go
    expect(B.ranking(g.build.results).map((r) => r.team)).toEqual([1, 2, 0])
  })

  it('ranks by the share of the time used, then by pieces in place, with shared places', () => {
    const r = (team: number, done: boolean, time: number, limit: number, correct: number) => ({ team, done, time, limit, correct })
    const out = B.ranking([r(0, false, 600, 600, 1), r(1, true, 300, 600, 5), r(2, true, 300, 750, 5), r(3, false, 600, 600, 3), r(4, true, 225, 450, 5)])
    expect(out.map((x) => [x.team, x.rank])).toEqual([[2, 1], [1, 2], [4, 2], [3, 4], [0, 5]])
  })
})

describe('Relic Raiders art', () => {
  const win: { RelicArt?: { piece(r: { symbol: string; color: string }, i: number, n: number, back: boolean): string } } = {}
  new Function('window', readFileSync('public/games/relic-raiders/art.js', 'utf8'))(win)
  const relics = ['sun', 'serpent', 'moon', 'eagle', 'star'].map((symbol) => ({ symbol, color: '#123456' }))

  it('every piece of every relic changes when flipped: the back is its mirror picture', () => {
    for (let r = 0; r < 5; r++)
      for (let n = 1; n <= 5; n++) {
        const front = win.RelicArt!.piece(relics[r], r, n, false)
        const back = win.RelicArt!.piece(relics[r], r, n, true)
        expect(back).not.toBe(front)
        expect(back).toContain('scale(-1 1)')
      }
  })
})

describe('Relic Raiders: rule clips (Henry, Dec 31)', () => {
  it('every clip slide has its recording; the building rules wait for the first time', async () => {
    const { existsSync, readFileSync } = await import('node:fs')
    const at = (path: string) => new URL(`../public/games/relic-raiders/${path}`, import.meta.url)
    const intro = JSON.parse(readFileSync(at('content.json'), 'utf8')).intro as { clip?: string; later?: string }[]
    const clips = intro.filter((s) => s.clip)
    expect(clips.map((s) => s.clip)).toEqual(['dig', 'steal', 'whip', 'deal', 'duel', 'build', 'second'].map((n) => `demos/${n}.mp4`))
    for (const s of clips) expect(existsSync(at(s.clip!)), s.clip).toBe(true)
    expect(clips.filter((s) => s.later).map((s) => s.later)).toEqual(['market', 'market', 'build', 'second'])
    const app = readFileSync(at('app.js'), 'utf8')
    expect(app).toContain("teach((g.build.go || 1) > 1 ? 'second' : 'build')")
    expect(app).toContain('!s.later')
  })
})

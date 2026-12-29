import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// InAuction (Henry, Dec 29): the auction rules and the starter items.
type Item = { id: string; name: string; desc: string; value: number; art: string; mine?: boolean }
type State = { phase: string; gold: Record<string, number>; won: Record<string, string[]>; price: number; holder: string | null; left: number; bag: string[]; lot: number; lots: number; order: string[] }
type Logic = {
  CFG: { startGold: number; open: number; maxName: number; maxDesc: number; maxValue: number }
  fresh: (ids: string[], o?: object) => State
  canBid: (S: State, id: string, tiers: string[]) => boolean
  spin: (S: State, ids: string[], tiers: string[], r?: () => number) => { id: string; bag: string[] } | null
  win: (S: State, id: string, tier: string) => void
  hammer: (S: State, item: { id: string; value: number }) => { team: string | null; price: number }
  nextLot: (S: State) => void
  order: (items: Item[], seen: string[], r?: () => number) => string[]
  placePoints: (S: State, ids: string[]) => { teamId: string; points: number }[]
  clean: (raw: object, arts: string[]) => { item?: Item; error?: string }
  exportText: (list: Item[]) => string
  importText: (list: Item[], text: string, arts: string[]) => { list?: Item[]; added?: number; error?: string }
}
const read = (p: string) => readFileSync(`public/games/in-auction/${p}`, 'utf8')
const mod = { exports: {} as unknown }
new Function('module', read('logic.js'))(mod)
const L = mod.exports as Logic
const TIERS = ['easy', 'regular', 'hard', 'impossible']
const ids = ['t1', 't2', 't3']

describe('InAuction bidding', () => {
  it('a right answer raises the price and takes the item; the hammer pays the price and gives the value', () => {
    const S = L.fresh(ids)
    L.win(S, 't1', 'regular')
    L.win(S, 't2', 'hard')
    expect(S.price).toBe(L.CFG.open + 200 + 400)
    expect(S.holder).toBe('t2')
    L.hammer(S, { id: 'duck', value: 3000 })
    expect(S.gold).toEqual({ t1: 5000, t2: 5000 - 800 + 3000, t3: 5000 })
    expect(S.won.t2).toEqual(['duck'])
  })
  it('a worthless item costs the holder, and no bid means no sale', () => {
    const S = L.fresh(ids)
    L.win(S, 't3', 'easy')
    L.hammer(S, { id: 'sock', value: 0 })
    expect(S.gold.t3).toBe(5000 - 300)
    const none = L.fresh(ids)
    expect(L.hammer(none, { id: 'x', value: 9 }).team).toBeNull()
    expect(none.gold).toEqual({ t1: 5000, t2: 5000, t3: 5000 })
  })
  it('the holder cannot outbid itself, and nobody goes into debt', () => {
    const S = L.fresh(ids)
    L.win(S, 't1', 'easy')
    expect(L.canBid(S, 't1', TIERS)).toBe(false)
    S.gold.t2 = S.price + 99
    expect(L.canBid(S, 't2', TIERS)).toBe(false)
    S.gold.t2 = S.price + 100
    expect(L.canBid(S, 't2', TIERS)).toBe(true)
  })
  it('a late bid puts the clock back to 10 seconds, an early one leaves it', () => {
    const S = L.fresh(ids)
    S.left = 3000
    L.win(S, 't1', 'easy')
    expect(S.left).toBe(10000)
    S.left = 60000
    L.win(S, 't2', 'easy')
    expect(S.left).toBe(60000)
  })
  it('the wheel gives every team a turn before any team gets a second one, and skips the holder', () => {
    const S = L.fresh(ids)
    const seen: string[] = []
    for (let i = 0; i < 3; i++) {
      const r = L.spin(S, ids, TIERS)!
      S.bag = r.bag
      seen.push(r.id)
    }
    expect([...seen].sort()).toEqual(ids)
    S.holder = 't1'
    for (let i = 0; i < 20; i++) expect(L.spin(S, ids, TIERS)!.id).not.toBe('t1')
    S.gold = { t1: 5000, t2: 0, t3: 0 }
    expect(L.spin(S, ids, TIERS)).toBeNull()
  })
  it('ends after the last lot', () => {
    const S = L.fresh(ids, { lots: 2 })
    S.order = ['a', 'b', 'c']
    L.nextLot(S)
    expect(S.phase).toBe('ready')
    L.nextLot(S)
    expect(S.phase).toBe('over')
  })
  it('shows unseen items first, and Henry’s own before the built-in ones', () => {
    const item = (id: string, mine = false) => ({ id, name: id, desc: '', value: 1, art: 'box', mine })
    const order = L.order([item('old'), item('new'), item('mine', true)], ['old'])
    expect(order).toEqual(['mine', 'new', 'old'])
  })
  it('gives place points 5/3/2 with shared places, and nothing when nothing sold', () => {
    const S = L.fresh(ids)
    expect(L.placePoints(S, ids).map((p) => p.points)).toEqual([0, 0, 0])
    S.won.t1 = ['a']
    S.gold = { t1: 9000, t2: 5000, t3: 5000 }
    expect(L.placePoints(S, ids).map((p) => p.points)).toEqual([5, 3, 3])
  })
})

describe('InAuction items', () => {
  const arts = [...read('art.js').matchAll(/^ {4}([a-z]+): \{ label:/gm)].map((m) => m[1])
  const starter = (JSON.parse(read('items.json')) as { items: Item[] }).items
  it('has enough starter items, all within the limits, each with a picture', () => {
    expect(arts.length).toBeGreaterThanOrEqual(12)
    expect(starter.length).toBeGreaterThanOrEqual(24)
    expect(new Set(starter.map((i) => i.id)).size).toBe(starter.length)
    for (const i of starter) {
      expect(i.name.length, i.name).toBeLessThanOrEqual(L.CFG.maxName)
      expect(i.desc.length, i.name).toBeLessThanOrEqual(L.CFG.maxDesc)
      expect(i.value, i.name).toBeLessThanOrEqual(L.CFG.maxValue)
      expect(arts, i.name).toContain(i.art)
    }
  })
  it('checks what is typed in', () => {
    expect(L.clean({ name: '', value: 5 }, arts).error).toBeTruthy()
    expect(L.clean({ name: 'Duck', value: 'lots' }, arts).error).toBeTruthy()
    expect(L.clean({ name: 'Duck', value: '' }, arts).error).toBeTruthy()
    expect(L.clean({ name: 'Duck', value: '10,000', art: 'nope' }, arts).item).toMatchObject({ value: 10000, art: 'box', mine: true })
  })
  it('moves items to another phone and merges by name', () => {
    const a = L.clean({ name: 'Duck', value: 5, art: 'duck' }, arts).item!
    const text = L.exportText([a])
    const newer = L.clean({ name: 'duck', value: 9 }, arts).item!
    const got = L.importText([newer], text, arts)
    expect(got.list).toHaveLength(1)
    expect(got.list![0].value).toBe(5)
    expect(L.importText([], 'hello', arts).error).toBeTruthy()
  })
})

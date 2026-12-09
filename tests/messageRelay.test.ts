import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import games from '../games.json'
import { unitsFor } from '../src/lib/units'

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

interface State {
  i: number; stage: string; who: string | null; helper: string | null; pts: number; goal: number; count: number; done: number
  celebrated: boolean; mq: string[]; hq: string[]; hist: string[]; out: { pts: number } | null
}
interface Api {
  fresh(count: number, goal?: number): State
  tap(S: State, what: string): number | null
  chosen(S: State, role: string, id: string): boolean
  undo(S: State): number | null
  reached(S: State): boolean
  helpers(ids: string[], messenger: string | null): string[]
  scores(ids: string[], pts: number): { teamId: string; points: number }[]
  cardsOf(pack: unknown): { id: number }[]
  POINTS: Record<string, number>
}
const mod = { exports: {} as unknown as Api }
new Function('module', read('public/games/message-relay/relay.js'))(mod)
const R = mod.exports

type Card = { id: number; who: string; direct: string; type: string; model: string; also_accept: string[] }
const pack = JSON.parse(read('public/units/m3-u8-requests-commands.json')) as { id: string; goal: number; cards: Card[]; games: string[] }

describe('Message Relay: the Unit 8 pack', () => {
  it('has the 16 cards in the order given, with the goal of 24', () => {
    expect(pack.cards.map((c) => c.id)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1))
    expect(R.cardsOf(pack).map((c) => c.id)).toEqual(pack.cards.map((c) => c.id))
    expect(pack.goal).toBe(24)
    expect(pack.cards.length * R.POINTS.correct).toBe(32) // the maximum
    for (const c of pack.cards) {
      expect(c.who && c.direct && c.model, String(c.id)).toBeTruthy()
      expect(['request', 'command', 'request_neg', 'command_neg']).toContain(c.type)
      // a request has "asked", a command has "told"; a negative one has "not to"
      expect(c.model, String(c.id)).toMatch(c.type.startsWith('request') ? /\basked\b/ : /\btold\b/)
      expect(/\bnot to\b/.test(c.model), String(c.id)).toBe(c.type.endsWith('_neg'))
    }
  })
  it('is offered for M.3/2 and M.3/3 only, and only to Message Relay', () => {
    const ids = (cls: string) => unitsFor('M.3', 'message-relay', cls).map((u) => u.id)
    expect(ids('M.3/2')).toContain(pack.id)
    expect(ids('M.3/3')).toContain(pack.id)
    expect(ids('m.3 / 3')).toContain(pack.id)
    expect(ids('M.3/1')).not.toContain(pack.id)
    expect(unitsFor('M.2', 'message-relay', 'M.2/2')).toEqual([])
    expect(unitsFor('M.3', 'quiz-battle', 'M.3/2').map((u) => u.id)).not.toContain(pack.id)
    expect(pack.games).toEqual(['message-relay'])
  })
})

describe('Message Relay: the game entry', () => {
  const g = (games as { slug: string; section: string; modes: string[]; units?: boolean; results?: string; classTool?: boolean }[]).find((x) => x.slug === 'message-relay')!
  it('is a Speaking game for the whole class that uses a pack and saves like 20 Questions (whole class, only scored students)', () => {
    expect(g.section).toBe('speaking')
    expect(g.modes).toEqual(['solo'])
    expect(g.units).toBe(true)
    expect(g.results).toBe('scored')
  })
  it('has no student names in its code', () => {
    for (const f of ['app.js', 'relay.js', 'style.css', 'index.html', 'content.json']) {
      expect(read(`public/games/message-relay/${f}`), f).not.toMatch(/\b(Mint|Beam|Tom|Ava|Ruth|Luis|Nora|Ellie)\b/)
    }
  })
})

/** Plays one card from the start of the card: returns the state after each tap. */
function toSay(S: State, id = 'a') { R.chosen(S, 'messenger', id) }

describe('Message Relay: scoring', () => {
  it('Correct = +2', () => {
    const S = R.fresh(16)
    toSay(S)
    expect(R.tap(S, 'correct')).toBe(2)
    expect(S.pts).toBe(2)
    expect(S.stage).toBe('result')
  })
  it('Almost: the same student tries again. Correct = +1, otherwise the model is shown with +0', () => {
    let S = R.fresh(16)
    toSay(S)
    expect(R.tap(S, 'almost')).toBe(0)
    expect(S.stage).toBe('retry')
    expect(S.who).toBe('a')
    expect(R.tap(S, 'right')).toBe(1)
    expect(S.pts).toBe(1)
    S = R.fresh(16)
    toSay(S)
    R.tap(S, 'almost')
    expect(R.tap(S, 'wrong')).toBe(0)
    expect(S.stage).toBe('model') // the model is shown straight away
    expect(S.pts).toBe(0)
  })
  it('Miss: a Helper is picked; Helper correct = +1, otherwise +0 and the model', () => {
    let S = R.fresh(16)
    toSay(S)
    R.tap(S, 'miss')
    expect(S.stage).toBe('hpick')
    expect(R.chosen(S, 'helper', 'b')).toBe(true)
    expect(R.tap(S, 'right')).toBe(1)
    expect(S.out).toMatchObject({ pts: 1, by: 'helper' })
    S = R.fresh(16)
    toSay(S)
    R.tap(S, 'miss')
    R.chosen(S, 'helper', 'b')
    expect(R.tap(S, 'wrong')).toBe(0)
    expect(S.stage).toBe('model')
  })
  it('the Helper is never the Messenger', () => {
    expect(R.helpers(['a', 'b', 'c'], 'b')).toEqual(['a', 'c'])
    expect(R.helpers(['a'], 'a')).toEqual([]) // a class of one: no helper, the model is shown with +0
    const S = R.fresh(16)
    toSay(S)
    R.tap(S, 'miss')
    expect(R.tap(S, 'nohelper')).toBe(0)
    expect(S.stage).toBe('model')
  })
  it('taps that do not fit the stage do nothing', () => {
    const S = R.fresh(16)
    expect(R.tap(S, 'correct')).toBeNull() // nobody has been picked yet
    expect(R.chosen(S, 'helper', 'b')).toBe(false)
    toSay(S)
    expect(R.tap(S, 'next')).toBeNull()
    expect(R.tap(S, 'reveal')).toBeNull()
  })
  it('Reveal then Next goes to the next card, in order; the last card finishes', () => {
    const S = R.fresh(2)
    toSay(S)
    R.tap(S, 'correct')
    expect(R.tap(S, 'next')).toBeNull() // reveal first
    R.tap(S, 'reveal')
    expect(S.stage).toBe('model')
    R.tap(S, 'next')
    expect(S).toMatchObject({ i: 1, stage: 'pick', who: null, helper: null })
    toSay(S, 'b')
    R.tap(S, 'correct')
    R.tap(S, 'reveal')
    R.tap(S, 'next')
    expect(S.stage).toBe('finished')
    expect(S.done).toBe(2)
  })
  it('a perfect game is 32 points and every present student gets the class points', () => {
    const S = R.fresh(16)
    for (let i = 0; i < 16; i++) { toSay(S); R.tap(S, 'correct'); R.tap(S, 'reveal'); R.tap(S, 'next') }
    expect(S.pts).toBe(32)
    expect(R.scores(['s1', 's2'], S.pts)).toEqual([{ teamId: 's1', points: 32 }, { teamId: 's2', points: 32 }])
  })
})

describe('Message Relay: the goal and Undo', () => {
  it('the goal celebrates once, and Undo takes it back so it can celebrate again', () => {
    const S = R.fresh(16, 4)
    toSay(S); R.tap(S, 'correct'); expect(R.reached(S)).toBe(false); R.tap(S, 'reveal'); R.tap(S, 'next')
    toSay(S); R.tap(S, 'correct')
    expect(R.reached(S)).toBe(true)
    expect(R.reached(S)).toBe(false)
    expect(R.undo(S)).toBe(-2) // points taken back from everyone
    expect(S.pts).toBe(2)
    expect(S.celebrated).toBe(false)
    R.tap(S, 'correct')
    expect(R.reached(S)).toBe(true)
  })
  it('Undo covers the Almost retry and the Helper steps, not only points', () => {
    const S = R.fresh(16)
    toSay(S)
    R.tap(S, 'almost')
    expect(R.undo(S)).toBe(0)
    expect(S.stage).toBe('say')
    R.tap(S, 'miss')
    R.chosen(S, 'helper', 'b')
    R.tap(S, 'right')
    expect(S.pts).toBe(1)
    expect(R.undo(S)).toBe(-1)
    expect(S).toMatchObject({ stage: 'help', helper: 'b', pts: 0 })
    R.undo(S)
    expect(S).toMatchObject({ stage: 'hpick', helper: null })
    R.undo(S)
    R.undo(S)
    expect(S).toMatchObject({ stage: 'pick', who: null })
    expect(R.undo(S)).toBeNull() // nothing left
  })
  it('Undo gives the picker queue back as it was before the pick', () => {
    const S = R.fresh(16)
    S.mq = ['x']
    toSay(S, 'a')
    S.mq = ['x', 'a']
    expect(R.undo(S)).toBe(0)
    expect(S.mq).toEqual(['x'])
  })
  it('the history is kept short', () => {
    const S = R.fresh(1000)
    for (let i = 0; i < 100; i++) { toSay(S); R.tap(S, 'correct'); R.tap(S, 'reveal'); R.tap(S, 'next') }
    expect(S.hist.length).toBeLessThanOrEqual(80)
  })
})

describe('Message Relay: the screen', () => {
  const html = read('public/games/message-relay/index.html')
  const js = read('public/games/message-relay/app.js')
  it('has the controls the brief asks for', () => {
    expect(html).toContain('id="undo"')
    expect(html).toContain('id="end"')
    expect(js).toContain("Correct +2")
    expect(js).toContain("'Almost'")
    expect(js).toContain("'Miss'")
    expect(js).toContain('KruPicker.member')
  })
  it('shows the request / command reminder on the first screen', () => {
    const c = JSON.parse(read('public/games/message-relay/content.json')) as { reminder: string[][] }
    expect(c.reminder).toEqual([
      ['Request (please)', 'asked + person + (not) to + verb'],
      ['Command', 'told + person + (not) to + verb'],
    ])
    expect(js).toContain('reminderHtml()')
  })
  it('does not show the model before the reveal and keeps the Name Picker, not its own copy', () => {
    expect(js).toMatch(/revealed = stage === 'model'/)
    expect(js).not.toMatch(/Math\.random\(\)\s*\*\s*students/)
  })
})

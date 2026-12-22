/* eslint-disable @typescript-eslint/no-explicit-any -- the Sheet replies are loose JSON */
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { beforeEach, describe, expect, it } from 'vitest'
import { FakeSheet, fakeGoogle } from './fakeSheet'

const code = readFileSync(new URL('../apps-script/Code.gs', import.meta.url), 'utf8')

let sheets: Record<string, FakeSheet>
let sandbox: Record<string, unknown>
/** A public call: no key at all. */
let pub: (body: object) => Record<string, any>

beforeEach(() => {
  sheets = {
    Study: new FakeSheet('Study', ['Class', 'No', 'Nickname', 'Best', 'Runs', 'Correct', 'Answered', 'LastPlayed', 'Badges', 'LastRunId']),
  }
  sandbox = { ...fakeGoogle(Object.values(sheets)) }
  runInNewContext(code, sandbox)
  sandbox.STUDY_MIN_GAP_MS = 0
  const doPost = sandbox.doPost as (e: object) => { text: string }
  pub = (body) => JSON.parse(doPost({ postData: { contents: JSON.stringify(body) } }).text)
})

const me = { cls: 'M32', nick: 'S1' }
const run = (n: number, extra: object = {}) => ({ action: 'studySubmit', ...me, runId: `run-${n}-abcdef`, score: 200, correct: 7, answered: 10, badges: ['first-run'], ...extra })

describe('study page back end (public actions, no key, any name)', () => {
  it('accepts any name in an offered class and cleans it', () => {
    const join = (cls: string, name: string) => pub({ action: 'studyJoin', cls, nick: name })
    expect(join('M32', 'S1')).toMatchObject({ ok: true, nick: 'S1' })
    const messy = join('m33', '  S5   <b>  ')
    expect(messy.ok).toBe(true)
    expect(messy.nick).toMatch(/^S5 /)
    expect(messy.nick).not.toMatch(/[<>]|\s\s/)
    expect(join('M32', '=S6')).toMatchObject({ ok: true, nick: 'S6' })
    expect(join('M32', 'S'.repeat(60)).nick).toHaveLength(24)
  })

  it('refuses an empty name and a class that is not offered', () => {
    const join = (cls: string, name: string) => pub({ action: 'studyJoin', cls, nick: name })
    for (const [cls, name] of [['M32', ''], ['M32', '  =@+ '], ['M31', 'S1'], ['constructor', 'S1'], ['', 'S1']]) {
      expect(join(cls, name)).toEqual({ ok: false, error: 'no-match' })
    }
  })

  it('the same name in the other class is a different player', () => {
    pub(run(1))
    const other = pub({ action: 'studyJoin', cls: 'M33', nick: 'S1' })
    expect(other.board.mine).toBeNull()
    expect(other.board.players).toBe(0)
  })

  it('names match ignoring extra spaces', () => {
    pub(run(1))
    pub(run(2, { nick: '  S1  ' }))
    expect(sheets.Study.objects()).toHaveLength(1)
    expect(sheets.Study.objects()[0].Runs).toBe(2)
  })

  it('the key-protected actions still need the key', () => {
    expect(pub({ action: 'results' })).toEqual({ ok: false, error: 'unauthorised' })
    expect(pub({ action: 'bootstrap' })).toEqual({ ok: false, error: 'unauthorised' })
  })

  it('stores one row per player: best, runs, totals and badges', () => {
    pub(run(1, { score: 200, correct: 7, badges: ['first-run'] }))
    const r = pub(run(2, { score: 350, correct: 9, badges: ['streak-5'] }))
    expect(r).toMatchObject({ ok: true, duplicate: false })
    expect(sheets.Study.objects()).toHaveLength(1)
    expect(sheets.Study.objects()[0]).toMatchObject({ Class: 'M.3/2', Nickname: 'S1', Best: 350, Runs: 2, Correct: 16, Answered: 20, Badges: 'first-run,streak-5' })
    pub(run(3, { score: 100, correct: 4 }))
    expect(sheets.Study.objects()[0]).toMatchObject({ Best: 350, Runs: 3 })
  })

  it('the same run sent twice counts once', () => {
    pub(run(1))
    expect(pub(run(1))).toMatchObject({ ok: true, duplicate: true })
    expect(sheets.Study.objects()[0].Runs).toBe(1)
  })

  it('rejects scores no run could earn and unknown badges', () => {
    expect(pub(run(1, { score: 999999 }))).toEqual({ ok: false, error: 'bad-run' })
    expect(pub(run(1, { score: 460, correct: 5 }))).toEqual({ ok: false, error: 'bad-run' })
    expect(pub(run(1, { correct: 11, answered: 11 }))).toEqual({ ok: false, error: 'bad-run' })
    expect(pub(run(1, { runId: 'x' }))).toEqual({ ok: false, error: 'bad-run' })
    pub(run(2, { badges: ['first-run', 'hacker'] }))
    expect(sheets.Study.objects()[0].Badges).toBe('first-run')
    expect(sheets.Study.objects()).toHaveLength(1)
  })

  it('refuses a second run inside the minimum gap', () => {
    sandbox.STUDY_MIN_GAP_MS = 60000
    expect(pub(run(1))).toMatchObject({ ok: true })
    expect(pub(run(2))).toEqual({ ok: false, error: 'too-fast' })
  })

  it('a class holds only so many names, but known players can keep playing', () => {
    sandbox.STUDY_MAX_PLAYERS = 2
    expect(pub(run(1, { nick: 'S1' }))).toMatchObject({ ok: true })
    expect(pub(run(2, { nick: 'S2' }))).toMatchObject({ ok: true })
    expect(pub(run(3, { nick: 'S3' }))).toEqual({ ok: false, error: 'full' })
    expect(pub(run(4, { nick: 'S1' }))).toMatchObject({ ok: true })
    expect(pub(run(5, { cls: 'M33', nick: 'S3' }))).toMatchObject({ ok: true })
  })

  it('the board shows ranks and scores only, never names, with ties sharing a rank', () => {
    pub(run(1, { score: 300, correct: 8 }))
    pub(run(2, { score: 300, correct: 8, nick: 'S2' }))
    const board = pub({ action: 'studyBoard', ...me }).board
    expect(board.top.map((t: any) => t.rank)).toEqual([1, 1])
    expect(board.top.filter((t: any) => t.mine)).toHaveLength(1)
    expect(board.mine).toMatchObject({ rank: 1, best: 300, runs: 1 })
    expect(JSON.stringify(board)).not.toMatch(/S2|S1/)
  })
})

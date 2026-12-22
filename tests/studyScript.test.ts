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
    Rosters: new FakeSheet('Rosters', ['Class', 'No', 'Nickname', 'Active']),
    Study: new FakeSheet('Study', ['Class', 'No', 'Nickname', 'Best', 'Runs', 'Correct', 'Answered', 'LastPlayed', 'Badges', 'LastRunId']),
  }
  const roster = [
    ['M.3/2', 1, 'S1', true],
    ['M.3/2', 2, 'S2', true],
    ['M.3/2', 3, 'S3', false],
    ['M.3/3', 1, 'S1', true],
    ['M.1/1', 1, 'S1', true],
  ]
  sheets.Rosters.getRange(2, 1, roster.length, 4).setValues(roster)
  sandbox = { ...fakeGoogle(Object.values(sheets)) }
  runInNewContext(code, sandbox)
  sandbox.STUDY_MIN_GAP_MS = 0
  const doPost = sandbox.doPost as (e: object) => { text: string }
  pub = (body) => JSON.parse(doPost({ postData: { contents: JSON.stringify(body) } }).text)
})

const me = { cls: 'M32', no: 1, nick: 'S1' }
const run = (n: number, extra: object = {}) => ({ action: 'studySubmit', ...me, runId: `run-${n}-abcdef`, score: 200, correct: 7, answered: 10, badges: ['first-run'], ...extra })

describe('study page back end (public actions, no key)', () => {
  it('needs a matching active student: class, number and nickname', () => {
    expect(pub({ action: 'studyJoin', ...me })).toMatchObject({ ok: true, nick: 'S1' })
    expect(pub({ action: 'studyJoin', cls: 'M32', no: 2, nick: ' S2 ' })).toMatchObject({ ok: true, nick: 'S2' })
    for (const bad of [
      { cls: 'M32', no: 1, nick: 'S9' },
      { cls: 'M32', no: 9, nick: 'S1' },
      { cls: 'M32', no: 3, nick: 'S3' }, // not active
      { cls: 'M31', no: 1, nick: 'S1' }, // class not offered
      { cls: 'M.1/1', no: 1, nick: 'S1' },
      { cls: 'M32', no: '', nick: 'S1' },
    ]) {
      expect(pub({ action: 'studyJoin', ...bad })).toEqual({ ok: false, error: 'no-match' })
    }
  })

  it('same number in the other class is a different student', () => {
    pub(run(1))
    const other = pub({ action: 'studyJoin', cls: 'M33', no: 1, nick: 'S1' })
    expect(other.board.mine).toBeNull()
    expect(other.board.players).toBe(0)
  })

  it('the key-protected actions still need the key', () => {
    expect(pub({ action: 'results' })).toEqual({ ok: false, error: 'unauthorised' })
    expect(pub({ action: 'bootstrap' })).toEqual({ ok: false, error: 'unauthorised' })
  })

  it('stores one row per student: best, runs, totals and badges', () => {
    pub(run(1, { score: 200, correct: 7, badges: ['first-run'] }))
    const r = pub(run(2, { score: 350, correct: 9, badges: ['streak-5'] }))
    expect(r).toMatchObject({ ok: true, duplicate: false })
    expect(sheets.Study.objects()).toHaveLength(1)
    expect(sheets.Study.objects()[0]).toMatchObject({ Class: 'M.3/2', No: 1, Nickname: 'S1', Best: 350, Runs: 2, Correct: 16, Answered: 20, Badges: 'first-run,streak-5' })
    pub(run(3, { score: 100, correct: 4 }))
    expect(sheets.Study.objects()[0]).toMatchObject({ Best: 350, Runs: 3 })
  })

  it('the same run sent twice counts once', () => {
    pub(run(1))
    expect(pub(run(1))).toMatchObject({ ok: true, duplicate: true })
    expect(sheets.Study.objects()[0].Runs).toBe(1)
  })

  it('rejects scores no run could earn, bad badges and a stranger', () => {
    expect(pub(run(1, { score: 999999 }))).toEqual({ ok: false, error: 'bad-run' })
    expect(pub(run(1, { score: 460, correct: 5 }))).toEqual({ ok: false, error: 'bad-run' })
    expect(pub(run(1, { correct: 11, answered: 11 }))).toEqual({ ok: false, error: 'bad-run' })
    expect(pub(run(1, { runId: 'x' }))).toEqual({ ok: false, error: 'bad-run' })
    expect(pub(run(1, { nick: 'S8' }))).toEqual({ ok: false, error: 'no-match' })
    pub(run(2, { badges: ['first-run', 'hacker'] }))
    expect(sheets.Study.objects()[0].Badges).toBe('first-run')
    expect(sheets.Study.objects()).toHaveLength(1)
  })

  it('refuses a second run inside the minimum gap', () => {
    sandbox.STUDY_MIN_GAP_MS = 60000
    expect(pub(run(1))).toMatchObject({ ok: true })
    expect(pub(run(2))).toEqual({ ok: false, error: 'too-fast' })
  })

  it('the board shows ranks and scores only, never names, with ties sharing a rank', () => {
    pub(run(1, { score: 300, correct: 8 }))
    pub({ ...run(2, { score: 300, correct: 8 }), cls: 'M32', no: 2, nick: 'S2' })
    const board = pub({ action: 'studyBoard', ...me }).board
    expect(board.top.map((t: any) => t.rank)).toEqual([1, 1])
    expect(board.top.filter((t: any) => t.mine)).toHaveLength(1)
    expect(board.mine).toMatchObject({ rank: 1, best: 300, runs: 1 })
    expect(JSON.stringify(board)).not.toMatch(/S2|S1/)
  })
})

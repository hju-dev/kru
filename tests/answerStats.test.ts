import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { buildSubmission } from '../src/lib/results'
import { memberKey } from '../src/lib/roster'
import type { Session } from '../src/lib/session'

type Stats = NonNullable<Session['stats']>

/** The real SDK's Kru.count, loaded without a browser. */
function sdkCount() {
  const window = { location: { search: '' }, parent: null as unknown, addEventListener() {} } as Record<string, unknown>
  window.parent = window
  runInNewContext(readFileSync('public/sdk/kru.js', 'utf8'), { window, location: window.location, document: { addEventListener() {} }, URLSearchParams, setTimeout })
  return (window.Kru as { count: (s: object, t: string, m: string | null, ok: boolean) => void }).count
}

const m1 = { id: 1, no: 1, nick: 'S1' }
const m2 = { id: 2, no: 2, nick: 'S2' }
const session = (stats?: Stats) =>
  ({ id: 'x', class: '1/2', game: 'typhoon', level: 'M.1', mode: 'group', teams: [{ id: 't1', name: 'Team 1', members: [m1, m2] }], teacherTeam: null, stats }) as unknown as Session

describe('answer counts', () => {
  it('counts a team, and a student only when one was picked', () => {
    const count = sdkCount()
    const state: { stats?: Stats } = {}
    count(state, 't1', memberKey(m1), true)
    count(state, 't1', null, false)
    expect(state.stats).toEqual({ t: { t1: [1, 2] }, m: { [memberKey(m1)]: [1, 1] } })
  })

  it('writes counts to the rows and leaves what was not tracked blank', () => {
    const { rows } = buildSubmission(session({ t: { t1: [0, 2] }, m: { [memberKey(m1)]: [0, 1] } }), {}, '', 'Typhoon')
    expect(rows[0]).toMatchObject({ TeamRight: 0, TeamAsked: 2, StudentRight: 0, StudentAsked: 1 })
    expect(rows[1]).toMatchObject({ TeamRight: 0, TeamAsked: 2, StudentRight: '', StudentAsked: '' })
    expect(buildSubmission(session(), {}, '', 'Typhoon').rows[0]).toMatchObject({ TeamRight: '', StudentAsked: '', QuestionSet: '' })
    expect(buildSubmission({ ...session(), setKey: 'u7' }, {}, '', 'Typhoon').rows[0].QuestionSet).toBe('Unit 7: pronouns')
  })
})

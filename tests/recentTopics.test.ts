import { describe, expect, it } from 'vitest'
import { recentTopics, topicOf, topicsText } from '../src/lib/recentTopics'
import type { Session } from '../src/lib/session'

const session = (over: Partial<Session>) => ({ id: 'x', status: 'submitted', class: '1/2', game: 'quiz-island', createdAt: Date.UTC(2026, 10, 30, 5), teams: [], ...over }) as Session

describe('recent game topics', () => {
  it('reads the set the game ended with, not only the first choice', () => {
    expect(topicOf(session({ setKey: 'bank', state: { deck: 'qb:Linking words' } }))).toBe('Battle of Wits: Linking words')
    expect(topicOf(session({ game: 'quiz-battle', state: { setKey: 'b:0', setName: 'Conditionals' } }))).toBe('Conditionals')
  })
  it('names lesson units and built-in banks', () => {
    const unit = 'm1-u7-midterm-review'
    expect(topicOf(session({ game: 'race-board', unit }))).toContain('Midterm Review')
    expect(topicOf(session({ game: 'race-board' }))).toBe('Quiz Grand Prix questions (mixed)')
    expect(topicOf(session({}))).toBe('Not recorded')
    expect(topicOf(session({ game: 'typhoon', state: { bank: 'unit7' } }))).toBe('Unit 7: pronouns')
    expect(topicOf(session({ unit, state: { deck: 'unit', bank: { t1: 1 } } }))).toContain('Midterm Review')
  })
  it('lists only finished quiz games, newest first, with no names', () => {
    const rows = recentTopics([
      session({ id: 'a', createdAt: 1 }),
      session({ id: 'b', createdAt: 2 }),
      session({ id: 'c', status: 'discarded' }),
      session({ id: 'd', game: 'word-rush' }),
    ])
    expect(rows.map((r) => r.id)).toEqual(['b', 'a'])
    expect(topicsText(rows).split('\n')[0]).toMatch(/^b \| .+ \| 1\/2 \| Quiz Island \| Not recorded$/)
  })
})

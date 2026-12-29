import { currentSlug, gameTitle } from './games'
import type { Session } from './session'
import { UNITS } from './units'

/** Which question set each finished game on this phone used (the Sheet does not record it). */
export interface RecentTopic {
  id: string
  date: string
  class: string
  game: string
  topic: string
}

/** Games where Henry chooses the questions; the others always have the same kind of content. */
export const CHOICE_GAMES = ['race-board', 'quiz-battle', 'quiz-island', 'fortress', 'typhoon', 'in-auction', 'battle-of-writers', 'battle-of-readers', 'jeopardy']

interface SavedState {
  setName?: unknown
  setKey?: unknown
  deck?: unknown
  bank?: unknown
}
const str = (v: unknown) => (typeof v === 'string' && v ? v : undefined)

export function topicOf(s: Session): string {
  const state = (s.state ?? {}) as SavedState
  const game = currentSlug(s.game)
  const unit = s.unit ? (UNITS.find((u) => u.id === s.unit)?.title ?? s.unit) : undefined
  // what the game saved wins over the choice made before it: the ⚙ menu can change the set
  const name = str(state.setName)
  // (Quiz Island and RedPoint use `bank` for something else, so only Typhoon's is read)
  const key = str(state.deck) ?? (game === 'typhoon' ? str(state.bank) : undefined) ?? str(state.setKey) ?? s.setKey
  if (name) return unit && /^(u|uall$|wu-)/.test(key ?? '') ? `${unit}: ${name}` : name
  if (key === 'u7' || key === 'unit7') return 'Unit 7: pronouns'
  if (key === 'bank') return 'Quiz Grand Prix questions'
  if (key === 'qb-all') return 'Battle of Wits: all topics'
  if (key?.startsWith('qb:')) return `Battle of Wits: ${key.slice(3)}`
  if (key?.startsWith('sheet:')) return `Your Sheet: ${key.slice(6)}`
  if (key?.startsWith('unit:')) return unit ? `${unit}: ${key.slice(5)}` : key.slice(5)
  if (unit) return unit
  if (key) return `Set "${key}"`
  // only Quiz Grand Prix has one bank of its own for "nothing picked"; anywhere else the set is unknown
  return game === 'race-board' ? 'Quiz Grand Prix questions (mixed)' : 'Not recorded'
}

export function recentTopics(sessions: Session[]): RecentTopic[] {
  return sessions
    .filter((s) => s.status === 'submitted' && CHOICE_GAMES.includes(currentSlug(s.game)))
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((s) => ({
      id: s.id,
      date: new Date(s.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      class: s.class,
      game: gameTitle(s.game),
      topic: topicOf(s),
    }))
}

export const topicsText = (rows: RecentTopic[]) => rows.map((r) => `${r.id} | ${r.date} | ${r.class} | ${r.game} | ${r.topic}`).join('\n')

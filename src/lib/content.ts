import { createStore, get, update } from 'idb-keyval'
import type { Connection, Level, QuizQuestion, QuizSet } from '../types'
import { callScript } from './api'

/**
 * Henry's content changes (Dec 31): flags raised during a game, fixes (changes to a built-in question, or hiding it)
 * and his own question sets. One list on this phone (the games read and write it too, public/sdk/kru.js),
 * kept in step with the Sheet's Content tab. Newest change wins; deletes are kept as markers so they spread.
 */
export interface Flag { game: string; level: string; unit: string; text: string }
export interface Fix { key: string; match: string; set: Record<string, unknown>; hidden: boolean; was: string }
export interface MyQuestion { q: string; choices?: string[]; answer: number | string; tier?: string; why?: string }
export interface MySet { level: Level; name: string; questions: MyQuestion[] }
export type ContentItem = { id: string; updated: number; deleted?: boolean } & (
  | { type: 'flag'; data: Flag }
  | { type: 'fix'; data: Fix }
  | { type: 'set'; data: MySet }
)

let db: ReturnType<typeof createStore> | undefined
const store = () => (db ??= createStore('kru-content', 'kv'))

export const newId = (prefix: string) => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

export async function loadItems(): Promise<ContentItem[]> {
  return (await get<ContentItem[]>('items', store())) ?? []
}

/** Newest wins, by id. */
export function mergeItems(a: ContentItem[], b: ContentItem[]): ContentItem[] {
  const byId = new Map<string, ContentItem>()
  for (const x of [...a, ...b]) {
    const had = byId.get(x.id)
    if (!had || x.updated >= had.updated) byId.set(x.id, x)
  }
  return [...byId.values()]
}

export async function putItems(changed: ContentItem[]): Promise<ContentItem[]> {
  let out: ContentItem[] = []
  await update<ContentItem[]>('items', (old) => (out = mergeItems(old ?? [], changed)), store())
  return out
}

/** Send everything here to the Sheet and take back the newest of both. */
export async function syncContent(conn: Connection): Promise<ContentItem[]> {
  const reply = await callScript(conn, 'syncContent', { items: await loadItems() })
  return putItems(Array.isArray(reply.items) ? (reply.items as ContentItem[]) : [])
}

export const live = <T extends ContentItem['type']>(items: ContentItem[], type: T) =>
  items.filter((x): x is Extract<ContentItem, { type: T }> => x.type === type && !x.deleted)

/** Henry's own sets, in the shape of the Sheet's Questions tab, so every quiz game offers them. */
export function mySets(items: ContentItem[]): QuizSet[] {
  return live(items, 'set')
    .filter((x) => x.data.questions.length)
    .map((x) => ({ level: x.data.level, name: x.data.name, questions: x.data.questions.map((q) => ({ ...q, double: false }) as QuizQuestion) }))
}

const TIERS = ['easy', 'regular', 'hard', 'impossible']

/**
 * Rows pasted from a spreadsheet (tab between cells): Question, A, B, C, D, Answer, Difficulty, Why.
 * No choices = the student types or says the answer. Choices True / False = true or false.
 * The answer is a letter (A-D) or the text of a choice.
 */
export function parsePaste(text: string): { questions: MyQuestion[]; problems: string[] } {
  const questions: MyQuestion[] = []
  const problems: string[] = []
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return
    const cell = line.split('\t').map((c) => c.trim())
    if (i === 0 && /^question$/i.test(cell[0])) return
    const [q = '', a = '', b = '', c = '', d = '', answer = '', tier = '', why = ''] = cell
    const row = buildQuestion({ q, choices: [a, b, c, d], answer, tier, why })
    if (typeof row === 'string') problems.push(`Row ${i + 1}: ${row}`)
    else questions.push(row)
  })
  return { questions, problems }
}

/** One question from typed fields, or why it can't be used. */
export function buildQuestion(raw: { q: string; choices: string[]; answer: string; tier: string; why: string }): MyQuestion | string {
  const q = raw.q.trim()
  if (!q) return 'the question is empty'
  const choices = raw.choices.map((c) => c.trim()).filter(Boolean)
  const answer = raw.answer.trim()
  if (!answer) return 'the answer is empty'
  const extra = {
    ...(TIERS.includes(raw.tier.trim().toLowerCase()) ? { tier: raw.tier.trim().toLowerCase() } : {}),
    ...(raw.why.trim() ? { why: raw.why.trim() } : {}),
  }
  if (raw.tier.trim() && !extra.tier) return 'difficulty must be easy, regular, hard or impossible'
  if (!choices.length) return { q, answer, ...extra }
  if (choices.length < 2) return 'give at least two choices, or none for a typed answer'
  let index = choices.findIndex((c) => c.toLowerCase() === answer.toLowerCase())
  if (index < 0 && /^[a-d]$/i.test(answer)) index = answer.toUpperCase().charCodeAt(0) - 65
  if (index < 0 || index >= choices.length) return 'the answer must be A, B, C, D or one of the choices'
  return { q, choices, answer: index, ...extra }
}

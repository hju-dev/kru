import type { Flag } from './content'

/** Finds the flagged question or prompt in the built-in content, so it can be changed (Content screen). */
export const norm = (s: unknown) => String(s).replace(/<[^>]*>/g, ' ').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

/** The fields that name an item; the same list as FIX_KEYS in public/sdk/kru.js. */
export const MAIN_KEYS = ['q', 'prompt', 'topic', 'text', 'say', 'sentence', 'w', 'word', 'clue', 'a', 'c']

export interface Found {
  /** '' = a plain string in a list */
  key: string
  match: string
  item: Record<string, unknown> | string
}

const decks = ['/games/race-board/content.json', '/games/quiz-battle/content.json']
const EXTRA: Record<string, string[]> = {
  'quiz-island': decks,
  fortress: decks,
  'in-auction': decks,
  typhoon: [...decks, '/games/typhoon/banks/unit7.json'],
  'quiz-battle': ['/games/quiz-battle/midterm.json', '/games/shared/stories.json', '/games/battle-of-readers/graphs.json'],
  'battle-of-readers': ['/games/shared/stories.json', '/games/battle-of-readers/graphs.json'],
  forehead: ['/games/shared/word-bank.json'],
  'off-limits': ['/games/shared/word-bank.json'],
  'twenty-questions': ['/games/twenty-questions/words.json'],
  'match-me': ['/games/match-me/questions.json'],
  'same-wavelength': ['/games/same-wavelength/scales.json'],
  'category-blitz': ['/games/category-blitz/categories.json'],
  chainlink: ['/games/chainlink/chains.json'],
  'compare-plinko': ['/games/compare-plinko/plinko_content.json'],
}

export const sourcesFor = (flag: Flag) => [`/games/${flag.game}/content.json`, ...(EXTRA[flag.game] ?? []), ...(flag.unit ? [`/units/${flag.unit}.json`] : [])]

/** The item whose words are on the flagged screen; the longest match wins. */
export function findIn(files: unknown[], text: string, level: string): Found | null {
  const seen = norm(text)
  let best: Found | null = null
  let score = 0
  const offer = (key: string, value: string, item: Found['item'], extra = 0) => {
    const n = norm(value)
    if (n.length < 3 || !seen.includes(n)) return
    if (n.length + extra > score) {
      score = n.length + extra
      best = { key, match: n, item }
    }
  }
  const walk = (node: unknown, field: string) => {
    if (Array.isArray(node)) {
      for (const x of node) {
        if (typeof x === 'string') {
          if (field !== 'choices' && field !== 'chips') offer('', x, x)
        } else walk(x, field)
      }
      return
    }
    if (!node || typeof node !== 'object') return
    const o = node as Record<string, unknown>
    const key = MAIN_KEYS.find((k) => typeof o[k] === 'string')
    if (key) {
      const extra = Object.entries(o)
        .filter(([k]) => k !== key)
        .flatMap(([, v]) => (Array.isArray(v) ? v : [v]))
        .reduce<number>((sum, v) => sum + (typeof v === 'string' && norm(v).length > 1 && seen.includes(norm(v)) ? norm(v).length : 0), 0)
      offer(key, o[key] as string, o, extra)
    }
    for (const [k, v] of Object.entries(o)) {
      // only the level that was being played
      if (/^M\.[123]$/.test(k) && level && k !== level) continue
      if (k !== 'intro' && k !== 'about') walk(v, k)
    }
  }
  files.forEach((f) => walk(f, ''))
  return best
}

export async function findFlag(flag: Flag): Promise<Found | null> {
  const read = (url: string) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null)
  const found = findIn(await Promise.all(sourcesFor(flag).map(read)), flag.text, flag.level)
  if (found || flag.unit) return found
  // a lesson pack picked inside the game: look through all of them
  const index = (await read('/units/index.json')) as { units?: { id: string }[] } | null
  return findIn(await Promise.all((index?.units ?? []).map((u) => read(`/units/${u.id}.json`))), flag.text, flag.level)
}

import raw from '../../games.json'
import type { Level } from '../types'
import type { Mode } from './session'

/** Library sections: A-Z, with Tools last (Henry). Colours match the theme. */
export type SectionId = 'quizzes' | 'reading' | 'speaking' | 'writing' | 'tools'
export const SECTIONS: { id: SectionId; title: string; color: string }[] = [
  { id: 'quizzes', title: 'Games', color: '#9b7bff' },
  { id: 'reading', title: 'Reading', color: '#4cc9f0' },
  { id: 'speaking', title: 'Speaking', color: '#ff6b6b' },
  { id: 'writing', title: 'Writing', color: '#2ec4b6' },
  { id: 'tools', title: 'Tools', color: '#ffb703' },
]

export interface GameInfo {
  slug: string
  title: string
  description?: string
  levels: Level[]
  modes: Mode[]
  minutes: number | null
  type?: string
  /** 'scored' = only students who got points are written to Results (Name Picker); 'scored-solo' = the same, but only in Solo mode (20 Questions) */
  results?: 'scored' | 'scored-solo'
  /** true = a class tool (Name Picker): pick a class, then it opens straight away with no team setup */
  classTool?: boolean
  /** a class tool that gets every active student, with today's absent ones listed in `absent` (Gossip Circle has its own present / absent toggles) */
  fullRoster?: boolean
  /** true = the game gets the Sheet's Questions tab sets for its level (Quiz Battle) */
  sheetQuestions?: boolean
  /** true = the setup screen offers a unit (content from Henry's Gamma lessons) for the level */
  units?: boolean
  /** true = Group mode is exactly two teams, and the modes read "Whole class" / "Two teams" (20 Questions) */
  twoTeams?: boolean
  /** Recommended number of teams, shown under the game's picture in the library */
  teams: string
  /** Group mode offers a choice of team counts, e.g. [2, 3, 4] (Secret Message); like fixedTeams, no team size or add/remove buttons */
  teamChoices?: number[]
  /** a fixed number of teams in Group mode (Fortress: 4); no team size, add or remove buttons */
  fixedTeams?: number
  /** the mode the setup screen opens in (default: group when the game has one) */
  startMode?: Mode
  /** true = can be played by a mixed group picked from every class (Christmas Race Board) */
  mixed?: boolean
  /** true = also playable 1-on-1 with no class (Chainlink): opens /tool/<slug>, nothing goes to the Sheet */
  duel?: boolean
  /** Games with the same key share one class memory (Kru.saveKeep), e.g. the word bank of Forehead and Off Limits */
  keepAs?: string
  /** true = the teacher hosts, so team setup has no teacher team (Chainlink) */
  noTeacher?: boolean
  /** true = the game also gets the other classes' long-term memory, for play counts (Chainlink) */
  sharedCounts?: boolean
  /** a special look for the screens around the game (Find your team, Mixed group list) */
  theme?: 'christmas'
  /** ready = playable; migrate / new = coming in a later phase */
  status: 'ready' | 'migrate' | 'new'
  section: SectionId
}

export const GAMES = raw as GameInfo[]

/** The library: each section with its games A-Z; empty sections are left out. */
export function librarySections(games: GameInfo[] = GAMES) {
  return SECTIONS.map((s) => ({
    ...s,
    games: games.filter((g) => g.section === s.id).sort((a, b) => a.title.localeCompare(b.title, 'en')),
  })).filter((s) => s.games.length > 0)
}

/** Games whose id changed: old saved sessions, favorites and recents use the old id (Quiz Board became Jeopardy, Reading Think Tank became Reading Island, Nov 2026). */
export const RENAMED_GAMES: Record<string, string> = { 'quiz-board': 'jeopardy', 'reading-think-tank': 'reading-island' }
export const currentSlug = (slug: string) => RENAMED_GAMES[slug] ?? slug

export const findGame = (slug: string) => GAMES.find((g) => g.slug === currentSlug(slug))

/** Games taken out of the library (Henry). Their old sessions can still be reviewed and saved under this title. */
export const RETIRED_GAMES: Record<string, string> = {
  'just-a-minute': 'Just a Second', // merged into Tag-Team Talk (Nov 2026)
  // merged into Reading Island (Nov 2026)
  'read-remember': 'Read & Remember',
  'scan-it': 'Scan It!',
  'spot-the-mistakes': 'Spot the Mistakes',
  'story-order': 'Story Order',
  'true-false-race': 'True or False Race',
  // Nov 19: replaced by Battle of Readers and Battle of Writers
  'reading-island': 'Reading Island',
  'reading-think-tank': 'Reading Think Tank',
  'sentence-builder': 'Sentence Builder',
  'sentence-scramble': 'Sentence Scramble Race',
  // Nov 30: its writing tasks are a "Writing" group of question sets in Battle of Wits
  'battle-of-writers': 'Battle of Writers',
  // Nov 23: removed (Quiz Board was its old name; RENAMED_GAMES still maps it)
  jeopardy: 'Jeopardy',
}

/** A game's title for screens and the Sheet, also for retired games. */
export const gameTitle = (slug: string) => findGame(slug)?.title ?? RETIRED_GAMES[currentSlug(slug)] ?? RETIRED_GAMES[slug] ?? slug

/** Every game is its own page, loaded in a same-origin frame. */
export const gameUrl = (slug: string) => `/games/${currentSlug(slug)}/index.html`

/** Home search: ready games whose name or game type holds every typed word. Names that start with the text come first. */
export function searchGames(games: GameInfo[], query: string): GameInfo[] {
  const text = query.trim().toLowerCase()
  if (!text) return []
  const words = text.split(/\s+/)
  const starts = (g: GameInfo) => (g.title.toLowerCase().startsWith(text) ? 0 : 1)
  return games
    .filter((g) => g.status === 'ready' && words.every((w) => `${g.title} ${SECTIONS.find((s) => s.id === g.section)?.title ?? ''}`.toLowerCase().includes(w)))
    .sort((a, b) => starts(a) - starts(b) || a.title.localeCompare(b.title, 'en'))
}

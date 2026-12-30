import { findGame, type SectionId } from './games'

/**
 * Which 3D world each of Kru's screens stands in (pictures in public/world, rendered in Blender).
 * WORLDS matches the list in public/games/shared/kru-world.js (tests/world.test.ts keeps them the same).
 */
export const WORLDS: Record<string, string> = {
  'race-board': 'race', 'board-race': 'race',
  'christmas-race-board': 'snow',
  'quiz-island': 'island',
  fortress: 'base',
  typhoon: 'storm',
  'relic-raiders': 'jungle',
  'in-auction': 'gala',
  'quiz-battle': 'arena', 'compare-plinko': 'arena', 'word-rush': 'arena', 'category-blitz': 'arena', 'dice-spinner': 'arena', scoreboard: 'arena',
  'category-grid': 'library', 'battle-of-readers': 'library', 'one-word-story': 'library', 'group-maker': 'library', 'let-me-explain': 'library',
  chainlink: 'lab', 'think-tank-showdown': 'lab', 'twenty-questions': 'lab', 'secret-message': 'lab',
  'same-wavelength': 'cosmos', 'talk-timer': 'cosmos', 'class-order': 'cosmos', 'noise-light': 'cosmos', 'message-relay': 'cosmos',
  'match-me': 'stage', 'tag-team': 'stage', 'tag-team-debate': 'stage', 'would-you-rather': 'stage', 'name-picker': 'stage',
  'hot-seat-vocab': 'stage', forehead: 'stage', 'off-limits': 'stage',
}

const SECTION_WORLDS: Record<SectionId, string> = { quizzes: 'arena', reading: 'library', speaking: 'stage', writing: 'library', tools: 'cosmos' }

/** The world behind an app screen: the game's own on the way into a game, the game type's in the library. */
export function screenWorld(path: string): string {
  const [, screen, name = ''] = path.split('/')
  if (screen === 'library') return SECTION_WORLDS[name as SectionId] ?? 'cosmos'
  const game = findGame(name)
  return (game && WORLDS[game.slug]) || 'cosmos'
}

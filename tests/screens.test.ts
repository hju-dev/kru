import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { ResultSession } from '../src/lib/api'
import { GAMES, searchGames } from '../src/lib/games'
import { countSessions, gamesPerWeek, matchStudent, weekStart } from '../src/lib/stats'

const session = (date: string, game = 'Typhoon', cls = 'M.1/2', deleted = false) => ({ date, game, class: cls, deleted }) as ResultSession

describe('Home search (Henry, Dec 31)', () => {
  it('finds games by any typed word of the name or game type, names that start with it first', () => {
    expect(searchGames(GAMES, 'quiz').map((g) => g.title)).toEqual(['Quiz Grand Prix', 'Quiz Island'])
    expect(searchGames(GAMES, 'grand north')[0].title).toBe('North Pole Grand Prix')
    expect(searchGames(GAMES, 'speaking').length).toBeGreaterThan(5)
    expect(searchGames(GAMES, '   ')).toEqual([])
    expect(searchGames(GAMES, 'zzz')).toEqual([])
  })
})

describe('game cards', () => {
  it('every ready game has a picture of its title screen and a recommended team count', () => {
    for (const g of GAMES.filter((x) => x.status === 'ready')) {
      expect(existsSync(`public/covers/${g.slug}.webp`), `${g.slug}: run node scripts/capture-covers.mjs ${g.slug}`).toBe(true)
      expect(g.teams, g.slug).toBeTruthy()
    }
    expect(readFileSync('vite.config.ts', 'utf8')).toContain('webp') // saved for offline
  })
})

describe('scrolling', () => {
  it('only Home is locked to one screen; the game type pages scroll', () => {
    expect(readFileSync('src/routes/Home.tsx', 'utf8')).toContain('one-screen')
    expect(readFileSync('src/routes/Library.tsx', 'utf8')).not.toContain('one-screen')
    expect(readFileSync('src/routes/Home.css', 'utf8')).not.toMatch(/\.home\.screen \{[^}]*overflow: hidden/)
  })
})

describe('dashboard search and graphs', () => {
  it('a number matches the student number exactly, text matches part of a nickname', () => {
    expect(matchStudent(7, 'S7', '7')).toBe(true)
    expect(matchStudent(17, 'S17', '7')).toBe(false)
    expect(matchStudent(3, 'Student 12', 'dent')).toBe(true)
    expect(matchStudent(3, 'S3', '')).toBe(true)
  })
  it('weeks start on Monday and deleted games do not count', () => {
    expect(weekStart('2026-12-31')).toBe('2026-12-28')
    expect(weekStart('2026-12-27')).toBe('2026-12-21')
    const list = [session('2026-12-31'), session('2026-12-28'), session('2026-12-27'), session('2026-12-30', 'Typhoon', 'M.1/2', true)]
    expect(gamesPerWeek(list, 2, new Date('2026-12-31T12:00:00'))).toEqual([
      { label: 'Dec 21', value: 1 },
      { label: 'Dec 28', value: 2 },
    ])
    expect(countSessions([...list, session('2026-12-01', 'Quiz Island')], 'game')).toEqual([
      { label: 'Typhoon', value: 3 },
      { label: 'Quiz Island', value: 1 },
    ])
  })
})

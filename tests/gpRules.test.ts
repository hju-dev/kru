import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (p: string) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

describe('Quiz Grand Prix rules menu and first-time rules', () => {
  const intro = (JSON.parse(read('public/games/race-board/content.json')) as { intro: { title: string; clip?: string; later?: string }[] }).intro
  const app = read('public/games/race-board/app.js')

  it('keeps the walk-through before the game to the turn, power-ups and finish', () => {
    expect(intro.filter((s) => !s.later).map((s) => s.title)).toEqual(['Quiz Grand Prix', 'Your turn', 'Wrong answer', '✂ 50/50', '⏳ +20 s', '🎟 Free Play', '🎲 Risk it: right', '🎲 Risk it: wrong', 'Exact finish'])
  })
  it('has a clip for every rule that is shown later, and the game teaches each one', () => {
    const later = intro.filter((s) => s.later)
    expect(later.every((s) => s.clip)).toBe(true)
    expect(later.map((s) => s.later)).toEqual(['star', 'oil', 'again', 'chance', 'swap', 'trap', 'slide'])
    for (const k of ['star', 'oil', 'again', 'chance', 'swap']) expect(app).toContain(`'${k}'`)
    for (const k of ['trap', 'slide']) expect(app).toContain(`teach('${k}'`)
  })
  it('opens the list of rules from the settings', () => {
    expect(app).toContain('KruIntro.menu : KruIntro.show')
    expect(read('public/games/shared/kru-intro.js')).toContain('menu: menu')
  })
})

describe('North Pole Grand Prix rules menu', () => {
  const intro = (JSON.parse(read('public/games/christmas-race-board/content.json')) as { intro: { title: string; clip?: string; later?: string }[] }).intro

  it('shows Forfeit and Challenge before the game and teaches the same later rules', () => {
    expect(intro.filter((s) => !s.later).map((s) => s.title)).toEqual(['North Pole Grand Prix', 'Your turn', 'Wrong answer', '🎭 Forfeit', '✂ 50/50', '⏳ +20 s', '🎟 Free Play', '🎲 Risk it: right', '🎲 Risk it: wrong', '🎄 Challenge', 'Exact finish'])
    expect(intro.filter((s) => s.later).map((s) => s.later)).toEqual(['star', 'oil', 'again', 'chance', 'swap', 'trap', 'slide'])
  })
  it('has its own clip file for every clip slide', () => {
    for (const s of intro.slice(1)) expect(existsSync(new URL('../public/games/christmas-race-board/' + s.clip, import.meta.url)), s.title).toBe(true)
  })
})

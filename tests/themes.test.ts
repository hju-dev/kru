import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Color themes (Henry, Dec 15): each of these games has its own colors in public/games/<slug>/theme.css.
const THEMED = [
  'quiz-battle', 'battle-of-readers', 'think-tank-showdown', 'race-board', 'typhoon', 'board-race', 'category-grid',
  'one-word-story', 'hot-seat-vocab', 'twenty-questions', 'forehead', 'off-limits', 'category-blitz', 'match-me', 'same-wavelength', 'would-you-rather', 'tag-team', 'tag-team-debate',
  'secret-message', 'message-relay', 'compare-plinko', 'group-maker', 'let-me-explain', 'chainlink', 'relic-raiders', 'in-auction',
]

const file = (path: string) => readFileSync(`public/games/${path}`, 'utf8')
const lum = (hex: string) =>
  [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0)
const contrast = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
const colors = (slug: string) =>
  Object.fromEntries([...file(`${slug}/theme.css`).matchAll(/--([a-z]+): (#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]))

describe('game color themes', () => {
  it.each(THEMED)('%s links its theme after the shared styles and before its own', (slug) => {
    const links = [...file(`${slug}/index.html`).matchAll(/rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1])
    const at = links.indexOf(`/games/${slug}/theme.css`)
    expect(at).toBeGreaterThan(links.indexOf('/games/shared/kru-game.css'))
    // every stylesheet before the theme is a shared one, so the game's own rules still win
    expect(links.slice(0, at).every((l) => l.startsWith('/games/shared/'))).toBe(true)
  })

  it.each(THEMED)('%s keeps its text readable', (slug) => {
    const c = colors(slug)
    const fg = '#f6f3ec'
    for (const back of [c.bg, c.panel, c.line]) expect(contrast(fg, back)).toBeGreaterThanOrEqual(4.5)
    for (const back of [c.bg, c.panel]) expect(contrast(c.muted, back)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(c.bg, c.gold)).toBeGreaterThanOrEqual(4.5) // text on the accent buttons
    expect(contrast(c.gold, c.panel)).toBeGreaterThanOrEqual(3)
  })

  it('gives every game a different background', () => {
    expect(new Set(THEMED.map((slug) => colors(slug).bg)).size).toBe(THEMED.length)
  })
})

import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const GAMES = join(__dirname, '..', 'public', 'games')
const pages = readdirSync(GAMES)
  .map((slug) => join(GAMES, slug, 'index.html'))
  .filter((file) => existsSync(file))
  .map((file) => readFileSync(file, 'utf8'))
const scripted = pages.filter((html) => html.includes('data-scene='))

describe('art layer', () => {
  it('a page that asks for a scene loads both files, after its own styles', () => {
    expect(scripted.length).toBeGreaterThan(0)
    for (const html of scripted) {
      expect(html).toContain('/games/shared/kru-art.js')
      expect(html.indexOf('kru-art.css')).toBeGreaterThan(html.indexOf('href="style.css"'))
    }
  })
  it('only paints: it never sets a size or a border width on a button', () => {
    const css = readFileSync(join(GAMES, 'shared', 'kru-art.css'), 'utf8')
    const buttons = css.split('}').filter((rule) => /button/.test(rule.split('{')[0]))
    for (const rule of buttons) expect(rule.split('{')[1] ?? '').not.toMatch(/(^|\s|;)(width|height|padding|margin|border(-width)?)\s*:/)
  })
})

import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const GAMES = join(__dirname, '..', 'public', 'games')
const scripted = readdirSync(GAMES)
  .filter((slug) => existsSync(join(GAMES, slug, 'index.html')))
  .map((slug) => ({ slug, html: readFileSync(join(GAMES, slug, 'index.html'), 'utf8') }))
  .filter((page) => page.html.includes('data-scene='))

describe('art layer', () => {
  it('a page that asks for a scene loads both files, after its own styles', () => {
    expect(scripted.length).toBeGreaterThan(0)
    for (const { slug, html } of scripted) {
      expect(existsSync(join(GAMES, slug, 'scene.js'))).toBe(true)
      expect(html.indexOf('src="scene.js"')).toBeGreaterThan(-1)
      expect(html.indexOf('src="scene.js"')).toBeLessThan(html.indexOf('kru-art.js'))
      expect(html).toContain('/games/shared/kru-art.js')
      expect(html.indexOf('kru-art.css')).toBeGreaterThan(html.indexOf('href="style.css"'))
    }
  })
  it('only paints: it never sets a size or a border width on a button', () => {
    const css = readFileSync(join(GAMES, 'shared', 'kru-art.css'), 'utf8')
    const buttons = css.split('}').filter((rule) => /button/.test(rule.split('{')[0]))
    for (const rule of buttons) expect(rule.split('{')[1] ?? '').not.toMatch(/(^|\s|;)(width|height|padding|margin|border(-width)?)\s*:/)
  })
  it('no game replaces the body classes and drops the art layer', () => {
    for (const { slug } of scripted) {
      const file = join(GAMES, slug, 'app.js')
      if (!existsSync(file)) continue
      for (const line of readFileSync(file, 'utf8').split('\n').filter((l) => /body\.className\s*=/.test(l))) expect(line, slug).toContain("'kart'")
    }
  })
})

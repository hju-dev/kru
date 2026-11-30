import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

describe('Battle of Wits / Readers board handouts (Henry, Nov 24; the Writers boards went with the game, Nov 30)', () => {
  for (const f of ['wits', 'readers'].flatMap((g) => [`battle-of-${g}-board.html`, `battle-of-${g}-board-2up.html`])) {
    it(`${f}: a Round field, 5 numbered answer spaces and a tally for the teacher`, () => {
      const html = read(`public/handouts/${f}`)
      const boards = f.includes('2up') ? 2 : 1
      expect(html.match(/<section class="board">/g)).toHaveLength(boards)
      expect(html.match(/<span class="n">\d<\/span>/g)).toHaveLength(5 * boards)
      expect(html).toContain('Round <i></i>')
      expect(html).toContain('Tally for your teacher')
      expect(html).toContain('bonus points')
      expect(html).toContain('round total')
      expect(html).toContain('href="board.css"')
      expect(html).toContain(`Battle of ${f.split('-')[2][0].toUpperCase()}${f.split('-')[2].slice(1)}<small>`)
      expect(html).not.toMatch(/cut here|✂/i) // only the dotted line stays
      if (boards === 2) expect(html).toContain('<div class="cut"></div>')
    })
  }
  it('prints on A4', () => {
    expect(read('public/handouts/board.css')).toContain('@page { size: A4 portrait;')
  })
})

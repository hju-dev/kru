import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (p: string) => readFileSync(p, 'utf8')

describe('Grand Prix, Dec 22', () => {
  it('both Grand Prix pages load the cube helper the dice need (the dice went blank without it)', () => {
    for (const g of ['race-board', 'christmas-race-board']) expect(read(`public/games/${g}/index.html`)).toContain('/games/shared/kru-cube.js')
    expect(read('public/games/shared/kru-cube.js')).toContain('window.KruDice = { cube: cube }')
  })
  it('Switch places is its own square at 33 and is no longer drawn as a chance card', () => {
    const app = read('public/games/race-board/app.js')
    expect(app).toContain("33: { t: 'swap' }")
    expect(app).toContain("c.id === 'swap' ? 0")
    expect(app).toContain("if (sp && sp.t === 'swap') return swapCard(id)")
  })
  it('Mini Games keep their own student rotation, separate from who answers questions', () => {
    expect(read('public/games/race-board/app.js')).not.toContain('picker: { pick: nextStudent, went: studentWent }')
  })
  it('the five vehicles carry faces and animated parts', () => {
    const r = read('public/games/race-board/racing.js')
    for (const k of ['gr-eyes', 'gr-spin', 'gr-wave', 'gr-flap', 'gr-recoil', 'gr-feel']) expect(r).toContain(k)
  })
})

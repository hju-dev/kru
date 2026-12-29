import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Nov 23, phase B: Quiz Dash + Christmas Dash.
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const js = read('public/games/race-board/app.js')
const css = read('public/games/race-board/style.css')
const pages = ['race-board', 'christmas-race-board'].map((g) => [g, read(`public/games/${g}/index.html`), read(`public/games/${g}/content.json`)] as const)

describe('Golden Dice (the big dice)', () => {
  it('gold dice with a shine, a gold Impossible label and a gold Risk it button', () => {
    expect(css).toContain('.die.big::after {')
    expect(css).toContain('.tier.impossible { background: linear-gradient(135deg, #ffe58a, #f4b400);')
    expect(css).toContain(".powers .pw[data-pw='risk'] { border-color: var(--gold); }")
    expect(read('public/games/christmas-race-board/christmas.css')).toContain('.die.big .pip {\n  background: #5a3a00;')
  })
  it('every prompt and rule says Golden Dice, never "big purple dice"', () => {
    expect(js).toContain("note: '2 Golden Dice (8+)!!'")
    expect(js).toContain("spec.n + ' Golden ' + (spec.n > 1 ? 'Dice' : 'Die')")
    expect(js).toContain("'{t} rolls 2 GOLDEN DICE!'")
    expect(js).toContain("'Right: 2 Golden Dice. Wrong: 2 Golden Dice back!'")
    for (const [g, , json] of pages) {
      expect(json, g).toContain('"2 Golden Dice (8+)"')
      if (g === 'christmas-race-board') expect(json, g).toContain('"right 2 Golden Dice, wrong 2 back"')
      else expect(json, g).toContain('2 Golden Dice forward')
      expect(json, g).not.toMatch(/big purple dice|2 big dice/)
    }
    expect(js).not.toMatch(/BIG dice|big purple/)
  })
})

describe('question screen', () => {
  it('Reveal first: ✗ Wrong and ✓ Right are hidden until Reveal, then take its place (Wrong left, Right right)', () => {
    for (const [g, html] of pages) {
      expect(html, g).toMatch(/id="reveal">Reveal<\/button>\s*<button class="btn ghost iconbtn" id="wrong" aria-label="Wrong" hidden>✗<\/button>\s*<button class="btn gold iconbtn" id="right"[^>]*hidden>✓<\/button>/)
    }
    expect(js).toContain("$('reveal').hidden = shown;")
    expect(js).toContain("$('wrong').hidden = $('right').hidden = !shown;")
  })
  it('the time at the top of the card is the timer button and changes color when stopped', () => {
    for (const [g, html] of pages) {
      expect(html, g).toMatch(/class="qtop">[\s\S]*<button class="rbclock is-paused" id="go"[^>]*><span class="digits" id="digits">/)
      expect(html, g).not.toContain('pausebtn')
    }
    expect(js).toContain("$('go').className = 'rbclock ' + (left <= 0 ? 'is-done' : running ? 'is-running' : 'is-paused');")
    expect(css).toContain('.rbclock.is-paused { background: #ff8a3d; }')
  })
  it('the power-ups share the bottom row with Reveal, with no label', () => {
    for (const [g, html] of pages) expect(html, g).toMatch(/class="controls">\s*<div class="powers" id="powers"[^>]*><\/div>\s*<div class="answers">\s*<button class="btn teal" id="reveal">/)
    expect(js).not.toContain('pw-lab')
  })
  it('one pop-up for the turn and who answers, with no Question button and no hidden power-up squares', () => {
    for (const [g, html] of pages) {
      expect(html, g).not.toContain('id="ask"')
      for (const id of ['upTeam', 'upArt', 'upName', 'upAgain', 'upGo']) expect(html, g).toContain(`id="${id}"`)
    }
    expect(js).not.toContain("$('ask')")
    expect(js).not.toMatch(/GIFTS|giftAt|newGifts|upFlash/)
  })
})

describe('pop-ups', () => {
  it('a wrong answer says INCORRECT with a rotating line of encouragement (also on START and with a shield)', () => {
    expect(js).toContain("wrong: ['cone', 'INCORRECT', '{e}', 'bad']")
    expect(js).toContain("wrong: ['coal', 'INCORRECT', '{e}', 'bad']")
    expect(js).toContain("if (title === 'INCORRECT') v.e = rot(XMAS ? 'xe' : 're', XMAS ? XENC : RACING ? KruRacing.ENC : ENC);")
    expect(js).toContain("fx('wrong', { t: t.name }); fx('shield', { t: t.name });")
    expect(js).toContain("fx('wrong', { t: t.name }); nextTurn(); return; }")
  })
  it('they stay a second longer (2.7 s; the quick top ones 2.4 s)', () => {
    expect(js).toContain('wait: wait || 2700,')
    expect(js).toContain("wait: 2400 });")
  })
  it('Christmas Dash rotates its cheers instead of always "Ho Ho Ho!", never the same one twice in a row', () => {
    expect(js).toContain("if (XMAS && key === 'right') { var r = rot('xr', XRIGHT); title = r[0]; sub = r[1]; }")
    expect(js).toContain('if (list.length > 1 && i === lastPick[key]) i = (i + 1) % list.length;')
    const n = (js.match(/\['[A-Z' !-]+', '[^']*\{t\}[^']*'\]/g) || []).length
    expect(n).toBeGreaterThanOrEqual(10)
  })
})

describe('Santa hat on the Christmas podium', () => {
  it('a cone with a folded tip, pom-pom and fluffy brim, bigger and centered over the winner', () => {
    const art = read('public/games/christmas-race-board/xmas-art.js')
    expect(art).toContain('<rect x="8" y="76" width="104" height="26" rx="13" fill="#fff"')
    expect(art).toContain('<circle cx="100" cy="52" r="12" fill="#fff"')
    const c = read('public/games/christmas-race-board/christmas.css')
    expect(c).toContain('transform: translateX(-50%) rotate(-8deg);')
  })
})

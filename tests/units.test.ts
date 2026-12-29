import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import games from '../games.json'
import { initMessage, type Session } from '../src/lib/session'
import { UNITS, unitsFor } from '../src/lib/units'

// Units: game content made from Henry's Gamma lessons (public/units/<id>.json), picked on the setup screen.
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
type Q = { q: string; choices?: string[]; answer: number | string; double?: boolean }
type Unit = { id: string; level: string; title: string; games?: string[]; sets: { name: string; questions: Q[] }[]; words?: { word: string }[]; motions?: string[] }
const files = readdirSync(new URL('../public/units/', import.meta.url)).filter((f) => f !== 'index.json' && f.endsWith('.json'))

describe('units', () => {
  it('every unit file is in the index, and every index entry has a file', () => {
    expect(UNITS.map((u) => `${u.id}.json`).sort()).toEqual([...files].sort())
  })
  for (const f of files) {
    const u = JSON.parse(read(`public/units/${f}`)) as Unit
    describe(u.title, () => {
      it('has an id that matches its file and a known level', () => {
        expect(`${u.id}.json`).toBe(f)
        expect(['M.1', 'M.2', 'M.3', 'any']).toContain(u.level)
        expect(unitsFor((u.level === 'any' ? 'M.1' : u.level) as 'M.1').map((x) => x.id)).toContain(u.id)
      })
      it('every question has an answer (A-D index in range, or a short answer)', () => {
        for (const s of u.sets) for (const q of s.questions) {
          expect(q.q, s.name).toBeTruthy()
          if (q.choices) expect(q.choices[q.answer as number], q.q).toBeTruthy()
          else expect(String(q.answer).length, q.q).toBeGreaterThan(0)
        }
      })
      it('enough for a full Jeopardy (5 topics with 5+ questions), unless it is a small lesson pack', () => {
        if (u.games) return expect(u.sets.reduce((n, s) => n + s.questions.length, 0) >= 10 || !u.games.includes('jeopardy')).toBe(true)
        expect(u.sets.filter((s) => s.questions.length >= 5).length).toBeGreaterThanOrEqual(5)
      })
      it('right answers are spread over the choices (not nearly always one letter)', () => {
        const counts = [0, 0, 0, 0]
        for (const s of u.sets) for (const q of s.questions) if (q.choices?.length === 4) counts[q.answer as number]++
        const total = counts.reduce((a, b) => a + b, 0)
        if (total) for (const n of counts) expect(n / total).toBeGreaterThanOrEqual(0.15)
      })
      it('American spelling (Gamma decks can be British: organisation, practise, centre…)', () => {
        const british = /\b(\w+is(e|ed|ing|ation)s?\b(?<=(organis|realis|apologis|recognis|memoris|summaris|criticis|analys)\w+)|colou?r(?<=colour)|favour|behaviour|centre|practis(e|ed|ing)|judgement|cashpoint|adverts?)\b/i
        expect(read(`public/units/${f}`).match(british)?.[0]).toBeUndefined()
      })
      it('words for Hot Seat Vocab (10+) and motions for Tag-Team Debate, no repeats', () => {
        if (u.games) return // a lesson pack has only what its games need (tests/unit8.test.ts)
        const words = (u.words ?? []).map((w) => w.word.toLowerCase())
        expect(words.length).toBeGreaterThanOrEqual(10)
        expect(new Set(words).size).toBe(words.length)
        expect(new Set(u.motions ?? []).size).toBe((u.motions ?? []).length)
      })
    })
  }
})

describe('picking a unit', () => {
  it('only games that use a unit offer the choice', () => {
    const withUnits = games.filter((g) => (g as { units?: boolean }).units).map((g) => g.slug).sort()
    expect(withUnits).toEqual(['fortress', 'hot-seat-vocab', 'in-auction', 'message-relay', 'quiz-battle', 'quiz-island', 'race-board', 'tag-team-debate', 'typhoon'])
    for (const slug of withUnits) {
      if (slug === 'message-relay') continue // its pack is a list of cards: the game fetches the file itself (no quiz engine)
      const html = read(`public/games/${slug}/index.html`)
      expect(html, slug).toContain('/games/shared/kru-quiz.js')
    }
  })
  it('the chosen unit goes to the game with the session', () => {
    const s = { id: 'x', class: 'M.3/1', level: 'M.3', mode: 'group', teams: [], teacherTeam: null, unit: 'm3-rw-u5' } as unknown as Session
    expect(initMessage(s).session).toMatchObject({ level: 'M.3', unit: 'm3-rw-u5' })
    expect(initMessage({ ...s, unit: undefined }).session).toMatchObject({ unit: null })
  })
  it('the setup screen offers units for the class level only', () => {
    expect(unitsFor('M.3').map((u) => u.title)).toContain('R&W Unit 5: Careers of the Future')
    expect(unitsFor('M.1').some((u) => u.id === 'm3-rw-u5')).toBe(false)
  })
  it('Henry\'s current units: R&W Unit 5 for every level, and English Unit 7 for M.3', () => {
    expect(UNITS.filter((u) => !u.games).map((u) => u.id).sort()).toEqual(['m1-rw-u5', 'm2-rw-u5', 'm3-english-u7', 'm3-rw-u5'])
    expect(unitsFor('M.1').map((u) => u.title)).toEqual(['R&W Unit 5: What Are You Afraid Of?', 'English: Grammar and Punctuation (A2-B1)', 'English Unit 7 Review: Midterm Review', 'Trivia'])
    expect(unitsFor('M.2').map((u) => u.title)).toEqual(['R&W Unit 5: Perception', 'English: Grammar and Punctuation (B1)', 'Trivia'])
    expect(unitsFor('M.3', 'race-board').map((u) => u.title)).toEqual(['English Unit 7: Capital Punishment', 'R&W Unit 5: Careers of the Future', 'English: Reported Speech', 'English: Grammar and Punctuation (B1-B2)', 'English: Reported Speech: Questions', 'English: Reported Speech: Mixed Bag (statements, questions, commands, requests)', 'English: Reported Speech: Requests and Commands', 'Trivia', 'English: Term 2 Midterm Practice (reported speech and B1 grammar)'])
    // every title says which course (or lesson pack) it is from
    for (const u of UNITS) expect(u.title).toMatch(/^(((R&W|English) )?Unit \d+( L\d+| Review)?: |English: Reported Speech|English: Term 2 Midterm Practice|English: Grammar and Punctuation \((A2-B1|B1|B1-B2)\)|Trivia$)/)
  })
})

for (const [level, file] of [['M.1', 'm1'], ['M.2', 'm2'], ['M.3', 'm3']] as const) describe(`${level} English: Grammar and Punctuation, Nov 24`, () => {
  const u = JSON.parse(read(`public/units/${file}-english-grammar-punctuation.json`)) as {
    games: string[]
    sets: { name: string; questions: { q: string; choices: string[]; answer: number; tier: string; why: string }[] }[]
  }
  const all = u.sets.flatMap((s) => s.questions)
  it('10 sets of at least 30 questions, each with 4 choices, a tier and a reason', () => {
    expect(u.sets).toHaveLength(10)
    for (const s of u.sets) expect(s.questions.length, s.name).toBeGreaterThanOrEqual(30)
    for (const q of all) {
      expect(q.choices, q.q).toHaveLength(4)
      expect(new Set(q.choices).size, q.q).toBe(4)
      expect(['easy', 'regular', 'hard', 'impossible']).toContain(q.tier)
      expect(q.why.length, q.q).toBeGreaterThan(5)
    }
    expect(new Set(all.map((q) => q.q + q.choices.join('|'))).size).toBe(all.length)
  })
  it('is offered to the quiz games for every class of its level (Quiz Island, Point 1-4, Battle of Wits, Quiz Dash)', () => {
    for (const g of ['quiz-island', 'fortress', 'quiz-battle', 'race-board']) expect(unitsFor(level, g, `${level}/2`).map((x) => x.id)).toContain(`${file}-english-grammar-punctuation`)
    const other = level === 'M.1' ? 'M.2' : 'M.1'
    expect(unitsFor(other, 'quiz-island', `${other}/1`).map((x) => x.id)).not.toContain(`${file}-english-grammar-punctuation`)
  })
})

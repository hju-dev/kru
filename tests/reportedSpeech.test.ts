import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { unitsFor } from '../src/lib/units'

// Reported Speech set for Quiz Battle (Henry, Nov 17): M.3 English, a unit with its own sets.
const u = JSON.parse(readFileSync(new URL('../public/units/m3-english-reported-speech.json', import.meta.url), 'utf8')) as {
  sets: { name: string; questions: { q: string; choices?: string[]; answer: number | string }[] }[]
}

describe('Reported Speech unit', () => {
  it('shows for M.3 in Quiz Battle and Race Board, for every class', () => {
    expect(unitsFor('M.3', 'quiz-battle', 'M.3/1').map((x) => x.id)).toContain('m3-english-reported-speech')
    expect(unitsFor('M.3', 'jeopardy').map((x) => x.id)).not.toContain('m3-english-reported-speech')
    expect(unitsFor('M.3', 'race-board', 'M.3/2P').map((x) => x.id)).toContain('m3-english-reported-speech')
    expect(unitsFor('M.2', 'quiz-battle').map((x) => x.id)).not.toContain('m3-english-reported-speech')
  })
  it('has direct to reported, reported to direct, tense and multiple-choice sets', () => {
    expect(u.sets.map((s) => s.name)).toEqual(['Direct → reported', 'Reported → direct', 'Tenses: backshift', 'Rules: multiple choice', 'Relationship phrasal verbs', 'Said or told?', 'Report it: relationships'])
    for (const s of u.sets) expect(s.questions.length, s.name).toBeGreaterThanOrEqual(8)
    expect(u.sets[3].questions.every((q) => q.choices?.length === 4)).toBe(true)
    expect(u.sets.slice(0, 3).every((s) => s.questions.every((q) => !q.choices && String(q.answer).length > 0))).toBe(true)
  })
  it('multiple-choice answers are valid and spread over A-D; American spelling', () => {
    const mc = u.sets[3].questions
    expect(new Set(mc.map((q) => q.answer)).size).toBe(4)
    for (const q of mc) expect(new Set(q.choices).size).toBe(4)
    expect(JSON.stringify(u)).not.toMatch(/colour|favourite|realise|organise/i)
  })
})

// Reported Speech: Race Board deck + worksheet concepts (Henry, Nov 18).
describe('Reported Speech: tiers and worksheet concepts', () => {
  const all = u.sets.flatMap((s) => s.questions) as { q: string; choices?: string[]; answer: number | string; tier: string }[]
  it('every question has a tier; each tier has enough questions for a Race Board game', () => {
    const n = (t: string) => all.filter((q) => q.tier === t).length
    for (const q of all) expect(['easy', 'regular', 'hard', 'impossible'], q.q).toContain(q.tier)
    expect(all.length).toBeGreaterThanOrEqual(60)
    expect(n('easy')).toBeGreaterThanOrEqual(12)
    expect(n('regular')).toBeGreaterThanOrEqual(15)
    expect(n('hard')).toBeGreaterThanOrEqual(12)
    expect(n('impossible')).toBeGreaterThanOrEqual(6)
  })
  it('covers relationship phrasal verbs, said vs. told, and time-word changes', () => {
    const text = JSON.stringify(u)
    for (const v of ['made up', 'get on', 'fell out', 'let ... down', 'put up with', 'get over', 'ask ... out', 'get together', 'break up', 'going out']) expect(text, v).toContain(v)
    expect(u.sets.find((s) => s.name === 'Said or told?')!.questions.some((q) => q.answer === 'told')).toBe(true)
    expect(text).toContain('the next day')
    expect(text).toContain('that night')
    expect(text).toContain('the day before')
  })
  it('the right answer is spread over A-D and no multiple-choice answer repeats an option', () => {
    const mc = all.filter((q) => q.choices)
    for (const i of [0, 1, 2, 3]) expect(mc.filter((q) => q.answer === i).length).toBeGreaterThanOrEqual(3)
    for (const q of mc) expect(new Set(q.choices).size, q.q).toBe(q.choices!.length)
  })
  it("American spelling; Race Board uses each question's own tier", () => {
    expect(JSON.stringify(u)).not.toMatch(/neighbour|\bfilm\b|colour|favourite/i)
    expect(readFileSync(new URL('../public/games/race-board/app.js', import.meta.url), 'utf8')).toContain('TIERS[q.tier] ? q.tier : guessTier(q)')
  })
})

// Team Builder & Scoreboard (Henry, Nov 17): the old Scoreboard, renamed, with a members pop-up and a prominent note.
describe('Team Builder & Scoreboard', () => {
  const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
  it('is renamed in the library and the page; the internal name stays scoreboard', () => {
    const g = (JSON.parse(read('games.json')) as { slug: string; title: string }[]).find((x) => x.slug === 'scoreboard')!
    expect(g.title).toBe('Team Builder & Scoreboard')
    expect(read('public/games/scoreboard/index.html')).toContain('<title>Team Builder &amp; Scoreboard</title>')
  })
  it('tapping a team name opens a pop-up with its members', () => {
    const js = read('public/games/scoreboard/app.js')
    expect(js).toContain('data-members')
    expect(js).toContain('function showMembers(teamId)')
    expect(read('public/games/scoreboard/index.html')).toContain('id="popList"')
  })
  it('the review note says what the points were for', () => {
    expect(read('src/routes/Results.tsx')).toContain('What were these points for?')
  })
})

// Jeopardy (the old Quiz Board) was removed on Nov 23; old saved sessions keep its names.
describe('Jeopardy retired', () => {
  it('old Quiz Board / Jeopardy sessions keep their titles and have no game', async () => {
    const g = await import('../src/lib/games')
    expect(g.findGame('quiz-board')).toBeUndefined()
    expect(g.findGame('jeopardy')).toBeUndefined()
    expect(g.gameTitle('jeopardy')).toBe('Jeopardy')
    expect(g.gameTitle('quiz-board')).toBe('Jeopardy')
  })
})

// Quiz Battle (Henry, Nov 18): students write the answer first; Reveal opens when the time is up.
describe('Battle of Wits: write it down (Nov 19)', () => {
  const js = readFileSync(new URL('../public/games/shared/kru-battle.js', import.meta.url), 'utf8')
  it('every question says to write the answer; answers are shown only in the review after the round', () => {
    expect(js).toContain('✍ Write the letter: A, B, C or D')
    expect(js).toContain('✍ Write your answer in words')
    expect(js).not.toContain('Reveal')
  })
})

// "Who answers?" spinner (Henry, Nov 18): one random student per question, no repeats until the whole team has answered.
describe('KruPicker.member (Who answers?)', () => {
  const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
  const win: { KruPicker?: { next: (p: string[], all: string[], r?: () => number) => { id: string; picked: string[] }; member: unknown } } = {}
  new Function('window', read('public/games/shared/kru-picker.js'))(win)
  it('nobody twice until everyone has had a turn, then a new round', () => {
    const all = ['a', 'b', 'c', 'd']
    let picked: string[] = []
    const seen: string[] = []
    for (let i = 0; i < 4; i++) { const r = win.KruPicker!.next(picked, all); seen.push(r.id); picked = r.picked }
    expect(new Set(seen).size).toBe(4)
    expect(win.KruPicker!.next(picked, all).picked).toHaveLength(1) // everyone has gone: starts over
  })
  it('is exported and Race Board offers it as an optional switch (off by default)', () => {
    expect(typeof win.KruPicker!.member).toBe('function')
    const js = read('public/games/race-board/app.js')
    expect(js).toContain('on = !!(S.who && list.length)')
    expect(js).toContain('KruPicker.rotate(KEEP.went, list.map(uid), avoid)')
    for (const slug of ['race-board', 'christmas-race-board']) {
      const html = read(`public/games/${slug}/index.html`)
      expect(html).toContain('id="whoOn"')
      expect(html).toContain('/games/shared/kru-picker.js')
      expect(html).toContain('/games/shared/kru-picker.css')
    }
  })
})

// Reading Island (Nov 18) was retired on Nov 19 (Battle of Readers took its place); old sessions keep its name.
describe('Reading Island retired', () => {
  it('old Reading Island and Reading Think Tank sessions keep their titles', async () => {
    const g = await import('../src/lib/games')
    expect(g.findGame('reading-island')).toBeUndefined()
    expect(g.gameTitle('reading-island')).toBe('Reading Island')
    expect(g.gameTitle('reading-think-tank')).toBe('Reading Island')
  })
})

// One-Word Story writing relay (Henry, Nov 18).
describe('One-Word Story writing relay', () => {
  const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
  const js = read('public/games/one-word-story/app.js')
  it('picks one writer per team with no repeats until the team has all gone', () => {
    expect(js).toContain('KruPicker.next(S.picked[t.id] || [], ids)')
    expect(read('public/games/one-word-story/index.html')).toContain('/games/shared/kru-picker.js')
  })
  it('the best story gets 3 points, a draw 1 each, and the award can be changed', () => {
    expect(js).toContain('var WIN = 3, DRAW = 1, MET = 1;')
    expect(js).toContain("data-j=\"undo\"")
  })
  it('How to play slides: 5 short slides about writing one word, the word rules and the points', () => {
    const c = JSON.parse(read('public/games/one-word-story/content.json')) as { intro: { title: string; text: string[] }[] }
    expect(c.intro).toHaveLength(5)
    for (const s of c.intro) { expect(s.title.length).toBeLessThanOrEqual(30); for (const l of s.text) expect(l.length).toBeLessThanOrEqual(90) }
    expect(JSON.stringify(c.intro)).toContain('Word rules')
  })
})

// Reported Questions (30) and the mixed bag (50) for M.3 (Henry, Nov 25).
describe('Reported questions + mixed bag packs', () => {
  const load = (id: string) => JSON.parse(readFileSync(new URL(`../public/units/${id}.json`, import.meta.url), 'utf8')) as { games: string[]; sets: { name: string; questions: { q: string; choices?: string[]; answer: number | string; tier: string }[] }[] }
  for (const [id, n] of [['m3-english-reported-questions', 30], ['m3-english-reported-mixed', 110]] as const) {
    it(`${id}: ${n} questions, tiers, valid answers, spread, American spelling, shown for M.3 in every quiz game`, () => {
      const qs = load(id).sets.flatMap((s) => s.questions)
      expect(qs).toHaveLength(n)
      for (const q of qs) {
        expect(['easy', 'regular', 'hard', 'impossible'], q.q).toContain(q.tier)
        if (q.choices) { expect(new Set(q.choices).size, q.q).toBe(4); expect(q.answer as number).toBeLessThan(4) } else expect(String(q.answer).length).toBeGreaterThan(5)
      }
      const mc = qs.filter((q) => q.choices)
      expect(new Set(mc.map((q) => q.answer)).size).toBe(4)
      expect(JSON.stringify(qs)).not.toMatch(/colour|favourite|realise|organise|football|cinema/i)
      for (const g of ['quiz-battle', 'race-board', 'quiz-island', 'fortress']) expect(unitsFor('M.3', g, 'M.3/1').map((x) => x.id)).toContain(id)
      expect(unitsFor('M.2', 'quiz-battle').map((x) => x.id)).not.toContain(id)
    })
  }
})

// Requests and Commands (asked / told ... to) for the quiz games (Henry, Dec 9).
describe('Reported requests and commands pack', () => {
  const id = 'm3-english-reported-requests-commands'
  const u = JSON.parse(readFileSync(new URL(`../public/units/${id}.json`, import.meta.url), 'utf8')) as { games: string[]; sets: { name: string; questions: { q: string; choices?: string[]; answer: number | string; tier: string; why?: string }[] }[] }
  const qs = u.sets.flatMap((s) => s.questions)
  it('has two sets of 30, every question with a tier, every choice question with 4 different options and a why', () => {
    expect(u.sets.map((s) => s.questions.length)).toEqual([30, 30])
    for (const q of qs) {
      expect(['easy', 'regular', 'hard', 'impossible'], q.q).toContain(q.tier)
      if (q.choices) { expect(new Set(q.choices).size, q.q).toBe(4); expect(q.choices[q.answer as number], q.q).toBeTruthy(); expect(q.why, q.q).toBeTruthy() } else expect(String(q.answer).length).toBeGreaterThan(10)
    }
    for (const t of ['easy', 'regular', 'hard', 'impossible']) expect(qs.filter((q) => q.tier === t).length, t).toBeGreaterThanOrEqual(6)
  })
  it('right answers are spread over A-D, with no repeated question', () => {
    const mc = qs.filter((q) => q.choices)
    for (const i of [0, 1, 2, 3]) expect(mc.filter((q) => q.answer === i).length).toBeGreaterThanOrEqual(8)
    expect(new Set(qs.map((q) => q.q)).size).toBe(qs.length)
  })
  it('is offered for every M.3 class in every quiz game, including Typhoon, and nowhere else', () => {
    for (const g of ['quiz-battle', 'race-board', 'quiz-island', 'fortress', 'typhoon']) expect(unitsFor('M.3', g, 'M.3/1').map((x) => x.id)).toContain(id)
    expect(unitsFor('M.2', 'quiz-battle').map((x) => x.id)).not.toContain(id)
    expect(unitsFor('M.3', 'hot-seat-vocab').map((x) => x.id)).not.toContain(id)
  })
  it('American spelling, and no student names from the Message Relay cards', () => {
    expect(JSON.stringify(u)).not.toMatch(/colour|favourite|realise|organise|neighbour|\b(Mint|Beam)\b/i)
  })
})

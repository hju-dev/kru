import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { describe, expect, it } from 'vitest'
import { buildQuestion, mergeItems, mySets, parsePaste, type ContentItem } from '../src/lib/content'
import { findIn, norm } from '../src/lib/contentFind'

type Fix = { key: string; match: string; set: Record<string, unknown>; hidden: boolean }
function sdk() {
  const window: Record<string, unknown> = { parent: {}, addEventListener: () => {} }
  window.parent = window
  vm.runInNewContext(readFileSync('public/sdk/kru.js', 'utf8'), { window, location: { search: '?mock=1', pathname: '/games/typhoon/' }, document: {}, URLSearchParams, setTimeout: () => 0, sessionStorage: {}, console })
  return window.Kru as { applyFixes: (d: unknown, f: Fix[]) => unknown; norm: (s: string) => string }
}
const fix = (key: string, was: string, set: Record<string, unknown>, hidden = false): Fix => ({ key, match: norm(was), set, hidden })

describe('fixes reach the games (Henry, Dec 31)', () => {
  const file = { 'M.2': { sets: [{ name: 'A', questions: [{ q: 'What is 2 + 2?', choices: ['3', '4'], answer: 0 }, { q: 'Spell cat.', answer: 'cat' }] }], words: ['dog', 'cat'] } }
  it('changes or hides the item everywhere it appears, and leaves the rest alone', () => {
    const { applyFixes } = sdk()
    expect(applyFixes(file, [])).toBe(file)
    const out = applyFixes(file, [fix('q', 'what is 2+2 ?', { answer: 1 }), fix('q', 'Spell cat.', {}, true), fix('', 'dog', { value: 'puppy' })]) as typeof file
    expect(out['M.2'].sets[0].questions).toEqual([{ q: 'What is 2 + 2?', choices: ['3', '4'], answer: 1 }])
    expect(out['M.2'].words).toEqual(['puppy', 'cat'])
  })
  it('the app and the games read words the same way', () => {
    for (const s of ['<em>Items</em> in a backpack!', 'ครู 2+2?']) expect(sdk().norm(s)).toBe(norm(s))
  })
  it('finds the flagged question from the words on screen, at the level played', () => {
    const found = findIn([file], 'What is 2 + 2? A 3 B 4', 'M.2')
    expect(found).toMatchObject({ key: 'q', item: { answer: 0 } })
    expect(findIn([file], 'What is 2 + 2?', 'M.3')).toBeNull()
  })
})

describe('own question sets', () => {
  it('reads rows pasted from a spreadsheet and explains the bad ones', () => {
    const { questions, problems } = parsePaste('Question\tA\tB\tC\tD\tAnswer\tDifficulty\tWhy\nPick b\tx\ty\t\t\tB\tHard\tbecause\nSay hi\t\t\t\t\thi\nBad\tx\ty\t\t\tz\n')
    expect(questions).toEqual([{ q: 'Pick b', choices: ['x', 'y'], answer: 1, tier: 'hard', why: 'because' }, { q: 'Say hi', answer: 'hi' }])
    expect(problems).toEqual(['Row 4: the answer must be A, B, C, D or one of the choices'])
    expect(buildQuestion({ q: 'T?', choices: ['True', 'False'], answer: 'false', tier: '', why: '' })).toMatchObject({ answer: 1 })
  })
  it('newest change wins and deleted sets are gone', () => {
    const set = (updated: number, deleted = false): ContentItem => ({ id: 's1', type: 'set', updated, deleted, data: { level: 'M.2', name: 'Mine', questions: [{ q: 'a', answer: 'b' }] } })
    expect(mySets(mergeItems([set(2)], [set(1, true)]))).toHaveLength(1)
    expect(mySets(mergeItems([set(2)], [set(3, true)]))).toHaveLength(0)
  })
  it('Code.gs merges the same way and drops bad items', () => {
    const box: Record<string, unknown> = {}
    vm.runInNewContext(readFileSync('apps-script/Code.gs', 'utf8'), box)
    const gs = box as unknown as { mergeContent_: (a: unknown[], b: unknown[]) => { id: string; updated: number }[] }
    const item = (id: string, updated: number) => ({ id, type: 'flag', updated, data: { text: 't' } })
    expect(gs.mergeContent_([item('aa', 1)], [item('aa', 2), item('bb', 1), { id: '=x', type: 'flag', data: {} }]).map((x) => [x.id, x.updated])).toEqual([['aa', 2], ['bb', 1]])
  })
})
describe('fixing a question keeps the games usable', () => {
  it('Typhoon still loads its Unit 7 bank with one question hidden', () => {
    const box = { window: {} as Record<string, unknown> }
    vm.runInNewContext(readFileSync('public/games/typhoon/logic.js', 'utf8'), box)
    const L = box.window.TyphoonLogic as { validate?: (bank: unknown, schema: unknown) => string[] }
    const bank = JSON.parse(readFileSync('public/games/typhoon/banks/unit7.json', 'utf8'))
    const schema = JSON.parse(readFileSync('public/games/typhoon/banks/schema.json', 'utf8'))
    const out = sdk().applyFixes(bank, [fix('prompt', bank.questions[0].prompt, {}, true)]) as typeof bank
    expect(out.questions).toHaveLength(bank.questions.length - 1)
    if (L.validate) expect(L.validate(out, schema)).toEqual([])
  })
})

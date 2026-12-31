import { useState } from 'react'
import { buildQuestion, parsePaste, type MyQuestion, type MySet } from '../../lib/content'
import type { Level } from '../../types'

const BLANK = { q: '', choices: ['', '', '', ''], answer: '', tier: '', why: '' }
type Kind = 'choice' | 'truefalse' | 'typed'

const answerText = (q: MyQuestion) => (q.choices ? (q.choices[Number(q.answer)] ?? '') : String(q.answer))

/** One of Henry's question sets: add questions one at a time or pasted from a spreadsheet. */
export function SetEditor({ set, onSave, onCancel }: { set: MySet; onSave: (s: MySet) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState(set)
  const [kind, setKind] = useState<Kind>('choice')
  const [form, setForm] = useState(BLANK)
  const [editing, setEditing] = useState<number | null>(null)
  const [pasted, setPasted] = useState('')
  const [message, setMessage] = useState('')

  function addOne() {
    const choices = kind === 'choice' ? form.choices : kind === 'truefalse' ? ['True', 'False'] : []
    const made = buildQuestion({ ...form, choices })
    if (typeof made === 'string') return setMessage(`Not added: ${made}.`)
    setDraft((d) => ({ ...d, questions: editing == null ? [...d.questions, made] : d.questions.map((x, i) => (i === editing ? made : x)) }))
    setForm(BLANK)
    setEditing(null)
    setMessage('')
  }

  function edit(i: number) {
    const q = draft.questions[i]
    const isTF = q.choices?.join('|') === 'True|False'
    setKind(isTF ? 'truefalse' : q.choices ? 'choice' : 'typed')
    setForm({ q: q.q, choices: [0, 1, 2, 3].map((n) => q.choices?.[n] ?? ''), answer: answerText(q), tier: q.tier ?? '', why: q.why ?? '' })
    setEditing(i)
  }

  function addPasted() {
    const { questions, problems } = parsePaste(pasted)
    setDraft((d) => ({ ...d, questions: [...d.questions, ...questions] }))
    setPasted(problems.length ? pasted : '')
    setMessage([`Added ${questions.length}.`, ...problems].join(' '))
  }

  return (
    <div className="set-editor">
      <div className="row">
        <div className="field grow">
          <label htmlFor="set-name">Set name</label>
          <input id="set-name" value={draft.name} maxLength={60} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="set-level">Level</label>
          <select id="set-level" value={draft.level} onChange={(e) => setDraft({ ...draft, level: e.target.value as Level })}>
            {['M.1', 'M.2', 'M.3'].map((l) => <option key={l}>{l}</option>)}
          </select>
        </div>
      </div>

      <ol className="set-list">
        {draft.questions.map((q, i) => (
          <li key={i} className={i === editing ? 'on' : ''}>
            <span>
              {q.q} <b>{answerText(q)}</b> {q.tier && <em>{q.tier}</em>}
            </span>
            <button type="button" className="btn small" onClick={() => edit(i)}>Edit</button>
            <button type="button" className="btn small" aria-label={`Remove question ${i + 1}`} onClick={() => setDraft((d) => ({ ...d, questions: d.questions.filter((_, j) => j !== i) }))}>Remove</button>
          </li>
        ))}
      </ol>

      <fieldset className="set-form">
        <legend>{editing == null ? 'Add a question' : `Change question ${editing + 1}`}</legend>
        <div className="row">
          <select aria-label="Question type" value={kind} onChange={(e) => (setKind(e.target.value as Kind), setForm({ ...form, answer: '' }))}>
            <option value="choice">Multiple choice</option>
            <option value="truefalse">True or false</option>
            <option value="typed">Typed answer</option>
          </select>
          <select aria-label="Difficulty" value={form.tier} onChange={(e) => setForm({ ...form, tier: e.target.value })}>
            <option value="">Difficulty not set</option>
            <option value="easy">Easy</option>
            <option value="regular">Regular</option>
            <option value="hard">Hard</option>
            <option value="impossible">Impossible</option>
          </select>
        </div>
        <input aria-label="Question" placeholder="Question" value={form.q} onChange={(e) => setForm({ ...form, q: e.target.value })} />
        {kind === 'choice' &&
          form.choices.map((c, i) => (
            <input key={i} aria-label={`Choice ${'ABCD'[i]}`} placeholder={`Choice ${'ABCD'[i]}${i > 1 ? ' (optional)' : ''}`} value={c} onChange={(e) => setForm({ ...form, choices: form.choices.map((x, j) => (j === i ? e.target.value : x)) })} />
          ))}
        {kind === 'truefalse' ? (
          <select aria-label="Answer" value={form.answer} onChange={(e) => setForm({ ...form, answer: e.target.value })}>
            <option value="">Answer…</option>
            <option>True</option>
            <option>False</option>
          </select>
        ) : (
          <input aria-label="Answer" placeholder={kind === 'choice' ? 'Answer: A, B, C or D' : 'Answer'} value={form.answer} onChange={(e) => setForm({ ...form, answer: e.target.value })} />
        )}
        <input aria-label="Why" placeholder="Why (optional)" value={form.why} onChange={(e) => setForm({ ...form, why: e.target.value })} />
        <button type="button" className="btn" onClick={addOne}>{editing == null ? 'Add question' : 'Update question'}</button>
      </fieldset>

      <fieldset className="set-form">
        <legend>Paste from a spreadsheet</legend>
        <p className="muted">Columns: Question, A, B, C, D, Answer, Difficulty, Why. Leave A to D empty for a typed answer.</p>
        <textarea aria-label="Pasted rows" rows={4} value={pasted} onChange={(e) => setPasted(e.target.value)} />
        <button type="button" className="btn" disabled={!pasted.trim()} onClick={addPasted}>Add pasted rows</button>
      </fieldset>

      {message && <p role="status">{message}</p>}
      <div className="row">
        <button type="button" className="btn primary" disabled={!draft.name.trim() || !draft.questions.length} onClick={() => onSave({ ...draft, name: draft.name.trim() })}>
          Save set ({draft.questions.length})
        </button>
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  )
}

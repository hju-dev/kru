import { useState } from 'react'
import type { Fix } from '../../lib/content'
import type { Found } from '../../lib/contentFind'

const SKIP = new Set(['id', 'type', 'skill', 'lesson', 'cat', 'kind', 'set', 'double'])
const TIERS = ['easy', 'regular', 'hard', 'impossible']
const LABELS: Record<string, string> = { q: 'Question', a: 'First choice', b: 'Second choice', answer: 'Answer', why: 'Why', choices: 'Choices', tier: 'Difficulty', difficulty: 'Difficulty', w: 'Word', f: 'Forbidden words', prompt: 'Prompt', topic: 'Topic' }

type Value = string | number | string[]

/** The fields of a found item that Henry can change. */
function editable(item: Found['item']): Record<string, Value> {
  if (typeof item === 'string') return { value: item }
  const out: Record<string, Value> = {}
  for (const [k, v] of Object.entries(item)) {
    if (SKIP.has(k)) continue
    if (typeof v === 'string' || typeof v === 'number') out[k] = v
    else if (Array.isArray(v) && v.every((x) => typeof x === 'string')) out[k] = v as string[]
  }
  // difficulty can be set on any question that has an answer
  if (typeof item.q === 'string' && !('tier' in out) && !('difficulty' in out)) out.tier = ''
  return out
}

export function FixEditor({ found, onSave }: { found: Found; onSave: (fix: Fix) => void }) {
  const [start] = useState(() => editable(found.item))
  const [form, setForm] = useState(start)
  const was = typeof found.item === 'string' ? found.item : String(found.item[found.key])
  const change = (k: string, v: Value) => setForm((f) => ({ ...f, [k]: v }))
  const changed = Object.fromEntries(Object.entries(form).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(start[k])))
  const fix = (hidden: boolean): Fix => ({ key: found.key, match: found.match, set: hidden ? {} : changed, hidden, was })
  const choices = Array.isArray(form.choices) ? form.choices : null

  return (
    <div className="fix-editor">
      {Object.entries(form).map(([k, v]) => (
        <div className="field" key={k}>
          <label>{LABELS[k] ?? k}</label>
          {Array.isArray(v) ? (
            v.map((x, i) => <input key={i} aria-label={`${LABELS[k] ?? k} ${i + 1}`} value={x} onChange={(e) => change(k, v.map((y, j) => (j === i ? e.target.value : y)))} />)
          ) : k === 'answer' && typeof v === 'number' && choices ? (
            <select aria-label="Answer" value={v} onChange={(e) => change(k, Number(e.target.value))}>
              {choices.map((c, i) => <option key={i} value={i}>{`${'ABCD'[i] ?? i + 1}. ${c}`}</option>)}
            </select>
          ) : k === 'tier' || k === 'difficulty' ? (
            <select aria-label="Difficulty" value={v} onChange={(e) => change(k, e.target.value)}>
              <option value="">Not set</option>
              {TIERS.map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
            </select>
          ) : (
            <input aria-label={LABELS[k] ?? k} value={v} type={typeof v === 'number' ? 'number' : 'text'} onChange={(e) => change(k, typeof v === 'number' ? Number(e.target.value) : e.target.value)} />
          )}
        </div>
      ))}
      <div className="row">
        <button type="button" className="btn primary" disabled={!Object.keys(changed).length} onClick={() => onSave(fix(false))}>Save fix</button>
        <button type="button" className="btn danger" onClick={() => onSave(fix(true))}>Hide from games</button>
      </div>
    </div>
  )
}

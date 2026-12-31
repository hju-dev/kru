import { useEffect, useState } from 'react'
import { live, newId, type ContentItem, type Fix, type MySet } from '../../lib/content'
import { findFlag, type Found } from '../../lib/contentFind'
import { findGame } from '../../lib/games'
import { useApp } from '../../store/app'
import { useContent } from '../../store/content'
import { FixEditor } from './FixEditor'
import { SetEditor } from './SetEditor'
import './Content.css'

type FlagItem = Extract<ContentItem, { type: 'flag' }>
const day = (t: number) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const stamp = () => Date.now()
const title = (slug: string) => findGame(slug)?.title ?? slug

/** Content: questions flagged during games (change or hide them) and Henry's own question sets. */
export function Content() {
  const conn = useApp((s) => s.conn)
  const { items, problem, put } = useContent()
  const [tab, setTab] = useState<'flags' | 'sets'>('flags')
  useEffect(() => {
    void useContent.getState().sync(useApp.getState().conn)
  }, [])
  const flags = live(items, 'flag').sort((a, b) => b.updated - a.updated)
  const fixes = live(items, 'fix').sort((a, b) => b.updated - a.updated)
  const sets = live(items, 'set').sort((a, b) => a.data.name.localeCompare(b.data.name))

  const [open, setOpen] = useState<{ id: string; found: Found | null | 'looking' } | null>(null)
  const [editing, setEditing] = useState<{ id: string; set: MySet } | null>(null)

  const remove = (x: ContentItem) => void put([{ ...x, deleted: true, updated: stamp() }], conn)

  function look(flag: FlagItem) {
    setOpen({ id: flag.id, found: 'looking' })
    void findFlag(flag.data).then((found) => setOpen((o) => (o?.id === flag.id ? { id: flag.id, found } : o)))
  }

  function saveFix(flag: FlagItem, fix: Fix) {
    // one fix per item: a later one replaces the earlier one and keeps its other changes
    const old = fixes.find((f) => f.data.key === fix.key && f.data.match === fix.match)
    const data = old && !fix.hidden ? { ...fix, set: { ...old.data.set, ...fix.set } } : fix
    setOpen(null)
    void put(
      [
        { id: old?.id ?? newId('x'), type: 'fix', updated: stamp(), data },
        { ...flag, deleted: true, updated: stamp() },
      ],
      conn,
    )
  }

  const current = flags.find((f) => f.id === open?.id)

  return (
    <main className="admin-page content-page">
      <h1>Content</h1>
      <div className="seg" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'flags'} className={tab === 'flags' ? 'on' : ''} onClick={() => setTab('flags')}>
          Flagged ({flags.length})
        </button>
        <button type="button" role="tab" aria-selected={tab === 'sets'} className={tab === 'sets' ? 'on' : ''} onClick={() => setTab('sets')}>
          My questions ({sets.length})
        </button>
      </div>
      {problem && <p className="error">{problem}</p>}

      {tab === 'flags' && (
        <div className={`content-cols${current ? ' picked' : ''}`}>
          <div>
            {!flags.length && <p className="card muted">Nothing flagged. During a game, tap the flag button on the left edge of a question.</p>}
            <ul className="content-list">
              {flags.map((f) => (
                <li key={f.id} className={f.id === open?.id ? 'on' : ''}>
                  <button type="button" onClick={() => look(f)}>
                    <b>{f.data.text}</b>
                    <span className="muted">{[title(f.data.game), f.data.level, day(f.updated)].filter(Boolean).join(' · ')}</span>
                  </button>
                </li>
              ))}
            </ul>
            {fixes.length > 0 && (
              <>
                <h2>Your fixes</h2>
                <ul className="content-list">
                  {fixes.map((f) => (
                    <li key={f.id} className="fix-row">
                      <span>
                        <b>{f.data.was}</b>
                        <span className="muted">{f.data.hidden ? 'Hidden' : 'Changed'} · {day(f.updated)}</span>
                      </span>
                      <button type="button" className="btn small" onClick={() => remove(f)}>Undo</button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
          {current && open && (
            <section className="card content-detail">
              <h2>{title(current.data.game)}</h2>
              <p className="muted">{current.data.text}</p>
              {open.found === 'looking' && <p>Looking…</p>}
              {open.found === null && <p>Kru could not find this in the built-in content. If it is from your own set, change it under My questions; if it is from your Sheet, change it there.</p>}
              {open.found && open.found !== 'looking' && <FixEditor key={current.id} found={open.found} onSave={(fix) => saveFix(current, fix)} />}
              <div className="row">
                <button type="button" className="btn" onClick={() => (setOpen(null), remove(current))}>Dismiss flag</button>
                <button type="button" className="btn ghost" onClick={() => setOpen(null)}>Close</button>
              </div>
            </section>
          )}
        </div>
      )}

      {tab === 'sets' &&
        (editing ? (
          <section className="card">
            <SetEditor
              key={editing.id}
              set={editing.set}
              onCancel={() => setEditing(null)}
              onSave={(data) => {
                setEditing(null)
                void put([{ id: editing.id, type: 'set', updated: stamp(), data }], conn)
              }}
            />
          </section>
        ) : (
          <>
            <p className="muted">Your sets appear with each quiz game's question sets for the same level.</p>
            <button type="button" className="btn primary" onClick={() => setEditing({ id: newId('s'), set: { level: 'M.2', name: '', questions: [] } })}>+ New set</button>
            <ul className="content-list">
              {sets.map((s) => (
                <li key={s.id} className="fix-row">
                  <span>
                    <b>{s.data.name}</b>
                    <span className="muted">{s.data.level} · {s.data.questions.length} questions</span>
                  </span>
                  <button type="button" className="btn small" onClick={() => setEditing({ id: s.id, set: s.data })}>Edit</button>
                  <button type="button" className="btn small" onClick={() => window.confirm(`Delete "${s.data.name}"?`) && remove(s)}>Delete</button>
                </li>
              ))}
            </ul>
          </>
        ))}
    </main>
  )
}

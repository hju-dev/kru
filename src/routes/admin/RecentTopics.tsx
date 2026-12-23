import { useEffect, useMemo, useState } from 'react'
import { recentTopics, topicsText } from '../../lib/recentTopics'
import { useSessions } from '../../store/sessions'

/** The question sets of the finished games still on this phone, with a Copy button. No student names. */
export function RecentTopics() {
  const { sessions, load } = useSessions()
  const rows = useMemo(() => recentTopics(Object.values(sessions)), [sessions])
  const [note, setNote] = useState('')
  useEffect(() => void load(), [load])

  async function copy() {
    try {
      await navigator.clipboard.writeText(topicsText(rows))
      setNote('Copied.')
    } catch {
      setNote('Couldn’t copy. Take a screenshot instead.')
    }
  }

  return (
    <section className="card">
      <h2>Recent game topics</h2>
      <p className="muted small">Question sets used in the quiz games this phone still remembers (the last 30 finished games).</p>
      {rows.length === 0 ? (
        <p>No saved quiz games on this device.</p>
      ) : (
        <>
          <ul className="topic-list">
            {rows.map((r) => (
              <li key={r.id}>
                <span className="muted small">
                  {r.date} · {r.class} · {r.game}
                </span>
                <span>{r.topic}</span>
              </li>
            ))}
          </ul>
          <div className="row">
            <button className="btn" onClick={() => void copy()}>
              Copy list
            </button>
            <span className="muted small">{note}</span>
          </div>
        </>
      )}
    </section>
  )
}

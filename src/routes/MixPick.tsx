import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { findGame } from '../lib/games'
import {
  applyMix,
  GROUP_COUNT,
  groupOf,
  inMixClasses,
  mixedSession,
  mixKey,
  MIXED_CLASS,
  playedBefore,
  resetGroup,
  setGroup,
  updateMix,
  type GroupEdits,
  type MixPick as Pick,
  type PlayedMap,
} from '../lib/mix'
import { storage } from '../lib/storage'
import { useApp } from '../store/app'
import { useSessions } from '../store/sessions'
import './MixPick.css'
import '../components/Christmas.css'

/**
 * Mixed group (Christmas Race Board): one list of the classes in MIX_CLASSES, with a header per class.
 * Tap one of the six ready-made groups (or pick by hand), untap anyone who is away; Next goes to the
 * normal team setup with only them. "Edit group" changes who is in a group for good (on this phone).
 */
export function MixPick() {
  const { game: slug = '' } = useParams()
  const navigate = useNavigate()
  const game = findGame(slug)
  const data = useApp((s) => s.data)
  const { sessions, put, patch } = useSessions()
  const [query, setQuery] = useState('')
  const [played, setPlayed] = useState<PlayedMap>({})
  const [picked, setPicked] = useState<Set<string> | null>(null)
  const [edits, setEdits] = useState<GroupEdits | null>(null)
  const [chosen, setChosen] = useState<number | null>(null)
  const [editing, setEditing] = useState(false)
  const [sure, setSure] = useState(false)

  useEffect(() => void useSessions.getState().load(), [])
  useEffect(() => {
    void storage.getPlayed(slug).then((p) => setPlayed(p ?? {}))
    void storage.getGroupEdits(slug).then((e) => setEdits(e ?? {}))
  }, [slug])

  // the unfinished mixed setup for this game, if Henry is changing the group
  const session = Object.values(sessions).find((s) => s.status === 'setup' && s.game === slug && !!s.mix && s.class === MIXED_CLASS)

  const classes = useMemo(
    () =>
      (data?.classes ?? [])
        .filter((c) => !c.archived && inMixClasses(c.name))
        .map((c) => ({ name: c.name, students: (data?.rosters[c.name] ?? []).filter((s) => s.active) }))
        .filter((c) => c.students.length > 0),
    [data],
  )

  // until Henry taps: the group already picked (when changing it), otherwise nobody
  const start = useMemo(() => new Set((session?.mix ?? []).map((m) => mixKey(m.class, m.sid))), [session?.mix])
  // an older unfinished setup may hold students from classes no longer in mixed groups: don't count them
  const sel = picked ?? new Set([...start].filter((k) => inMixClasses(k.split('|')[0])))
  const q = query.trim().toLowerCase()
  const match = (s: { no: number; nick: string }) => !q || s.nick.toLowerCase().includes(q) || String(s.no) === q

  // 0 = picking by hand. Until Henry taps: the group the unfinished setup came from.
  const group = chosen ?? session?.mixGroup ?? 0
  const everyone = classes.flatMap((c) => c.students.map((s) => ({ class: c.name, sid: s.id, no: s.no })))
  const groupNo = (cls: string, s: { id: number; no: number }) => groupOf(edits ?? {}, cls, s.id, s.no)
  const members = (g: number) => everyone.filter((s) => groupOf(edits ?? {}, s.class, s.sid, s.no) === g).map((s) => mixKey(s.class, s.sid))
  const sizes = Array.from({ length: GROUP_COUNT }, (_, i) => members(i + 1).length)
  const leftOver = everyone.length - sizes.reduce((a, b) => a + b, 0)

  function chooseGroup(g: number) {
    setChosen(g)
    setSure(false)
    setQuery('')
    setPicked(new Set(members(g))) // also while editing, or Next would play the old group
  }

  function saveEdits(next: GroupEdits) {
    setEdits(next)
    void storage.setGroupEdits(slug, next)
  }

  /** Edit mode: add the student to this group (moving them from another one) or take them out. */
  function edit(cls: string, s: { id: number; no: number }) {
    const add = groupNo(cls, s) !== group
    saveEdits(setGroup(edits ?? {}, cls, s.id, s.no, add ? group : 0))
    toggle([mixKey(cls, s.id)], add)
    setSure(false)
  }

  function reset() {
    if (!sure) return setSure(true)
    const next = resetGroup(edits ?? {}, everyone, group)
    saveEdits(next)
    setPicked(new Set(everyone.filter((s) => groupOf(next, s.class, s.sid, s.no) === group).map((s) => mixKey(s.class, s.sid))))
    setSure(false)
  }

  /** In a group, only its students (and today's extras) are listed; searching or editing lists everyone. */
  const listed = (cls: string, s: { id: number; no: number; nick: string }) =>
    match(s) && (!group || editing || !!q || sel.has(mixKey(cls, s.id)) || groupNo(cls, s) === group)

  function toggle(keys: string[], on: boolean) {
    setPicked((prev) => {
      const next = new Set(prev ?? start)
      for (const k of keys) {
        if (on) next.add(k)
        else next.delete(k)
      }
      return next
    })
  }

  function next() {
    // in class order, then roster order, so the ids (and the pool on the next screen) stay tidy
    const picks: Pick[] = classes.flatMap((c) =>
      c.students.filter((s) => sel.has(mixKey(c.name, s.id))).map((s) => ({ class: c.name, student: s })),
    )
    const mixGroup = group || undefined
    if (session) {
      patch(session.id, { ...applyMix(session, updateMix(session.mix ?? [], picks)), mixGroup })
    } else {
      put({ ...mixedSession(slug, updateMix([], picks), 4, data?.classes.find((c) => c.level)?.level ?? 'M.2'), mixGroup })
    }
    navigate(`/setup/${slug}?mix=1`, { replace: !!session })
  }

  if (!game || !game.mixed) {
    return (
      <main className="screen">
        <p>That game can’t be played by a mixed group.</p>
        <Link className="btn" to="/">
          ← Back to library
        </Link>
      </main>
    )
  }

  return (
    <main className={`mix${game.theme === 'christmas' ? ' xmas-theme' : ''}`}>
      {game.theme === 'christmas' && <div className="xmas-snow" aria-hidden />}
      <header className="mix-bar">
        <Link className="btn small ghost" to={session ? `/setup/${slug}?mix=1` : '/'} aria-label="Back">
          ←
        </Link>
        <div className="mix-title">
          <b>🎄 Mixed group</b>
          <span className="muted game-name"> · {game.title}</span>
        </div>
        <div className="mix-search">
          <input
            type="search"
            placeholder="Find a name or number"
            aria-label="Find a student"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            className="btn small ghost"
            disabled={sel.size === 0 && !group}
            onClick={() => {
              setPicked(new Set())
              setChosen(0)
              setEditing(false)
            }}
          >
            Clear all
          </button>
        </div>
        <span className="mix-count" aria-live="polite">
          <b>{sel.size}</b> picked
        </span>
        <button className="btn primary" disabled={sel.size === 0} onClick={next}>
          Next ▶
        </button>
      </header>

      {edits && classes.length > 0 && (
        <nav className="mix-groups" aria-label="Ready-made groups">
          <span className="mix-groups-label">Group</span>
          {sizes.map((n, i) => (
            <button
              key={i}
              className={`mix-group${group === i + 1 ? ' on' : ''}`}
              aria-pressed={group === i + 1}
              aria-label={`Group ${i + 1}, ${n} students`}
              onClick={() => chooseGroup(i + 1)}
            >
              <b>{i + 1}</b>
              <small>{n}</small>
            </button>
          ))}
          {group > 0 && (
            <button
              className={`btn small${editing ? ' primary' : ''}`}
              onClick={() => {
                setEditing(!editing)
                setSure(false)
                setQuery('')
              }}
            >
              {editing ? 'Done' : '✎ Edit group'}
            </button>
          )}
        </nav>
      )}

      <div className="mix-list">
        {editing && (
          <div className="mix-editing">
            <span>
              <b>Changing group {group}.</b> Tap to add or remove. Saved on this phone.
              {leftOver > 0 && ` ${leftOver} in no group.`}
            </span>
            <button className="btn small ghost" onClick={reset}>
              {sure ? 'Tap again to reset' : 'Reset to numbers'}
            </button>
          </div>
        )}
        {classes.length === 0 && <p className="muted">No students yet. Sync first (the button on the home screen).</p>}
        {classes.length > 0 && q && !classes.some((c) => c.students.some(match)) && <p className="muted">Nobody matches “{query.trim()}”.</p>}
        {classes.map((c) => {
          const shown = c.students.filter((s) => listed(c.name, s))
          if (shown.length === 0) return null
          const keys = c.students.map((s) => mixKey(c.name, s.id))
          const count = keys.filter((k) => sel.has(k)).length
          const all = count === keys.length
          return (
            <section key={c.name} className="mix-class" aria-label={c.name}>
              <div className="mix-head">
                <h2>{c.name}</h2>
                <span className="muted">
                  {count} / {keys.length}
                </span>
                <span className="grow" />
                {!q && !group && (
                  <button className="btn small" onClick={() => toggle(keys, !all)}>
                    {all ? 'Remove all' : 'Add all'}
                  </button>
                )}
              </div>
              <div className="mix-grid">
                {shown.map((s) => {
                  const k = mixKey(c.name, s.id)
                  const theirs = groupNo(c.name, s)
                  const on = editing ? theirs === group : sel.has(k)
                  const was = playedBefore(played, c.name, s.id, session?.id)
                  return (
                    <button key={k} className={`mix-st${on ? ' on' : ''}`} aria-pressed={on} onClick={() => (editing ? edit(c.name, s) : toggle([k], !on))}>
                      <span className="nick">{s.nick}</span>
                      <span className="meta">
                        <b>{s.no}</b>
                        {was && !editing && <i className="played">played</i>}
                        {(editing || !!q) && theirs > 0 && theirs !== group && <i className="played">G{theirs}</i>}
                      </span>
                    </button>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>
    </main>
  )
}

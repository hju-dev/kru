import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { studyApi, studyConnected } from '../lib/studyApi'
import { studyStore, type Board, type StudyProfile } from '../lib/studyStore'
import {
  BADGES, LIVES, STUDY_CLASSES, STUDY_PACK_URL, TIER_LABEL, advance, answer, badgesEarned, buildRun,
  isOver, multiplier, newRunId, parsePack, plural, startState, type RunState, type StudyQuestion,
} from '../lib/study'
import './Study.css'

type Phase = 'boot' | 'join' | 'home' | 'play' | 'end'
type Save = 'saving' | 'saved' | 'later' | 'local'

const LETTERS = ['A', 'B', 'C', 'D', 'E']

export function Study() {
  const code = (useParams().cls ?? '').toUpperCase()
  const className = STUDY_CLASSES[code]
  if (!className) return <PickClass />
  return <StudyClass key={code} code={code} className={className} />
}

/** /study with no class, or an unknown one: two links. */
function PickClass() {
  return (
    <main className="study st-center">
      <div className="st-card st-narrow">
        <h1>Kru Study</h1>
        <p className="st-muted">Choose your class.</p>
        <div className="st-stack">
          {Object.entries(STUDY_CLASSES).map(([c, name]) => (
            <Link key={c} className="btn primary st-big" to={`/study/${c}`}>
              {name}
            </Link>
          ))}
        </div>
      </div>
    </main>
  )
}

function StudyClass({ code, className }: { code: string; className: string }) {
  const [phase, setPhase] = useState<Phase>('boot')
  const [pool, setPool] = useState<StudyQuestion[]>([])
  const [profile, setProfile] = useState<StudyProfile | null>(null)
  const [problem, setProblem] = useState('')
  const [run, setRun] = useState<StudyQuestion[]>([])
  const [result, setResult] = useState<{ state: RunState; fresh: string[]; newBest: boolean; save: Save } | null>(null)
  const profileRef = useRef<StudyProfile | null>(null)

  const save = useCallback(async (p: StudyProfile) => {
    profileRef.current = p
    setProfile(p)
    await studyStore.setProfile(p)
  }, [])

  /** Sends runs waiting in the queue. Returns true if the queue is empty afterwards. */
  const flush = useCallback(
    async (p: StudyProfile): Promise<{ profile: StudyProfile; empty: boolean }> => {
      if (!studyConnected) return { profile: p, empty: p.pending.length === 0 }
      let cur = p
      while (cur.pending.length) {
        const [first, ...rest] = cur.pending
        const reply = await studyApi.submit(first)
        if (reply.ok) cur = { ...cur, pending: rest, board: reply.board ?? cur.board }
        else if (reply.error === 'no-match' || reply.error === 'bad-run') cur = { ...cur, pending: rest } // will never be accepted
        else break // offline or too fast: try again later
      }
      return { profile: cur, empty: cur.pending.length === 0 }
    },
    [],
  )

  // load the questions and the saved profile
  useEffect(() => {
    let live = true
    void (async () => {
      try {
        const res = await fetch(STUDY_PACK_URL)
        const qs = parsePack(await res.json())
        if (!qs.length) throw new Error('empty')
        const p = await studyStore.getProfile(code)
        if (!live) return
        setPool(qs)
        if (p) {
          profileRef.current = p
          setProfile(p)
          setPhase('home')
        } else setPhase('join')
      } catch {
        if (live) setProblem('The questions could not load. Check your internet connection and reload the page.')
      }
    })()
    return () => {
      live = false
    }
  }, [code])

  // on the home screen: send waiting runs and refresh the leaderboard
  useEffect(() => {
    if (phase !== 'home' || !profileRef.current || !studyConnected) return
    let live = true
    void (async () => {
      let p = profileRef.current!
      const f = await flush(p)
      p = f.profile
      const reply = await studyApi.board(className, p.no, p.nick)
      if (reply.ok && reply.board) p = { ...p, board: reply.board, best: Math.max(p.best, reply.board.mine?.best ?? 0) }
      if (live) await save(p)
    })()
    return () => {
      live = false
    }
  }, [phase, className, flush, save])

  async function join(no: number, nick: string) {
    setProblem('')
    let board: Board | undefined
    let name = nick.trim()
    if (studyConnected) {
      const reply = await studyApi.join(className, no, nick)
      if (!reply.ok) {
        setProblem(
          reply.error === 'no-match'
            ? 'No match. Check your number and your nickname (spelled the way your teacher wrote it).'
            : 'Could not reach the leaderboard. Check your internet connection and try again.',
        )
        return
      }
      board = reply.board
      name = reply.nick ?? name
    }
    const p: StudyProfile = {
      code, no, nick: name, best: board?.mine?.best ?? 0, runs: board?.mine?.runs ?? 0,
      badges: board?.mine?.badges ?? [], seen: [], pending: [], board,
    }
    await save(p)
    setPhase('home')
  }

  function startRun() {
    if (!profile) return
    const built = buildRun(pool, profile.seen)
    void save({ ...profile, seen: built.seen })
    setRun(built.run)
    setResult(null)
    setPhase('play')
  }

  async function finish(state: RunState) {
    const p = profileRef.current!
    const totalRuns = p.runs + 1
    const badges = badgesEarned(state, totalRuns)
    const newBest = state.score > p.best
    const submission = {
      cls: className, no: p.no, nick: p.nick, runId: newRunId(), score: state.score,
      correct: state.correct, answered: state.answered, badges,
    }
    const next: StudyProfile = {
      ...p,
      best: Math.max(p.best, state.score),
      runs: totalRuns,
      badges: [...new Set([...p.badges, ...badges])],
      pending: [...p.pending, submission],
    }
    setResult({ state, fresh: badges.filter((b) => !p.badges.includes(b)), newBest, save: studyConnected ? 'saving' : 'local' })
    setPhase('end')
    await save(next)
    if (!studyConnected) return
    const f = await flush(next)
    await save(f.profile)
    setResult((r) => (r ? { ...r, save: f.empty ? 'saved' : 'later' } : r))
  }

  async function switchStudent() {
    await studyStore.clearProfile(code)
    profileRef.current = null
    setProfile(null)
    setProblem('')
    setPhase('join')
  }

  if (phase === 'boot') {
    return (
      <main className="study st-center">
        <p className={problem ? 'st-error' : 'st-muted'}>{problem || 'Loading...'}</p>
      </main>
    )
  }
  if (phase === 'join') return <Join className={className} problem={problem} onJoin={join} />
  if (phase === 'home' && profile) {
    return <Home profile={profile} className={className} onStart={startRun} onSwitch={switchStudent} />
  }
  if (phase === 'play') {
    return <Play run={run} onFinish={finish} onQuit={() => setPhase('home')} />
  }
  if (phase === 'end' && result && profile) {
    return (
      <End
        result={result}
        profile={profile}
        onAgain={startRun}
        onHome={() => setPhase('home')}
        onRetry={async () => {
          setResult((r) => (r ? { ...r, save: 'saving' } : r))
          const f = await flush(profileRef.current!)
          await save(f.profile)
          setResult((r) => (r ? { ...r, save: f.empty ? 'saved' : 'later' } : r))
        }}
      />
    )
  }
  return null
}

// ───────────────────────────── Join ─────────────────────────────

function Join({ className, problem, onJoin }: { className: string; problem: string; onJoin: (no: number, nick: string) => Promise<void> }) {
  const [no, setNo] = useState('')
  const [nick, setNick] = useState('')
  const [busy, setBusy] = useState(false)
  const ok = /^\d{1,3}$/.test(no.trim()) && nick.trim().length > 0
  return (
    <main className="study st-center">
      <form
        className="st-card st-narrow"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!ok || busy) return
          setBusy(true)
          await onJoin(Number(no), nick)
          setBusy(false)
        }}
      >
        <p className="st-kicker">Kru Study</p>
        <h1>{className}</h1>
        <p className="st-muted">Midterm practice for Term 2. It is practice only: nothing here is graded.</p>
        <label className="st-field">
          <span>Student number</span>
          <input inputMode="numeric" autoComplete="off" value={no} onChange={(e) => setNo(e.target.value)} maxLength={3} />
        </label>
        <label className="st-field">
          <span>Nickname</span>
          <input autoComplete="off" autoCapitalize="none" value={nick} onChange={(e) => setNick(e.target.value)} maxLength={30} />
        </label>
        {problem ? (
          <p className="st-error" role="alert">
            {problem}
          </p>
        ) : null}
        <button className="btn primary st-big" type="submit" disabled={!ok || busy}>
          {busy ? 'Checking...' : 'Start'}
        </button>
        {!studyConnected ? <p className="st-note">The leaderboard is not connected yet. Your scores stay on this device.</p> : null}
      </form>
    </main>
  )
}

// ───────────────────────────── Home ─────────────────────────────

function Home({ profile, className, onStart, onSwitch }: { profile: StudyProfile; className: string; onStart: () => void; onSwitch: () => void }) {
  const mine = profile.board?.mine
  return (
    <main className="study">
      <header className="st-head">
        <div>
          <p className="st-kicker">Kru Study · {className}</p>
          <h1>Hi, {profile.nick}</h1>
        </div>
        <button className="st-link" onClick={onSwitch}>
          Not you?
        </button>
      </header>

      <div className="st-layout">
        <section className="st-card st-hero">
          <p className="st-muted">Term 2 midterm practice: reported speech and grammar</p>
          <button className="btn primary st-big" onClick={onStart}>
            {profile.runs ? 'Play a run' : 'Play your first run'}
          </button>
          <p className="st-rules">
            10 questions, easy to impossible. You have {LIVES} lives. Right answers in a row raise your bonus up to x2.
          </p>
          <dl className="st-stats">
            <div>
              <dt>Best score</dt>
              <dd>{profile.best}</dd>
            </div>
            <div>
              <dt>Runs played</dt>
              <dd>{profile.runs}</dd>
            </div>
            <div>
              <dt>Your rank</dt>
              <dd>{mine ? `#${mine.rank}` : '-'}</dd>
            </div>
          </dl>
        </section>

        <section className="st-card">
          <h2>Leaderboard</h2>
          <Leaderboard board={profile.board} />
        </section>

        <section className="st-card st-wide">
          <h2>Badges</h2>
          <BadgeGrid owned={profile.badges} />
        </section>
      </div>
    </main>
  )
}

function Leaderboard({ board }: { board?: Board }) {
  if (!studyConnected) return <p className="st-muted">Not connected yet.</p>
  if (!board || !board.top.length) return <p className="st-muted">No scores yet. Be the first.</p>
  const meInTop = board.top.some((r) => r.mine)
  return (
    <ol className="st-board" aria-label="Class leaderboard, best score">
      {board.top.map((r, i) => (
        <li key={i} className={r.mine ? 'mine' : ''}>
          <span className="rank">#{r.rank}</span>
          <span className="who">{r.mine ? 'You' : 'Classmate'}</span>
          <span className="score">{r.best}</span>
        </li>
      ))}
      {!meInTop && board.mine ? (
        <li className="mine gap">
          <span className="rank">#{board.mine.rank}</span>
          <span className="who">You</span>
          <span className="score">{board.mine.best}</span>
        </li>
      ) : null}
    </ol>
  )
}

function BadgeGrid({ owned, fresh = [] }: { owned: string[]; fresh?: string[] }) {
  return (
    <ul className="st-badges">
      {BADGES.map((b) => {
        const has = owned.includes(b.id)
        return (
          <li key={b.id} className={`${has ? 'has' : ''} ${fresh.includes(b.id) ? 'new' : ''}`}>
            <Medal on={has} />
            <span className="name">{b.name}</span>
            <span className="how">{b.how}</span>
          </li>
        )
      })}
    </ul>
  )
}

// ───────────────────────────── Play ─────────────────────────────

function Play({ run, onFinish, onQuit }: { run: StudyQuestion[]; onFinish: (s: RunState) => void; onQuit: () => void }) {
  const [state, setState] = useState<RunState>(startState)
  const [picked, setPicked] = useState<number | null>(null)
  const [gained, setGained] = useState(0)
  const q = run[state.index]
  const answered = picked !== null

  const choose = useCallback(
    (i: number) => {
      if (picked !== null || !q) return
      const r = answer(state, q, i)
      setPicked(i)
      setGained(r.gained)
      setState(r.state)
    },
    [picked, q, state],
  )

  const next = useCallback(() => {
    if (picked === null) return
    if (isOver(state, run.length)) onFinish(state)
    else {
      setState(advance(state))
      setPicked(null)
    }
  }, [picked, state, run.length, onFinish])

  // keyboard on laptops: 1-4 to answer, Enter or Space for next
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const n = Number(e.key)
      if (n >= 1 && n <= (q?.choices.length ?? 0)) choose(n - 1)
      else if ((e.key === 'Enter' || e.key === ' ') && picked !== null) {
        e.preventDefault()
        next()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [choose, next, picked, q])

  const nextRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (answered) nextRef.current?.focus({ preventScroll: false })
  }, [answered])

  if (!q) return null
  const right = answered && picked === q.answer
  const last = isOver(state, run.length)
  const mult = multiplier(state.streak)

  return (
    <main className="study st-play">
      <header className="st-bar">
        <button className="st-link" onClick={onQuit}>
          Quit
        </button>
        <div className="st-progress" role="progressbar" aria-valuemin={0} aria-valuemax={run.length} aria-valuenow={state.index + 1} aria-label="Question">
          {run.map((_, i) => (
            <span key={i} className={i < state.index || (i === state.index && answered) ? 'done' : i === state.index ? 'now' : ''} />
          ))}
        </div>
        <div className="st-lives" aria-label={plural(state.lives, 'life', 'lives')}>
          {Array.from({ length: LIVES }, (_, i) => (
            <Heart key={i} full={i < state.lives} />
          ))}
        </div>
      </header>

      <div className="st-meta">
        <span className={`st-tier t-${q.tier}`}>{TIER_LABEL[q.tier]}</span>
        <span className="st-count">
          Question {state.index + 1} of {run.length}
        </span>
        <span className="st-streak" title="Bonus for right answers in a row">
          <Flame /> x{mult.toFixed(1)}
        </span>
        <span className="st-score" aria-label="Score">
          {state.score}
        </span>
      </div>

      <section className="st-q">
        <p className="st-qtext">{q.q}</p>
        <div className="st-choices" role="group" aria-label="Answers">
          {q.choices.map((c, i) => {
            const cls = answered ? (i === q.answer ? 'right' : i === picked ? 'wrong' : 'dim') : ''
            return (
              <button key={i} className={`st-choice ${cls}`} disabled={answered} onClick={() => choose(i)}>
                <span className="letter">{LETTERS[i]}</span>
                <span className="text">{c}</span>
                {answered && i === q.answer ? <Tick /> : null}
                {answered && i === picked && i !== q.answer ? <Cross /> : null}
              </button>
            )
          })}
        </div>
      </section>

      {answered ? (
        <section className={`st-feedback ${right ? 'right' : 'wrong'}`} aria-live="polite">
          <p className="verdict">{right ? `Right! +${gained}` : state.lives <= 0 ? 'Not quite. No lives left.' : 'Not quite. You lose a life.'}</p>
          {q.why ? <p className="why">{q.why}</p> : null}
          <button ref={nextRef} className="btn primary st-big" onClick={next}>
            {last ? 'See my score' : 'Next question'}
          </button>
        </section>
      ) : null}
    </main>
  )
}

// ───────────────────────────── End ─────────────────────────────

function End({
  result, profile, onAgain, onHome, onRetry,
}: {
  result: { state: RunState; fresh: string[]; newBest: boolean; save: Save }
  profile: StudyProfile
  onAgain: () => void
  onHome: () => void
  onRetry: () => void
}) {
  const { state } = result
  const fresh = result.fresh
  const mine = profile.board?.mine
  return (
    <main className="study">
      <div className="st-layout st-end">
        <section className="st-card st-hero">
          <p className="st-kicker">{state.lives <= 0 ? 'Out of lives' : 'Run complete'}</p>
          <p className="st-bigscore">{state.score}</p>
          {result.newBest ? <p className="st-newbest">New best score</p> : <p className="st-muted">Your best: {profile.best}</p>}
          <p className="st-muted">
            {state.correct} of {state.answered} right · longest streak {state.bestStreak}
          </p>
          {result.save === 'saving' ? <p className="st-note">Saving to the leaderboard...</p> : null}
          {result.save === 'saved' ? (
            <p className="st-note ok">Saved{mine ? `. You are #${mine.rank} in your class.` : '.'}</p>
          ) : null}
          {result.save === 'later' ? (
            <p className="st-note">
              Not saved yet. It will send next time you open this page with internet.{' '}
              <button className="st-link" onClick={onRetry}>
                Try now
              </button>
            </p>
          ) : null}
          {result.save === 'local' ? <p className="st-note">The leaderboard is not connected yet. Your score is kept on this device.</p> : null}
          <div className="st-actions">
            <button className="btn primary st-big" onClick={onAgain}>
              Play again
            </button>
            <button className="btn st-big" onClick={onHome}>
              Leaderboard
            </button>
          </div>
        </section>
        <section className="st-card">
          <h2>{fresh.length ? 'New badges' : 'Badges'}</h2>
          <BadgeGrid owned={profile.badges} fresh={fresh} />
        </section>
      </div>
    </main>
  )
}

// ───────────────────────────── Icons ─────────────────────────────

function Heart({ full }: { full: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" className={full ? 'heart full' : 'heart'}>
      <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 2.8 5 6.2 5c2 0 3.4 1.1 4.2 2.4h3.2C14.4 6.1 15.8 5 17.8 5c3.4 0 5.3 3.4 3.8 6.8C19.5 16.4 12 21 12 21z" fill={full ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  )
}
function Flame() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M12 2c1 4-3 6-3 10a4 4 0 0 0 8 0c0-2-1-3-1-5 3 2 5 5 5 8a9 9 0 0 1-18 0c0-6 6-8 9-13z" fill="currentColor" />
    </svg>
  )
}
function Tick() {
  return (
    <svg className="mark" viewBox="0 0 24 24" width="26" height="26" aria-label="Right answer">
      <path d="M4 12.5l5 5L20 6.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
function Cross() {
  return (
    <svg className="mark" viewBox="0 0 24 24" width="26" height="26" aria-label="Your answer">
      <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}
function Medal({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 32 32" width="40" height="40" aria-hidden="true" className={on ? 'medal on' : 'medal'}>
      <path d="M10 3h5l2 8h-5zM22 3h-5l-2 8h5z" fill="currentColor" opacity=".55" />
      <circle cx="16" cy="20" r="9" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2.5" />
      <path d="M16 15l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z" fill={on ? 'var(--bg)' : 'currentColor'} opacity={on ? 1 : 0.45} />
    </svg>
  )
}

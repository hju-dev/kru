import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { findGame, gameUrl, RETIRED_GAMES } from '../lib/games'
import { type AnswerStats, initMessage, todayKey, type Session } from '../lib/session'
import { classKeyOf } from '../lib/bootstrap'
import { mergeNotes } from '../lib/results'
import { storage } from '../lib/storage'
import { useWakeLock } from '../lib/useWakeLock'
import { useApp } from '../store/app'
import { useSessions } from '../store/sessions'
import { FrameStuck } from '../components/FrameStuck'
import { TeamsReveal } from '../components/TeamsReveal'
import { useFrameReady } from '../lib/useFrameReady'
import { applyTeamLayout, benchFor } from '../lib/roster'
import './Play.css'

const FADE_MS = 3000
const FINISH_WAIT_MS = 2000

/** Totals from the live score log: used if a game doesn't answer "finish". */
function totalsFromLog(s: Session): Record<string, number> {
  const totals: Record<string, number> = {}
  for (const t of s.teams) totals[t.id] = 0
  if (s.teacherTeam) totals[s.teacherTeam.id] = 0
  for (const e of s.log) totals[e.teamId] = (totals[e.teamId] ?? 0) + e.delta
  return totals
}

export function Play() {
  const { id = '' } = useParams()
  const session = useSessions((st) => st.sessions[id])
  const loaded = useSessions((st) => st.loaded)
  useEffect(() => void useSessions.getState().load(), [])

  if (!loaded) return <main className="play" />
  if (!session) return <Navigate to="/" replace />
  if (session.status === 'review') return <Navigate to={`/results/${id}`} replace />
  // "Change teams" on the teams screen: back to team setup with the same teams
  if (session.status === 'setup') return <Navigate to={`/setup/${session.game}${session.mix ? '?mix=1' : ''}`} replace />
  if (session.status !== 'playing') return <Navigate to="/" replace />
  if (RETIRED_GAMES[session.game]) return <RetiredGame session={session} />
  if (session.teamsShown === false) return <TeamsScreen session={session} />
  return <PlayFrame session={session} />
}

/** Group games: the teams, big, before the game's own slides (students find their team and move). */
function TeamsScreen({ session }: { session: Session }) {
  const patch = useSessions((st) => st.patch)
  return (
    <TeamsReveal
      session={session}
      title={findGame(session.game)?.title ?? session.game}
      onStart={() => patch(session.id, { teamsShown: true })}
      // back to team setup with the same teams (the setup screen reuses this session; Play then redirects there)
      onChange={() => patch(session.id, { status: 'setup', teams: [], teamsShown: undefined })}
    />
  )
}

/** A game that was taken out of the library: skip straight to the review screen with the points it had. */
function RetiredGame({ session }: { session: Session }) {
  const patch = useSessions((st) => st.patch)
  useEffect(() => {
    patch(session.id, { status: 'review', scores: totalsFromLog(session) })
  }, [patch, session])
  return <main className="play" />
}

function PlayFrame({ session }: { session: Session }) {
  const navigate = useNavigate()
  const patch = useSessions((st) => st.patch)
  const frame = useRef<HTMLIFrameElement>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [showHome, setShowHome] = useState(true)
  // the game is on its title screen: the home button stays solid
  const [onTitle, setOnTitle] = useState(false)
  const [menu, setMenu] = useState(false)
  const [armedRestart, setArmedRestart] = useState(false)
  const finishTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const fadeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const game = findGame(session.game)
  const { stuck, markReady } = useFrameReady(reloadKey)
  useWakeLock()

  const wake = useCallback(() => {
    setShowHome(true)
    clearTimeout(fadeTimer.current)
    fadeTimer.current = setTimeout(() => setShowHome(false), FADE_MS)
  }, [])
  useEffect(() => {
    // the button starts visible; fade it after a few seconds
    fadeTimer.current = setTimeout(() => setShowHome(false), FADE_MS)
    return () => clearTimeout(fadeTimer.current)
  }, [])

  const goToResults = useCallback(
    (scores: Record<string, number>, notes?: string, stats?: AnswerStats) => {
      clearTimeout(finishTimer.current)
      patch(session.id, (s) => ({ status: 'review', scores, stats, notes: mergeNotes(s.notes, notes) }))
      navigate(`/results/${session.id}`, { replace: true })
    },
    [navigate, patch, session.id],
  )

  // Messages from the game (HANDOFF section 6). Only accept our own frame, same origin.
  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow) return
      const d = e.data as { type?: string; state?: unknown; teamId?: string; delta?: number; reason?: string; scores?: { teamId: string; points: number }[]; notes?: string; stats?: AnswerStats }
      const current = useSessions.getState().sessions[session.id]
      if (!current) return
      switch (d?.type) {
        case 'kru:ready': {
          markReady()
          // the game's memory for this class today (e.g. who Name Picker has already picked)
          const target = frame.current?.contentWindow
          const ck = classKeyOf(current.class)
          void Promise.all([
            storage.getDayState(current.game, ck, todayKey()).catch(() => undefined),
            storage.getKeepState(findGame(current.game)?.keepAs ?? current.game, ck).catch(() => undefined),
            findGame(current.game)?.sharedCounts ? storage.getOtherKeepStates(current.game, ck).catch(() => []) : [],
            storage.getSharedState(current.game).catch(() => undefined),
          ]).then(([day, keep, others, shared]) => {
              const msg = initMessage(current, benchFor(current, useApp.getState().data?.rosters[current.class]))
              const extra: Record<string, unknown> = { day: day ?? null, keep: keep ?? null, others, shared: shared ?? null }
              if (findGame(current.game)?.sheetQuestions) {
                // Quiz Battle: the Questions tab sets for this level (from the last Sync)
                const data = useApp.getState().data
                extra.questions = (data?.questions ?? []).filter((q) => q.level === current.level)
                extra.questionProblems = data?.questionProblems ?? []
              }
              target?.postMessage({ ...msg, session: { ...msg.session, ...extra } }, location.origin)
            })
          break
        }
        case 'kru:title':
          setOnTitle(!!(d as { on?: unknown }).on)
          if (!(d as { on?: unknown }).on) wake()
          break
        case 'kru:keep':
          void storage.setKeepState(findGame(current.game)?.keepAs ?? current.game, classKeyOf(current.class), (d as { data?: unknown }).data).catch(() => undefined)
          break
        case 'kru:shared':
          void storage.setSharedState(current.game, (d as { data?: unknown }).data).catch(() => undefined)
          break
        case 'kru:day':
          void storage.setDayState(current.game, classKeyOf(current.class), todayKey(), (d as { data?: unknown }).data).catch(() => undefined)
          break
        case 'kru:state':
          patch(session.id, { state: d.state })
          break
        case 'kru:teams': {
          // Henry moved, added or removed students in the game's roster pop-up: rebuild the teams from the keys
          const teams = applyTeamLayout(current.teams, benchFor(current, useApp.getState().data?.rosters[current.class]), (d as { teams?: unknown }).teams)
          if (teams) patch(session.id, { teams })
          break
        }
        case 'kru:score':
          if (d.teamId && typeof d.delta === 'number') {
            patch(session.id, (s) => ({ log: [...s.log, { teamId: d.teamId!, delta: d.delta!, reason: d.reason, at: Date.now() }] }))
          }
          break
        case 'kru:finish-wait':
          // the game is showing its podium first; it sends kru:finish when Henry taps "Save scores & finish"
          clearTimeout(finishTimer.current)
          break
        case 'kru:finish': {
          const scores = totalsFromLog(current)
          for (const sc of d.scores ?? []) if (typeof sc.points === 'number') scores[sc.teamId] = sc.points
          goToResults(scores, d.notes, d.stats)
          break
        }
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [goToResults, patch, session.id, markReady, wake])

  // Taps inside the game bring the home button back
  function onFrameLoad() {
    try {
      frame.current?.contentDocument?.addEventListener('pointerdown', wake)
    } catch {
      /* not same-origin: ignore */
    }
  }

  function finish() {
    setMenu(false)
    frame.current?.contentWindow?.postMessage({ type: 'kru:finish-request' }, location.origin)
    // a game that doesn't answer still gets reviewed, using the live score log
    finishTimer.current = setTimeout(() => goToResults(totalsFromLog(useSessions.getState().sessions[session.id] ?? session)), FINISH_WAIT_MS)
  }

  function restart() {
    if (!armedRestart) return setArmedRestart(true)
    patch(session.id, { state: undefined, log: [] })
    setArmedRestart(false)
    setMenu(false)
    setOnTitle(false)
    setReloadKey((k) => k + 1)
  }

  return (
    <main className="play">
      <iframe
        key={reloadKey}
        ref={frame}
        className="game-frame"
        src={gameUrl(session.game)}
        title={game?.title ?? 'Game'}
        onLoad={onFrameLoad}
        allow="screen-wake-lock"
      />
      {stuck && <FrameStuck title={game?.title ?? 'The game'} onRetry={() => setReloadKey((k) => k + 1)} />}
      <button
        className={`home-btn${onTitle ? ' solid' : showHome ? '' : ' faded'}`}
        onClick={() => {
          wake()
          setMenu(true)
          setArmedRestart(false)
        }}
        aria-label="Game menu"
      >
        ⌂
      </button>

      {menu && (
        <div className="play-menu-backdrop" onClick={() => setMenu(false)}>
          <div className="play-menu" role="dialog" aria-label="Game menu" onClick={(e) => e.stopPropagation()}>
            <p className="muted">
              {game?.title} · {session.class}
            </p>
            <button className="btn end" onClick={finish}>
              Finish &amp; review scores
            </button>
            <Link className="btn" to="/">
              Back to library (keep game)
            </Link>
            <button className={`btn ${armedRestart ? 'danger' : 'ghost'}`} onClick={restart}>
              {armedRestart ? 'Tap again: restart and lose scores' : 'Restart game'}
            </button>
            <button className="btn ghost" onClick={() => setMenu(false)}>
              Keep playing
            </button>
          </div>
        </div>
      )}

      <div className="turn-hint" aria-hidden>
        <span>↻</span>
        Turn the phone sideways
      </div>
    </main>
  )
}

import type { Level } from '../types'
import type { Bin } from './teams'
import { displayTeams, type MixStudent } from './mix'
import { memberKey } from './roster'

export type Mode = 'solo' | 'group'
export type SessionStatus = 'setup' | 'playing' | 'review' | 'submitted' | 'discarded'

export interface Member {
  no: number
  nick: string
  /** mixed groups only: the student's own class (their Results row goes there) */
  class?: string
}

export interface Team {
  id: string
  name: string
  members: Member[]
}

/** One game played by one class. Lives on the phone until it is submitted (or discarded). */
export interface Session {
  id: string
  createdAt: number
  updatedAt: number
  status: SessionStatus
  class: string
  game: string // slug
  level: Level
  mode: Mode
  /** a unit made from Henry's Gamma lessons (public/units/<id>.json), picked on the setup screen; none = built-in content */
  unit?: string
  /** the question set picked before the team builder (a deck key for Quiz Island / Point 1-4, a set key for the Battle games) */
  setKey?: string
  /** a mixed group from several classes (Christmas Race Board): the students picked, with session ids 1..n */
  mix?: MixStudent[]
  /** the ready-made Christmas group (1-6) the mix came from, if any */
  mixGroup?: number

  // team setup (status "setup")
  size: number
  bins: Bin[]
  absent: number[]
  teacher: boolean
  leaveOut: boolean

  // fixed when the game starts
  teams: Team[]
  teacherTeam: { id: string; name: string } | null

  // while playing
  state?: unknown // the game's own saved state
  log: { teamId: string; delta: number; reason?: string; at: number }[]

  // review
  scores: Record<string, number> | null
  /** right answers out of questions asked, per team id and per chosen student (member key); games that judge each answer */
  stats?: AnswerStats
  /** false = the teams screen hasn't been shown yet (group games show it once, before the game) */
  teamsShown?: boolean
  notes: string
  submittedAt?: number
}

export interface AnswerStats {
  t: Record<string, [right: number, asked: number]>
  m: Record<string, [right: number, asked: number]>
}

export const TEACHER_NAME = 'T. Henry'

/** The message sent to a game when it opens (HANDOFF section 6). */
/**
 * A class tool (Name Picker): no team setup. Every present student plays as themselves and the
 * session starts straight away.
 */
export function quickSession(
  cls: { name: string; level: Level | null },
  game: string,
  roster: { id: number; no: number; nick: string; active: boolean }[],
  absent: number[],
  now = new Date(),
  fullRoster = false,
): Session {
  const present = roster.filter((s) => s.active && (fullRoster || !absent.includes(s.id)))
  return {
    id: newSessionId(now),
    createdAt: now.getTime(),
    updatedAt: now.getTime(),
    status: 'playing',
    class: cls.name,
    game,
    level: cls.level ?? 'M.2',
    mode: 'solo',
    size: 1,
    bins: [],
    absent,
    teacher: false,
    leaveOut: false,
    teams: present.map((s) => ({ id: `s${s.id}`, name: s.nick, members: [{ no: s.no, nick: s.nick }] })),
    teacherTeam: null,
    log: [],
    scores: null,
    notes: '',
  }
}

export function initMessage(s: Session, bench: Member[] = []) {
  // every member gets a key: the roster pop-up sends keys back (kru:teams), never the display names
  const keyed = (m: Member) => ({ ...m, key: memberKey(m) })
  const shown = displayTeams([...s.teams.map((t) => ({ ...t, members: t.members.map(keyed) })), { id: '', name: '', members: bench.map(keyed) }])
  return {
    type: 'kru:init',
    session: {
      id: s.id,
      class: s.class,
      level: s.level,
      unit: s.unit ?? null,
      setKey: s.setKey ?? null,
      mode: s.mode,
      // mixed groups: "Nok (2/3)" when two students share a nickname
      teams: shown.slice(0, -1),
      // students who are on no team and can be added during the game (group games only)
      bench: shown[shown.length - 1].members,
      // team ids of students marked absent today (only set for tools that get the full roster)
      absentIds: (s.absent ?? []).map((id) => `s${id}`),
      teacherTeam: s.teacherTeam,
      resume: s.state,
    },
  }
}

/** "20261104-1405-k3f9": readable, sortable, unique enough for one teacher. */
export function newSessionId(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  const stamp = `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}`
  return `${stamp}-${Math.random().toString(36).slice(2, 6)}`
}

export function todayKey(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`
}

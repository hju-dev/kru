/**
 * Pure rules for the solo study page (/study/M32, /study/M33). No network, no storage here, so it is all testable.
 * Practice only: scores come from the student's own device and are never used for marks.
 */

export const STUDY_PACK_URL = '/units/m3-english-t2-midterm-practice.json'

/** The link code -> the class name the Sheet's roster uses. */
export const STUDY_CLASSES: Record<string, string> = { M32: 'M.3/2', M33: 'M.3/3' }

export const LIVES = 3
export const TIERS = ['easy', 'medium', 'hard', 'impossible'] as const
export type Tier = (typeof TIERS)[number]
/** Questions per run, easy to impossible, so a run ramps up. */
export const RUN_MIX: Record<Tier, number> = { easy: 3, medium: 3, hard: 2, impossible: 2 }
export const RUN_LENGTH = 10
export const TIER_POINTS: Record<Tier, number> = { easy: 10, medium: 20, hard: 30, impossible: 40 }
export const TIER_LABEL: Record<Tier, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard', impossible: 'Impossible' }
/** The streak bonus stops growing at x2. */
export const MAX_MULTIPLIER = 2

export interface StudyQuestion {
  id: number
  q: string
  choices: string[]
  /** 0-based index of the right choice */
  answer: number
  tier: Tier
  why: string
}

/** Reads the unit pack JSON into questions. Anything unusable is skipped. */
export function parsePack(json: unknown): StudyQuestion[] {
  const sets = (json as { sets?: { questions?: unknown[] }[] })?.sets ?? []
  const out: StudyQuestion[] = []
  for (const set of sets) {
    for (const raw of set.questions ?? []) {
      const r = raw as Record<string, unknown>
      const tier = r.tier as Tier
      if (
        typeof r.q === 'string' &&
        Array.isArray(r.choices) &&
        r.choices.length >= 2 &&
        typeof r.answer === 'number' &&
        r.answer >= 0 &&
        r.answer < r.choices.length &&
        (TIERS as readonly string[]).includes(tier)
      ) {
        out.push({ id: out.length, q: r.q, choices: r.choices.map(String), answer: r.answer, tier, why: typeof r.why === 'string' ? r.why : '' })
      }
    }
  }
  return out
}

export function shuffled<T>(items: T[], rand: () => number = Math.random): T[] {
  const a = items.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * Picks the questions for one run. Questions this student has not seen come first; when a tier runs out,
 * that tier starts over, so every question gets asked before any repeats.
 * Returns the run (easy first, impossible last) and the updated "seen" list.
 */
export function buildRun(pool: StudyQuestion[], seen: number[], rand: () => number = Math.random) {
  const seenSet = new Set(seen)
  const run: StudyQuestion[] = []
  const newSeen = new Set(seen)
  for (const tier of TIERS) {
    const tierQs = pool.filter((q) => q.tier === tier)
    let fresh = tierQs.filter((q) => !seenSet.has(q.id))
    if (fresh.length < RUN_MIX[tier]) {
      // the tier is used up: forget it and use all of it
      tierQs.forEach((q) => newSeen.delete(q.id))
      const keep = new Set(fresh.map((q) => q.id))
      const rest = shuffled(
        tierQs.filter((q) => !keep.has(q.id)),
        rand,
      )
      fresh = [...fresh, ...rest]
    } else {
      fresh = shuffled(fresh, rand)
    }
    const pick = fresh.slice(0, RUN_MIX[tier])
    pick.forEach((q) => newSeen.add(q.id))
    run.push(...pick)
  }
  return { run, seen: [...newSeen] }
}

/** x1.0, x1.1 ... up to x2.0 after ten right in a row. `streak` = right answers in a row BEFORE this one. */
export function multiplier(streak: number) {
  return Math.min(MAX_MULTIPLIER, 1 + 0.1 * streak)
}

export function pointsFor(tier: Tier, streak: number) {
  return Math.round(TIER_POINTS[tier] * multiplier(streak))
}

export interface RunState {
  /** index of the current question */
  index: number
  lives: number
  streak: number
  bestStreak: number
  score: number
  correct: number
  answered: number
  tiersRight: Tier[]
}

export function startState(): RunState {
  return { index: 0, lives: LIVES, streak: 0, bestStreak: 0, score: 0, correct: 0, answered: 0, tiersRight: [] }
}

/** Applies one answer. `index` stays on the answered question; call `advance` for the next. */
export function answer(state: RunState, q: StudyQuestion, choice: number): { state: RunState; right: boolean; gained: number } {
  const right = choice === q.answer
  if (!right) {
    return { right, gained: 0, state: { ...state, lives: state.lives - 1, streak: 0, answered: state.answered + 1 } }
  }
  const gained = pointsFor(q.tier, state.streak)
  const streak = state.streak + 1
  return {
    right,
    gained,
    state: {
      ...state,
      score: state.score + gained,
      streak,
      bestStreak: Math.max(state.bestStreak, streak),
      correct: state.correct + 1,
      answered: state.answered + 1,
      tiersRight: state.tiersRight.includes(q.tier) ? state.tiersRight : [...state.tiersRight, q.tier],
    },
  }
}

export function advance(state: RunState): RunState {
  return { ...state, index: state.index + 1 }
}

/** The run is over when the lives are gone or every question has been answered. */
export function isOver(state: RunState, runLength: number) {
  return state.lives <= 0 || state.answered >= runLength
}

export const BADGES = [
  { id: 'first-run', name: 'First run', how: 'Finish a run' },
  { id: 'streak-5', name: 'On a roll', how: '5 right in a row' },
  { id: 'streak-10', name: 'Unstoppable', how: '10 right in a row' },
  { id: 'perfect', name: 'Perfect run', how: 'All 10 right' },
  { id: 'all-tiers', name: 'Every level', how: 'Get a right answer on every level in one run' },
  { id: 'runs-5', name: 'Keeps going', how: 'Play 5 runs' },
] as const
export type BadgeId = (typeof BADGES)[number]['id']

/** Badges earned by this run, given how many runs the student has played in total (this one included). */
export function badgesEarned(state: RunState, totalRuns: number): BadgeId[] {
  const out: BadgeId[] = ['first-run']
  if (state.bestStreak >= 5) out.push('streak-5')
  if (state.bestStreak >= 10) out.push('streak-10')
  if (state.correct >= RUN_LENGTH && state.answered >= RUN_LENGTH) out.push('perfect')
  if (TIERS.every((t) => state.tiersRight.includes(t))) out.push('all-tiers')
  if (totalRuns >= 5) out.push('runs-5')
  return out
}

/** Alphanumeric id for a run, so the Sheet can ignore a run it already has. */
export function newRunId(rand: () => number = Math.random, now: number = Date.now()) {
  return `r${now.toString(36)}${Math.floor(rand() * 36 ** 6).toString(36).padStart(6, '0')}`
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`
}

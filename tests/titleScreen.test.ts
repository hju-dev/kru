import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Title screens (Henry, Dec 2026): a cutscene, then START and RULES.
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

interface Flow { phase(): string; begin(): void; skip(): boolean; rules(): boolean; back(): void; start(): boolean; close(): void }
interface Opts { introMs?: unknown; calm?: boolean; set: typeof setTimeout; clear: typeof clearTimeout; ready(): void }

const window: { KruTitle?: { flow(o: Opts): Flow } } = {}
vm.runInNewContext(read('public/games/shared/kru-title.js'), { window, document: {} })

describe('KruTitle flow', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  const make = (extra: Partial<Opts> = {}) => {
    const ready = vi.fn()
    const f = window.KruTitle!.flow({ introMs: 2400, set: setTimeout, clear: clearTimeout, ready, ...extra })
    f.begin()
    return { f, ready }
  }

  it('holds START and RULES back until the scene has played', () => {
    const { f, ready } = make()
    expect(f.start()).toBe(false)
    expect(f.rules()).toBe(false)
    vi.advanceTimersByTime(2399)
    expect(ready).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(ready).toHaveBeenCalledTimes(1)
    expect(f.phase()).toBe('ready')
  })

  it('a tap skips the scene once and leaves no timer running', () => {
    const { f, ready } = make()
    expect(f.skip()).toBe(true)
    expect(f.skip()).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(10_000)
    expect(ready).toHaveBeenCalledTimes(1)
  })

  it('RULES comes back to the title screen, and START works only once', () => {
    const { f } = make()
    f.skip()
    expect(f.rules()).toBe(true)
    expect(f.start()).toBe(false) // not while the slides are up
    f.back()
    expect(f.start()).toBe(true)
    expect(f.start()).toBe(false)
    expect(f.phase()).toBe('done')
  })

  it('closing mid-scene clears the timer', () => {
    const { f, ready } = make()
    f.close()
    expect(vi.getTimerCount()).toBe(0)
    vi.advanceTimersByTime(10_000)
    expect(ready).not.toHaveBeenCalled()
  })

  it('never gets stuck on a bad or huge delay', () => {
    for (const introMs of [NaN, undefined, 'soon', -5, Infinity, 1e9]) {
      const { f } = make({ introMs })
      vi.advanceTimersByTime(6000)
      expect(f.phase(), String(introMs)).toBe('ready')
    }
  })

  it('shows the buttons at once with Reduce Motion', () => {
    const { f } = make({ calm: true })
    expect(f.phase()).toBe('ready')
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('Quiz Grand Prix title screen', () => {
  const html = read('public/games/race-board/index.html')

  it('loads the title screen, and North Pole Grand Prix its own', () => {
    for (const f of ['/games/shared/kru-title.js', '/games/shared/kru-title.css', 'title.js', 'title.css']) expect(html, f).toContain(f)
    expect(read('public/games/christmas-race-board/index.html')).toContain('title.js')
  })

  it('opens on the title screen until START, then carries on to the ride reveal', () => {
    const app = read('public/games/race-board/app.js')
    expect(app).toContain('window.KruTitleGP || window.KruTitleNP')
    expect(app).toContain('if (!S.introDone) opening().then(function () { S.introDone = true; save(); begin(); }); else begin();')
  })

  it("keeps Kru's home button solid while it is up", () => {
    expect(read('public/sdk/kru.js')).toContain("post({ type: 'kru:title', on: !!on })")
    const play = read('src/routes/Play.tsx')
    expect(play).toContain("case 'kru:title':")
    expect(play).toContain("onTitle ? ' solid'")
  })
})

describe('each title screen has its own scene', () => {
  const games = [
    { slug: 'race-board', fn: 'KruTitleGP', art: 'racing.js', skin: 'gp', name: 'GRAND PRIX' },
    { slug: 'christmas-race-board', fn: 'KruTitleNP', art: 'xmas-rides.js', skin: 'np', name: 'Prix' },
    { slug: 'quiz-island', fn: 'KruTitleQI', art: 'art.js', skin: 'qi', name: 'Island' },
    { slug: 'fortress', fn: 'KruTitleRP', art: 'art.js', skin: 'rp', name: 'Point' },
    { slug: 'typhoon', fn: 'KruTitleTY', art: 'art.js', skin: 'ty', name: 'phoon' },
    { slug: 'quiz-battle', fn: 'KruTitleBW', art: '', skin: 'bw', name: 'Wits' },
    { slug: 'battle-of-readers', fn: 'KruTitleBR', art: '', skin: 'br', name: 'Readers' },
    { slug: 'think-tank-showdown', fn: 'KruTitleTT', art: '', skin: 'tt', name: 'Showdown' },
    { slug: 'word-rush', fn: 'KruTitleWR', art: '', skin: 'wr', name: 'Word Rush' },
    { slug: 'compare-plinko', fn: 'KruTitlePK', art: '', skin: 'pk', name: 'Plinko' },
  ]
  for (const g of games) {
    it(`${g.slug}: loads it, opens on it and draws a scene with nothing missing`, () => {
      const dir = `public/games/${g.slug}`
      const html = read(`${dir}/index.html`)
      for (const f of ['/games/shared/kru-title.js', '/games/shared/kru-title.css', '"title.js"', '"title.css"']) expect(html, f).toContain(f)
      expect(read(`${dir === 'public/games/christmas-race-board' ? 'public/games/race-board' : dir}/app.js`)).toContain(g.fn === 'KruTitleGP' || g.fn === 'KruTitleNP' ? `window.${g.fn}` : `window.${g.fn}${g.fn === 'KruTitleBR' ? ',' : '('}`)

      const win: Record<string, unknown> = {}
      const context = { window: win, document: { documentElement: { style: { setProperty() {} } } }, navigator: {}, Math, encodeURIComponent }
      if (g.slug === 'quiz-island') vm.runInNewContext(read(`${dir}/world.js`), context)
      if (g.art) vm.runInNewContext(read(`${dir}/${g.art}`), context)
      if (g.slug === 'christmas-race-board') vm.runInNewContext(read(`${dir}/xmas-art.js`), context)
      if (g.slug === 'quiz-island') vm.runInNewContext(read(`${dir}/crew.js`), context)
      vm.runInNewContext(read(`${dir}/title.js`), context)
      const icons = Object.fromEntries(['treasure', 'typhoon', 'lightning', 'shield'].map((k) => [k, '<svg></svg>']))
      const o = (win[g.fn] as (i: unknown) => { skin: string; scene: string; introMs: number })(icons)
      expect(o.skin).toBe(g.skin)
      // Typhoon and Compare Plinko have a setup screen with its own Start, so their title button says SET UP
      expect((o as { startLabel?: string }).startLabel).toBe(g.slug === 'typhoon' || g.slug === 'compare-plinko' ? 'SET UP' : undefined)
      expect(o.scene).toContain(g.name)
      expect(o.scene).not.toMatch(/NaN|undefined|\[object/)
      expect(o.introMs).toBeGreaterThan(0)
      expect(o.introMs).toBeLessThanOrEqual(6000)
    })
  }
})

describe('the Battle games', () => {
  it('both give the engine a title screen', () => {
    expect(read('public/games/shared/kru-battle.js')).toContain('cfg.titleScreen ? KruTitle.run(')
    for (const slug of ['quiz-battle', 'battle-of-readers']) expect(read(`public/games/${slug}/app.js`)).toContain('titleScreen:')
  })
})

/* global document, window -- used inside page.evaluate, which runs in the browser */
/**
 * Records the How to play demo clips from the real games: `npm run demos` (all) or `npm run demos -- risk` (one).
 * The game runs in ?mock=1 practice mode with placeholder students, very easy demo questions and a prepared board,
 * so a clip can be made again after a game changes. Quiz Grand Prix and North Pole Grand Prix share an engine and most scenarios (`npm run demos -- christmas-race-board`, or
 * `christmas-race-board/forfeit` for one). Output: public/games/<slug>/demos/<name>.mp4 (30 fps,
 * H.264). The game runs in slow motion while it is filmed, so every frame has time to be captured.
 * Needs Microsoft Edge (or set KRU_CHROME to a Chromium .exe) and ffmpeg on the PATH.
 */
import { execFileSync } from 'node:child_process'
import { createReadStream, existsSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, normalize, resolve } from 'node:path'
import { chromium } from 'playwright'

const ROOT = resolve(import.meta.dirname, '..', 'public')
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' }
const SLOW = 6 // the game's clock runs this many times slower while filming (a screenshot takes about 100 ms)
const FPS = 30
const SIZE = { width: 680, height: 450 } // close to the shape of the clip space on a slide, so the game is drawn large

const server = createServer((req, res) => {
  const file = normalize(join(ROOT, decodeURIComponent(req.url.split('?')[0])))
  if (!file.startsWith(ROOT) || !existsSync(file) || !statSync(file).isFile()) return void res.writeHead(404).end()
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' })
  createReadStream(file).pipe(res)
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const base = `http://127.0.0.1:${server.address().port}`

const DEMO_QUESTION = { q: 'What color is the sky on a sunny day?', choices: ['Green', 'Blue', 'Red', 'Black'], answer: 1, tier: 'easy', cat: 'general' }

/** Wait in the game's own (slowed) time. */
const wait = (page, ms) => page.waitForTimeout(ms * SLOW)

const XMAS = 'christmas-race-board'

/** A Grand Prix page stopped on team 1's turn pop-up, past the title screen, slides and vehicle reveal.
    pos = where the teams start; secret = hidden squares for this clip; who = the student picker. */
async function grandPrix(browser, slug, { pos = [5, 2, 3], secret = {}, who = false, deck } = {}) {
  const page = await browser.newPage({ viewport: SIZE, deviceScaleFactor: 1.5 })
  await page.addInitScript(() => {
    const random = Math.random
    Math.random = () => window.__random ?? random() // fixed dice: set just before the roll
  })
  // slow motion: timers, clocks and animation frames (CSS animations are slowed through the browser below)
  await page.addInitScript((slow) => {
    const started = Date.now()
    const now = Date.now.bind(Date)
    const perf = performance.now.bind(performance)
    const timeout = window.setTimeout.bind(window)
    const interval = window.setInterval.bind(window)
    const frame = window.requestAnimationFrame.bind(window)
    Date.now = () => Math.round(started + (now() - started) / slow)
    performance.now = () => perf() / slow
    window.setTimeout = (fn, ms, ...args) => timeout(fn, (ms || 0) * slow, ...args)
    window.setInterval = (fn, ms, ...args) => interval(fn, (ms || 0) * slow, ...args)
    window.requestAnimationFrame = (fn) => frame((t) => fn(t / slow))
  }, SLOW)
  await page.route(`**/games/${slug}/content.json`, async (route) => {
    const content = await (await route.fetch()).json()
    const bank = Array.from({ length: 8 }, () => DEMO_QUESTION)
    content.questions = slug === XMAS ? { all: bank } : { 'M.2': bank }
    content.shares = { easy: 100, regular: 0, hard: 0, impossible: 0 }
    await route.fulfill({ json: content })
  })
  const url = `${base}/games/${slug}/index.html?mock=1&teams=3&teacher=0`
  const key = `kru-mock-state:/games/${slug}/index.html`
  await page.goto(url)
  await page.waitForFunction((k) => {
    document.querySelector('.kt')?.click()
    return !!document.querySelector('.kt, #upBack:not([hidden]), .kr') || !!sessionStorage.getItem(k)
  }, key)
  await page.evaluate(([k, pos, secret, who, deck]) => {
    // one save from the game itself gives the right shape; then set the board up
    document.getElementById('more').click()
    document.getElementById('whoOn').click()
    const S = JSON.parse(sessionStorage.getItem(k))
    Object.assign(S, { introDone: true, who, up: null, rides: { t1: 1, t2: 5, t3: 6 }, rideSet: window.KruRacing.SET, pos: { t1: pos[0], t2: pos[1], t3: pos[2] } })
    S.secret = { ...S.secret, trap: -1, slide: -1, ...secret } // no surprises unless the clip is about one
    S.seenRules = { star: true, oil: true, again: true, chance: true, swap: true, trap: true, slide: true } // no rule slides inside a clip
    if (S.mini) S.mini.on = false
    // North Pole: put the wanted Challenge / Forfeit card on top of its deck
    for (const [kind, first] of Object.entries(deck || {})) S.xdeck[kind] = { order: [first, ...S.xdeck[kind].order.filter((n) => n !== first)], i: 0 }
    sessionStorage.setItem(k, JSON.stringify(S))
  }, [key, pos, secret, who, deck])
  await page.reload()
  const devtools = await page.context().newCDPSession(page)
  await devtools.send('Animation.enable')
  await devtools.send('Animation.setPlaybackRate', { playbackRate: 1 / SLOW })
  await page.locator('#upGo:not([disabled])').waitFor()
  await wait(page, 300)
  return page
}

/** Turn pop-up -> question card. */
async function ask(page) {
  await tap(page, '#upGo:not([disabled])')
  await page.locator('#qBack:not([hidden])').waitFor()
  await wait(page, 400)
}
const roll = (page, value) => page.evaluate((v) => { window.__random = v }, value)

/** Answer off camera, then film from the dice on: for rules that are about a square. */
async function drive(page, cam, random) {
  await ask(page)
  await tap(page, '#reveal')
  await noNextTurn(page)
  await roll(page, random)
  await tap(page, '#right')
  await page.locator('#diceBack:not([hidden])').waitFor()
  cam.on()
}

/** End the clip on the board: the next team's pop-up is not part of the rule. */
const noNextTurn = (page) => page.addStyleTag({ content: '#upBack { display: none !important }' })

/** A tap the class can see: a ring where the teacher's finger lands. */
async function tap(page, selector) {
  const target = page.locator(selector)
  await target.waitFor()
  const box = await target.boundingBox()
  await page.evaluate(([x, y]) => {
    const ring = document.createElement('div')
    ring.style.cssText = `position:fixed;left:${x - 30}px;top:${y - 30}px;width:60px;height:60px;border-radius:50%;border:5px solid #fff;box-shadow:0 0 0 4px #000a,inset 0 0 0 4px #000a;z-index:999999;pointer-events:none`
    document.body.appendChild(ring)
    ring.animate([{ transform: 'scale(1.5)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 0.4 }, { transform: 'scale(.8)', opacity: 0 }], { duration: 900 }).onfinish = () => ring.remove()
  }, [box.x + box.width / 2, box.y + box.height / 2])
  await wait(page, 450)
  await target.click()
}

/** Each demo: `board` = where things start; `run(page, cam)` plays it, and cam.on() starts filming. */
const onQuestion = (play, board) => ({ board, run: async (p, cam) => { await ask(p); cam.on(); await play(p) } })
const DEMOS = {
  fifty: onQuestion(async (p) => {
    await wait(p, 900)
    await tap(p, '[data-pw="fifty"]')
    await wait(p, 3600)
  }),
  time: onQuestion(async (p) => {
    await wait(p, 1500)
    await tap(p, '[data-pw="time"]')
    await wait(p, 3600)
  }),
  free: onQuestion(async (p) => {
    await wait(p, 700)
    await noNextTurn(p)
    await roll(p, 0.5)
    await tap(p, '[data-pw="free"]')
    await wait(p, 6500)
  }),
  risk: onQuestion(async (p) => {
    await wait(p, 500)
    await tap(p, '[data-pw="risk"]')
    await wait(p, 2300)
    await tap(p, '#reveal')
    await wait(p, 600)
    await noNextTurn(p)
    await roll(p, 0.5)
    await tap(p, '#right')
    await wait(p, 6500)
  }),
  'risk-wrong': onQuestion(async (p) => {
    await wait(p, 500)
    await tap(p, '[data-pw="risk"]')
    await wait(p, 2300)
    await tap(p, '#reveal')
    await wait(p, 600)
    await noNextTurn(p)
    await roll(p, 0.3)
    await tap(p, '#wrong')
    await wait(p, 8500)
  }, { pos: [30, 2, 3] }),
  turn: {
    board: { who: true },
    run: async (p, cam) => {
      cam.on()
      await wait(p, 1500)
      await ask(p)
      await wait(p, 1000)
      await tap(p, '#reveal')
      await wait(p, 900)
      await noNextTurn(p)
      await roll(p, 0.5)
      await tap(p, '#right')
      await wait(p, 6500)
    },
  },
  wrong: onQuestion(async (p) => {
    await wait(p, 600)
    await tap(p, '#reveal')
    await wait(p, 900)
    await noNextTurn(p)
    await roll(p, 0.5)
    await tap(p, '#wrong')
    await wait(p, 7500)
  }, { pos: [14, 2, 3] }),
  // team 1 rolls too many and bounces back; team 2, on the same square, rolls just enough
  finish: {
    board: { pos: [57, 57, 3] },
    run: async (p, cam) => {
      await drive(p, cam, 0.7)
      await wait(p, 6500)
      await p.evaluate(() => { document.querySelectorAll('style').forEach((s) => { if (s.textContent.startsWith('#upBack')) s.remove() }) })
      cam.off()
      await drive(p, cam, 0.1)
      await wait(p, 5500)
    },
  },
  star: { board: { pos: [5, 2, 3] }, run: async (p, cam) => { await drive(p, cam, 0.2); await wait(p, 7000) } },
  oil: { board: { pos: [12, 2, 3] }, run: async (p, cam) => { await drive(p, cam, 0.2); await wait(p, 7500) } },
  again: { board: { pos: [19, 2, 3] }, run: async (p, cam) => { await drive(p, cam, 0.2); await wait(p, 12000) } },
  chance: {
    board: { pos: [9, 2, 3] },
    run: async (p, cam) => {
      await drive(p, cam, 0.12) // a 2, then the "move ahead 3" card
      await wait(p, 3200)
      await tap(p, '#cardOk')
      await wait(p, 2500)
    },
  },
  swap: {
    board: { pos: [30, 48, 3] },
    run: async (p, cam) => {
      await drive(p, cam, 0.2)
      await wait(p, 3200)
      await tap(p, '[data-swap="t2"]')
      await wait(p, 4600)
    },
  },
  trap: {
    board: { pos: [6, 2, 3], secret: { trap: 9 } },
    run: async (p, cam) => {
      await drive(p, cam, 0.2)
      await wait(p, 4200)
      await tap(p, '#cardOk')
      await wait(p, 900)
    },
  },
  slide: {
    board: { pos: [6, 2, 3], secret: { slide: 9 } },
    run: async (p, cam) => {
      await drive(p, cam, 0.2)
      await wait(p, 4200)
      await tap(p, '#cardOk')
      await wait(p, 3200)
    },
  },
}

/** North Pole only: the Forfeit and Challenge screens, and the wrong answer that offers a Forfeit first. */
const XMAS_DEMOS = {
  wrong: onQuestion(async (p) => {
    await wait(p, 600)
    await tap(p, '#reveal')
    await wait(p, 900)
    await noNextTurn(p)
    await roll(p, 0.5)
    await tap(p, '#wrong')
    await wait(p, 4200)
    await tap(p, '[data-fo="roll"]')
    await wait(p, 6000)
  }, { pos: [14, 2, 3] }),
  forfeit: {
    board: { pos: [14, 2, 3], deck: { forfeit: 1 } },
    run: async (p, cam) => {
      await ask(p)
      await tap(p, '#reveal')
      await noNextTurn(p)
      cam.on()
      await wait(p, 600)
      await tap(p, '#wrong')
      await wait(p, 4200)
      await tap(p, '[data-fo="draw"]')
      await wait(p, 1500)
      await tap(p, '[data-x="pick"]')
      await wait(p, 2600)
      await tap(p, '[data-x="go"]')
      await wait(p, 2200)
      await tap(p, '[data-x="done"]')
      await wait(p, 2000)
    },
  },
  challenge: {
    board: { pos: [4, 2, 3], deck: { challenge: 3 } },
    run: async (p, cam) => {
      await drive(p, cam, 0.12) // a 2: onto the Challenge square
      await p.locator('.xstage').waitFor()
      await wait(p, 1500)
      await tap(p, '[data-x="pick"]')
      await wait(p, 2600)
      await tap(p, '[data-x="go"]')
      await wait(p, 2200)
      await tap(p, '[data-x="done"]')
      await wait(p, 1500)
      await tap(p, '[data-gain="fifty"]')
      await wait(p, 1800)
    },
  },
}

const GAMES = { 'race-board': DEMOS, [XMAS]: { ...DEMOS, ...XMAS_DEMOS } }

async function record(browser, slug, name) {
  const demo = GAMES[slug][name]
  const page = await grandPrix(browser, slug, demo.board)
  const frames = mkdtempSync(join(tmpdir(), 'kru-demo-'))
  const shots = []
  let filming = true, rolling = false
  // cam.on() starts (or restarts) the camera, cam.off() pauses it; paused time is left out of the clip
  let paused = 0, pausedAt = null
  const cam = {
    on: () => { if (pausedAt !== null) paused += performance.now() - pausedAt; pausedAt = null; rolling = true },
    off: () => { if (rolling) pausedAt = performance.now(); rolling = false },
  }
  const film = (async () => {
    while (filming) {
      const at = performance.now()
      if (rolling) {
        const file = join(frames, `${String(shots.length).padStart(4, '0')}.jpg`)
        const gone = paused
        await page.screenshot({ path: file, type: 'jpeg', quality: 95 })
        shots.push({ file, at: at - gone })
      }
      await new Promise((ok) => setTimeout(ok, Math.max(0, (SLOW * 1000) / FPS - (performance.now() - at))))
    }
  })()
  await demo.run(page, cam)
  filming = false
  await film
  await page.close()

  // each frame lasts until the next one was taken; the last is held so the loop has a pause
  const list = shots.map((s, i) => `file '${s.file.replaceAll('\\', '/')}'\nduration ${(((shots[i + 1]?.at ?? s.at + 1200 * SLOW) - s.at) / SLOW / 1000).toFixed(4)}`)
  list.push(`file '${shots.at(-1).file.replaceAll('\\', '/')}'`)
  writeFileSync(join(frames, 'list.txt'), list.join('\n'))
  const out = join(ROOT, 'games', slug, 'demos')
  mkdirSync(out, { recursive: true })
  const file = join(out, `${name}.mp4`)
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(frames, 'list.txt'), '-vf', `fps=${FPS},scale=1020:-2:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-movflags', '+faststart', '-an', file])
  if (!process.env.KRU_KEEP_FRAMES) rmSync(frames, { recursive: true, force: true })
  const gaps = shots.slice(1).map((s, i) => (s.at - shots[i].at) / SLOW).sort((x, y) => x - y)
  console.log(`${slug}/${name}: ${shots.length} frames, typical gap ${Math.round(gaps[gaps.length >> 1])} ms, 95% under ${Math.round(gaps[Math.floor(gaps.length * 0.95)])} ms, ${Math.round(statSync(file).size / 1024)} KB${process.env.KRU_KEEP_FRAMES ? ` (frames in ${frames})` : ''}`)
}

const browser = await chromium.launch(process.env.KRU_CHROME ? { executablePath: process.env.KRU_CHROME } : { channel: 'msedge' })
const wanted = process.argv.slice(2)
try {
  for (const [slug, demos] of Object.entries(GAMES)) {
    for (const name of Object.keys(demos)) if (!wanted.length || [name, slug, `${slug}/${name}`].some((w) => wanted.includes(w))) await record(browser, slug, name)
  }
} finally {
  await browser.close()
  server.close()
}

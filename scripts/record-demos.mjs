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
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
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
/** A page whose game runs in slow motion, with placeholder questions of one difficulty in the Grand Prix bank. */
async function newPage(browser, slug, bankUrl, tier = 'easy') {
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
    window.requestAnimationFrame = (fn) => frame(() => fn(performance.now())) // the frame's own time stamp follows the slowed animations, not this clock
  }, SLOW)
  await page.route(bankUrl, async (route) => {
    const content = await (await route.fetch()).json()
    const bank = Array.from({ length: 8 }, () => ({ ...DEMO_QUESTION, tier }))
    content.questions = slug === XMAS ? { all: bank } : { 'M.2': bank }
    content.shares = { easy: 100, regular: 0, hard: 0, impossible: 0 }
    await route.fulfill({ json: content })
  })
  return page
}

/** Animations run slowed too (after the last reload). */
async function slowAnimations(page) {
  const devtools = await page.context().newCDPSession(page)
  await devtools.send('Animation.enable')
  await devtools.send('Animation.setPlaybackRate', { playbackRate: 1 / SLOW })
}

async function grandPrix(browser, slug, { pos = [5, 2, 3], secret = {}, who = false, deck } = {}) {
  const page = await newPage(browser, slug, `**/games/${slug}/content.json`)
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
    if (S.mini) S.mini.set.on = false // no Mini Game at the end of a round
    // North Pole: put the wanted Challenge / Forfeit card on top of its deck
    for (const [kind, first] of Object.entries(deck || {})) S.xdeck[kind] = { order: [first, ...S.xdeck[kind].order.filter((n) => n !== first)], i: 0 }
    sessionStorage.setItem(k, JSON.stringify(S))
  }, [key, pos, secret, who, deck])
  await page.reload()
  await slowAnimations(page)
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
  await target.click({ force: selector.startsWith('[data-c') || selector.startsWith('.base') || selector.startsWith('.km') || selector.startsWith('.rr') }) // bobbing islands and pulsing bases never count as still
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

// ---------- Quiz Island ----------
/** Islands on the 6 x 5 map (cell numbers, row by row). ISLE is the one the clips claim. */
const ISLE = 14
const MINE = { t1: [7, 8], t2: [15, 21], t3: [23] }
const GEMS = [4, 11, 18, 27]

/** A Quiz Island page stopped on a turn pop-up with a prepared map. secret = { chest: [14] } hides things;
    hard = big-answer questions; locked = islands that were just stolen. */
async function island(browser, { turn = 0, pts = [20, 14, 9], secret = {}, hard = false, who = false, locked = [], lastEnd = 0 } = {}) {
  const slug = 'quiz-island'
  const page = await newPage(browser, slug, '**/games/race-board/content.json', hard ? 'hard' : 'easy')
  const key = `kru-mock-state:/games/${slug}/index.html`
  await page.goto(`${base}/games/${slug}/index.html?mock=1&teams=3&teacher=0`)
  await page.waitForFunction((k) => {
    document.querySelector('.kt')?.click()
    return !!document.querySelector('.kt, .kr, #deckBack:not([hidden]), #upBack:not([hidden])') || !!sessionStorage.getItem(k)
  }, key)
  await page.evaluate(([k, o, MINE, GEMS]) => {
    document.getElementById('more').click() // one save from the game itself gives the right shape
    document.getElementById('whoOn').click()
    const S = JSON.parse(sessionStorage.getItem(k))
    const map = { own: Array(30).fill(null), worth: Array(30).fill(0), ash: [], pirated: [], monster: [], order: {}, lock: {}, fort: [], treasure: GEMS, volcano: [], hurricane: [], tsunami: [], pirate: [], chest: [], seaMonster: [], beard: [], kidd: [], raid: [], krakenFound: 0, nature: {}, ...o.secret }
    for (const [id, cells] of Object.entries(MINE)) for (const c of cells) { map.own[c] = id; map.worth[c] = 2; (map.order[id] ||= []).push(c) }
    for (const c of o.locked) map.lock[c] = 999
    const seen = Object.fromEntries(['chest', 'beard', 'raidisle', 'pirates', 'kraken', 'storm', 'gem', 'lock', 'bottle', 'end'].map((r) => [r, true])) // no rule slides inside a clip
    Object.assign(S, { introDone: true, who: o.who, deck: 'bank', map, pts: { t1: o.pts[0], t2: o.pts[1], t3: o.pts[2] }, turn: o.turn, lastEnd: o.lastEnd, crew: { t1: 0, t2: 2, t3: 4 }, crewV: 2, seenRules: seen, order: {}, qi: {}, claim: null, choice: null, fullAsked: true })
    if (S.mini) S.mini.set.on = false // no Mini Game at the end of a round
    sessionStorage.setItem(k, JSON.stringify(S))
  }, [key, { turn, pts, secret, who, locked, lastEnd }, MINE, GEMS])
  await page.reload()
  await slowAnimations(page)
  await page.locator('#upBack:not([hidden])').waitFor()
  await wait(page, 300)
  return page
}

/** Wait until the big pop-ups have gone. */
const calm = async (p) => { await p.waitForFunction(() => document.getElementById('fx').hidden, null, { timeout: 90000 }); await wait(p, 300) }
const isle = (c) => `[data-c="${c}"]`
/** Turn pop-up -> question -> Reveal (optionally with a power-up first) -> the mark. */
async function answer(p, mark = '#right', power) {
  await tap(p, '#ask')
  await p.locator('#qBack:not([hidden])').waitFor()
  await wait(p, 500)
  if (power) { await tap(p, `[data-pw="${power}"]`); await wait(p, 2200) }
  await tap(p, '#reveal')
  await wait(p, 800)
  await tap(p, mark)
}
/** End the clip before the next team's pop-up. */
async function claim(p, c = ISLE) { await calm(p); await tap(p, isle(c)) }

/** A secret: answer off camera, then film the claim of the island that hides it. */
const found = (secret, board = {}, after) => ({
  board: { secret, ...board },
  run: async (p, cam) => {
    await answer(p)
    await calm(p)
    cam.on()
    await wait(p, 500)
    await tap(p, isle(ISLE))
    await noNextTurn(p)
    await wait(p, after ? 3000 : 6500)
    if (after) await after(p)
  },
})
/** A big-answer reward: film from the island claim through the reward menu. */
const reward = (pick, targets) => ({
  board: { hard: true },
  run: async (p, cam) => {
    await answer(p)
    await calm(p)
    cam.on()
    await claim(p)
    await noNextTurn(p)
    await p.locator('#choiceBack:not([hidden])').waitFor({ timeout: 90000 })
    await wait(p, 2200)
    await tap(p, `[data-ch="${pick}"]`)
    for (const c of targets) await claim(p, c)
    await wait(p, 4500)
  },
})
const raid = (pick, targets) => ({
  run: async (p, cam) => {
    cam.on()
    await answer(p, '#right', 'raid')
    await noNextTurn(p)
    await p.locator('#choiceBack:not([hidden])').waitFor({ timeout: 90000 })
    await wait(p, 2500)
    await tap(p, `[data-ch="${pick}"]`)
    for (const c of targets) await claim(p, c)
    await wait(p, 4500)
  },
})
/** A power-up on the question card. */
const power = (id, before, after) => ({
  run: async (p, cam) => {
    await tap(p, '#ask')
    await p.locator('#qBack:not([hidden])').waitFor()
    await wait(p, 500)
    cam.on()
    await wait(p, before)
    await tap(p, `[data-pw="${id}"]`)
    await wait(p, after)
  },
})

const ISLAND_DEMOS = {
  turn: {
    board: { who: true },
    run: async (p, cam) => {
      cam.on()
      await wait(p, 1200)
      await tap(p, '#ask')
      await tap(p, '.kpk [data-k="ok"]')
      await p.locator('#qBack:not([hidden])').waitFor()
      await wait(p, 900)
      await tap(p, '#reveal')
      await wait(p, 900)
      await tap(p, '#right')
      await noNextTurn(p)
      await claim(p)
      await wait(p, 4500)
    },
  },
  // team 1 answers wrong; then team 2 gives no answer at all
  wrong: {
    run: async (p, cam) => {
      cam.on()
      await answer(p, '#wrong')
      await p.locator('#upBack:not([hidden])').waitFor({ timeout: 90000 })
      await wait(p, 600)
      await answer(p, '#noAnswer')
      await noNextTurn(p)
      await wait(p, 5000)
    },
  },
  fifty: power('fifty', 900, 4000),
  time: power('time', 1500, 4000),
  free: {
    run: async (p, cam) => {
      await tap(p, '#ask')
      await p.locator('#qBack:not([hidden])').waitFor()
      cam.on()
      await wait(p, 700)
      await tap(p, '[data-pw="free"]')
      await noNextTurn(p)
      await claim(p)
      await wait(p, 4500)
    },
  },
  'raid-sink': raid('sink', [15]),
  'raid-steal': raid('steal', [15]),
  'raid-two': raid('two', [ISLE, 20]),
  'raid-wrong': {
    run: async (p, cam) => {
      cam.on()
      await answer(p, '#wrong', 'raid')
      await noNextTurn(p)
      await wait(p, 8000)
    },
  },
  cannon: reward('cannon', [15]),
  extra: reward('extra', [20]),
  plunder: reward('plunder', [15]),
  chest: found({ chest: [ISLE] }),
  beard: found({ beard: [ISLE] }),
  'raid-island': found({ raid: [ISLE] }, {}, async (p) => {
    await p.locator('#choiceBack:not([hidden])').waitFor({ timeout: 90000 })
    await wait(p, 2000)
    await tap(p, '[data-ch="sink"]')
    await claim(p, 15)
    await wait(p, 4500)
  }),
  pirates: found({ pirate: [ISLE] }),
  kraken: found({ seaMonster: [ISLE] }),
  storm: found({ volcano: [ISLE] }),
  gem: found({ treasure: [...GEMS, ISLE] }),
  // a reward steal: the locked island says no, the other one can be taken
  lock: {
    board: { hard: true, locked: [15] },
    run: async (p, cam) => {
      await answer(p)
      await claim(p)
      await p.locator('#choiceBack:not([hidden])').waitFor({ timeout: 90000 })
      await tap(p, '[data-ch="plunder"]')
      await calm(p)
      cam.on()
      await noNextTurn(p)
      await wait(p, 600)
      await tap(p, isle(15))
      await wait(p, 3000)
      await tap(p, isle(21))
      await wait(p, 4500)
    },
  },
  // the last team of the round misses: the next round brings the bottle to the team in last place
  bottle: {
    board: { turn: 2, pts: [20, 14, 9] },
    run: async (p, cam) => {
      cam.on()
      await answer(p, '#wrong')
      await noNextTurn(p)
      await wait(p, 8000)
    },
  },
  end: {
    board: { turn: 2, lastEnd: 3, secret: { pirate: [0, 12], chest: [5, 19], seaMonster: [25], volcano: [29], beard: [3] } },
    run: async (p, cam) => {
      await answer(p, '#wrong')
      cam.on()
      await noNextTurn(p)
      await calm(p) // the treasure map, then the empire bonus
      await wait(p, 2500)
    },
  },
}

// ---------- Typhoon ----------
/** A game's rules file, run here to know where it puts things. */
function loadGameModule(path) {
  const module = { exports: {} }
  new Function('module', readFileSync(join(ROOT, path), 'utf8'))(module)
  return module.exports
}
const TY = loadGameModule('games/typhoon/logic.js')
/** Squares already open, so the board looks like a game in progress. */
const TY_OPENED = { B1: 'p20', E1: 'p10', D2: 'p30', A3: 'p10', E4: 'p20', B5: 'p50' }

/** A Typhoon page stopped on team 1's question, with a board that hides what the clip is about.
    tiles = what the closed squares hold (all the same unless the clip needs two kinds). */
async function typhoon(browser, { tiles = { p30: 25 }, state = {} } = {}) {
  const slug = 'typhoon'
  const page = await newPage(browser, slug, '**/games/race-board/content.json')
  await page.route('**/games/typhoon/config.json', async (route) => {
    const config = await (await route.fetch()).json()
    config.grids['5x5'] = { size: 5, points: {}, specials: tiles }
    await route.fulfill({ json: config })
  })
  await page.route('**/games/typhoon/banks/unit7.json', async (route) => {
    const questions = Array.from({ length: 60 }, (_, i) => ({ id: `demo-${i}`, type: 'mc', skill: 'grammar', lesson: 'L1', difficulty: 'easy', prompt: DEMO_QUESTION.q, options: DEMO_QUESTION.choices, answer: 'Blue', answer_letter: 'B' }))
    await route.fulfill({ json: { unit: 'Demo', count: questions.length, questions } })
  })
  const key = `kru-mock-state:/games/${slug}/index.html`
  await page.goto(`${base}/games/${slug}/index.html?mock=1&teams=3&teacher=0`)
  await page.waitForFunction(() => !!document.querySelector('.kt, .kr, #stage .ty-msg'))
  await page.evaluate(([k, opened, state]) => {
    // one save from the game itself gives the right shape
    document.getElementById('more').click()
    document.querySelector('[data-r="who"]').click()
    document.querySelector('#infoChoices [data-v=""]').click()
    const S = JSON.parse(sessionStorage.getItem(k))
    Object.assign(S, { introDone: true, started: true, step: 'question', tiersOn: { easy: true }, q: 'demo-0', used: ['demo-0'], rot: 1, opened, scores: { t1: 80, t2: 120, t3: 60 }, seenRules: { treasure: true, goagain: true, recharge: true, bonus: true, gift: true }, ...state })
    S.mini.set.on = false // no Mini Game at the end of a round
    sessionStorage.setItem(k, JSON.stringify(S))
  }, [key, TY_OPENED, state])
  await page.addInitScript(() => { window.__random = 0 }) // the same shuffle every time, so the clip knows what is where
  await page.reload()
  await page.locator('#stage [data-act="reveal"]').waitFor()
  await roll(page, undefined)
  await slowAnimations(page)
  await wait(page, 300)
  return page
}

/** The first closed square that hides `name` with the fixed shuffle. */
function square(tiles, name) {
  const under = TY.layout({ size: 5, points: {}, specials: tiles }, TY_OPENED, () => 0)
  return Object.keys(under).find((c) => under[c] === name)
}
/** Wait until Typhoon's big banners have gone. */
const settled = async (p) => { await p.waitForFunction(() => !document.querySelector('.kfx:not([hidden])'), null, { timeout: 90000 }); await wait(p, 300) }
const rightAnswer = async (p) => {
  await tap(p, '#stage [data-act="reveal"]')
  await wait(p, 700)
  await tap(p, '#stage [data-act="yes"]')
}
const hideNext = (p) => p.addStyleTag({ content: '.stage.v-question > * { visibility: hidden }' }) // the next team's question is not part of the rule
/** After a square has played: its banner, then a look at the board and the scores. */
async function result(p, look = 2000) {
  await hideNext(p)
  await wait(p, 1300)
  // the board goes back up behind the banner, so no empty screen follows it
  await p.evaluate(() => { const b = document.getElementById('peek'); if (!b.hidden && b.getAttribute('aria-pressed') !== 'true') b.click() })
  await settled(p)
  await wait(p, look)
}
/** A square: answer off camera, then film the pick. */
const tile = (name, extra = {}, after) => {
  const tiles = extra.tiles || { [name]: 25 }
  return {
    board: { tiles, state: extra.state },
    run: async (p, cam) => {
      await rightAnswer(p)
      await settled(p)
      cam.on()
      await wait(p, 600)
      await tap(p, `[data-c="${square(tiles, name)}"]`)
      if (after) await after(p)
      else await result(p)
    },
  }
}
/** A square that asks which team. */
const chooses = (name) => tile(name, {}, async (p) => {
  await p.locator('[data-to="t2"]').waitFor({ timeout: 90000 })
  await wait(p, 1800)
  await tap(p, '[data-to="t2"]')
  await result(p)
})
const spell = (id, state, after) => ({
  board: { state },
  run: async (p, cam) => {
    cam.on()
    await wait(p, 600)
    await tap(p, '#stage [data-act="power"]')
    await wait(p, 1500)
    await tap(p, `[data-pw="${id}"]`)
    await after(p)
  },
})
const pickAfter = async (p) => {
  await settled(p)
  await tap(p, `[data-c="${square({ p30: 25 }, 'p30')}"]`)
  await result(p)
}
const SHIELD = { typhoon: 5, shield: 1, lightning: 19 } // the shuffle moves every tile up one place, so the wanted ones must not be first

const TYPHOON_DEMOS = {
  turn: {
    run: async (p, cam) => {
      cam.on()
      await wait(p, 900)
      await rightAnswer(p)
      await pickAfter(p)
    },
  },
  typhoon: tile('typhoon'),
  lightning: tile('lightning'),
  freeze: tile('freeze'),
  // team 1 opens the Shield, then on its next turn opens a Typhoon and is safe
  shield: {
    board: { tiles: SHIELD },
    run: async (p, cam) => {
      await rightAnswer(p)
      await settled(p)
      cam.on()
      await wait(p, 500)
      await tap(p, `[data-c="${square(SHIELD, 'shield')}"]`)
      const hidden = await hideNext(p)
      await wait(p, 1300)
      await settled(p)
      cam.off()
      // on to team 1's next turn (the other teams answer wrong), off camera
      await hidden.evaluate((el) => el.remove())
      for (let i = 0; i < 2; i++) {
        await p.locator('#stage [data-act="reveal"]').click()
        await p.locator('#stage [data-act="no"]').click()
        await wait(p, 500)
        await settled(p)
      }
      await rightAnswer(p)
      await settled(p)
      cam.on()
      await wait(p, 600)
      await tap(p, `[data-c="${square(SHIELD, 'typhoon')}"]`)
      await result(p)
    },
  },
  steal: chooses('steal'),
  swap: chooses('swap'),
  double: tile('double'),
  fifty: spell('fifty', {}, (p) => wait(p, 4000)),
  time: spell('time', { answerSecs: 30 }, (p) => wait(p, 4000)),
  free: spell('free', {}, pickAfter),
  risk: spell('risk', {}, async (p) => {
    await settled(p)
    await rightAnswer(p)
    await pickAfter(p)
  }),
  'risk-wrong': spell('risk', {}, async (p) => {
    await settled(p)
    await tap(p, '#stage [data-act="reveal"]')
    await wait(p, 700)
    await tap(p, '#stage [data-act="no"]')
    await result(p)
  }),
  treasure: tile('treasure'),
  goagain: tile('goagain', {}, async (p) => {
    await wait(p, 1300)
    await settled(p)
    await wait(p, 2000)
  }),
  recharge: tile('recharge', { state: { powers: { t1: { fifty: true } } } }),
  bonus: tile('bonus', { tiles: { treasure: 3, bonus: 1, goagain: 21 } }, async (p) => {
    await p.locator('#stage [data-act="reveal"]').waitFor({ timeout: 90000 })
    await settled(p)
    await wait(p, 900)
    await rightAnswer(p)
    await result(p)
  }),
  gift: chooses('gift'),
}

// ---------- RedPoint ----------
const FULL = { hq: 10000, depot: 6000, t1: 4000, t2: 4000 }
/** A base: hp = buildings that are not at full strength. */
const base4 = (over = {}) => ({ hp: { ...FULL, ...over.hp }, gold: over.gold ?? 1000, kits: over.kits ?? 0, bombs: (over.bombs || []).map((k) => ({ k })), alive: true, ally: over.ally ?? null, powers: {}, curse: false, streak: 0 })

/** A RedPoint page on a prepared board. phase/cur = whose turn and what kind; teams = what differs for t1..t4. */
async function redPoint(browser, { phase = 'turn', teams = {}, round = 2 } = {}) {
  const slug = 'fortress'
  const page = await newPage(browser, slug, '**/games/race-board/content.json')
  await page.route('**/games/race-board/content.json', async (route) => {
    const content = await (await route.fetch()).json()
    content.questions = { 'M.2': ['easy', 'regular', 'hard', 'impossible'].flatMap((tier) => [0, 1].map(() => ({ ...DEMO_QUESTION, tier }))) }
    await route.fulfill({ json: content })
  })
  const key = `kru-mock-state:/games/${slug}/index.html`
  await page.goto(`${base}/games/${slug}/index.html?mock=1&teams=4&teacher=0`)
  await page.waitForFunction(() => !!document.querySelector('.kt, .kr, .base'))
  await page.waitForFunction(() => window.__ft?.()?.t)
  const t = Object.fromEntries(['t1', 't2', 't3', 't4'].map((id) => [id, base4(teams[id])]))
  await page.evaluate(([k, t, phase, round]) => {
    const S = window.__ft()
    Object.assign(S, { t, phase, round, maxRounds: 6, cur: 0, queue: ['t1', 't2', 't3', 't4'], deck: 'bank', started: true, introDone: true, hist: [], drafted: true, asked: true, tyrant: '' })
    S.seenRules = Object.fromEntries(['depot', 'hq', 'captured', 'alliance', 'betray', 'scatter', 'dual', 'jammer', 'tos', 'sarmat', 'win'].map((r) => [r, true])) // no rule slides inside a clip
    S.mini.set.on = false
    sessionStorage.setItem(k, JSON.stringify(S))
  }, [key, t, phase, round])
  await page.reload()
  await slowAnimations(page)
  await page.locator('.base').first().waitFor()
  await page.addStyleTag({ content: '.ft .bar .logo { display: none }' }) // the filming window is narrow: without this the team number is cut off
  await wait(page, 500)
  return page
}

/** Question ▶ -> the question. The level is luck, so the dice are fixed: 0.1 = easy, 0.5 = regular. */
async function challenge(p, tier = 'regular') {
  await roll(p, tier === 'easy' ? 0.1 : 0.5)
  await tap(p, '#act')
  await p.locator('#qBack:not([hidden])').waitFor()
  await roll(p, undefined)
  await wait(p, 700)
}
async function rewardUp(p) {
  await tap(p, '#reveal')
  await wait(p, 800)
  await tap(p, '#right')
  await p.locator('#choiceBack:not([hidden])').waitFor({ timeout: 90000 })
  await wait(p, 1500)
}
const choice = (i) => `#choices [data-i="${i}"]`
/** Tap a weapon, the team, then the building (or the whole-base button). */
async function shoot(p, weapon, teamId, ...targets) {
  await roll(p, 0.99) // nothing is shot down unless the towers are certain
  await tap(p, `#tray [data-k="${weapon}"]`)
  await wait(p, 600)
  for (const k of targets) {
    await tap(p, `.base.target[data-t="${Array.isArray(k) ? k[0] : teamId}"]`)
    await p.locator('#aimBack:not([hidden])').waitFor()
    await wait(p, 1400)
    await tap(p, k === 'all' ? '#aimGrid [data-go]' : `#aimGrid [data-k="${Array.isArray(k) ? k[1] : k}"]`)
    await wait(p, 500)
  }
  await p.waitForTimeout(400)
}
/** A shot filmed from the weapon tray to the damage. */
const firing = (weapon, targets, teams = {}, after) => ({
  board: { phase: 'fire', teams: { t1: { bombs: [weapon, 'crude'] }, ...teams } },
  run: async (p, cam) => {
    cam.on()
    await wait(p, 800)
    await shoot(p, weapon, 't2', ...targets)
    if (after) await after(p)
    else { await calm(p); await wait(p, 2000) }
  },
})
/** A power-up on the question card. */
const redPower = (after) => ({
  run: async (p, cam) => {
    await challenge(p, 'easy')
    cam.on()
    await wait(p, 600)
    await after(p)
  },
})

const REDPOINT_DEMOS = {
  turn: {
    run: async (p, cam) => {
      cam.on()
      await wait(p, 900)
      await challenge(p)
      await rewardUp(p)
      await roll(p, 0.5)
      await tap(p, choice(0))
      await calm(p)
      await wait(p, 2000)
    },
  },
  repair: {
    board: { teams: { t1: { hp: { depot: 2000 } } } },
    run: async (p, cam) => {
      await challenge(p)
      await rewardUp(p)
      cam.on()
      await wait(p, 500)
      await tap(p, choice(1))
      await wait(p, 1500)
      await tap(p, choice(0))
      await calm(p)
      await wait(p, 2000)
    },
  },
  gold: {
    run: async (p, cam) => {
      await challenge(p)
      await rewardUp(p)
      cam.on()
      await wait(p, 500)
      await tap(p, choice(2))
      await calm(p)
      await wait(p, 2000)
    },
  },
  store: {
    board: { phase: 'shop', teams: { t1: { gold: 8200 } } },
    run: async (p, cam) => {
      await p.locator('#shopBack:not([hidden])').waitFor()
      cam.on()
      await wait(p, 1200)
      await tap(p, '#shopGrid [data-i="missile"]')
      await wait(p, 900)
      await tap(p, '#shopGrid [data-i="kit"]')
      await wait(p, 2000)
    },
  },
  fire: firing('missile', ['depot']),
  shot: firing('crude', ['hq']),
  'tower-down': {
    board: { phase: 'fire', teams: { t1: { bombs: ['missile', 'crude'] }, t2: { hp: { t1: 1500 } } } },
    run: async (p, cam) => {
      cam.on()
      await wait(p, 600)
      await shoot(p, 'missile', 't2', 't1')
      await calm(p)
      await wait(p, 700)
      await shoot(p, 'crude', 't2', 'hq')
      await calm(p)
      await wait(p, 2000)
    },
  },
  // end of a round: the kit brings the destroyed Depot back
  kit: {
    board: { phase: 'repair', teams: { t1: { kits: 1, hp: { depot: 0 } } } },
    run: async (p, cam) => {
      await p.locator('#choiceBack:not([hidden])').waitFor()
      cam.on()
      await wait(p, 1800)
      await tap(p, choice(0))
      await calm(p)
      await wait(p, 2500)
    },
  },
  change: redPower(async (p) => {
    await tap(p, '[data-pw="change"]')
    await wait(p, 1500)
    await tap(p, choice(0))
    await calm(p)
    await wait(p, 2000)
  }),
  free: redPower(async (p) => {
    await tap(p, '[data-pw="free"]')
    await p.locator('#choiceBack:not([hidden])').waitFor({ timeout: 90000 })
    await wait(p, 3000)
  }),
  risk: redPower(async (p) => {
    await tap(p, '[data-pw="risk"]')
    await calm(p)
    await rewardUp(p)
    await tap(p, choice(2))
    await calm(p)
    await wait(p, 1800)
  }),
  'risk-wrong': redPower(async (p) => {
    await tap(p, '[data-pw="risk"]')
    await calm(p)
    await tap(p, '#reveal')
    await wait(p, 800)
    await tap(p, '#wrong')
    await calm(p)
    await wait(p, 2500)
  }),
  depot: firing('missile', ['depot'], { t2: { hp: { depot: 1500 } } }),
  hq: firing('missile', ['hq'], { t2: { hp: { hq: 1500 }, kits: 1 } }, async (p) => {
    await p.locator('#choiceBack:not([hidden])').waitFor({ timeout: 90000 })
    await wait(p, 2500)
    await tap(p, choice(0))
    await calm(p)
    await wait(p, 1800)
  }),
  captured: firing('missile', ['hq'], { t2: { gold: 0, hp: { hq: 1500, depot: 0, t1: 0, t2: 0 } } }),
  alliance: {
    run: async (p, cam) => {
      cam.on()
      await wait(p, 800)
      await tap(p, '#ally')
      await wait(p, 1200)
      await tap(p, choice(0))
      await wait(p, 1500)
      await tap(p, choice(0))
      await calm(p)
      await wait(p, 1800)
    },
  },
  betray: {
    board: { teams: { t1: { ally: 't2' }, t2: { ally: 't1' } } },
    run: async (p, cam) => {
      cam.on()
      await wait(p, 900)
      await tap(p, '#betray')
      await wait(p, 1500)
      await tap(p, choice(0))
      await calm(p)
      await wait(p, 1800)
    },
  },
  scatter: firing('scatter', ['hq'], { t2: { hp: { t1: 0 } } }),
  dual: firing('dual', ['depot', ['t3', 'hq']]),
  jammer: firing('jammer', ['all']),
  tos: firing('tos', ['all']),
  sarmat: firing('sarmat', ['all']),
  // the last team of the last round is done: end the game, and the strongest base wins
  win: {
    board: { phase: 'fire', round: 6, teams: { t1: { bombs: ['crude'], hp: { depot: 5000 } }, t2: { hp: { hq: 6000 } }, t3: { hp: { hq: 4000, t1: 0 } }, t4: { hp: { hq: 2000, depot: 0 } } } },
    run: async (p, cam) => {
      cam.on()
      await wait(p, 900)
      await tap(p, '#fireDone')
      await p.locator('#choiceBack:not([hidden])').waitFor({ timeout: 90000 })
      await wait(p, 2000)
      await tap(p, choice(2))
      await calm(p)
      await wait(p, 2000)
    },
  },
}


// ---------- Battle of Wits and Battle of Readers ----------
const q4 = (q, choices, answer, why) => ({ q, choices, answer, why })
const BATTLE_QS = [
  q4('What color is the sky on a sunny day?', ['Green', 'Blue', 'Red', 'Black'], 1, 'On a sunny day the sky looks blue.'),
  q4('How many days are in one week?', ['Five', 'Six', 'Seven', 'Eight'], 2, 'Monday to Sunday is seven days.'),
  q4('Which animal says "meow"?', ['A dog', 'A cat', 'A cow', 'A duck'], 1, 'Cats say meow.'),
  { q: 'What is the past of "go"?', answer: 'went', why: '"Go" is irregular: go, went.' },
  { q: 'What is the opposite of "hot"?', answer: 'cold', why: 'Hot and cold are opposites.' },
]
const BATTLE_FINAL = { q: 'Write one sentence about your weekend with "because".', answer: 'I was happy because I played football.', why: '"Because" gives the reason.' }
const demoStory = (title) => ({
  title,
  sentences: ['Mali has a small white dog called Bobo.', 'Every morning they walk to the park.', 'Bobo likes to chase a red ball.', 'One day the ball fell into the pond.', 'Bobo jumped in and swam to get it.', 'Mali laughed and dried him with her jacket.'],
  tf: [{ s: 'Mali has a black cat.', a: false, fix: 'Mali has a white dog.' }, { s: 'Bobo likes a red ball.', a: true }],
  questions: [{ q: 'Where do they walk every morning?', a: 'To the park.' }, { q: 'Where did the ball fall?', a: 'Into the pond.' }],
  mistakes: [{ i: 1, right: 'park', wrong: 'school' }],
})
const DEMO_GRAPH = {
  chart: { type: 'line', title: 'Ice creams sold at one shop', source: 'Source: made up for practice', unit: '', x: [2023, 2024, 2025, 2026], max: 100, series: [{ name: 'Ice creams', values: [20, 35, 60, 90] }] },
  questions: [
    { q: 'How many ice creams were sold in 2026?', hint: 'Write a number', answer: '90', why: 'Read the line above 2026.' },
    { q: 'Describe the trend.', hint: 'Write one sentence', answer: 'Sales rose from 2023 to 2026.', why: 'The line goes up.' },
  ],
}
const BATTLE_BONUS = [
  { id: 'only', icon: '🦄', name: 'Only child', text: 'Someone on your team is an only child.', points: 1 },
  { id: 'pets', icon: '🐶', name: 'Pet lovers', text: 'Your team has 3 or more pets.', points: 2 },
]

/** A Battle page stopped at the wanted moment. set = which question set; state = what differs from a fresh round 1. */
async function battle(browser, slug, { set, ...state } = {}) {
  const page = await newPage(browser, slug, '**/__no-bank__')
  const json = (path, change) => page.route(`**${path}`, async (route) => {
    const data = await (await route.fetch()).json()
    await route.fulfill({ json: change(data) })
  })
  await json('/games/quiz-battle/content.json', (c) => {
    c['M.2'].sets = [{ name: 'Demo questions', questions: [...BATTLE_QS, ...BATTLE_QS, ...BATTLE_QS, ...BATTLE_QS] }]
    c.final = { 'M.2': [BATTLE_FINAL] }
    c.writingFinal = {}
    return c
  })
  await json('/games/battle-of-readers/content.json', (c) => ({ ...c, final: { 'M.2': [BATTLE_FINAL] } }))
  await json('/games/shared/stories.json', (s) => ({ ...s, 'M.2': ['Bobo and the ball', 'Bobo at the park', 'Bobo swims'].map(demoStory) }))
  await json('/games/battle-of-readers/graphs.json', (g) => ({ 'M.2': { ...g['M.3'], rounds: [DEMO_GRAPH], final: [BATTLE_FINAL] } }))
  const wits = slug === 'quiz-battle'
  const key = set || (wits ? 'b:0' : 'lv')
  const rounds = key === 'graphs' ? 1 : 3
  const save = {
    v: 2, level: 'M.2', setKey: key, setName: wits ? 'Demo questions' : key === 'graphs' ? null : 'Stories (M.2)',
    order: Array.from({ length: wits ? 20 : rounds }, (_, i) => i), round: 0, phase: 'start', qi: 0, rev: 0, flipped: [], bonus: BATTLE_BONUS, tally: {}, roundPts: {}, pts: {},
    secs: 30, running: false, left: 30, total: 30, endAt: 0, maxRounds: rounds, finalSecs: 60, introDone: true, ...state,
  }
  const url = `${base}/games/${slug}/index.html?mock=1&teams=3&teacher=0`
  await page.goto(url)
  await page.waitForFunction(() => !!document.querySelector('.kt, .ki, .kbt-big'))
  await page.evaluate(async ([k, save]) => {
    if (save.phase === 'ask') Object.assign(save, { running: true, endAt: Date.now() + save.secs * 1000 }) // the clock is running
    if (save.setName === null) save.setName = (await (await fetch('/games/battle-of-readers/graphs.json')).json())['M.2'].name
    sessionStorage.setItem(k, JSON.stringify(save))
  }, [`kru-mock-state:/games/${slug}/index.html`, save])
  await page.reload()
  await slowAnimations(page)
  await page.locator('#kbtStage > *').first().waitFor()
  await wait(page, 700)
  return page
}

const act = (name) => `[data-do="${name}"]`
/** Big event banners gone again. */
async function quiet(p) {
  await wait(p, 400)
  await p.waitForFunction(() => !document.querySelector('.kfx:not([hidden])'), null, { timeout: 90000 })
}
const BATTLE_DEMOS = {
  // the clock runs out, "next question in 3", and the next one is there
  round: {
    board: { secs: 10 },
    run: async (p, cam) => {
      cam.on()
      await wait(p, 600)
      await tap(p, act('go'))
      await quiet(p)
      await wait(p, 16500)
    },
  },
  check: {
    board: { phase: 'pens' },
    run: async (p, cam) => {
      cam.on()
      await wait(p, 1200)
      await tap(p, act('review'))
      await wait(p, 2600)
      await tap(p, act('fwd'))
      await wait(p, 2600)
    },
  },
  bonus: {
    board: { phase: 'bonus' },
    run: async (p, cam) => {
      cam.on()
      await wait(p, 900)
      await tap(p, '[data-flip="0"]')
      await wait(p, 2600)
      await tap(p, '[data-flip="1"]')
      await wait(p, 3200)
    },
  },
  score: {
    board: { phase: 'tally' },
    run: async (p, cam) => {
      cam.on()
      await wait(p, 600)
      for (const [team, points] of [['t1', 3], ['t2', 2], ['t3', 1]]) {
        for (let i = 0; i < points; i++) await tap(p, `.kbt-trow[data-t="${team}"] [data-d="1"]`)
      }
      await wait(p, 500)
      await tap(p, act('add'))
      await quiet(p)
      await wait(p, 2500)
    },
  },
  final: {
    board: { phase: 'result', round: 2, pts: { t1: 9, t2: 8, t3: 6 }, roundPts: { 2: { t1: 3, t2: 2, t3: 1 } } },
    run: async (p, cam) => {
      cam.on()
      await wait(p, 800)
      await tap(p, act('whatnext'))
      await wait(p, 1800)
      await tap(p, '#nextFinal')
      await quiet(p)
      await wait(p, 1500)
      await tap(p, act('fgo'))
      await wait(p, 2600)
      await tap(p, act('fskip'))
      await quiet(p)
      await wait(p, 2200)
      await tap(p, '[data-ft="t2"]')
      await wait(p, 700)
      await tap(p, act('faward'))
      await wait(p, 1700) // end on the banner, before the podium
    },
  },
}
const READER_DEMOS = {
  read: {
    run: async (p, cam) => {
      cam.on()
      await wait(p, 500)
      await tap(p, act('go'))
      await quiet(p)
      await wait(p, 3500)
      await tap(p, act('readdone'))
      await wait(p, 3000)
    },
  },
  story: {
    board: { phase: 'ask' },
    run: async (p, cam) => {
      cam.on()
      await wait(p, 1800)
      await tap(p, act('peek'))
      await wait(p, 3200)
      await tap(p, act('peek'))
      await wait(p, 2000)
    },
  },
  kinds: {
    board: { phase: 'ask' },
    run: async (p, cam) => {
      cam.on()
      await wait(p, 2200)
      for (let i = 0; i < 4; i++) {
        await tap(p, act('skip'))
        await tap(p, act('skip'))
        await wait(p, 2200)
      }
    },
  },
  check: BATTLE_DEMOS.check,
  bonus: BATTLE_DEMOS.bonus,
  score: BATTLE_DEMOS.score,
  final: BATTLE_DEMOS.final,
  graph: {
    board: { set: 'graphs', phase: 'ask' },
    run: async (p, cam) => {
      await p.addStyleTag({ content: '.kbt.has-graph .kbt-controls .digits { font-size: 17px !important } .kbt.has-graph .kbt-controls .btn { padding: 0 5px !important; font-size: 14px !important }' }) // the filming window is narrow
      cam.on()
      await wait(p, 3500)
      await tap(p, act('skip'))
      await tap(p, act('skip'))
      await wait(p, 3500)
    },
  },
}


// ---------- Think Tank Showdown ----------
const TT_ROUNDS = {
  answer: [{ q: 'What has to be broken before you can use it?', a: 'An egg', why: 'You crack an egg to cook it.' }, { q: 'What has hands but cannot clap?', a: 'A clock', why: 'A clock has hands that show the time.' }],
  rebus: [{ q: '🌧️ + 🎀', show: ['🌧️ + 🎀'], a: 'Rainbow', why: 'rain + bow' }],
  logic: [{ q: 'Ann and Ben each have one pet: a cat or a fish.\n• Ann does not have the cat.\nWho has the cat?', a: 'Ben', why: 'Ann has the fish, so Ben has the cat.' }],
  wager: [{ q: 'How many legs do two cats have?', a: 'Eight', why: 'Four legs each.' }],
}

/** A Think Tank page at the start of a round. qi = which question; state = anything else that differs. */
async function thinkTank(browser, { two = false, ...state } = {}) {
  const slug = 'think-tank-showdown'
  const page = await newPage(browser, slug, '**/__no-bank__')
  await page.route(`**/games/${slug}/content.json`, async (route) => {
    const content = await (await route.fetch()).json()
    content['M.2'].rounds = content['M.2'].rounds.map((r) => {
      const qs = r.kind === 'answer' && two ? TT_ROUNDS.answer : [TT_ROUNDS[r.kind][0]]
      return { ...r, qs, play: qs.length, spares: 0 }
    })
    content.bonus.secret = [{ id: 'neat', name: 'Neat writers', text: 'Your score card is very neat.' }]
    await route.fulfill({ json: content })
  })
  const r = state.r || 0
  const save = {
    v: 3, level: 'M.2', draw: [two ? [0, 1] : [0], [0], [0], [0]], r, qi: 0, shown: r !== 3, key: false, secs: { answer: 10, rebus: 30, logic: 30, wager: 30 },
    seen: { [r]: [0] }, rbonus: {}, bused: [], pts: {}, wager: {}, marks: {}, settled: false, log: [], introDone: true,
    seenRules: { answer: true, rebus: true, logic: true, wager: true }, ...state,
  }
  const url = `${base}/games/${slug}/index.html?mock=1&teams=3&teacher=0`
  await page.goto(url)
  await page.waitForFunction(() => !!document.querySelector('.kt, .ki, #strip .tile'))
  await page.evaluate(([k, save]) => {
    save.mini = { v: 3, set: { on: false } }
    sessionStorage.setItem(k, JSON.stringify(save))
  }, [`kru-mock-state:/games/${slug}/index.html`, save])
  await page.reload()
  await slowAnimations(page)
  await page.locator('#strip .tile').first().waitFor()
  await wait(page, 500)
  return page
}

/** One solved example of a round: the question, then the answer key. */
const solved = (r) => ({
  board: { r },
  run: async (p, cam) => {
    cam.on()
    await wait(p, 600)
    await tap(p, '#go')
    await wait(p, 3200)
    await tap(p, '#next')
    await wait(p, 4600)
  },
})
const TT_DEMOS = {
  doors: {
    board: { two: true },
    run: async (p, cam) => {
      cam.on()
      await wait(p, 600)
      await tap(p, '#go')
      await wait(p, 13500)
    },
  },
  score: {
    run: async (p, cam) => {
      cam.on()
      await wait(p, 600)
      await tap(p, '#next')
      await wait(p, 4200)
      await tap(p, '#bonus')
      await quiet(p)
      await wait(p, 1500)
      await tap(p, '#strip [data-t="t1"]')
      await wait(p, 700)
      await tap(p, '#panelNormal [data-d="1"]')
      await wait(p, 1000)
      await tap(p, '#panelClose')
      await wait(p, 2200)
    },
  },
  riddles: solved(0),
  rebus: solved(1),
  puzzles: solved(2),
  wager: {
    board: { r: 3, pts: { t1: 6, t2: 5, t3: 4 } },
    run: async (p, cam) => {
      cam.on()
      await wait(p, 600)
      await tap(p, '#bets')
      await wait(p, 800)
      await tap(p, '#betList [data-w="t1"] [data-bet="all"]')
      await tap(p, '#betList [data-w="t2"] [data-bet="1"]')
      await tap(p, '#betList [data-w="t2"] [data-bet="1"]')
      await tap(p, '#betList [data-w="t3"] [data-bet="1"]')
      await wait(p, 800)
      await tap(p, '#betsDone')
      await tap(p, '#show')
      await wait(p, 1800)
      await tap(p, '#next')
      await wait(p, 2500)
      await tap(p, '#mark')
      await tap(p, '#markList [data-m="t1"] [data-mark="right"]')
      await tap(p, '#markList [data-m="t2"] [data-mark="wrong"]')
      await tap(p, '#markList [data-m="t3"] [data-mark="right"]')
      await wait(p, 500)
      await tap(p, '#markApply')
      await wait(p, 4500)
    },
  },
}

// ---------- Chainlink ----------
const DEMO_CHAIN = ['RAIN', 'BOW', 'TIE', 'DYE', 'HARD', 'HAT', 'TRICK', 'SHOT', 'PUT', 'ON']

async function chainlink(browser) {
  const slug = 'chainlink'
  const page = await newPage(browser, slug, '**/__no-bank__')
  await page.route(`**/games/${slug}/chains.json`, (route) => route.fulfill({ json: [{ id: 'M.2-01', level: 'M.2', words: DEMO_CHAIN }] }))
  const url = `${base}/games/${slug}/index.html?mock=1&teams=3&teacher=0`
  await page.goto(url)
  await page.waitForFunction(() => !!document.querySelector('.kt, .ki, #stage > *'))
  await page.evaluate(([k, words]) => {
    sessionStorage.setItem(k, JSON.stringify({ v: 1, level: 'M.2', pts: {}, turn: 0, games: 1, played: [], mpicked: {}, hist: [], who: '', whoKey: '', introDone: true, id: 'M.2-01', board: window.KruChain.newBoard(words), phase: 'play' }))
  }, [`kru-mock-state:/games/${slug}/index.html`, DEMO_CHAIN])
  await page.reload()
  await slowAnimations(page)
  await page.locator('.board').waitFor()
  await wait(page, 500)
  return page
}

/** The name spinner lands, then OK. */
async function picked(p) {
  await p.locator('.kpk.member [data-k="ok"]').waitFor()
  await wait(p, 1200)
  await tap(p, '.kpk.member [data-k="ok"]')
  await wait(p, 900)
}
const CHAIN_DEMOS = {
  solve: {
    run: async (p, cam) => {
      cam.on()
      await wait(p, 600)
      await tap(p, '#turn')
      await picked(p)
      await wait(p, 900)
      await tap(p, '#right')
      await picked(p)
      await wait(p, 1200)
    },
  },
  miss: {
    run: async (p, cam) => {
      cam.on()
      await wait(p, 800)
      await tap(p, '#wrong')
      await picked(p)
      await wait(p, 1200)
      await tap(p, '#right')
      await wait(p, 600)
    },
  },
}


// ---------- Mini Games: one clip each, shown beside its rules in all seven host games ----------
/** A host page with one Mini Game open at its first playing screen, two teams. */
async function miniGame(browser, { game, random = 0.5 }) {
  const page = await newPage(browser, 'shared', '**/__no-bank__')
  await page.goto(`${base}/games/quiz-battle/index.html?mock=1&teams=2&teacher=0`)
  await page.waitForFunction(() => window.KruMini && window.Kru && window.KruMiniFx && document.querySelector('.kt, .ki, .kbt-big'))
  await slowAnimations(page)
  await page.evaluate(([game, random]) => {
    const teams = window.Kru.allTeams().filter((t) => !t.teacher)
    const off = Object.fromEntries(window.KruMini.games().filter((id) => id !== game).map((id) => [id, true]))
    const store = window.KruMini.fix({ set: { off } }, { bonus: 3 })
    window.__mini = store
    window.__random = random
    document.querySelector('.kt')?.remove()
    window.KruMini.start({ teams, order: teams.map((t) => t.id), store, content: {}, color: (id) => (id === 't1' ? '#FFB703' : '#FF6B6B'), save() {}, onAward() {}, onDone() {}, sessionId: 'demo' })
  }, [game, random])
  const press = (a) => page.locator(`.km:not(.km-busy) [data-a="${a}"]`).first().click({ force: true }) // a pulsing button is never "still"
  await press('players')
  await press('rules')
  await press('go')
  await page.addStyleTag({ content: '.km-skip { visibility: hidden }' }) // not part of the rule
  await wait(page, 600)
  return page
}
const km = (a, v) => `.km:not(.km-busy) [data-a="${a}"]${v === undefined ? '' : `[data-v="${v}"]`}`
const set = (p, value) => p.evaluate((v) => { window.__random = v }, value)
const mini = (game, run, random) => ({ board: { game, random }, run: async (p, cam) => { cam.on(); await wait(p, 700); await run(p) } })

/** One Odd One Out turn: start, find the different shape. */
async function oddTurn(p, think = 900) {
  await tap(p, km('run'))
  await wait(p, think)
  await tap(p, km('shape', await p.evaluate(() => window.__mini.active.odd)))
  await wait(p, 1100)
  await tap(p, km('next'))
}
const MINI_DEMOS = {
  lucky: mini('lucky', async (p) => {
    for (const n of ['37', '72']) {
      for (const d of n) await tap(p, km('key', d))
      await tap(p, km('ok'))
    }
    await set(p, 0.4)
    await tap(p, km('draw'))
    await wait(p, 6500)
  }),
  rps: mini('rps', async (p) => {
    await wait(p, 900)
    await tap(p, km('won', 0))
    await wait(p, 2600)
    await tap(p, km('tie'))
    await wait(p, 900)
    await tap(p, km('won', 0))
    await wait(p, 4000)
  }),
  highlow: mini('highlow', async (p) => {
    await wait(p, 800)
    await set(p, 0.7)
    await tap(p, km('call', 'high'))
    await wait(p, 2800)
    await set(p, 0.8)
    await tap(p, km('call', 'low'))
    await wait(p, 4500)
  }, 0.4),
  odd: mini('odd', async (p) => {
    await oddTurn(p)
    await wait(p, 500)
    await oddTurn(p, 2600)
    await wait(p, 4000)
  }),
  quick: mini('quick', async (p) => {
    await set(p, 0.2)
    await tap(p, km('run'))
    await wait(p, 3300)
    await tap(p, km('tap'))
    await wait(p, 1500)
    await tap(p, km('next'))
    await wait(p, 600)
    await tap(p, km('run'))
    await wait(p, 1000)
    await tap(p, km('tap')) // too early
    await wait(p, 1500)
    await tap(p, km('next'))
    await wait(p, 3500)
  }),
  clock: mini('clock', async (p) => {
    await tap(p, km('run'))
    await wait(p, 4300)
    await tap(p, km('stop'))
    await wait(p, 1600)
    await tap(p, km('next'))
    await wait(p, 600)
    await tap(p, km('run'))
    await wait(p, 2600)
    await tap(p, km('stop'))
    await wait(p, 1600)
    await tap(p, km('next'))
    await wait(p, 3500)
  }),
}


// ---------- Relic Raiders: digging, stealing, the Whip, the Market and building ----------
const RELIC_URL = '/games/relic-raiders/index.html?mock=1&teams=3&teacher=0'
const RELIC_KEY = 'kru-mock-state:/games/relic-raiders/index.html'
const rr = (act, more = '') => `.rr [data-act="${act}"]${more}`
/** Puts the game where a clip starts: `at` = 'dig', 'whip', 'build' (before the blueprint) or 'second'. */
async function relicSet(page, at, board) {
  await page.evaluate(([key, at, board]) => {
    const L = window.RelicLogic
    let game = L.newGame(3, 7)
    if (at === 'market') {
      const tile = (relic, n) => ({ type: 'tile', relic, n })
      game = { ...game, phase: 'market1', chests: [[], [], []], bags: [[tile(0, 1), tile(0, 3), tile(1, 2)], [tile(1, 1), tile(0, 2), tile(1, 4)], [tile(2, 1)]] }
    } else if (at === 'dig' || at === 'whip') {
      // the first item out of each chest is a good one to look at
      game.chests = game.chests.map((chest, t) => [...chest].sort((a, b) => Number(b.type === 'tile' && b.relic === t) - Number(a.type === 'tile' && a.relic === t)))
      if (at === 'whip') game.bags[2] = [{ type: 'power', kind: 'whip' }]
    } else {
      game = L.skipToBuild(game)
      const piece = (n, turn = 0, back = false) => ({ n, turn, back })
      if (at === 'board') game.build = { ...game.build, stage: 'build', pieces: board.pieces, locked: board.locked, left: board.left, limit: 600, go: board.go, results: board.results }
      if (at === 'second') game.build = { ...game.build, go: 2, results: [{ team: 0, go: 1, done: false, time: 600, limit: 600, correct: 3, pieces: [piece(1), piece(4), piece(3), piece(2), piece(5)] }] }
    }
    const pick = at === 'board' ? JSON.parse(sessionStorage.getItem(key)).pick : null // the same builder as before
    sessionStorage.setItem(key, JSON.stringify({ v: 1, game, who: true, pick, introDone: true, seen: { build: true, second: true, market: true } }))
  }, [RELIC_KEY, at, board])
  await page.reload()
  await page.waitForSelector('.rr #stage > *')
}
async function relic(browser, { at }) {
  const page = await newPage(browser, 'relic-raiders', '**/__no-bank__')
  await page.goto(base + RELIC_URL)
  await page.waitForFunction(() => window.RelicLogic && document.querySelector('.kt, #stage > *'))
  await relicSet(page, at)
  await slowAnimations(page)
  await wait(page, 400)
  return page
}
/** Tap the chest, see what came out, move on. */
async function openChest(p) {
  await tap(p, rr('open'))
  await wait(p, 2200)
  await tap(p, rr('next'))
  await wait(p, 900)
}
const relicDemo = (at, run) => ({ board: { at }, run: async (p, cam) => { cam.on(); await wait(p, 800); await run(p, cam) } })
/** Swap the 2nd and 4th, check too early, then turn and mirror the rest. */
const RELIC_BUILD = { go: 1, left: 420, locked: [], results: [], pieces: [{ n: 1, turn: 0, back: false }, { n: 4, turn: 0, back: false }, { n: 3, turn: 3, back: false }, { n: 2, turn: 0, back: false }, { n: 5, turn: 0, back: true }] }
async function slot(p, i) {
  await tap(p, rr('slot', `[data-i="${i}"]`))
  await wait(p, 700)
}
async function tool(p, name) {
  await tap(p, rr('tool', `[data-tool="${name}"]`))
  await wait(p, 500)
}
const RELIC_DEMOS = {
  deal: relicDemo('market', async (p) => {
    await tap(p, rr('m-clock'))
    await wait(p, 900)
    await tap(p, rr('m-deal'))
    await tap(p, rr('m-pick', '[data-t="0"]'))
    await tap(p, rr('m-pick', '[data-t="1"]'))
    await wait(p, 600)
    await tap(p, rr('m-tile', '[data-o="1"][data-n="2"]'))
    await tap(p, rr('m-next'))
    await wait(p, 600)
    await tap(p, rr('m-tile', '[data-o="0"][data-n="2"]'))
    await tap(p, rr('m-next'))
    await wait(p, 1500)
    await tap(p, rr('m-make'))
    await wait(p, 1500)
  }),
  duel: relicDemo('market', async (p) => {
    await tap(p, rr('m-duel'))
    await wait(p, 500)
    await tap(p, rr('m-challenger', '[data-t="0"]'))
    await tap(p, rr('m-holder', '[data-t="1"]'))
    await tap(p, rr('m-number', '[data-n="2"]'))
    await wait(p, 500)
    await tap(p, rr('m-challenge'))
    await wait(p, 2200)
    await tap(p, rr('m-won'))
    await wait(p, 2200)
    await tap(p, rr('m-home'))
    await wait(p, 900)
  }),
  dig: relicDemo('dig', async (p) => {
    await tap(p, rr('right'))
    await wait(p, 900)
    await openChest(p)
  }),
  steal: relicDemo('dig', async (p) => {
    await tap(p, rr('wrong'))
    await wait(p, 1600)
    await tap(p, rr('right'))
    await wait(p, 900)
    await openChest(p)
  }),
  whip: relicDemo('whip', async (p) => {
    await tap(p, rr('wrong'))
    await wait(p, 1600)
    await tap(p, rr('whip', '[data-team="2"]'))
    await wait(p, 1600)
    await tap(p, rr('right'))
    await wait(p, 900)
    await openChest(p)
  }),
  build: relicDemo('build', async (p, cam) => {
    await tap(p, rr('look'))
    await wait(p, 1800)
    cam.off() // the rest of the 15 seconds is skipped
    await relicSet(p, 'board', RELIC_BUILD)
    await wait(p, 300)
    cam.on()
    await wait(p, 600)
    await tool(p, 'swap')
    await slot(p, 1)
    await slot(p, 3)
    await tap(p, rr('check'))
    await wait(p, 1800)
    await tool(p, 'rotate')
    await slot(p, 2)
    await tool(p, 'mirror')
    await slot(p, 4)
    await tap(p, rr('check'))
    await wait(p, 2500)
  }),
  second: relicDemo('second', async (p, cam) => {
    cam.off()
    const pieces = [1, 4, 3, 2, 5].map((n) => ({ n, turn: 0, back: false }))
    await relicSet(p, 'board', { go: 2, left: 600, locked: [0, 2, 4], pieces, results: [{ team: 0, go: 1, done: false, time: 600, limit: 600, correct: 3, pieces }] })
    await wait(p, 300)
    cam.on()
    await wait(p, 2000)
    await tool(p, 'swap')
    await slot(p, 1)
    await slot(p, 3)
    await tap(p, rr('check'))
    await wait(p, 2500)
  }),
}


/** Smaller files where 24 is bigger than it needs to be (Quiz Island's moving sea doubles the size). */
const CRF = { 'quiz-island': '31', typhoon: '29', fortress: '29', 'quiz-battle': '29', 'battle-of-readers': '29', 'think-tank-showdown': '29', shared: '29', 'relic-raiders': '29' }

const GAMES = {
  'race-board': { demos: DEMOS, open: (browser, board) => grandPrix(browser, 'race-board', board) },
  [XMAS]: { demos: { ...DEMOS, ...XMAS_DEMOS }, open: (browser, board) => grandPrix(browser, XMAS, board) },
  'quiz-island': { demos: ISLAND_DEMOS, open: island },
  typhoon: { demos: TYPHOON_DEMOS, open: typhoon },
  fortress: { demos: REDPOINT_DEMOS, open: redPoint },
  shared: { demos: MINI_DEMOS, open: miniGame },
  'relic-raiders': { demos: RELIC_DEMOS, open: relic },
  'think-tank-showdown': { demos: TT_DEMOS, open: thinkTank },
  chainlink: { demos: CHAIN_DEMOS, open: chainlink },
  'quiz-battle': { demos: BATTLE_DEMOS, open: (browser, board) => battle(browser, 'quiz-battle', board) },
  'battle-of-readers': { demos: READER_DEMOS, open: (browser, board) => battle(browser, 'battle-of-readers', board) },
}

async function record(browser, slug, name) {
  const demo = GAMES[slug].demos[name]
  const page = await GAMES[slug].open(browser, demo.board)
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
  film.catch(() => {}) // if the scenario fails, its own error is the one to show
  try {
    await demo.run(page, cam)
  } catch (e) {
    const shot = join(tmpdir(), `kru-demo-fail-${name}.png`)
    filming = false
    await page.screenshot({ path: shot }).catch(() => {})
    console.error(`${slug}/${name} failed (screen: ${shot})`)
    throw e
  }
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
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(frames, 'list.txt'), '-vf', `fps=${FPS},scale=1020:-2:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-crf', CRF[slug] || '24', '-movflags', '+faststart', '-an', file])
  if (!process.env.KRU_KEEP_FRAMES) rmSync(frames, { recursive: true, force: true })
  const gaps = shots.slice(1).map((s, i) => (s.at - shots[i].at) / SLOW).sort((x, y) => x - y)
  console.log(`${slug}/${name}: ${shots.length} frames, typical gap ${Math.round(gaps[gaps.length >> 1])} ms, 95% under ${Math.round(gaps[Math.floor(gaps.length * 0.95)])} ms, ${Math.round(statSync(file).size / 1024)} KB${process.env.KRU_KEEP_FRAMES ? ` (frames in ${frames})` : ''}`)
}

const browser = await chromium.launch(process.env.KRU_CHROME ? { executablePath: process.env.KRU_CHROME } : { channel: 'msedge' })
const wanted = process.argv.slice(2)
try {
  for (const [slug, { demos }] of Object.entries(GAMES)) {
    for (const name of Object.keys(demos)) if (!wanted.length || [name, slug, `${slug}/${name}`].some((w) => wanted.includes(w))) await record(browser, slug, name)
  }
} finally {
  await browser.close()
  server.close()
}

/* global document, window -- used inside page.evaluate, which runs in the browser */
/**
 * Records the How to play demo clips from the real games: `npm run demos` (all) or `npm run demos -- risk` (one).
 * The game runs in ?mock=1 practice mode with placeholder students, very easy demo questions and a prepared board,
 * so a clip can be made again after a game changes. Output: public/games/<slug>/demos/<name>.webp (animated).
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

/** A Grand Prix page stopped on team 1's question card, past the title screen, slides and vehicle reveal. */
async function grandPrix(browser, square = 5) {
  const page = await browser.newPage({ viewport: SIZE, deviceScaleFactor: 1.5 })
  await page.addInitScript(() => {
    const random = Math.random
    Math.random = () => window.__random ?? random() // fixed dice: set just before the roll
  })
  await page.route('**/games/race-board/content.json', async (route) => {
    const content = await (await route.fetch()).json()
    const bank = Array.from({ length: 8 }, () => DEMO_QUESTION)
    content.questions = { 'M.2': bank }
    content.shares = { easy: 100, regular: 0, hard: 0, impossible: 0 }
    await route.fulfill({ json: content })
  })
  const url = `${base}/games/race-board/index.html?mock=1&teams=3&teacher=0`
  const key = 'kru-mock-state:/games/race-board/index.html'
  await page.goto(url)
  await page.waitForFunction((k) => {
    document.querySelector('.kt')?.click()
    return !!document.querySelector('.kt, #upBack:not([hidden]), .kr') || !!sessionStorage.getItem(k)
  }, key)
  await page.evaluate(([k, square]) => {
    // one save from the game itself gives the right shape; then set the board up
    document.getElementById('more').click()
    document.getElementById('whoOn').click()
    const S = JSON.parse(sessionStorage.getItem(k))
    Object.assign(S, { introDone: true, who: false, up: null, rides: { t1: 1, t2: 5, t3: 6 }, rideSet: window.KruRacing.SET, pos: { t1: square, t2: 2, t3: 3 } })
    S.secret = { ...S.secret, trap: -1, slide: -1 } // no surprises in a demo
    if (S.mini) S.mini.on = false
    sessionStorage.setItem(k, JSON.stringify(S))
  }, [key, square])
  await page.reload()
  await page.locator('#upGo').click()
  await page.locator('#qBack:not([hidden])').waitFor()
  await page.waitForTimeout(400)
  return page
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
  await page.waitForTimeout(450)
  await target.click()
}

const DEMOS = {
  fifty: async (p) => {
    await p.waitForTimeout(900)
    await tap(p, '[data-pw="fifty"]')
    await p.waitForTimeout(3600)
  },
  time: async (p) => {
    await p.waitForTimeout(1500)
    await tap(p, '[data-pw="time"]')
    await p.waitForTimeout(3600)
  },
  free: async (p) => {
    await p.waitForTimeout(700)
    await noNextTurn(p)
    await p.evaluate(() => { window.__random = 0.5 })
    await tap(p, '[data-pw="free"]')
    await p.waitForTimeout(6500)
  },
  risk: async (p) => {
    await p.waitForTimeout(500)
    await tap(p, '[data-pw="risk"]')
    await p.waitForTimeout(2300)
    await tap(p, '#reveal')
    await p.waitForTimeout(600)
    await noNextTurn(p)
    await p.evaluate(() => { window.__random = 0.5 })
    await tap(p, '#right')
    await p.waitForTimeout(6500)
  },
  'risk-wrong': async (p) => {
    await p.waitForTimeout(500)
    await tap(p, '[data-pw="risk"]')
    await p.waitForTimeout(2300)
    await tap(p, '#reveal')
    await p.waitForTimeout(600)
    await noNextTurn(p)
    await p.evaluate(() => { window.__random = 0.3 })
    await tap(p, '#wrong')
    await p.waitForTimeout(8500)
  },
}
/** Where team 1 starts, when the usual square 5 will not do. */
const START = { 'risk-wrong': 30 }

async function record(browser, name) {
  const page = await grandPrix(browser, START[name])
  const frames = mkdtempSync(join(tmpdir(), 'kru-demo-'))
  const shots = []
  let filming = true
  const film = (async () => {
    while (filming) {
      const at = performance.now()
      const file = join(frames, `${String(shots.length).padStart(4, '0')}.png`)
      await page.screenshot({ path: file })
      shots.push({ file, at })
      await new Promise((ok) => setTimeout(ok, Math.max(0, 90 - (performance.now() - at))))
    }
  })()
  await DEMOS[name](page)
  filming = false
  await film
  await page.close()

  // each frame lasts until the next one was taken; the last is held so the loop has a pause
  const list = shots.map((s, i) => `file '${s.file.replaceAll('\\', '/')}'\nduration ${(((shots[i + 1]?.at ?? s.at + 1500) - s.at) / 1000).toFixed(3)}`)
  list.push(`file '${shots.at(-1).file.replaceAll('\\', '/')}'`)
  writeFileSync(join(frames, 'list.txt'), list.join('\n'))
  const out = join(ROOT, 'games', 'race-board', 'demos')
  mkdirSync(out, { recursive: true })
  const file = join(out, `${name}.webp`)
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(frames, 'list.txt'), '-vf', 'scale=720:-1:flags=lanczos', '-fps_mode', 'vfr', '-c:v', 'libwebp_anim', '-quality', '62', '-compression_level', '6', '-loop', '0', file])
  if (!process.env.KRU_KEEP_FRAMES) rmSync(frames, { recursive: true, force: true })
  console.log(`${name}: ${shots.length} frames, ${Math.round(statSync(file).size / 1024)} KB${process.env.KRU_KEEP_FRAMES ? ` (frames in ${frames})` : ''}`)
}

const browser = await chromium.launch(process.env.KRU_CHROME ? { executablePath: process.env.KRU_CHROME } : { channel: 'msedge' })
const wanted = process.argv.slice(2)
try {
  for (const name of Object.keys(DEMOS)) if (!wanted.length || wanted.includes(name)) await record(browser, name)
} finally {
  await browser.close()
  server.close()
}

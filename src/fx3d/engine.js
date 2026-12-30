/**
 * Kru's 3D effects (three.js): the air of each world (snow, embers, bubbles...) and the celebrations (3D confetti,
 * coins and stars, a gold trophy). One canvas over the page that never takes a tap. Built into
 * public/fx3d/kru-fx3d.js by `npm run fx3d`, for the games, and used by the app's own screens too.
 *
 * Phone first: at most 1.5 device pixels, 30 frames a second while nothing is happening, stopped while hidden.
 * With Reduce Motion it does not start at all.
 */
import {
  AdditiveBlending,
  AmbientLight,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DirectionalLight,
  DynamicDrawUsage,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  NormalBlending,
  Object3D,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  Shape,
  TorusGeometry,
  Color,
  Vector2,
  WebGLRenderer,
} from 'three'

/** The air of each world: how many, what shape, which colors, and how they move (screen pixels a second). */
const AIR = {
  cosmos: { n: 70, shape: 'spark', colors: ['#ffffff', '#b9a4ff', '#ffd166'], vx: 4, vy: -9, size: [3, 9], glow: true },
  arena: { n: 60, shape: 'spark', colors: ['#3df0ff', '#ff3d9a', '#ffd23f'], vx: 0, vy: -22, size: [4, 10], glow: true },
  race: { n: 46, shape: 'streak', colors: ['#ffd166', '#ff5a4f', '#4cc9f0'], vx: -190, vy: 0, size: [6, 14], glow: true },
  snow: { n: 110, shape: 'dot', colors: ['#ffffff', '#dbeaff'], vx: 12, vy: 34, size: [3, 8], glow: false },
  island: { n: 34, shape: 'ring', colors: ['#ffffff', '#bff3ff'], vx: 6, vy: -18, size: [5, 13], glow: false },
  base: { n: 54, shape: 'dot', colors: ['#ff9e5c', '#ffd166', '#ff5a2e'], vx: 14, vy: -30, size: [2, 6], glow: true },
  storm: { n: 130, shape: 'rain', colors: ['#bfe6ff'], vx: -90, vy: 520, size: [7, 14], glow: false },
  jungle: { n: 42, shape: 'spark', colors: ['#d8ff7a', '#ffe066'], vx: 5, vy: -8, size: [4, 9], glow: true },
  gala: { n: 46, shape: 'spark', colors: ['#ffe6a3', '#ffc94a'], vx: 0, vy: 12, size: [3, 10], glow: true },
  library: { n: 40, shape: 'dot', colors: ['#ffd9a0', '#fff2d8'], vx: 5, vy: -6, size: [2, 6], glow: true },
  lab: { n: 44, shape: 'ring', colors: ['#5fe0b0', '#8fd3ff'], vx: 0, vy: -26, size: [4, 11], glow: true },
  stage: { n: 70, shape: 'spark', colors: ['#ffd23f', '#ff4fa3', '#4ff0e0'], vx: 0, vy: 20, size: [4, 10], glow: true },
}

const PARTY = ['#ffd23f', '#ff5d73', '#3df0c0', '#7b6cff', '#4cc9f0', '#ff9f43']
const FOV = 40

/** The shapes of the air, drawn white once and tinted per particle. */
function sprite(shape) {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')
  g.translate(32, 32)
  g.fillStyle = g.strokeStyle = '#fff'
  if (shape === 'ring') {
    g.lineWidth = 5
    g.beginPath()
    g.arc(0, 0, 24, 0, Math.PI * 2)
    g.stroke()
    g.globalAlpha = 0.7
    g.beginPath()
    g.arc(-8, -9, 6, 0, Math.PI * 2)
    g.fill()
  } else if (shape === 'rain' || shape === 'streak') {
    const along = shape === 'rain' ? [-6, -30, 6, 30] : [-30, 0, 30, 0]
    const fade = g.createLinearGradient(along[0], along[1], along[2], along[3])
    fade.addColorStop(shape === 'rain' ? 0 : 1, 'rgba(255,255,255,0)')
    fade.addColorStop(shape === 'rain' ? 1 : 0, '#fff')
    g.strokeStyle = fade
    g.lineWidth = 3.5
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(along[0], along[1])
    g.lineTo(along[2], along[3])
    g.stroke()
  } else {
    const soft = g.createRadialGradient(0, 0, 0, 0, 0, 30)
    soft.addColorStop(0, '#fff')
    soft.addColorStop(shape === 'spark' ? 0.18 : 0.55, 'rgba(255,255,255,0.85)')
    soft.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = soft
    g.fillRect(-32, -32, 64, 64)
    if (shape === 'spark') {
      g.fillStyle = 'rgba(255,255,255,0.9)'
      g.fillRect(-31, -1.5, 62, 3)
      g.fillRect(-1.5, -31, 3, 62)
    }
  }
  return new CanvasTexture(c)
}

/** The particles fade toward the middle of the screen, so they never sit on the words. */
const AIR_VERTEX = `
  attribute float size;
  attribute vec3 tint;
  attribute float phase;
  uniform float time;
  uniform float ratio;
  uniform float quiet;
  uniform float dim;
  varying vec3 vTint;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    vec2 ndc = gl_Position.xy / gl_Position.w;
    float edge = smoothstep(0.3, 1.05, length(ndc * vec2(0.85, 1.0)));
    vTint = tint;
    vAlpha = dim * mix(quiet, 1.0, edge) * (0.55 + 0.45 * sin(time * 1.7 + phase));
    gl_PointSize = size * ratio;
  }`

const AIR_FRAGMENT = `
  uniform sampler2D map;
  varying vec3 vTint;
  varying float vAlpha;
  void main() {
    vec4 t = texture2D(map, gl_PointCoord);
    gl_FragColor = vec4(vTint, t.a * vAlpha);
    #include <colorspace_fragment>
  }`

function starShape() {
  const s = new Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.45 : 1
    const a = (i * Math.PI) / 5
    const x = Math.sin(a) * r
    const y = Math.cos(a) * r
    if (i) s.lineTo(x, y)
    else s.moveTo(x, y)
  }
  s.closePath()
  return s
}

function trophy() {
  const gold = new MeshStandardMaterial({ color: '#ffc53d', metalness: 0.55, roughness: 0.22, emissive: '#7a4a00', emissiveIntensity: 0.45 })
  const base = new MeshStandardMaterial({ color: '#5b32d6', metalness: 0.3, roughness: 0.3 })
  const group = new Group()
  const cup = [
    [0.0, -0.05], [0.16, -0.02], [0.3, 0.12], [0.55, 0.42], [0.7, 0.9], [0.76, 1.3], [0.68, 1.3], [0.6, 0.92], [0.42, 0.45], [0.0, 0.3],
  ].map(([x, y]) => new Vector2(x, y))
  group.add(new Mesh(new LatheGeometry(cup, 40), gold))
  for (const side of [-1, 1]) {
    const handle = new Mesh(new TorusGeometry(0.3, 0.07, 12, 32), gold)
    handle.position.set(side * 0.72, 0.88, 0)
    group.add(handle)
  }
  const stem = new Mesh(new CylinderGeometry(0.1, 0.18, 0.45, 24), gold)
  stem.position.y = -0.25
  const foot = new Mesh(new CylinderGeometry(0.52, 0.62, 0.34, 40), base)
  foot.position.y = -0.62
  group.add(stem, foot)
  group.position.y = -0.3
  const holder = new Group()
  holder.add(group)
  return holder
}

export function start(opts = {}) {
  const motion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)')
  if (motion && motion.matches) return null
  const canvas = document.createElement('canvas')
  canvas.className = 'kw-fx'
  canvas.setAttribute('aria-hidden', 'true')
  let renderer
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  } catch {
    return null // no WebGL: the pictures and the styles still carry the screen
  }
  ;(opts.parent || document.body).appendChild(canvas)

  const scene = new Scene()
  const camera = new PerspectiveCamera(FOV, 1, 1, 5000)
  scene.add(new AmbientLight('#ffffff', 1.5))
  const key = new DirectionalLight('#ffffff', 2.4)
  key.position.set(-0.6, 0.8, 1)
  const rim = new DirectionalLight('#8fb8ff', 1.4)
  rim.position.set(1, -0.2, 0.6)
  scene.add(key, rim)

  let width = 1
  let height = 1
  const ratio = Math.min(window.devicePixelRatio || 1, 1.5)
  renderer.setPixelRatio(ratio)

  // ---------- the air ----------
  const air = AIR[opts.world] || AIR.cosmos
  const n = air.n
  const pos = new Float32Array(n * 3)
  const size = new Float32Array(n)
  const tint = new Float32Array(n * 3)
  const phase = new Float32Array(n)
  const speed = new Float32Array(n)
  const tone = new Color()
  const geometry = new BufferGeometry()
  for (let i = 0; i < n; i++) {
    speed[i] = 0.5 + Math.random()
    size[i] = air.size[0] + Math.random() * (air.size[1] - air.size[0])
    if (air.shape === 'rain' || air.shape === 'streak') size[i] *= 2.4
    else size[i] *= 1.8
    phase[i] = Math.random() * 6.3
    tone.set(air.colors[i % air.colors.length]).toArray(tint, i * 3)
  }
  geometry.setAttribute('position', new BufferAttribute(pos, 3).setUsage(DynamicDrawUsage))
  geometry.setAttribute('size', new BufferAttribute(size, 1))
  geometry.setAttribute('tint', new BufferAttribute(tint, 3))
  geometry.setAttribute('phase', new BufferAttribute(phase, 1))
  const airMaterial = new ShaderMaterial({
    uniforms: { map: { value: sprite(air.shape) }, time: { value: 0 }, ratio: { value: ratio }, quiet: { value: opts.quiet ?? 0.3 }, dim: { value: 1 } },
    vertexShader: AIR_VERTEX,
    fragmentShader: AIR_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: air.glow ? AdditiveBlending : NormalBlending,
  })
  const points = new Points(geometry, airMaterial)
  points.frustumCulled = false
  scene.add(points)

  function place(i, anywhere) {
    const x = Math.random() * width - width / 2
    const y = Math.random() * height - height / 2
    pos[i * 3] = x
    pos[i * 3 + 1] = y
    pos[i * 3 + 2] = 0
    if (anywhere) return
    // it left the screen: come back in at the side it moves away from
    if (Math.abs(air.vy) >= Math.abs(air.vx)) pos[i * 3 + 1] = (air.vy > 0 ? 1 : -1) * (height / 2 + 20)
    else pos[i * 3] = (air.vx > 0 ? -1 : 1) * (width / 2 + 20)
  }

  // ---------- celebration pieces ----------
  const MAX = 140
  const dummy = new Object3D()
  const shapes = {
    confetti: new BoxGeometry(1, 0.6, 0.12),
    coin: new CylinderGeometry(0.62, 0.62, 0.18, 24),
    star: new ExtrudeGeometry(starShape(), { depth: 0.3, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }).center(),
  }
  const pools = {}
  for (const [name, shape] of Object.entries(shapes)) {
    const material = new MeshStandardMaterial({ metalness: name === 'confetti' ? 0.15 : 0.5, roughness: 0.3, emissive: name === 'confetti' ? '#000000' : '#5a3a00' })
    const mesh = new InstancedMesh(shape, material, MAX)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.frustumCulled = false
    const items = []
    for (let i = 0; i < MAX; i++) {
      dummy.scale.setScalar(0)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i, tone.set('#ffffff'))
      items.push({ life: 0 })
    }
    mesh.visible = false
    scene.add(mesh)
    pools[name] = { mesh, items, alive: 0 }
  }

  /** Throws `count` pieces out from a point on the screen (CSS pixels). */
  function burst(x, y, kind = 'confetti', count = 40, power = 1) {
    const pool = pools[kind] || pools.confetti
    const colors = kind === 'confetti' ? PARTY : kind === 'coin' ? ['#ffc53d', '#ffdd7a'] : ['#ffd23f', '#fff0a8', '#ff9f43']
    let made = 0
    for (let i = 0; i < MAX && made < count; i++) {
      const p = pool.items[i]
      if (p.life > 0) continue
      const a = Math.random() * Math.PI * 2
      const v = (90 + Math.random() * 300) * power
      p.x = x - width / 2
      p.y = height / 2 - y
      p.z = Math.random() * 60 - 30
      p.vx = Math.cos(a) * v
      p.vy = Math.sin(a) * v + 190 * power
      p.vz = Math.random() * 220 - 80
      p.rx = Math.random() * 6
      p.ry = Math.random() * 6
      p.sx = Math.random() * 14 - 7
      p.sy = Math.random() * 14 - 7
      p.size = (kind === 'confetti' ? 9 : 10) + Math.random() * 7
      p.life = 0.9 + Math.random() * 0.8
      pool.mesh.setColorAt(i, tone.set(colors[made % colors.length]))
      made++
    }
    if (pool.mesh.instanceColor) pool.mesh.instanceColor.needsUpdate = true
    wake()
  }

  let cup = null
  let cupAge = 0
  /** The gold trophy flies up, turns once and leaves. */
  function showTrophy() {
    if (!cup) {
      cup = trophy()
      scene.add(cup)
    }
    cup.visible = true
    cupAge = 0.0001
    wake()
  }

  function stepParty(dt) {
    let busy = false
    for (const pool of Object.values(pools)) {
      let alive = 0
      for (let i = 0; i < MAX; i++) {
        const p = pool.items[i]
        if (!(p.life > 0)) continue
        p.life -= dt
        p.vy -= 520 * dt
        p.vx *= 1 - dt * 1.1
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.z += p.vz * dt
        p.rx += p.sx * dt
        p.ry += p.sy * dt
        dummy.position.set(p.x, p.y, p.z)
        dummy.rotation.set(p.rx, p.ry, 0)
        dummy.scale.setScalar(p.life > 0 ? p.size * Math.min(1, p.life * 3) : 0)
        dummy.updateMatrix()
        pool.mesh.setMatrixAt(i, dummy.matrix)
        if (p.life > 0) alive++
      }
      if (alive || pool.alive) pool.mesh.instanceMatrix.needsUpdate = true
      pool.mesh.visible = alive > 0
      pool.alive = alive
      busy = busy || alive > 0
    }
    if (cup && cupAge > 0) {
      cupAge += dt
      const t = cupAge / 2.2
      if (t >= 1) {
        cup.visible = false
        cupAge = 0
      } else {
        const grow = Math.min(1, cupAge * 3.2)
        const overshoot = grow + Math.sin(grow * Math.PI) * 0.25
        const leave = Math.max(0, (t - 0.72) / 0.28)
        cup.scale.setScalar(height * 0.2 * overshoot * (1 - leave * leave))
        cup.position.set(0, height * 0.02 + leave * leave * height * 0.7, 80)
        cup.rotation.y = cupAge * 4.2
        busy = true
      }
    }
    return busy
  }

  // ---------- the loop ----------
  let frame = 0
  let last = 0
  let time = 0
  let busy = false
  let running = false
  let dead = false

  function tick(now) {
    if (!running) return
    frame = requestAnimationFrame(tick)
    const gap = now - last
    // calm screens draw at 30 frames a second; a celebration draws every frame
    if (!busy && gap < 31) return
    last = now
    const dt = Math.min(0.05, gap / 1000)
    time += dt
    for (let i = 0; i < n; i++) {
      const sway = air.shape === 'dot' || air.shape === 'spark' || air.shape === 'ring' ? Math.sin(time * 0.9 + phase[i]) * 14 : 0
      pos[i * 3] += (air.vx * speed[i] + sway) * dt
      pos[i * 3 + 1] -= air.vy * speed[i] * dt
      if (Math.abs(pos[i * 3]) > width / 2 + 40 || Math.abs(pos[i * 3 + 1]) > height / 2 + 40) place(i, false)
    }
    geometry.attributes.position.needsUpdate = true
    airMaterial.uniforms.time.value = time
    busy = stepParty(dt)
    raise(busy)
    renderer.render(scene, camera)
  }

  /** The canvas lives behind the page, so the air never sits on words; it comes in front only to celebrate. */
  let up = false
  function raise(on) {
    if (on === up) return
    up = on
    canvas.classList.toggle('kw-up', on)
    airMaterial.uniforms.dim.value = on ? 0.2 : 1
  }

  function wake() {
    busy = true
    if (running || dead || document.hidden) return
    running = true
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }
  function sleep() {
    running = false
    cancelAnimationFrame(frame)
  }

  function resize() {
    const w = window.innerWidth || 1
    const h = window.innerHeight || 1
    if (w === width && h === height) return
    const first = width === 1
    width = w
    height = h
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    // one world unit = one CSS pixel at z 0
    camera.position.z = h / 2 / Math.tan((FOV * Math.PI) / 360)
    camera.updateProjectionMatrix()
    for (let i = 0; i < n; i++) place(i, first || true)
  }

  const onVisible = () => (document.hidden ? sleep() : wake())
  const onMotion = () => {
    if (motion.matches) stop()
  }
  function stop() {
    dead = true
    sleep()
    window.removeEventListener('resize', resize)
    document.removeEventListener('visibilitychange', onVisible)
    motion?.removeEventListener?.('change', onMotion)
    geometry.dispose()
    airMaterial.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  }

  window.addEventListener('resize', resize)
  document.addEventListener('visibilitychange', onVisible)
  motion?.addEventListener?.('change', onMotion)
  resize()
  wake()

  return { burst, trophy: showTrophy, stop, canvas }
}

/* Relic Raiders effects: dust, sparks, shake and squash. Only for the eyes: nothing here changes a rule or a clock.
 * Particles come from one fixed pool on a canvas over the game, which only draws while something is alive. */
(function () {
  'use strict';
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  var COLORS = { gold: ['#fff0a0', '#ffc94a', '#ff9a3c'], dust: ['#d8c9a6', '#9a855c', '#6f5d3c'], red: ['#ff6b5e', '#d9432f', '#6f5d3c'] };
  var POOL = [], canvas = null, ctx = null, running = 0, last = 0;
  for (var i = 0; i < 180; i++) POOL.push({ life: 0 });

  function calm() { return !!(still && still.matches); }
  function setUp() {
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'rr-fx';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(canvas);
      ctx = canvas.getContext('2d');
    }
    var dpr = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(window.innerWidth * dpr), h = Math.round(window.innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000), alive = 0;
    last = now;
    ctx.clearRect(0, 0, window.innerWidth + 2, window.innerHeight + 2); // rounding can leave a last column
    POOL.forEach(function (p) {
      if (p.life <= 0) return;
      p.life -= dt;
      if (p.life <= 0) return;
      alive++;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.globalAlpha = Math.min(1, p.life / p.span * 1.6);
      if (p.spark) { // a streak along the way it flies
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = p.color; ctx.lineWidth = p.size; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); ctx.stroke();
      } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.8 - p.life / p.span), 0, 6.3); ctx.fill();
      }
    });
    running = alive ? requestAnimationFrame(frame) : 0;
  }
  function emit(x, y, spark, color, count, speed) {
    var made = 0;
    POOL.some(function (p) {
      if (p.life > 0) return false;
      var a = spark ? Math.random() * 6.3 : Math.PI + Math.random() * Math.PI, v = speed * (0.35 + Math.random() * 0.65);
      p.x = x; p.y = y; p.spark = spark;
      p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v * (spark ? 1 : 0.45) - (spark ? speed * 0.25 : 0);
      p.gravity = spark ? 520 : 60;
      p.size = spark ? 2 + Math.random() * 2 : 2.5 + Math.random() * 3.5;
      p.span = p.life = spark ? 0.5 + Math.random() * 0.5 : 0.35 + Math.random() * 0.35;
      p.color = COLORS[color][made % 3];
      return ++made >= count;
    });
  }
  function start() { if (!running) { last = performance.now(); running = requestAnimationFrame(frame); } }
  /** Sparks from the middle of an element, or a dust puff along its foot. */
  function burst(el, kind) {
    if (!el || calm()) return;
    var r = el.getBoundingClientRect();
    if (!r.width) return;
    setUp();
    if (kind === 'gold') emit(r.left + r.width / 2, r.top + r.height / 2, true, 'gold', 36, 320);
    else [0.15, 0.5, 0.85].forEach(function (f) { emit(r.left + r.width * f, r.bottom - 4, false, kind || 'dust', 6, 90); });
    start();
  }
  /** Runs a one-off CSS animation again, even on an element that just had it. */
  function play(el, cls) {
    if (!el || calm()) return;
    el.classList.remove(cls);
    void el.getBoundingClientRect();
    el.classList.add(cls);
    el.addEventListener('animationend', function done(e) {
      if (e.target !== el) return;
      el.classList.remove(cls);
      el.removeEventListener('animationend', done);
    });
  }

  window.RelicFx = {
    burst: burst,
    pop: function (el) { play(el, 'fx-pop'); },           // squash and stretch
    jolt: function (el) { play(el, 'fx-jolt'); },         // a heavy hit from above: a short hold, then down and back
    shake: function (el) { play(el, 'fx-shake'); },       // a "no": side to side
  };
})();

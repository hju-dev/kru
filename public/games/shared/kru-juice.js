/* Particles and jolts for the games with their own artwork (Henry's three-pass art plan, Dec 30): a small pool on one
 * canvas that only draws while something is alive. Pictures only, no game state. Does nothing with Reduce Motion. */
(function () {
  'use strict';
  var calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var canvas, ctx, POOL = [], running = 0, last = 0;
  var KINDS = {
    dust: { n: 7, up: 40, spread: 60, g: 50, life: 0.5, size: 4, colors: ['#e9e4da', '#b9b4ab'] },
    snow: { n: 8, up: 70, spread: 80, g: 160, life: 0.6, size: 3.5, colors: ['#ffffff', '#cfeeff'] },
    fire: { n: 8, up: 50, spread: 50, g: -90, life: 0.45, size: 4.5, colors: ['#ffd23f', '#ff8a1f', '#ff4d3d'], glow: true },
    ice: { n: 8, up: 50, spread: 50, g: -60, life: 0.5, size: 4, colors: ['#ffffff', '#9be4ff', '#3aa0ff'], glow: true },
    trail: { n: 2, up: 10, spread: 30, g: 40, life: 0.35, size: 4, colors: ['#fff6c2', '#ffd23f', '#ff8ad8'], glow: true },
    heal: { n: 16, up: 90, spread: 40, g: -40, life: 0.8, size: 3.5, colors: ['#b9ffcf', '#5fd38d', '#ffffff'], glow: true },
    splash: { n: 20, up: 190, spread: 110, g: 560, life: 0.7, size: 3.5, colors: ['#ffffff', '#bfefff', '#4cc9f0'] },
    smoke: { n: 14, up: 60, spread: 90, g: -40, life: 0.9, size: 6, colors: ['#8d8a94', '#5f5c66'] },
    spark: { n: 22, up: 220, spread: 220, g: 600, life: 0.7, size: 3, colors: ['#fff3b0', '#ffd23f', '#ff8a1f'], glow: true },
    confetti: { n: 60, up: 330, spread: 340, g: 420, life: 1.5, size: 6, colors: ['#ff6b6b', '#4cc9f0', '#7ce07c', '#ffd23f', '#f6f3ec'] },
  };
  function setup() {
    canvas = document.createElement('canvas');
    canvas.className = 'kj-fx';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:60;pointer-events:none';
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    for (var i = 0; i < 160; i++) POOL.push({ life: 0 });
  }
  function burst(kind, x, y) {
    var k = KINDS[kind], made = 0;
    if (calm || !k) return;
    if (!canvas) setup();
    var dpr = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(window.innerWidth * dpr), h = Math.round(window.innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    POOL.some(function (p) {
      if (p.life > 0) return false;
      p.k = kind; p.x = x + (Math.random() - 0.5) * 12; p.y = y + (Math.random() - 0.5) * 8;
      p.vx = (Math.random() - 0.5) * k.spread * 2; p.vy = -Math.random() * k.up - k.up * 0.2; p.g = k.g;
      p.life = p.full = k.life * (0.6 + Math.random() * 0.6); p.size = k.size * (0.6 + Math.random() * 0.7);
      p.spin = Math.random() * 6.3; p.color = k.colors[made % k.colors.length];
      return ++made >= k.n;
    });
    if (!running) { last = performance.now(); running = requestAnimationFrame(frame); }
  }
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000), alive = 0;
    last = now;
    ctx.clearRect(0, 0, window.innerWidth + 2, window.innerHeight + 2);
    POOL.forEach(function (p) {
      if (p.life <= 0) return;
      p.life -= dt;
      if (p.life <= 0) return;
      alive++;
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.spin += dt * 9;
      var k = KINDS[p.k], age = p.life / p.full, soft = p.k === 'smoke' || p.k === 'dust';
      ctx.globalCompositeOperation = k.glow ? 'lighter' : 'source-over';
      ctx.globalAlpha = soft ? 0.6 * age : Math.min(1, p.life * 2.5);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      if (p.k === 'confetti') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.spin); ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2 + Math.abs(Math.sin(p.spin)) * 2); ctx.restore(); }
      else { ctx.arc(p.x, p.y, soft ? p.size * (2.2 - age) : p.size * (0.4 + age * 0.6), 0, 6.3); ctx.fill(); }
    });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    running = alive ? requestAnimationFrame(frame) : 0;
  }
  /** A short directional jolt; the flat frames at the start of kj-shake (in the game's CSS) are the hit-stop. */
  function jolt(el) {
    if (calm || !el) return;
    el.classList.remove('kj-shake');
    void el.offsetWidth;
    el.classList.add('kj-shake');
    setTimeout(function () { el.classList.remove('kj-shake'); }, 400);
  }
  window.KruJuice = { burst: burst, jolt: jolt, calm: calm };
})();

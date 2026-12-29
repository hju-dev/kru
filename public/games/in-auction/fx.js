/* InAuction effects (pass 3 of Henry's art plan): coins, confetti, dust, a jolt at the hammer and counting gold.
 * It only watches what the game has drawn (MutationObserver); it never calls a rule, a timer or the saved state.
 * Off with Reduce Motion. */
(function () {
  'use strict';
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var $ = function (id) { return document.getElementById(id); };

  // ---------- a small pool of particles on one canvas that only draws while something is alive ----------
  var canvas = document.createElement('canvas'), ctx = canvas.getContext('2d'), POOL = [], running = 0, last = 0;
  canvas.className = 'aux-fx';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  for (var i = 0; i < 140; i++) POOL.push({ life: 0 });
  function size() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(window.innerWidth * dpr), h = Math.round(window.innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  var KINDS = {
    coin: { n: 26, up: 260, spread: 190, g: 700, life: 1.1, size: 7, colors: ['#ffd23f', '#ffc21f', '#fff3b0'] },
    confetti: { n: 70, up: 330, spread: 360, g: 420, life: 1.6, size: 6, colors: ['#ff6b6b', '#4cc9f0', '#7ce07c', '#ffd23f', '#f6f3ec'] },
    dust: { n: 18, up: 30, spread: 170, g: 60, life: 0.6, size: 7, colors: ['#e6ddcf', '#bda9ae'] },
  };
  function burst(kind, x, y) {
    var k = KINDS[kind], made = 0;
    size();
    POOL.some(function (p) {
      if (p.life > 0) return false;
      p.kind = kind; p.x = x + (Math.random() - 0.5) * (kind === 'dust' ? 100 : 30); p.y = y;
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
      ctx.globalAlpha = Math.min(1, p.life * 2.5) * (p.kind === 'dust' ? 0.55 * p.life / p.full : 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      if (p.kind === 'confetti') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.spin); ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2 + Math.abs(Math.sin(p.spin)) * 2); ctx.restore(); }
      else if (p.kind === 'coin') { ctx.ellipse(p.x, p.y, p.size * Math.max(0.2, Math.abs(Math.cos(p.spin))), p.size, 0, 0, 6.3); ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#8a5a00'; ctx.stroke(); }
      else { ctx.arc(p.x, p.y, p.size * (2 - p.life / p.full), 0, 6.3); ctx.fill(); }
    });
    ctx.globalAlpha = 1;
    running = alive ? requestAnimationFrame(frame) : 0;
  }

  // ---------- helpers ----------
  function play(el, cls, ms) {
    if (!el) return;
    el.classList.remove(cls);
    void el.getBoundingClientRect();
    el.classList.add(cls);
    setTimeout(function () { el.classList.remove(cls); }, ms || 700);
  }
  function mid(el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, bottom: r.bottom }; }
  function watch(id, fn) { var el = $(id); if (el) new MutationObserver(function () { fn(el); }).observe(el, { childList: true }); }
  function man() { return document.querySelector('.aus-man'); }

  // a new item lands on the pedestal: dust
  watch('itemArt', function (el) {
    if (!el.firstChild) return;
    setTimeout(function () { var at = mid(el); if (at.bottom) burst('dust', at.x, at.bottom - 8); }, 400);
  });

  // the price went up: coins jump from the price tag and the auctioneer hops
  var price = 0;
  watch('price', function (el) {
    var b = el.querySelector('b'), now = b ? Number(b.textContent.replace(/,/g, '')) : 0;
    if (now && price && now > price && el.querySelector('.kteam')) { var at = mid(el); burst('coin', at.x, at.y); play(man(), 'cheer'); }
    if (b) price = now; else if (!el.firstChild) price = 0;
  });

  // the hammer: gavel, jolt and confetti once; a profit rains coins when the value has counted up
  var hammered = false, paid = false;
  watch('sold', function (el) {
    if (!el.firstChild) { hammered = paid = false; return; }
    var stamp = el.querySelector('.stamp');
    if (!hammered && stamp) {
      hammered = true;
      play(man(), 'bang');
      if (stamp.textContent.indexOf('SOLD') === 0) setTimeout(function () {
        if (el.hidden) return;
        play(el.querySelector('.au-mid'), 'aux-shake', 400);
        var at = mid(stamp);
        burst('confetti', at.x, at.y);
      }, 380);
    }
    var net = el.querySelector('.au-net.up');
    if (net && !paid) { paid = true; setTimeout(function () { if (!el.hidden) burst('coin', window.innerWidth / 2, window.innerHeight * 0.66); }, 1050); }
  });

  // gold counts to its new amount (the game's own number is the truth; the next redraw writes it again anyway)
  var shown = {};
  watch('teams', function (el) {
    Array.prototype.forEach.call(el.querySelectorAll('.au-team'), function (card) {
      var key = card.dataset.team, b = card.querySelector('b'), to = Number(b.textContent.replace(/,/g, '')), from = shown[key];
      shown[key] = to;
      if (from === undefined || from === to) return;
      var start = performance.now();
      play(b, 'aux-pop', 500);
      (function step(now) {
        if (!b.isConnected) return;
        var t = Math.max(0, Math.min(1, ((now || start) - start) / 600));
        b.textContent = String(Math.round(from + (to - from) * t)).replace(/\B(?=(\d{3})+$)/g, ',');
        if (t < 1) requestAnimationFrame(step);
      })();
    });
  });
})();

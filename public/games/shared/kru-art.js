/* Kru art layer (Dec 29 pilot): a three-layer scene behind the game, and feedback when points change.
 * Only for the eyes: it never touches a game's rules, clock or saved state. A page opts in with <body data-scene="…">.
 * Every color in the scene is mixed from the game's own theme: --bg, --panel, --line, --gold and --fg. */
(function () {
  'use strict';
  var body = document.body, kind = body.getAttribute('data-scene');
  if (!kind) return;
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  function calm() { return !!(still && still.matches); }
  function mix(a, p, b) { return 'style="fill:color-mix(in srgb, var(--' + a + ') ' + p + '%, var(--' + b + '))"'; }
  function times(n, fn) { var out = ''; for (var i = 0; i < n; i++) out += fn(i); return out; }
  function rect(x, y, w, h, fill, more) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" ' + fill + (more || '') + '/>'; }
  function circle(x, y, r, fill, more) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" ' + fill + (more || '') + '/>'; }
  function path(d, fill, more) { return '<path d="' + d + '" ' + fill + (more || '') + '/>'; }

  // ---------- far: sky specks and two soft lights ----------
  function sky() {
    return '<defs><radialGradient id="ka-light"><stop offset="0" style="stop-color:var(--gold);stop-opacity:.22"/><stop offset="1" style="stop-color:var(--gold);stop-opacity:0"/></radialGradient></defs>' +
      circle(110, 70, 150, 'fill="url(#ka-light)"') + circle(700, 40, 190, 'fill="url(#ka-light)"') +
      times(44, function (i) {
        return circle((i * 131 + 17) % 812, (i * 67 + 9) % 230, i % 7 ? 1 : 2, mix('fg', 55, 'bg'), i % 5 ? ' opacity=".35"' : ' class="ka-twinkle"');
      });
  }

  // ---------- things that stand in front: outline, three tones, a few details, a contact shadow ----------
  var INK = 'style="stroke:color-mix(in srgb, #000 70%, var(--bg));stroke-width:3;stroke-linejoin:round;';
  function inked(a, p, b) { return INK + 'fill:color-mix(in srgb, var(--' + a + ') ' + p + '%, ' + b + ')"'; }
  function contact(x, y, rx) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="6" fill="#000" opacity=".35"/>'; }
  var draw = { mix: mix, times: times, rect: rect, circle: circle, path: path, inked: inked, contact: contact };

  function layer(name, inner) {
    return '<svg class="ka-layer ka-' + name + '" viewBox="0 0 812 375" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' + inner + '</svg>';
  }
  var place = window.KaPlace;
  if (!place) return;
  var scene = document.createElement('div');
  scene.className = 'ka-scene';
  scene.setAttribute('aria-hidden', 'true');
  scene.innerHTML = layer('far', sky()) + layer('mid', place.mid(draw)) + layer('near', place.near(draw));
  body.insertBefore(scene, body.firstChild);
  body.classList.add('kart');
  if (place.hero) body.style.setProperty('--ka-hero', 'url("data:image/svg+xml,' + encodeURIComponent(place.hero) + '")');

  // ---------- points: sparks up, a jolt down, and the changed number pops ----------
  var at = null;
  document.addEventListener('pointerdown', function (e) { at = { x: e.clientX, y: e.clientY }; }, true);
  var canvas = null, ctx = null, running = 0, last = 0, POOL = [];
  for (var i = 0; i < 90; i++) POOL.push({ life: 0 });
  function setUp() {
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'ka-fx';
      canvas.setAttribute('aria-hidden', 'true');
      body.appendChild(canvas);
      ctx = canvas.getContext('2d');
    }
    var dpr = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(window.innerWidth * dpr), h = Math.round(window.innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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
      p.vy += 520 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, p.life * 2);
      ctx.strokeStyle = p.color; ctx.lineWidth = p.size; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); ctx.stroke();
    });
    running = alive ? requestAnimationFrame(frame) : 0;
  }
  function burst(x, y, colors) {
    setUp();
    var made = 0;
    POOL.some(function (p) {
      if (p.life > 0) return false;
      var a = Math.random() * 6.3, v = 110 + Math.random() * 220;
      p.x = x; p.y = y; p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v - 90;
      p.life = 0.4 + Math.random() * 0.5; p.size = 2 + Math.random() * 2.5; p.color = colors[made % colors.length];
      return ++made >= 26;
    });
    if (!running) { last = performance.now(); running = requestAnimationFrame(frame); }
  }
  function play(el, cls) {
    if (!el) return;
    el.classList.remove(cls);
    void el.getBoundingClientRect();
    el.classList.add(cls);
    setTimeout(function () { el.classList.remove(cls); }, 600);
  }
  var SCORES = '.pts, .tile .tp';
  function read() { return Array.prototype.map.call(document.querySelectorAll(SCORES), function (e) { return e.textContent; }); }
  function scored(delta, before) {
    if (at) burst(at.x, at.y, delta > 0 ? ['#fff0a0', '#ffc94a', '#ffffff'] : ['#ff6b5e', '#d9432f']);
    if (delta < 0) play(document.querySelector('.game'), 'ka-shake');
    Array.prototype.forEach.call(document.querySelectorAll(SCORES), function (e, n) {
      if (before[n] !== undefined && before[n] !== e.textContent) play(e, 'ka-pop');
    });
  }
  if (window.Kru && window.Kru.score) {
    var send = window.Kru.score;
    window.Kru.score = function (teamId, delta) {
      var before = calm() ? null : read();
      var out = send.apply(this, arguments);
      // after the game has redrawn its numbers
      if (before && delta) requestAnimationFrame(function () { scored(delta, before); });
      return out;
    };
  }
})();

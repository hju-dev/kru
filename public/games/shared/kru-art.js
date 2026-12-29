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
  function trophy(x, y) {
    var handle = 'M-26 -30 C-52 -32 -46 4 -18 6 M26 -30 C52 -32 46 4 18 6';
    return '<g transform="translate(' + x + ' ' + y + ')">' + contact(0, 62, 36) +
      '<path d="' + handle + '" fill="none" stroke="#000" stroke-width="10" opacity=".5"/><path d="' + handle + '" fill="none" style="stroke:var(--gold);stroke-width:5"/>' +
      path('M-30 -40 H30 C30 -6 18 16 0 18 C-18 16 -30 -6 -30 -40 Z', inked('gold', 100, '#000')) +
      path('M-24 -36 H-6 C-10 -16 -8 0 -2 12 C-16 6 -24 -14 -24 -36 Z', 'style="fill:color-mix(in srgb, var(--gold) 55%, #fff)"') +
      path('M14 -36 H24 C24 -12 16 6 4 14 C14 -2 16 -18 14 -36 Z', 'style="fill:color-mix(in srgb, var(--gold) 65%, #000)"') +
      path('M0 -28 l4 8 9 1 -7 6 2 9 -8 -5 -8 5 2 -9 -7 -6 9 -1 Z', inked('gold', 45, '#fff')) +
      path('M-7 18 H7 L10 38 H-10 Z', inked('gold', 80, '#000')) + path('M-24 38 H24 L28 60 H-28 Z', inked('line', 90, '#000')) +
      path('M-14 45 H14 V53 H-14 Z', inked('gold', 75, '#fff')) + '</g>';
  }
  function ball(x, y) {
    return '<g transform="translate(' + x + ' ' + y + ')">' + contact(0, 24, 24) + circle(0, 0, 23, inked('fg', 92, '#000')) +
      path('M6 -20 A23 23 0 0 1 -12 19 C8 22 24 4 6 -20 Z', 'style="fill:#000;opacity:.22"') +
      path('M0 -9 L9 -2 L5 9 L-5 9 L-9 -2 Z', 'style="fill:#1a1822"') +
      path('M0 -9 V-22 M9 -2 L21 -8 M5 9 L13 19 M-5 9 L-13 19 M-9 -2 L-21 -8', 'fill="none" style="stroke:#1a1822;stroke-width:2"') +
      circle(-9, -12, 4, 'fill="#fff" opacity=".9"') + '</g>';
  }

  // ---------- middle and near: one place per kind of game ----------
  var PLACES = {
    stadium: {
      mid: function () {
        var lamps = [70, 742].map(function (x) {
          return rect(x - 3, 70, 6, 250, mix('line', 70, 'bg')) + rect(x - 28, 48, 56, 30, mix('line', 85, 'bg'), ' rx="6"') +
            times(8, function (i) { return circle(x - 18 + (i % 4) * 12, 57 + Math.floor(i / 4) * 12, 4, mix('gold', 60, 'fg')); }) +
            circle(x, 63, 70, 'fill="url(#ka-light)"');
        }).join('');
        var stands = times(4, function (row) {
          var y = 262 + row * 17;
          return rect(0, y, 812, 17, mix(row % 2 ? 'panel' : 'line', 45, 'bg')) +
            times(48, function (i) { // a fan: shoulders, head, and a light on the top left
              var x = i * 17 + (row % 2) * 8 + 4, shirt = (i * 7 + row) % 9 ? 'line' : 'gold';
              return path('M' + (x - 7) + ' ' + (y + 17) + ' q0 -10 7 -10 q7 0 7 10 Z', mix(shirt, 62, 'bg')) +
                circle(x, y + 3, 4.2, mix(shirt, 75, 'bg')) + circle(x - 1.4, y + 1.6, 1.4, mix('fg', 35, 'line'));
            });
        });
        return stands + lamps;
      },
      near: function () {
        return rect(0, 330, 812, 45, mix('panel', 80, 'bg')) + times(12, function (i) { return path('M' + (i * 72) + ' 330 h36 l-14 45 h-36 Z', mix('line', 35, 'panel')); }) +
          rect(0, 329, 812, 3, mix('fg', 40, 'bg')) + path('M336 375 Q406 332 476 375', 'fill="none" style="stroke:color-mix(in srgb, var(--fg) 30%, var(--bg));stroke-width:3"') + trophy(716, 288) + ball(658, 340);
      },
    },
    blocks: {
      mid: function () {
        var hills = path('M0 300 Q110 214 232 292 T470 280 T690 262 T812 286 V375 H0 Z', mix('panel', 55, 'bg'));
        var letters = [['A', 40, 262, -9], ['Q', 104, 280, 7], ['M', 712, 246, 8], ['Z', 770, 272, -7], ['K', 650, 280, -4]].map(function (b) {
          return '<g transform="translate(' + b[1] + ' ' + b[2] + ') rotate(' + b[3] + ')">' +
            rect(-24, -24, 48, 48, mix('line', 75, 'bg'), ' rx="8"') + rect(-24, -24, 48, 8, mix('fg', 22, 'line'), ' rx="4"') +
            rect(-24, 16, 48, 8, mix('bg', 45, 'line'), ' rx="4"') +
            '<text y="11" text-anchor="middle" font-size="30" font-weight="800" ' + mix('gold', 55, 'line') + '>' + b[0] + '</text></g>';
        }).join('');
        return hills + letters;
      },
      near: function () {
        return path('M0 340 Q150 312 300 338 T600 334 T812 330 V375 H0 Z', mix('panel', 90, 'bg')) +
          times(30, function (i) { var x = (i * 29 + 6) % 812, y = 348 + (i * 11) % 24; return path('M' + x + ' ' + y + ' l3 -11 l3 11 l4 -8 l1 8 Z', mix('line', 80, 'gold')); });
      },
    },
  };

  function layer(name, inner) {
    return '<svg class="ka-layer ka-' + name + '" viewBox="0 0 812 375" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' + inner + '</svg>';
  }
  var place = PLACES[kind] || PLACES.blocks;
  var scene = document.createElement('div');
  scene.className = 'ka-scene';
  scene.setAttribute('aria-hidden', 'true');
  scene.innerHTML = layer('far', sky()) + layer('mid', place.mid()) + layer('near', place.near());
  body.insertBefore(scene, body.firstChild);
  body.classList.add('kart');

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

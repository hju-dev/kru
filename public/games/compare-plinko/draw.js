/* Compare Plinko: what the class sees (PlinkoDraw). The game screen and the projector window both use it, and it only
   ever gets KruPlinko.publicView(), so the answer can't be on screen before Reveal.
     PlinkoDraw.render(scoresEl, stageEl, view, { spin, drop, onSpun, onLanded, onPeg })  spin / drop = animate the wheel / ball
     PlinkoDraw.tick(stageEl, now)  updates the countdown;  PlinkoDraw.stop()  cancels every animation */
(function () {
  'use strict';
  var COLORS = ['#FFB703', '#FF6B6B', '#2EC4B6', '#A7D129', '#9B7BFF', '#4CC9F0', '#FF9EC7', '#FFB27A', '#7CE0B3', '#E8D38C'];
  var TEAM = ['#4CC9F0', '#FF9EC7'];
  var raf = 0, timers = [], lastSig = null, cueFor = null;
  var CUE_SECONDS = 2;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function calm() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function later(ms, fn) { timers.push(setTimeout(fn, ms)); }
  function stop() {
    cancelAnimationFrame(raf);
    timers.forEach(clearTimeout);
    timers = [];
    lastSig = null;
  }
  function badge(t, i) { return '<i class="kteam" style="--kt:' + TEAM[i] + '">' + esc(t.no) + '</i>'; }

  function scoresHtml(view, before) {
    return view.teams.map(function (t, i) {
      return '<button type="button" class="pk-score' + (t.active && view.phase !== 'over' ? ' on' : '') + '" data-team="' + i + '" style="--tc:' + TEAM[i] + '" aria-label="' + esc(t.name) + ', ' + (before ? before[i] : t.score) + ' points">' +
        badge(t, i) + '<b>' + (before ? before[i] : t.score) + '</b>' + (t.double && !before ? '<span class="pk-x2">×2</span>' : '') + '</button>';
    }).join('');
  }

  // ---------- the wheel ----------
  function wheelSvg(names) {
    var n = names.length, R = 200, out = '<svg class="pk-wheel" viewBox="-210 -224 420 440" role="img" aria-label="Spinning wheel"><g class="pk-spin">';
    var size = n <= 8 ? 34 : n <= 14 ? 28 : n <= 20 ? 23 : 18;
    names.forEach(function (name, i) {
      var a0 = (i / n) * 2 * Math.PI - Math.PI / 2, a1 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2, mid = ((i + 0.5) / n) * 360 - 90;
      var p = function (a) { return (R * Math.cos(a)).toFixed(1) + ' ' + (R * Math.sin(a)).toFixed(1); };
      out += n === 1 ? '<circle r="' + R + '" fill="' + COLORS[0] + '"/>' :
        '<path d="M0 0L' + p(a0) + 'A' + R + ' ' + R + ' 0 ' + (a1 - a0 > Math.PI ? 1 : 0) + ' 1 ' + p(a1) + 'Z" fill="' + COLORS[i % COLORS.length] + '" stroke="#17151f" stroke-width="2"/>';
      out += '<text transform="rotate(' + mid.toFixed(2) + ')" x="' + (R - 14) + '" y="' + size / 3 + '" text-anchor="end" font-size="' + size + '">' + esc(name.length > 12 ? name.slice(0, 11) + '…' : name) + '</text>';
    });
    return out + '</g><path class="pk-pointer" d="M-18 -224H18L0 -184Z"/><circle r="26" class="pk-hub"/></svg>';
  }
  function spinWheel(stage, view, o) {
    var g = stage.querySelector('.pk-spin'), n = view.wheel.names.length;
    var angle = -((view.wheel.index + 0.5) / n) * 360;
    var secs = calm() ? 0 : 2.6;
    var done = function () {
      var name = stage.querySelector('.pk-picked');
      if (name) name.classList.add('show');
      later(calm() ? 500 : 1100, function () { if (o.onSpun) o.onSpun(); });
    };
    if (!secs) { g.style.transform = 'rotate(' + angle + 'deg)'; done(); return; }
    g.style.transform = 'rotate(0deg)';
    g.getBoundingClientRect(); // so the browser starts from 0
    g.style.transition = 'transform ' + secs + 's cubic-bezier(0.12, 0.7, 0.1, 1)';
    g.style.transform = 'rotate(' + (360 * 5 + angle) + 'deg)';
    for (var i = 1; i < 16; i++) later(secs * 1000 * Math.pow(i / 16, 2.2), o.onPeg || function () {});
    later(secs * 1000, done);
  }

  // ---------- the Plinko board ----------
  var SLOTS = 11, SW = 140, MID = SLOTS / 2 * SW, HALF = SW / 2; // slot width, board centre, one bounce sideways
  var TOP = 34, GAP = 30, BALL = 14, ROWS = 10, FLOOR = 332, LAND = 346; // the ball rests on the slot's top edge, clear of its number
  function rowY(i) { return TOP + i * GAP; }
  function slotText(s) {
    if (s.kind === 'double') return { big: '×2', small: 'next' };
    if (s.kind === 'steal') return { big: 'STEAL', small: String(s.value) };
    if (s.kind === 'lose') return { big: '−' + s.value, small: 'lose' };
    if (s.kind === 'gift') return { big: 'GIVE', small: String(s.value) };
    if (s.kind === 'swap') return { big: 'SWAP', small: 'scores' };
    if (s.kind === 'again') return { big: 'AGAIN', small: 'drop' };
    return { big: String(s.value), small: '' };
  }
  function boardSvg(view) {
    var h = '<svg class="pk-board" viewBox="0 0 ' + SLOTS * SW + ' ' + (FLOOR + 130) + '" role="img" aria-label="Plinko board">';
    for (var row = 0; row < ROWS; row++) {
      for (var m = -ROWS; m <= ROWS; m++) if (((m - row) % 2 + 2) % 2 === 0) h += '<circle class="pk-peg" cx="' + (MID + HALF * m) + '" cy="' + rowY(row) + '" r="5.5"/>';
    }
    view.slots.forEach(function (s, i) {
      var x = i * SW, t = slotText(s), cls = s.kind === 'points' ? (s.points >= 100 ? 'top' : s.points >= 50 ? 'high' : s.points ? 'low' : 'zero') : s.kind;
      h += '<g class="pk-slot ' + cls + '" data-slot="' + i + '"><rect x="' + (x + 5) + '" y="' + FLOOR + '" width="' + (SW - 10) + '" height="126" rx="14"/>' +
        '<text x="' + (x + HALF) + '" y="' + (FLOOR + (t.small ? 68 : 84)) + '" text-anchor="middle" class="' + (t.big.length > 4 ? 'longer' : t.big.length > 3 ? 'long' : '') + '">' + t.big + '</text>' +
        (t.small ? '<text x="' + (x + HALF) + '" y="' + (FLOOR + 110) + '" text-anchor="middle" class="sm">' + t.small + '</text>' : '') + '</g>';
    });
    return h + '<circle class="pk-ball" cx="' + MID + '" cy="12" r="' + BALL + '"/></svg>';
  }
  function resultText(view) {
    var d = view.drop, kind = view.slots[d.slot].kind;
    if (kind === 'double') return 'Double! The next drop is ×2.';
    if (kind === 'again') return 'Drop again! One more ball.';
    if (kind === 'swap') return d.gain ? 'Swap! The teams trade scores.' : 'Swap! The scores are equal.';
    if (kind === 'steal') return d.gain ? 'Steal! +' + d.gain + ' from the other team.' : 'Steal! Nothing to take.';
    if (kind === 'lose') return d.gain ? 'Trap! You lose ' + -d.gain + '.' : 'Trap! Nothing to lose.';
    if (kind === 'gift') return d.gain ? 'Trap! You give ' + -d.gain + ' away.' : 'Trap! Nothing to give.';
    return d.gain ? '+' + d.gain + ' points!' : 'No points this time.';
  }
  function dropBall(stage, view, o, land) {
    var ball = stage.querySelector('.pk-ball'), d = view.drop;
    var x = MID, points = [{ x: MID, y: 12 }];
    d.steps.forEach(function (s, i) { points.push({ x: x, y: rowY(i) - BALL - 4 }); x += HALF * s; });
    points.push({ x: x, y: LAND });
    var finished = false;
    var finish = function () {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(raf);
      ball.setAttribute('cx', points[points.length - 1].x);
      ball.setAttribute('cy', points[points.length - 1].y);
      land(true);
    };
    if (calm()) return finish();
    var SEG = 300, total = SEG * (points.length - 1), start = null, hit = 0;
    var frame = function (now) {
      if (start === null) start = now;
      var at = Math.min(now - start, total), i = Math.min(points.length - 2, Math.floor(at / SEG)), t = at / SEG - i;
      var a = points[i], b = points[i + 1];
      ball.setAttribute('cx', a.x + (b.x - a.x) * t);
      ball.setAttribute('cy', a.y + (b.y - a.y) * t * t - (i ? 22 * 4 * t * (1 - t) : 0));
      if (i > hit) { hit = i; if (o.onPeg) o.onPeg(); }
      if (at >= total) return finish();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    later(total + 400, finish); // a hidden window gets no animation frames
  }

  // ---------- screens ----------
  var CUE = { more: { arrow: '▲', word: 'MORE', hint: 'more + the adjective' }, less: { arrow: '▼', word: 'LESS', hint: 'less + the adjective' } };
  function cueHtml(dir) { return '<div class="pk-cue ' + dir + '" role="status"><i>' + CUE[dir].arrow + '</i><b>' + CUE[dir].word + '</b><small>' + CUE[dir].hint + '</small></div>'; }
  function cardsHtml(view) {
    var tag = view.card.dir ? '<em class="pk-dir ' + view.card.dir + '">' + CUE[view.card.dir].arrow + ' ' + CUE[view.card.dir].word + '</em>' : '';
    var card = function (cls, label, text) { return '<div class="pk-card ' + cls + '"><small>' + label + '</small><span class="' + (text.length > 10 ? 'long' : '') + '">' + esc(text) + '</span>' + (cls === 'adj' ? tag : '') + '</div>'; };
    return '<div class="pk-cards">' + card('subj', 'Subject', view.card.subjects[0]) + card('adj', 'Adjective', view.card.word) + card('subj', 'Subject', view.card.subjects[1]) + '</div>';
  }
  var GRADE = ['0 · Not yet', '1 · Almost!', '2 · Correct!'];
  function stageHtml(view, o) {
    if (view.phase === 'setup') return '<div class="pk-big"><h1>Compare <b>Plinko</b></h1><p>Get ready to compare two things.</p></div>';
    if (view.phase === 'over') {
      var names = view.winners.map(function (i) { return view.teams[i].name; }).join(' and ');
      return '<div class="pk-big"><p>' + (view.winners.length > 1 ? 'It is a tie!' : 'The winner is') + '</p><h1>' + esc(names) + '</h1><p class="pk-final">' +
        view.teams.map(function (t, i) { return badge(t, i) + ' <b>' + t.score + '</b>'; }).join('&emsp;') + '</p></div>';
    }
    var active = view.teams[0].active ? 0 : 1;
    if (view.phase === 'ready') return '<div class="pk-big">' + badge(view.teams[active], active) + '<h1>' + esc(view.teams[active].name) + '</h1><p>Your turn. Who will speak?</p>' + (view.level > 1 ? '<p class="pk-level">New board: points ×' + view.level + '</p>' : '') + '</div>';
    if (o.spin) return '<div class="pk-wheelwrap">' + wheelSvg(view.wheel.names) + '<div class="pk-picked" aria-live="polite">' + esc(view.student) + '</div></div>';
    if (view.phase === 'dropped') {
      return '<div class="pk-drop"><div class="pk-droptop">' + esc(view.student) + (view.drop.half ? ' <span class="pk-tag">Half drop</span>' : '') +
        (view.drop.doubled ? ' <span class="pk-tag x2">×2</span>' : '') + ' <b class="pk-result" aria-live="assertive"></b></div>' + boardSvg(view) + '</div>';
    }
    var who = '<div class="pk-who">' + badge(view.teams[active], active) + '<b>' + esc(view.student) + '</b></div>';
    var timer = view.phase === 'graded' ? '<div class="pk-grade g' + view.final + '">' + GRADE[view.final] + '</div>' : '<div class="pk-timer" data-ends="' + (view.ends || 0) + '"></div>';
    var under = '';
    if (view.hint) under = '<div class="pk-hint">Try again! Hint: <b>' + esc(view.hint) + '</b></div>';
    else if (view.answer) under = '<div class="pk-answer"><b>' + esc(view.answer) + '</b> than</div>';
    else if (view.phase === 'speak') under = '<div class="pk-say">Say one sentence with <b>than</b>.</div>';
    return '<div class="pk-top">' + who + timer + '</div>' + cardsHtml(view) + under;
  }

  function render(scores, stage, view, o) {
    o = o || {};
    var sig = JSON.stringify([view, !!o.spin, !!o.drop]);
    if (sig === lastSig) return;
    stop();
    lastSig = sig;
    var dropping = view.phase === 'dropped' && o.drop;
    scores.innerHTML = scoresHtml(view, dropping ? view.drop.before : null);
    stage.className = 'stage ' + view.phase + (o.spin ? ' spinning' : '');
    stage.innerHTML = stageHtml(view, o);
    tick(stage, Date.now());
    // the MORE / LESS cue: once per turn, on top of the cards, then it gets out of the way
    if (view.phase === 'speak' && view.card && view.card.dir && !o.spin && cueFor !== view.turnKey) {
      cueFor = view.turnKey;
      stage.insertAdjacentHTML('beforeend', cueHtml(view.card.dir));
      var cue = stage.querySelector('.pk-cue');
      var away = function () { if (cue.parentNode) cue.parentNode.removeChild(cue); };
      cue.addEventListener('click', away);
      later(CUE_SECONDS * 1000, away);
    }
    if (o.spin) spinWheel(stage, view, o);
    if (view.phase === 'dropped') {
      var land = function (animated) {
        var slot = stage.querySelector('[data-slot="' + view.drop.slot + '"]');
        slot.classList.add('hit');
        stage.querySelector('.pk-result').textContent = resultText(view);
        if (animated) {
          scores.innerHTML = scoresHtml(view, null);
          if (o.onLanded) o.onLanded(view);
        }
      };
      if (dropping) dropBall(stage, view, o, land);
      else {
        var ball = stage.querySelector('.pk-ball');
        ball.setAttribute('cx', view.drop.slot * SW + HALF);
        ball.setAttribute('cy', LAND);
        land(false);
      }
    }
  }

  /** The countdown on the screen; returns the seconds left, or null when no timer is running. */
  function tick(stage, now) {
    var el = stage.querySelector('.pk-timer');
    if (!el) return null;
    var ends = Number(el.dataset.ends);
    if (!ends) { el.textContent = ''; return null; }
    var left = Math.max(0, Math.ceil((ends - now) / 1000));
    el.textContent = left ? String(left) : 'Time!';
    el.classList.toggle('low', left <= 3);
    return left;
  }

  window.PlinkoDraw = { CUE_SECONDS: CUE_SECONDS, render: render, tick: tick, stop: stop, esc: esc };
})();

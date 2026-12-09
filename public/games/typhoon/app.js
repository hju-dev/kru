/* Typhoon (Henry, Dec 2026): a team review quiz on a 5×5 or 6×6 coordinate grid. One question per turn, answered out
 * loud; Reveal, then ✗ or ✓. Right = the team calls a square (C4) and opens it: points, or a storm / wild square.
 * The rules are in logic.js, the numbers in config.json. What is under a closed square lives only in `under`, in memory:
 * never on the page, never in the saved game. */
(function () {
  'use strict';
  var L = window.TyphoonLogic;
  var $ = function (id) { return document.getElementById(id); };
  var COLORS = ['#FFB703', '#FF6B6B', '#2EC4B6', '#9B7BFF', '#4CC9F0', '#A7D129'];
  var NAMES = { easy: 'Easy', regular: 'Regular', hard: 'Hard', impossible: 'Impossible' };
  var TASK = { mc: 'Say A, B, C or D', fill: 'Say the missing word', fix: 'Fix it', referent: 'Who or what is it?', tf: 'True or false?' };
  /** Drawn icons (no emojis): one path set per tile, in the text color unless it has its own. */
  function svg(body, color) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="' + (color || 'currentColor') + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>'; }
  var ICON = {
    typhoon: svg('<path d="M12 12a2 2 0 1 0 .1 0M12 5c6 0 8 5 7 9M12 19c-6 0-8-5-7-9M12 5c-3 0-6 1-8 3M12 19c3 0 6-1 8-3"/>', '#8fd3e8'),
    steal: svg('<path d="M4 8h11M11 4l4 4-4 4M20 16H9M13 12l-4 4 4 4"/><circle cx="19" cy="8" r="2"/>', '#ff9f9f'),
    swap: svg('<path d="M5 9a7 7 0 0 1 12-3l2 2M19 3v5h-5M19 15a7 7 0 0 1-12 3l-2-2M5 21v-5h5"/>', '#c4b0ff'),
    double: svg('<path d="M3 8l8 8M11 8l-8 8M14 9c0-3 6-3 6 0 0 2-3 4-6 7h6"/>', '#ffd166'),
    shield: svg('<path d="M12 3l8 3v5c0 5-3.500 8-8 10-4.500-2-8-5-8-10V6z"/>', '#8fd3e8'),
    bonus: svg('<path d="M8.500 9a3.500 3.500 0 1 1 5 3.200c-1 .600-1.500 1.200-1.500 2.300M12 19v.100"/>', '#ffd166'),
    gift: svg('<path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C9 7 7 3 10 3c1.500 0 2 2 2 4zM12 7c3 0 5-4 2-4-1.500 0-2 2-2 4z"/>', '#a7d129'),
    star: svg('<path d="M12 3l2.700 5.700 6.300.800-4.600 4.300 1.200 6.200-5.600-3.100-5.600 3.100 1.200-6.200L3 9.500l6.300-.800z"/>', '#ffd166'),
    gem: svg('<path d="M6 4h12l4 5-10 11L2 9zM2 9h20M9 4L7.500 9 12 20l4.500-11L15 4"/>', '#8fd3e8'),
  };
  var TITLE = { typhoon: 'Typhoon', steal: 'Steal', swap: 'Swap', double: 'Double', shield: 'Shield', bonus: 'Bonus', gift: 'Gift' };

  window.KruIntroIcons = ICON;
  var CFG = null, BANKS = [], SCHEMA = null, QUESTIONS = [], BYID = {}, INTRO = [];
  var S = null, players = [], under = {};
  var flip = null, flipTimer = 0, peeking = false, hintShown = false, called = null;
  var clock = 0, answerEnd = 0, answerLeft = 0, lastTick = 0, audio = null;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function save() { Kru.saveState(S); }
  function grid() { return CFG.grids[S.grid]; }
  function pts(id) { return S.scores[id] || 0; }
  function ids() { return players.map(function (t) { return t.id; }); }
  function team(id) { return players.filter(function (t) { return t.id === id; })[0]; }
  function color(id) { var i = ids().indexOf(id); return COLORS[(i < 0 ? 0 : i) % COLORS.length]; }
  /** The team that has the turn, and the team answering (the next one when a miss was passed on). */
  function picker() { return players[(S.turn + (S.passed ? 1 : 0)) % players.length]; }
  function opened() { return Object.keys(S.opened).length; }
  function full() { return opened() >= grid().size * grid().size; }
  function question() { return BYID[S.step === 'bonus' ? S.bonusQ : S.q]; }
  function hash(text) { var h = 0; for (var i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i)) | 0; return h; }

  // ---------- sound (after a tap) ----------
  function unlockAudio() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) {}
  }
  function tone(freqs, gap, dur, vol) {
    if (!audio) return;
    try {
      freqs.forEach(function (f, i) {
        var t = audio.currentTime + i * (gap || 0.12), o = audio.createOscillator(), g = audio.createGain();
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.3, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.2));
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + (dur || 0.2) + 0.05);
      });
    } catch (e) {}
  }

  // ---------- scores ----------
  /** Sets new scores and tells Kru what changed. */
  function setScores(next, why) {
    ids().forEach(function (id) { var d = (next[id] || 0) - pts(id); if (d) Kru.score(id, d, why); });
    S.scores = next;
  }

  // ---------- the turn ----------
  function startGame() {
    unlockAudio();
    if (L.shortfall(QUESTIONS, S.tiersOff, grid())) return;
    S.started = true; S.gameLeft = S.minutes * 60; lastTick = Date.now();
    under = L.layout(grid(), S.opened, Math.random);
    nextQuestion();
  }
  function nextQuestion() {
    S.shown = false; S.pending = null; S.bonusQ = null; hintShown = false; called = null;
    if (full() || S.timeUp) return finish();
    var q = L.turnsLeft(QUESTIONS, S.used, S.tiersOff, grid(), S.opened) ? L.pick(QUESTIONS, S.used, S.tiersOff, CFG.rotateTypes, S.rot, Math.random) : null;
    if (!q) { S.q = null; S.step = 'dry'; save(); render(); return; }
    S.q = q.id; S.used.push(q.id); S.rot++; S.step = 'question';
    startAnswerClock(); save(); render();
  }
  function endTurn() {
    S.turn = (S.turn + 1) % players.length; S.passed = false;
    nextQuestion();
  }
  function reveal() {
    S.shown = true; answerEnd = 0; answerLeft = 0; save(); render();
    tone([659, 880], 0.08, 0.18, 0.25);
  }
  function judge(ok) {
    unlockAudio();
    S.history = L.remember(S.history, S);
    answerEnd = 0;
    if (S.step === 'bonus') {
      var me = picker().id;
      setScores(L.bonus(S.scores, me, ok, CFG.effects), 'bonus');
      show({ art: ok ? ICON.star : ICON.bonus, title: ok ? 'BONUS!' : 'NOT THIS TIME', sub: team(me).name + (ok ? ' gets the bonus' : ' keeps its points'), delta: ok ? CFG.effects.bonus.points : 0, mood: ok ? 'good' : 'magic' });
      endTurn();
      return;
    }
    if (ok) { S.step = 'pick'; hintShown = false; tone([523, 659, 784], 0.08, 0.2, 0.3); save(); render(); return; }
    tone([300, 220], 0.12, 0.25, 0.3);
    // pass on miss: the same question goes to the next team once (only while the answer has not been shown)
    if (S.passOnMiss && !S.passed && !S.shown) { S.passed = true; called = null; startAnswerClock(); save(); render(); return; }
    endTurn();
  }
  function pickSquare(c) {
    if (S.step !== 'pick' || S.opened[c] || !under[c]) return;
    unlockAudio();
    var tile = under[c];
    S.opened[c] = tile;
    var me = picker().id;
    tone([392, 523], 0.07, 0.15, 0.3);
    if (tile === 'bonus') {
      // the reserve question; if every switched-on level is used up, any unused one
      var q = L.pick(QUESTIONS, S.used, S.tiersOff, CFG.rotateTypes, S.rot, Math.random) || L.pick(QUESTIONS, S.used, {}, CFG.rotateTypes, S.rot, Math.random);
      if (q) { S.step = 'bonus'; S.bonusQ = q.id; S.used.push(q.id); S.rot++; S.shown = false; save(); flipThen(c, function () { show({ art: ICON.bonus, title: 'BONUS QUESTION', sub: team(me).name + ': +' + CFG.effects.bonus.points + ' if you get it', mood: 'magic', then: function () { startAnswerClock(); render(); } }); }); return; }
    }
    if (L.targets(tile, S.scores, ids(), me).length) { S.step = 'target'; S.pending = { c: c, tile: tile }; save(); flipThen(c, render); return; }
    resolve(c, tile, null);
  }
  function resolve(c, tile, target) {
    var me = picker().id;
    var out = L.apply(tile, { scores: S.scores, shields: S.shields, order: ids() }, me, target, CFG.effects, S.typhoon);
    S.shields = out.shields;
    setScores(out.scores, tile);
    var banner = bannerFor(out.result, team(me), target && team(target));
    // the next turn is saved straight away (a reload never loses it); the square and the banner play over it
    endTurn();
    flipThen(c, function () { show(banner); });
  }
  function show(o) {
    if (!o) return;
    if (!o.delta) delete o.delta;
    KruFx.show(o);
  }
  function bannerFor(r, me, other) {
    var n = me.name;
    if (r.kind === 'points') return { art: r.amount >= 100 ? ICON.gem : ICON.star, title: '+' + r.amount, sub: n, mood: r.amount >= 50 ? 'magic' : 'good', sound: r.amount >= 100 ? 'fanfare' : 'good' };
    if (r.blocked) return { art: ICON.shield, title: 'BLOCKED!', sub: (r.kind === 'steal' ? other.name : n) + ' used a Shield', mood: 'magic' };
    if (r.kind === 'typhoon') return r.none ? { art: ICON.typhoon, title: 'TYPHOON!', sub: n + ' has nothing to lose', mood: 'magic' } : { art: ICON.typhoon, title: 'TYPHOON!', sub: n + ' is hit', delta: -r.amount, mood: 'boom' };
    if (r.kind === 'steal') return r.none ? { art: ICON.steal, title: 'STEAL', sub: 'Nobody has points to take', mood: 'magic' } : { art: ICON.steal, title: 'STEAL!', sub: n + ' takes ' + r.amount + ' from ' + other.name, mood: 'good' };
    if (r.kind === 'swap') return r.none ? { art: ICON.swap, title: 'NO SWAP', sub: 'The scores stay', mood: 'magic' } : { art: ICON.swap, title: 'SWAP!', sub: n + ' and ' + other.name + ' trade scores', mood: 'magic' };
    if (r.kind === 'double') return r.none ? { art: ICON.double, title: 'DOUBLE', sub: n + ' has no points to double', mood: 'magic' } : { art: ICON.double, title: 'DOUBLE!', sub: n, delta: r.amount, mood: 'good' };
    if (r.kind === 'shield') return r.amount ? { art: ICON.shield, title: 'EXTRA SHIELD', sub: n + ' already has one', delta: r.amount, mood: 'good' } : { art: ICON.shield, title: 'SHIELD!', sub: n + ' is safe from one Typhoon or Steal', mood: 'magic' };
    if (r.kind === 'gift') return r.none ? { art: ICON.gift, title: 'GIFT', sub: 'No gift this time', mood: 'magic' } : { art: ICON.gift, title: 'A GIFT!', sub: n + ' gives ' + r.amount + ' to ' + other.name, mood: 'good' };
    return { art: ICON.bonus, title: 'BONUS', sub: 'No questions are left for it', mood: 'magic' };
  }
  /** Shows the board with the opened square for a moment, then goes on. */
  function flipThen(c, then) {
    clearTimeout(flipTimer);
    flip = c; answerEnd = 0; render();
    flipTimer = setTimeout(function () {
      flip = null;
      if (S.step === 'question') startAnswerClock();
      render();
      if (then) then();
    }, 1100);
  }
  function undo() {
    var back = L.undo(S);
    if (!back) return;
    clearTimeout(flipTimer); flip = null; peeking = false; hintShown = false; called = null; answerEnd = 0; answerLeft = 0;
    var scores = back.scores;
    back.scores = S.scores;
    S = back;
    setScores(scores, 'undo');
    save(); render();
    tone([440, 330], 0.08, 0.15, 0.2);
  }
  function finish() {
    S.step = 'over'; S.q = null; answerEnd = 0; save(); render();
    var go = function () { if (S.step === 'over') KruEnd.show(); };
    setTimeout(function () { KruFx.after(go); }, 1300);
  }

  // ---------- timers ----------
  function startAnswerClock() { answerEnd = S.answerSecs ? Date.now() + S.answerSecs * 1000 : 0; answerLeft = S.answerSecs; }
  function tick() {
    if (!S) return;
    var now = Date.now(), passed = lastTick ? (now - lastTick) / 1000 : 0;
    lastTick = now;
    if (S.started && S.minutes && S.step !== 'over' && !S.timeUp) {
      var before = Math.ceil(S.gameLeft);
      S.gameLeft = Math.max(0, S.gameLeft - passed);
      if (!S.gameLeft) { S.timeUp = true; tone([880, 660, 880, 660], 0.16, 0.25, 0.4); save(); render(); }
      else if (Math.ceil(S.gameLeft) !== before && Math.ceil(S.gameLeft) % 10 === 0) save();
    }
    if (answerEnd) {
      var was = Math.ceil(answerLeft);
      answerLeft = Math.max(0, (answerEnd - now) / 1000);
      if (!answerLeft) { answerEnd = 0; tone([880, 660], 0.15, 0.25, 0.4); }
      else if (answerLeft <= 5 && Math.ceil(answerLeft) !== was) tone([880], 0, 0.08, 0.2);
    }
    paintClocks();
  }
  function mmss(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function paintClocks() {
    var a = $('answerClock'), g = $('gameClock');
    var asking = S.started && S.answerSecs && (S.step === 'question' || S.step === 'bonus') && !S.shown;
    a.textContent = asking ? String(Math.ceil(answerLeft)) : '';
    a.classList.toggle('hot', asking && answerLeft <= 5);
    g.textContent = S.started && S.minutes && S.step !== 'over' ? (S.timeUp ? 'Last turn!' : mmss(S.gameLeft)) : '';
    g.classList.toggle('hot', !!S.timeUp || (S.minutes > 0 && S.gameLeft <= 60));
  }

  // ---------- drawing ----------
  function render() {
    var stage = $('stage'), view = viewName();
    stage.className = 'stage v-' + view;
    if (view === 'start') stage.innerHTML = startHtml();
    else if (view === 'board') stage.innerHTML = boardHtml();
    else if (view === 'question') stage.innerHTML = questionHtml();
    else if (view === 'target') stage.innerHTML = targetHtml();
    else if (view === 'dry') stage.innerHTML = '<div class="ty-msg"><div class="big">No questions left at these levels</div><p class="sub">Switch on another level, or end the game.</p><div class="ty-row"><button class="btn" data-act="levels">Question levels</button><button class="btn gold" data-act="end">End the game</button></div></div>';
    else stage.innerHTML = '<div class="ty-msg"><div class="big">' + (full() ? 'Every square is open!' : 'Time is up!') + '</div><div class="ty-row"><button class="btn gold" data-act="end">Final scores</button></div></div>';
    renderRail();
    renderBar();
    paintClocks();
    if (view === 'question') fit();
  }
  function viewName() {
    if (!S.started) return 'start';
    if (flip || S.step === 'pick' || peeking) return 'board';
    if (S.step === 'question' || S.step === 'bonus') return 'question';
    return S.step;
  }
  function renderBar() {
    var on = S.started && S.step !== 'over';
    var t = on ? picker() : null;
    $('turn').innerHTML = t ? Kru.badge(t, color(t.id)) + '<span>' + (S.step === 'pick' ? 'Pick!' : S.passed ? 'Your chance!' : 'Turn') + '</span>' : '';
    $('peek').hidden = !on || S.step === 'pick' || S.step === 'target';
    $('peek').setAttribute('aria-pressed', String(peeking));
    $('peek').setAttribute('aria-label', peeking ? 'Back to the question' : 'Show the board');
    $('undo').hidden = !S.started;
    $('undo').disabled = !S.history.length;
  }
  function renderRail() {
    var now = S.started && S.step !== 'over' ? picker().id : null;
    $('rail').innerHTML = players.map(function (t) {
      return '<button class="score' + (t.id === now ? ' now' : '') + '" data-tm="' + esc(t.id) + '" style="--c:' + color(t.id) + '" aria-label="' + esc(t.name) + ': ' + pts(t.id) + ' points' + (S.shields[t.id] ? ', has a Shield' : '') + '">' +
        Kru.badge(t, color(t.id)) + '<span class="sh" aria-hidden="true">' + (S.shields[t.id] ? ICON.shield : '') + '</span><b>' + pts(t.id) + '</b></button>';
    }).join('');
  }
  function startHtml() {
    var short = L.shortfall(QUESTIONS, S.tiersOff, grid());
    return '<div class="ty-msg">' +
      (BANKS.length > 1 ? '<div class="ty-row">' + BANKS.map(function (b) { return '<button class="btn choice" data-bank="' + esc(b.id) + '" aria-pressed="' + (b.id === S.bank) + '">' + esc(b.title) + '</button>'; }).join('') + '</div>' : '') +
      '<div class="ty-row">' + Object.keys(CFG.grids).map(function (g) {
        var n = CFG.grids[g].size;
        return '<button class="btn choice sizes" data-grid="' + g + '" aria-pressed="' + (g === S.grid) + '">' + n + ' × ' + n + '<small>' + n * n + ' squares</small></button>';
      }).join('') + '</div>' +
      '<div id="startTiers"></div>' +
      '<div class="ty-row">' + (short ? '<span class="short">Needs ' + short + ' more questions: switch on a level.</span>' : '') +
      '<button class="btn gold go" data-act="start"' + (short ? ' disabled' : '') + '>Start ▶</button></div></div>';
  }
  function closedTile(c) {
    return '<button class="sq" data-c="' + c + '" aria-label="Square ' + c + '">' + c + '</button>';
  }
  function openTile(c) {
    var t = S.opened[c], points = /^p\d/.test(t);
    return '<div class="sq open' + (points ? ' pts' : ' wild ' + t) + (c === flip ? ' flip' : '') + '" role="img" aria-label="Square ' + c + ': ' + (points ? t.slice(1) + ' points' : TITLE[t]) + '">' +
      '<span class="v">' + (points ? t.slice(1) : ICON[t]) + '</span><span class="at">' + c + '</span></div>';
  }
  function boardHtml() {
    var n = grid().size, can = S.step === 'pick' && !flip;
    return '<div class="board' + (can ? ' can' : '') + '" style="--n:' + n + '">' + L.coords(n).map(function (c) { return S.opened[c] ? openTile(c) : closedTile(c); }).join('') + '</div>';
  }
  function targetHtml() {
    var me = picker(), tile = S.pending.tile, list = L.targets(tile, S.scores, ids(), me.id);
    var what = { steal: 'take ' + CFG.effects.steal.amount + ' points from…', swap: 'trade scores with…', gift: 'give ' + CFG.effects.gift.points + ' points to…' }[tile];
    return '<div class="ty-msg"><div class="big">' + ICON[tile] + ' ' + TITLE[tile] + '</div><p class="sub">' + esc(me.name) + ', ' + what + '</p><div class="ty-row wrap">' +
      list.map(function (id) { var t = team(id); return '<button class="btn target" data-to="' + esc(id) + '" style="--c:' + color(id) + '">' + Kru.badge(t, color(id)) + '<b>' + pts(id) + '</b></button>'; }).join('') +
      (tile === 'swap' ? '<button class="btn" data-to="">Skip: keep our score</button>' : '') + '</div></div>';
  }
  function questionHtml() {
    var q = question(), bonus = S.step === 'bonus';
    if (!q) return '';
    var body = '', prompt = esc(q.prompt);
    var right = function (yes) { return S.shown && yes ? ' right' : ''; };
    if (q.type === 'referent') {
      var p = L.pronounParts(q.prompt);
      prompt = esc(p[0]) + '<mark>' + esc(p[1]) + '</mark>' + esc(p[2]);
      body = '<div class="chips">' + L.shuffle(q.chips, L.rng(hash(q.id))).map(function (c) {
        return '<button class="chip' + right(c === q.answer) + '" data-chip="' + esc(c) + '" aria-pressed="' + (called === c) + '">' + esc(c) + '</button>';
      }).join('') + '</div>';
    } else if (q.type === 'mc') {
      body = '<ol class="options">' + q.options.map(function (o, i) {
        var letter = 'ABCD'.charAt(i);
        return '<li class="opt' + right(letter === q.answer_letter) + '"><b>' + letter + '</b><span>' + esc(o) + '</span></li>';
      }).join('') + '</ol>';
    } else if (q.type === 'tf') {
      body = '<div class="chips">' + ['True', 'False'].map(function (v) { return '<span class="chip tf' + right(v === q.answer) + '">' + v + '</span>'; }).join('') + '</div>';
    } else if (q.hint && hintShown) body = '<div class="hint">Hint: ' + esc(q.hint) + '</div>';

    var answer = '';
    if (S.shown) {
      var also = (q.accept || []).filter(function (a) { return a.toLowerCase() !== q.answer.toLowerCase(); });
      var written = q.type === 'fill' || q.type === 'fix';
      answer = (written ? '<div class="ans"><span class="a">' + esc(q.answer) + '</span>' + (also.length ? '<span class="also">also OK: ' + esc(also.join(' / ')) + '</span>' : '') + '</div>' : '') +
        (q.explanation ? '<div class="why">' + esc(q.explanation) + '</div>' : '');
    }
    var pass = S.passOnMiss && !S.passed && !bonus;
    var buttons = S.shown
      ? '<span class="grow"></span><button class="btn judge no" data-act="no" aria-label="Wrong">✗</button><button class="btn judge yes" data-act="yes" aria-label="Right">✓</button>'
      : (q.hint && q.type === 'fill' && !hintShown ? '<button class="btn" data-act="hint">Hint</button>' : '') + '<span class="grow"></span>' +
        (pass ? '<button class="btn no" data-act="no">✗ Pass it on</button>' : '') + '<button class="btn reveal" data-act="reveal">Reveal</button>';
    return '<div class="meta"><span class="tier ' + q.difficulty + '">' + NAMES[q.difficulty] + '</span><span class="task">' + (bonus ? 'BONUS +' + CFG.effects.bonus.points + ' · ' : '') + TASK[q.type] + '</span></div>' +
      '<div class="qa"><div class="prompt">' + prompt + '</div>' + body + answer + '</div>' +
      '<div class="actions">' + buttons + '</div>';
  }
  /** Long questions shrink until everything fits above the buttons (never below 18 px). */
  function fit() {
    var qa = $('stage').querySelector('.qa');
    if (!qa) return;
    var px = 32;
    qa.style.setProperty('--fs', px + 'px');
    while (px > 18 && qa.scrollHeight > qa.clientHeight + 1) qa.style.setProperty('--fs', (px -= 1) + 'px');
  }

  // ---------- taps ----------
  $('stage').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    unlockAudio();
    var d = b.dataset;
    if (d.c) pickSquare(d.c);
    else if (d.to !== undefined && S.step === 'target') { var p = S.pending; S.pending = null; resolve(p.c, p.tile, d.to || null); }
    else if (d.chip !== undefined) { called = called === d.chip ? null : d.chip; render(); }
    else if (d.grid) { S.grid = d.grid; save(); render(); startTiers(); }
    else if (d.bank) { loadBank(d.bank).then(function () { save(); render(); startTiers(); }); }
    else if (d.act === 'start') startGame();
    else if (d.act === 'reveal') reveal();
    else if (d.act === 'hint') { hintShown = true; render(); }
    else if (d.act === 'yes') judge(true);
    else if (d.act === 'no') judge(false);
    else if (d.act === 'levels') openMenu();
    else if (d.act === 'end') KruEnd.show();
  });
  function startTiers() {
    var el = $('startTiers');
    if (el) KruQuiz.tierRow(el, S.tiersOff, L.counts(QUESTIONS), function (off) { S.tiersOff = off; save(); render(); startTiers(); });
  }
  $('rail').addEventListener('click', function (e) {
    var b = e.target.closest('[data-tm]');
    if (b) KruRoster.open(b.dataset.tm, { color: color, teams: ids() });
  });
  $('peek').addEventListener('click', function () { peeking = !peeking; render(); });
  $('undo').addEventListener('click', undo);

  // ---------- ⚙ menu ----------
  function closeMenu() { $('menuBack').hidden = true; }
  function disarm() { $('newGame').classList.remove('armed'); $('newGame').textContent = 'New Game'; }
  function choices(el, list, value, pickValue) {
    el.innerHTML = list.map(function (v) { return '<button class="btn" data-v="' + v + '" aria-pressed="' + (v === value) + '">' + (v || 'Off') + '</button>'; }).join('');
    el.onclick = function (e) { var b = e.target.closest('[data-v]'); if (b) pickValue(Number(b.dataset.v)); };
  }
  function renderMenu() {
    KruQuiz.tierRow($('tierRow'), S.tiersOff, L.counts(QUESTIONS), function (off) {
      S.tiersOff = off; save();
      if (!S.started) { render(); startTiers(); }
      else if (S.step === 'dry') { closeMenu(); nextQuestion(); }
    });
    $('ruleRow').innerHTML = '<button class="btn" data-r="typhoon" aria-pressed="false">Typhoon takes ' + (S.typhoon === 'all' ? 'ALL' : 'half') + '</button>' +
      '<button class="btn" data-r="pass" aria-pressed="' + S.passOnMiss + '">Pass on miss</button><button class="btn" data-r="how">How to play</button>';
    choices($('answerRow'), CFG.answerSecs, S.answerSecs, function (v) { S.answerSecs = v; if (!S.shown) startAnswerClock(); save(); renderMenu(); render(); if (!S.started) startTiers(); });
    choices($('gameRow'), CFG.gameMinutes, S.minutes, function (v) { S.minutes = v; S.gameLeft = v * 60; S.timeUp = false; lastTick = Date.now(); save(); renderMenu(); render(); if (!S.started) startTiers(); });
  }
  function openMenu() { disarm(); renderMenu(); $('menuBack').hidden = false; }
  $('ruleRow').addEventListener('click', function (e) {
    var b = e.target.closest('[data-r]');
    if (!b) return;
    if (b.dataset.r === 'how') { closeMenu(); KruIntro.show(INTRO, { title: 'Typhoon' }); return; }
    if (b.dataset.r === 'typhoon') S.typhoon = S.typhoon === 'all' ? 'half' : 'all';
    else S.passOnMiss = !S.passOnMiss;
    save(); renderMenu(); render();
    if (!S.started) startTiers();
  });
  $('more').addEventListener('click', openMenu);
  $('menuClose').addEventListener('click', closeMenu);
  $('menuBack').addEventListener('click', function (e) { if (e.target === this) closeMenu(); });
  $('newGame').addEventListener('click', function () {
    var btn = this;
    if (!btn.classList.contains('armed')) { btn.classList.add('armed'); btn.textContent = 'Tap again to confirm'; setTimeout(disarm, 3500); return; }
    clearTimeout(flipTimer); flip = null; peeking = false; answerEnd = 0;
    setScores({}, 'new game');
    S = fresh(S);
    S.introDone = true;
    closeMenu(); save(); render(); startTiers();
  });

  function fresh(old) {
    var d = CFG.defaults, o = old || {};
    return {
      v: 1, bank: o.bank || BANKS[0].id, started: false, step: 'start', grid: o.grid || d.grid, tiersOff: o.tiersOff || {},
      typhoon: o.typhoon || d.typhoon, passOnMiss: o.passOnMiss === undefined ? d.passOnMiss : o.passOnMiss,
      answerSecs: o.answerSecs === undefined ? d.answerSecs : o.answerSecs, minutes: o.minutes === undefined ? d.minutes : o.minutes,
      gameLeft: 0, timeUp: false, scores: {}, shields: {}, opened: {}, used: [], q: null, bonusQ: null, pending: null,
      shown: false, rot: 0, turn: 0, passed: false, history: [], introDone: false,
    };
  }
  function getJson(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); }); }
  function loadBank(id) {
    var b = BANKS.filter(function (x) { return x.id === id; })[0] || BANKS[0];
    return getJson('banks/' + b.file).then(function (bank) {
      var problems = L.validate(bank, SCHEMA);
      if (problems.length) throw new Error('bank:' + problems.slice(0, 3).join(' · '));
      QUESTIONS = bank.questions; BYID = {};
      QUESTIONS.forEach(function (q) { BYID[q.id] = q; });
      S.bank = b.id;
    });
  }

  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') tick(); });
  window.addEventListener('resize', function () { if (S) fit(); });
  window.addEventListener('pagehide', function () { clearInterval(clock); clearTimeout(flipTimer); });
  window.addEventListener('pageshow', function () { clearInterval(clock); clock = setInterval(tick, 200); });
  Kru.onTeams(function () { if (S) render(); });
  Kru.onFinishRequest(function () {
    Kru.finish(players.map(function (t) { return { teamId: t.id, points: S ? pts(t.id) : 0 }; }));
  });

  var loading = Promise.all([getJson('config.json'), getJson('banks/index.json'), getJson('banks/schema.json'), getJson('content.json')]);
  Kru.ready(function (session) {
    loading.then(function (got) {
      CFG = got[0]; BANKS = got[1]; SCHEMA = got[2]; INTRO = got[3].intro;
      players = Kru.allTeams().filter(function (t) { return !t.teacher; }).slice(0, CFG.teams.max);
      var saved = session.resume;
      S = saved && saved.v === 1 && CFG.grids[saved.grid] ? saved : fresh();
      return loadBank(S.bank).then(function () {
        if (S.started) under = L.layout(grid(), S.opened, Math.random);
        startAnswerClock();
        KruEnd.setup({ standings: function () { return players.map(function (t) { return { name: t.name, points: pts(t.id) }; }); } });
        render(); startTiers();
        clearInterval(clock); lastTick = Date.now(); clock = setInterval(tick, 200);
        if (!S.introDone) KruIntro.show(INTRO, { title: 'Typhoon' }).then(function () { S.introDone = true; save(); });
      });
    }).catch(function (e) {
      var why = String(e && e.message).indexOf('bank:') === 0 ? 'The question bank has a mistake: ' + e.message.slice(5) : 'Could not load the game. Close it and open it again.';
      $('stage').innerHTML = '<div class="ty-msg"><p class="sub">' + esc(why) + '</p></div>';
    });
  });
})();

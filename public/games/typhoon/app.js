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
    fifty: svg('<circle cx="12" cy="12" r="8.500"/><path d="M12 3.500v17M7 9v6M17 9v6" />', '#ffe566'),
    time: svg('<circle cx="12" cy="13.500" r="7"/><path d="M12 9.500v4l3 2M9.500 3h5M12 3v3" />', '#9be564'),
    free: svg('<path d="M3 9V6h18v3a3 3 0 0 0 0 6v3H3v-3a3 3 0 0 0 0-6zM14 6v12" />', '#ff9ec7'),
    risk: svg('<rect x="4" y="4" width="16" height="16" rx="3.500"/><path d="M9 9h.01M15 15h.01M12 12h.01M15 9h.01M9 15h.01" />', '#ffd23f'),
    lightning: svg('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>', '#ffe566'),
    freeze: svg('<path d="M12 2v20M4.500 6.500l15 11M19.500 6.500l-15 11M9 3.500 12 6l3-2.500M9 20.500 12 18l3 2.500"/>', '#8fd3e8'),
    treasure: svg('<path d="M3 10h18v10H3zM3 10a9 6 0 0 1 18 0M12 13.500v3"/>', '#ffd166'),
    goagain: svg('<path d="M4 12h10M10 6l6 6-6 6M20 5v14"/>', '#a7d129'),
    recharge: svg('<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 10v4M8 12h6M11 9v6"/>', '#9be564'),
    gem: svg('<path d="M6 4h12l4 5-10 11L2 9zM2 9h20M9 4L7.500 9 12 20l4.500-11L15 4"/>', '#8fd3e8'),
  };
  var TITLE = { typhoon: 'Typhoon', steal: 'Steal', swap: 'Swap', double: 'Double', shield: 'Shield', bonus: 'Bonus', gift: 'Gift', lightning: 'Lightning', freeze: 'Freeze', treasure: 'Treasure', goagain: 'Go again', recharge: 'Recharge' };
  var TRAPS = { typhoon: 1, lightning: 1, freeze: 1 }, LUCKY = { treasure: 1, goagain: 1, recharge: 1 };

  window.KruIntroIcons = ICON;
  var CFG = null, BANKS = [], SCHEMA = null, QUESTIONS = [], BYID = {}, INTRO = [], INTRO_ALL = [];
  var S = null, players = [], under = {};
  var waiting = false, holdAsk = false, pendingAsk = false, clockHeld = false, who = '', skipNotes = [];
  var said = {}; // the pop-up lines used so far, one memory per list
  var TIERS = [['easy', 'Easy'], ['regular', 'Regular'], ['hard', 'Hard'], ['impossible', 'Impossible']];
  var flip = null, flipTimer = 0, peeking = false, hintShown = false, called = null;
  var clock = 0, answerEnd = 0, answerLeft = 0, pickEnd = 0, pickLeft = 0, lastTick = 0, audio = null;
  var SESSION = {}, MINI = {}; // Mini Games (games/shared/kru-mini.js); the saved part is S.mini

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
  /** The levels Henry did not pick (what logic.js calls "off"). */
  function offMap() { var off = {}; TIERS.forEach(function (t) { if (!S.tiersOn[t[0]]) off[t[0]] = true; }); return off; }
  function chosen() { return Object.keys(S.tiersOn).length > 0; }
  function isGone(k) { return (S.gone || []).indexOf(k) >= 0; }
  function hash(text) { var h = 0; for (var i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i)) | 0; return h; }

  // ---------- sound (after a tap) ----------
  function unlockAudio() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {}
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
  // ---------- the turn ----------
  function startGame() {
    unlockAudio();
    if (!chosen() || L.shortfall(QUESTIONS, offMap(), grid())) return;
    S.started = true; S.gameLeft = S.minutes * 60; lastTick = Date.now();
    under = L.layout(grid(), S.opened, Math.random);
    nextQuestion();
  }
  function nextQuestion() {
    S.shown = false; S.pending = null; S.bonusQ = null; S.gone = []; S.risk = false; hintShown = false; called = null;
    if (full() || S.timeUp) {
      S.mini.due = false; // no Mini Game for the last round's end
      if (!S.mini.active) return finish();
    }
    // a Mini Game is waiting: the next question waits behind its card
    if (S.mini.due || S.mini.active) { S.q = null; S.step = 'break'; who = ''; answerEnd = 0; save(); render(); return; }
    var q = L.turnsLeft(QUESTIONS, S.used, offMap(), grid(), S.opened) ? L.pick(QUESTIONS, S.used, offMap(), CFG.rotateTypes, S.rot, Math.random) : null;
    if (!q) { S.q = null; S.step = 'dry'; save(); render(); return; }
    S.q = q.id; S.used.push(q.id); S.rot++; S.step = 'question';
    openQuestion();
  }
  /** Starts the question on screen: the "Who answers?" spin first when it is on, then the clock. */
  function openQuestion() {
    who = '';
    var t = picker();
    S.ans = null;
    if (S.who && window.KruPicker && t.members && t.members.length) {
      waiting = true; answerEnd = 0; save(); render();
      if (holdAsk) { pendingAsk = true; return; } // a banner is still on screen: the spin waits for it
      spinWho(t);
    } else {
      // the answer clock waits while a pop-up covers the question
      if (holdAsk) { clockHeld = true; answerEnd = 0; answerLeft = S.answerSecs; } else startAnswerClock();
      save(); render();
    }
  }
  function spinWho(t) {
    S.mpicked = S.mpicked || {};
    KruPicker.member({
      team: t,
      get: function () { return S.mpicked[t.id] || []; },
      set: function (ids) { S.mpicked[t.id] = ids; save(); },
      onDone: function (m) { waiting = false; who = m ? m.nick : ''; S.ans = m ? { t: t.id, m: m.key } : null; startAnswerClock(); save(); render(); },
    });
  }
  function release() {
    holdAsk = false;
    if (pendingAsk) { pendingAsk = false; spinWho(picker()); }
    else if (clockHeld) { clockHeld = false; if (!S.shown && (S.step === 'question' || S.step === 'bonus')) startAnswerClock(); render(); }
  }
  function endTurn() {
    var from = S.turn, steps = 1;
    S.turn = (S.turn + 1) % players.length; S.passed = false;
    // a frozen team misses this turn (once)
    for (var n = 0; n < players.length && S.skip[players[S.turn].id]; n++) {
      steps++;
      delete S.skip[players[S.turn].id];
      skipNotes.push({ art: ICON.freeze, title: 'FROZEN!', sub: players[S.turn].name + ' misses this turn', mood: 'bad' });
      S.turn = (S.turn + 1) % players.length;
    }
    if (skipNotes.length) holdAsk = true;
    for (var r = L.roundsEnded(from, steps, players.length); r > 0; r--) {
      S.rounds++;
      if (KruMini.due(S.rounds, S.mini.set)) S.mini.due = true; // saved with the new turn: a reload cannot lose the break
    }
    nextQuestion();
  }
  function startBreak() {
    if (S.step !== 'break') return;
    unlockAudio();
    if (!S.mini.active) S.mini.due = false; // saved with the new game
    KruMini.start({
      teams: players, order: ids(),
      level: SESSION.level, classId: SESSION.class, sessionId: SESSION.sessionId,
      store: S.mini, content: MINI, color: color, save: save,
      onAward: function (id, points) { S.scores = L.bump(S.scores, id, points); renderRail(); },
      onDone: endBreak,
    });
  }
  function endBreak() {
    S.mini.active = null;
    S.history = []; // Undo never reaches back past a Mini Game
    lastTick = Date.now();
    nextQuestion(); // a card left waiting shows now
  }
  /** Skip on the card: drops only what the card offers. */
  function skipCard() {
    S.mini.due = false;
    endBreak();
  }
  function breakHtml() {
    return '<div class="ty-msg km-card"><div class="big km-wild">Mini Game!</div><p class="sub">Round ' + S.rounds + ' is done.</p>' +
      '<div class="ty-row"><button class="btn gold go" data-act="mini">Start ▶</button></div>' +
      '<div class="ty-row"><button class="btn ghost" data-act="miniskip">Skip Mini Game</button></div></div>';
  }
  /** Shows the "frozen" banners after the banner that is already up. */
  function announceSkips() {
    if (!skipNotes.length) return;
    skipNotes.splice(0).forEach(show);
    KruFx.after(release);
  }
  function reveal() {
    S.shown = true; answerEnd = 0; answerLeft = 0; save(); render();
    tone([659, 880], 0.08, 0.18, 0.25);
  }
  /** ok = right or wrong. free = Free Play: already remembered for undo, counts as right. */
  function judge(ok, free) {
    unlockAudio();
    S.stats = S.stats || { t: {}, m: {} };
    if (!free) S.history = L.remember(S.history, S);
    answerEnd = 0;
    var me = picker().id;
    if (!free) Kru.count(S, me, S.ans && S.ans.t === me ? S.ans.m : null, ok); // Free Play is neither right nor asked
    if (S.step === 'bonus') {
      S.scores = L.bonus(S.scores, me, ok, CFG.effects);
      var card = ok ? gain(CFG.effects.bonus.points, team(me).name + ' gets the bonus')
        : { art: ICON.bonus, title: line('wrong'), sub: team(me).name + ' keeps its points', mood: 'magic' };
      holdAsk = true;
      endTurn();
      show(card);
      announceSkips();
      KruFx.after(release);
      return;
    }
    var risked = S.risk;
    if (risked) S.powers = L.usePower(S.powers, me, 'risk'); // Risk it is spent once the answer is judged
    if (ok) {
      S.step = 'pick'; hintShown = false; save(); render(); armPick();
      // Free Play had its own banner already
      if (free) tone([523, 659, 784], 0.08, 0.2, 0.3);
      else show({ art: window.TyphoonArt.check(), motion: 'bounce', title: line('right'), sub: team(me).name + ', pick a square!', mood: 'good', wait: 1600 });
      return;
    }
    var lost = 0;
    if (risked) {
      var before = pts(me);
      S.scores = L.bump(S.scores, me, -CFG.powers.riskLoss);
      lost = before - pts(me);
    }
    S.risk = false;
    holdAsk = true;
    // pass on miss: the same question goes to the next team once (only while the answer has not been shown)
    var pass = S.passOnMiss && !S.passed && !S.shown;
    var miss = { art: 'cross', motion: 'shake', title: line('wrong'), sub: team(me).name + (risked ? ': Risk it lost' : ''), delta: -lost, mood: 'bad', wait: 1900 };
    if (pass) { S.passed = true; S.gone = []; called = null; miss.sub = picker().name + ', your chance!'; openQuestion(); } else endTurn();
    show(miss);
    announceSkips();
    KruFx.after(release);
  }
  function line(kind) { said[kind] = said[kind] || {}; return L.nextLine(said[kind], L.LINES[kind], Math.random); }
  /** The points pop-up: a cooler prize, more noise and more time the more points there are. */
  function gain(amount, sub, title) {
    var tier = L.prizeTier(amount);
    return {
      art: window.TyphoonArt.prize(tier), motion: ['spin', 'bounce', 'pop', 'bounce', 'boom', 'zoom'][tier - 1],
      title: title || line(tier < 3 ? 'small' : tier < 5 ? 'mid' : 'big'), sub: sub, delta: amount,
      mood: tier < 3 ? 'good' : 'magic', sound: tier < 4 ? 'good' : 'fanfare', wait: 2400 + tier * 200,
    };
  }
  /** A rule that is not in the walk-through shows the first time its square is opened. */
  function teach(key, then) {
    var slide = INTRO_ALL.filter(function (s) { return s.later === key; })[0];
    if (!slide || S.seenRules[key]) return then();
    S.seenRules[key] = true;
    KruIntro.show([slide], { title: 'Typhoon', done: 'Got it ▶' }).then(then);
  }
  function pickSquare(c) {
    if (S.step !== 'pick' || S.opened[c] || !under[c] || KruIntro.isOpen()) return;
    unlockAudio();
    if (!S.seenRules[under[c]] && INTRO_ALL.some(function (s) { return s.later === under[c]; })) { pickEnd = 0; teach(under[c], function () { pickSquare(c); }); return; }
    pickEnd = 0;
    var tile = under[c];
    S.opened[c] = tile;
    var me = picker().id;
    tone([392, 523], 0.07, 0.15, 0.3);
    if (tile === 'bonus') {
      // the reserve question; if every switched-on level is used up, any unused one
      var q = L.pick(QUESTIONS, S.used, offMap(), CFG.rotateTypes, S.rot, Math.random) || L.pick(QUESTIONS, S.used, {}, CFG.rotateTypes, S.rot, Math.random);
      if (q) { S.step = 'bonus'; S.bonusQ = q.id; S.used.push(q.id); S.rot++; S.shown = false; S.gone = []; S.risk = false; save(); flipThen(c, function () { show({ art: ICON.bonus, title: 'BONUS QUESTION', sub: team(me).name + ': +' + CFG.effects.bonus.points + ' if you get it', mood: 'magic', then: openQuestion }); }); return; }
    }
    if (L.targets(tile, S.scores, ids(), me).length) { S.step = 'target'; S.pending = { c: c, tile: tile }; save(); flipThen(c, render); return; }
    resolve(c, tile, null);
  }
  function resolve(c, tile, target) {
    var me = picker().id;
    var out = L.apply(tile, { scores: S.scores, shields: S.shields, order: ids(), powers: S.powers }, me, target, CFG.effects, S.typhoon);
    S.shields = out.shields;
    S.scores = out.scores;
    if (out.result.skip) S.skip[me] = true;
    if (out.result.restore) { S.powers = JSON.parse(JSON.stringify(S.powers)); delete S.powers[me][out.result.restore]; }
    var banner = bannerFor(out.result, team(me), target && team(target));
    if (S.risk && out.result.kind === 'points') {
      S.scores = L.bump(S.scores, me, out.result.amount);
      banner = gain(out.result.amount * 2, team(me).name + ' doubled it', 'RISK PAID OFF!');
    }
    // the next turn is saved straight away (a reload never loses it); the square and the banner play over it
    holdAsk = true;
    if (out.result.again && !full()) { S.step = 'pick'; S.pending = null; S.shown = false; save(); armPick(); } // Go again: another square, no question
    else endTurn();
    flipThen(c, function () { show(banner); announceSkips(); KruFx.after(release); });
  }
  function show(o) {
    if (!o) return;
    if (!o.delta) delete o.delta;
    KruFx.show(o);
  }
  function bannerFor(r, me, other) {
    var n = me.name;
    if (r.kind === 'points') return gain(r.amount, n);
    if (r.blocked) return { art: ICON.shield, title: 'BLOCKED!', sub: (r.kind === 'steal' ? other.name : n) + ' used a Shield', mood: 'magic' };
    if (r.kind === 'typhoon') return r.none ? { art: ICON.typhoon, title: 'TYPHOON!', sub: n + ' has nothing to lose', mood: 'magic' } : { art: ICON.typhoon, title: 'TYPHOON!', sub: n + ' is hit', delta: -r.amount, mood: 'boom' };
    if (r.kind === 'steal') return r.none ? { art: ICON.steal, title: 'STEAL', sub: 'Nobody has points to take', mood: 'magic' } : { art: ICON.steal, title: 'STEAL!', sub: n + ' takes ' + r.amount + ' from ' + other.name, mood: 'good' };
    if (r.kind === 'swap') return r.none ? { art: ICON.swap, title: 'NO SWAP', sub: 'The scores stay', mood: 'magic' } : { art: ICON.swap, title: 'SWAP!', sub: n + ' and ' + other.name + ' trade scores', mood: 'magic' };
    if (r.kind === 'double') return r.none ? { art: ICON.double, title: 'DOUBLE', sub: n + ' has no points to double', mood: 'magic' } : gain(r.amount, n + ' doubles its score', 'DOUBLE!');
    if (r.kind === 'shield') return r.amount ? gain(r.amount, n + ' already has a Shield', 'EXTRA SHIELD') : { art: ICON.shield, title: 'SHIELD!', sub: n + ' is safe from one Typhoon or Steal', mood: 'magic' };
    if (r.kind === 'gift') return r.none ? { art: ICON.gift, title: 'GIFT', sub: 'No gift this time', mood: 'magic' } : { art: ICON.gift, title: 'A GIFT!', sub: n + ' gives ' + r.amount + ' to ' + other.name, mood: 'good' };
    if (r.kind === 'lightning') return r.blocked ? null : r.none ? { art: ICON.lightning, title: 'LIGHTNING!', sub: n + ' has nothing to lose', mood: 'magic' } : { art: ICON.lightning, title: 'LIGHTNING!', sub: n + ' is struck', delta: -r.amount, mood: 'boom' };
    if (r.kind === 'freeze') return { art: ICON.freeze, title: 'FROZEN!', sub: n + ' misses the next turn', mood: 'bad' };
    if (r.kind === 'treasure') return gain(r.amount, n, 'TREASURE!');
    if (r.kind === 'goagain') return { art: ICON.goagain, title: 'GO AGAIN!', sub: n + ' picks another square', mood: 'good' };
    if (r.kind === 'recharge') return r.restore ? { art: ICON.recharge, title: 'RECHARGED!', sub: n + ' gets ' + (r.restore === 'time' ? '+' + CFG.powers.time + ' s' : PW[r.restore][0]) + ' back', mood: 'magic' } : gain(r.amount, n + ' has every power-up', 'RECHARGE');
    return { art: ICON.bonus, title: 'BONUS', sub: 'No questions are left for it', mood: 'magic' };
  }
  /** Shows the board with the opened square for a moment, then goes on. */
  function flipThen(c, then) {
    clearTimeout(flipTimer);
    flip = c; answerEnd = 0; render();
    flipTimer = setTimeout(function () {
      flip = null;
      if (S.step === 'question' && !waiting && !holdAsk) startAnswerClock();
      render();
      if (then) then();
    }, 1100);
  }
  function undo() {
    var back = L.undo(S);
    if (!back) return;
    clearTimeout(flipTimer); flip = null; peeking = false; hintShown = false; called = null; answerEnd = 0; answerLeft = 0; pickEnd = 0;
    if (!back.mini.active) back.mini.due = false; // the answer that ended the round is taken back
    waiting = false; holdAsk = false; pendingAsk = false; clockHeld = false; who = ''; skipNotes = [];
    var scores = back.scores;
    back.scores = S.scores;
    S = back;
    S.scores = scores;
    save(); render();
    tone([440, 330], 0.08, 0.15, 0.2);
  }
  function finish() {
    S.step = 'over'; S.q = null; answerEnd = 0; pickEnd = 0; save(); render();
    var go = function () { if (S.step === 'over') KruEnd.show(); };
    setTimeout(function () { KruFx.after(go); }, 1300);
  }

  // ---------- timers ----------
  /** The square timer starts once the banners are gone and the board is free; at 0:00 a random closed square opens. */
  function armPick() {
    pickEnd = 0; pickLeft = S.pickSecs || 0;
    if (!S.pickSecs || S.step !== 'pick') return;
    KruFx.after(function () {
      if (S.step !== 'pick' || flip || pickEnd) return;
      pickEnd = Date.now() + S.pickSecs * 1000; pickLeft = S.pickSecs;
    });
  }
  function startAnswerClock() { answerEnd = S.answerSecs ? Date.now() + S.answerSecs * 1000 : 0; answerLeft = S.answerSecs; }
  function tick() {
    if (!S) return;
    var now = Date.now(), passed = lastTick ? (now - lastTick) / 1000 : 0;
    lastTick = now;
    if (S.started && S.minutes && S.step !== 'over' && S.step !== 'break' && !S.timeUp) {
      var before = Math.ceil(S.gameLeft);
      S.gameLeft = Math.max(0, S.gameLeft - passed);
      if (!S.gameLeft) { S.timeUp = true; tone([880, 660, 880, 660], 0.16, 0.25, 0.4); save(); render(); }
      else if (Math.ceil(S.gameLeft) !== before && Math.ceil(S.gameLeft) % 10 === 0) save();
    }
    if (answerEnd) {
      var was = Math.ceil(answerLeft);
      answerLeft = Math.max(0, (answerEnd - now) / 1000);
      if (!answerLeft) {
        answerEnd = 0; tone([880, 660], 0.15, 0.25, 0.4);
        if (!S.shown && (S.step === 'question' || S.step === 'bonus') && !waiting) reveal(); // time is up: show the answer, then mark it
      }
      else if (answerLeft <= 5 && Math.ceil(answerLeft) !== was) tone([880], 0, 0.08, 0.2);
    }
    if (pickEnd) {
      var wasP = Math.ceil(pickLeft);
      pickLeft = Math.max(0, (pickEnd - now) / 1000);
      if (!pickLeft) {
        pickEnd = 0; tone([880, 660], 0.15, 0.25, 0.4);
        var free = L.randomSquare(grid().size, S.opened, Math.random);
        if (S.step === 'pick' && !flip && free) pickSquare(free);
      } else if (pickLeft <= 5 && Math.ceil(pickLeft) !== wasP) tone([880], 0, 0.08, 0.2);
    }
    paintClocks();
  }
  function mmss(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function paintClocks() {
    var a = $('answerClock'), g = $('gameClock');
    var asking = S.started && S.answerSecs && !waiting && (S.step === 'question' || S.step === 'bonus') && !S.shown;
    var picking = !!pickEnd && S.step === 'pick' && !flip;
    a.textContent = asking ? String(Math.ceil(answerLeft)) : picking ? String(Math.ceil(pickLeft)) : '';
    a.setAttribute('aria-label', picking ? 'Time to pick a square' : 'Time to answer');
    a.classList.toggle('hot', (asking && answerLeft <= 5) || (picking && pickLeft <= 5));
    g.textContent = S.started && S.minutes && S.step !== 'over' ? (S.timeUp ? 'Last turn!' : mmss(S.gameLeft)) : '';
    g.classList.toggle('hot', !!S.timeUp || (S.minutes > 0 && S.gameLeft <= 60));
  }

  // ---------- drawing ----------
  function render() {
    var stage = $('stage'), view = viewName();
    stage.className = 'stage v-' + view;
    if (view === 'start') { stage.innerHTML = startHtml(); startTiers(); } // the level buttons belong to this card, so every redraw refills them
    else if (view === 'board') stage.innerHTML = boardHtml();
    else if (view === 'wait') stage.innerHTML = '';
    else if (view === 'question') stage.innerHTML = questionHtml();
    else if (view === 'target') stage.innerHTML = targetHtml();
    else if (view === 'break') stage.innerHTML = breakHtml();
    else if (view === 'dry') stage.innerHTML = '<div class="ty-msg"><div class="big">No questions left at these levels</div><p class="sub">Choose another level, or end the game.</p><div class="ty-row"><button class="btn" data-act="levels">Question levels</button><button class="btn gold" data-act="end">End the game</button></div></div>';
    else stage.innerHTML = '<div class="ty-msg"><div class="big">' + (full() ? 'Every square is open!' : 'Time is up!') + '</div><div class="ty-row"><button class="btn gold" data-act="end">Final scores</button></div></div>';
    renderRail();
    renderBar();
    paintClocks();
    if (view === 'question') fit();
  }
  function viewName() {
    if (!S.started) return 'start';
    if (flip || S.step === 'pick' || peeking) return 'board';
    if (waiting) return 'wait';
    if (S.step === 'question' || S.step === 'bonus') return 'question';
    return S.step;
  }
  function renderBar() {
    var on = S.started && S.step !== 'over';
    var t = on ? picker() : null;
    $('turn').innerHTML = t ? Kru.badge(t, color(t.id)) + '<span>' + (S.step === 'pick' ? 'Pick!' : S.step === 'break' ? 'Next' : S.passed ? 'Your chance!' : 'Turn') + '</span>' + (who && !waiting ? '<span class="who">' + esc(who) + '</span>' : '') : '';
    $('peek').hidden = !on || S.step === 'pick' || S.step === 'target' || S.step === 'break';
    $('peek').setAttribute('aria-pressed', String(peeking));
    $('peek').textContent = peeking ? 'Question' : 'Board';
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
    var short = chosen() ? L.shortfall(QUESTIONS, offMap(), grid()) : 0;
    return '<div class="ty-msg">' +
      (BANKS.length > 1 ? '<div class="ty-row">' + BANKS.map(function (b) { return '<button class="btn choice" data-bank="' + esc(b.id) + '" aria-pressed="' + (b.id === S.bank) + '">' + esc(b.title) + '</button>'; }).join('') + '</div>' : '') +
      '<div class="ty-row">' + Object.keys(CFG.grids).map(function (g) {
        var n = CFG.grids[g].size;
        return '<button class="btn choice sizes" data-grid="' + g + '" aria-pressed="' + (g === S.grid) + '">' + n + ' × ' + n + '<small>' + n * n + ' squares</small></button>';
      }).join('') + '</div>' +
      '<div id="startTiers"></div>' +
      '<div class="ty-row">' + (!chosen() ? '<span class="short">Choose at least one level.</span>' : short ? '<span class="short">Needs ' + short + ' more questions: choose another level.</span>' : '') +
      '<button class="btn gold go" data-act="start"' + (short || !chosen() ? ' disabled' : '') + '>Start ▶</button></div></div>';
  }
  function closedTile(c) {
    return '<button class="sq" data-c="' + c + '" aria-label="Square ' + c + '">' + c + '</button>';
  }
  function openTile(c) {
    var t = S.opened[c], points = /^p\d/.test(t);
    return '<div class="sq open' + (points ? ' pts' : ' wild ' + t + (TRAPS[t] ? ' trap' : '') + (LUCKY[t] ? ' boon' : '')) + (c === flip ? ' flip' : '') + '" role="img" aria-label="Square ' + c + ': ' + (points ? t.slice(1) + ' points' : TITLE[t]) + '">' +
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
        return '<button class="chip' + right(c === q.answer) + (isGone(c) ? ' gone' : '') + '" data-chip="' + esc(c) + '" aria-pressed="' + (called === c) + '">' + esc(c) + '</button>';
      }).join('') + '</div>';
    } else if (q.type === 'mc') {
      body = '<ol class="options">' + q.options.map(function (o, i) {
        var letter = 'ABCD'.charAt(i);
        return '<li class="opt' + right(letter === q.answer_letter) + (isGone(letter) ? ' gone' : '') + '"><b>' + letter + '</b><span>' + esc(o) + '</span></li>';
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
      : (q.hint && q.type === 'fill' && !hintShown ? '<button class="btn" data-act="hint">Hint</button>' : '') +
        (!bonus ? '<button class="btn pwbtn" data-act="power"' + (L.powerLeft(S.powers, picker().id) ? '' : ' disabled') + '>Power-ups <b>' + L.powerLeft(S.powers, picker().id) + '</b></button>' : '') + '<span class="grow"></span>' +
        (pass ? '<button class="btn no" data-act="no">✗ Pass it on</button>' : '') + '<button class="btn reveal" data-act="reveal">Reveal</button>';
    return '<div class="meta"><span class="tier ' + q.difficulty + '">' + NAMES[q.difficulty] + '</span>' + (S.risk && !bonus ? '<span class="riskchip">Risk it</span>' : '') + '<span class="task">' + (bonus ? 'BONUS +' + CFG.effects.bonus.points + ' · ' : '') + (q.task || TASK[q.type]) + '</span></div>' +
      '<div class="qa"><div class="prompt">' + prompt + '</div>' + body + answer + '</div>' +
      '<div class="actions">' + buttons + '</div>';
  }
  /** Long questions shrink until everything fits above the buttons (never below 18 px). */
  function fit() {
    var qa = $('stage').querySelector('.qa');
    if (!qa) return;
    var px = 32;
    qa.style.setProperty('--fs', px + 'px');
    while (px > 18 && qa.scrollHeight > qa.clientHeight) qa.style.setProperty('--fs', (px -= 1) + 'px');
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
    else if (d.act === 'power') openPw();
    else if (d.bank) { loadBank(d.bank).then(function () { save(); render(); startTiers(); }); }
    else if (d.act === 'start') startGame();
    else if (d.act === 'reveal') reveal();
    else if (d.act === 'hint') { hintShown = true; render(); }
    else if (d.act === 'yes') judge(true);
    else if (d.act === 'no') judge(false);
    else if (d.act === 'levels') openMenu();
    else if (d.act === 'mini') startBreak();
    else if (d.act === 'miniskip') skipCard();
    else if (d.act === 'end') KruEnd.show();
  });
  /** Levels are chosen, not removed: nothing is picked at first, and a started game always keeps at least one. */
  function levelRow(el, onChange, label) {
    var counts = L.counts(QUESTIONS);
    el.className = 'kq-tiers';
    el.innerHTML = '<span class="kq-tiers-lab">' + (label || 'Choose your levels') + '</span>' + TIERS.map(function (t) {
      var none = !counts[t[0]], on = !none && !!S.tiersOn[t[0]];
      return '<button type="button" class="btn kq-tier ' + t[0] + '" data-t="' + t[0] + '" aria-pressed="' + on + '"' + (none ? ' disabled' : '') + '>' + t[1] + '</button>';
    }).join('');
    el.onclick = function (e) {
      var b = e.target.closest('[data-t]');
      if (!b || b.disabled) return;
      var t = b.dataset.t, next = Object.assign({}, S.tiersOn);
      if (next[t]) { if (S.started && Object.keys(next).length < 2) return; delete next[t]; } else next[t] = true;
      S.tiersOn = next; save(); onChange();
    };
  }
  function startTiers() {
    var el = $('startTiers');
    if (el) levelRow(el, function () { render(); startTiers(); });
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
  function renderMenu() {
    levelRow($('tierRow'), function () {
      if (!S.started) { render(); startTiers(); }
      else if (S.step === 'dry') { closeMenu(); nextQuestion(); }
      renderMenu();
    }, 'Levels');
    $('ruleRow').innerHTML = Object.keys(RULES).map(function (k) {
      var r = RULES[k], v = r.value ? r.value() : '';
      return '<button class="btn rule" data-r="' + k + '"' + (r.on ? ' aria-pressed="' + r.on() + '"' : '') + '>' + r.icon + '<b>' + r.name + '</b><small>' + (v || 'Slides') + '</small></button>';
    }).join('');
    var a = CFG.answerTimer, g = CFG.gameTimer, pk = CFG.pickTimer;
    $('answerRow').innerHTML = '<button class="btn" data-t="answer" aria-pressed="' + !!S.answerSecs + '">' + (S.answerSecs ? 'On' : 'Off') + '</button><div id="answerCtl"></div>';
    if (S.answerSecs) KruMenu.timer($('answerCtl'), S.answerSecs, function (v) { S.answerSecs = v; if (!S.shown && answerEnd) startAnswerClock(); save(); render(); }, { min: a.min, max: a.max });
    $('pickRow').innerHTML = '<button class="btn" data-t="pick" aria-pressed="' + !!S.pickSecs + '">' + (S.pickSecs ? 'On' : 'Off') + '</button><div id="pickCtl"></div>';
    if (S.pickSecs) KruMenu.timer($('pickCtl'), S.pickSecs, function (v) { S.pickSecs = v; if (pickEnd) { pickEnd = Date.now() + v * 1000; pickLeft = v; } save(); render(); }, { min: pk.min, max: pk.max });
    $('gameRow').innerHTML = '<button class="btn" data-t="game" aria-pressed="' + !!S.minutes + '">' + (S.minutes ? 'On' : 'Off') + '</button><div id="gameCtl"></div>';
    if (S.minutes) KruMenu.stepper($('gameCtl'), S.minutes, function (v) { S.minutes = v; S.gameLeft = v * 60; S.timeUp = false; lastTick = Date.now(); save(); render(); }, { min: g.min, max: g.max, step: g.step, unit: ' min', label: 'minutes' });
  }
  function openMenu() { disarm(); renderMenu(); $('menuBack').hidden = false; }
  $('answerRow').addEventListener('click', function (e) {
    if (!e.target.closest('[data-t]')) return;
    S.answerSecs = S.answerSecs ? 0 : CFG.answerTimer.default;
    if (S.step === 'question' || S.step === 'bonus') { if (!S.shown && !waiting) startAnswerClock(); else answerEnd = 0; }
    save(); renderMenu(); render();
  });
  $('pickRow').addEventListener('click', function (e) {
    if (!e.target.closest('[data-t]')) return;
    S.pickSecs = S.pickSecs ? 0 : CFG.pickTimer.default;
    pickEnd = 0; pickLeft = S.pickSecs;
    if (S.step === 'pick' && !flip) armPick();
    save(); renderMenu(); render();
  });
  $('gameRow').addEventListener('click', function (e) {
    if (!e.target.closest('[data-t]')) return;
    S.minutes = S.minutes ? 0 : CFG.gameTimer.default; S.gameLeft = S.minutes * 60; S.timeUp = false; lastTick = Date.now();
    save(); renderMenu(); render();
  });
  // ---------- game rules: each opens a card that says what it does ----------
  var RULES = {
    typhoon: {
      name: 'Typhoon', icon: ICON.typhoon,
      text: 'The Typhoon square takes points from the team that opens it. Half takes half of their score. All takes every point. A Shield blocks it.',
      value: function () { return S.typhoon === 'all' ? 'All' : 'Half'; },
      choices: [['half', 'Lose half'], ['all', 'Lose all']], current: function () { return S.typhoon; }, set: function (v) { S.typhoon = v; },
    },
    pass: {
      name: 'Pass on miss', icon: ICON.goagain,
      text: 'Tap "Pass it on" before Reveal and the next team gets one try at the same question.',
      value: function () { return S.passOnMiss ? 'On' : 'Off'; }, on: function () { return !!S.passOnMiss; },
      choices: [['', 'Off'], ['1', 'On']], current: function () { return S.passOnMiss ? '1' : ''; }, set: function (v) { S.passOnMiss = !!v; },
    },
    who: {
      name: 'Who answers', icon: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3.500-7 8-7s8 2 8 7"/>', '#c4b0ff'),
      text: 'A spinner picks one student from the team for each question. Everyone has a turn before anyone repeats.',
      value: function () { return S.who ? 'On' : 'Off'; }, on: function () { return !!S.who; },
      choices: [['', 'Off'], ['1', 'On']], current: function () { return S.who ? '1' : ''; }, set: function (v) { S.who = !!v; },
    },
    mini: {
      name: 'Mini Games', button: 'Mini Game settings', icon: svg('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>', '#ff9ec7'),
      text: 'Quick games for bonus points, with no English. One comes after every round, or every few rounds.',
      value: function () { return S.mini.set.on ? 'On' : 'Off'; }, on: function () { return !!S.mini.set.on; },
    },
    how: { name: 'How to play', icon: svg('<circle cx="12" cy="12" r="9"/><path d="M9.500 9a2.500 2.500 0 1 1 3.500 2.300c-.800.400-1 .900-1 1.700M12 17v.100"/>', '#ffd166') },
  };
  var ruleOpen = '';
  function renderInfo() {
    var r = RULES[ruleOpen];
    $('infoIcon').innerHTML = r.icon;
    $('infoTitle').textContent = r.name;
    $('infoText').textContent = r.text;
    $('infoChoices').innerHTML = r.choices
      ? r.choices.map(function (c) { return '<button class="btn" data-v="' + c[0] + '" aria-pressed="' + (r.current() === c[0]) + '">' + c[1] + '</button>'; }).join('')
      : '<button class="btn gold" data-mini>' + r.button + '</button>';
  }
  function closeInfo() { $('infoBack').hidden = true; }
  $('ruleRow').addEventListener('click', function (e) {
    var b = e.target.closest('[data-r]');
    if (!b) return;
    if (b.dataset.r === 'how') { closeMenu(); (INTRO_ALL.length > INTRO.length ? KruIntro.menu : KruIntro.show)(INTRO_ALL, { title: 'Typhoon' }); return; }
    ruleOpen = b.dataset.r; renderInfo(); $('infoBack').hidden = false;
  });
  $('infoChoices').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-mini')) {
      closeInfo(); closeMenu();
      KruMini.openSettings(S.mini, function () {
        save();
        // switched off while its card is up: drop the card
        if (S.step === 'break' && !S.mini.active && !S.mini.set.on) skipCard();
      }, CFG.mini);
      return;
    }
    RULES[ruleOpen].set(b.dataset.v);
    save(); renderInfo(); renderMenu(); render();
    if (!S.started) startTiers();
  });
  $('infoDone').addEventListener('click', closeInfo);
  $('infoBack').addEventListener('click', function (e) { if (e.target === this) closeInfo(); });

  // ---------- power-ups: one of each per team per game ----------
  var PW = {
    fifty: ['50/50', 'Hide two wrong answers'],
    time: ['+20 s', 'More time to answer'],
    free: ['Free Play', 'Counts as right: pick a square'],
    risk: ['Risk it', 'Points square doubles, or lose 30'],
  };
  function openPw() {
    if (S.step !== 'question' || S.shown) return;
    var q = question(), me = picker();
    $('pwTitle').textContent = me.name + ': power-ups';
    $('pwGrid').innerHTML = L.POWERS.map(function (p) {
      var used = L.powerUsed(S.powers, me.id, p), why = '';
      if (used) why = 'Used';
      else if (p === 'fifty' && (!L.fiftyPool(q).length || S.gone.length)) why = 'Not for this question';
      else if (p === 'time' && !S.answerSecs) why = 'Needs the answer timer';
      var on = p === 'risk' && S.risk && !used, label = p === 'time' ? '+' + CFG.powers.time + ' s' : PW[p][0];
      return '<button class="btn pw ' + p + (on ? ' on' : '') + (used ? ' used' : '') + '" data-pw="' + p + '"' + (why ? ' disabled' : '') + ' aria-pressed="' + on + '">' + ICON[p] + '<b>' + label + (on ? ': ON' : '') + '</b><small>' + (why || PW[p][1]) + '</small></button>';
    }).join('');
    $('pwBack').hidden = false;
  }
  function closePw() { $('pwBack').hidden = true; }
  $('pwClose').addEventListener('click', closePw);
  $('pwBack').addEventListener('click', function (e) { if (e.target === this) closePw(); });
  $('pwGrid').addEventListener('click', function (e) {
    var b = e.target.closest('[data-pw]');
    if (!b || b.disabled) return;
    unlockAudio(); closePw();
    var p = b.dataset.pw, me = picker();
    if (p === 'fifty') {
      S.gone = L.fifty(question(), Math.random); S.powers = L.usePower(S.powers, me.id, 'fifty');
      tone([523, 392], 0.1, 0.2, 0.3); KruFx.flash({ art: ICON.fifty, title: '50/50!', sub: 'Two wrong answers are gone', mood: 'magic' }); save(); render();
    } else if (p === 'time') {
      answerLeft = Math.max(0, answerLeft) + CFG.powers.time; answerEnd = Date.now() + answerLeft * 1000;
      S.powers = L.usePower(S.powers, me.id, 'time');
      tone([660, 880, 1047], 0.08, 0.2, 0.3); KruFx.flash({ art: ICON.time, title: '+' + CFG.powers.time + ' seconds', sub: me.name, mood: 'magic' }); save(); render();
    } else if (p === 'risk') {
      S.risk = !S.risk;
      if (S.risk) { tone([392, 523, 659], 0.08, 0.2, 0.3); KruFx.flash({ art: ICON.risk, title: 'RISK IT!', sub: 'Double on a points square. Wrong: lose ' + CFG.powers.riskLoss, mood: 'boom' }); }
      save(); render();
    } else if (p === 'free') {
      S.history = L.remember(S.history, S);
      S.powers = L.usePower(S.powers, me.id, 'free'); save();
      show({ art: ICON.free, title: 'FREE PLAY!', sub: me.name + ' counts as right', mood: 'good', then: function () { judge(true, true); } });
    }
  });
  $('more').addEventListener('click', openMenu);
  $('menuClose').addEventListener('click', closeMenu);
  $('menuBack').addEventListener('click', function (e) { if (e.target === this) closeMenu(); });
  $('newGame').addEventListener('click', function () {
    var btn = this;
    if (!btn.classList.contains('armed')) { btn.classList.add('armed'); btn.textContent = 'Tap again to confirm'; setTimeout(disarm, 3500); return; }
    clearTimeout(flipTimer); flip = null; peeking = false; answerEnd = 0; pickEnd = 0;
    waiting = false; holdAsk = false; pendingAsk = false; clockHeld = false; who = ''; skipNotes = [];
    KruMini.close();
    S.scores = {};
    S = fresh(S);
    S.introDone = true;
    closeMenu(); save(); render(); startTiers();
  });

  function fresh(old) {
    var d = CFG.defaults, o = old || {};
    return {
      v: 2, bank: o.bank || BANKS[0].id, started: false, step: 'start', grid: o.grid || d.grid, tiersOn: o.tiersOn || {}, who: o.who === undefined ? d.who : o.who, mpicked: {}, powers: {}, gone: [], risk: false, skip: {},
      typhoon: o.typhoon || d.typhoon, passOnMiss: o.passOnMiss === undefined ? d.passOnMiss : o.passOnMiss,
      answerSecs: o.answerSecs === undefined ? d.answerSecs : o.answerSecs, pickSecs: o.pickSecs === undefined ? d.pickSecs : o.pickSecs, minutes: o.minutes === undefined ? d.minutes : o.minutes,
      gameLeft: 0, timeUp: false, scores: {}, shields: {}, opened: {}, used: [], q: null, bonusQ: null, pending: null,
      shown: false, rot: 0, turn: 0, passed: false, history: [], introDone: false, stats: { t: {}, m: {} }, ans: null,
      rounds: 0, mini: KruMini.fresh(o.mini, CFG.mini), seenRules: o.seenRules || {},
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

  /** The questions for this game: Unit 7 pronouns (the built-in bank, also with no choice), or any pack picked on the Sets
   *  screen (a lesson unit or one of its sets, Quiz Grand Prix, Battle of Wits topics, the Sheet). */
  function loadQuestions(session) {
    var key = session.setKey || (session.unit ? 'unit' : 'u7');
    if (key === 'u7') return loadBank(BANKS[0].id);
    var level = session.level || 'M.2';
    return Promise.all([KruQuiz.load(level, session), key === 'bank' ? getJson('/games/race-board/content.json') : null]).then(function (got) {
      var qs = got[1] && got[1].questions ? got[1].questions[got[1].questions[level] ? level : 'M.2'] || [] : [];
      var deck = L.deckFor(key, { unit: got[0].unit, builtIn: got[0].builtIn, fromSheet: got[0].fromSheet, bank: qs });
      if (!deck.length) throw new Error('bank:This question set has no questions for this class');
      QUESTIONS = deck; BYID = {};
      QUESTIONS.forEach(function (q) { BYID[q.id] = q; });
      S.bank = key;
    });
  }

  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') tick(); });
  window.addEventListener('resize', function () { if (S) fit(); });
  window.addEventListener('pagehide', function () { clearInterval(clock); clearTimeout(flipTimer); });
  window.addEventListener('pageshow', function () { clearInterval(clock); clock = setInterval(tick, 200); });
  Kru.onTeams(function () { if (S) render(); });
  Kru.onFinishRequest(function () {
    // the Sheet gets place points; the hundreds stay in the game. Mini Game points are written out in Notes.
    var notes = S ? KruMini.notes(S.mini.awards, function (id) { var t = team(id); return t ? 'T' + Kru.teamNo(t) : id; }) : '';
    Kru.finish(L.placePoints(S ? S.scores : {}, ids(), CFG ? CFG.placePoints : []), notes || undefined, S ? S.stats : undefined);
  });

  var loading = Promise.all([getJson('config.json'), getJson('banks/index.json'), getJson('banks/schema.json'), getJson('content.json')]);
  Kru.ready(function (session) {
    SESSION = session;
    loading.then(function (got) {
      CFG = got[0]; BANKS = got[1]; SCHEMA = got[2]; INTRO_ALL = got[3].intro; INTRO = INTRO_ALL.filter(function (s) { return !s.later; });
      players = Kru.allTeams().filter(function (t) { return !t.teacher; }).slice(0, CFG.teams.max);
      var saved = session.resume;
      S = saved && saved.v === 2 && CFG.grids[saved.grid] ? saved : fresh();
      if (S.pickSecs === undefined) S.pickSecs = CFG.defaults.pickSecs; // a game saved before the square timer
      S.mini = KruMini.fix(S.mini, CFG.mini); S.rounds = S.rounds || 0; // a game saved before Mini Games
      if (S.wild) S.mini.due = true; // an older game's surprise one that was waiting
      delete S.wild; delete S.wildUsed;
      S.seenRules = S.seenRules || {};
      var minis = KruMini.load(session.level || 'M.2', session.unit).then(function (c) { MINI = c; }).catch(function () {}); // never blocks the game
      return Promise.all([loadQuestions(session), minis]).then(function () {
        if (S.started) under = L.layout(grid(), S.opened, Math.random);
        startAnswerClock(); armPick();
        KruEnd.setup({ standings: function () { return players.map(function (t) { return { name: t.name, points: pts(t.id) }; }); } });
        render(); startTiers();
        clearInterval(clock); lastTick = Date.now(); clock = setInterval(tick, 200);
        if (!S.introDone) KruTitle.run(Object.assign(window.KruTitleTY(ICON), { slides: INTRO })).then(function () { S.introDone = true; save(); });
        if (S.mini.active) startBreak(); // closed in the middle of a Mini Game
      });
    }).catch(function (e) {
      var why = String(e && e.message).indexOf('bank:') === 0 ? 'The question bank has a mistake: ' + e.message.slice(5) : 'Could not load the game. Close it and open it again.';
      $('stage').innerHTML = '<div class="ty-msg"><p class="sub">' + esc(why) + '</p></div>';
    });
  });
})();

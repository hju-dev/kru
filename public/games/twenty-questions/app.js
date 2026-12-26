/* 20 Questions: Henry thinks of the answer; the board shows only the category. Teams (or the whole
   class, in Solo) count down their questions. Got it! -> the winner gets a point for every question left.
   Optional (⋯ menu, Henry Nov 10): a timer (−15 / +15, resets each round) and a name picker that spins to choose
   the student who asks the next question (no repeats until everyone has had a turn).
   Dec 26: "Secret word" (before the first question) gives Henry a word from words.json behind a stop-mirroring gate,
   with Shuffle. It never goes on the board until the round is over, and is never restored after a reload.
   Nov 24: the picked student shows BIG on the main screen (S.cur), under "It's a… PLACE". "Next student −1" counts the
   question for that student's team (or the class) and spins the next student; "Free question" spins the next
   student WITHOUT taking a question away (when the answer to a yes/no question isn't known). */
(function () {
  'use strict';
  var COLORS = ['#FFB703', '#FF6B6B', '#2EC4B6', '#A7D129', '#9B7BFF', '#4CC9F0', '#FF9EC7', '#FFB27A', '#7CE0B3', '#E8D38C'];
  var CLASS = 'class'; // the shared counter in Solo mode
  var $ = function (id) { return document.getElementById(id); };

  var CATS = ['Person', 'Place', 'Thing', 'Idea', 'Any noun'];
  var INTRO = [];
  var solo = false;
  var duel = false;    // 1-on-1: duel.js runs the screen
  var teams = [];      // group: the teams; solo: every student (for picking the winner)
  var S = null;        // saved: { v, total, round, cat, left: {id: n}, winner, done, pts, log, opts, asked, cur, introDone }
  var audio = null;
  var tLeft = 0, tTotal = 0, running = false, endAt = 0, timer = 0;
  var WORDS = null, keep = { words: [] }, level = 'M.2', draft = null; // the secret word being looked at

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }
  function save() { Kru.saveState(S); }
  function pts(id) { return S.pts[id] || 0; }
  function team(id) { return teams.find(function (t) { return t.id === id; }); }
  function counters() { return solo ? [CLASS] : teams.map(function (t) { return t.id; }); }
  function left(id) { return S.left[id] == null ? S.total : S.left[id]; }
  function anyAsked() { return counters().some(function (id) { return left(id) < S.total; }); }
  function allOut() { return counters().every(function (id) { return left(id) <= 0; }); }

  // ---------- sound (after a tap) ----------
  function unlockAudio() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {}
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
    } catch (e) {}
  }
  function tone(freqs, gap) {
    if (!audio) return;
    try {
      freqs.forEach(function (f, i) {
        var t = audio.currentTime + i * (gap || 0.14), o = audio.createOscillator(), g = audio.createGain();
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.35);
      });
    } catch (e) {}
  }

  // ---------- render ----------
  function render() {
    $('info').textContent = 'Round ' + S.round + ' · ' + S.total + ' questions' + (solo ? ' · whole class' : '');
    $('cat').textContent = S.cat || '?';
    // "It's a PERSON", "It's an IDEA", "It could be ANY NOUN"
    $('its').textContent = !S.cat ? "It's a…" : S.cat === 'Any noun' ? 'It could be…' : /^[AEIOU]/i.test(S.cat) ? "It's an…" : "It's a…";
    $('cat').classList.toggle('none', !S.cat);
    // round over: the secret word takes the category's place, so the result needs no extra line
    if (S.done && S.word) { $('its').textContent = 'It was…'; $('cat').textContent = S.word; }
    $('cats').innerHTML = CATS.concat(['Random']).map(function (c) {
      return '<button class="btn" data-cat="' + esc(c) + '" aria-pressed="' + (c === S.cat) + '">' + esc(c) + '</button>';
    }).join('');
    $('cats').hidden = S.done || anyAsked() || !!(S.opts.picker && S.cur); // choose before the first question
    $('secretBtn').hidden = !WORDS || $('cats').hidden; // same moment as the categories: before the first question
    $('soloCount').hidden = !solo || !!S.done; // the result line says it, and both don't fit
    if (solo) {
      $('soloLeft').textContent = Math.max(0, left(CLASS));
      $('soloCount').classList.toggle('low', left(CLASS) <= 3);
    }
    var res = $('result');
    if (S.done) {
      var w = S.winner && team(S.winner);
      var q = S.done.left + ' question' + (S.done.left === 1 ? '' : 's');
      if (S.winner === CLASS) res.textContent = 'The whole class got it with ' + q + ' left! +' + S.done.points + ' for everyone';
      else res.textContent = w ? w.name + ' got it with ' + S.done.left + ' question' + (S.done.left === 1 ? '' : 's') + ' left! +' + S.done.points
        : 'Nobody got it this time!';
      res.hidden = false;
    } else res.hidden = true;
    $('gotIt').hidden = !!S.done;
    $('newRound').hidden = !S.done;
    $('minusClass').hidden = !solo || !!S.done;
    $('minusClass').disabled = left(CLASS) <= 0;
    // Solo: the winners so far go here; Group: a short reminder once the round has a category
    if (!solo) $('hint').textContent = S.done || !S.cat ? '' : S.opts.picker ? 'Next student −1 counts it.' : 'Tap a team for each question it asks.';
    renderStrip();
    $('totalOut').textContent = S.total;
    $('undo').disabled = !S.log.length;
    // optional timer + name picker
    $('clock').hidden = !S.opts.timer;
    // Solo with the timer plus the picker or the Secret word button: a shorter label, so the row fits the phone
    $('minusClass').textContent = S.opts.timer && (S.opts.picker || !$('secretBtn').hidden) ? 'Asked −1' : 'Question asked −1';
    $('pick').hidden = !S.opts.picker || !!S.done;
    $('pick').textContent = S.cur ? '🎯 Next student −1' : '🎯 Who asks?';
    $('free').hidden = !S.opts.picker || !S.cur || !!S.done;
    if (S.opts.picker) $('minusClass').hidden = true; // "Next student −1" does the counting
    $('asker').hidden = !(S.opts.picker && S.cur && !S.done) && !spinning;
    if (S.cur && !spinning) {
      $('askerName').textContent = S.cur.nick;
      $('askerTeam').textContent = solo ? '' : S.cur.teamName + ' · ' + Math.max(0, left(S.cur.teamId)) + ' left';
    }
    $('timerOpt').textContent = 'Timer: ' + (S.opts.timer ? 'ON' : 'off');
    $('timerOpt').setAttribute('aria-pressed', String(!!S.opts.timer));
    $('secsOut').textContent = fmt(S.opts.secs);
    $('secsLess').disabled = S.opts.secs <= 15;
    $('secsMore').disabled = S.opts.secs >= 600;
    $('pickOpt').textContent = 'Name picker (who asks): ' + (S.opts.picker ? 'ON' : 'off');
    $('pickOpt').setAttribute('aria-pressed', String(!!S.opts.picker));
    renderClock();
  }

  // ---------- the secret word: the TV must not see it, so it sits between two mirroring screens ----------
  function newWord() {
    var list = WORDS[level], cur = draft && draft.w;
    var x = KruTQ.another(list, keep.words, cur);
    if (!x) { // every word of this level has been played: start the list again
      var ids = list.map(function (o) { return o.w; });
      keep.words = keep.words.filter(function (w) { return ids.indexOf(w) < 0; });
      x = KruTQ.another(list, keep.words, cur);
    }
    return x;
  }
  function secretScreen(step) {
    var P = KruPair, html = '';
    if (step === 'gate') html = P.cover('Stop mirroring first',
      '<p>The secret word comes next. The TV must not see it.</p><p>Control Center → Screen Mirroring → <b>Stop Mirroring</b></p>',
      P.btn('cancel', 'Cancel') + P.btn('show', 'Show the word', 'gold'));
    else if (step === 'word') html = P.cover('<span class="secret">' + esc(draft.w) + '</span>', '<p>' + esc(draft.c) + '</p>' +
      '<div class="acts">' + Object.keys(WORDS).filter(function (k) { return /^M/.test(k); }).map(function (l) {
        return '<button class="btn" data-level="' + l + '" aria-pressed="' + (l === level) + '">' + l + '</button>';
      }).join('') + '</div>', P.btn('shuffle', '🔀 Shuffle') + P.btn('done', 'Hide the word', 'gold'));
    else html = P.cover('Word hidden', '<p>Mirror your phone again, then show the board.</p>', P.btn('cancel', 'Show the board', 'gold'));
    $('secretBack').innerHTML = html;
    $('secretBack').hidden = false;
  }
  function closeSecret() { $('secretBack').hidden = true; $('secretBack').innerHTML = ''; draft = null; }
  $('secretBack').addEventListener('click', function (e) {
    var lv = e.target.closest('[data-level]');
    if (lv) { level = S.wordLevel = lv.dataset.level; save(); draft = newWord(); secretScreen('word'); return; }
    var b = e.target.closest('[data-act]');
    if (!b) return;
    unlockAudio();
    var act = b.dataset.act;
    if (act === 'show') {
      // tapped again before the first question: the same word comes back
      draft = WORDS[level].filter(function (x) { return x.w === S.word; })[0] || newWord();
      secretScreen('word');
    } else if (act === 'shuffle') { draft = newWord(); secretScreen('word'); }
    else if (act === 'done') {
      S.word = draft.w; S.cat = draft.c;
      if (keep.words.indexOf(draft.w) < 0) keep.words.push(draft.w);
      Kru.saveKeep(keep); save();
      draft = null; render(); secretScreen('mirror');
    } else closeSecret();
  });
  // leaving the app must not leave the word on screen for when it comes back mirrored
  document.addEventListener('visibilitychange', function () { if (draft && document.visibilityState === 'hidden') closeSecret(); });

  // ---------- optional timer ----------
  function fmt(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function renderClock() {
    $('digits').textContent = fmt(tLeft);
    $('digits').className = 'digits' + (tLeft <= 0 ? ' done' : tLeft <= 10 && running ? ' warn' : '');
    $('go').textContent = running ? 'Pause' : tLeft <= 0 ? 'Again' : tLeft < tTotal ? 'Resume' : 'Start';
  }
  function tick() {
    if (!running) return;
    tLeft = (endAt - Date.now()) / 1000;
    if (tLeft <= 0) { tLeft = 0; running = false; clearInterval(timer); tone([880, 660, 990], 0.2); toast("Time's up!", false); }
    renderClock();
  }
  function stopTimer() { if (running) tLeft = Math.max(0, (endAt - Date.now()) / 1000); running = false; clearInterval(timer); }
  function resetTimer() { stopTimer(); tTotal = tLeft = S.opts.secs; renderClock(); }
  $('go').addEventListener('click', function () {
    unlockAudio();
    if (running) { stopTimer(); renderClock(); return; }
    if (tLeft <= 0) tLeft = tTotal;
    running = true; endAt = Date.now() + tLeft * 1000;
    clearInterval(timer); timer = setInterval(tick, 200); renderClock();
  });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') tick(); });

  // ---------- optional name picker: who asks the next question ----------
  /** Students who can ask: everyone (Solo) or members of teams that still have questions (Group). */
  function askers() {
    var list = [];
    teams.forEach(function (t) {
      if (!solo && left(t.id) <= 0) return;
      t.members.forEach(function (m) { list.push({ key: t.id + ':' + m.no + ':' + m.nick, nick: m.nick, team: t }); });
    });
    return list;
  }
  var spinning = false;
  function pickName() {
    if (spinning) return;
    if (!S.cat) { toast('Choose the category first.', false); return; }
    var all = askers();
    if (!all.length) { toast('Nobody has any questions left.', false); return; }
    unlockAudio();
    var fresh = all.filter(function (a) { return S.asked.indexOf(a.key) < 0; });
    if (!fresh.length) { S.asked = []; fresh = all.slice(); toast('Everyone has had a turn: starting again.', false); }
    var chosen = fresh[Math.floor(Math.random() * fresh.length)];
    S.asked.push(chosen.key);
    $('asker').hidden = false; $('asker').classList.remove('landed'); $('asker').classList.add('spin');
    $('askerTeam').textContent = '';
    var steps = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 14 + Math.floor(Math.random() * 5), k = 0;
    spinning = true;
    (function step() {
      if (k < steps) {
        $('askerName').textContent = all[Math.floor(Math.random() * all.length)].nick;
        tone([420 + (k % 4) * 70], 0); k++;
        setTimeout(step, 45 + k * k * 0.6);
        return;
      }
      spinning = false;
      S.cur = { key: chosen.key, nick: chosen.nick, teamId: chosen.team.id, teamName: chosen.team.name };
      save();
      $('asker').classList.remove('spin'); $('asker').classList.add('landed');
      tone([784, 1047], 0.12);
      render();
    })();
  }
  /** The student just asked a question (yes/no was answered): it counts, then the next student is picked. */
  $('pick').addEventListener('click', function () {
    if (spinning) return;
    if (S.cur && !S.done) {
      var id = solo ? CLASS : S.cur.teamId;
      if (left(id) > 0) ask(id); // takes one question away, with an Undo toast
    }
    pickName();
  });
  /** Free question: the answer wasn't known, so nobody loses a question; just the next student. */
  $('free').addEventListener('click', function () {
    if (spinning) return;
    toast('Free question: nobody loses a guess.', false);
    pickName();
  });
  function renderStrip() {
    var strip = $('strip');
    if (solo) {
      // Solo: winners so far as one small line where the hint goes (never squashes the board)
      // Whole class: everybody wins together and gets the same points
      var each = teams.length ? Math.max.apply(null, teams.map(function (t) { return pts(t.id); })) : 0;
      $('hint').innerHTML = each ? '★ Whole class: <b>' + each + '</b> points each' : '';
      strip.hidden = true;
      return;
    }
    strip.hidden = false;
    strip.innerHTML = teams.map(function (t, i) {
      var n = Math.max(0, left(t.id));
      var cls = (S.done && S.winner === t.id ? ' won' : '') + (n <= 0 ? ' out' : n <= 3 ? ' low' : '');
      return '<button class="tile' + cls + '" data-t="' + esc(t.id) + '" style="--c:' + COLORS[i % COLORS.length] + '" aria-label="' + esc(t.name) + ': ' + n + ' questions left. Tap when they ask one">' +
        '<span class="tn">' + Kru.badge(t, COLORS[i % COLORS.length]) + '</span><span class="left">' + (n <= 0 ? 'Out' : n) + '</span><span class="tp">' + pts(t.id) + ' pts</span></button>';
    }).join('');
  }

  // ---------- questions ----------
  function ask(id) {
    if (S.done) return;
    if (!S.cat) { toast('Choose the category first.', false); return; }
    if (left(id) <= 0) { toast((solo ? 'No' : team(id).name + ' has no') + ' questions left.', false); return; }
    unlockAudio();
    S.left[id] = left(id) - 1;
    S.log.push({ k: 'q', t: id });
    save();
    tone(left(id) <= 3 ? [440] : [660], 0);
    render();
    var who = solo ? 'Class' : team(id).name;
    toast(who + ': ' + Math.max(0, left(id)) + ' left', true);
    if (allOut()) toast('Nobody has any questions left! Tap Got it! → Nobody got it.', false);
  }
  function undo() {
    var L = S.log.pop();
    if (!L) return;
    if (L.k === 'q') S.left[L.t] = left(L.t) + 1;
    else if (L.k === 'win') {
      if (L.all) teams.forEach(function (t) { S.pts[t.id] = pts(t.id) - L.d; Kru.score(t.id, -L.d, 'undo'); });
      else if (L.t) { S.pts[L.t] = pts(L.t) - L.d; Kru.score(L.t, -L.d, 'undo'); }
      S.done = null; S.winner = null;
    }
    save();
    render();
    $('toast').hidden = true;
  }
  var toastTimer = 0;
  function toast(text, canUndo) {
    $('toastText').textContent = text;
    $('toastUndo').hidden = !canUndo;
    $('toast').hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { $('toast').hidden = true; }, 3500);
  }

  // ---------- winner ----------
  function openWin() {
    if (solo) {
      // Whole class mode: the entire class wins together, so everybody gets the points
      var n = Math.max(1, Math.max(0, left(CLASS)));
      $('winTitle').textContent = 'The whole class got it?';
      $('winList').innerHTML = '<button class="btn gold" data-w="' + CLASS + '">🎉 Yes! +' + n + ' for every student</button>';
      $('winBack').hidden = false;
      return;
    }
    var list = solo ? teams.slice().sort(function (a, b) { return (a.members[0].no || 0) - (b.members[0].no || 0); }) : teams;
    $('winTitle').textContent = solo ? 'Who got it? Tap the student.' : 'Which team got it?';
    $('winList').innerHTML = list.map(function (t) {
      var m = t.members[0];
      var label = solo && m ? m.no + ' · ' + t.name : t.name + ' (' + Math.max(0, left(t.id)) + ' left)';
      return '<button class="btn" data-w="' + esc(t.id) + '">' + esc(label) + '</button>';
    }).join('');
    $('winBack').hidden = false;
  }
  function winAll() {
    unlockAudio();
    var n = Math.max(0, left(CLASS));
    var points = Math.max(1, n); // at least 1 point for getting it
    teams.forEach(function (t) { S.pts[t.id] = pts(t.id) + points; Kru.score(t.id, points, 'the class guessed it'); });
    S.winner = CLASS;
    S.done = { left: n, points: points };
    S.log.push({ k: 'win', all: true, d: points });
    save();
    $('winBack').hidden = true;
    tone([523, 659, 784, 1047], 0.12);
    render();
  }
  function win(id) {
    if (solo) { winAll(); return; }
    unlockAudio();
    var n = Math.max(0, solo ? left(CLASS) : left(id));
    var points = Math.max(1, n); // at least 1 point for getting it
    S.pts[id] = pts(id) + points;
    S.winner = id;
    S.done = { left: n, points: points };
    S.log.push({ k: 'win', t: id, d: points });
    Kru.score(id, points, 'guessed it');
    save();
    $('winBack').hidden = true;
    tone([523, 659, 784, 1047], 0.12);
    render();
  }
  function nobody() {
    S.winner = null;
    S.done = { left: 0, points: 0 };
    S.log.push({ k: 'win', t: null, d: 0 });
    save();
    $('winBack').hidden = true;
    render();
  }
  function newRound() {
    resetTimer();
    S.round++;
    S.cat = null; S.word = null; S.left = {}; S.winner = null; S.done = null; S.cur = null;
    S.log = S.log.filter(function (L) { return L.k === 'win'; }); // can't undo questions from old rounds
    save();
    render();
  }

  // ---------- buttons ----------
  $('cats').addEventListener('click', function (e) {
    var b = e.target.closest('[data-cat]');
    if (!b) return;
    unlockAudio();
    var c = b.dataset.cat;
    S.word = null; // a category picked by hand: Henry's own word
    S.cat = c === 'Random' ? CATS[Math.floor(Math.random() * CATS.length)] : c;
    save();
    tone([784, 988], 0.1);
    render();
  });
  $('secretBtn').addEventListener('click', function () { secretScreen('gate'); });
  $('strip').addEventListener('click', function (e) { var b = e.target.closest('[data-t]'); if (b) ask(b.dataset.t); });
  $('minusClass').addEventListener('click', function () { ask(CLASS); });
  $('gotIt').addEventListener('click', function () { if (!S.cat) { toast('Choose the category first.', false); return; } openWin(); });
  $('winList').addEventListener('click', function (e) { var b = e.target.closest('[data-w]'); if (b) win(b.dataset.w); });
  $('nobody').addEventListener('click', nobody);
  $('winClose').addEventListener('click', function () { $('winBack').hidden = true; });
  $('newRound').addEventListener('click', newRound);
  $('toastUndo').addEventListener('click', undo);

  // ---------- ⋯ menu ----------
  function closeMenu() { $('menuBack').hidden = true; }
  function disarm() { $('resetScores').classList.remove('armed'); $('resetScores').textContent = 'New Game'; }
  $('more').addEventListener('click', function () { if (duel) { disarm(); $('menuBack').hidden = false; return; } disarm(); render(); $('teamsBtn').hidden = solo || !window.KruRoster || !teams.length; $('menuBack').hidden = false; });
  // Nov 26: a tap on a team tile takes a question, so the team roster opens from Settings (team tabs inside it)
  $('teamsBtn').addEventListener('click', function () {
    $('menuBack').hidden = true;
    KruRoster.open(teams[0].id, { color: function (x) { var i = teams.map(function (o) { return o.id; }).indexOf(x); return COLORS[(i < 0 ? 0 : i) % COLORS.length]; }, teams: teams.map(function (t) { return t.id; }) });
  });
  Kru.onTeams(function () { render(); });
  $('menuClose').addEventListener('click', closeMenu);
  $('menuBack').addEventListener('click', function (e) { if (e.target === this) closeMenu(); });
  document.querySelectorAll('[data-q]').forEach(function (b) {
    b.addEventListener('click', function () {
      S.total = Math.max(1, Math.min(100, S.total + Number(b.dataset.q)));
      if (!anyAsked() && !S.done) S.left = {}; // nobody has asked yet: use it now
      save();
      render();
    });
  });
  $('undo').addEventListener('click', function () { undo(); closeMenu(); });
  $('timerOpt').addEventListener('click', function () { S.opts.timer = !S.opts.timer; if (!S.opts.timer) stopTimer(); save(); render(); });
  function setSecs(d) { S.opts.secs = Math.max(15, Math.min(600, S.opts.secs + d)); save(); resetTimer(); render(); }
  $('secsLess').addEventListener('click', function () { setSecs(-15); });
  $('secsMore').addEventListener('click', function () { setSecs(15); });
  $('pickOpt').addEventListener('click', function () { S.opts.picker = !S.opts.picker; save(); render(); });
  $('howTo').addEventListener('click', function () { if (duel) return; closeMenu(); showIntro(); });
  $('resetScores').addEventListener('click', function () {
    if (duel) return;
    var btn = this;
    if (!btn.classList.contains('armed')) {
      btn.classList.add('armed'); btn.textContent = 'Tap again to confirm';
      setTimeout(disarm, 3500);
      return;
    }
    teams.forEach(function (t) { if (pts(t.id)) Kru.score(t.id, -pts(t.id), 'reset'); });
    S.pts = {}; S.log = [];
    save(); closeMenu(); render();
  });
  function showIntro() { return KruIntro.show(INTRO, { title: '20 Questions' }); }

  Kru.onFinishRequest(function () {
    // Group: every team gets a row. Solo: only students who won points (games.json "results": "scored-solo").
    Kru.finish(teams.map(function (t) { return { teamId: t.id, points: pts(t.id) }; }));
  });

  var contentReady = fetch('content.json').then(function (r) { return r.json(); });
  Kru.ready(function (session) {
    duel = session.mode === 'tool' || /[?&]duel=1/.test(location.search);
    contentReady.then(function (content) {
      if (duel) return fetch('words.json').then(function (r) { return r.json(); }).then(function (words) { TQDuel.start(session, words, content); });
      CATS = content.categories || CATS;
      INTRO = content.intro || [];
      solo = session.mode === 'solo';
      // the teacher is thinking of the answer, so T. Henry doesn't play
      teams = session.teams.filter(function (t) { return t.members && t.members.length; });
      KruEnd.setup({ standings: function () { return teams.map(function (t) { return { name: t.name, points: pts(t.id), teacher: !!t.teacher }; }).filter(function (x) { return !solo || x.points > 0; }); } });
      var saved = session.resume;
      if (saved && saved.v === 1 && saved.solo === solo) S = saved;
      else S = { v: 1, solo: solo, total: 20, round: 1, cat: null, left: {}, winner: null, done: null, pts: {}, log: [], introDone: false };
      S.opts = S.opts || { timer: false, secs: 60, picker: true };
      S.asked = S.asked || [];
      S.cur = S.cur || null;
      tTotal = tLeft = S.opts.secs;
      render();
      level = S.wordLevel || (/^M\.[123]$/.test(session.level) ? session.level : 'M.2');
      if (session.keep && Array.isArray(session.keep.words)) keep = session.keep;
      // without the word list the game still works: Henry thinks of his own
      fetch('words.json').then(function (r) { return r.json(); }).then(function (words) { WORDS = words; render(); }).catch(function () {});
      if (!S.introDone) showIntro().then(function () { S.introDone = true; save(); });
    }).catch(function () {
      $('cat').textContent = 'Could not load. Close and open again.';
    });
  });
})();

/* Message Relay (Speaking, whole class, one co-op team): reported requests and commands.
   One card at a time. The Name Picker's spinner (KruPicker.member) chooses a Messenger, who says the reported sentence;
   Henry taps Correct / Almost / Miss; a Helper is picked after a Miss. Points are CLASS points (goal 24, max 32): every
   present student gets them, like 20 Questions' whole-class mode (one Kru.score per student, Undo takes them back).
   The cards come from the lesson pack the class was set up with (public/units/<id>.json, field "cards"); the rules are in relay.js. */
(function () {
  'use strict';
  var R = window.KruRelay;
  var PACK_FALLBACK = 'm3-u8-requests-commands'; // practice (?) only: made-up students, so no class and no unit is chosen
  var $ = function (id) { return document.getElementById(id); };

  var students = [];  // [{ id, name, no }] present students (solo teams)
  var byId = {};
  var pack = null;    // { id, title, goal, cards }
  var cards = [];
  var content = { intro: [], reminder: [] };
  var S = null;       // saved: KruRelay state + { started, introDone, packId }
  var cls = '';
  var audio = null;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function save() { Kru.saveState(S); }
  function nameOf(id) { return byId[id] ? byId[id].name : '?'; }
  function card() { return cards[S.i]; }

  // ---------- sound (only after a tap) ----------
  function unlock() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) {}
  }
  function tone(freqs, gap, dur, vol) {
    if (!audio) return;
    gap = gap || 0.12; dur = dur || 0.25; vol = vol || 0.25;
    try {
      freqs.forEach(function (f, i) {
        var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * gap;
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dur + 0.05);
      });
    } catch (e) {}
  }

  // ---------- class points: everyone present gets them (like 20 Questions, whole class) ----------
  function award(delta, why) {
    if (!delta) return;
    students.forEach(function (t) { Kru.score(t.id, delta, why); });
  }

  // ---------- screens ----------
  function reminderHtml() {
    return '<div class="remind-box">' + (content.reminder || []).map(function (r) {
      return '<div class="rrow"><b>' + esc(r[0]) + '</b><span>' + esc(r[1]) + '</span></div>';
    }).join('') + '</div>';
  }

  /** Shrinks the big text until the whole stage fits (no scrolling). */
  function fit(start, min) {
    var st = $('stage'), size = start, k = 1;
    var over = function () { return st.scrollHeight > st.clientHeight + 1 || st.scrollWidth > st.clientWidth + 1; };
    st.style.setProperty('--k', 1);
    st.style.setProperty('--fs', size);
    while (size > min && over()) { size -= 2; st.style.setProperty('--fs', size); }
    // fixed-size pieces (labels, chips, the start screen) shrink last, only when the big text is already at its minimum
    while (k > 0.7 && over()) { k = Math.round((k - 0.05) * 100) / 100; st.style.setProperty('--k', k); }
  }

  function progress() {
    $('prog').hidden = !S.started || !!S.noPack;
    var pct = Math.min(100, Math.round((S.pts / S.goal) * 100));
    $('fill').style.width = pct + '%';
    $('prog').classList.toggle('won', S.pts >= S.goal);
    $('ptxt').textContent = S.pts + ' / ' + S.goal + (S.pts > S.goal ? ' · max ' + cards.length * R.POINTS.correct : '');
    $('prog').setAttribute('aria-valuenow', String(S.pts));
    $('prog').setAttribute('aria-valuemax', String(S.goal));
  }

  function btn(act, label, cls2, disabled) {
    return '<button type="button" class="btn big ' + (cls2 || '') + '" data-act="' + act + '"' + (disabled ? ' disabled' : '') + '>' + label + '</button>';
  }

  function chip(role, id) {
    return '<span class="chip ' + role + '"><small>' + (role === 'helper' ? 'Helper' : 'Messenger') + '</small>' + esc(nameOf(id)) + '</span>';
  }

  function render() {
    var st = $('stage'), ctl = $('controls');
    var playing = S.started && !S.noPack && S.stage !== 'finished';
    $('logo').hidden = playing;
    $('grow').hidden = false;
    $('count').textContent = S.started && !S.noPack ? (S.stage === 'finished' ? cards.length : S.i + 1) + '/' + cards.length : '';
    $('undo').disabled = !S.hist.length;
    $('end').hidden = false;
    progress();

    if (S.noPack) {
      st.className = 'stage note';
      st.innerHTML = '<div class="msg"><b>No pack for this class</b>Message Relay uses the Unit 8 pack, which is for M.3/2 and M.3/3. Go back and choose one of those classes.</div>';
      ctl.innerHTML = '';
      return;
    }
    if (!students.length) {
      st.className = 'stage note';
      st.innerHTML = '<div class="msg"><b>No students here</b>Mark who is present on the team setup screen, then start again.</div>';
      ctl.innerHTML = '';
      return;
    }
    if (!S.started) {
      st.className = 'stage start';
      st.innerHTML = '<h1>Message <b>Relay</b></h1><p class="packname">' + esc(pack.title) + ' · ' + esc(cls) + ' · ' + students.length + ' students here</p>' +
        reminderHtml() + '<p class="goalline">Class goal: <b>' + S.goal + '</b> points · ' + cards.length + ' cards</p>';
      ctl.innerHTML = btn('start', 'Start ▶', 'gold');
      fit(30, 18);
      return;
    }
    if (S.stage === 'finished') {
      var won = S.pts >= S.goal;
      st.className = 'stage finish' + (won ? ' won' : '');
      st.innerHTML = '<h1>' + (won ? 'Class goal reached!' : 'Relay complete') + '</h1><div class="bigpts"><b>' + S.pts + '</b> / ' + S.goal + '</div>' +
        '<p class="goalline">' + (won ? 'Great teamwork, everyone.' : (S.goal - S.pts) + ' points short of the goal. Try again next time.') + '</p>';
      ctl.innerHTML = btn('finish', 'Save &amp; finish', 'gold');
      fit(40, 20);
      return;
    }

    var c = card(), stage = S.stage, who = '', body = '', model = '';
    var revealed = stage === 'model';
    who = '<div class="tagline">' + esc(c.who) + '</div>';
    body = '<div class="direct' + (revealed ? ' small' : '') + '">“' + esc(c.direct) + '”</div>';
    var status = '';
    if (stage === 'pick') status = '<div class="status">Who will say it?</div>';
    else if (stage === 'say') status = '<div class="status">' + chip('messenger', S.who) + ' says the reported sentence</div>';
    else if (stage === 'retry') status = '<div class="status almost">Almost! ' + chip('messenger', S.who) + ' tries once more</div>';
    else if (stage === 'hpick') status = '<div class="status miss">Miss. Who can help ' + esc(nameOf(S.who)) + '?</div>';
    else if (stage === 'help') status = '<div class="status">' + chip('helper', S.helper) + ' helps ' + esc(nameOf(S.who)) + '</div>';
    else if (stage === 'result' || stage === 'model') {
      var o = S.out || { pts: 0 };
      var by = o.by === 'helper' ? nameOf(S.helper) : o.by === 'messenger' ? nameOf(S.who) : '';
      status = '<div class="status ' + (o.pts ? 'good' : 'none') + '">' + (o.pts ? '+' + o.pts + ' for the class' + (by ? ' · ' + esc(by) : '') : 'No points this time') + '</div>';
    }
    if (revealed) {
      model = '<div class="model">' + esc(c.model) + '</div>';
      if (c.also_accept && c.also_accept.length) model += '<div class="also">Also OK: ' + c.also_accept.map(esc).join(' · ') + '</div>';
    }
    st.className = 'stage card ' + stage;
    st.innerHTML = who + body + model + status;

    var last = S.i + 1 >= cards.length;
    if (stage === 'pick') ctl.innerHTML = btn('pickm', 'Pick the Messenger', 'gold');
    else if (stage === 'say') ctl.innerHTML = btn('correct', 'Correct +2', 'good') + btn('almost', 'Almost', 'amber') + btn('miss', 'Miss', 'bad');
    else if (stage === 'retry') ctl.innerHTML = btn('retryRight', 'Correct +1', 'good') + btn('retryWrong', 'Not correct', 'bad');
    else if (stage === 'hpick') ctl.innerHTML = btn('pickh', 'Pick a Helper', 'gold');
    else if (stage === 'help') ctl.innerHTML = btn('helpRight', 'Correct +1', 'good') + btn('helpWrong', 'Not correct', 'bad');
    else if (stage === 'result') ctl.innerHTML = btn('reveal', 'Reveal the model', 'gold');
    else if (stage === 'model') ctl.innerHTML = btn('next', last ? 'Finish ▶' : 'Next ▶', 'gold');
    fit(revealed ? 44 : 68, 20);
  }

  // ---------- picking (the Name Picker's spinner) ----------
  /** The queue after this pick: the picker marks picks as it spins ("Pick again" marks the one it skipped), so rebuild it from the start. */
  function commitQueue(pre, pool, id) {
    var done = (pre || []).filter(function (x) { return pool.indexOf(x) >= 0; });
    if (done.length >= pool.length) done = []; // everyone had a turn: a new round starts
    return done.concat([id]);
  }
  function pickFrom(role) {
    var helper = role === 'helper';
    var ids = students.map(function (t) { return t.id; });
    var pool = helper ? R.helpers(ids, S.who) : ids;
    if (!pool.length) { if (helper) { R.tap(S, 'nohelper'); save(); render(); } return; }
    var pre = (helper ? S.hq : S.mq).slice();
    unlock();
    KruPicker.member({
      team: { name: helper ? 'Helper' : 'Messenger', members: pool.map(function (id) { return { id: id, no: byId[id].no, nick: byId[id].name }; }) },
      label: helper ? 'Helper: who can help?' : 'Messenger: your turn!',
      get: function () { return helper ? S.hq : S.mq; },
      set: function (list) { if (helper) S.hq = list; else S.mq = list; },
      onDone: function (m) {
        var final = commitQueue(pre, pool, m.id);
        if (helper) S.hq = pre; else S.mq = pre;   // the undo snapshot keeps the queue as it was before this pick
        R.chosen(S, role, m.id);
        if (helper) S.hq = final; else S.mq = final;
        save(); render();
      },
    });
  }

  // ---------- teacher taps ----------
  var ACTIONS = { correct: 'correct', almost: 'almost', miss: 'miss', retryRight: ['right'], retryWrong: ['wrong'], helpRight: ['right'], helpWrong: ['wrong'], reveal: 'reveal', next: 'next' };
  function act(a) {
    unlock();
    if (a === 'start') { S.started = true; save(); render(); return; }
    if (a === 'pickm') return pickFrom('messenger');
    if (a === 'pickh') return pickFrom('helper');
    if (a === 'finish') return Kru.endGame();
    var what = ACTIONS[a];
    if (Array.isArray(what)) what = what[0];
    var gained = R.tap(S, what);
    if (gained === null) return;
    if (gained) { award(gained, 'message relay'); tone([660, 880], 0.08, 0.2); } else if (what === 'almost' || what === 'miss') tone([330], 0, 0.15);
    var cheer = R.reached(S);
    save(); render();
    if (cheer) celebrate();
  }
  $('controls').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (b && !b.disabled) act(b.dataset.act);
  });

  function undo() {
    var d = R.undo(S);
    if (d === null) return;
    if (d) award(d, 'undo');
    $('goal').hidden = true;
    save(); render();
  }
  $('undo').addEventListener('click', undo);

  // ---------- the goal ----------
  function celebrate() {
    $('goalSub').textContent = S.pts + ' of ' + S.goal + ' points. Well done, class!';
    $('goal').hidden = false;
    tone([523, 659, 784, 1047, 1319], 0.12, 0.3, 0.3);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) confetti();
  }
  function confetti() {
    var box = $('goal'), colors = ['#FFB703', '#FF6B6B', '#2EC4B6', '#A7D129', '#9B7BFF', '#4CC9F0'];
    for (var i = 0; i < 36; i++) {
      var p = document.createElement('i');
      p.className = 'conf';
      p.style.left = Math.round(Math.random() * 100) + '%';
      p.style.background = colors[i % colors.length];
      p.style.animationDelay = (Math.random() * 0.8).toFixed(2) + 's';
      p.style.animationDuration = (1.6 + Math.random() * 1.4).toFixed(2) + 's';
      box.appendChild(p);
      setTimeout(function (el) { return function () { el.remove(); }; }(p), 3600);
    }
  }
  $('goalOk').addEventListener('click', function () { $('goal').hidden = true; });

  // ---------- End (works at any time) ----------
  function openEnd() {
    var done = S.stage === 'finished' ? cards.length : S.done;
    $('endText').textContent = 'Cards finished: ' + done + ' of ' + cards.length + '. Class points: ' + S.pts + ' (goal ' + S.goal + (S.pts >= S.goal ? ', reached' : '') + '). Everyone present gets these points.';
    $('endBack').hidden = false;
  }
  $('end').addEventListener('click', openEnd);
  $('endNo').addEventListener('click', function () { $('endBack').hidden = true; });
  $('endYes').addEventListener('click', function () { $('endBack').hidden = true; Kru.endGame(); });

  Kru.onFinishRequest(function () {
    // every present student gets the class points; nobody scored = nothing is written (games.json: "results": "scored")
    Kru.finish(R.scores(students.map(function (t) { return t.id; }), S ? S.pts : 0));
  });

  // ---------- settings ----------
  function closeMenu() { $('menuBack').hidden = true; }
  function disarm() { $('newGame').classList.remove('armed'); $('newGame').textContent = 'New game'; }
  $('more').addEventListener('click', function () { disarm(); $('menuBack').hidden = false; });
  $('menuClose').addEventListener('click', closeMenu);
  $('menuBack').addEventListener('click', function (e) { if (e.target === this) closeMenu(); });
  $('howTo').addEventListener('click', function () { closeMenu(); KruIntro.show(content.intro, { title: 'Message Relay' }); });
  $('remind').addEventListener('click', function () {
    closeMenu();
    KruIntro.show([{ title: 'Request or command?', text: ['Please = a request. No please = a command.'], example: { rows: content.reminder } }], { title: 'Message Relay' });
  });
  $('newGame').addEventListener('click', function () {
    var b = this;
    if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Tap again: start over'; setTimeout(disarm, 3500); return; }
    // points already sent are taken back, so a new game starts from zero
    if (S.pts) award(-S.pts, 'new game');
    S = fresh();
    save(); closeMenu(); render();
  });

  window.addEventListener('resize', function () { if (S) render(); });

  // ---------- start ----------
  function fresh() {
    var s = R.fresh(cards.length, pack ? pack.goal : 24);
    s.started = false; s.packId = pack ? pack.id : '';
    return s;
  }

  function getJson(url) { return fetch(url).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }

  Kru.ready(function (session) {
    cls = session.class || '';
    students = (session.teams || []).filter(function (t) { return t.members && t.members.length; }).map(function (t) {
      var m = t.members[0];
      return { id: t.id, name: m.nick || t.name, no: m.no };
    });
    students.forEach(function (t) { byId[t.id] = t; });
    // the pack the class was set up with; practice (made-up students) uses the Unit 8 pack
    var id = session.unit || (Kru.mock ? PACK_FALLBACK : null);
    Promise.all([id ? getJson('/units/' + encodeURIComponent(id) + '.json') : null, getJson('content.json')]).then(function (r) {
      content = r[1] || content;
      var u = r[0];
      cards = R.cardsOf(u);
      if (u && cards.length) pack = { id: u.id, title: u.title || 'Message Relay', goal: u.goal || 24, cards: cards };
      var saved = session.resume;
      if (pack && saved && saved.v === 1 && saved.packId === pack.id && saved.count === cards.length && Array.isArray(saved.hist)) S = saved;
      else S = fresh();
      if (!pack) { S.noPack = true; S.goal = 24; }
      if (pack) {
        // introduction slides once per game, then the start screen with the reminder
        if (!S.started && !S.introSeen && content.intro && content.intro.length) { S.introSeen = true; save(); render(); KruIntro.show(content.intro, { title: 'Message Relay' }); return; }
      }
      render();
    });
  });
})();

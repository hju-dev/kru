/* Compare Plinko: the teacher's controls. The rules are in logic.js (KruPlinko), the class's screen in draw.js (PlinkoDraw).
   The gradebook is the class's long-term memory on this phone (Kru.saveKeep): it is never sent to the Sheet.
   The Sheet only gets place points for the two teams. */
(function () {
  'use strict';
  var P = window.KruPlinko, D = window.PlinkoDraw;
  var $ = function (id) { return document.getElementById(id); };
  var esc = D.esc;
  var TAGS = { double_comparative: 'double comparative', missing_than: 'missing than', wrong_form: 'wrong form', pronoun_case: 'pronoun case', wrong_adjective_or_subject: 'wrong word', other: 'other' };
  var TYPES = { short: 'short', e: 'ends in e', double: 'double letter', y: 'ends in y', long: 'long (more)', irregular: 'irregular' };
  var MODES = { mixed: 'Mixed', people: 'People', animals: 'Animals', objects: 'Objects' };

  var CONFIG = null, CONTENT = null, RULES = null, INTRO = [];
  var SESSION = null, S = null, rows = [];
  var spinning = false, dropping = false;
  var projector = null, audio = null, clock = 0, chimed = 0, toastTimer = 0;

  // ---------- sound (only after a tap) ----------
  function unlock() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) {}
  }
  function tone(freqs, gap, dur, vol) {
    if (!audio) return;
    try {
      freqs.forEach(function (f, i) {
        var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * (gap || 0.1);
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.22, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.2));
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + (dur || 0.2) + 0.05);
      });
    } catch (e) {}
  }
  document.addEventListener('pointerdown', unlock);

  // ---------- students ----------
  function teams() {
    return SESSION.teams.slice(0, 2).map(function (t) { return { id: t.id, name: t.name, no: Kru.teamNo(t), members: t.members }; });
  }
  /** Everybody in the class this game knows about: both teams and the students on no team (absent today). */
  function classList() {
    var list = [];
    SESSION.teams.forEach(function (t) { list = list.concat(t.members); });
    return list.concat(Kru.bench());
  }
  function nameOf(key) {
    var all = classList(), m = all.filter(function (x) { return x.key === key; })[0];
    if (!m) {
      var row = rows.filter(function (r) { return r.key === key; })[0];
      return row ? row.student : '?';
    }
    var twins = all.filter(function (x) { return x.nick === m.nick; }).length > 1;
    return twins ? m.nick + ' (no. ' + m.no + ')' : m.nick;
  }

  // ---------- saving ----------
  function saveBook() { Kru.saveKeep({ v: 1, rows: rows }); }
  function commit() { Kru.saveState(S); render(); }
  function putRow(row) {
    if (!row) return;
    rows = P.upsert(rows, row);
    saveBook();
  }

  // ---------- the screen ----------
  function view() { return P.publicView(S, CONTENT, RULES, teams(), nameOf); }
  function projectorOpen() { return !!(projector && !projector.closed); }
  function send(v) {
    if (projectorOpen()) projector.postMessage({ type: 'plinko:view', view: v, spin: spinning, drop: dropping }, location.origin);
  }

  function btn(act, label, cls, disabled, extra) {
    return '<button type="button" class="btn ' + (cls || '') + '" data-act="' + act + '"' + (disabled ? ' disabled' : '') + (extra || '') + '>' + label + '</button>';
  }

  function render() {
    var setup = S.phase === 'setup';
    $('game').classList.toggle('in-setup', setup);
    $('game').classList.toggle('spinning', spinning);
    $('scores').hidden = setup;
    $('undo').disabled = !S.undo.length;
    var v = view();
    if (setup) {
      D.stop();
      renderSetup();
    } else {
      D.render($('scores'), $('stage'), v, {
        spin: spinning, drop: dropping,
        onSpun: spun, onLanded: landed,
        onPeg: function () { tone([520 + Math.random() * 240], 0, 0.06, 0.12); },
      });
    }
    renderControls();
    renderKey();
    gameClock();
    send(v);
  }

  /** The teacher's own answer: only while the class is looking at the projector window instead of this one. */
  function renderKey() {
    var show = projectorOpen() && S.turn && (S.phase === 'speak' || S.phase === 'retry' || S.phase === 'graded') && !spinning;
    $('key').hidden = !show;
    if (show) {
      var adj = CONTENT.adjectives.filter(function (a) { return a.id === S.turn.card.adj; })[0];
      $('key').innerHTML = 'Answer: <b>' + esc(adj.comparative) + '</b>';
    }
  }

  function renderControls() {
    var c = $('controls'), h = '';
    if (S.phase === 'setup') {
      h = btn('book', 'Gradebook', 'ghost') + btn('start', S.started ? 'Back to the game ▶' : 'Start ▶', 'gold big', !P.categoriesFor(CONTENT, S.opts).length);
    } else if (S.phase === 'ready') {
      h = btn('spin', 'Spin ▶', 'gold big');
    } else if (S.phase === 'speak' || S.phase === 'retry') {
      h = btn('g2', '2 · Correct', 'good big', spinning) + btn('g1', '1 · Partly', 'amber big', spinning) + btn('g0', '0 · Not yet', 'bad big', spinning) +
        (S.phase === 'retry' ? btn('noretry', 'No retry', 'ghost') : btn('nothere', 'Not here', 'ghost', spinning));
    } else if (S.phase === 'graded') {
      var t = S.turn, drop = P.reward(t.final);
      h = '<div class="tags" role="group" aria-label="Error tags">' + CONFIG.grading.errorTags.map(function (tag) {
        return btn('tag', TAGS[tag] || tag, 'tag' + (t.tags.indexOf(tag) >= 0 ? ' on' : ''), false, ' data-tag="' + esc(tag) + '" aria-pressed="' + (t.tags.indexOf(tag) >= 0) + '"');
      }).join('') + '</div><div class="row"><input id="note" type="text" maxlength="140" placeholder="Note (optional)" autocomplete="off" aria-label="Note" value="' + esc(t.note) + '">' +
        btn('reveal', t.reveal ? 'Hide answer' : 'Reveal answer', 'ghost') +
        (drop ? btn('drop', drop === 'half' ? 'Half drop ▼' : 'Drop ▼', 'gold big') : btn('next', 'Next team ▶', 'gold big')) + '</div>';
    } else if (S.phase === 'dropped') {
      h = btn('next', 'Next team ▶', 'gold big', dropping);
    } else if (S.phase === 'over') {
      h = btn('book', 'Gradebook', 'ghost') + btn('again', 'Keep playing', 'ghost') + btn('winners', 'Winners ▶', 'gold big');
    }
    // keep what Henry is typing: the controls are only rebuilt when they change
    if (c._html !== h) {
      var typing = document.activeElement && document.activeElement.id === 'note';
      c._html = h;
      c.innerHTML = h;
      if (typing && $('note')) $('note').focus();
    }
    c.className = 'controls ' + S.phase;
  }

  function chips(name, items, current, multi) {
    return '<div class="seg" role="group">' + items.map(function (it) {
      var on = multi ? current.indexOf(it[0]) >= 0 : current === it[0];
      return btn(name, it[1], 'chip' + (on ? ' on' : ''), false, ' data-v="' + esc(it[0]) + '" aria-pressed="' + on + '"');
    }).join('') + '</div>';
  }
  function samePreset(p) {
    var o = S.opts, q = P.presetOpts(p);
    return o.subjectMode === q.subjectMode && o.unit7 === q.unit7 && o.types.join() === q.types.join();
  }
  function renderSetup() {
    var o = S.opts, cats = P.categoriesFor(CONTENT, o);
    var count = P.adjectivesFor(CONTENT, o).filter(function (a) { return a.applies.some(function (c) { return cats.indexOf(c) >= 0; }); }).length;
    var stage = $('stage');
    stage.className = 'stage setup';
    var row = function (label, html) { return '<div class="srow"><span class="slabel">' + label + '</span>' + html + '</div>'; };
    stage.innerHTML = '<div class="seg presets" role="group" aria-label="Presets">' + CONFIG.presets.map(function (p, i) {
      return btn('preset', esc(p.name), 'chip' + (samePreset(p) ? ' on' : ''), false, ' data-v="' + i + '" aria-pressed="' + samePreset(p) + '"');
    }).join('') + '</div>' +
      row('Subjects', chips('mode', Object.keys(MODES).map(function (k) { return [k, MODES[k]]; }), o.subjectMode)) +
      row('Words', chips('type', CONFIG.adjectiveFilters.byType.map(function (k) { return [k, TYPES[k] || k]; }), o.types, true).replace('</div>', btn('unit7', 'Unit 7 only', 'chip' + (o.unit7 ? ' on' : ''), false, ' aria-pressed="' + o.unit7 + '"') + '</div>')) +
      '<div class="srow two">' + row('Wheel', chips('wheel', [['all', 'Everyone'], ['ungraded', 'Not yet graded']], o.wheel)) +
      row('Minutes', chips('mins', [['0', 'No limit'], ['10', '10'], ['15', '15'], ['20', '20']], String(o.minutes))) + '</div>' +
      '<p class="count' + (count ? '' : ' warn') + '">' + (count ? count + ' adjectives · ' + cats.join(', ') + (o.types.length ? '' : ' · all word types') : 'No adjective fits these settings. Change the subjects or the words.') + '</p>';
  }

  // ---------- turns ----------
  function armTimer(secs) {
    S.turn.ends = Date.now() + secs * 1000;
    chimed = 0;
  }
  function spin() {
    if (timeUp()) return over();
    var graded = P.gradedKeys(rows);
    var ok = P.spin(S, teams(), graded, CONTENT, Math.random);
    if (S.phase === 'over') return over();
    if (!ok) return toast('No adjective fits these settings.');
    spinning = true;
    commit();
  }
  function spun() {
    if (!spinning) return;
    spinning = false;
    armTimer(RULES.speakSeconds);
    tone([784, 1047], 0.12, 0.25);
    commit();
  }
  function info() {
    var t = S.turn, adj = CONTENT.adjectives.filter(function (a) { return a.id === t.card.adj; })[0];
    var subj = t.card.subj.map(function (id) { return CONTENT.subjects.filter(function (s) { return s.id === id; })[0].text; });
    var d = new Date(), pad = function (n) { return String(n).padStart(2, '0'); };
    return {
      id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
      date: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()),
      session_id: SESSION.id, class: SESSION.class, team: teams()[t.side].name, student: nameOf(t.key),
      subject_1: subj[0], subject_2: subj[1], adjective: adj.word, adjective_type: adj.type,
    };
  }
  function gradeTap(n) {
    if (spinning || (S.phase !== 'speak' && S.phase !== 'retry')) return;
    var row = P.grade(S, n, RULES, rows, info());
    if (!row) return;
    putRow(row);
    if (S.phase === 'retry') armTimer(RULES.retrySeconds);
    if (n === 2) tone([660, 880, 1175], 0.08, 0.2);
    else if (n === 1) tone([660, 784], 0.1, 0.2);
    else tone([247], 0, 0.3);
    commit();
  }
  function dropTap() {
    if (!P.drop(S, RULES)) return;
    dropping = true;
    commit();
  }
  function landed(v) {
    if (!dropping) return;
    dropping = false;
    var kind = v.slots[v.drop.slot].kind;
    if (v.drop.gain || kind === 'double') tone([523, 659, 784, 1047], 0.09, 0.3, 0.3);
    else tone([220], 0, 0.35);
    renderControls();
    send(view());
  }
  function nextTurn() {
    if (dropping || !P.next(S)) return;
    var t = teams();
    if (P.nextSide(t, S, P.gradedKeys(rows)) < 0 || timeUp()) return over();
    S.side = P.nextSide(t, S, P.gradedKeys(rows));
    commit();
  }
  function timeUp() { return !!S.endsAt && Date.now() >= S.endsAt; }
  function over() {
    S.phase = 'over';
    S.turn = null;
    commit();
    KruEnd.show({ keepPlaying: again });
  }
  /** After the end: a new round (everybody can speak again) and no time limit. */
  function again() {
    if (S.phase !== 'over') return;
    S.phase = 'ready';
    S.endsAt = null;
    if (P.nextSide(teams(), S, P.gradedKeys(rows)) < 0) S.spoken = [];
    if (P.nextSide(teams(), S, P.gradedKeys(rows)) < 0) {
      S.opts.wheel = 'all';
      toast('Everyone is graded: the wheel now uses everyone.');
    }
    commit();
  }
  function undo() {
    var last = P.undo(S);
    if (!last) return;
    D.stop();
    spinning = false;
    dropping = false;
    rows = last.row ? P.upsert(rows, last.row) : P.without(rows, last.rowId);
    saveBook();
    if (S.turn) S.turn.ends = 0;
    commit();
    toast('Undone.');
  }

  // ---------- taps ----------
  function act(a, el) {
    var o = S.opts, v = el && el.dataset.v;
    if (a === 'preset') {
      Object.assign(o, P.presetOpts(CONFIG.presets[Number(v)]));
    } else if (a === 'mode') o.subjectMode = v;
    else if (a === 'type') o.types = CONFIG.adjectiveFilters.byType.filter(function (t) { return t === v ? o.types.indexOf(t) < 0 : o.types.indexOf(t) >= 0; });
    else if (a === 'unit7') o.unit7 = !o.unit7;
    else if (a === 'wheel') o.wheel = v;
    else if (a === 'mins') { o.minutes = Number(v); S.endsAt = null; }
    else if (a === 'start') {
      S.started = true;
      S.phase = 'ready';
      if (o.minutes && !S.endsAt) S.endsAt = Date.now() + o.minutes * 60000;
      if (P.nextSide(teams(), S, P.gradedKeys(rows)) < 0) return over();
    } else if (a === 'spin') return spin();
    else if (a === 'g2' || a === 'g1' || a === 'g0') return gradeTap(Number(a.slice(1)));
    else if (a === 'noretry') { if (!P.skipRetry(S)) return; }
    else if (a === 'nothere') { if (P.notHere(S)) { toast('Marked absent. Spinning again.'); spin(); } return; }
    else if (a === 'tag') putRow(P.annotate(S, rows, { tag: el.dataset.tag }));
    else if (a === 'reveal') S.turn.reveal = !S.turn.reveal;
    else if (a === 'drop') return dropTap();
    else if (a === 'next') return nextTurn();
    else if (a === 'winners') return KruEnd.show({ keepPlaying: again });
    else if (a === 'again') return again();
    else if (a === 'book') return openBook();
    else return;
    commit();
  }
  function onClick(e) {
    var b = e.target.closest('[data-act]');
    if (b && !b.disabled) act(b.dataset.act, b);
  }
  $('controls').addEventListener('click', onClick);
  $('stage').addEventListener('click', onClick);
  $('controls').addEventListener('input', function (e) {
    if (e.target.id !== 'note') return;
    var row = P.annotate(S, rows, { note: e.target.value });
    putRow(row);
    Kru.saveState(S);
  });
  $('scores').addEventListener('click', function (e) {
    var b = e.target.closest('[data-team]');
    if (!b || !window.KruRoster || spinning || dropping) return;
    var t = teams();
    KruRoster.open(t[Number(b.dataset.team)].id, { teams: [t[0].id, t[1].id], onChange: commit });
  });
  $('undo').addEventListener('click', undo);

  // ---------- keyboard ----------
  function somethingOpen() {
    return !$('book').hidden || !$('menuBack').hidden || !!document.querySelector('.ki:not([hidden]), .kp, .ke, .kroster-back:not([hidden])');
  }
  document.addEventListener('keydown', function (e) {
    if (!S) return;
    if (e.key === 'Escape') { $('book').hidden = true; $('menuBack').hidden = true; return; }
    var tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || somethingOpen()) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); return undo(); }
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    unlock();
    if (e.key === 'u') return undo();
    if (e.key === '2' || e.key === '1' || e.key === '0') return gradeTap(Number(e.key));
    if ((e.key === ' ' || e.key === 'Enter') && tag !== 'BUTTON') {
      var main = $('controls').querySelector('.btn.gold');
      if (main && !main.disabled) { e.preventDefault(); act(main.dataset.act, main); }
    }
  });

  // ---------- clocks ----------
  function gameClock() {
    var el = $('gameClock'), show = !!S.endsAt && S.phase !== 'setup' && S.phase !== 'over';
    el.hidden = !show;
    if (!show) return;
    var left = Math.max(0, Math.ceil((S.endsAt - Date.now()) / 1000));
    el.textContent = left ? Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') : 'Last turn';
  }
  function tick() {
    if (!S) return;
    var left = D.tick($('stage'), Date.now());
    if (left === 0 && S.turn && chimed !== S.turn.ends) {
      chimed = S.turn.ends;
      tone([880, 880, 660], 0.16, 0.14, 0.3);
    }
    gameClock();
    if (S.phase === 'ready' && timeUp()) over();
    var open = projectorOpen();
    if (open !== !!tick.open) { tick.open = open; renderKey(); }
  }

  // ---------- the gradebook ----------
  function summary() {
    return P.summary(rows, classList().map(function (m) { return { key: m.key, name: nameOf(m.key) }; }))
      .sort(function (a, b) { return a.name.localeCompare(b.name, 'en', { numeric: true }); });
  }
  function openBook() {
    $('menuBack').hidden = true;
    renderBook(false);
    $('book').hidden = false;
  }
  function renderBook(confirm) {
    var list = summary(), done = list.filter(function (s) { return s.turns; }), todo = list.filter(function (s) { return !s.turns; });
    var val = function (v) { return v === null ? '–' : v; };
    $('bookTitle').textContent = 'Gradebook · ' + SESSION.class;
    $('bookBody').innerHTML = confirm ?
      '<div class="confirm"><p>Delete all ' + rows.length + ' saved turns for ' + esc(SESSION.class) + '?<br>This cannot be undone. Export the CSV first if you need the grades.</p>' +
      '<div class="row"><button type="button" class="btn ghost" data-book="keep">Keep them</button><button type="button" class="btn danger armed" data-book="wipe">Delete the grades</button></div></div>' :
      (done.length ? '<table><thead><tr><th>Student</th><th>Turns</th><th>Last</th><th>Best</th><th>Common errors</th></tr></thead><tbody>' + done.map(function (s) {
        return '<tr><td>' + esc(s.name) + '</td><td>' + s.turns + '</td><td>' + val(s.last) + '</td><td>' + val(s.best) + '</td><td>' + esc(P.tagText(s.tags).replace(/_/g, ' ')) + '</td></tr>';
      }).join('') + '</tbody></table>' : '<p class="none">No graded turns yet.</p>') +
      '<h3>Not yet graded (' + todo.length + ')</h3><p class="todo">' + (todo.length ? todo.map(function (s) { return esc(s.name); }).join(', ') : 'Everyone has a grade.') + '</p>' +
      '<p class="none">Grades stay on this device. Export the CSV to keep a copy.</p>';
    $('bookExport').disabled = $('bookCopy').disabled = $('bookClear').disabled = confirm || !rows.length;
  }
  function download(name, file) {
    var url = URL.createObjectURL(file), a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    toast('Saved ' + name);
  }
  function exportCsv() {
    var d = new Date(), pad = function (n) { return String(n).padStart(2, '0'); };
    var name = 'compare-plinko-' + SESSION.class.replace(/[^A-Za-z0-9]+/g, '-') + '-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '.csv';
    var file = new window.File([P.csv(rows, CONFIG.gradebook.row)], name, { type: 'text/csv;charset=utf-8' });
    // iPhone: the share sheet (Save to Files, AirDrop...); a laptop just downloads
    if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: name }).catch(function (e) { if (e && e.name !== 'AbortError') download(name, file); });
    } else download(name, file);
  }
  function copySummary() {
    var text = P.summaryText(summary());
    var fallback = function () {
      var t = document.createElement('textarea');
      t.value = text;
      document.body.appendChild(t);
      t.select();
      var ok = document.execCommand('copy');
      t.remove();
      toast(ok ? 'Summary copied.' : 'Could not copy.');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { toast('Summary copied.'); }, fallback);
    else fallback();
  }
  $('book').addEventListener('click', function (e) {
    var b = e.target.closest('[data-book]');
    if (!b || b.disabled) return;
    var what = b.dataset.book;
    if (what === 'close') $('book').hidden = true;
    else if (what === 'export') exportCsv();
    else if (what === 'copy') copySummary();
    else if (what === 'clear') renderBook(true);
    else if (what === 'keep') renderBook(false);
    else if (what === 'wipe') {
      rows = [];
      S.undo = [];
      saveBook();
      renderBook(false);
      commit();
      toast('Gradebook cleared.');
    }
  });

  function toast(text) {
    var t = $('toast');
    t.textContent = text;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2600);
  }

  // ---------- settings ----------
  function closeMenu() { $('menuBack').hidden = true; }
  function disarm() { $('newGame').classList.remove('armed'); $('newGame').textContent = 'New Game'; }
  function renderAway() {
    var box = $('awayList');
    box.innerHTML = S.away.length ? '<span class="slabel">Marked absent (tap to bring back)</span>' + S.away.map(function (key) {
      return '<button type="button" class="btn chip" data-back="' + esc(key) + '">' + esc(nameOf(key)) + ' ↩</button>';
    }).join('') : '';
  }
  $('more').addEventListener('click', function () {
    if (!S) return;
    disarm();
    renderAway();
    $('settings').hidden = S.phase !== 'ready'; // between turns only: a graded turn keeps its drop
    $('projectorBtn').hidden = window.innerWidth < 1000;
    $('menuBack').hidden = false;
  });
  $('menuClose').addEventListener('click', closeMenu);
  $('menuBack').addEventListener('click', function (e) { if (e.target === this) closeMenu(); });
  $('awayList').addEventListener('click', function (e) {
    var b = e.target.closest('[data-back]');
    if (!b) return;
    S.away = S.away.filter(function (k) { return k !== b.dataset.back; });
    renderAway();
    commit();
  });
  $('howTo').addEventListener('click', function () { closeMenu(); KruIntro.show(INTRO, { title: 'Compare Plinko' }); });
  $('bookBtn').addEventListener('click', openBook);
  $('settings').addEventListener('click', function () {
    closeMenu();
    if (S.phase !== 'ready') return;
    S.phase = 'setup';
    commit();
  });
  $('projectorBtn').addEventListener('click', function () {
    closeMenu();
    projector = window.open('projector.html', 'kru-plinko-projector', 'width=1280,height=720');
    if (!projector) toast('The browser blocked the new window. Allow pop-ups for Kru.');
  });
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !projector || e.source !== projector || !e.data || e.data.type !== 'plinko:hello' || !S) return;
    send(view());
    renderKey();
  });
  $('newGame').addEventListener('click', function () {
    var b = this;
    if (!b.classList.contains('armed')) { b.classList.add('armed'); b.textContent = 'Tap again: scores go to 0'; setTimeout(disarm, 3500); return; }
    D.stop();
    spinning = false;
    dropping = false;
    S = fresh(S.opts);
    S.introDone = true;
    closeMenu();
    commit();
  });

  Kru.onFinishRequest(function () {
    if (!S) return;
    var pts = P.placePoints(S.scores);
    Kru.finish(teams().map(function (t, i) { return { teamId: t.id, points: pts[i] }; }));
  });
  window.addEventListener('pagehide', function () {
    clearInterval(clock);
    D.stop();
    if (projectorOpen()) projector.close();
  });

  // ---------- start ----------
  function fresh(opts) {
    var seed = Math.floor(Math.random() * 4294967296);
    return P.fresh(seed, opts || { subjectMode: CONFIG.defaultSubjectMode, types: [], unit7: false, wheel: 'all', minutes: 0 });
  }
  function getJson(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(url); return r.json(); }); }
  function fail(message) {
    $('stage').className = 'stage';
    $('stage').innerHTML = '<div class="pk-big"><p>' + esc(message) + '</p></div>';
  }

  var loading = Promise.all([getJson('plinko_config.json'), getJson('plinko_content.json'), getJson('plinko_content.schema.json'), getJson('content.json')]);
  Kru.ready(function (session) {
    SESSION = session;
    loading.then(function (got) {
      CONFIG = got[0]; CONTENT = got[1]; INTRO = got[3].intro;
      var problems = P.checkContent(CONTENT, got[2]);
      if (problems.length) return fail('The content file has a mistake: ' + problems[0]);
      RULES = P.rulesFrom(CONFIG);
      if (SESSION.teams.length < 2) return fail('Compare Plinko needs two teams.');
      rows = session.keep && session.keep.v === 1 && Array.isArray(session.keep.rows) ? session.keep.rows : [];
      var saved = session.resume;
      S = saved && saved.v === 1 && Array.isArray(saved.undo) ? saved : fresh();
      // closed while the wheel was turning: the timer starts now
      if (S.turn && S.turn.ends === null && (S.phase === 'speak' || S.phase === 'retry')) armTimer(S.phase === 'speak' ? RULES.speakSeconds : RULES.retrySeconds);
      KruEnd.setup({ standings: function () { return teams().map(function (t, i) { return { name: t.name, points: S.scores[i] }; }); } });
      render();
      clock = setInterval(tick, 200);
      if (!S.introDone) KruIntro.show(INTRO, { title: 'Compare Plinko' }).then(function () { S.introDone = true; Kru.saveState(S); });
    }).catch(function (e) {
      fail('Could not load the game. Close it and open it again. ' + (e && /config/.test(e.message) ? e.message : ''));
    });
  });
})();

/* Let Me Explain Workshop (Henry, Dec 1): a class tool that leads the 50-minute presentation workshop on the TV.
   Setup (on the phone, before class): paste the groups and the weakness list from Henry's notes (KruLesson reads them),
   fix anything it could not match, mark today's absent students. Kept on this phone only (Kru.saveKeep / saveDay).
   Lesson (mirrored): 12 screens, Back / Next. A round = Read (0:30) -> Turns (4:00: groups of 3 do 3 x (60 + 20),
   groups of 4 do 4 x (45 + 15), both on one clock) -> Switch (0:30). Focus students for that round's skill speak first,
   but NO weakness is ever written on a lesson screen (the TV shows what the phone shows). No points (Kru.finish([])). */
(function () {
  'use strict';
  var L = window.KruLesson;
  var $ = function (id) { return document.getElementById(id); };
  var COLORS = ['#FFB703', '#FF6B6B', '#2EC4B6', '#A7D129', '#9B7BFF', '#4CC9F0', '#FF9EC7', '#FFB27A', '#7CE0B3', '#E8D38C', '#F15BB5', '#00BBF9'];

  var C = null;        // content.json
  var students = [];   // { key, tid, no, nick }
  var K = null;        // kept for this class: { v, groups: [[key]], weak: { key: [skill] }, reminder }
  var day = null;      // { absent: [key] }
  var S = null;        // screen state: { v, phase: setup | lesson, step, part, startedAt, tm: { secs, left, endAt, running }, mode }
  var sel = null;      // setup: the student tapped first (key)
  var audio = null, iv = 0, lastLane = {};

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function save() { Kru.saveState(S); }
  function saveKeep() { Kru.saveKeep(K); }
  function saveDay() { Kru.saveDay(day); }
  function nick(k) { var s = students.filter(function (x) { return x.key === k; })[0]; return s ? s.nick : k.replace(/^\d+:/, ''); }
  function isAbsent(k) { return day.absent.indexOf(k) >= 0; }
  function present(g) { return g.filter(function (k) { return !isAbsent(k); }); }
  function fmt(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function step() { return C.steps[S.step]; }
  function isRound() { return !!step().round; }

  // ---------- sound (after a tap) ----------
  function unlock() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) {}
  }
  function tone(freqs, gap, dur, vol) {
    if (!audio) return;
    try {
      freqs.forEach(function (f, i) {
        var t = audio.currentTime + i * (gap || 0.12), o = audio.createOscillator(), g = audio.createGain();
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.3, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.25));
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + (dur || 0.25) + 0.05);
      });
    } catch (e) {}
  }

  // =================================================================================================================
  // SETUP (phone only, before class). The ONLY place where weaknesses are shown.
  // =================================================================================================================
  var LABEL = { anxiety: 'Anxiety', posture: 'Posture', gestures: 'Gestures', eye: 'Eye contact', voice: 'Voice' };
  var SHORT = { anxiety: 'An', posture: 'Po', gestures: 'Ge', eye: 'Ey', voice: 'Vo' };
  function grouped() { var u = {}; K.groups.forEach(function (g) { g.forEach(function (k) { u[k] = 1; }); }); return u; }
  function loose() { var u = grouped(); return students.filter(function (s) { return !u[s.key]; }).map(function (s) { return s.key; }); }
  function chip(k) {
    var w = (K.weak[k] || []).map(function (x) { return SHORT[x]; }).join(' ');
    return '<button type="button" class="chip' + (isAbsent(k) ? ' off' : '') + (sel === k ? ' sel' : '') + '" data-k="' + esc(k) + '"><span class="nm">' + esc(nick(k)) + '</span>' +
      '<span class="wk' + (w ? '' : ' none') + '">' + (w || '?') + '</span></button>';
  }
  function renderSetup() {
    var lo = loose(), noWeak = students.filter(function (s) { return !(K.weak[s.key] || []).length; }).length;
    $('title').textContent = 'Setup';
    $('clock').hidden = true;
    var warn = [];
    if (!K.groups.length) warn.push('Paste your groups to start.');
    if (lo.length) warn.push(lo.length + ' student' + (lo.length === 1 ? ' is' : 's are') + ' in no group: tap one, then tap a group.');
    if (noWeak) warn.push(noWeak + ' student' + (noWeak === 1 ? ' has' : 's have') + ' no weaknesses yet (paste them, or Skills mode).');
    (K.unknown || []).forEach(function (n) { warn.push('Not in the roster: “' + esc(n) + '”. Place that student by hand.'); });
    var one = K.groups.filter(function (g) { return present(g).length === 1; }).length;
    if (one) warn.push(one + ' group' + (one === 1 ? ' has' : 's have') + ' only 1 student here today: move them.');
    $('stage').className = 'stage setup';
    $('stage').innerHTML =
      '<div class="tools"><div class="seg" role="group" aria-label="What a tap does">' +
        [['move', '↔ Move'], ['absent', 'Absent'], ['skills', 'Skills']].map(function (m) { return '<button type="button" data-mode="' + m[0] + '" aria-pressed="' + (S.mode === m[0]) + '">' + m[1] + '</button>'; }).join('') +
      '</div><button type="button" class="btn" data-x="pasteG">📋 Groups</button><button type="button" class="btn" data-x="pasteW">📋 Weaknesses</button>' +
      '<span class="grow"></span><button type="button" class="btn gold" data-x="start"' + (K.groups.length ? '' : ' disabled') + '>▶ Start lesson</button></div>' +
      '<div class="hint">' + (warn.length ? warn.map(function (w) { return '<p>⚠ ' + w + '</p>'; }).join('') : '<p class="ok">✓ Ready: ' + K.groups.length + ' groups. Weaknesses only show here, never on the lesson screens.</p>') +
        '<p class="mode">' + { move: 'Tap a student, then another student to swap, or a group number to move them there.', absent: 'Tap a student who is absent today (tap again if they come).', skills: 'Tap a student to set their 2 focus skills.' }[S.mode] + '</p></div>' +
      '<div class="sgroups">' + K.groups.map(function (g, gi) {
        return '<div class="sg" style="--gc:' + COLORS[gi % COLORS.length] + '"><button type="button" class="gnum" data-g="' + gi + '" aria-label="Group ' + (gi + 1) + '">' + (gi + 1) + '</button>' + g.map(chip).join('') + '</div>';
      }).join('') + '<div class="sg new"><button type="button" class="gnum" data-g="new" aria-label="New group">＋</button>' + (lo.length ? lo.map(chip).join('') : '<span class="empty">No group yet: nobody</span>') + '</div></div>';
  }
  function tapChip(k) {
    if (S.mode === 'absent') {
      var i = day.absent.indexOf(k);
      if (i >= 0) day.absent.splice(i, 1); else day.absent.push(k);
      saveDay(); render(); return;
    }
    if (S.mode === 'skills') { openSkills(k); return; }
    if (!sel) { sel = k; render(); return; }
    if (sel === k) { sel = null; render(); return; }
    var a = where(sel), b = where(k);
    if (a && b) { K.groups[a.g][a.i] = k; K.groups[b.g][b.i] = sel; }
    else if (a && !b) { K.groups[a.g][a.i] = k; }   // a student in no group takes the other's place
    else if (!a && b) { K.groups[b.g][b.i] = sel; }
    sel = null; tidy(); saveKeep(); render();
  }
  function where(k) { for (var g = 0; g < K.groups.length; g++) { var i = K.groups[g].indexOf(k); if (i >= 0) return { g: g, i: i }; } return null; }
  function moveTo(gi) {
    if (!sel) return;
    var a = where(sel);
    if (a) K.groups[a.g].splice(a.i, 1);
    if (gi === 'new') K.groups.push([sel]); else K.groups[+gi].push(sel);
    sel = null; tidy(); saveKeep(); render();
  }
  function tidy() { K.groups = K.groups.filter(function (g) { return g.length; }); }

  // the skills pop-up (setup only)
  var skillKey = null;
  function openSkills(k) {
    skillKey = k;
    var have = K.weak[k] || [];
    $('popTitle').textContent = nick(k) + ': 2 focus skills';
    $('popBody').innerHTML = '<div class="skills">' + L.SKILLS.map(function (s) { return '<button type="button" class="btn" data-sk="' + s + '" aria-pressed="' + (have.indexOf(s) >= 0) + '">' + LABEL[s] + '</button>'; }).join('') + '</div><p class="small">Tap 2. The first one tapped is the weakest.</p>';
    $('popGo').hidden = true;
    $('popBack').hidden = false;
  }
  function toggleSkill(s) {
    var have = (K.weak[skillKey] || []).slice(), i = have.indexOf(s);
    if (i >= 0) have.splice(i, 1); else { have.push(s); if (have.length > 2) have.shift(); }
    K.weak[skillKey] = have; saveKeep(); openSkills(skillKey); render();
  }
  // the paste pop-up (setup only)
  var pasting = null;
  function openPaste(kind) {
    pasting = kind;
    $('popTitle').textContent = kind === 'g' ? 'Paste your groups' : 'Paste the weakness list';
    $('popBody').innerHTML = '<p class="small">' + (kind === 'g' ? 'One group per line, e.g. “1 (4) Name (Voice), Name (Body), Name (Gestures)”. Lines without commas are skipped.' : 'One student per line, e.g. “Name  Gestures 20%  Eye Contact 40%”. Ties are fine: the first two skills named are used. Body = Posture.') + '</p>' +
      '<textarea id="pasteBox" rows="6" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea><p class="small" id="pasteOut"></p>';
    $('popGo').hidden = false; $('popGo').textContent = 'Read it ✓';
    $('popBack').hidden = false;
  }
  function readPaste() {
    var text = $('pasteBox').value;
    if (pasting === 'g') {
      var r = L.parseGroups(text, students);
      if (!r.groups.length) { $('pasteOut').textContent = 'No groups found. Is there one group per line, with commas between the names?'; return; }
      K.groups = r.groups; K.unknown = r.unknown;
    } else {
      var w = L.parseWeak(text, students);
      if (!Object.keys(w.weak).length) { $('pasteOut').textContent = 'No students found. Is there one student per line?'; return; }
      Object.keys(w.weak).forEach(function (k) { K.weak[k] = w.weak[k]; });
      K.unknown = (K.unknown || []).concat(w.unknown.filter(function (n) { return (K.unknown || []).indexOf(n) < 0; }));
    }
    saveKeep(); closePop(); render();
  }
  function closePop() { $('popBack').hidden = true; pasting = null; skillKey = null; }

  // =================================================================================================================
  // LESSON (mirrored to the TV). Names only: nothing here may show a weakness.
  // =================================================================================================================
  var PARTS = ['Read', 'Turns', 'Switch'];
  function partSecs() {
    var st = step();
    if (st.round) return [30, 240, 30][S.part];
    return st.secs || 0;
  }
  function resetTimer() { S.tm = { secs: partSecs(), left: partSecs(), endAt: 0, running: false }; lastLane = {}; }
  function elapsed() { var t = S.tm; return t.secs - (t.running ? Math.max(0, (t.endAt - Date.now()) / 1000) : t.left); }
  function leftNow() { var t = S.tm; return t.running ? Math.max(0, (t.endAt - Date.now()) / 1000) : t.left; }
  function lanePlans() { var st = step(); return st.id === 'replay' ? L.PLANS.replay : st.round && S.part === 1 ? L.PLANS.round : null; }
  function groupsToday() { return K.groups.map(present).filter(function (g) { return g.length; }); }
  function orderFor(g) { var st = step(); return st.round ? L.order(g, K.weak, st.round) : g; }

  function cards(o) {
    var plans = o.plans, e = plans ? elapsed() : 0;
    return '<div class="cards" id="cards">' + groupsToday().map(function (g, gi) {
      var ord = orderFor(g), lane = L.lane(ord.length), at = plans ? L.turnAt(plans[lane], e) : null;
      var lis = ord.map(function (k, i) {
        var now = at && at.turn === i && at.part !== 'done';
        return '<li class="' + (now ? 'now ' + at.part : '') + (at && i < at.turn ? ' done' : '') + '"><b>' + (i + 1) + '</b><span class="nm">' + esc(nick(k)) + '</span></li>';
      }).join('');
      return '<div class="card" style="--gc:' + COLORS[gi % COLORS.length] + '"><span class="gn">' + (gi + 1) + '</span><ol>' + lis + '</ol></div>';
    }).join('') + '</div>';
  }
  function laneBar(plans) {
    var e = elapsed(), have = {};
    groupsToday().forEach(function (g) { have[L.lane(g.length)] = 1; });
    return '<div class="lanes">' + ['trio', 'quad'].filter(function (l) { return have[l]; }).map(function (l) {
      var at = L.turnAt(plans[l], e), n = plans[l].length;
      var txt = at.part === 'done' ? 'All done ✓' : 'Speaker ' + (at.turn + 1) + '/' + n + ' · ' + (at.part === 'talk' ? '🗣 talk' : '💬 feedback') + ' <b>' + fmt(at.left) + '</b>';
      return '<div class="lane ' + at.part + '"><span class="lt">' + (l === 'quad' ? 'of 4' : 'of 3') + '</span>' + txt + '</div>';
    }).join('') + '</div>';
  }
  function icq(list) {
    if (!list) return '';
    return '<div class="icq"><b>Check:</b>' + list.map(function (q) { return '<span class="q">' + esc(q[0]) + (S.showIcq ? ' <i>' + esc(q[1]) + '</i>' : '') + '</span>'; }).join('') +
      '<button type="button" class="small" data-x="icq">' + (S.showIcq ? 'Hide answers' : 'Answers') + '</button></div>';
  }

  function lessonHtml() {
    var st = step(), h = '';
    if (st.id === 'desks' || st.id === 'plan') {
      h = '<div class="big">' + (st.lines || []).map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') +
        '<ul class="list">' + st.list.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>' + (st.foot ? '<p class="foot">' + esc(st.foot) + '</p>' : '') + '</div>';
    } else if (st.id === 'warm') {
      var e = elapsed(), on = S.tm.running || e > 0, breath = on && e < 36;
      var ph = Math.floor((e % 12) / 4), word = ['Breathe in', 'Hold', 'Breathe out'][ph], cnt = 4 - Math.floor(e % 4);
      h = '<div class="warm">' +
        '<div class="breath ' + (breath ? ['in', 'hold', 'out'][ph] : on ? 'after' : '') + '"><span>' + (breath ? word + '<b>' + cnt + '</b>' : on ? '😌' : '🌬') + '</span></div>' +
        '<div class="wsteps">' + [
          ['Breathe 4 · 4 · 4, three times', breath ? (Math.floor(e / 12) + 1) + ' of 3' : on ? '✓' : ''],
          ['Shake out your hands and shoulders', ''],
          ['Stand tall', ''],
          ['Say your opener all together, twice!', ''],
        ].map(function (x, i) { return '<p class="' + (on && !breath && i > 0 ? 'go' : on && i === 0 && breath ? 'go' : '') + '">' + (i + 1) + '. ' + esc(x[0]) + (x[1] ? ' <i>' + x[1] + '</i>' : '') + '</p>'; }).join('') +
        (on ? '' : '<p class="small">Tap ▶ Start: the circle leads the breathing.</p>') + '</div></div>';
    } else if (st.id === 'groups') {
      h = '<div class="roles">' + C.roles.map(function (r) { return '<span><i>' + r[0] + '</i><b>' + esc(r[1]) + '</b> ' + esc(r[2]) + '</span>'; }).join('') + '</div>' + cards({});
    } else if (st.id === 'how') {
      h = '<div class="flow"><div><b>1 · Read</b>0:30<small>read the drill together</small></div><div><b>2 · Turns</b>each speaker: 60 s talk + 20 s glow + grow<small>groups of 4: 45 s + 15 s</small></div><div><b>3 · Switch</b>0:30<small>write your score (1–3)</small></div></div>' +
        '<div class="stems"><b>Coach: glow first, then grow.</b>' + C.stems.map(function (s) { return '<span>“' + esc(s) + '”</span>'; }).join('') + '</div>' +
        '<div class="scores">' + C.scores.map(function (s) { return '<span>' + esc(s) + '</span>'; }).join('') + '</div>' + icq(st.icq);
    } else if (st.round && S.part === 0) {
      h = '<div class="drill"><div class="dname">“' + esc(st.name) + '”</div><ol class="dsteps">' + st.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' +
        (st.dial ? '<div class="dial">' + st.dial.map(function (d, i) { return '<span class="' + (i === 3 ? 'on' : '') + '">' + esc(d) + '</span>'; }).join('') + '</div>' : '') + icq(st.icq) + '</div>';
    } else if (st.round && S.part === 1) {
      h = laneBar(L.PLANS.round) + cards({ plans: L.PLANS.round }) +
        (S.showCheck ? '<div class="checklist"><b>Coach checklist</b>' + st.check.map(function (c) { return '<span>☐ ' + esc(c) + '</span>'; }).join('') + '</div>' : '');
    } else if (st.round && S.part === 2) {
      var nx = C.steps[S.step + 1];
      h = '<div class="switch"><div class="big"><p>✍ Write your score on your Focus Card</p></div>' +
        '<div class="scores">' + C.scores.map(function (s) { return '<span>' + esc(s) + '</span>'; }).join('') + '</div>' +
        '<div class="stems"><b>Coach:</b>' + C.stems.map(function (s) { return '<span>“' + esc(s) + '”</span>'; }).join('') + '</div>' +
        (nx ? '<p class="next">Next: ' + esc(nx.title) + '</p>' : '') + '</div>';
    } else if (st.id === 'replay') {
      h = '<div class="lines">' + st.lines.map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') + '</div>' + laneBar(L.PLANS.replay) + cards({ plans: L.PLANS.replay });
    } else if (st.id === 'reflect') {
      h = '<div class="big"><p>Write 3 sentences on your Focus Card:</p><ol class="list">' + st.frames.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ol>' +
        '<p class="foot">📣 ' + esc(K.reminder || C.reminder) + '</p></div>';
    }
    return h;
  }

  function renderLesson() {
    var st = step();
    $('title').textContent = (S.step + 1) + '/' + C.steps.length + ' · ' + st.title + (st.round ? ' · ' + PARTS[S.part] : '');
    $('stage').className = 'stage lesson s-' + st.id + (st.round ? ' part' + S.part : '');
    $('stage').innerHTML = lessonHtml();
    var secs = partSecs();
    $('timerBtn').hidden = !secs;
    $('checkBtn').hidden = !(st.round && S.part === 1);
    $('checkBtn').setAttribute('aria-pressed', !!S.showCheck);
    $('back').disabled = S.step === 0 && S.part === 0;
    $('next').textContent = S.step === C.steps.length - 1 ? 'Finish ✓' : st.round && S.part < 2 ? PARTS[S.part + 1] + ' ▶' : 'Next ▶';
    paintTime();
    fitCards();
  }

  function paintTime() {
    if (S.phase !== 'lesson') return;
    var secs = partSecs();
    if (secs) {
      var b = $('timerBtn');
      b.innerHTML = (S.tm.running ? '<b>||</b> ' : '<b>▶</b> ') + fmt(leftNow());
      b.className = 'btn tbtn' + (S.tm.running ? ' run' : '') + (leftNow() <= 0 ? ' zero' : '');
      b.setAttribute('aria-label', (S.tm.running ? 'Pause' : 'Start') + ' the timer');
    }
    // the lesson clock: elapsed since Start, amber when 2+ minutes behind the plan
    var c = $('clock');
    c.hidden = !S.startedAt;
    if (S.startedAt) {
      var el = (Date.now() - S.startedAt) / 1000, nx = C.steps[S.step + 1], end = (nx ? nx.plan : 50) * 60;
      c.textContent = '🕑 ' + fmt(el) + ' / 50:00';
      c.className = 'clock' + (el > end + 120 ? ' late' : '');
      c.title = el > end + 120 ? 'Behind the plan by ' + fmt(el - end) : 'On time';
    }
  }
  function tick() {
    if (S.phase !== 'lesson') return;
    var t = S.tm;
    if (t.running && Date.now() >= t.endAt) { t.running = false; t.left = 0; save(); tone([880, 660, 880], 0.15, 0.3, 0.35); render(); return; }
    var plans = lanePlans(), st = step();
    if (plans && t.running) { // a chime when a lane moves on (talk -> feedback -> next speaker)
      var e = elapsed(), changed = false;
      ['trio', 'quad'].forEach(function (l, li) {
        var at = L.turnAt(plans[l], e), key = at.turn + at.part;
        if (lastLane[l] !== undefined && lastLane[l] !== key) { changed = true; tone(at.part === 'talk' ? [523, 784] : [659, 523], 0.1, 0.25, li ? 0.22 : 0.3); }
        lastLane[l] = key;
      });
      if (changed) { $('stage').innerHTML = lessonHtml(); fitCards(); }
      else { var lanes = document.querySelector('.lanes'); if (lanes) lanes.outerHTML = laneBar(plans); }
    }
    if (st.id === 'warm' && t.running) { $('stage').innerHTML = lessonHtml(); }
    paintTime();
  }
  function toggleTimer() {
    unlock();
    var t = S.tm;
    if (!S.startedAt) S.startedAt = Date.now();
    if (t.running) { t.left = leftNow(); t.running = false; }
    else { if (t.left <= 0) { t.left = t.secs; lastLane = {}; } t.endAt = Date.now() + t.left * 1000; t.running = true; tone([523, 659], 0.08, 0.2, 0.25); }
    save(); render();
  }
  function go(d) {
    unlock();
    if (!S.startedAt) S.startedAt = Date.now();
    var st = step();
    if (d > 0) {
      if (st.round && S.part < 2) S.part++;
      else if (S.step < C.steps.length - 1) { S.step++; S.part = 0; }
      else { Kru.endGame(); return; }
    } else {
      if (st.round && S.part > 0) S.part--;
      else if (S.step > 0) { S.step--; S.part = step().round ? 2 : 0; }
    }
    S.showIcq = false; S.showCheck = false;
    resetTimer(); save(); render();
  }
  /** Cards: the most columns-and-text-size that fits, names never below 16 px (the stage scrolls past that). */
  function fitCards() {
    var box = $('cards');
    if (!box) return;
    var n = box.children.length, W = box.clientWidth, H = box.clientHeight;
    if (!n || !W || !H) return;
    var maxSz = 1, maxCh = 4;
    groupsToday().forEach(function (g) { maxSz = Math.max(maxSz, g.length); g.forEach(function (k) { maxCh = Math.max(maxCh, Math.min(14, nick(k).length + 2)); }); });
    var best = { f: 0, c: 1 };
    for (var c = 1; c <= Math.min(n, 6); c++) {
      var rows = Math.ceil(n / c), cw = (W - 6 * (c - 1)) / c, ch = (H - 6 * (rows - 1)) / rows;
      var f = Math.min((ch - 8) / (maxSz * 1.15), (cw - 34) / (0.58 * maxCh + 1.4), 34);
      if (f > best.f) best = { f: f, c: c };
    }
    box.style.gridTemplateColumns = 'repeat(' + best.c + ', minmax(0, 1fr))';
    box.style.fontSize = Math.max(16, Math.floor(best.f)) + 'px';
  }

  // =================================================================================================================
  function render() {
    document.body.className = 'lme ph-' + S.phase;
    $('setupBar').hidden = S.phase !== 'setup';
    $('lessonBar').hidden = S.phase !== 'lesson';
    if (S.phase === 'setup') renderSetup(); else renderLesson();
  }

  $('stage').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.mode) { S.mode = b.dataset.mode; sel = null; save(); render(); return; }
    if (b.dataset.k) { tapChip(b.dataset.k); return; }
    if (b.dataset.g) { moveTo(b.dataset.g); return; }
    var x = b.dataset.x;
    if (x === 'pasteG') openPaste('g');
    else if (x === 'pasteW') openPaste('w');
    else if (x === 'start') { unlock(); S.phase = 'lesson'; S.step = 0; S.part = 0; S.startedAt = null; sel = null; resetTimer(); save(); render(); }
    else if (x === 'icq') { S.showIcq = !S.showIcq; save(); render(); }
  });
  $('popBody').addEventListener('click', function (e) { var b = e.target.closest('[data-sk]'); if (b && skillKey) toggleSkill(b.dataset.sk); });
  $('popGo').addEventListener('click', readPaste);
  $('popClose').addEventListener('click', closePop);
  $('timerBtn').addEventListener('click', toggleTimer);
  $('checkBtn').addEventListener('click', function () { S.showCheck = !S.showCheck; save(); render(); });
  $('next').addEventListener('click', function () { go(1); });
  $('back').addEventListener('click', function () { go(-1); });

  // ⚙ menu
  function closeMenu() { $('menuBack').hidden = true; }
  $('more').addEventListener('click', function () {
    $('remind').value = K.reminder || C.reminder;
    $('jump').innerHTML = C.steps.map(function (st, i) { return '<option value="' + i + '"' + (i === S.step ? ' selected' : '') + '>' + (i + 1) + '. ' + esc(st.title) + '</option>'; }).join('');
    $('jumpRow').hidden = S.phase !== 'lesson';
    $('toSetup').hidden = S.phase !== 'lesson';
    $('menuBack').hidden = false;
  });
  $('menuClose').addEventListener('click', closeMenu);
  $('menuBack').addEventListener('click', function (e) { if (e.target === this) closeMenu(); });
  $('remind').addEventListener('input', function () { K.reminder = $('remind').value.trim(); saveKeep(); });
  $('jump').addEventListener('change', function () { S.step = +this.value; S.part = 0; resetTimer(); save(); closeMenu(); render(); });
  $('toSetup').addEventListener('click', function () { S.phase = 'setup'; save(); closeMenu(); render(); });
  $('restartClock').addEventListener('click', function () { S.startedAt = Date.now(); save(); closeMenu(); render(); });

  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') tick(); });
  window.addEventListener('resize', fitCards);
  Kru.onFinishRequest(function () { Kru.finish([]); }); // a tool: no points, nothing goes to the Sheet

  var contentReady = fetch('content.json').then(function (r) { return r.json(); });
  Kru.ready(function (session) {
    contentReady.then(function (c) {
      C = c;
      var seen = {};
      students = (session.teams || []).filter(function (t) { return t.members && t.members[0]; }).map(function (t) {
        var m = t.members[0], key = m.no + ':' + m.nick;
        if (seen[key]) key += '#' + t.id;
        seen[key] = 1;
        return { key: key, tid: t.id, no: m.no, nick: m.nick };
      }).sort(function (a, b) { return (a.no - b.no) || String(a.nick).localeCompare(String(b.nick)); });
      var has = {}; students.forEach(function (s) { has[s.key] = 1; });
      var kp = session.keep;
      K = kp && kp.v === 1 && Array.isArray(kp.groups) ? kp : { v: 1, groups: [], weak: {}, unknown: [] };
      K.weak = K.weak || {};
      K.groups = K.groups.map(function (g) { return g.filter(function (k) { return has[k]; }); }).filter(function (g) { return g.length; }); // students who left the roster
      var d = session.day;
      if (d && Array.isArray(d.absent)) day = { absent: d.absent.filter(function (k) { return has[k]; }) };
      else { var ids = session.absentIds || []; day = { absent: students.filter(function (s) { return ids.indexOf(s.tid) >= 0; }).map(function (s) { return s.key; }) }; }
      var rs = session.resume;
      S = rs && rs.v === 1 ? rs : { v: 1, phase: 'setup', step: 0, part: 0, startedAt: null, mode: 'move' };
      if (S.step >= C.steps.length) S.step = 0;
      if (!S.tm) resetTimer();
      if (S.phase === 'lesson' && !K.groups.length) S.phase = 'setup';
      render();
      clearInterval(iv); iv = setInterval(tick, 250);
    }).catch(function () { $('stage').textContent = 'Could not load the lesson. Close the tool and open it again.'; });
  });
})();

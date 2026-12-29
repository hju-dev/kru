/* Let Me Explain Workshop (Henry, Dec 1): a class tool that leads the 50-minute presentation workshop on the TV.
   Setup (on the phone, before class): paste the groups and the weakness list from Henry's notes (KruLesson reads them),
   fix anything it could not match, mark today's absent students. Kept on this phone only (Kru.saveKeep / saveDay).
   Lesson (mirrored): 12 screens, Back / Next. The warm-up has 4 steps. A round = Read (0:30) -> Turns (4:00: 3 x (60 + 20);
   groups are 2 or 3, two coaches, Henry keeps time; a pair takes a break on the 3rd turn) -> Switch (0:30). Focus students for that round's skill speak first,
   but NO weakness is ever written on a lesson screen (the TV shows what the phone shows). No points (Kru.finish([])). */
(function () {
  'use strict';
  var L = window.KruLesson;
  var $ = function (id) { return document.getElementById(id); };
  var COLORS = ['#FFB703', '#FF6B6B', '#2EC4B6', '#A7D129', '#9B7BFF', '#4CC9F0', '#FF9EC7', '#FFB27A', '#7CE0B3', '#E8D38C', '#F15BB5', '#00BBF9'];

  var C = null;        // content.json
  var students = [];   // { key, tid, no, nick }
  var K = null;        // kept for this class: { v, groups: [[key]], weak: { key: [skill] }, names: { key: edited name }, reminder }
  var day = null;      // { absent: [key] }
  var S = null;        // screen state: { v, phase: setup | lesson, step, part, startedAt, tm: { secs, left, endAt, running }, mode }
  var sel = null;      // setup: the student tapped first (key)
  var audio = null, iv = 0, lastLane = {};

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function save() { Kru.saveState(S); }
  function saveKeep() { Kru.saveKeep(K); }
  function saveDay() { Kru.saveDay(day); }
  function nick(k) { if (K && K.names && K.names[k]) return K.names[k]; var s = students.filter(function (x) { return x.key === k; })[0]; return s ? s.nick : k.replace(/^\d+:/, ''); }
  function isAbsent(k) { return day.absent.indexOf(k) >= 0; }
  function present(g) { return g.filter(function (k) { return !isAbsent(k); }); }
  function fmt(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function step() { return C.steps[S.step]; }
  function isRound() { return !!step().round; }

  // ---------- sound (after a tap) ----------
  function unlock() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {}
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
    var big = K.groups.filter(function (g) { return present(g).length > 3; }).length;
    if (big) warn.push(big + ' group' + (big === 1 ? ' has' : 's have') + ' more than 3: tap a student, then ＋ for a new group.');
    var one = K.groups.filter(function (g) { return present(g).length === 1; }).length;
    if (one) warn.push(one + ' group' + (one === 1 ? ' has' : 's have') + ' only 1 student here today: move them.');
    $('stage').className = 'stage setup';
    $('stage').innerHTML =
      '<div class="tools"><div class="seg" role="group" aria-label="What a tap does">' +
        [['move', '↔ Move'], ['absent', 'Absent'], ['skills', 'Skills'], ['name', '✎ Name']].map(function (m) { return '<button type="button" data-mode="' + m[0] + '" aria-pressed="' + (S.mode === m[0]) + '">' + m[1] + '</button>'; }).join('') +
      '</div><button type="button" class="btn" data-x="pasteG">📋 Groups</button><button type="button" class="btn" data-x="pasteW">📋 Skills list</button>' +
      '<span class="grow"></span><button type="button" class="btn gold" data-x="start"' + (K.groups.length ? '' : ' disabled') + '>▶ Start</button></div>' +
      '<div class="hint">' + (warn.length ? warn.map(function (w) { return '<p>⚠ ' + w + '</p>'; }).join('') : '<p class="ok">✓ Ready: ' + K.groups.length + ' groups. Weaknesses only show here, never on the lesson screens.</p>') +
        '<p class="mode">' + { move: 'Tap a student, then another student to swap, or a group number to move them there.', absent: 'Tap a student who is absent today (tap again if they come).', skills: 'Tap a student to set their 2 focus skills.', name: 'Tap a student to change the name shown in this activity.' }[S.mode] + '</p></div>' +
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
    if (S.mode === 'name') { openName(k); return; }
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
  // the name pop-up (setup only): changes what this activity shows, kept on this phone; the class roster is not touched
  var nameKey = null;
  function rosterName(k) { var s = students.filter(function (x) { return x.key === k; })[0]; return s ? s.nick : ''; }
  function openName(k) {
    nameKey = k; pasting = 'n';
    $('popTitle').textContent = 'Name for No. ' + k.split(':')[0] + ' (roster: ' + rosterName(k) + ')';
    $('popBody').innerHTML = '<input id="nameBox" class="namebox" maxlength="24" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="done" />';
    $('nameBox').value = nick(k);
    $('popGo').hidden = false; $('popGo').textContent = 'Save ✓';
    $('popBack').classList.add('high'); // the iPhone keyboard covers the lower half
    $('popBack').hidden = false;
    $('nameBox').focus(); $('nameBox').select();
    $('nameBox').addEventListener('keydown', function (e) { if (e.key === 'Enter') saveName(); });
  }
  function saveName() {
    var v = $('nameBox').value.replace(/\s+/g, ' ').trim();
    K.names = K.names || {};
    if (!v || v === rosterName(nameKey)) delete K.names[nameKey]; else K.names[nameKey] = v; // empty = back to the roster name
    saveKeep(); closePop(); render();
  }
  // the paste pop-up (setup only)
  var pasting = null;
  function openPaste(kind) {
    pasting = kind;
    $('popTitle').textContent = kind === 'g' ? 'Paste your groups' : 'Paste the weakness list';
    $('popBody').innerHTML = '<p class="small">' + (kind === 'g' ? 'One group per line, e.g. “1 Name (Voice), Name (Body), Name (Gestures)”. Lines without commas are skipped.' : 'One student per line, e.g. “Name  Gestures 20%  Eye Contact 40%”. Ties are fine: the first two skills named are used. Body = Posture.') + '</p>' +
      '<textarea id="pasteBox" rows="6" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea><p class="small" id="pasteOut"></p>';
    $('popGo').hidden = false; $('popGo').textContent = 'Read it ✓';
    $('popBack').hidden = false;
  }
  function readPaste() {
    if (pasting === 'n') { saveName(); return; }
    var text = $('pasteBox').value;
    var known = students.map(function (s) { return { key: s.key, no: s.no, nick: s.nick, alias: (K.names || {})[s.key] }; });
    if (pasting === 'g') {
      var r = L.parseGroups(text, known);
      if (!r.groups.length) { $('pasteOut').textContent = 'No groups found. Is there one group per line, with commas between the names?'; return; }
      K.groups = r.groups; K.unknown = r.unknown;
    } else {
      var w = L.parseWeak(text, known);
      if (!Object.keys(w.weak).length) { $('pasteOut').textContent = 'No students found. Is there one student per line?'; return; }
      Object.keys(w.weak).forEach(function (k) { K.weak[k] = w.weak[k]; });
      K.unknown = (K.unknown || []).concat(w.unknown.filter(function (n) { return (K.unknown || []).indexOf(n) < 0; }));
    }
    saveKeep(); closePop(); render();
  }
  function closePop() { $('popBack').hidden = true; $('popBack').classList.remove('high'); pasting = null; skillKey = null; nameKey = null; }

  // =================================================================================================================
  // LESSON (mirrored to the TV). Names only: nothing here may show a weakness.
  // =================================================================================================================
  var PARTS = ['Read', 'Turns', 'Switch'];
  var WARM = [ // the warm-up, one step per screen
    ['Breathe 4 · 4 · 4, three times', ''], ['Shake out your hands and shoulders', '👐'], ['Stand tall', '🧍'], ['Say your opener all together, twice!', '📣'],
  ];
  function partsOf(st) { return st.round ? 3 : st.id === 'warm' ? WARM.length : 1; }
  function partSecs() {
    var st = step();
    if (st.round) return [30, 240, 30][S.part];
    if (st.id === 'warm') return S.part === 0 ? 36 : 0; // only the breathing step has a clock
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
      // a pair rests while the trios have their 3rd speaker
      if (at && ord.length === 2) lis += '<li class="brk' + (at.turn === 2 && at.part !== 'done' ? ' now' : '') + '"><b>3</b><span class="nm">Break</span></li>';
      return '<div class="card" style="--gc:' + COLORS[gi % COLORS.length] + '"><span class="gn">' + (gi + 1) + '</span><ol>' + lis + '</ol></div>';
    }).join('') + '</div>';
  }
  function laneBar(plans) {
    var e = elapsed(), have = {};
    groupsToday().forEach(function (g) { have[L.lane(g.length)] = 1; });
    return '<div class="lanes">' + ['trio', 'quad'].filter(function (l) { return have[l]; }).map(function (l) {
      var at = L.turnAt(plans[l], e), n = plans[l].length;
      var txt = at.part === 'done' ? 'All done ✓' : 'Speaker ' + (at.turn + 1) + ' of ' + n + ' · ' + (at.part === 'talk' ? 'talk' : 'feedback') + ' <b>' + fmt(at.left) + '</b>';
      return '<div class="lane ' + at.part + '">' + txt + '</div>';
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
      var e = S.part === 0 ? elapsed() : 0, on = S.part === 0 && (S.tm.running || e > 0), breath = on && e < 36;
      var ph = Math.floor((e % 12) / 4), word = ['Breathe in', 'Hold', 'Breathe out'][ph], cnt = 4 - Math.floor(e % 4);
      h = '<div class="warm">' +
        '<div class="breath ' + (breath ? ['in', 'hold', 'out'][ph] : on || S.part ? 'after' : '') + '"><span>' + (S.part ? WARM[S.part][1] : breath ? word + '<b>' + cnt + '</b>' : on ? '😌' : '🌬') + '</span></div>' +
        '<div class="wsteps">' + WARM.map(function (x, i) {
          var note = i === 0 && S.part === 0 ? (breath ? (Math.floor(e / 12) + 1) + ' of 3' : on ? '✓' : '') : '';
          return '<p class="' + (i === S.part ? 'go' : '') + '">' + (i + 1) + '. ' + esc(x[0]) + (note ? ' <i>' + note + '</i>' : '') + '</p>';
        }).join('') +
        (S.part === 0 && !on ? '<p class="small">Tap ▶ for the breathing circle.</p>' : '') + '</div></div>';
    } else if (st.id === 'groups') {
      h = '<div class="roles">' + C.roles.map(function (r) { return '<span><b>' + esc(r[0]) + '</b> ' + esc(r[1]) + '</span>'; }).join('') + '</div>' + cards({});
    } else if (st.id === 'how') {
      h = '<div class="how"><div class="flow"><div><b>1 · Read</b>0:30<small>read the drill</small></div><div><b>2 · Turns</b>60 s talk<small>+ 20 s feedback</small></div><div><b>3 · Switch</b>0:30<small>write your score</small></div></div>' +
        '<div class="stems"><b>Coaches: glow, then grow.</b>' + C.stems.map(function (s) { return '<span>“' + esc(s) + '”</span>'; }).join('') + '</div>' +
        '<div class="scores">' + C.scores.map(function (s) { return '<span>' + esc(s) + '</span>'; }).join('') + '</div>' + icq(st.icq) + '</div>';
    } else if (st.round && S.part === 0) {
      h = '<div class="drill"><div class="dname">“' + esc(st.name) + '”</div><ol class="dsteps">' + st.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' +
        (st.dial ? '<div class="dial">' + st.dial.map(function (d, i) { return '<span class="' + (i === 3 ? 'on' : '') + '">' + esc(d) + '</span>'; }).join('') + '</div>' : '') + icq(st.icq) + '</div>';
    } else if (st.round && S.part === 1) {
      var list = S.showCheck === 'speaker' ? st.speaker : S.showCheck ? st.check : null;
      h = laneBar(L.PLANS.round) + cards({ plans: L.PLANS.round }) +
        (list ? '<div class="checklist"><b>' + (S.showCheck === 'speaker' ? 'Speaker' : 'Coach') + ' checklist</b>' + list.map(function (c) { return '<span>☐ ' + esc(c) + '</span>'; }).join('') + '</div>' : '');
    } else if (st.round && S.part === 2) {
      var nx = C.steps[S.step + 1];
      h = '<div class="switch"><p class="say">✍ Write your score on your Focus Card</p>' +
        '<div class="scores">' + C.scores.map(function (s) { return '<span>' + esc(s) + '</span>'; }).join('') + '</div>' +
        '<div class="stems"><b>Coach:</b>' + C.stems.map(function (s) { return '<span>“' + esc(s) + '”</span>'; }).join('') + '</div>' +
        (nx ? '<p class="next">Next: ' + esc(nx.title) + '</p>' : '') + '</div>';
    } else if (st.id === 'replay') {
      h = '<div class="rhead"><p>' + st.lines.map(esc).join(' ') + '</p>' + laneBar(L.PLANS.replay) + '</div>' + cards({ plans: L.PLANS.replay });
    } else if (st.id === 'reflect') {
      h = '<div class="big"><p>Write 3 sentences on your Focus Card:</p><ol class="list">' + st.frames.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ol>' +
        '<p class="foot">📣 ' + esc(K.reminder || C.reminder) + '</p></div>';
    }
    return h;
  }

  function paintStage() { $('stage').innerHTML = lessonHtml(); fitStage(); }
  function renderLesson() {
    var st = step();
    $('title').textContent = (S.step + 1) + '/' + C.steps.length + ' · ' + st.title + (st.round ? ' · ' + PARTS[S.part] : st.id === 'warm' ? ' · ' + (S.part + 1) + ' of ' + WARM.length : '');
    $('stage').className = 'stage lesson s-' + st.id + (st.round ? ' part' + S.part : '');
    paintStage();
    var secs = partSecs();
    $('timerBtn').hidden = !secs;
    ['coach', 'speaker'].forEach(function (w) {
      var b = $(w === 'coach' ? 'checkBtn' : 'speakBtn');
      b.hidden = !(st.round && S.part === 1);
      b.setAttribute('aria-pressed', S.showCheck === w);
    });
    // the focus replay: the five drills are one tap away, in the bottom bar
    var replay = st.id === 'replay';
    $('drills').hidden = !replay;
    if (replay) $('drills').innerHTML = C.steps.map(function (x, i) { return x.round ? '<button type="button" class="btn" data-drill="' + i + '">' + esc(x.short) + '</button>' : ''; }).join('');
    $('back').textContent = replay ? '◀' : '◀ Back';
    $('back').setAttribute('aria-label', 'Back');
    $('back').disabled = S.step === 0 && S.part === 0;
    $('next').textContent = S.step === C.steps.length - 1 ? 'Finish ✓' : st.round && S.part < 2 ? PARTS[S.part + 1] + ' ▶' : replay ? '▶' : 'Next ▶';
    $('next').setAttribute('aria-label', st.round && S.part < 2 ? PARTS[S.part + 1] : S.step === C.steps.length - 1 ? 'Finish' : 'Next');
    paintTime();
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
      if (changed) paintStage();
      else { var lanes = document.querySelector('.lanes'); if (lanes) lanes.outerHTML = laneBar(plans); }
    }
    if (st.id === 'warm' && t.running) paintStage();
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
      if (S.part < partsOf(st) - 1) S.part++;
      else if (S.step < C.steps.length - 1) { S.step++; S.part = 0; }
      else { Kru.endGame(); return; }
    } else {
      if (S.part > 0) S.part--;
      else if (S.step > 0) { S.step--; S.part = partsOf(step()) - 1; }
    }
    S.showIcq = false; S.showCheck = '';
    closeDrill();
    resetTimer(); save(); render();
  }
  /** Everything on a lesson screen must be visible: names are measured into the cards, other screens shrink until they fit. */
  function fitStage() {
    if (S.phase !== 'lesson') return;
    if ($('cards')) { fitCards(); return; }
    var box = $('stage'), kids = [].slice.call(box.children), z = 1;
    kids.forEach(function (k) { k.style.zoom = ''; });
    while (box.scrollHeight > box.clientHeight + 1 && z > 0.6) { z -= 0.04; kids.forEach(function (k) { k.style.zoom = z; }); }
  }
  /** Try 1-6 columns, names stacked or side by side, and keep the biggest text where every name is fully visible. */
  function fitCards() {
    var box = $('cards');
    if (!box || !box.children.length || !box.clientWidth || !box.clientHeight) return;
    var n = box.children.length, best = { f: 0, c: 1, row: false };
    function lay(c, row, f) {
      box.classList.toggle('rows', row);
      box.style.gridTemplateColumns = 'repeat(' + c + ', minmax(0, 1fr))';
      box.style.fontSize = f + 'px';
    }
    function ok() {
      if (box.scrollHeight > box.clientHeight + 1) return false;
      return [].every.call(box.children, function (card) {
        var ol = card.querySelector('ol');
        return ol.offsetHeight <= card.clientHeight && ol.scrollWidth <= ol.clientWidth &&
          [].every.call(card.querySelectorAll('.nm'), function (x) { return x.scrollWidth <= x.clientWidth; });
      });
    }
    [false, true].forEach(function (row) {
      for (var c = 1; c <= Math.min(n, 6); c++) {
        for (var f = 30; f > best.f; f--) { lay(c, row, f); if (ok()) { best = { f: f, c: c, row: row }; break; } }
      }
    });
    lay(best.c, best.row, best.f || 11);
  }

  // =================================================================================================================
  function render() {
    document.body.className = 'lme ph-' + S.phase + (document.body.classList.contains('kart') ? ' kart' : ''); // keep the art layer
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
  function toggleCheck(w) { S.showCheck = S.showCheck === w ? '' : w; save(); render(); }
  $('checkBtn').addEventListener('click', function () { toggleCheck('coach'); });
  $('speakBtn').addEventListener('click', function () { toggleCheck('speaker'); });
  // the focus replay: one drill's instructions on top of the slide (the replay clock keeps running)
  function openDrill(i) {
    var st = C.steps[i];
    $('drillTitle').textContent = st.title.split('· ')[1] + ': ' + st.name;
    $('drillList').innerHTML = st.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
    $('drillBack').hidden = false;
  }
  function closeDrill() { $('drillBack').hidden = true; }
  $('drills').addEventListener('click', function (e) { var b = e.target.closest('[data-drill]'); if (b) openDrill(+b.dataset.drill); });
  $('drillClose').addEventListener('click', closeDrill);
  $('drillBack').addEventListener('click', function (e) { if (e.target === this) closeDrill(); });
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
  window.addEventListener('resize', fitStage);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (S) fitStage(); });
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
      if (S.part >= partsOf(step())) S.part = 0;
      if (S.showCheck === true) S.showCheck = 'coach';
      if (!S.tm) resetTimer();
      if (S.phase === 'lesson' && !K.groups.length) S.phase = 'setup';
      render();
      clearInterval(iv); iv = setInterval(tick, 250);
    }).catch(function () { $('stage').textContent = 'Could not load the lesson. Close the tool and open it again.'; });
  });
})();

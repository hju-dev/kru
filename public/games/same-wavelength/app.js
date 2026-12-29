/**
 * Same Wavelength: a scale has two ends. The clue giver sees a hidden target on it and says one clue; the guesser
 * drags a marker and reveals. 1-on-1 = one shared score; class = the two chosen students score for their team.
 * Rules in logic.js. Memory = Kru.saveKeep (games.json keepAs): { used: [scales], names: { name: [...] } }.
 * Screens: pass -> target (secret) -> clue -> guess -> reveal. The TV is mirrored, so the class pass screen asks
 * Henry to stop mirroring, and the clue screen to mirror again.
 */
(function () {
  'use strict';
  var W = KruWave, P = KruPair;
  var COLORS = ['#FFB703', '#FF6B6B', '#2EC4B6', '#9B7BFF', '#4CC9F0', '#A7D129', '#F15BB5', '#FF9F1C', '#00BBF9', '#C77DFF'];
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  var S = null, SCALES = {}, INTRO = [], duel = false, teams = [], level = 'M.2';
  var keep = { used: [], names: {} };

  function save() { Kru.saveState(S); }
  function turn() { return S.turns[S.turns.length - 1]; }
  function ids() { return teams.map(function (t) { return t.id; }); }
  function team(id) { return teams.filter(function (t) { return t.id === id; })[0]; }
  function color(id) { return COLORS[Math.max(0, ids().indexOf(id)) % COLORS.length]; }
  function total() { return W.length(duel ? 2 : teams.length) + (S.extra || 0); }
  /** 0 = clue giver, 1 = guesser. */
  function person(i) {
    var t = turn();
    if (duel) return S.names[(S.turns.length - 1 + i) % 2]; // they swap every turn
    return t.who[i] || team(t.team).name + (i ? ' guesser' : ' clue giver');
  }

  // ---------- scales and students ----------
  function had(key) {
    return duel ? S.names.some(function (n) { return P.had(keep.names, n, key); }) : keep.used.indexOf(key) >= 0;
  }
  function forget(keys) {
    if (duel) P.forget(keep.names, S.names, keys);
    else keep.used = keep.used.filter(function (k) { return keys.indexOf(k) < 0; });
  }
  function draw(t) {
    t.scale = W.scale(SCALES[duel ? S.level : level], had, forget);
    t.target = W.target();
    if (duel) P.mark(keep.names, S.names, W.id(t.scale));
    else keep.used.push(W.id(t.scale));
    Kru.saveKeep(keep);
  }
  /** Two students of the team; nobody again until the whole team has had a go. */
  function choose(t) {
    var members = team(t.team).members;
    var list = members.map(function (m) { return m.key || m.nick; });
    t.who = []; t.ids = [];
    for (var i = 0; i < Math.min(2, list.length); i++) {
      var free = list.filter(function (id) { return id !== t.ids[0]; });
      var got = KruPicker.next(S.picked[t.team] || [], free);
      S.picked[t.team] = got.picked;
      t.ids.push(got.id);
      t.who.push(members[list.indexOf(got.id)].nick);
    }
  }

  // ---------- turns ----------
  function newTurn() {
    var t = { team: duel ? 0 : teams[S.turns.length % teams.length].id, who: [], ids: [], guess: 50, done: false };
    S.turns.push(t);
    draw(t);
    if (!duel) choose(t);
    S.phase = 'pass';
    save(); render();
  }
  function startMatch(names) {
    S.names = names; S.turns = []; S.extra = 0;
    sync(); newTurn();
  }
  /** Tell Kru how each team's points moved. */
  function sync() {
    if (duel) return;
    teams.forEach(function (x) {
      var now = W.score(S.turns, x.id), d = now - (S.sent[x.id] || 0);
      if (d) Kru.score(x.id, d, 'same-wavelength');
      S.sent[x.id] = now;
    });
  }

  // ---------- sound ----------
  var audio = null;
  function tones(list) {
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'ambient';
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      list.forEach(function (f, i) {
        var t = audio.currentTime + i * 0.11, o = audio.createOscillator(), g = audio.createGain();
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.25);
      });
    } catch (e) {}
  }

  // ---------- drawing ----------
  function scoreLine() {
    if (duel) return '<span class="who">Together <b>' + W.score(S.turns) + '</b></span>';
    return teams.map(function (x) {
      return '<button type="button" class="who" data-tm="' + x.id + '">' + Kru.badge(x, color(x.id)) + '<b>' + W.score(S.turns, x.id) + '</b></button>';
    }).join('');
  }
  /** The scale. o.target = draw the scoring zones; o.guess = draw the marker; o.drag = the marker can be moved. */
  function scaleHtml(t, o) {
    var zones = '';
    if (o.target) {
      zones = W.BANDS.slice().reverse().map(function (b) {
        var from = Math.max(0, t.target - b[0]), to = Math.min(100, t.target + b[0]);
        return '<i class="zone z' + b[1] + '" style="left:' + from + '%;width:' + (to - from) + '%"></i>';
      }).join('') + '<i class="target" style="left:' + t.target + '%"><b>' + t.target + '</b></i>';
    }
    var mark = o.guess ? '<i class="mark" style="left:' + t.guess + '%"><b>' + t.guess + '</b></i>' : '';
    return '<div class="scale"><div class="ends"><b>' + esc(t.scale[0]) + '</b><b>' + esc(t.scale[1]) + '</b></div>' +
      '<div class="pad"' + (o.drag ? ' id="pad" role="slider" aria-label="Your guess" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + t.guess + '"' : '') + '>' +
      '<div class="track" id="track">' + zones + mark + '</div></div></div>';
  }
  function teamTag(t) {
    return duel ? '' : '<p class="teamtag" style="border-color:' + color(t.team) + '">' + esc(team(t.team).name + ': ' + person(0) + ' gives the clue, ' + person(1) + ' guesses') + '</p>';
  }
  function passScreen() {
    var t = turn(), giver = person(0), guesser = person(1);
    var html = P.passHtml({ to: giver, mirror: !duel, lines: [duel ? 'Only you look. ' + guesser + ' looks away.' : 'Only ' + giver + ' looks at the phone.'] });
    if (duel) return html;
    return teamTag(t) + html.replace('<div class="acts">', '<div class="scoreline">' + scoreLine() + '</div><div class="acts">' + P.btn('repick', 'Pick again'));
  }
  function render() {
    var p = S.phase, t = turn(), html = '';
    if (p === 'setup') html = P.setupHtml({ names: S.names, level: S.level });
    else if (p === 'pass') html = passScreen();
    else if (p === 'target') {
      html = '<div class="play"><p class="say">' + esc(person(0)) + ': think of one clue for this spot.</p>' + scaleHtml(t, { target: true }) +
        '<div class="acts">' + P.btn('other', 'Another scale') + P.btn('hide', 'Hide it', 'gold') + '</div></div>';
    } else if (p === 'clue') {
      html = P.cover('Hidden', (duel ? '<p>' + esc(person(0)) + ', give the phone to ' + esc(person(1)) + '.</p>' : '<p>Start mirroring again.</p>') +
        '<p>' + esc(person(0)) + ', then say your one clue.</p>', P.btn('peek', 'See it again') + P.btn('guess', 'Ready to guess', 'gold'));
    } else if (p === 'guess') {
      html = '<div class="play"><p class="say">' + esc(person(1)) + ': drag the marker.</p>' + scaleHtml(t, { guess: true, drag: true }) +
        '<div class="acts">' + P.btn('reveal', 'Reveal', 'gold') + '</div></div>';
    } else if (p === 'reveal') {
      var got = W.points(t.target, t.guess), off = Math.abs(t.target - t.guess);
      html = '<div class="play"><p class="say big">' + (got ? '+' + got + (got === 4 ? ' Same wavelength!' : got === 3 ? ' Very close!' : ' Close!') : 'No points this time') +
        ' <small>' + (off ? off + ' away' : 'exactly') + '</small></p>' + scaleHtml(t, { target: true, guess: true }) +
        '<div class="foot"><div class="scoreline">' + scoreLine() + '</div>' + P.btn('undo', 'Undo') +
        P.btn('next', S.turns.length >= total() ? 'Result ▶' : 'Next ▶', 'gold') + '</div></div>';
    } else if (p === 'result') {
      var btns = P.btn('back', '◀ Last turn') + (duel ? P.btn('setup', 'Change players') + P.btn('rematch', 'Play again', 'gold') : P.btn('more', 'One more each') + P.btn('podium', 'Podium ▶', 'gold'));
      html = duel
        ? P.cover(esc(S.names[0] + ' and ' + S.names[1]), '<div class="scores"><div>Points<b>' + W.score(S.turns) + ' of ' + S.turns.length * 4 + '</b></div></div>', btns)
        : P.cover('Final scores', '<div class="scoreline">' + scoreLine() + '</div>', btns);
    }
    $('stage').innerHTML = html;
    $('info').textContent = !t || p === 'setup' || p === 'result' ? (duel ? '1-on-1' : '') : 'Turn ' + S.turns.length + ' of ' + total();
    if (p === 'guess') drag();
  }

  /** Tap or drag anywhere on the scale. The screen is not redrawn while the finger is down. */
  function drag() {
    var pad = $('pad'), track = $('track'), mark = track.querySelector('.mark'), down = false;
    function move(e) {
      var box = track.getBoundingClientRect(), v = W.value(e.clientX, box.left, box.width);
      turn().guess = v;
      mark.style.left = v + '%';
      mark.firstChild.textContent = v;
      pad.setAttribute('aria-valuenow', v);
    }
    pad.addEventListener('pointerdown', function (e) { down = true; try { pad.setPointerCapture(e.pointerId); } catch (err) {} move(e); });
    pad.addEventListener('pointermove', function (e) { if (down) move(e); });
    ['pointerup', 'pointercancel'].forEach(function (n) { pad.addEventListener(n, function () { if (down) { down = false; save(); } }); });
  }

  // ---------- taps ----------
  function arm(b) {
    if (b.classList.contains('armed')) return true;
    var was = b.textContent;
    b.classList.add('armed'); b.textContent = 'Tap again to confirm';
    setTimeout(function () { b.classList.remove('armed'); b.textContent = was; }, 3500);
    return false;
  }
  function go(phase) { S.phase = phase; save(); render(); }
  function act(name) {
    var t = turn();
    if (name === 'start') {
      var typed = P.readNames(document);
      if (!typed.ok) { $('nameErr').hidden = false; return; }
      startMatch(typed.names);
    } else if (name === 'ready' || name === 'peek') go('target');
    else if (name === 'repick') { choose(t); save(); render(); }
    else if (name === 'other') { draw(t); save(); render(); }
    else if (name === 'hide') go('clue');
    else if (name === 'guess') go('guess');
    else if (name === 'reveal') {
      t.done = true;
      var got = W.points(t.target, t.guess);
      tones(got === 4 ? [520, 660, 990] : got ? [520, 780] : [220, 180]);
      sync(); go('reveal');
    } else if (name === 'undo') { t.done = false; sync(); go('guess'); }
    else if (name === 'next') { if (S.turns.length >= total()) go('result'); else newTurn(); }
    else if (name === 'back') go('reveal');
    else if (name === 'more') { S.extra = (S.extra || 0) + teams.length; newTurn(); }
    else if (name === 'podium') KruEnd.show();
    else if (name === 'rematch') startMatch(S.names);
    else if (name === 'setup') go('setup');
  }
  function bind() {
    $('stage').addEventListener('click', function (e) {
      var lv = e.target.closest('[data-level]');
      if (lv) { S.names = P.readNames(document).typed; S.level = lv.dataset.level; save(); render(); return; }
      var tm = e.target.closest('[data-tm]');
      if (tm) { KruRoster.open(tm.dataset.tm, { color: color, teams: ids() }); return; }
      var b = e.target.closest('[data-act]');
      if (b) act(b.dataset.act);
    });

    var menu = $('menuBack');
    $('more').addEventListener('click', function () { menu.hidden = false; });
    $('menuClose').addEventListener('click', function () { menu.hidden = true; });
    menu.addEventListener('click', function (e) { if (e.target === this) menu.hidden = true; });
    $('howTo').addEventListener('click', function () { menu.hidden = true; KruIntro.show(INTRO, { title: 'Same Wavelength' }); });
    $('resetScores').addEventListener('click', function () {
      if (!arm(this)) return;
      menu.hidden = true; S.extra = 0;
      if (duel) { go('setup'); return; }
      S.turns = []; S.picked = {};
      sync(); newTurn();
    });
  }

  function begin(session) {
    var saved = session.resume;
    var k = session.keep || {};
    keep = { used: Array.isArray(k.used) ? k.used : [], names: k.names || {} };
    if (!duel) { level = session.level; teams = session.teams; }
    var good = saved && saved.v === 1 && Array.isArray(saved.turns) && (duel || saved.level === level);
    S = good ? saved : { v: 1, level: duel ? 'M.2' : level, turns: [], names: ['', ''], picked: {}, sent: {}, extra: 0, phase: duel ? 'setup' : '', introDone: false };
    if (!duel) {
      KruEnd.setup({ standings: function () {
        return teams.map(function (x) { return { name: x.name, points: W.score(S.turns, x.id) }; });
      } });
    }
    // after a reload, hand the phone over again before the target shows
    if (S.phase === 'target') S.phase = 'pass';
    bind();
    if (!S.phase) newTurn(); else render();
    if (!S.introDone) KruIntro.show(INTRO, { title: 'Same Wavelength' }).then(function () { S.introDone = true; save(); });
  }

  Kru.onTeams(function () { if (S && !duel) render(); });
  Kru.onFinishRequest(function () {
    if (duel || !S) return;
    Kru.finish(teams.map(function (x) { return { teamId: x.id, points: W.score(S.turns, x.id) }; }), '');
  });
  var files = Promise.all(['scales.json', 'content.json'].map(function (f) { return fetch(f).then(function (r) { return r.json(); }); }));
  Kru.ready(function (session) {
    files.then(function (got) {
      duel = session.mode === 'tool' || /[?&]duel=1/.test(location.search);
      SCALES = got[0];
      INTRO = duel ? got[1].introDuel : KruIntro.forLevel(got[1], session.level);
      begin(session);
    }).catch(function () { $('stage').textContent = 'Could not load the scales. Close the game and open it again.'; });
  });
})();

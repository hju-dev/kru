/**
 * Match Me: two people answer the same question in private on the one phone, then both answers are shown and
 * Henry taps Match or No match. 1-on-1 = one shared score; class = the two chosen students score for their team.
 * Rules in logic.js. Memory = Kru.saveKeep (games.json keepAs): { used: [questions], names: { name: [...] } }.
 * Screens: pass -> answer (A), pass -> answer (B), show -> reveal. A wrong tap is fixed by tapping the other button.
 */
(function () {
  'use strict';
  var M = KruMatch, P = KruPair;
  var COLORS = ['#FFB703', '#FF6B6B', '#2EC4B6', '#9B7BFF', '#4CC9F0', '#A7D129', '#F15BB5', '#FF9F1C', '#00BBF9', '#C77DFF'];
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  var S = null, QS = {}, INTRO = [], duel = false, teams = [], level = 'M.2';
  var keep = { used: [], names: {} };

  function save() { Kru.saveState(S); }
  function turn() { return S.turns[S.turns.length - 1]; }
  function ids() { return teams.map(function (t) { return t.id; }); }
  function team(id) { return teams.filter(function (t) { return t.id === id; })[0]; }
  function color(id) { return COLORS[Math.max(0, ids().indexOf(id)) % COLORS.length]; }
  function total() { return M.length(duel ? 2 : teams.length); }
  /** The name of player i (0 answers first) on this turn. */
  function person(i) {
    var t = turn();
    if (duel) return S.names[(S.turns.length - 1 + i) % 2]; // they take turns going first
    return t.who[i] || team(t.team).name + (i ? ' partner' : ' player');
  }

  // ---------- questions and students ----------
  function had(q) {
    return duel ? S.names.some(function (n) { return P.had(keep.names, n, q); }) : keep.used.indexOf(q) >= 0;
  }
  function forget(list) {
    if (duel) P.forget(keep.names, S.names, list);
    else keep.used = keep.used.filter(function (q) { return list.indexOf(q) < 0; });
  }
  /** Two students of the team; nobody again until the whole team has had a go. */
  function pair(t) {
    var list = t.members.map(function (m) { return m.key || m.nick; });
    var out = [];
    for (var i = 0; i < Math.min(2, list.length); i++) {
      var free = list.filter(function (id) { return !out.length || id !== out[0].id; });
      var got = KruPicker.next(S.picked[t.id] || [], free);
      S.picked[t.id] = got.picked;
      out.push({ id: got.id, nick: t.members[list.indexOf(got.id)].nick });
    }
    return out;
  }
  function choose(t) {
    var got = pair(team(t.team));
    t.who = got.map(function (x) { return x.nick; });
    t.ids = got.map(function (x) { return x.id; });
  }

  // ---------- turns ----------
  function newTurn() {
    var q = M.question(QS[duel ? S.level : level], had, forget);
    if (duel) P.mark(keep.names, S.names, q);
    else keep.used.push(q);
    Kru.saveKeep(keep);
    var t = { team: duel ? 0 : teams[S.turns.length % teams.length].id, who: [], ids: [], q: q, a: ['', ''], match: null };
    if (!duel) choose(t);
    S.turns.push(t);
    S.phase = 'passA';
    save(); render();
  }
  function startMatch(names) {
    S.names = names; S.turns = [];
    sync(); newTurn();
  }
  /** Tell Kru how each team's points moved. */
  function sync() {
    if (duel) return;
    teams.forEach(function (x) {
      var now = M.score(S.turns, x.id), d = now - (S.sent[x.id] || 0);
      if (d) Kru.score(x.id, d, 'match-me');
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
    if (duel) return '<span class="who">Together <b>' + M.score(S.turns) + '</b></span>';
    return teams.map(function (x) {
      return '<button type="button" class="who" data-tm="' + x.id + '">' + Kru.badge(x, color(x.id)) + '<b>' + M.score(S.turns, x.id) + '</b></button>';
    }).join('');
  }
  function passScreen(i) {
    var t = turn(), me = person(i), other = person(1 - i);
    var lines = [i === 0
      ? me + ' answers first. ' + other + (duel ? ' looks away.' : ' turns their back to the TV and the phone.')
      : me + ', answer the same question. ' + other + ' does not tell.'];
    var html = P.passHtml({ to: me, lines: lines });
    var extra = duel ? '' : '<div class="scoreline">' + scoreLine() + '</div>';
    var again = !duel && i === 0 ? P.btn('repick', 'Pick again') : '';
    return (duel ? '' : '<p class="teamtag" style="border-color:' + color(t.team) + '">' + esc(team(t.team).name + ': ' + person(0) + ' and ' + person(1)) + '</p>') +
      html.replace('<div class="acts">', extra + '<div class="acts">' + again);
  }
  function answerScreen(i) {
    // the box sits at the top of the screen, above where the iPhone keyboard comes up
    return '<form class="ansform" id="answerForm" autocomplete="off"><div class="q">' + esc(turn().q) + '</div>' +
      '<div class="row"><input id="ans" class="' + (duel || S.show ? '' : 'masked') + '" maxlength="30" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Your answer" placeholder="' + esc(person(i)) + ', type here">' +
      (duel ? '' : '<button type="button" class="btn" data-act="eye" aria-pressed="' + !!S.show + '" aria-label="Show what I type">👁</button>') +
      '<button type="submit" class="btn gold">Done</button></div></form>';
  }
  function render() {
    var p = S.phase, t = S.turns[S.turns.length - 1], html = '';
    if (p === 'setup') html = P.setupHtml({ names: S.names, level: S.level });
    else if (p === 'passA') html = passScreen(0);
    else if (p === 'passB') html = passScreen(1);
    else if (p === 'ansA') html = answerScreen(0);
    else if (p === 'ansB') html = answerScreen(1);
    else if (p === 'show') html = P.cover('Both answered', '<p>Everyone can look now.</p>', P.btn('reveal', 'Show the answers', 'gold'));
    else if (p === 'reveal') {
      var hint = t.match === null && M.same(t.a[0], t.a[1]);
      html = '<div class="reveal"><div class="q">' + esc(t.q) + '</div>' +
        '<div class="two">' + [0, 1].map(function (i) { return '<div class="ansbox"><small>' + esc(person(i)) + '</small><b>' + esc(t.a[i]) + '</b></div>'; }).join('') + '</div>' +
        '<div class="acts' + (t.match === null ? '' : ' chosen') + '"><button class="btn coral" data-act="no" aria-pressed="' + (t.match === false) + '">✗ No match</button>' +
        '<button class="btn teal' + (hint ? ' hint' : '') + '" data-act="yes" aria-pressed="' + (t.match === true) + '">✓ Match</button></div>' +
        '<div class="foot"><div class="scoreline">' + scoreLine() + '</div>' +
        (t.match === null ? '' : P.btn('next', S.turns.length >= total() ? 'Result ▶' : 'Next ▶', 'gold')) + '</div></div>';
    } else if (p === 'result') {
      var btns = P.btn('back', '◀ Last question') + (duel ? P.btn('setup', 'Change players') + P.btn('rematch', 'Play again', 'gold') : P.btn('more', 'One more each') + P.btn('podium', 'Podium ▶', 'gold'));
      html = duel
        ? P.cover(esc(S.names[0] + ' and ' + S.names[1]), '<div class="scores"><div>Matches<b>' + M.score(S.turns) + ' of ' + S.turns.length + '</b></div></div>', btns)
        : P.cover('Final scores', '<div class="scoreline">' + scoreLine() + '</div>', btns);
    }
    $('stage').innerHTML = html;
    $('info').textContent = !t || p === 'setup' || p === 'result' ? (duel ? '1-on-1' : '') : 'Question ' + S.turns.length + ' of ' + (total() + (S.extra || 0));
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
    } else if (name === 'ready') {
      go(S.phase === 'passA' ? 'ansA' : 'ansB');
      // focus inside the tap, or the iPhone keeps the keyboard closed
      $('ans').focus();
    } else if (name === 'repick') { choose(t); save(); render(); }
    else if (name === 'eye') {
      S.show = !S.show; save();
      $('ans').classList.toggle('masked', !S.show);
      document.querySelector('[data-act=eye]').setAttribute('aria-pressed', S.show);
      $('ans').focus();
    } else if (name === 'reveal') { tones([520, 780]); go('reveal'); }
    else if (name === 'yes' || name === 'no') {
      t.match = name === 'yes';
      tones(t.match ? [660, 990] : [220, 180]);
      sync(); save(); render();
    } else if (name === 'next') { if (S.turns.length >= total() + (S.extra || 0)) go('result'); else newTurn(); }
    else if (name === 'back') go('reveal');
    else if (name === 'more') { S.extra = (S.extra || 0) + teams.length; newTurn(); }
    else if (name === 'podium') KruEnd.show();
    else if (name === 'rematch') { S.extra = 0; startMatch(S.names); }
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
    $('stage').addEventListener('submit', function (e) {
      e.preventDefault();
      var box = $('ans'), text = box.value.trim();
      if (!text) { box.focus(); return; }
      box.blur();
      turn().a[S.phase === 'ansA' ? 0 : 1] = text;
      tones([700]);
      go(S.phase === 'ansA' ? 'passB' : 'show');
    });

    var menu = $('menuBack');
    $('more').addEventListener('click', function () { menu.hidden = false; });
    $('menuClose').addEventListener('click', function () { menu.hidden = true; });
    menu.addEventListener('click', function (e) { if (e.target === this) menu.hidden = true; });
    $('howTo').addEventListener('click', function () { menu.hidden = true; KruIntro.show(INTRO, { title: 'Match Me' }); });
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
    S = good ? saved : { v: 1, level: duel ? 'M.2' : level, turns: [], names: ['', ''], picked: {}, sent: {}, extra: 0, show: false, phase: duel ? 'setup' : '', introDone: false };
    if (!duel) {
      KruEnd.setup({ standings: function () {
        return teams.map(function (x) { return { name: x.name, points: M.score(S.turns, x.id) }; });
      } });
    }
    // after a reload, hand the phone over again before any answer box
    if (S.phase === 'ansA') S.phase = 'passA';
    if (S.phase === 'ansB') S.phase = 'passB';
    bind();
    if (!S.phase) newTurn(); else render();
    if (!S.introDone) KruIntro.show(INTRO, { title: 'Match Me' }).then(function () { S.introDone = true; save(); });
  }

  Kru.onTeams(function () { if (S && !duel) render(); });
  Kru.onFinishRequest(function () {
    if (duel || !S) return;
    Kru.finish(teams.map(function (x) { return { teamId: x.id, points: M.score(S.turns, x.id) }; }), '');
  });
  var files = Promise.all(['questions.json', 'content.json'].map(function (f) { return fetch(f).then(function (r) { return r.json(); }); }));
  Kru.ready(function (session) {
    files.then(function (got) {
      duel = session.mode === 'tool' || /[?&]duel=1/.test(location.search);
      QS = got[0];
      INTRO = duel ? got[1].introDuel : KruIntro.forLevel(got[1], session.level);
      begin(session);
    }).catch(function () { $('stage').textContent = 'Could not load the questions. Close the game and open it again.'; });
  });
})();

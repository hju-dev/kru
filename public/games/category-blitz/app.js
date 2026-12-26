/**
 * Category Blitz: a category and a letter; say an answer, tap, pass. The phone "explodes" after a hidden
 * 20 to 45 seconds, and everyone except the side holding it gets a point. First to 5 wins.
 * Class (2-4 teams) passes the phone round. 1-on-1 (Henry, Dec 26) does not: the phone stays put and the
 * player whose turn it is taps a giant button with their name. Rules in logic.js. Memory = Kru.saveKeep (games.json keepAs):
 * { used: [categories this class has had], names: { name: [categories] } for 1-on-1 }.
 */
(function () {
  'use strict';
  var B = KruBlitz, P = KruPair;
  var COLORS = ['#FFB703', '#FF6B6B', '#2EC4B6', '#9B7BFF'];
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  var S = null, CATS = {}, INTRO = [], duel = false, teams = [], level = 'M.2';
  var keep = { used: [], names: {} };
  var clock = null, stopTicker = null, paused = false, slides = false, lastSecond = 0, lockUntil = 0;

  function save() { Kru.saveState(S); }
  function round() { return S.rounds[S.rounds.length - 1]; }
  function holders() { return duel ? [0, 1] : teams.map(function (t) { return t.id; }); }
  function team(h) { return teams.filter(function (t) { return t.id === h; })[0]; }
  function color(id) { return COLORS[Math.max(0, holders().indexOf(id)) % COLORS.length]; }
  /** "Sam", or "Team 2 · Nok" (the student speaking for the team this round). */
  function label(r, h) {
    if (duel) return S.names[h];
    var who = r.who && r.who[h];
    return team(h).name + (who ? ' · ' + who : '');
  }
  function lock(ms) { lockUntil = Date.now() + ms; }

  // ---------- sound ----------
  var audio = null;
  function unlock() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {}
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) {}
  }
  function tones(list, len, gap) {
    if (!audio) return;
    list.forEach(function (f, i) {
      try {
        var t = audio.currentTime + i * (gap || 0.11), o = audio.createOscillator(), g = audio.createGain();
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + (len || 0.15));
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + (len || 0.15) + 0.05);
      } catch (e) {}
    });
  }

  // ---------- categories ----------
  function had(cat) {
    return duel ? S.names.some(function (n) { return P.had(keep.names, n, cat); }) : keep.used.indexOf(cat) >= 0;
  }
  function forget(cats) {
    if (duel) P.forget(keep.names, S.names, cats);
    else keep.used = keep.used.filter(function (c) { return cats.indexOf(c) < 0; });
  }

  // ---------- rounds ----------
  function newRound() {
    var list = holders();
    var cat = B.category(CATS[duel ? S.level : level], had, forget);
    if (duel) P.mark(keep.names, S.names, cat.c);
    else keep.used.push(cat.c);
    Kru.saveKeep(keep);
    var who = {};
    if (!duel) teams.forEach(function (t) {
      // one student speaks for each team per round; nobody again until the whole team has had a go
      var ids = t.members.map(function (m) { return m.key || m.nick; });
      if (!ids.length) return;
      var got = KruPicker.next(S.picked[t.id] || [], ids);
      S.picked[t.id] = got.picked;
      who[t.id] = t.members[ids.indexOf(got.id)].nick;
    });
    var first = list[S.rounds.length % list.length];
    S.rounds.push({ cat: cat, who: who, left: B.secs(), plays: [{ h: first, letter: B.letter(cat, []) }], next: null, canReject: false, flipped: false, voided: false, done: false });
    S.phase = 'ready';
    save(); render();
  }
  function startMatch(names) {
    S.names = names; S.rounds = [];
    newRound();
  }

  /** Tell Kru how each team's points moved. */
  function sync() {
    if (duel) return;
    teams.forEach(function (t) {
      var now = B.total(S.rounds, t.id), d = now - (S.sent[t.id] || 0);
      if (d) Kru.score(t.id, d, 'category-blitz');
      S.sent[t.id] = now;
    });
  }

  // ---------- the hidden timer ----------
  function halt() {
    if (stopTicker) { stopTicker(); stopTicker = null; }
  }
  function run() {
    stopTicker = P.ticker(clock, function (left) {
      var s = Math.ceil(left);
      if (s !== lastSecond) {
        // a steady tick: it never speeds up, so nobody can hear how long is left
        lastSecond = s; round().left = left; save();
        if (s > 0) tones([s % 2 ? 900 : 700], 0.04);
      }
    }, boom);
  }
  function go() {
    S.phase = 'play';
    clock = P.countdown(round().left);
    lastSecond = Math.ceil(round().left);
    lock(700);
    save(); render(); run();
  }
  function boom() {
    halt();
    var r = round();
    r.left = 0; r.done = true;
    S.phase = 'boom';
    sync();
    tones([140, 110, 80, 60], 0.45, 0.07);
    lock(1200);
    save(); render();
  }
  function pause(on) {
    if (paused === on) return;
    paused = on;
    if (S && S.phase === 'play' && clock) {
      if (on && stopTicker) { halt(); round().left = clock.left(); save(); }
      else if (!on && !stopTicker) run();
    }
  }

  // ---------- drawing ----------
  function scoreLine() {
    if (duel) return S.names.map(function (n, i) { return '<span class="who">' + esc(n) + ' <b>' + B.total(S.rounds, i) + '</b></span>'; }).join('');
    return teams.map(function (t) {
      return '<button type="button" class="who" data-tm="' + t.id + '">' + Kru.badge(t, color(t.id)) + '<b>' + B.total(S.rounds, t.id) + '</b></button>';
    }).join('');
  }
  function winnerName() {
    return B.winners(S.rounds, holders()).map(function (h) { return duel ? S.names[h] : team(h).name; }).join(' & ');
  }
  function fit() {
    var el = $('cat');
    if (!el) return;
    var size = 38;
    el.style.fontSize = size + 'px';
    while (size > 20 && $('stage').scrollHeight > $('stage').clientHeight) { size -= 2; el.style.fontSize = size + 'px'; }
  }
  function render() {
    var p = S.phase, r = round(), html = '';
    if (p === 'setup') html = P.setupHtml({ names: S.names, level: S.level, labels: ['Starts', 'Goes second'] });
    else if (p === 'ready') {
      var first = r.plays[r.plays.length - 1].h;
      html = P.cover(esc(label(r, first)) + (r.plays.length === 1 ? ' starts' : duel ? '’s turn' : ' holds the phone'),
        '<p>Say a word for the category and the letter. ' + (duel ? 'Then tap the button with your name. The phone stays put.' : 'Tap, then pass the phone.') + '</p>' +
        (duel ? '' : '<p class="speakers">' + holders().map(function (h) { return '<span style="border-color:' + color(h) + '">' + esc(label(r, h)) + '</span>'; }).join('') + '</p>') +
        '<div class="scoreline">' + scoreLine() + '</div>', P.btn('go', 'Start', 'gold'));
    } else if (p === 'play') {
      var now = r.plays[r.plays.length - 1];
      var no = r.canReject ? '<button class="btn coral" data-act="reject">✗ Not accepted</button>' : '';
      if (duel) html = '<div class="play duo" style="--side:' + color(now.h) + '"><div class="cat" id="cat">' + esc(r.cat.c) + '</div>' +
        '<div class="ask"><div class="letter">' + now.letter + '</div>' +
        '<button class="btn giant" data-act="pass">' + esc(label(r, now.h)) + '<small>Say it, then tap</small></button></div>' +
        '<div class="passrow">' + no + '</div></div>';
      else html = '<div class="play" style="--side:' + color(now.h) + '"><div class="cat" id="cat">' + esc(r.cat.c) + '</div>' +
        '<div class="ask"><div class="letter">' + now.letter + '</div><div class="holder">' + esc(label(r, now.h)) + '</div></div>' +
        '<div class="passrow">' + no +
        '<button class="btn teal pass" data-act="pass">Said it: pass ▶</button></div></div>';
    } else if (p === 'boom') {
      var lost = B.caught(r);
      var others = holders().filter(function (h) { return h !== lost; });
      var over = B.winners(S.rounds, holders()).length > 0;
      html = '<div class="boom"><div class="big">💥 ' + esc(label(r, lost)) + ' was caught</div>' +
        '<p>' + (r.voided ? 'No point this round.' : 'Point for ' + esc(others.map(function (h) { return duel ? S.names[h] : team(h).name; }).join(', ')) + '.') + '</p>' +
        '<div class="scoreline">' + scoreLine() + '</div>' +
        '<div class="acts">' +
        (r.canReject ? '<button class="btn" data-act="flip" aria-pressed="' + r.flipped + '">Last answer didn’t count</button>' : '') +
        '<button class="btn" data-act="void" aria-pressed="' + r.voided + '">No point</button>' +
        P.btn('next', over ? 'Winner ▶' : 'Next round ▶', 'gold') + '</div></div>';
    } else if (p === 'result') {
      if (duel) {
        html = P.resultHtml(S.names, [B.total(S.rounds, 0), B.total(S.rounds, 1)]).replace('data-act="undoEnd">Undo', 'data-act="back">◀ Last round');
      } else {
        html = P.cover(esc(winnerName() || 'Scores') + (winnerName() ? (B.winners(S.rounds, holders()).length > 1 ? ' win' : ' wins') : ''),
          '<div class="scoreline">' + scoreLine() + '</div>', P.btn('back', '◀ Last round') + P.btn('podium', 'Podium ▶', 'gold'));
      }
    }
    $('stage').innerHTML = html;
    // the phone is being passed around: no stray tap may end the game
    document.querySelector('.cb').classList.toggle('live', p === 'play');
    $('info').textContent = !r || p === 'setup' || p === 'result' ? (duel ? '1-on-1' : '') : 'Round ' + S.rounds.length + ' · First to ' + B.TARGET;
    fit();
  }

  // ---------- taps ----------
  function arm(b) {
    if (b.classList.contains('armed')) return true;
    var was = b.textContent;
    b.classList.add('armed'); b.textContent = 'Tap again to confirm';
    setTimeout(function () { b.classList.remove('armed'); b.textContent = was; }, 3500);
    return false;
  }
  function act(name) {
    var r = round();
    if (name === 'start') {
      var typed = P.readNames(document);
      if (!typed.ok) { $('nameErr').hidden = false; return; }
      startMatch(typed.names);
    } else if (name === 'go' && S.phase === 'ready') go();
    else if (name === 'pass' && S.phase === 'play') {
      B.pass(r, holders(), r.cat); tones([660, 990]); lock(700); save(); render();
    } else if (name === 'reject' && S.phase === 'play') {
      if (B.reject(r)) { tones([220, 180]); lock(700); save(); render(); }
    } else if (name === 'flip' || name === 'void') {
      if (name === 'flip') r.flipped = !r.flipped; else r.voided = !r.voided;
      sync(); save(); render();
    } else if (name === 'next') {
      if (B.winners(S.rounds, holders()).length) { S.phase = 'result'; save(); render(); }
      else newRound();
    } else if (name === 'back') { S.phase = 'boom'; save(); render(); }
    else if (name === 'podium') KruEnd.show();
    else if (name === 'rematch') startMatch(S.names);
    else if (name === 'setup') { S.phase = 'setup'; save(); render(); }
  }
  function bind() {
    $('stage').addEventListener('click', function (e) {
      var lv = e.target.closest('[data-level]');
      if (lv) { S.names = P.readNames(document).typed; S.level = lv.dataset.level; save(); render(); return; }
      var tm = e.target.closest('[data-tm]');
      if (tm) { KruRoster.open(tm.dataset.tm, { color: color, teams: holders() }); return; }
      var b = e.target.closest('[data-act]');
      // a double tap, or a frantic one as the phone explodes, must not count
      if (!b || Date.now() < lockUntil) return;
      unlock();
      act(b.dataset.act);
    });

    var menu = $('menuBack');
    new MutationObserver(function () { if (!menu.hidden) pause(true); else if (!slides) pause(false); }).observe(menu, { attributes: true, attributeFilter: ['hidden'] });
    $('more').addEventListener('click', function () { menu.hidden = false; });
    $('menuClose').addEventListener('click', function () { menu.hidden = true; });
    menu.addEventListener('click', function (e) { if (e.target === this) menu.hidden = true; });
    $('howTo').addEventListener('click', function () {
      slides = true; pause(true); menu.hidden = true;
      KruIntro.show(INTRO, { title: 'Category Blitz' }).then(function () { slides = false; pause(false); });
    });
    $('resetScores').addEventListener('click', function () {
      if (!arm(this)) return;
      halt(); paused = false; menu.hidden = true;
      if (duel) { S.phase = 'setup'; save(); render(); return; }
      S.rounds = []; S.picked = {};
      sync(); newRound();
    });
    window.addEventListener('resize', fit);
  }

  function begin(session) {
    var saved = session.resume;
    duel = session.mode === 'tool' || /[?&]duel=1/.test(location.search);
    var k = session.keep || {};
    keep = { used: Array.isArray(k.used) ? k.used : [], names: k.names || {} };
    if (!duel) { level = session.level; teams = session.teams; }
    var good = saved && saved.v === 1 && Array.isArray(saved.rounds) && (duel || saved.level === level);
    S = good ? saved : { v: 1, level: duel ? 'M.2' : level, rounds: [], names: ['', ''], picked: {}, sent: {}, phase: duel ? 'setup' : '', introDone: false };
    if (!duel) {
      KruEnd.setup({ standings: function () {
        // End Game mid-round: stop the clock for good, the round waits with the time it had left
        if (S.phase === 'play') {
          if (clock) round().left = clock.left();
          halt(); S.phase = 'ready'; save(); render();
        }
        return teams.map(function (t) { return { name: t.name, points: B.total(S.rounds, t.id) }; });
      } });
    }
    // a reload never restarts the clock by itself
    if (S.phase === 'play') S.phase = 'ready';
    bind();
    if (!S.phase) newRound(); else render();
    if (!S.introDone) KruIntro.show(INTRO, { title: 'Category Blitz' }).then(function () { S.introDone = true; save(); });
  }

  Kru.onTeams(function () { if (S && !duel) render(); });
  Kru.onFinishRequest(function () {
    if (duel || !S) return;
    halt();
    Kru.finish(teams.map(function (t) { return { teamId: t.id, points: B.total(S.rounds, t.id) }; }), '');
  });
  var files = Promise.all(['categories.json', 'content.json'].map(function (f) { return fetch(f).then(function (r) { return r.json(); }); }));
  Kru.ready(function (session) {
    files.then(function (got) {
      CATS = got[0];
      INTRO = session.mode === 'tool' || /[?&]duel=1/.test(location.search) ? got[1].introDuel : KruIntro.forLevel(got[1], session.level);
      begin(session);
    }).catch(function () { $('stage').textContent = 'Could not load the categories. Close the game and open it again.'; });
  });
})();

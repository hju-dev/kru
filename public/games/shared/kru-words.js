/**
 * The engine of Forehead and Off Limits (Henry, Dec 25; phase 4 of the two-player games plan). A game is
 * KruWords.start({ kind: 'forehead' | 'offlimits' }). One 60 s turn per holder of the phone:
 *   Forehead  = the guesser holds it to their forehead; tilt down = correct, tilt up = skip.
 *   Off Limits = the clue giver holds it and sees the word and 3 forbidden words; a forbidden word = -1.
 * In both, the points go to whoever holds the phone (1-on-1: that player, class: that team).
 * Words: /games/shared/word-bank.json, shared by the two games. Memory = Kru.saveKeep (games.json keepAs):
 * { used: [words this class has had], names: { name: [words] } for 1-on-1 }. A word is marked when it is shown.
 * Saved state: every turn = { holder, items: [{ w, r: 'ok' | 'skip' | 'foul' }], left }; all totals come from it.
 */
(function (root) {
  'use strict';
  var SECS = 60;
  var VALUE = { ok: 1, skip: 0, foul: -1 };

  // ---------- rules (no screen code; tests/wordGames.test.ts) ----------
  function points(items) { return items.reduce(function (n, x) { return n + VALUE[x.r]; }, 0); }
  function total(turns, holder) { return turns.reduce(function (n, t) { return n + (t.holder === holder ? points(t.items) : 0); }, 0); }
  /** A wrong mark is fixed by tapping the word on the recap. */
  function nextResult(kind, r) {
    var order = kind === 'forehead' ? ['ok', 'skip'] : ['ok', 'foul', 'skip'];
    return order[(order.indexOf(r) + 1) % order.length];
  }
  /**
   * The next word: one the players have not had. had(word) says so; when the list is used up, forget() starts it
   * again (never a word already seen this turn). Returns { entry, restarted }.
   */
  function pick(bank, had, forget, seen, random) {
    var free = function () { return bank.filter(function (x) { return seen.indexOf(x.w) < 0 && !had(x.w); }); };
    var list = free(), restarted = false;
    if (!list.length) {
      forget(bank.map(function (x) { return x.w; }));
      list = free();
      restarted = true;
    }
    if (!list.length) return null;
    return { entry: list[Math.floor((random || Math.random)() * list.length)], restarted: restarted };
  }

  // ---------- the game ----------
  function start(cfg) {
    var P = root.KruPair, doc = root.document;
    var forehead = cfg.kind === 'forehead';
    var title = forehead ? 'Forehead' : 'Off Limits';
    var COLORS = ['#FFB703', '#FF6B6B', '#2EC4B6', '#9B7BFF', '#4CC9F0', '#A7D129', '#F15BB5', '#FF9F1C', '#00BBF9', '#C77DFF'];
    var $ = function (id) { return doc.getElementById(id); };
    var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

    var S = null, BANK = {}, INTRO = [], duel = false, teams = [], level = 'M.2';
    var keep = { used: [], names: {} };
    var clock = null, stopTicker = null, countTimer = null, paused = false, lastSecond = 0;
    var asking = false;
    var tilt = null, tiltAllowed = false, tiltSeen = false, tiltCheck = null, read = null;

    function save() { Kru.saveState(S); }
    function turn() { return S.turns[S.turns.length - 1]; }
    function color(id) { var i = teams.map(function (t) { return t.id; }).indexOf(id); return COLORS[(i < 0 ? 0 : i) % COLORS.length]; }
    function team() { return teams[(S.turns.length - 1) % teams.length]; }
    function holderName() {
      var t = turn();
      if (duel) return S.names[t.holder];
      return t.who || team().name;
    }
    function bank() { return BANK[duel ? S.level : level]; }
    function entry(word) { return bank().filter(function (x) { return x.w === word; })[0] || { w: word, f: [] }; }

    // ---------- sound ----------
    var audio = null;
    function unlock() {
      try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {}
      try { audio = audio || new (root.AudioContext || root.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) {}
    }
    function tones(list, len) {
      if (!audio) return;
      list.forEach(function (f, i) {
        try {
          var t = audio.currentTime + i * 0.11, o = audio.createOscillator(), g = audio.createGain();
          o.type = 'triangle'; o.frequency.value = f;
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + (len || 0.2));
          o.connect(g).connect(audio.destination); o.start(t); o.stop(t + (len || 0.2) + 0.05);
        } catch (e) {}
      });
    }

    // ---------- words ----------
    function had(word) {
      return duel ? S.names.some(function (n) { return P.had(keep.names, n, word); }) : keep.used.indexOf(word) >= 0;
    }
    function forget(words) {
      if (duel) P.forget(keep.names, S.names, words);
      else keep.used = keep.used.filter(function (w) { return words.indexOf(w) < 0; });
    }
    /** Puts the next word on screen and marks it as had. */
    function deal() {
      var t = turn();
      if (t.next) { t.cur = t.next; t.next = null; return; }
      var seen = t.items.map(function (x) { return x.w; });
      var got = pick(bank(), had, forget, seen);
      if (!got) { t.cur = null; return; }
      if (got.restarted) t.restarted = true;
      t.cur = got.entry.w;
      if (duel) P.mark(keep.names, S.names, t.cur);
      else keep.used.push(t.cur);
      Kru.saveKeep(keep);
    }

    // ---------- scores ----------
    /** After any change to a turn's items: tell Kru how that team's points moved. */
    function changed(holder, before) {
      var d = total(S.turns, holder) - before;
      if (!duel && d) Kru.score(holder, d, cfg.kind);
    }

    // ---------- turns ----------
    function newTurn() {
      var holder = duel ? P.player(S.match) : teams[S.turns.length % teams.length].id;
      S.turns.push({ holder: holder, items: [], left: SECS, who: '', whoKey: '', cur: null, next: null });
      S.phase = 'ready';
      save(); render();
    }
    function startMatch(names) {
      S.names = names; S.match = P.match(2); S.turns = [];
      newTurn();
    }
    function spin() {
      if (duel || S.phase !== 'ready') return;
      var tm = team();
      KruPicker.member({
        team: tm,
        label: tm.name + (forehead ? ': who guesses?' : ': who gives the clues?'),
        get: function () { return S.mpicked[tm.id] || []; },
        set: function (list) { S.mpicked[tm.id] = list; save(); },
        onDone: function (s) { turn().who = s ? s.nick : ''; save(); render(); },
      });
    }

    // ---------- tilt (Forehead) ----------
    function onMotion(e) {
      var g = e.accelerationIncludingGravity;
      if (!g || g.z === null || g.z === undefined) return;
      if (!tiltSeen) { tiltSeen = true; if (tilt === 'none') { tilt = 'ok'; showButtons(); } tilt = 'ok'; }
      var way = read && read(g.z);
      if (way && !S.buttons && S.phase === 'play' && !paused) mark(way === 'down' ? 'ok' : 'skip');
    }
    function askTilt() {
      // iPhone: the permission question has to come straight from a tap
      var M = root.DeviceMotionEvent;
      if (!forehead || tiltAllowed || !M) return Promise.resolve();
      if (typeof M.requestPermission !== 'function') { tiltAllowed = true; return Promise.resolve(); }
      return M.requestPermission().then(function (a) { tiltAllowed = a === 'granted'; }, function () {});
    }
    function listen() {
      unlisten();
      if (!forehead) return;
      read = KruTilt.detector();
      tiltSeen = false; tilt = 'wait';
      root.addEventListener('devicemotion', onMotion);
      tiltCheck = setTimeout(function () { if (!tiltSeen) { tilt = 'none'; showButtons(); } }, 1500);
    }
    function unlisten() {
      clearTimeout(tiltCheck);
      root.removeEventListener('devicemotion', onMotion);
      read = null;
    }
    function showButtons() {
      var acts = $('playActs');
      if (acts && forehead) { acts.hidden = !(S.buttons || tilt === 'none'); fit(); }
    }

    // ---------- the 60 seconds ----------
    function halt() {
      clearInterval(countTimer);
      if (stopTicker) { stopTicker(); stopTicker = null; }
      unlisten();
    }
    function ready() {
      var t = turn();
      if (!duel && !t.who) { spin(); return; }
      if (asking) return;
      asking = true;
      // the countdown waits until the iPhone's motion question has been answered
      askTilt().then(function () { asking = false; if (S.phase === 'ready' && turn() === t) count(); });
    }
    function count() {
      S.phase = 'count'; save(); render();
      var n = 3;
      var show = function () { var el = $('count'); if (el) el.textContent = n; tones([520], 0.12); };
      show();
      countTimer = setInterval(function () {
        if (paused) return;
        n--;
        if (n > 0) show();
        else { clearInterval(countTimer); go(); }
      }, 1000);
    }
    function go() {
      S.phase = 'play';
      if (!turn().cur) deal();
      tones([880], 0.3);
      clock = P.countdown(turn().left);
      lastSecond = Math.ceil(turn().left);
      listen();
      save(); render();
      run();
    }
    function run() {
      stopTicker = P.ticker(clock, function (left) {
        var s = Math.ceil(left);
        var el = $('clock');
        if (el) { el.textContent = s; el.classList.toggle('low', s <= 5); }
        if (s !== lastSecond) {
          lastSecond = s; turn().left = left; save();
          if (s > 0 && s <= 5) tones([700], 0.1);
        }
      }, timeUp);
    }
    function timeUp() {
      halt();
      turn().left = 0; turn().cur = null; turn().next = null;
      S.phase = 'recap';
      tones([300, 220, 160], 0.35);
      save(); render();
    }
    /** The clock and the tilt wait while the settings or the slides are open. */
    function pause(on) {
      if (paused === on) return;
      paused = on;
      if (S && S.phase === 'play' && clock) {
        if (on && stopTicker) { stopTicker(); stopTicker = null; turn().left = clock.left(); save(); }
        else if (!on && !stopTicker) run();
      }
    }

    function mark(r) {
      var t = turn();
      if (S.phase !== 'play' || !t.cur) return;
      var before = total(S.turns, t.holder);
      t.items.push({ w: t.cur, r: r });
      changed(t.holder, before);
      tones(r === 'ok' ? [660, 990] : r === 'foul' ? [220, 180] : [420, 300]);
      deal();
      save(); render();
    }
    function undo() {
      var t = turn();
      if (!t.items.length) return;
      var before = total(S.turns, t.holder);
      var last = t.items.pop();
      t.next = t.cur; t.cur = last.w;
      changed(t.holder, before);
      save(); render();
    }
    function fix(i) {
      var t = turn(), x = t.items[i];
      if (!x) return;
      var before = total(S.turns, t.holder);
      x.r = nextResult(cfg.kind, x.r);
      changed(t.holder, before);
      save(); render();
    }
    function next() {
      if (!duel) return newTurn();
      if (P.over(S.match)) { S.phase = 'result'; save(); render(); return; }
      S.match.i++; newTurn();
    }

    // ---------- drawing ----------
    function fit() {
      var el = $('word');
      if (!el) return;
      var size = forehead ? 110 : 60;
      el.style.fontSize = size + 'px';
      while (size > 28 && (el.scrollWidth > el.clientWidth || $('stage').scrollHeight > $('stage').clientHeight)) {
        size -= 4; el.style.fontSize = size + 'px';
      }
    }
    var MARKS = { ok: '✓', skip: '→', foul: '−1' };
    function scoreLine() {
      if (duel) return S.names.map(function (n, i) { return '<span class="who">' + esc(n) + ' <b>' + total(S.turns, i) + '</b></span>'; }).join('');
      return teams.map(function (x) {
        return '<button type="button" class="who" data-tm="' + x.id + '">' + Kru.badge(x, color(x.id)) + '<b>' + total(S.turns, x.id) + '</b></button>';
      }).join('');
    }
    function render() {
      var p = S.phase, t = S.turns && S.turns[S.turns.length - 1], html = '';
      if (p === 'setup') html = P.setupHtml({ names: S.names, level: S.level, labels: forehead ? ['Guesses first', 'Gives clues first'] : ['Gives clues first', 'Guesses first'] });
      else if (p === 'ready') html = readyHtml(t);
      else if (p === 'count') html = P.cover(forehead ? 'Put it on your forehead' : 'Get ready', '<p id="count" class="count">3</p>', '');
      else if (p === 'play') {
        var e = entry(t.cur);
        html = '<div class="play"><div class="word" id="word">' + esc(t.cur || '') + '</div>' +
          (forehead ? '' : '<div class="taboo">' + e.f.map(function (w) { return '<span>' + esc(w) + '</span>'; }).join('') + '</div>') +
          (t.restarted ? '<p class="muted">Every word was used, so the list started again.</p>' : '') +
          // Forehead's buttons are tapped blind, so they are huge and there is no Undo (the recap fixes a wrong tap)
          (forehead
            ? '<div class="acts blind" id="playActs"' + (S.buttons || tilt === 'none' ? '' : ' hidden') + '>' + P.btn('skip', 'Skip') + P.btn('ok', 'Correct', 'teal')
            : '<div class="acts" id="playActs"><button class="btn" data-act="back"' + (t.items.length ? '' : ' disabled') + '>Undo</button>' + P.btn('skip', 'Skip') +
              P.btn('foul', 'Forbidden −1', 'coral') + P.btn('ok', 'Correct', 'teal')) + '</div></div>';
      } else if (p === 'recap') {
        var n = points(t.items);
        html = '<div class="recap"><div class="big">Time! ' + (n > 0 ? '+' : '') + n + ' for ' + esc(duel ? holderName() : team().name) + '</div>' +
          '<div class="chips">' + t.items.map(function (x, i) { return '<button type="button" class="chip ' + x.r + '" data-item="' + i + '">' + MARKS[x.r] + ' ' + esc(x.w) + '</button>'; }).join('') +
          (t.items.length ? '' : '<p class="muted">No words this time.</p>') + '</div>' +
          '<p class="muted">Wrong mark? Tap the word.' + (t.restarted ? ' The word list was used up and started again.' : '') + (!duel && !forehead ? ' You can mirror again.' : '') + '</p>' +
          '<div class="scoreline">' + scoreLine() + '</div>' +
          '<div class="acts">' + P.btn('next', duel ? (P.over(S.match) ? 'Result ▶' : 'Swap ▶') : 'Next team ▶', 'gold') + '</div></div>';
      } else if (p === 'result') html = P.resultHtml(S.names, [total(S.turns, 0), total(S.turns, 1)], { more: 'One more round' }).replace('data-act="undoEnd">Undo', 'data-act="recap">◀ Words');
      $('stage').innerHTML = html;
      var bar = p === 'play';
      // the phone is being held on a forehead or passed around: no stray tap may end the game
      doc.querySelector('.wg').classList.toggle('live', bar || p === 'count');
      $('clock').hidden = !bar;
      if (bar) $('clock').textContent = Math.ceil(clock ? clock.left() : t.left);
      $('info').textContent = !t || p === 'setup' || p === 'result' ? (duel ? '1-on-1' : '') :
        duel ? holderName() + (bar ? ' · ' + points(t.items) : '') :
          team().name + ' · Round ' + (Math.floor((S.turns.length - 1) / teams.length) + 1) + (bar ? ' · ' + points(t.items) : '');
      fit();
    }
    function readyHtml(t) {
      var secs = Math.ceil(t.left), some = t.left < SECS;
      var time = some ? 'This turn has ' + secs + ' seconds left.' : '';
      if (duel) {
        var other = S.names[1 - t.holder], me = S.names[t.holder];
        return P.passHtml({ to: me, lines: (forehead
          ? [me + ' guesses. ' + other + ' gives clues.', 'Tap Ready, then hold the phone on your forehead. Do not look.']
          : [me + ' gives clues. ' + other + ' guesses.', 'Only ' + me + ' may look at the next screens.']).concat(time ? [time] : []) });
      }
      var tm = team();
      var lines = forehead
        ? ['The guesser stands with their back to the TV. The team gives clues.', 'Tilt down = correct, tilt up = skip.']
        : ['Only the clue giver may see the phone. The team guesses.'];
      if (time) lines.push(time);
      var body = P.passHtml({ to: t.who || tm.name, mirror: !forehead, lines: lines });
      return body.replace('<div class="acts">', '<div class="scoreline">' + scoreLine() + '</div><div class="acts">' + P.btn('pick', t.who ? 'Pick again' : '🎯 Pick'));
    }

    // ---------- taps ----------
    function arm(b) {
      if (b.classList.contains('armed')) return true;
      var was = b.textContent;
      b.classList.add('armed'); b.textContent = 'Tap again to confirm';
      setTimeout(function () { b.classList.remove('armed'); b.textContent = was; }, 3500);
      return false;
    }
    function bind() {
      $('stage').addEventListener('click', function (e) {
        var lv = e.target.closest('[data-level]');
        if (lv) { S.names = P.readNames(doc).typed; S.level = lv.dataset.level; save(); render(); return; }
        var chip = e.target.closest('[data-item]');
        if (chip) { fix(Number(chip.dataset.item)); return; }
        var tm = e.target.closest('[data-tm]');
        if (tm) { KruRoster.open(tm.dataset.tm, { color: color, teams: teams.map(function (x) { return x.id; }) }); return; }
        var b = e.target.closest('[data-act]');
        if (!b) return;
        unlock();
        var act = b.dataset.act;
        if (act === 'start') {
          var typed = P.readNames(doc);
          if (!typed.ok) { $('nameErr').hidden = false; return; }
          startMatch(typed.names);
        } else if (act === 'ready') ready();
        else if (act === 'pick') spin();
        else if (act === 'ok' || act === 'skip' || act === 'foul') mark(act);
        else if (act === 'back') undo();
        else if (act === 'next') next();
        else if (act === 'recap') { S.phase = 'recap'; save(); render(); }
        else if (act === 'more') { S.match.turns += 2; S.match.i++; newTurn(); }
        else if (act === 'rematch') startMatch(S.names);
        else if (act === 'setup') { S.phase = 'setup'; save(); render(); }
      });

      var menu = $('menuBack');
      new root.MutationObserver(function () { if (!menu.hidden) pause(true); else if (!slides) pause(false); }).observe(menu, { attributes: true, attributeFilter: ['hidden'] });
      var slides = false;
      var label = function () { $('tapBtns').textContent = 'Tap buttons: ' + (S.buttons ? 'ON' : 'off'); };
      $('more').addEventListener('click', function () { $('tapBtns').hidden = !forehead; label(); menu.hidden = false; });
      $('menuClose').addEventListener('click', function () { menu.hidden = true; });
      menu.addEventListener('click', function (e) { if (e.target === this) menu.hidden = true; });
      $('tapBtns').addEventListener('click', function () { S.buttons = !S.buttons; save(); label(); showButtons(); });
      $('howTo').addEventListener('click', function () {
        slides = true; pause(true); menu.hidden = true;
        KruIntro.show(INTRO, { title: title }).then(function () { slides = false; pause(false); });
      });
      $('resetScores').addEventListener('click', function () {
        if (!arm(this)) return;
        halt(); paused = false; menu.hidden = true;
        if (duel) { S.phase = 'setup'; save(); render(); return; }
        teams.forEach(function (x) { var n = total(S.turns, x.id); if (n) Kru.score(x.id, -n, 'reset'); });
        S.turns = []; S.mpicked = {};
        newTurn();
      });
      root.addEventListener('resize', fit);
    }

    function begin(session) {
      var saved = session.resume;
      duel = session.mode === 'tool' || /[?&]duel=1/.test(root.location.search);
      var k = session.keep || {};
      keep = { used: Array.isArray(k.used) ? k.used : [], names: k.names || {} };
      if (!duel) { level = session.level; teams = session.teams; }
      var good = saved && saved.v === 1 && Array.isArray(saved.turns) && (duel || saved.level === level);
      S = good ? saved : { v: 1, level: duel ? 'M.2' : level, turns: [], names: ['', ''], mpicked: {}, buttons: false, phase: duel ? 'setup' : '', introDone: false };
      if (!duel) {
        KruEnd.setup({ standings: function () {
          // End Game during a turn: stop it for good, the time left stays with the turn
          if (S.phase === 'play' || S.phase === 'count') {
            if (S.phase === 'play' && clock) turn().left = clock.left();
            halt(); S.phase = 'ready'; save(); render();
          }
          return teams.map(function (x) { return { name: x.name, points: total(S.turns, x.id) }; });
        } });
      }
      // a reload never goes straight back to a word: hand the phone over again, with the time that was left
      if (S.phase === 'count' || S.phase === 'play') S.phase = turn().left > 0 ? 'ready' : 'recap';
      bind();
      if (!S.phase) newTurn(); else render();
      if (!S.introDone) KruIntro.show(INTRO, { title: title }).then(function () { S.introDone = true; save(); });
    }

    Kru.onTeams(function () { if (S && !duel) render(); });
    Kru.onFinishRequest(function () {
      if (duel || !S) return;
      halt();
      Kru.finish(teams.map(function (x) { return { teamId: x.id, points: total(S.turns, x.id) }; }), '');
    });
    var files = Promise.all(['/games/shared/word-bank.json', 'content.json'].map(function (f) { return fetch(f).then(function (r) { return r.json(); }); }));
    Kru.ready(function (session) {
      files.then(function (got) {
        BANK = got[0];
        INTRO = KruIntro.forLevel(got[1], session.level);
        begin(session);
      }).catch(function () { $('stage').textContent = 'Could not load the words. Close the game and open it again.'; });
    });
  }

  root.KruWords = { SECS: SECS, points: points, total: total, nextResult: nextResult, pick: pick, start: start };
})(typeof window !== 'undefined' ? window : this);

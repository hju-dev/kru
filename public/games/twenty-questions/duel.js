/**
 * 20 Questions 1-on-1 (opened without a class, mode "tool"). Player A holds the phone and sees the secret word;
 * player B asks yes/no questions out loud; A taps Yes, No or Got it. Then they swap. Class mode is app.js.
 * Saved state: { v, level, names, history: {name: [words]}, match, words (one per turn), turn, hist, phase, introDone }.
 * The points of a turn go to the guesser.
 */
(function () {
  'use strict';
  var R = KruTQ, P = KruPair;
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var S = null, WORDS = {}, INTRO = [];
  var audio = null;

  function save() { Kru.saveState(S); }
  function unlock() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {}
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) {}
  }
  function tones(list) {
    if (!audio) return;
    list.forEach(function (f, i) {
      try {
        var t = audio.currentTime + i * 0.1, o = audio.createOscillator(), g = audio.createGain();
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.3);
      } catch (e) {}
    });
  }

  function ids(level) { return WORDS[level].map(function (x) { return x.w; }); }
  function item(word) { return WORDS[S.level].filter(function (x) { return x.w === word; })[0] || { w: word, c: 'Any noun' }; }
  function guesser() { return P.player(S.match); }
  function guesserName() { return S.names[guesser()]; }
  function holderName() { return S.names[1 - guesser()]; }

  /** A round is one turn each: two new words, or "all played" (ask before starting the list again). */
  function startRound() {
    var drawn = P.draw(ids(S.level), S.names, S.history, 2);
    if (!drawn) S.phase = 'allplayed';
    else { S.words = S.words.concat(drawn); S.turn = R.turn(); S.hist = []; S.phase = 'pass'; }
    save(); render();
  }
  function startMatch(names) {
    S.names = names; S.match = P.match(2); S.words = [];
    startRound();
  }
  function ready() {
    P.mark(S.history, S.names, S.words[S.match.i]);
    S.phase = 'play'; save(); render();
  }
  /** Before the first question: a new word of the same category (the guesser has already been told it). */
  function nextWord() {
    var cur = S.words[S.match.i], c = item(cur).c;
    var used = S.words.slice();
    S.names.forEach(function (n) { used = used.concat(S.history[P.who(n)] || []); });
    return R.another(WORDS[S.level].filter(function (x) { return x.c === c; }), used, cur);
  }
  function shuffle() {
    if (S.phase !== 'play' || S.turn.used) return;
    var x = nextWord();
    if (!x) return;
    unlock();
    S.words[S.match.i] = x.w;
    P.mark(S.history, S.names, x.w);
    save(); render();
  }
  function tap(got) {
    if (S.phase !== 'play' || S.turn.over) return;
    unlock();
    P.push(S.hist, { turn: S.turn, pts: S.match.pts });
    if (got) { R.guess(S.turn); tones([523, 659, 784, 1047]); }
    else { R.ask(S.turn); tones(S.turn.over ? [260, 200, 150] : [R.MAX - S.turn.used <= 3 ? 440 : 660]); }
    if (S.turn.over) { S.match.pts[guesser()] += S.turn.points; S.phase = 'end'; }
    save(); render();
  }
  function undo() {
    var o = P.pop(S.hist);
    if (!o) return;
    S.turn = o.turn; S.match.pts = o.pts; S.phase = 'play';
    save(); render();
  }
  function next() {
    if (P.over(S.match)) S.phase = 'result';
    else { S.match.i++; S.turn = R.turn(); S.hist = []; S.phase = 'pass'; }
    save(); render();
  }

  function render() {
    var p = S.phase, html = '';
    if (p === 'setup') html = P.setupHtml({ names: S.names, level: S.level, labels: ['Guesses first', 'Answers first'] });
    else if (p === 'pass') html = P.passHtml({ to: holderName(), lines: [holderName() + ' answers. ' + guesserName() + ' guesses.', 'Category: ' + item(S.words[S.match.i]).c, 'Only ' + holderName() + ' may look at the next screen.'] });
    else if (p === 'play') {
      var w = item(S.words[S.match.i]);
      html = P.cover('<span class="secret">' + esc(w.w) + '</span>',
        '<p>' + esc(w.c) + ' · Question <b class="qn">' + (S.turn.used + 1) + '</b> of ' + R.MAX + '</p><p class="muted">A right guess is Got it, not Yes.</p>',
        (S.turn.used ? '<button class="btn" data-act="undo"' + (S.hist.length ? '' : ' disabled') + '>Undo</button>' :
          '<button class="btn" data-act="shuffle"' + (nextWord() ? '' : ' disabled') + '>🔀 Shuffle</button>') +
        P.btn('no', 'No', 'coral') + P.btn('yes', 'Yes', 'teal') + P.btn('got', 'Got it!', 'gold'));
    } else if (p === 'end') {
      var t = S.turn;
      html = P.cover(t.got ? esc(guesserName()) + ' got it!' : 'Out of questions',
        '<p>The word was <b>' + esc(S.words[S.match.i]) + '</b>.</p><p>' + (t.got ? 'Question ' + t.used + ': +' + t.points : 'No points this time.') + '</p>',
        P.btn('undo', 'Undo') + P.btn('next', P.over(S.match) ? 'Result ▶' : 'Swap ▶', 'gold'));
    } else if (p === 'result') html = P.resultHtml(S.names, S.match.pts, { more: 'One more round' });
    else if (p === 'allplayed') html = P.cover('All played', '<p>' + esc(S.names.join(' and ')) + ' have no two new ' + S.level + ' words left.</p>',
      P.btn('setup', 'Back') + P.btn('again', 'Start them again'));
    $('stage').innerHTML = html;
    $('info').textContent = (p === 'setup' || p === 'result') ? '1-on-1' : S.names[0] + ' ' + S.match.pts[0] + ' · ' + S.names[1] + ' ' + S.match.pts[1];
  }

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
      if (lv) { S.names = P.readNames(document).typed; S.level = lv.dataset.level; save(); render(); return; }
      var b = e.target.closest('[data-act]');
      if (!b) return;
      unlock();
      var act = b.dataset.act;
      if (act === 'start') {
        var typed = P.readNames(document);
        if (!typed.ok) { $('nameErr').hidden = false; return; }
        startMatch(typed.names);
      } else if (act === 'ready') ready();
      else if (act === 'yes' || act === 'no') tap(false);
      else if (act === 'got') tap(true);
      else if (act === 'shuffle') shuffle();
      else if (act === 'undo' || act === 'undoEnd') undo();
      else if (act === 'next') next();
      else if (act === 'more') { S.match.turns += 2; S.match.i++; startRound(); }
      else if (act === 'rematch') startMatch(S.names);
      else if (act === 'setup') { S.phase = 'setup'; save(); render(); }
      else if (act === 'again') {
        if (!arm(b)) return;
        P.forget(S.history, S.names, ids(S.level));
        startRound();
      }
    });
    $('howTo').addEventListener('click', function () { $('menuBack').hidden = true; KruIntro.show(INTRO, { title: '20 Questions' }); });
    $('resetScores').addEventListener('click', function () {
      if (!arm(this)) return;
      $('menuBack').hidden = true; S.phase = 'setup'; save(); render();
    });
  }

  function start(session, words, content) {
    WORDS = words;
    INTRO = content.duelIntro || [];
    var saved = session.resume;
    S = saved && saved.v === 1 && saved.history ? saved : { v: 1, level: 'M.2', history: {}, names: ['', ''], phase: 'setup', introDone: false };
    // never put a secret word straight back on screen after a reload: hand the phone over again
    if (S.phase === 'play') S.phase = 'pass';
    // the class-only parts of the screen and the menu
    ['.controls', '#strip', '#menuBack .menu-row', '#totalNote', '#pickOpt', '#teamsBtn', '#undo'].forEach(function (q) {
      var el = document.querySelector(q);
      while (el) { el.hidden = true; el.classList.add('duel-off'); el = document.querySelector(q + ':not(.duel-off)'); }
    });
    bind();
    render();
    if (!S.introDone) KruIntro.show(INTRO, { title: '20 Questions' }).then(function () { S.introDone = true; save(); });
  }

  window.TQDuel = { start: start };
})();

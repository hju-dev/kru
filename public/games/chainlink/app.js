/**
 * Chainlink. Class: teams take turns on one board, the teacher hosts from a paper key (no Peek: the phone is mirrored).
 * 1-on-1 (opened without a class, mode "tool"): two players, one hosts with press-and-hold Peek (the word shows in the
 * board) while the other guesses. Each has their own board; a miss or a Letter swaps them behind a "pass the phone" screen.
 * Memory: class = Kru.saveKeep { plays: [{ id, at, s }], from } (from = where the current round of boards started);
 * other classes' memories arrive as session.others, only for the counts. 1-on-1 = inside the saved state: history[name].
 */
(function () {
  'use strict';
  var C = KruChain;
  var P = KruPair; // the shared 1-on-1 parts
  var COLORS = ['#FFB703', '#FF6B6B', '#2EC4B6', '#9B7BFF', '#4CC9F0', '#A7D129', '#F15BB5', '#FF9F1C', '#00BBF9', '#C77DFF'];
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var S = null, CHAINS = [], INTRO = [], sessionId = '', level = 'M.2';
  var duel = false, teams = [], keep = { plays: [], from: 0 }, others = [];
  var spinTimer = null;

  function save() { Kru.saveState(S); }
  function chain(id) { return CHAINS.filter(function (x) { return x.id === id; })[0]; }
  function ids(lv) { return CHAINS.filter(function (x) { return x.level === lv; }).map(function (x) { return x.id; }); }
  function color(id) { var i = teams.map(function (t) { return t.id; }).indexOf(id); return COLORS[(i < 0 ? 0 : i) % COLORS.length]; }
  function pts(id) { return S.pts[id] || 0; }
  function team() { return teams[S.turn % teams.length]; }

  // ---------- sound ----------
  var audio = null;
  function unlock() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {}
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) {}
  }
  function tones(list) {
    if (!audio) return;
    list.forEach(function (f, i) {
      try {
        var t = audio.currentTime + i * 0.09, o = audio.createOscillator(), g = audio.createGain();
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.25);
      } catch (e) {}
    });
  }

  // ---------- which board ----------
  function total(id) { return C.count([keep].concat(others), id); }
  function usedByClass() {
    var seen = {};
    keep.plays.slice(keep.from || 0).forEach(function (p) { seen[p.id] = true; });
    return function (id) { return !!seen[id]; };
  }
  /** A board counts once per game, when it first appears on screen. */
  function countClassPlay(id) {
    if (keep.plays.some(function (p) { return p.id === id && p.s === sessionId + ':' + S.games; })) return;
    keep.plays.push({ id: id, at: Date.now(), s: sessionId + ':' + S.games });
    Kru.saveKeep(keep);
    if (S.played.indexOf(id) < 0) S.played.push(id);
  }

  // ---------- class flow ----------
  function newClassBoard() {
    stopSpin();
    var id = C.pick(ids(level), usedByClass(), total);
    S.games++;
    S.hist = []; S.who = ''; S.whoKey = '';
    if (!id) { S.id = null; S.phase = 'allplayed'; }
    else { S.id = id; S.board = C.newBoard(chain(id).words); S.phase = 'gate'; }
    save(); render();
  }
  function showBoard() {
    countClassPlay(S.id);
    S.phase = 'play'; save(); render(); spinSoon(600);
  }
  function stopSpin() { clearTimeout(spinTimer); spinTimer = null; }
  function spinSoon(ms) {
    stopSpin();
    if (duel || S.phase !== 'play' || C.done(S.board)) return;
    spinTimer = setTimeout(spin, ms);
  }
  function spin() {
    stopSpin();
    if (S.phase !== 'play' || C.done(S.board) || !$('menuBack').hidden) return;
    var t = team();
    KruPicker.member({
      team: t,
      get: function () { return S.mpicked[t.id] || []; },
      set: function (list) { S.mpicked[t.id] = list; save(); },
      onDone: function (s) { S.who = s ? s.nick : ''; S.whoKey = s ? s.key : ''; save(); render(); },
    });
  }

  // ---------- 1-on-1 ----------
  function startDuel(a, b) {
    var pair = [a, b];
    var boards = P.draw(ids(S.level), pair, S.history, 2);
    S.names = pair;
    if (!boards) { S.phase = 'allplayed'; save(); render(); return; }
    S.match = P.match(2);
    S.match.ids = boards;
    S.match.other = C.newBoard(chain(boards[1]).words);
    S.board = C.newBoard(chain(boards[0]).words); S.hist = []; S.note = ''; S.phase = 'pass';
    save(); render();
  }
  function guesser() { return P.player(S.match); }
  function hostName() { return S.names[1 - guesser()]; }
  function ready() {
    var id = S.match.ids[S.match.i];
    // the host sees the answers with Peek, so both players have now had this board
    P.mark(S.history, S.names, id);
    // no Undo back across a handover: it would put the new host's own board on their screen
    S.hist = []; S.note = ''; S.phase = 'play'; save(); render();
  }
  /** A finished board stays on screen until the host moves on. */
  function nextAfterBoard() {
    if (C.swap(S)) { S.note = ''; S.phase = 'pass'; }
    else S.phase = 'result';
    save(); render();
  }
  function otherDone() { return !S.match.other || C.done(S.match.other); }
  /** What the last miss or letter showed, for the pass screen. */
  function shownNote(row) {
    var b = S.board, w = b.words[row];
    return b.row === row ? 'New letter: ' + C.mask(w, b.shown[row]) : 'No letters left. The word was ' + w + '.';
  }

  // ---------- skip a board that has been done before (⚙) ----------
  function canSkip() {
    if (duel) return (S.phase === 'pass' || S.phase === 'play') && !C.done(S.board);
    return ['gate', 'key', 'mirror', 'play'].indexOf(S.phase) >= 0 && !C.done(S.board);
  }
  /** The skipped board is remembered as had, so it does not come back; points already won stay. */
  function skip() {
    if (!canSkip()) return;
    stopSpin();
    if (!duel) {
      // counted once per game; not in S.played, so the Sheet note lists only boards that were shown
      var stamp = sessionId + ':' + S.games;
      if (!keep.plays.some(function (p) { return p.id === S.id && p.s === stamp; })) {
        keep.plays.push({ id: S.id, at: Date.now(), s: stamp });
        Kru.saveKeep(keep);
      }
      newClassBoard();
      return;
    }
    var i = S.match.i, taken = S.match.ids;
    P.mark(S.history, S.names, taken[i]);
    var next = P.draw(ids(S.level).filter(function (id) { return taken.indexOf(id) < 0; }), S.names, S.history, 1);
    if (!next) { S.note = 'No other new chain is left. Keep this one.'; S.phase = 'pass'; save(); render(); return; }
    taken[i] = next[0];
    S.board = C.newBoard(chain(next[0]).words); S.hist = []; S.note = 'New chain.'; S.phase = 'pass';
    save(); render();
  }

  // ---------- the taps: Correct, Wrong and (1-on-1) Letter ----------
  function snapshot() {
    return { board: S.board, match: S.match, turn: S.turn || 0, pts: duel ? null : S.pts, who: S.who || '', whoKey: S.whoKey || '', stats: S.stats };
  }
  /** 1-on-1: a miss and a letter are the same move: one more letter, then the phone changes hands. */
  function miss() {
    var row = S.board.row;
    tones(C.wrong(S.board) === 'gone' ? [260, 200, 150] : [300, 240]);
    if (C.done(S.board)) return; // stays on screen; the button under it moves on
    var note = shownNote(row);
    if (C.swap(S)) { S.note = note; S.phase = 'pass'; }
  }
  function tap(isRight) {
    if (S.phase !== 'play' || C.done(S.board)) return;
    unlock();
    P.push(S.hist, snapshot());
    var won = 0;
    if (isRight) { won = C.correct(S.board); tones([523, 659, 784]); }
    else if (!duel) tones(C.wrong(S.board) === 'gone' ? [260, 200, 150] : [300, 240]);
    if (duel) {
      if (isRight) S.match.pts[guesser()] += won;
      else miss();
    } else {
      var t = team();
      Kru.count(S, t.id, S.whoKey, isRight); // answer counts for the Sheet
      if (won) { S.pts[t.id] = pts(t.id) + won; Kru.score(t.id, won, 'word'); }
      S.turn = (S.turn + 1) % teams.length; // right or wrong, the next team goes
      S.who = ''; S.whoKey = '';
    }
    save(); render();
    spinSoon(1200);
  }
  function undo() {
    var o = P.pop(S.hist);
    if (!o) return;
    stopSpin();
    S.board = o.board; S.who = o.who; S.whoKey = o.whoKey;
    if (duel) { S.match = o.match; S.note = ''; }
    else {
      teams.forEach(function (t) { var d = (o.pts[t.id] || 0) - pts(t.id); if (d) Kru.score(t.id, d, 'undo'); });
      S.pts = o.pts; S.turn = o.turn; S.stats = o.stats;
    }
    S.phase = 'play'; save(); render();
  }

  // ---------- drawing ----------
  function boardHtml() {
    var b = S.board;
    return '<div class="board">' + b.words.map(function (w, i) {
      var given = i === 0 || i === b.words.length - 1;
      var open = !given && b.got[i] !== null;
      var cls = given ? ' given' : open ? ' open' + (b.got[i] ? '' : ' none') : i === b.row ? ' cur' : '';
      return '<div class="row' + cls + '"' + (i === b.row ? ' aria-current="step"' : '') + '><span class="no">' + (i + 1) + '.</span><span class="w">' +
        esc(C.mask(w, b.shown[i])) + '</span>' + (open ? '<span class="p">+' + b.got[i] + '</span>' : '') + '</div>';
    }).join('') + '</div>';
  }
  var cover = P.cover, btn = P.btn;

  function render() {
    stopPeek();
    var html = '', p = S.phase, playing = p === 'play';
    if (playing) html = boardHtml();
    else if (p === 'gate') html = cover('Stop mirroring first',
      '<p>The answer key comes next. The TV must not see it.</p><p>Control Center → Screen Mirroring → <b>Stop Mirroring</b></p>',
      btn('chains', 'Chains played') + btn('key', 'Show the key', 'gold'));
    else if (p === 'key') html = '<ol class="key">' + chain(S.id).words.map(function (w, i) { return '<li><span>' + (i + 1) + '</span>' + w + '</li>'; }).join('') + '</ol>' +
      '<div class="keyfoot"><p>Copy the key before you mirror the phone. ' + esc(S.id) + ', played ' + total(S.id) + ' time' + (total(S.id) === 1 ? '' : 's') + ' before.</p>' + btn('keydone', 'Done', 'gold') + '</div>';
    else if (p === 'mirror') html = cover('Key hidden', '<p>Mirror your phone again, then show the board.</p>', btn('board', 'Show the board', 'gold'));
    else if (p === 'allplayed' && !duel) html = cover('All ' + ids(level).length + ' played', '<p>This class has had every ' + level + ' chain.</p>',
      btn('chains', 'Chains played') + btn('again', 'Start them again'));
    else if (p === 'allplayed') html = cover('All played', '<p>' + esc(S.names.join(' and ')) + ' have no two new ' + S.level + ' chains left.</p>',
      btn('setup', 'Back') + btn('again', 'Start them again'));
    else if (p === 'setup') html = P.setupHtml({ names: S.names, level: S.level, labels: ['Guesses first', 'Hosts first'] });
    else if (p === 'pass') html = P.passHtml({ to: hostName(), undo: S.hist.length > 0, lines: (S.note ? [S.note] : []).concat(S.names[guesser()] + ' guesses. ' + hostName() + ' hosts.', 'Hold Peek to see a word. Keep it to yourself.') });
    else if (p === 'result') html = P.resultHtml(S.names, S.match.pts);
    $('stage').innerHTML = html;

    $('foot').classList.toggle('duel', duel);
    var turn = $('turn'), foot = $('foot'), over = playing && C.done(S.board);
    foot.hidden = !playing;
    turn.hidden = !playing;
    if (!playing) return;
    $('peek').hidden = !duel || over;
    $('wrong').hidden = over;
    $('letter').hidden = !duel || over;
    $('right').textContent = over ? (duel ? (otherDone() ? 'Result ▶' : 'Swap ▶') : 'Another board') : 'Correct';
    $('undo').disabled = !S.hist.length;
    if (duel) {
      turn.textContent = S.names[guesser()] + ' guesses';
      turn.style.removeProperty('--c');
      $('strip').innerHTML = S.names.map(function (nm, i) { return '<button type="button" class="' + (i === guesser() ? 'now' : '') + '"><span class="nm">' + esc(nm) + '</span> ' + S.match.pts[i] + '</button>'; }).join('');
    } else {
      var t = team();
      turn.textContent = over ? 'Board complete' : t.name + (S.who ? ' · ' + S.who : ' · pick ▶');
      turn.style.setProperty('--c', color(t.id));
      $('strip').innerHTML = teams.map(function (x) {
        return '<button type="button" data-tm="' + x.id + '" class="' + (x.id === t.id && !over ? 'now' : '') + '">' + Kru.badge(x, color(x.id)) + pts(x.id) + '</button>';
      }).join('');
      var now = $('strip').querySelector('.now');
      if (now) now.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  // ---------- Peek: only while the finger is on the button ----------
  function peekWord() { return S && S.board && !C.done(S.board) ? S.board.words[S.board.row] : ''; }
  // the word shows in its row on the board: under a finger, the button can't be read
  function curWord() { return $('stage').querySelector('.row.cur .w'); }
  function stopPeek() {
    var el = curWord();
    if (el && el.parentNode.classList.contains('peeking')) {
      el.textContent = C.mask(peekWord(), S.board.shown[S.board.row]);
      el.parentNode.classList.remove('peeking');
    }
  }
  function startPeek(e) {
    if (!duel || S.phase !== 'play') return;
    e.preventDefault();
    var el = curWord();
    if (!el) return;
    el.textContent = peekWord();
    el.parentNode.classList.add('peeking');
  }
  $('peek').addEventListener('pointerdown', startPeek);
  $('peek').addEventListener('pointermove', function (e) {
    var r = this.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) stopPeek();
  });
  ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture'].forEach(function (n) { $('peek').addEventListener(n, stopPeek); });
  $('peek').addEventListener('contextmenu', function (e) { e.preventDefault(); });
  ['blur', 'pagehide'].forEach(function (n) { window.addEventListener(n, stopPeek); });
  document.addEventListener('visibilitychange', stopPeek);

  // ---------- the list of chains: first and last word only, safe if the TV sees it ----------
  function showList() {
    var rows = ids(level).map(function (id) {
      var w = chain(id).words;
      return '<tr><td>' + id + '</td><td>' + w[0] + ' … ' + w[w.length - 1] + '</td><td class="n">' + C.count([keep], id) + '</td><td class="n">' + total(id) + '</td></tr>';
    }).join('');
    $('listBody').innerHTML = '<h2>' + level + ' chains played</h2><table><tr><th>Chain</th><th>First … last</th><th class="n">This class</th><th class="n">All classes</th></tr>' + rows + '</table>';
    $('listBack').hidden = false;
  }
  $('listClose').addEventListener('click', function () { $('listBack').hidden = true; });
  $('listBack').addEventListener('click', function (e) { if (e.target === this) this.hidden = true; });

  // ---------- taps ----------
  function arm(b) {
    if (b.classList.contains('armed')) return true;
    var was = b.textContent;
    b.classList.add('armed'); b.textContent = 'Tap again to confirm';
    setTimeout(function () { b.classList.remove('armed'); b.textContent = was; }, 3500);
    return false;
  }
  $('stage').addEventListener('click', function (e) {
    var lv = e.target.closest('[data-level]');
    if (lv) {
      S.names = P.readNames(document).typed; S.level = lv.dataset.level; save(); render(); return;
    }
    var b = e.target.closest('[data-act]');
    if (!b) return;
    unlock();
    var act = b.dataset.act;
    if (act === 'chains') showList();
    else if (act === 'key') { S.phase = 'key'; save(); render(); }
    else if (act === 'keydone') { S.phase = 'mirror'; save(); render(); }
    else if (act === 'board') showBoard();
    else if (act === 'again') {
      if (!arm(b)) return;
      if (duel) { P.forget(S.history, S.names, ids(S.level)); startDuel(S.names[0], S.names[1]); }
      else { keep.from = keep.plays.length; Kru.saveKeep(keep); newClassBoard(); }
    } else if (act === 'start') {
      var typed = P.readNames(document);
      if (!typed.ok) { $('nameErr').hidden = false; return; }
      startDuel(typed.names[0], typed.names[1]);
    } else if (act === 'ready') ready();
    else if (act === 'setup') { S.phase = 'setup'; save(); render(); }
    else if (act === 'rematch') startDuel(S.names[0], S.names[1]);
    else if (act === 'undoEnd') undo();
  });
  $('right').addEventListener('click', function () {
    if (C.done(S.board)) { if (duel) nextAfterBoard(); else newClassBoard(); return; }
    tap(true);
  });
  $('wrong').addEventListener('click', function () { tap(false); });
  $('letter').addEventListener('click', function () { tap(false); }); // 1-on-1 only: asking for a letter costs the turn
  $('undo').addEventListener('click', undo);
  $('turn').addEventListener('click', function () { if (!duel) spin(); });
  $('strip').addEventListener('click', function (e) {
    var b = e.target.closest('[data-tm]');
    if (b) { stopSpin(); KruRoster.open(b.dataset.tm, { color: color, teams: teams.map(function (t) { return t.id; }) }); }
  });

  function closeMenu() { $('menuBack').hidden = true; }
  $('more').addEventListener('click', function () { stopSpin(); $('chainsBtn').hidden = duel; $('skipBtn').hidden = !canSkip(); $('menuBack').hidden = false; });
  $('menuClose').addEventListener('click', closeMenu);
  $('menuBack').addEventListener('click', function (e) { if (e.target === this) closeMenu(); });
  $('howTo').addEventListener('click', function () { closeMenu(); KruIntro.menu(INTRO, { title: 'Chainlink' }); });
  $('chainsBtn').addEventListener('click', function () { closeMenu(); showList(); });
  $('skipBtn').addEventListener('click', function () {
    if (!arm(this)) return;
    closeMenu(); skip();
  });
  $('resetScores').addEventListener('click', function () {
    if (!arm(this)) return;
    closeMenu();
    if (duel) { S.phase = 'setup'; save(); render(); return; }
    teams.forEach(function (t) { if (pts(t.id)) Kru.score(t.id, -pts(t.id), 'reset'); });
    S.pts = {}; S.turn = 0; S.mpicked = {}; delete S.stats;
    newClassBoard();
  });

  Kru.onTeams(function () { if (S && !duel) { S.who = ''; S.whoKey = ''; save(); render(); } });
  Kru.onFinishRequest(function () {
    if (duel) return;
    Kru.finish(teams.map(function (t) { return { teamId: t.id, points: pts(t.id) }; }), S.played.length ? 'Chainlink: ' + S.played.join(', ') : '', S.stats);
  });

  function start(session) {
    var saved = session.resume;
    sessionId = session.id;
    duel = session.mode === 'tool' || /[?&]duel=1/.test(location.search);
    if (duel) {
      S = saved && saved.v === 1 && saved.history ? saved : { v: 1, level: 'M.2', history: {}, names: ['', ''], phase: 'setup', introDone: false };
    } else {
      level = session.level;
      teams = session.teams;
      var k = session.keep;
      keep = k && Array.isArray(k.plays) ? k : { plays: [], from: 0 };
      others = session.others || [];
      S = saved && saved.v === 1 && saved.level === level && saved.pts ? saved :
        { v: 1, level: level, pts: {}, turn: 0, games: 0, played: [], mpicked: {}, hist: [], who: '', introDone: false };
      KruEnd.setup({ standings: function () {
        return Kru.allTeams().filter(function (t) { return !t.teacher; }).map(function (t) { return { name: t.name, points: pts(t.id) }; });
      } });
    }
    // a 1-on-1 match saved before the boards took turns: names and history stay, the match starts again
    if (duel && S.match && !S.match.other) { delete S.match; S.hist = []; S.phase = 'setup'; }
    if (!S.phase) newClassBoard();
    else {
      // a reload never puts the key back on screen: before Done it goes back to the "stop mirroring" screen
      if (S.phase === 'key') S.phase = 'gate';
      render();
    }
    // the main screen: START or RULES (Henry, Dec 29)
    if (!S.introDone) KruTitle.run(Object.assign(window.KruTitleCL(), { slides: INTRO })).then(function () { S.introDone = true; save(); });
  }

  var files = Promise.all(['chains.json', 'content.json'].map(function (f) { return fetch(f).then(function (r) { return r.json(); }); }));
  Kru.ready(function (session) {
    files.then(function (got) {
      CHAINS = got[0];
      INTRO = KruIntro.forLevel(got[1], session.level);
      start(session);
    }).catch(function () { $('stage').textContent = 'Could not load the chains. Close the game and open it again.'; });
  });
})();

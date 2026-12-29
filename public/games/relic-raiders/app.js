/* Relic Raiders: the screens for the Dig rounds. The rules are in logic.js. */
(function () {
  'use strict';
  var L = window.RelicLogic, A = window.RelicArt;
  var $ = function (id) { return document.getElementById(id); };
  var AGAIN = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h4l8 10h6M3 17h4l2-2.5M13 9.5 15 7h6M18 4l3 3-3 3M18 14l3 3-3 3"/></svg>';
  var PHASES = { dig1: 'Dig 1', market1: 'Market 1', dig2: 'Dig 2', lastdig: 'Last Dig', market2: 'Market 2', end: 'End' };
  var POWER = {
    shield: ['Idol Shield', 'Blocks one Temple Duel.'],
    compass: ['Compass', '10 more seconds to study your blueprint.'],
    hourglass: ['Hourglass', '15 more seconds to build.'],
    whip: ['Whip', 'Take a steal before the next team does.'],
  };

  var players = [], INTRO = [], S = null, KEEP = { went: {} }, audio = null;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function relic(i) { return L.RELICS[i]; }
  function save() { Kru.saveState(S); }

  // ---------- sound (only after a tap) ----------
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
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.25);
      } catch (e) {}
    });
  }

  // ---------- who answers ----------
  function uid(m) { return String(m.key != null ? m.key : m.no); }
  function turnKey() { return [S.game.phase, S.game.turn, S.game.step, S.game.opener].join(':'); }
  function student() {
    if (!S.who || !S.pick) return null;
    var team = players[L.answering(S.game)];
    return team.members.filter(function (m) { return uid(m) === S.pick.id; })[0] || null;
  }
  /** Picks a student for the team answering now, once per turn (kept in the save, so a reload or Undo keeps them). */
  function choose(avoid) {
    var g = S.game;
    if (!S.who || (g.step !== 'ask' && g.step !== 'steal')) return;
    var members = players[L.answering(g)].members;
    if (!avoid && S.pick && S.pick.turn === turnKey() && student()) return;
    if (!members.length) { S.pick = null; return; }
    S.pick = { turn: turnKey(), id: KruPicker.rotate(KEEP.went, members.map(uid), avoid) };
    save();
  }

  // ---------- screens ----------
  function teamCard(i, line) {
    var r = relic(i);
    return '<div class="who-team" style="--tc:' + r.color + '">' + A.symbol(r) + '<b>' + esc(players[i].name) + '</b><span>' + r.name + ' ' + esc(line || 'relic') + '</span></div>';
  }
  function askHtml() {
    var g = S.game, t = L.answering(g), m = student(), steal = g.step === 'steal';
    var whips = L.whippers(g).map(function (w) {
      return '<button class="btn" data-act="whip" data-team="' + w + '" aria-label="' + esc(players[w].name) + ' uses a Whip">' + Kru.badge(players[w], relic(w).color) + '</button>';
    }).join('');
    var others = m && players[t].members.some(function (x) { return x !== m && !KEEP.went[uid(x)]; });
    return teamCard(t) + '<div class="main">' +
      '<div class="head' + (steal ? ' steal' : '') + '">' + (steal ? 'Steal! ' + esc(players[t].name) + '\'s chance' : esc(players[t].name) + '\'s question') + '</div>' +
      (m ? '<div class="student"><strong>' + esc(m.nick) + '</strong>' + (others ? '<button class="again" data-act="again" aria-label="Pick another student">' + AGAIN + '</button>' : '') + '</div>' : '') +
      (whips ? '<div class="whips">' + A.power('whip') + '<span>Use a Whip:</span>' + whips + '</div>' : '') +
      '<div class="judge"><button class="btn no" data-act="wrong">✗ Wrong</button><button class="btn yes" data-act="right">✓ Correct</button></div></div>';
  }
  function openHtml() {
    var g = S.game, left = g.chests[g.opener].length;
    return teamCard(g.opener) + '<div class="main"><button class="chest" data-act="open">' + A.chest(false) +
      '<b>Tap the chest. ' + left + (left === 1 ? ' item' : ' items') + ' left</b></button></div>';
  }
  function prizeHtml() {
    var g = S.game, it = g.item, art, name, text;
    if (!it) { art = A.chest(true); name = 'Empty!'; text = 'There is nothing left in this chest.'; }
    else if (it.type === 'tile') {
      art = A.tile(relic(it.relic), it.n); name = relic(it.relic).name + ' ' + it.n;
      text = it.relic === g.opener ? 'A piece of your own relic.' : 'A piece of ' + players[it.relic].name + '\'s relic.';
    } else if (it.type === 'coins') { art = A.coin('art'); name = it.n + ' coins'; text = 'For trading and duels.'; }
    else { art = A.power(it.kind); name = POWER[it.kind][0]; text = POWER[it.kind][1]; }
    return teamCard(g.opener) + '<div class="main"><div class="prize">' + art + '<div><strong>' + esc(name) + '</strong><p>' + esc(text) + '</p></div></div>' +
      '<div class="judge"><button class="btn go" data-act="next">Next ▶</button></div></div>';
  }
  function messageHtml() {
    var p = S.game.phase;
    if (p === 'end') return '<div class="wide-msg"><div class="head">The digging is over!</div><p>Trading, building and scores are coming next.</p></div>';
    return '<div class="wide-msg"><div class="head">' + PHASES[p] + '</div><p>Trading on this screen is coming next. Teams can trade out loud now.</p>' +
      '<button class="btn go" data-act="next">Continue ▶</button></div>';
  }
  function view() {
    var g = S.game;
    if (g.phase === 'market1' || g.phase === 'market2' || g.phase === 'end') return 'message';
    return g.step === 'open' ? 'open' : g.step === 'shown' ? 'prize' : 'ask';
  }
  function render() {
    var g = S.game, v = view();
    choose();
    $('stage').innerHTML = v === 'message' ? messageHtml() : v === 'open' ? openHtml() : v === 'prize' ? prizeHtml() : askHtml();
    var dig = g.phase === 'dig1' || g.phase === 'dig2';
    $('phase').textContent = PHASES[g.phase] + (dig ? ' · turn ' + (g.turn + 1) + '/' + g.turnsPer * g.teams : '');
    $('undo').disabled = !g.history.length;
    renderTeams(v);
  }
  function renderTeams(v) {
    var g = S.game, on = v === 'message' ? -1 : g.step === 'open' || g.step === 'shown' ? g.opener : L.answering(g);
    $('teams').innerHTML = players.map(function (t, i) {
      var c = L.counts(g, i), r = relic(i);
      return '<button class="rr-team' + (i === on ? ' on' : '') + '" style="--tc:' + r.color + '" data-team="' + i + '" aria-label="' + esc(t.name) + ': ' + c.tiles + ' pieces, ' + c.coins + ' coins, ' + c.powers + ' power-ups">' +
        '<span class="id">' + Kru.badge(t, r.color) + A.symbol(r) + '</span><span class="nums"><span>' + A.tileIcon() + c.tiles + '</span><span>' + A.coin('ic') + c.coins + '</span><span>' + A.powerIcon() + c.powers + '</span></span></button>';
    }).join('');
  }

  // ---------- taps ----------
  function move(next) { if (next && next !== S.game) { S.game = next; save(); render(); } }
  function judge(correct) {
    var g = S.game, m = student(), team = players[L.answering(g)];
    if (g.step !== 'ask' && g.step !== 'steal') return;
    var next = L.answer(g, correct);
    // the counts go back with Undo: they are kept on the game, not beside it
    var stats = JSON.parse(JSON.stringify(g.stats || { t: {}, m: {} })), box = { stats: stats };
    Kru.count(box, team.id, m && m.key, correct);
    next.stats = box.stats;
    if (m) { KruPicker.took(KEEP.went, uid(m)); Kru.saveKeep(KEEP); }
    tones(correct ? [523, 659, 784] : [220, 165]);
    move(next);
  }
  $('stage').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (!b) return;
    unlock();
    var act = b.dataset.act;
    if (act === 'right') judge(true);
    else if (act === 'wrong') judge(false);
    else if (act === 'open') { move(L.open(S.game)); tones(S.game.item ? [392, 523, 784, 1047] : [196]); }
    else if (act === 'next') move(L.next(S.game));
    else if (act === 'whip') move(L.whip(S.game, Number(b.dataset.team)));
    else if (act === 'again' && S.pick) { choose(S.pick.id); render(); }
  });
  // tap a team: its students (move one, add one, mark one absent)
  $('teams').addEventListener('click', function (e) {
    var b = e.target.closest('[data-team]');
    if (!b) return;
    KruRoster.open(players[Number(b.dataset.team)].id, {
      color: function (id) { return relic(players.map(function (t) { return t.id; }).indexOf(id)).color; },
      teams: players.map(function (t) { return t.id; }),
      onChange: render,
    });
  });
  $('undo').addEventListener('click', function () { move(L.undo(S.game)); });

  // ---------- settings ----------
  var armed = 0;
  function disarm() { clearTimeout(armed); armed = 0; $('newGame').textContent = 'New Game'; }
  function renderMenu() {
    KruMenu.stepper($('turnsCtl'), S.game.turnsPer, function (v) {
      var next = Object.assign({}, S.game, { turnsPer: v });
      move(next);
    }, { min: L.MIN_TURNS, max: L.MAX_TURNS, label: 'turns' });
    $('whoBtn').textContent = 'Who answers: ' + (S.who ? 'on' : 'off');
    $('whoBtn').setAttribute('aria-pressed', String(S.who));
  }
  function closeMenu() { disarm(); $('menuBack').hidden = true; }
  $('more').addEventListener('click', function () { disarm(); renderMenu(); $('menuBack').hidden = false; });
  $('menuClose').addEventListener('click', closeMenu);
  $('menuBack').addEventListener('click', function (e) { if (e.target === this) closeMenu(); });
  $('whoBtn').addEventListener('click', function () { S.who = !S.who; save(); renderMenu(); render(); });
  $('howBtn').addEventListener('click', function () { closeMenu(); KruIntro.show(INTRO, { title: 'Relic Raiders' }); });
  $('newGame').addEventListener('click', function () {
    if (!armed) { this.textContent = 'Tap again'; armed = setTimeout(disarm, 3000); return; }
    var turns = S.game.turnsPer;
    S.game = L.newGame(players.length, Date.now());
    S.game.turnsPer = turns;
    S.pick = null;
    KruTitle.close();
    closeMenu(); save(); render();
  });

  Kru.onFinishRequest(function () { Kru.finish([], '', S && S.game.stats); });

  Kru.ready(function (session) {
    // practice mode starts with 6 teams: this game takes 3 to 5
    players = Kru.mock ? session.teams.slice(0, L.MAX_TEAMS) : session.teams;
    if (players.length < L.MIN_TEAMS || players.length > L.MAX_TEAMS) {
      $('stage').innerHTML = '<div class="wide-msg"><div class="head">3 to 5 teams</div><p>Make 3, 4 or 5 teams to play Relic Raiders.</p></div>';
      $('undo').disabled = true;
      $('more').disabled = true;
      return;
    }
    var saved = session.resume;
    if (session.keep && session.keep.went) KEEP = session.keep;
    S = saved && saved.v === 1 && saved.game && saved.game.teams === players.length ? saved
      : { v: 1, game: L.newGame(players.length, Date.now()), who: true, pick: null, introDone: false };
    render();
    Kru.onTeams(render);
    fetch('content.json').then(function (r) { return r.json(); }).then(function (c) {
      INTRO = c.intro || [];
      if (!S.introDone) KruTitle.run(Object.assign(window.KruTitleRR(A, L.RELICS), { slides: INTRO })).then(function () { S.introDone = true; save(); });
    });
  });
})();

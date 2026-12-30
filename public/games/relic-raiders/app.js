/* Relic Raiders: the screens for the Dig rounds. The rules are in logic.js. */
(function () {
  'use strict';
  var L = window.RelicLogic, A = window.RelicArt, FX = window.RelicFx;
  var $ = function (id) { return document.getElementById(id); };
  var AGAIN = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h4l8 10h6M3 17h4l2-2.5M13 9.5 15 7h6M18 4l3 3-3 3M18 14l3 3-3 3"/></svg>';
  var PHASES = { dig1: 'Dig 1', market1: 'Market 1', dig2: 'Dig 2', lastdig: 'Last Dig', market2: 'Market 2', build: 'Build', end: 'Results' };
  var POWER = {
    shield: ['Idol Shield', 'Blocks one Temple Duel.'],
    compass: ['Compass', '10 more seconds to study your blueprint.'],
    hourglass: ['Hourglass', '15 more seconds to build.'],
    whip: ['Whip', 'Take a steal before the next team does.'],
  };

  var players = [], INTRO = [], PHRASES = {}, level = 'M.1', S = null, KEEP = { went: {} }, audio = null, tool = null, first = null, flipped = null, lastTick = Date.now(), owed = 0;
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
    var bought = !steal && t !== L.asker(g) ? '<div class="hint gold">Turn Token: ' + esc(players[t].name) + ' plays ' + esc(players[L.asker(g)].name) + '\'s turn.</div>' : '';
    var whips = L.whippers(g).map(function (w) {
      return '<button class="btn" data-act="whip" data-team="' + w + '" aria-label="' + esc(players[w].name) + ' uses a Whip">' + Kru.badge(players[w], relic(w).color) + '</button>';
    }).join('');
    var others = m && players[t].members.some(function (x) { return x !== m && !KEEP.went[uid(x)]; });
    return teamCard(t) + '<div class="main">' +
      '<div class="head' + (steal ? ' steal' : '') + '">' + (steal ? 'Steal! ' + esc(players[t].name) + '\'s chance' : esc(players[t].name) + '\'s question') + '</div>' +
      (m ? '<div class="student"><strong>' + esc(m.nick) + '</strong>' + (others ? '<button class="again" data-act="again" aria-label="Pick another student">' + AGAIN + '</button>' : '') + '</div>' : '') + bought +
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
  // ---------- building the relic ----------
  var PADLOCK = '<svg class="padlock" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="#1b140a" stroke-width="3"/><rect x="4" y="10" width="16" height="12" rx="3" fill="#ffd54a" stroke="#1b140a" stroke-width="2"/></svg>';
  // the three actions: [button, what to do now]. Each has its own colour (style.css), which the pieces take on.
  var TOOLS = {
    swap: ['⇄ Swap Places', 'SWAP: tap two pieces.'],
    rotate: ['↻ Rotate', 'ROTATE: tap a piece to turn it.'],
    mirror: ['⇋ Mirror', 'MIRROR: tap a piece to mirror it.'],
  };
  var marked = false; // after a wrong Check: gold and red stay up until a piece is moved. Only on screen
  var reveal = null; // the answer being played: { steps, at }. Only on screen, never saved
  var STEP = 500; // ms per move
  function clock(tenths) { return String(Math.ceil(tenths / 10)); }
  function row(cls, pieces) { return '<div class="' + cls + '">' + pieces + '</div>'; }
  function builder() {
    var b = S.game.build, members = players[b.team].members;
    if (!members.length) return null; // every team gets a builder, whatever "Who answers?" says
    var key = 'build:' + b.team + ':' + (b.go || 1);
    var found = S.pick && S.pick.turn === key && members.filter(function (m) { return uid(m) === S.pick.id; })[0];
    if (found) return found;
    S.pick = { turn: key, id: KruPicker.rotate(KEEP.went, members.map(uid)) };
    save();
    return members.filter(function (m) { return uid(m) === S.pick.id; })[0] || null;
  }
  function buildHtml() {
    var g = S.game, b = g.build, t = b.team, r = relic(t);
    if (b.stage === 'ready') {
      var m = builder(), extra = [];
      if (L.lookTime(g, t) > 150) extra.push('Compass: ' + clock(L.lookTime(g, t)) + ' s to look');
      if (g.lost && g.lost[t]) extra.push('Curse: ' + g.lost[t] + ' s shorter');
      if (L.buildTime(g, t) !== 600) extra.push(clock(L.buildTime(g, t)) + ' s to build');
      var others = m && players[t].members.some(function (x) { return x !== m && !KEEP.went[uid(x)]; });
      var again = (b.go || 1) > 1, kept = again ? b.results.filter(function (x) { return x.team === t; })[0].correct : 0;
      return teamCard(t) + '<div class="main"><div class="head">' + esc(players[t].name) + (again ? ': second go!' : ' builds the ' + r.name + ' relic') + '</div>' +
        (m ? '<div class="student"><strong>' + esc(m.nick) + '</strong>' + (others ? '<button class="again" data-act="again" aria-label="Pick another student">' + AGAIN + '</button>' : '') + '</div>' : '') +
        '<div class="hint">' + (again ? (kept ? 'Your gold ' + (kept === 1 ? 'piece stays' : 'pieces stay') + ' locked in place.' : 'Look again, then keep building.') : 'Look at the blueprint. Then build it.') + '</div>' + (extra.length ? '<div class="hint gold">' + extra.join(' · ') + '</div>' : '') +
        '<div class="judge"><button class="btn go" data-act="look">Show the blueprint ▶</button></div></div>';
    }
    if (b.stage === 'look') {
      var all = L.TILES.map(function (n) { return A.piece(r, t, n, false); }).join('');
      var who = builder();
      return '<div class="board"><div class="board-top"><div class="head">' + (who ? esc(who.nick) + ', remember this!' : 'Remember this!') + '</div><div class="timer" id="timer">' + clock(b.left) + '</div></div>' +
        row('blueprint', all) + '</div>';
    }
    if (b.stage === 'build') {
      var name = builder();
      var pieces = b.pieces.map(function (p, i) {
        var gold = (b.locked || []).indexOf(i) > -1;
        var mark = marked ? (L.inPlace(p, i) ? ' gold' : ' wrong') : gold ? ' gold' : ''; // a wrong Check marks every piece
        return '<button class="slot' + (first === i ? ' sel' : '') + (flipped === i ? ' flipping' : '') + mark + '" data-act="slot" data-i="' + i + '" aria-label="Place ' + (i + 1) + (gold ? ', locked' : '') + '" aria-pressed="' + (first === i) + '">' +
          '<span style="transform:rotate(' + p.turn * 90 + 'deg)">' + A.piece(r, t, p.n, p.back) + '</span>' + (gold ? PADLOCK : '') + '</button>';
      }).join('');
      var buttons = Object.keys(TOOLS).map(function (k) {
        return '<button class="btn tool t-' + k + (tool === k ? ' on' : '') + '" data-act="tool" data-tool="' + k + '" aria-pressed="' + (tool === k) + '">' + TOOLS[k][0] + '</button>';
      }).join('');
      var now = marked ? '−5 seconds. Gold is right. Red is wrong.' : !tool ? 'Pick a color, then tap a piece.' : tool === 'swap' && first !== null ? 'SWAP: now tap the other piece.' : TOOLS[tool][1];
      return '<div class="board' + (marked ? ' marked' : '') + (tool ? ' use-' + tool : '') + '"><div class="board-top"><div class="say">' +
        '<div class="now">' + (name ? '<b>' + esc(name.nick) + '</b> · ' : '') + '<span>' + now + '</span></div>' +
        '<div class="phrases">Say: Turn the first one. · Swap the second and fourth. · Mirror it.</div></div>' +
        '<div class="timer" id="timer">' + clock(b.left) + '</div></div>' + row('slots', pieces) +
        '<div class="board-btns">' + buttons +
        '<button class="btn tool t-check" data-act="check"' + (marked ? ' disabled' : '') + '>✓ Check</button></div></div>'; // nothing new to check until a piece moves
    }
    var res = b.results.filter(function (x) { return x.team === t; })[0];
    var after = L.nextTeam(g), label = after.phase === 'end' ? 'See the ranking ▶' : (after.build.go || 1) > (b.go || 1) ? 'Second go ▶' : 'Next team ▶';
    var step = reveal && reveal.at ? reveal.steps[reveal.at - 1] : null;
    var over = reveal && reveal.at === reveal.steps.length;
    var shown = (step ? step.pieces : b.pieces).map(function (p, i) {
      var moving = step && !over && (step.i === i || step.j === i);
      var cls = moving ? 'moving t-' + step.kind + (step.kind === 'mirror' ? ' flipping' : step.kind === 'rotate' ? ' turning' : '') : L.inPlace(p, i) ? 'gold' : 'wrong';
      return '<div class="slot ' + cls + '"><span style="transform:rotate(' + p.turn * 90 + 'deg)">' + A.piece(r, t, p.n, p.back) + '</span></div>';
    }).join('');
    var head = res.done ? 'Relic complete in ' + clock(res.time) + ' s!' : 'Time! ' + res.correct + ' of 5 pieces correct';
    var hint = res.done ? '' : 'Gold is right. Red is wrong.';
    if (reveal) {
      head = over ? 'That is the ' + r.name + ' relic!' : '&nbsp;'; // no captions: the class watches the pieces
      hint = '&nbsp;';
    }
    return '<div class="board">' + row('slots review', shown) +
      '<div class="head">' + head + '</div>' +
      (hint ? '<div class="hint gold">' + hint + '</div>' : '') +
      '<div class="board-btns">' + (res.done ? '' : '<button class="btn reveal" data-act="reveal">' + (over ? 'Reveal again' : 'Reveal') + '</button>') +
      '<button class="btn go" data-act="nextteam">' + label + '</button></div></div>';
  }
  function rankingHtml() {
    var all = L.scores(S.game).sort(function (a, b) { return b.total - a.total; });
    var rows = all.map(function (s) {
      var rank = all.filter(function (x) { return x.total > s.total; }).length + 1;
      return '<li style="--tc:' + relic(s.team).color + '"><b>' + rank + '</b>' + A.symbol(relic(s.team)) + '<span>' + esc(players[s.team].name) + '</span>' +
        '<em>build ' + s.build + ' · coins ' + s.coins + (s.curse ? ' · curse −' + s.curse : '') + '</em><em class="pts">' + s.total + ' points</em></li>';
    }).join('');
    return '<div class="wide-msg"><div class="head end">Final score <button class="btn go" data-act="finish">Finish ▶</button></div><ol class="ranks">' + rows + '</ol></div>';
  }

  var market = window.RelicMarket({
    S: function () { return S; }, players: function () { return players; }, relic: relic, move: function (g) { if (g !== S.game) { S.game = g; save(); } render(); },
    save: save, render: render, tones: tones, keep: function () { return KEEP; },
    took: function (id) { if (!KEEP.went[id]) { KruPicker.took(KEEP.went, id); Kru.saveKeep(KEEP); } },
    levelPhrases: function () { return PHRASES[level] || PHRASES['M.1'] || []; },
  });
  function view() {
    var g = S.game;
    if (g.phase === 'build') return 'build';
    if (L.marketing(g)) return 'market';
    if (g.phase === 'end') return 'message';
    return g.step === 'open' ? 'open' : g.step === 'shown' ? 'prize' : 'ask';
  }
  function render() {
    var g = S.game, v = view();
    if (v !== 'build' && v !== 'market') choose();
    if (v !== 'market') market.reset();
    $('stage').innerHTML = v === 'build' ? buildHtml() : v === 'market' ? market.html() : v === 'message' ? rankingHtml() : v === 'open' ? openHtml() : v === 'prize' ? prizeHtml() : askHtml();
    document.querySelector('.rr').classList.toggle('full', v === 'market' && market.full());
    var dig = g.phase === 'dig1' || g.phase === 'dig2';
    $('phase').textContent = PHASES[g.phase] + (dig ? ' · turn ' + (g.turn + 1) + '/' + g.turnsPer * g.teams : v === 'build' ? ((g.build.go || 1) > 1 ? ' · second go · team ' + (g.build.team + 1) : ' · team ' + (g.build.team + 1) + '/' + g.teams) : '');
    $('teams').hidden = v === 'build' || g.phase === 'end';
    $('undo').disabled = !g.history.length;
    renderTeams(v);
    if (v === 'build' && g.build.stage === 'ready') teach((g.build.go || 1) > 1 ? 'second' : 'build');
    if (v === 'market') teach('market');
  }
  /** A rule that is not in the walk-through before the game, shown the first time it happens. */
  function teach(key) {
    var slides = INTRO.filter(function (s) { return s.later === key; });
    S.seen = S.seen || {};
    if (!slides.length || S.seen[key] || KruTitle.isOpen() || KruIntro.isOpen()) return;
    S.seen[key] = true;
    save();
    KruIntro.show(slides, { title: 'Relic Raiders', done: 'Got it ▶' });
  }
  function one(sel) { return document.querySelector(sel); }
  function all(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  /** Pieces that just landed: they squash, and kick up a little dust. */
  function landed(places) {
    var slots = all('.rr .slot');
    places.forEach(function (i) { if (slots[i]) { FX.pop(slots[i].querySelector('.piece-art')); FX.burst(slots[i], 'dust'); } });
  }
  /** The whole relic is in place. */
  function complete() {
    FX.jolt($('stage'));
    all('.rr .slot').forEach(function (s) { FX.burst(s, 'gold'); });
  }
  var shown = []; // the counts on the team tiles last time, so a change can be seen
  function renderTeams(v) {
    var g = S.game, on = v === 'message' || v === 'build' || v === 'market' ? -1 : g.step === 'open' || g.step === 'shown' ? g.opener : L.answering(g);
    $('teams').innerHTML = players.map(function (t, i) {
      var c = L.counts(g, i), r = relic(i);
      return '<button class="rr-team' + (i === on ? ' on' : '') + '" style="--tc:' + r.color + '" data-team="' + i + '" aria-label="' + esc(t.name) + ': ' + c.tiles + ' pieces, ' + c.coins + ' coins, ' + c.powers + ' power-ups">' +
        '<span class="id">' + Kru.badge(t, r.color) + A.symbol(r) + '</span><span class="nums">' +
        [[A.tileIcon(), 'tiles'], [A.coin('ic'), 'coins'], [A.powerIcon(), 'powers']].map(function (k) {
          var was = shown[i] ? shown[i][k[1]] : c[k[1]];
          return '<span' + (c[k[1]] === was ? '' : ' class="' + (c[k[1]] > was ? 'up' : 'down') + '"') + '>' + k[0] + c[k[1]] + '</span>';
        }).join('') + '</span></button>';
    }).join('');
    shown = players.map(function (_, i) { return L.counts(g, i); });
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
    if (correct) FX.burst(one('.judge .yes'), 'gold');
    else { FX.burst(one('.judge .no'), 'red'); FX.shake($('stage')); }
    move(next);
  }
  $('stage').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (!b) return;
    unlock();
    var act = b.dataset.act;
    if (act.indexOf('m-') === 0) market.tap(b);
    else if (act === 'finish') KruEnd.show();
    else if (act === 'right') judge(true);
    else if (act === 'wrong') judge(false);
    else if (act === 'open') {
      move(L.open(S.game)); tones(S.game.item ? [392, 523, 784, 1047] : [196]);
      FX.jolt($('stage'));
      FX.burst(one('.prize > .art'), S.game.item ? 'gold' : 'dust');
    }
    else if (act === 'next') move(L.next(S.game));
    else if (act === 'whip') move(L.whip(S.game, Number(b.dataset.team)));
    else if (act === 'again' && S.pick) {
      if (S.game.phase === 'build') {
        S.pick.id = KruPicker.rotate(KEEP.went, players[S.game.build.team].members.map(uid), S.pick.id);
        save();
      } else choose(S.pick.id);
      render();
    } else if (act === 'look') {
      var m = builder();
      if (m) { KruPicker.took(KEEP.went, uid(m)); Kru.saveKeep(KEEP); }
      lastTick = Date.now(); owed = 0; first = null; tool = null; marked = false;
      move(L.look(S.game));
    } else if (act === 'tool') {
      tool = b.dataset.tool; first = null; tones([440]); render();
    } else if (act === 'slot') {
      var i = Number(b.dataset.i);
      if (!tool) return;
      if (tool === 'rotate') { marked = false; tones([520]); move(L.rotate(S.game, i)); landed([i]); }
      else if (tool === 'mirror') { marked = false; flipped = i; tones([600]); move(L.flip(S.game, i)); flipped = null; landed([i]); }
      else if ((S.game.build.locked || []).indexOf(i) > -1) return;
      else if (first === null || first === i) { first = first === i ? null : i; render(); }
      else { var other = first; first = null; marked = false; tones([440, 660]); move(L.swap(S.game, other, i)); landed([other, i]); }
    }
    else if (act === 'check') {
      first = null;
      marked = !L.solved(S.game.build.pieces);
      move(L.check(S.game));
      tones(S.game.build.stage === 'done' ? [523, 659, 784, 1047] : [220, 165]);
      if (S.game.build.stage === 'done') complete();
      else { FX.shake(one('.rr .slots')); FX.pop($('timer')); }
    } else if (act === 'reveal') {
      var res = S.game.build.results.filter(function (x) { return x.team === S.game.build.team; })[0];
      reveal = { steps: L.fix(res.pieces), at: 0 };
      lastTick = Date.now(); owed = 0; tones([440]); render();
    } else if (act === 'nextteam') { reveal = null; marked = false; first = null; tool = null; move(L.nextTeam(S.game)); if (S.game.phase === 'end') FX.burst(one('.ranks li'), 'gold'); }
  });
  // ---------- the clock (stands still while the settings or the title screen are up) ----------
  function paused() { return !$('menuBack').hidden || KruTitle.isOpen() || !!document.querySelector('.ki'); }
  setInterval(function () {
    var now = Date.now(), passed = now - lastTick;
    lastTick = now;
    if (S && L.marketing(S.game) && !paused()) { market.tick(passed); return; }
    if (!S || S.game.phase !== 'build' || paused()) return;
    var b = S.game.build;
    if (b.stage === 'done' && reveal && reveal.at < reveal.steps.length) {
      owed += passed;
      if (owed < STEP) return;
      owed = 0; reveal.at += 1;
      tones(reveal.at === reveal.steps.length ? [523, 659, 784, 1047] : [520]);
      render();
      if (reveal.at === reveal.steps.length) complete();
      else landed(all('.rr .slot').map(function (s, i) { return s.classList.contains('moving') ? i : -1; }).filter(function (i) { return i > -1; }));
      return;
    }
    if (b.stage !== 'look' && b.stage !== 'build') return;
    owed += passed;
    var tenths = Math.floor(owed / 100);
    if (!tenths) return;
    owed -= tenths * 100;
    var next = L.tick(S.game, tenths), n = next.build;
    if (b.stage === 'look' && !n.left) { S.game = L.begin(next); first = null; tool = null; save(); render(); return; }
    var second = clock(n.left) !== clock(b.left);
    S.game = next;
    if (n.stage !== b.stage) {
      tones([330, 247, 165]); save(); render();
      if (S.game.build.results.some(function (r) { return r.team === n.team && r.done; })) complete();
      else { FX.jolt($('stage')); FX.burst(one('.rr .slots'), 'dust'); }
      return;
    }
    if ($('timer')) { $('timer').textContent = clock(n.left); $('timer').classList.toggle('low', n.left <= 100); }
    if (second) { save(); if (n.stage === 'build' && n.left <= 100) tones([880]); }
  }, 100);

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
  $('undo').addEventListener('click', function () { reveal = null; market.reset(); move(L.undo(S.game)); });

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
    reveal = null; marked = false; market.reset();
    S.envoys = null; S.duelists = null; S.seen = {};
    S.game = L.newGame(players.length, Date.now());
    S.game.turnsPer = turns;
    S.pick = null;
    KruTitle.close();
    closeMenu(); save(); render();
  });

  // ---------- the end: the Sheet gets place points 5/3/2/1 ----------
  /** The game's own final score per team (0 for everyone until the game has finished). */
  function totals() {
    var done = !!S && S.game.phase === 'end', all = done ? L.scores(S.game) : [];
    return players.map(function (p, t) {
      var s = all.filter(function (x) { return x.team === t; })[0];
      return { name: p.name, points: s ? s.total : 0 };
    });
  }
  Kru.onFinishRequest(function () { Kru.finish(S ? L.placePoints(S.game, players.map(function (p) { return p.id; })) : [], ''); });

  document.querySelector('.rr').insertAdjacentHTML('afterbegin', A.scene());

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
    level = session.level || 'M.1';
    if (session.keep && session.keep.went) KEEP = session.keep;
    S = saved && saved.v === 1 && saved.game && saved.game.teams === players.length ? saved
      : { v: 1, game: L.newGame(players.length, Date.now()), who: true, pick: null, introDone: false };
    // practice only: ?mock=1&build=1 jumps straight to building
    if (Kru.mock && /[?&]build=1/.test(location.search) && S.game.phase !== 'build' && S.game.phase !== 'end') {
      S.game = L.skipToBuild(S.game);
      S.introDone = true;
      save();
    }
    lastTick = Date.now();
    render();
    KruEnd.setup({ standings: totals });
    Kru.onTeams(render);
    fetch('content.json').then(function (r) { return r.json(); }).then(function (c) {
      INTRO = c.intro || [];
      PHRASES = c.phrases || {};
      if (!S.introDone) KruTitle.run(Object.assign(window.KruTitleRR(A, L.RELICS), { slides: INTRO.filter(function (s) { return !s.later; }) })).then(function () { S.introDone = true; save(); render(); });
      else render(); // the slides have arrived: a building rule may be due
    });
  });
})();

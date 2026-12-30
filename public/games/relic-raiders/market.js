/* Relic Raiders: the Market screens. The rules are in logic.js.
 * RelicMarket(host) -> { html(), tap(button), full(), tick(ms), reset() }
 * host = { S(), players(), relic(i), move(game), save(), render(), tones(list), keep(), took(id), levelPhrases() } */
window.RelicMarket = function (host) {
  'use strict';
  var L = window.RelicLogic, A = window.RelicArt;
  var ui = null, running = false, owed = 0, armed = 0;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function uid(m) { return String(m.key != null ? m.key : m.no); }
  function G() { return host.S().game; }
  function name(t) { return esc(host.players()[t].name); }
  function badge(t) { return Kru.badge(host.players()[t], host.relic(t).color); }
  function btn(act, label, more, cls) { return '<button class="btn ' + (cls || '') + '" data-act="m-' + act + '"' + (more || '') + '>' + label + '</button>'; }
  function piece(owner, n) { return '<span class="m-piece" style="--tc:' + host.relic(owner).color + '">' + A.symbol(host.relic(owner)) + '<b>' + n + '</b></span>'; }
  function teamButtons(act, off, chosen) {
    return host.players().map(function (p, t) {
      return '<button class="btn m-team' + (chosen && chosen.indexOf(t) > -1 ? ' on' : '') + '" style="--tc:' + host.relic(t).color + '" data-act="m-' + act + '" data-t="' + t + '"' + (off && off(t) ? ' disabled' : '') + '>' +
        badge(t) + A.symbol(host.relic(t)) + '<span>' + name(t) + '</span></button>';
    }).join('');
  }
  function screen(head, body, foot, cls) {
    return '<div class="market m-full ' + (cls || '') + '"><div class="head">' + head + '</div>' + body + '<div class="m-foot">' + foot + '</div></div>';
  }
  var BACK = function () { return btn('home', '◀ Back'); };

  // ---------- who speaks ----------
  /** One student per team, a new one every minute of the running clock. */
  function student(team, avoid) {
    var members = host.players()[team].members;
    if (!members.length) return null;
    var id = KruPicker.rotate(host.keep().went, members.map(uid), avoid);
    return members.filter(function (m) { return uid(m) === id; })[0] || null;
  }
  function envoys() {
    var S = host.S(), g = S.game;
    if (!S.who) return null;
    var key = g.phase + ':' + L.envoyRound(g);
    if (!S.envoys || S.envoys.key !== key) {
      S.envoys = { key: key, ids: host.players().map(function (_, t) { var m = student(t); return m ? uid(m) : null; }) };
      host.save();
    }
    if (running) S.envoys.ids.forEach(function (id) { if (id) host.took(id); });
    return S.envoys.ids.map(function (id, t) { return host.players()[t].members.filter(function (m) { return uid(m) === id; })[0] || null; });
  }

  // ---------- the screens ----------
  function clockText(tenths) { var s = Math.ceil(tenths / 10); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function mainHtml() {
    var g = G(), left = L.marketLeft(g), who = envoys();
    var people = who ? '<div class="m-envoys">' + who.map(function (m, t) {
      return '<div class="m-envoy" style="--tc:' + host.relic(t).color + '">' + badge(t) + '<b>' + esc((m || {}).nick || '—') + '</b></div>';
    }).join('') + '</div>' : '<div class="hint">One speaker from each team.</div>';
    var go = !left ? '' : btn('clock', running ? '❚❚ Pause' : left === L.MARKET_TIME ? '▶ Start' : '▶ Go on', '', running ? '' : 'go');
    return '<div class="market"><div class="m-top"><div class="head">' + (left ? (g.phase === 'market1' ? 'Market 1' : 'Market 2') + ' · trade!' : 'The Market is closed') + '</div>' +
      '<div class="timer' + (left <= 100 ? ' low' : '') + '" id="timer">' + clockText(left) + '</div></div>' + people +
      '<div class="m-phrases">' + host.levelPhrases().map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div>' +
      '<div class="m-foot">' + go + btn('deal', 'Deal', '', 'm-deal') + btn('duel', 'Duel') + btn('bag', 'Bags') +
      btn('end', armed ? 'Tap again' : 'End ▶', '', left ? '' : 'go') + '</div></div>';
  }
  function pickHtml() {
    return screen('Which two teams made a deal?', '<div class="m-teams">' + teamButtons('pick', null, ui.teams) + '</div>', BACK());
  }
  function giveHtml() {
    var g = G(), side = ui.sides[ui.at], t = side.team, other = ui.sides[1 - ui.at].team;
    var grid = host.players().map(function (_, owner) {
      return L.TILES.map(function (n) {
        var on = side.tiles.some(function (x) { return x.relic === owner && x.n === n; });
        return '<button class="m-cell' + (on ? ' on' : '') + '" style="--tc:' + host.relic(owner).color + '" data-act="m-tile" data-o="' + owner + '" data-n="' + n + '" aria-pressed="' + on + '" aria-label="' + host.relic(owner).name + ' ' + n + '">' + A.symbol(host.relic(owner)) + '<b>' + n + '</b></button>';
      }).join('');
    }).join('');
    var turn = g.phase === 'market1' ? btn('turn', (side.turn ? '✓ ' : '') + 'Our next turn', ' aria-pressed="' + side.turn + '"' + (g.sold && g.sold[t] ? ' disabled' : ''), side.turn ? 'go' : '') : '';
    return screen(badge(t) + ' ' + name(t) + ' gives ' + badge(other) + ' …',
      '<div class="m-give"><div class="m-grid">' + grid + '</div><div class="m-extra"><div class="m-coins">' + btn('coin', '−', ' data-d="-1" aria-label="One coin less"') +
      '<span>' + A.coin('ic') + ' ' + side.coins + '</span>' + btn('coin', '+', ' data-d="1" aria-label="One coin more"') + '</div>' + turn + '</div></div>',
      btn('back', '◀ Back') + btn('next', ui.at === 0 ? 'Next ▶' : 'Check the deal ▶', '', 'go'), 'm-giving');
  }
  function listOf(side) {
    var parts = side.tiles.map(function (x) { return piece(x.relic, x.n); });
    if (side.coins) parts.push('<span class="m-thing">' + A.coin('ic') + ' ' + side.coins + '</span>');
    if (side.turn) parts.push('<span class="m-thing">Next turn</span>');
    return parts.join('') || '<span class="m-thing">Nothing</span>';
  }
  function problemText(p) {
    if (p.why === 'tile') return name(p.team) + ' does not have ' + host.relic(p.tile.relic).name + ' ' + p.tile.n + '.';
    if (p.why === 'coins') return name(p.team) + ' does not have that many coins.';
    if (p.why === 'turn') return name(p.team) + ' cannot sell a turn now.';
    return 'Nothing is being traded.';
  }
  function confirmHtml() {
    var p = L.dealProblem(G(), ui.sides[0], ui.sides[1]);
    var rows = ui.sides.map(function (s) { return '<div class="m-offer">' + badge(s.team) + '<span>gives</span>' + listOf(s) + '</div>'; }).join('');
    return screen('Both speakers: say the deal!', rows + (p ? '<div class="hint gold">' + problemText(p) + '</div>' : ''),
      btn('back', '◀ Change it') + btn('make', 'OK, deal!', p ? ' disabled' : '', 'go'));
  }
  function duelWhoHtml() {
    var g = G();
    return screen('Temple Duel: who challenges?', '<div class="m-teams">' + teamButtons('challenger', function (t) { return !L.canDuel(g, t); }) + '</div>' +
      '<div class="hint">Once a game. You need ' + L.STAKE + ' coins.</div>', BACK());
  }
  function duelTargetHtml() {
    var c = ui.team;
    var numbers = L.TILES.map(function (n) {
      return '<button class="m-cell' + (ui.n === n ? ' on' : '') + '" style="--tc:' + host.relic(c).color + '" data-act="m-number" data-n="' + n + '" aria-pressed="' + (ui.n === n) + '" aria-label="' + host.relic(c).name + ' ' + n + '">' + A.symbol(host.relic(c)) + '<b>' + n + '</b></button>';
    }).join('');
    return screen(badge(c) + ' Who has your piece? Which one?',
      '<div class="m-teams">' + teamButtons('holder', function (t) { return t === c; }, [ui.holder]) + '</div><div class="m-numbers">' + numbers + '</div>',
      BACK() + btn('challenge', 'Challenge!', ui.holder == null || !ui.n ? ' disabled' : '', 'go'), 'm-target');
  }
  function fightHtml() {
    var S = host.S(), d = S.game.duel;
    var key = d.team + ':' + d.holder + ':' + d.n;
    if (S.who && (!S.duelists || S.duelists.key !== key)) {
      var a = student(d.team), b = student(d.holder);
      S.duelists = { key: key, names: [a ? a.nick : '', b ? b.nick : ''] };
      [a, b].forEach(function (m) { if (m) host.took(uid(m)); });
      host.save();
    }
    var names = S.who ? S.duelists.names : ['', ''];
    var card = function (t, nick) { return '<div class="m-duelist" style="--tc:' + host.relic(t).color + '">' + badge(t) + '<b>' + esc(nick || host.players()[t].name) + '</b></div>'; };
    return screen('Temple Duel for ' + piece(d.team, d.n),
      '<div class="m-vs">' + card(d.team, names[0]) + '<span>vs</span>' + card(d.holder, names[1]) + '</div><div class="hint gold">Same question. Who answers right first?</div>',
      btn('won', badge(d.team) + ' takes it', '', 'go') + btn('lost', badge(d.holder) + ' keeps it', '', 'go'));
  }
  function noteHtml() { return screen(ui.title, '<p class="m-note">' + ui.text + '</p>', btn('home', 'OK', '', 'go')); }
  function bagHtml() {
    if (ui.stage === 'team') return screen('Whose bag?', '<div class="m-teams">' + teamButtons('bagteam') + '</div>', BACK());
    if (ui.stage === 'gate') return screen('Stop mirroring first', '<p class="m-note">Only ' + name(ui.team) + ' may see their bag. Turn off screen mirroring, then show it to them.</p>', BACK() + btn('show', 'Show the bag', '', 'go'));
    if (ui.stage === 'after') return screen('Start mirroring again', '<p class="m-note">The bag is hidden.</p>', btn('home', 'Done', '', 'go'));
    var g = G(), bag = g.bags[ui.team];
    var tiles = bag.filter(function (i) { return i.type === 'tile'; }).sort(function (a, b) { return a.relic - b.relic || a.n - b.n; });
    var powers = bag.filter(function (i) { return i.type === 'power'; }).map(function (i) { return '<span class="m-thing">' + A.power(i.kind) + '</span>'; }).join('');
    return screen(badge(ui.team) + ' ' + name(ui.team) + '’s bag',
      '<div class="m-offer">' + (tiles.map(function (x) { return piece(x.relic, x.n); }).join('') || '<span class="m-thing">No pieces</span>') + '</div>' +
      '<div class="m-offer"><span class="m-thing">' + A.coin('ic') + ' ' + L.coins(g, ui.team) + '</span>' + powers + '</div>',
      btn('hide', 'Hide it', '', 'go'));
  }

  function html() {
    var g = G();
    if (ui && ui.view === 'note') return noteHtml();
    if (g.duel) { running = false; return fightHtml(); }
    if (!ui) return mainHtml();
    if (ui.view === 'deal') return ui.step === 'pick' ? pickHtml() : ui.step === 'give' ? giveHtml() : confirmHtml();
    if (ui.view === 'duel') return ui.team == null ? duelWhoHtml() : duelTargetHtml();
    return bagHtml();
  }

  // ---------- taps ----------
  function tap(b) {
    var act = b.dataset.act.slice(2), g = G(), t = Number(b.dataset.t), side = ui && ui.sides ? ui.sides[ui.at] : null;
    if (act !== 'end') armed = 0;
    if (act === 'home') ui = null;
    else if (act === 'clock') { running = !running; owed = 0; host.tones([440]); }
    else if (act === 'deal') ui = { view: 'deal', step: 'pick', teams: [], at: 0 };
    else if (act === 'duel') ui = { view: 'duel', team: null, holder: null, n: null };
    else if (act === 'bag') ui = { view: 'bag', stage: 'team' };
    else if (act === 'pick') {
      var i = ui.teams.indexOf(t);
      if (i > -1) ui.teams.splice(i, 1); else ui.teams.push(t);
      if (ui.teams.length === 2) { ui.sides = ui.teams.map(function (x) { return { team: x, tiles: [], coins: 0, turn: false }; }); ui.step = 'give'; ui.at = 0; }
    } else if (act === 'tile') {
      var o = Number(b.dataset.o), n = Number(b.dataset.n), had = side.tiles.filter(function (x) { return !(x.relic === o && x.n === n); });
      if (had.length === side.tiles.length) had.push({ relic: o, n: n });
      side.tiles = had;
    } else if (act === 'coin') side.coins = Math.max(0, Math.min(L.coins(g, side.team), side.coins + Number(b.dataset.d)));
    else if (act === 'turn') side.turn = !side.turn;
    else if (act === 'next') { if (ui.at === 0) ui.at = 1; else ui.step = 'confirm'; }
    else if (act === 'back') {
      if (ui.step === 'confirm') { ui.step = 'give'; ui.at = 0; }
      else if (ui.at === 1) ui.at = 0;
      else { ui.step = 'pick'; ui.teams = []; }
    } else if (act === 'make') {
      var next = L.trade(g, ui.sides[0], ui.sides[1]);
      ui = null;
      if (next !== g) { host.tones([523, 659, 784]); host.move(next); return; }
    } else if (act === 'challenger') ui.team = t;
    else if (act === 'holder') ui.holder = t;
    else if (act === 'number') ui.n = Number(b.dataset.n);
    else if (act === 'challenge') {
      var r = L.challenge(g, ui.team, ui.holder, ui.n), holder = name(ui.holder);
      ui = r.outcome === 'missing' ? { view: 'note', title: 'Not there!', text: holder + ' does not have that piece. The duel is used up.' }
        : r.outcome === 'shield' ? { view: 'note', title: 'Idol Shield!', text: holder + ' blocks the duel. The shield is used up.' } : null;
      host.tones(r.outcome === 'fight' ? [330, 440, 660] : [220, 165]);
      host.move(r.game);
      return;
    } else if (act === 'won' || act === 'lost') {
      var d = g.duel;
      ui = { view: 'note', title: act === 'won' ? 'The piece moves!' : 'Defended!', text: act === 'won' ? name(d.team) + ' takes ' + host.relic(d.team).name + ' ' + d.n + '.' : name(d.team) + ' pays ' + L.STAKE + ' coins to ' + name(d.holder) + '.' };
      host.tones([523, 659, 784]);
      host.move(L.duelResult(g, act === 'won'));
      return;
    } else if (act === 'bagteam') { ui.team = t; ui.stage = 'gate'; }
    else if (act === 'show') ui.stage = 'show';
    else if (act === 'hide') ui.stage = 'after';
    else if (act === 'end') {
      if (L.marketLeft(g) && !armed) { armed = Date.now(); host.render(); return; }
      reset();
      host.move(L.next(g));
      return;
    }
    host.render();
  }
  function reset() { ui = null; running = false; armed = 0; owed = 0; }
  /** Called by the game's clock while a Market is up and nothing covers the screen. */
  function tick(passed) {
    var g = G();
    if (armed && Date.now() - armed > 3000) { armed = 0; if (!ui) host.render(); }
    if (!running) return;
    owed += passed;
    var tenths = Math.floor(owed / 100);
    if (!tenths) return;
    owed -= tenths * 100;
    var next = L.marketTick(g, tenths), round = L.envoyRound(g);
    var second = Math.ceil(L.marketLeft(next) / 10) !== Math.ceil(L.marketLeft(g) / 10);
    host.S().game = next;
    if (second) host.save();
    if (!L.marketLeft(next)) { running = false; host.tones([330, 247, 165]); host.render(); return; }
    if (L.envoyRound(next) !== round) { host.tones([880, 660, 880]); host.render(); return; }
    var el = document.getElementById('timer');
    if (el && !ui && second) { el.textContent = clockText(L.marketLeft(next)); el.classList.toggle('low', L.marketLeft(next) <= 100); }
  }
  return { html: html, tap: tap, tick: tick, reset: reset, full: function () { return !!(ui || G().duel); } };
};

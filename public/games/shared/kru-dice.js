/**
 * Dice Push Your Luck (Henry, Dec 2026): roll to build up points, stop to keep them, roll a 1 and they are gone.
 * The all-teams Wildcard (kru-mini.js) takes turns between two ways to play:
 *   'one'  one student's die and choices are for the whole class: every team gets the same points
 *   'each'  every team has its own die and rolls or stops for itself
 * As a Wildcard duel (kru-duels.js, 'Dice duel'): one student per team, each with their own die; the bigger kept total wins.
 */
(function () {
  'use strict';
  var PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function throwDie(random) { return 1 + Math.floor(random() * 6); }
  /** A drawn die; an empty one before the first roll. `rolled` = it tumbles in. */
  function die(n, rolled) {
    var dots = (PIPS[n] || []).map(function (i) { return '<circle cx="' + (22 + (i % 3) * 28) + '" cy="' + (22 + Math.floor(i / 3) * 28) + '" r="9"/>'; }).join('');
    return '<span class="km-die' + (n === 1 ? ' one' : '') + (rolled ? ' roll' : '') + '" role="img" aria-label="' + (n ? 'Die: ' + n : 'Die not rolled yet') + '"><svg viewBox="0 0 100 100" aria-hidden="true"><rect x="4" y="4" width="92" height="92" rx="20"/>' + dots + '</svg></span>';
  }

  // ---------- every team ----------
  function setup(req, random) {
    if (!req.order.length) return null;
    var mem = (req.store.data.dice = req.store.data.dice || {});
    var kind = mem.last === 'one' ? 'each' : 'one';
    var teams = req.order.filter(function (id, k) { return req.order.indexOf(id) === k; });
    var a = { kind: kind, order: teams, i: 0, got: {} };
    mem.last = kind;
    if (kind === 'one') {
      // a random team names the student; every team gets that chance before any repeats
      var queue = (mem.queue || []).filter(function (id) { return teams.indexOf(id) >= 0; });
      if (!queue.length) queue = teams.slice();
      var team = queue[Math.floor(random() * queue.length)];
      mem.queue = queue.filter(function (id) { return id !== team; });
      a.i = teams.indexOf(team);
      a.step = 'pick'; a.who = ''; a.pot = 0; a.face = 0; a.bust = false;
    } else {
      a.step = 'play'; a.last = '';
      a.seats = {};
      teams.forEach(function (id) { a.seats[id] = { pot: 0, face: 0, state: 'in' }; });
    }
    return a;
  }
  function act(req, action, value, ctx) {
    var a = req.store.active, pip = req.store.set.pip;
    function pay(id, points) { a.got[id] = points; ctx.award(id, points, a.kind === 'one' ? 'one die' : 'own dice'); }
    if (a.kind === 'one') {
      if (action === 'picked' && a.step === 'pick') { a.who = value || ''; a.step = 'play'; return; }
      if (a.step !== 'play') return;
      if (action === 'roll') {
        a.face = throwDie(ctx.random);
        if (a.face === 1) { a.pot = 0; a.bust = true; a.step = 'result'; } else { a.dots = (a.dots || 0) + a.face; a.pot = Math.ceil(a.dots * pip); }
      } else if (action === 'stop' && a.pot) {
        a.order.forEach(function (id) { pay(id, a.pot); });
        a.step = 'result';
      }
      return;
    }
    var seat = a.seats[value];
    if (a.step !== 'play' || !seat || seat.state !== 'in') return;
    if (action === 'roll') {
      seat.face = throwDie(ctx.random);
      a.last = value;
      if (seat.face === 1) { seat.pot = 0; seat.state = 'bust'; } else { seat.dots = (seat.dots || 0) + seat.face; seat.pot = Math.ceil(seat.dots * pip); }
    } else if (action === 'stop') {
      seat.state = 'kept';
      a.last = '';
      if (seat.pot) pay(value, seat.pot);
    }
    if (a.order.every(function (id) { return a.seats[id].state !== 'in'; })) a.step = 'result';
  }
  function view(req, ui) {
    var a = req.store.active, head = '<div class="km-title">Dice Push Your Luck</div>', rolled = ui.acted === 'roll';
    var back = head + '<button type="button" class="btn gold km-go" data-a="done">Back to the game ▶</button>';
    if (a.kind === 'one') {
      var id = a.order[a.i];
      if (a.step === 'result') {
        var n = Object.keys(a.got).length;
        return {
          over: true,
          main: '<div class="km-result">' + die(a.face, rolled) + '<div class="km-big">' + (a.bust ? 'Rolled a 1!' : 'Kept!') + '</div><div class="km-none">' + (n ? 'Every team gets +' + a.pot + '.' : 'No points this time.') + '</div></div>',
          side: back,
        };
      }
      var turn = '<div class="km-turn">' + ui.badge(id) + '</div>' + (a.who ? '<div class="km-who">' + esc(a.who) + '</div>' : '');
      if (a.step === 'pick') {
        return {
          main: '<div class="km-result"><div class="km-big">One die for the whole class</div><div class="km-none">One student rolls or stops for everybody.</div></div>',
          side: head + turn + '<button type="button" class="btn gold km-go" data-a="pick">Pick a student</button>',
        };
      }
      return {
        main: '<div class="km-onedie"><div class="km-pot"><span>For every team</span><b>' + a.pot + '</b></div>' + die(a.face, rolled) +
          '<div class="km-calls"><button type="button" class="btn gold" data-a="roll">Roll</button><button type="button" class="btn" data-a="stop"' + (a.pot ? '' : ' disabled') + '>Stop and keep</button></div></div>',
        side: head + turn + '<p class="km-hint">A 1 loses it all, for everyone.</p>',
      };
    }
    var seats = a.order.map(function (tid) {
      var s = a.seats[tid], buttons = s.state === 'in'
        ? '<div class="km-seat-btns"><button type="button" class="btn gold" data-a="roll" data-v="' + esc(tid) + '">Roll</button><button type="button" class="btn" data-a="stop" data-v="' + esc(tid) + '">Stop</button></div>'
        : '<div class="km-seat-end">' + (s.state === 'bust' ? 'Rolled a 1' : s.pot ? 'Kept ✓' : 'Sat out') + '</div>';
      return '<div class="km-seat ' + s.state + '"><div class="km-seat-top">' + ui.badge(tid) + die(s.face, rolled && a.last === tid) + '<b>' + s.pot + '</b></div>' + buttons + '</div>';
    }).join('');
    var done = a.step === 'result';
    return {
      over: done,
      main: '<div class="km-seats n' + a.order.length + '">' + seats + '</div>',
      side: done ? back : head + '<p class="km-hint">Each team: roll or stop? A 1 loses your points.</p>',
    };
  }
  KruMini.register({ id: 'dice', name: 'Dice Push Your Luck', short: 'Dice (all)', setup: setup, act: act, view: view });

  // ---------- the duel ----------
  KruDuels.register({
    id: 'dice-duel', name: 'Dice Push Your Luck', short: 'Dice duel',
    start: function (a) { a.turn = 0; a.pot = [0, 0]; a.face = [0, 0]; a.done = [false, false]; },
    act: function (a, action, value, ctx, req) {
      var t = a.turn;
      if (action === 'roll') {
        a.face[t] = throwDie(ctx.random);
        if (a.face[t] === 1) { a.pot[t] = 0; a.done[t] = true; } else { a.dots = a.dots || [0, 0]; a.dots[t] += a.face[t]; a.pot[t] = Math.ceil(a.dots[t] * req.store.set.pip); }
      } else if (action === 'stop' && a.pot[t]) a.done[t] = true;
      else return;
      if (!a.done[t]) return;
      if (!a.done[1 - t]) a.turn = 1 - t;
      else ctx.win(a.pot[0] === a.pot[1] ? [] : [a.order[a.pot[0] > a.pot[1] ? 0 : 1]]);
    },
    play: function (a, req, ui) {
      var rolled = ui.acted === 'roll';
      var seats = a.order.map(function (id, k) {
        return '<div class="km-seat big' + (a.turn === k ? ' now' : a.done[k] ? ' kept' : '') + '"><div class="km-seat-top">' + ui.badge(id) + '<span class="km-nick">' + esc(a.who[id] || '') + '</span></div>' + die(a.face[k], rolled && (a.turn === k || a.face[k] === 1)) + '<b>' + a.pot[k] + '</b></div>';
      }).join('');
      var hint = a.turn === 0 ? 'A 1 loses it all.' : a.pot[0] ? 'Beat ' + a.pot[0] + '.' : 'A 1! Now score anything.';
      return {
        main: '<div class="km-duel-table"><div class="km-duelseats">' + seats + '</div><div class="km-calls"><button type="button" class="btn gold" data-a="roll">Roll</button><button type="button" class="btn" data-a="stop"' + (a.pot[a.turn] ? '' : ' disabled') + '>Stop and keep</button></div></div>',
        side: KruDuels.player(a, ui, a.turn) + '<p class="km-hint">' + hint + '</p>',
      };
    },
    after: function (a, ui) {
      return '<div class="km-called">' + a.order.map(function (t, k) { return '<span>' + ui.badge(t) + a.pot[k] + '</span>'; }).join('') + '</div>';
    },
  });
  window.KruDice = { die: die, throwDie: throwDie };
})();

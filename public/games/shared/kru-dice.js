/**
 * Dice Push Your Luck (Henry, Dec 2026): roll to build up points, stop to keep them, roll a 1 and they are gone.
 * The all-teams Mini Game (kru-mini.js) takes turns between two ways to play:
 *   'one'  one student's die and choices are for the whole class: every team gets the same points
 *   'each'  every team has its own die and rolls or stops for itself
 * As a duel (kru-duels.js, 'Dice duel'): one student per team, each with their own die; the biggest kept total wins.
 * A roll is decided (and saved) at the tap; the tumbling afterwards is only for show.
 */
(function () {
  'use strict';
  var PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
  var TUMBLE = [70, 70, 75, 80, 90, 100, 115, 135, 160, 190];
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function throwDie(random) { return 1 + Math.floor(random() * 6); }
  function dots(n) { return (PIPS[n] || []).map(function (i) { return '<circle cx="' + (22 + (i % 3) * 28) + '" cy="' + (22 + Math.floor(i / 3) * 28) + '" r="9"/>'; }).join(''); }
  /** A drawn die; an empty one before the first roll. `rolled` = it tumbles in. */
  function die(n, rolled) {
    return '<span class="km-die' + (n === 1 ? ' one' : '') + (rolled ? ' roll' : '') + '" data-n="' + n + '" role="img" aria-label="' + (n ? 'Die: ' + n : 'Die not rolled yet') + '"><svg viewBox="0 0 100 100" aria-hidden="true"><rect x="4" y="4" width="92" height="92" rx="20"/><g>' + dots(n) + '</g></svg></span>';
  }
  /** The drama: the die bounces and flashes through faces under chasing lights, then slams down on its number. */
  function tumble(box) {
    var el = box.querySelector('.km-die.roll');
    if (!el) return 0;
    var last = Number(el.dataset.n), face = el.querySelector('g'), at = 0, shown = 0;
    var play = function (s) { if (window.KruMiniFx) window.KruMiniFx.play(s); };
    el.classList.remove('roll', 'one');
    el.classList.add('tumbling');
    box.classList.add('km-rolling');
    face.innerHTML = dots(throwDie(Math.random));
    TUMBLE.forEach(function (ms) {
      at += ms;
      setTimeout(function () {
        var n = throwDie(Math.random);
        if (n === shown) n = 1 + (n % 6);
        shown = n;
        face.innerHTML = dots(n);
        play('rattle');
      }, at);
    });
    at += 220;
    setTimeout(function () {
      face.innerHTML = dots(last);
      el.classList.remove('tumbling');
      el.classList.add('slam');
      if (last === 1) el.classList.add('one');
      box.classList.remove('km-rolling');
      box.classList.add(last === 1 ? 'km-boom' : 'km-flash');
      setTimeout(function () { box.classList.remove('km-boom', 'km-flash'); }, 800);
      play(last === 1 ? 'bust' : 'slam');
    }, at);
    return at + 450;
  }
  function anim(acted) { return acted === 'roll' ? tumble : null; }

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
      a.who = {}; a.pot = 0; a.face = 0; a.bust = false;
    } else {
      a.last = '';
      a.seats = {};
      teams.forEach(function (id) { a.seats[id] = { pot: 0, face: 0, state: 'in' }; });
    }
    return a;
  }
  function players(a) { return a.kind === 'one' ? [a.order[a.i]] : []; }
  function rules(a, req) {
    var many = (req.unit || { many: 'points' }).many;
    return a.kind === 'one'
      ? ['One student rolls for the WHOLE class.', 'Roll to build up ' + many + '. Stop to keep them.', 'Roll a 1 and everybody loses them!']
      : ['Every team has its own die. Take turns or go together.', 'Roll to build up ' + many + '. Stop to keep them.', 'Roll a 1 and your team loses them!'];
  }
  function act(req, action, value, ctx) {
    var a = req.store.active, pip = req.store.set.pip, cap = req.store.set.cap;
    var worth = function (n) { var p = Math.ceil(n * pip); return cap ? Math.min(p, cap) : p; };
    function pay(id, points) { a.got[id] = ctx.award(id, points, a.kind === 'one' ? 'one die' : 'own dice'); }
    var words = req.unit || { one: 'point', many: 'points' };
    var say = function (n) { return window.KruMini.amount(words, n); };
    if (a.kind === 'one') {
      if (action === 'roll') {
        a.face = throwDie(ctx.random);
        if (a.face === 1) { a.pot = 0; a.bust = true; a.step = 'result'; ctx.say('bad', 'ROLLED A 1!', 'Everybody loses them.'); } else { a.dots = (a.dots || 0) + a.face; a.pot = worth(a.dots); }
      } else if (action === 'stop' && a.pot) {
        a.order.forEach(function (id) { pay(id, a.pot); });
        a.step = 'result';
        ctx.say('good', 'KEPT!', 'Every team gets +' + say(a.pot) + '.');
      }
      return;
    }
    var seat = a.seats[value];
    if (!seat || seat.state !== 'in') return;
    if (action === 'roll') {
      seat.face = throwDie(ctx.random);
      a.last = value;
      if (seat.face === 1) { seat.pot = 0; seat.state = 'bust'; ctx.say('bad', 'ROLLED A 1!', 'Those are gone.', value); } else { seat.dots = (seat.dots || 0) + seat.face; seat.pot = worth(seat.dots); }
    } else if (action === 'stop') {
      seat.state = 'kept';
      a.last = '';
      if (seat.pot) { pay(value, seat.pot); ctx.say('good', 'KEPT!', '+' + say(a.got[value]), value); }
    }
    if (a.order.every(function (id) { return a.seats[id].state !== 'in'; })) a.step = 'result';
  }
  function view(req, ui) {
    var a = req.store.active, head = '<div class="km-title">Dice Push Your Luck</div>', rolled = ui.acted === 'roll';
    var back = head + '<button type="button" class="btn gold km-go km-pulse" data-a="done">Back to the game ▶</button>';
    if (a.kind === 'one') {
      var id = a.order[a.i], who = typeof a.who === 'string' ? a.who : ui.nick(id);
      if (a.step === 'result') {
        var n = Object.keys(a.got).length;
        return {
          over: true,
          main: (n ? '<div class="km-rays" aria-hidden="true"></div>' : '') + '<div class="km-result">' + die(a.face, rolled) + '<div class="km-big" data-late>' + (a.bust ? 'Rolled a 1!' : 'Kept!') + '</div><div class="km-none" data-late>' + (n ? 'Every team gets +' + ui.amount(a.pot) + '.' : 'Nothing this time.') + '</div></div>',
          side: back, anim: anim(ui.acted),
        };
      }
      return {
        main: '<div class="km-onedie"><div class="km-pot"><span>For every team</span><b data-late>' + ui.amount(a.pot) + '</b></div><div class="km-bulbs">' + die(a.face, rolled) +
          '</div><div class="km-calls"><button type="button" class="btn gold" data-a="roll">🎲 Roll!</button><button type="button" class="btn" data-a="stop"' + (a.pot ? '' : ' disabled') + '>✋ Stop and keep</button></div></div>',
        side: head + '<div class="km-turn">' + ui.badge(id) + ui.mascot(id) + '</div><div class="km-who" style="--c:' + ui.color(id) + '">' + esc(who) + '</div><p class="km-hint">A 1 loses it all, for everyone.</p>',
        anim: anim(ui.acted),
      };
    }
    var seats = a.order.map(function (tid) {
      var s = a.seats[tid], buttons = s.state === 'in'
        ? '<div class="km-seat-btns"><button type="button" class="btn gold" data-a="roll" data-v="' + esc(tid) + '">Roll</button><button type="button" class="btn" data-a="stop" data-v="' + esc(tid) + '">Stop</button></div>'
        : '<div class="km-seat-end">' + (s.state === 'bust' ? 'Rolled a 1' : s.pot ? 'Kept ✓' : 'Sat out') + '</div>';
      return '<div class="km-seat ' + s.state + '" style="--c:' + ui.color(tid) + '"><div class="km-seat-top">' + ui.badge(tid) + die(s.face, rolled && a.last === tid) + '<b' + (a.last === tid ? ' data-late' : '') + '>' + s.pot + '</b></div>' + buttons + '</div>';
    }).join('');
    var done = a.step === 'result';
    return {
      over: done,
      main: '<div class="km-seats n' + a.order.length + (a.order.length > 6 ? ' lots' : '') + '">' + seats + '</div>',
      side: done ? back : head + '<p class="km-hint">Roll or stop? A 1 loses your ' + ui.unit.many + '.</p>',
      anim: anim(ui.acted),
    };
  }
  /**
   * One die for the class: the team that rolls is drawn in the open. The light runs round the teams and one melts
   * away, again and again, until one is left (it was decided at setup: this is only the show).
   */
  function pickStage(box, a, ui, timers, sound, done) {
    var teams = a.order.slice(), winner = a.order[a.i];
    box.querySelector('.km-main').innerHTML = '<div class="km-stage"><div class="km-banner">Who rolls for the class?</div><div class="km-elim">' + teams.map(function (id) {
      return '<div class="km-slice" data-elim="' + esc(id) + '" style="--c:' + ui.color(id) + '">' + ui.badge(id) + ui.mascot(id) + '</div>';
    }).join('') + '</div></div>';
    var slice = function (id) { return box.querySelector('[data-elim="' + id + '"]'); };
    var left = teams.slice(), losers = window.KruMini.shuffle(teams.filter(function (id) { return id !== winner; }), Math.random);
    var at = 300, hand = 0;
    var later = function (ms, fn) { at += ms; timers.push(setTimeout(fn, at)); };
    losers.forEach(function (loser) {
      var ring = left.slice(), stop = ring.indexOf(loser);
      // once or twice round, slowing down, and onto the team that goes
      var steps = (ring.length > 3 ? ring.length : ring.length * 2) + ((stop - hand) % ring.length + ring.length) % ring.length;
      for (var s = 0; s <= steps; s++) {
        (function (id, last) {
          later(70 + Math.round(Math.pow(s / steps, 3) * 200), function () {
            ring.forEach(function (t) { slice(t).classList.toggle('lit', t === id); });
            sound(last ? 'land' : 'spin');
          });
        })(ring[(hand + s) % ring.length], s === steps);
      }
      later(350, function () { slice(loser).classList.remove('lit'); slice(loser).classList.add('melt'); sound('bust'); });
      at += 500;
      left.splice(stop, 1);
      hand = stop % left.length;
    });
    later(300, function () { slice(winner).classList.add('hit'); box.querySelector('.km-banner').textContent = 'Last team standing!'; sound('win'); });
    later(1300, done);
  }
  KruMini.register({
    id: 'dice', name: 'Dice Push Your Luck', short: 'Dice (all)', setup: setup, players: players, rules: rules, act: act, view: view,
    // the pick screen shows every team, then draws one in front of the class (only the one-die game has a roller)
    pickIds: function (a) { return a.kind === 'one' ? a.order : players(a); }, pickLabel: '🎲 Who rolls?', pickStage: pickStage,
  });

  // ---------- the duel ----------
  KruDuels.register({
    id: 'dice-duel', name: 'Dice Push Your Luck', short: 'Dice duel',
    rules: function (a) {
      return ['Take turns. Roll to build up your total.', 'Stop to keep it. Roll a 1 and it is gone!',
        (a.order.length === 2 ? 'The bigger total wins.' : 'The biggest total wins.') + ' A draw: all of them win.'];
    },
    start: function (a) { a.turn = 0; a.pot = a.order.map(function () { return 0; }); a.face = a.pot.slice(); a.dots = a.pot.slice(); a.done = a.order.map(function () { return false; }); },
    act: function (a, action, value, ctx, req) {
      var t = a.turn, id = a.order[t], name = (a.who && a.who[id]) || 'The team';
      if (a.over) {
        // the last roll has been seen: on to the winner
        var best = Math.max.apply(null, a.pot);
        if (action === 'finish') ctx.win(a.order.filter(function (_, k) { return a.pot[k] === best; }));
        return;
      }
      if (action === 'roll') {
        a.face[t] = throwDie(ctx.random);
        if (a.face[t] === 1) { a.pot[t] = 0; a.done[t] = true; ctx.say('bad', 'ROLLED A 1!', name + ' loses it all.', id); } else { a.dots = a.dots || a.order.map(function () { return 0; }); a.dots[t] += a.face[t]; a.pot[t] = Math.ceil(a.dots[t] * req.store.set.pip); }
      } else if (action === 'stop' && a.pot[t]) { a.done[t] = true; ctx.say('good', 'KEPT!', name + ' stops on ' + a.pot[t] + '.', id); } else return;
      if (!a.done[t]) return;
      var next = a.done.indexOf(false);
      if (next >= 0) a.turn = next; else a.over = true;
    },
    play: function (a, req, ui) {
      var rolled = ui.acted === 'roll';
      // the die that was just thrown tumbles (after a 1 the turn has already moved on)
      var lastRoll = rolled ? (!a.over && !a.face[a.turn] ? a.turn - 1 : a.turn) : -1;
      var seats = a.order.map(function (id, k) {
        return '<div class="km-seat big' + (a.turn === k ? ' now' : a.done[k] ? ' kept' : '') + '" style="--c:' + ui.color(id) + '"><div class="km-seat-top">' + ui.badge(id) + '<span class="km-nick">' + esc(ui.nick(id)) + '</span></div>' + die(a.face[k], k === lastRoll) + '<b' + (k === lastRoll ? ' data-late' : '') + '>' + a.pot[k] + '</b></div>';
      }).join('');
      var target = Math.max.apply(null, a.pot.filter(function (_, k) { return a.done[k]; }).concat([0]));
      if (a.over) return { main: '<div class="km-duel-table"><div class="km-duelseats' + (a.order.length > 4 ? ' many' : '') + '">' + seats.replace(/ now"/g, '"') + '</div></div>', side: '<p class="km-hint" data-late>All the dice are in!</p><button type="button" class="btn gold km-go km-pulse" data-a="finish">Who won? ▶</button>', anim: anim(ui.acted) };
      return {
        main: '<div class="km-duel-table"><div class="km-duelseats' + (a.order.length > 4 ? ' many' : '') + '">' + seats + '</div><div class="km-calls"><button type="button" class="btn gold" data-a="roll">🎲 Roll!</button><button type="button" class="btn" data-a="stop"' + (a.pot[a.turn] ? '' : ' disabled') + '>✋ Stop and keep</button></div></div>',
        side: KruDuels.player(a, ui, a.turn) + '<p class="km-hint">' + (target ? 'Beat ' + target + '!' : 'A 1 loses it all.') + '</p>',
        anim: anim(ui.acted),
      };
    },
    after: function (a, ui) {
      return '<div class="km-called">' + a.order.map(function (t, k) { return '<span>' + ui.badge(t) + a.pot[k] + '</span>'; }).join('') + '</div>';
    },
  });
  window.KruDice = { die: die, throwDie: throwDie, tumble: tumble };
})();

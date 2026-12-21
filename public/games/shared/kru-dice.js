/**
 * Dice Push Your Luck (Henry, Dec 2026): roll to build up points, stop to keep them, roll a 1 and they are gone.
 * Two Mini Games:
 *   'dice'       one student's die and choices are for the whole class: every team gets the same spaces
 *   'dice-duel'  one student per team, ONE roll per turn, round and round; the first roll is a must, then roll or
 *                stop; a 1 puts you out; the highest total wins the usual prize (a tie shares it)
 * A roll is decided (and saved) at the tap; the tumbling afterwards is only for show.
 */
(function () {
  'use strict';
  var PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
  var TUMBLE = [70, 70, 75, 80, 90, 100, 115, 135, 160, 190];
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  /** A roll, 1 to 6. The first roll of a turn is 2 to 6 (Henry, Dec 21): a 1 on the first roll would end the game at once. */
  function throwDie(random, first) { return first ? 2 + Math.floor(random() * 5) : 1 + Math.floor(random() * 6); }
  function dots(n) { return (PIPS[n] || []).map(function (i) { return '<circle cx="' + (22 + (i % 3) * 28) + '" cy="' + (22 + Math.floor(i / 3) * 28) + '" r="9"/>'; }).join(''); }
  /** A drawn die; an empty one before the first roll. `rolled` = it tumbles in. */
  function die(n, rolled) {
    return '<span class="km-die' + (n === 1 ? ' one' : '') + (rolled ? ' roll' : '') + '" data-n="' + n + '" role="img" aria-label="' + (n ? 'Die: ' + n : 'Die not rolled yet') + '"><svg viewBox="0 0 100 100" aria-hidden="true"><rect x="4" y="4" width="92" height="92" rx="20"/><g>' + dots(n) + '</g></svg></span>';
  }
  /**
   * A real six-sided cube that turns on both axes while it flies, and comes to rest on `faces[0]`. It replaces the
   * inside of `el` for `ms`; the caller then draws the flat face again. Styles: .kcube in kru-mini.css.
   */
  function cube(el, faces, ms) {
    el.style.setProperty('--half', (el.offsetWidth / 2) + 'px');
    el.innerHTML = '<span class="kcube" style="animation-duration:' + ms + 'ms">' + faces.map(function (f, i) { return '<span class="kcf kcf' + (i + 1) + '">' + f + '</span>'; }).join('') + '</span>';
  }
  function face3d(n) { return '<svg viewBox="0 0 100 100" aria-hidden="true"><rect x="4" y="4" width="92" height="92" rx="14"/><g>' + dots(n) + '</g></svg>'; }
  /** The drama: the die flies and spins under chasing lights, then slams down on its number. */
  function tumble(box) {
    var el = box.querySelector('.km-die.roll');
    if (!el) return 0;
    var last = Number(el.dataset.n), at = 0;
    var play = function (s) { if (window.KruMiniFx) window.KruMiniFx.play(s); };
    var flat = el.innerHTML, calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.classList.remove('roll', 'one');
    el.classList.add('tumbling');
    box.classList.add('km-rolling');
    TUMBLE.forEach(function (ms) { at += ms; setTimeout(function () { play('rattle'); }, at); });
    at += 220;
    if (!calm) cube(el, [last, 1, 2, 3, 4, 5, 6].filter(function (n, i, all) { return all.indexOf(n) === i; }).map(face3d), at);
    setTimeout(function () {
      el.innerHTML = flat;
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

  // ---------- one die for the whole class ----------
  function setup(req, random) {
    if (!req.order.length) return null;
    var mem = (req.store.data.dice = req.store.data.dice || {});
    var teams = req.order.filter(function (id, k) { return req.order.indexOf(id) === k; });
    // a random team names the student; every team gets that chance before any repeats
    var queue = (mem.queue || []).filter(function (id) { return teams.indexOf(id) >= 0; });
    if (!queue.length) queue = teams.slice();
    var team = queue[Math.floor(random() * queue.length)];
    mem.queue = queue.filter(function (id) { return id !== team; });
    return { order: teams, i: teams.indexOf(team), got: {}, who: {}, total: 0, pot: 0, face: 0, bust: false };
  }
  function players(a) { return [a.order[a.i]]; }
  function rules(a, req) {
    var many = (req.unit || { many: 'points' }).many;
    return ['One student rolls for the WHOLE class.', 'Roll to build up a total. Stop to keep it: it earns ' + many + '.', 'Roll a 1 and everybody loses it!'];
  }
  function act(req, action, value, ctx) {
    var a = req.store.active, pip = req.store.set.pip, cap = req.store.set.cap;
    var worth = function (n) { var p = Math.ceil(n * pip); return cap ? Math.min(p, cap) : p; };
    var words = req.unit || { one: 'point', many: 'points' };
    var say = function (n) { return window.KruMini.amount(words, n); };
    if (action === 'roll') {
      a.face = throwDie(ctx.random, a.total === 0);
      if (a.face === 1) { a.total = 0; a.pot = 0; a.bust = true; a.step = 'result'; ctx.say('bad', 'ROLLED A 1!', 'Everybody loses it.'); } else { a.total += a.face; a.pot = worth(a.total); }
    } else if (action === 'stop' && a.pot) {
      a.order.forEach(function (id) { a.got[id] = ctx.award(id, a.pot, 'one die'); });
      a.step = 'result';
      ctx.say('good', 'KEPT!', 'Total ' + a.total + ': every team gets +' + say(a.pot) + '.');
    }
  }
  function view(req, ui) {
    var a = req.store.active, head = '<div class="km-title">Class Dice</div>', rolled = ui.acted === 'roll';
    var id = a.order[a.i], who = typeof a.who === 'string' ? a.who : ui.nick(id);
    if (a.step === 'result') {
      var n = Object.keys(a.got).length;
      return {
        over: true,
        main: (n ? '<div class="km-rays" aria-hidden="true"></div>' : '') + '<div class="km-result">' + die(a.face, rolled) + '<div class="km-big" data-late>' + (a.bust ? 'Rolled a 1!' : 'Total ' + a.total + '!') + '</div><div class="km-none" data-late>' + (n ? 'Every team gets +' + ui.amount(a.pot) + '.' : 'Nothing this time.') + '</div></div>',
        side: head + '<button type="button" class="btn gold km-go km-pulse" data-a="done">Back to the game ▶</button>', anim: anim(ui.acted),
      };
    }
    return {
      main: '<div class="km-onedie"><div class="km-pot"><span>Total</span><b data-late>' + a.total + '</b><span data-late>= ' + ui.amount(a.pot) + ' for every team</span></div><div class="km-bulbs">' + die(a.face, rolled) +
        '</div><div class="km-calls"><button type="button" class="btn gold" data-a="roll">🎲 Roll!</button><button type="button" class="btn" data-a="stop"' + (a.pot ? '' : ' disabled') + '>✋ Stop and keep</button></div></div>',
      side: head + '<div class="km-turn">' + ui.badge(id) + ui.mascot(id) + '</div><div class="km-who" style="--c:' + ui.color(id) + '">' + esc(who) + '</div><p class="km-hint">A 1 loses it all, for everyone.</p>',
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
    id: 'dice', name: 'Class Dice', short: 'Class Dice', setup: setup, players: players, rules: rules, act: act, view: view,
    // the pick screen shows every team, then draws one in front of the class
    pickIds: function (a) { return a.order; }, pickLabel: '🎲 Who rolls?', pickStage: pickStage,
  });

  // ---------- every team, one roll at a time (Henry, Dec 2026) ----------
  /* seat states: 'in' | 'kept' (stopped) | 'bust' (rolled a 1) */
  function alive(a) { return a.order.map(function (_, k) { return k; }).filter(function (k) { return a.state[k] !== 'bust'; }); }
  /** Is it decided? Everyone stopped or out; or one left who has rolled; or the last one rolling is already ahead. */
  function decided(a) {
    var live = alive(a), rolling = live.filter(function (k) { return a.state[k] === 'in'; });
    if (!rolling.length) return true;
    if (live.length === 1) return a.rolls[live[0]] > 0;
    if (rolling.length === 1 && a.rolls[rolling[0]] > 0) {
      var me = rolling[0];
      return live.every(function (k) { return k === me || a.pot[me] > a.pot[k]; });
    }
    return false;
  }
  function winners(a) {
    var live = alive(a), best = Math.max.apply(null, live.map(function (k) { return a.pot[k]; }).concat([1]));
    return live.filter(function (k) { return a.pot[k] === best; }).map(function (k) { return a.order[k]; });
  }
  function pass(a) {
    if (decided(a)) { a.over = true; return; }
    do { a.turn = (a.turn + 1) % a.order.length; } while (a.state[a.turn] !== 'in');
  }
  KruDuels.register({
    id: 'dice-duel', name: 'Dice Push Your Luck', short: 'Push Your Luck',
    rules: function () {
      return ['One roll each, then the next player. Your rolls add up.', 'First roll: you must. After that, roll or stop.',
        'A 1 and you are out! Highest total wins. A tie: both win.'];
    },
    start: function (a) {
      var each = function (v) { return a.order.map(function () { return v; }); };
      a.turn = 0; a.pot = each(0); a.face = each(0); a.rolls = each(0); a.state = each('in'); a.over = false; a.last = -1;
    },
    act: function (a, action, value, ctx) {
      var t = a.turn, id = a.order[t], name = (a.who && a.who[id]) || 'The team';
      if (a.over) {
        // the last roll has been seen: on to the winner
        if (action === 'finish') ctx.win(winners(a));
        return;
      }
      if (action === 'roll') {
        a.face[t] = throwDie(ctx.random, a.rolls[t] === 0);
        a.rolls[t]++;
        a.last = t;
        if (a.face[t] === 1) { a.pot[t] = 0; a.state[t] = 'bust'; ctx.say('bad', 'ROLLED A 1!', name + ' is out.', id); } else a.pot[t] += a.face[t];
      } else if (action === 'stop' && a.rolls[t]) {
        a.state[t] = 'kept';
        a.last = -1;
        ctx.say('good', 'SAFE!', name + ' stops on ' + a.pot[t] + '.', id);
      } else return;
      pass(a);
    },
    play: function (a, req, ui) {
      var rolled = ui.acted === 'roll';
      var seats = a.order.map(function (id, k) {
        var state = a.state[k], tag = state === 'bust' ? 'Out' : state === 'kept' ? 'Stopped' : !a.over && a.turn === k ? 'Your turn' : '';
        return '<div class="km-seat big ' + (!a.over && a.turn === k ? 'now' : state) + '" style="--c:' + ui.color(id) + '"><div class="km-seat-top">' + ui.badge(id) + '<span class="km-nick">' + esc(ui.nick(id)) + '</span></div>' +
          die(a.face[k], rolled && k === a.last) + '<b' + (rolled && k === a.last ? ' data-late' : '') + '>' + a.pot[k] + '</b><small class="km-tag">' + tag + '</small></div>';
      }).join('');
      var table = '<div class="km-duelseats' + (a.order.length > 4 ? ' many' : '') + '">' + seats + '</div>';
      if (a.over) return { main: '<div class="km-duel-table">' + table + '</div>', side: '<p class="km-hint" data-late>All done!</p><button type="button" class="btn gold km-go km-pulse" data-a="finish">Who won? ▶</button>', anim: anim(ui.acted) };
      var may = a.rolls[a.turn] > 0;
      return {
        main: '<div class="km-duel-table">' + table + '<div class="km-calls"><button type="button" class="btn gold" data-a="roll">🎲 Roll once</button><button type="button" class="btn" data-a="stop"' + (may ? '' : ' disabled') + '>✋ Stop and keep</button></div></div>',
        side: KruDuels.player(a, ui, a.turn) + '<p class="km-hint">' + (may ? 'Roll once, or stop and play it safe.' : 'First roll: you must!') + '</p>',
        anim: anim(ui.acted),
      };
    },
    after: function (a, ui) {
      return '<div class="km-called">' + a.order.map(function (t, k) { return '<span>' + ui.badge(t) + (a.state[k] === 'bust' ? 'out' : a.pot[k]) + '</span>'; }).join('') + '</div>';
    },
  });
  window.KruDice = { die: die, throwDie: throwDie, tumble: tumble, cube: cube };
})();

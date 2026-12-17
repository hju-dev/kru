/**
 * The Mini Game duels (Henry, Dec 2026): quick games with no English, one random student per team (kru-mini.js).
 * EVERY team plays every one, and each has its own way for 2 teams and for more. KruDuels.register() wraps a game:
 * it says its rules, how it starts, what a tap does and what it looks like, and calls ctx.win(teamIds)
 * (several ids = a draw, and they all get the points).
 *
 * store.active = { order: [team ids, shuffled], step, who: { teamId: nick }, winners, ...the game's own }
 * Everything random is drawn inside a tap and saved with it, so a reload never draws it again.
 * Games saved before every team played (2 teams) keep their fields: what is new is filled in when it is missing.
 */
(function () {
  'use strict';
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function int(random, n) { return Math.floor(random() * n); }
  function zeros(n) { var a = []; while (a.length < n) a.push(0); return a; }

  /** def = { id, name, short, rules(a, req) -> [lines], start(a, ctx), act(a, action, value, ctx, req), play(a, req, ui) -> { main, side, anim? }, after?(a, ui) } */
  function register(def) {
    KruMini.register({
      id: def.id, name: def.name, short: def.short, rules: def.rules, start: def.start, after: def.after, practice: def.practice, resume: def.resume,
      setup: function (req, random) {
        if (req.order.length < 2) return null;
        return { order: KruMini.shuffle(req.order, random), who: {}, winners: null };
      },
      act: function (req, action, value, ctx) { def.act(req.store.active, action, value, ctx, req); },
      view: function (req, ui) {
        var v = def.play(req.store.active, req, ui);
        return { main: v.main, side: '<div class="km-title">' + esc(def.name) + '</div>' + v.side, anim: v.anim };
      },
    });
  }
  /** The student of the k-th team, for the pop-ups. */
  function nick(a, id) { return (a.who && a.who[id]) || 'The team'; }
  /** The team whose go it is, with its student, big, for the side column. */
  function player(a, ui, k) { var id = a.order[k]; return '<div class="km-turn">' + ui.badge(id) + ui.mascot(id) + '</div><div class="km-who" style="--c:' + ui.color(id) + '">' + esc(ui.nick(id)) + '</div>'; }
  /** Every team with its student and a number, one row each. */
  function board(a, ui, now, value) {
    return a.order.map(function (id, k) {
      return '<div class="km-duelist' + (k === now ? ' now' : '') + (a.out && a.out.indexOf(id) >= 0 ? ' gone' : '') + '" style="--c:' + ui.color(id) + '">' + ui.badge(id) + '<span class="km-nick">' + esc(ui.nick(id)) + '</span>' + (value ? value(id, k) : '') + '</div>';
    }).join('');
  }

  // ---------- the knockout both board games share ----------
  // The spinner draws one team ("playing now"), then the next ("playing now"); when one team is left over it is shown
  // next and goes to the final (Henry, Dec 18). With 5: two play, then the other three are drawn the same way.
  /** The next match: pairs come off `pool`, winners go to `won`, and when a round is used up they play again. Two left
   *  play at once; otherwise the spinner draws them. `begin(a)` sets up the game's own match. */
  function advance(a, begin) {
    a.pair = null; a.picks = []; a.lucky = null; a.wheel = null; a.bye = null;
    if (!a.pool.length) { a.pool = a.won; a.won = []; }
    if (a.pool.length === 1 && a.finalist) { a.pool.push(a.finalist); a.finalist = null; }
    if (a.pool.length === 2) pairUp(a, a.pool.splice(0, 2), begin);
    else a.phase = 'spin';
  }
  function pairUp(a, pair, begin) {
    a.pair = pair;
    a.final = !a.pool.length && !a.won.length && !a.finalist;
    a.phase = 'match';
    begin(a);
  }
  /** The taps of the draw: spin, then on to the next step. */
  function drawAct(a, action, ctx, begin) {
    if (action === 'spin' && a.phase === 'spin') {
      a.wheel = a.pool.slice();
      a.lucky = a.pool.splice(int(ctx.random, a.pool.length), 1)[0];
      a.picks.push(a.lucky);
      a.phase = 'spun';
    } else if (action === 'next' && a.phase === 'spun') {
      a.lucky = null; a.wheel = null;
      if (a.picks.length < 2) a.phase = 'spin';
      else if (a.pool.length === 1) { // the one left over: to the final (or, later on, straight to the next round)
        a.bye = a.pool.pop();
        a.toFinal = !a.finalist;
        if (a.toFinal) a.finalist = a.bye; else a.won.push(a.bye);
        a.phase = 'bye';
      } else pairUp(a, a.picks.slice(), begin);
    } else if (action === 'next' && a.phase === 'bye') pairUp(a, a.picks.slice(), begin);
  }
  function drawing(a) { return a.phase === 'spin' || a.phase === 'spun' || a.phase === 'bye'; }
  function drawView(a, ui) {
    if (a.phase === 'bye') {
      return wheelView(a, ui, a.picks.concat(a.bye), nick(a, a.bye) + (a.toFinal ? ' goes to the final!' : ' goes straight through!'), 'Play ▶');
    }
    var banner = a.phase === 'spun' ? nick(a, a.lucky) + (a.picks.length === 1 ? ' is playing now!' : ' is playing now too!')
      : a.picks.length ? 'Who plays ' + nick(a, a.picks[0]) + '?' : 'Who is playing now?';
    var button = a.phase === 'spin' ? '🎡 Spin!' : a.picks.length < 2 ? 'Draw the other team ▶' : a.pool.length === 1 ? 'Who is left? ▶' : 'Play ▶';
    return wheelView(a, ui, a.wheel || a.pool, banner, button);
  }

  // ---------- Three-in-a-Row: tic-tac-toe, a knockout. A spinner draws who plays; a team left over goes through ----------
  var LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  var MARK = [
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#FF6B6B" stroke-width="3.6" stroke-linecap="round"><path d="M5 5l14 14M19 5 5 19"/></svg>',
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#4CC9F0" stroke-width="3.6"><circle cx="12" cy="12" r="7.500"/></svg>',
  ];
  function line(board_) {
    return LINES.filter(function (l) { return board_[l[0]] !== null && board_[l[0]] === board_[l[1]] && board_[l[1]] === board_[l[2]]; })[0] || null;
  }
  function emptyBoard(a) { a.board = [null, null, null, null, null, null, null, null, null]; a.turn = a.opens; a.ended = null; }
  function board3(a) { a.opens = 0; a.draws = 0; emptyBoard(a); }
  function duelRow(a, ui) {
    return '<div class="km-duel">' + a.pair.map(function (id, k) {
      return '<div class="km-duelist' + (!a.ended && a.turn === k ? ' now' : '') + '" style="--c:' + ui.color(id) + '">' + ui.badge(id) + '<span class="km-nick">' + esc(ui.nick(id)) + '</span><span class="km-mark">' + MARK[k] + '</span></div>';
    }).join('') + '</div>';
  }
  register({
    id: 'three', name: 'Three-in-a-Row', short: 'Tic-tac-toe', practice: true,
    rules: function (a) {
      var n = a.order.length;
      return ['Tic-tac-toe: call a number. Three in a row wins.', 'A draw: play again. 3 draws in the final: both win!',
        n === 2 ? 'One match. The winner takes it all.' : n % 2 ? 'Knockout. The spinner draws; one team goes to the final.' : 'Knockout. The spinner draws who plays.'];
    },
    start: function (a) {
      a.won = []; a.finalist = null;
      if (a.practice) { a.pool = []; pairUp(a, a.order.slice(0, 2), board3); return; }
      a.pool = a.order.slice();
      advance(a, board3);
    },
    act: function (a, action, value, ctx) {
      if (drawing(a)) drawAct(a, action, ctx, board3);
      else if (action === 'cell' && a.phase === 'match' && !a.ended) {
        var i = Number(value);
        if (a.board[i] !== null) return;
        a.board[i] = a.turn;
        var won = line(a.board), who = a.pair[a.turn];
        if (won) {
          a.ended = { winner: who, line: won };
          ctx.say('good', 'THREE IN A ROW!', nick(a, who) + ' wins the match!', who);
          if (a.practice) ctx.win([]);
          else if (a.final) ctx.win([who]); // the class has just watched it: straight to the winner screen
        } else if (a.board.indexOf(null) < 0) {
          a.ended = { winner: null, line: [] };
          a.draws = (a.draws || 0) + 1;
          if (a.final && !a.practice && a.draws >= 3) { ctx.say('good', '3 DRAWS IN A ROW!', 'You both win!'); ctx.win(a.pair.slice()); }
          else ctx.say('flat', 'A draw!', 'Play it again.');
        }
        else a.turn = 1 - a.turn;
      } else if (action === 'next' && a.ended) {
        if (!a.ended.winner) { a.opens = 1 - a.opens; emptyBoard(a); return; } // a draw: the other team opens
        a.won.push(a.ended.winner);
        advance(a, board3);
      }
    },
    play: function (a, req, ui) {
      if (drawing(a)) return drawView(a, ui);
      var cells = a.board.map(function (m, i) {
        var lit = a.ended && a.ended.line.indexOf(i) >= 0 ? ' lit' : '';
        return '<button type="button" class="km-cell' + lit + '" data-a="cell" data-v="' + i + '" aria-label="Square ' + (i + 1) + (m === null ? '' : ', taken') + '"' + (m !== null || a.ended ? ' disabled' : '') + '>' + (m === null ? i + 1 : MARK[m]) + '</button>';
      }).join('');
      var label = a.practice ? '' : a.order.length === 2 ? '' : '<p class="km-hint">' + (a.final ? '🏆 THE FINAL' : 'Knockout match') + '</p>';
      var side = label + duelRow(a, ui);
      if (a.ended && !a.practice) {
        side += '<button type="button" class="btn gold km-go km-pulse" data-a="next">' + (!a.ended.winner ? 'Play again ▶' : 'Next match ▶') + '</button>';
      } else if (a.ended) side += '<button type="button" class="btn km-go" data-a="next">Play again</button>';
      else side += '<p class="km-hint">Call a number.</p>';
      return { main: '<div class="km-grid3" style="--n:3">' + cells + '</div>', side: side };
    },
  });

  // ---------- Lucky Draw: call a number from 1 to 100. 2 teams: best of 3 draws. More: one big draw ----------
  function closest(nums, target) {
    var ids = Object.keys(nums), best = Math.min.apply(null, ids.map(function (id) { return Math.abs(nums[id] - target); }));
    return ids.filter(function (id) { return Math.abs(nums[id] - target) === best; });
  }
  /** What Henry has typed so far -> the number, or '' when it cannot be entered (not 1-100, or already taken). */
  function guess(typed, nums) {
    var n = Number(typed);
    if (!typed || n < 1 || n > 100 || Object.keys(nums).some(function (id) { return nums[id] === n; })) return '';
    return n;
  }
  function lucky(a) { if (!a.wins) { a.wins = zeros(a.order.length); a.round = 0; a.i = a.i || 0; } }
  register({
    id: 'lucky', name: 'Lucky Draw',
    rules: function (a) {
      return a.order.length === 2
        ? ['Each team calls a number from 1 to 100.', 'The closer number to the Lucky Number wins the draw.', 'Best of 3 draws. The same distance: both score.']
        : ['Each team calls a number from 1 to 100.', 'One big draw: the closest number wins.', 'Two teams just as close: they both win!'];
    },
    start: function (a) { a.nums = {}; a.typed = ''; a.target = 0; a.i = 0; lucky(a); },
    act: function (a, action, value, ctx) {
      lucky(a);
      var id = a.order[a.i], duel = a.order.length === 2;
      if (action === 'key' && id && !a.shown) {
        if (value === 'del') a.typed = a.typed.slice(0, -1);
        else if (Number(a.typed + value) >= 1 && Number(a.typed + value) <= 100) a.typed += value;
      } else if (action === 'ok' && id && !a.shown) {
        var n = guess(a.typed, a.nums);
        if (!n) return;
        a.nums[id] = n; a.typed = ''; a.i++;
      } else if (action === 'draw' && !id && !a.shown) {
        a.target = 1 + int(ctx.random, 100);
        var near = closest(a.nums, a.target);
        if (!duel) {
          if (near.length > 1) ctx.say('good', 'SAME DISTANCE!', 'The number is ' + a.target + '. They all win!');
          ctx.win(near);
          return;
        }
        near.forEach(function (t) { a.wins[a.order.indexOf(t)]++; });
        a.round++;
        a.shown = true;
        a.last = a.wins[0] !== a.wins[1] && (a.wins[0] >= 2 || a.wins[1] >= 2) || a.round >= 3;
        if (near.length > 1) ctx.say('good', 'SAME DISTANCE!', 'Both teams score!');
        else ctx.say('good', nick(a, near[0]) + ' is closer!', 'The number is ' + a.target + '.', near[0]);
      } else if (action === 'next' && a.shown) {
        if (a.last) {
          var best = Math.max.apply(null, a.wins);
          ctx.win(a.order.filter(function (_, k) { return a.wins[k] === best; }));
          return;
        }
        a.nums = {}; a.typed = ''; a.i = 0; a.target = 0; a.shown = false;
      }
    },
    play: function (a, req, ui) {
      var duel = a.order.length === 2, id = a.order[a.i];
      var list = '<div class="km-nums' + (a.order.length > 5 ? ' many' : '') + '">' + a.order.map(function (t, k) {
        return '<div class="km-num' + (k === a.i ? ' now' : '') + '" style="--c:' + ui.color(t) + '">' + ui.badge(t) + ui.mascot(t) + '<span class="km-nick">' + esc(ui.nick(t)) + '</span>' +
          (duel ? '<i class="km-wins">' + '★'.repeat((a.wins || [])[k] || 0) + '</i>' : '') + '<b>' + (a.nums[t] || (k === a.i ? esc(a.typed || '_') : '')) + '</b></div>';
      }).join('') + '</div>';
      if (a.shown) return { main: '<div class="km-lucky">' + list + '<div class="km-drawn"><span>Lucky Number</span><div class="km-draw">' + a.target + '</div></div></div>', side: '<button type="button" class="btn gold km-go km-pulse" data-a="next">' + (a.last ? 'Result ▶' : 'Next draw ▶') + '</button>' };
      if (!id) return { main: list, side: '<p class="km-hint">All numbers are in.</p><button type="button" class="btn gold km-go km-pulse" data-a="draw">Draw! 1 to 100</button>' };
      var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'].map(function (k) {
        if (k === 'ok') return '<button type="button" class="btn gold" data-a="ok"' + (guess(a.typed, a.nums) ? '' : ' disabled') + '>OK</button>';
        return '<button type="button" class="btn" data-a="key" data-v="' + k + '"' + (k === 'del' ? ' aria-label="Delete">⌫' : '>' + k) + '</button>';
      }).join('');
      var taken = Number(a.typed) && !guess(a.typed, a.nums);
      return { main: '<div class="km-lucky">' + list + '<div class="km-pad">' + keys + '</div></div>', side: player(a, ui, a.i) + '<p class="km-hint">' + (taken ? 'Taken. Choose another.' : 'Call a number, 1 to 100.') + '</p>' };
    },
    after: function (a, ui) {
      if (!a.target) return '';
      return '<div class="km-draw" aria-label="The number is ' + a.target + '">' + a.target + '</div><div class="km-called">' + a.order.map(function (t) { return '<span>' + ui.badge(t) + a.nums[t] + '</span>'; }).join('') + '</div>';
    },
  });

  // ---------- Rock-Paper-Scissors: a knockout for every team; an odd one out spins straight to the final ----------
  function hands(a) { a.wins = [0, 0]; }
  /** Sets the knockout up (also for a game saved when it was two teams: its throws are kept). */
  function bracket(a) {
    if (a.phase) { a.picks = a.picks || []; return; } // a game saved before the draw changed goes on
    var kept = a.wins;
    a.pool = a.order.slice(); a.won = []; a.finalist = null;
    advance(a, hands);
    if (kept) a.wins = kept;
  }
  register({
    id: 'rps', name: 'Rock-Paper-Scissors', short: 'Rock-Paper',
    rules: function (a) {
      var n = a.order.length;
      return ['Play it by hand: rock, paper, scissors… GO!', 'First to 2 wins takes the match. Same hand: again.',
        n === 2 ? 'One match. The winner takes it all.' : n % 2 ? 'Knockout. One team goes straight to the final!' : 'Knockout: winners play each other in the final.'];
    },
    start: function (a) { a.ties = 0; a.phase = ''; a.wins = null; bracket(a); },
    act: function (a, action, value, ctx) {
      bracket(a);
      if (drawing(a)) drawAct(a, action, ctx, hands);
      else if (action === 'tie' && a.phase === 'match') a.ties++;
      else if (action === 'won' && a.phase === 'match' && (value === '0' || value === '1')) {
        var w = Number(value), winner = a.pair[w];
        a.wins[w]++;
        if (a.wins[w] < 2) { ctx.say('good', nick(a, winner) + ' wins that throw!', a.wins[0] + ' – ' + a.wins[1], winner); return; }
        if (a.final) { ctx.win([winner]); return; }
        a.won.push(winner);
        a.phase = 'between';
        ctx.say('good', nick(a, winner) + ' wins the match!', 'On to the next round.', winner);
      } else if (action === 'next' && a.phase === 'between') advance(a, hands);
    },
    play: function (a, req, ui) {
      bracket(a);
      if (drawing(a)) return drawView(a, ui);
      var pair = a.pair, label = a.order.length === 2 ? 'Best of 3' : (a.final ? '🏆 THE FINAL' : 'Knockout match') + ' · Best of 3';
      var cards = pair.map(function (id, k) {
        var through = a.phase === 'between' && a.won[a.won.length - 1] === id;
        return '<button type="button" class="km-hand' + (through ? ' through' : '') + '" data-a="won" data-v="' + k + '" style="--c:' + ui.color(id) + '" aria-label="' + esc(ui.nick(id)) + ' won this throw"' + (a.phase !== 'match' ? ' disabled' : '') + '>' +
          ui.badge(id) + ui.mascot(id) + '<span class="km-nick">' + esc(ui.nick(id)) + '</span><b>' + a.wins[k] + '</b><small>' + (through ? 'Through!' : 'Tap if they won') + '</small></button>';
      }).join('<span class="km-v">VS</span>');
      return {
        main: '<div class="km-stage"><div class="km-banner">' + label + '</div><div class="km-hands">' + cards + '</div></div>',
        side: a.phase === 'between' ? '<button type="button" class="btn gold km-go km-pulse" data-a="next">Next match ▶</button>'
          : '<p class="km-hint">Rock, paper, scissors… GO!</p><button type="button" class="btn km-go" data-a="tie">Same: again</button>',
      };
    },
  });
  /** The spinner screen. The result is only written once the light has stopped, so nothing gives it away. */
  function wheelView(a, ui, ids, banner, button) {
    var spun = a.phase === 'spun' || a.phase === 'bye'; // a team is lit and the button goes on
    return {
      main: '<div class="km-stage"><div class="km-banner">' + esc(banner) + '</div><div class="km-wheel">' + ids.map(function (id) {
        return '<div class="km-slice' + (spun && id === (a.phase === 'bye' ? a.bye : a.lucky) ? ' hit' : '') + '" data-spin="' + esc(id) + '" style="--c:' + ui.color(id) + '">' + ui.badge(id) + '<span class="km-nick">' + esc(ui.nick(id)) + '</span></div>';
      }).join('') + '</div></div>',
      side: '<button type="button" class="btn gold km-go km-pulse" data-late data-a="' + (spun ? 'next' : 'spin') + '">' + button + '</button>',
      anim: ui.acted === 'spin' ? function (box) {
        var el = box.querySelector('.km-banner'), said = el.textContent;
        el.textContent = 'Spinning…';
        var ms = spinWheel(box, a.lucky);
        setTimeout(function () { el.textContent = said; }, ms - 500);
        return ms;
      } : null,
    };
  }
  /** The light runs over the teams and stops on the lucky one. Returns how long it takes. */
  function spinWheel(box, lucky) {
    var slices = [].slice.call(box.querySelectorAll('.km-slice')), target = -1;
    slices.forEach(function (el, i) { el.classList.remove('hit'); if (el.dataset.spin === lucky) target = i; });
    var n = slices.length, steps = n * 3 + target, at = 0, i = 0;
    function delay(k) { return 70 + Math.pow(k / steps, 3) * 260; }
    for (; i <= steps; i++) {
      at += delay(i);
      (function (k, when) {
        setTimeout(function () {
          slices.forEach(function (el, j) { el.classList.toggle('lit', j === k % n); });
          if (window.KruMiniFx) window.KruMiniFx.play(k === steps ? 'land' : 'spin');
          if (k === steps) slices[target].classList.add('hit');
        }, when);
      })(i, at);
    }
    return Math.round(at) + 500;
  }

  // ---------- Higher or Lower: take turns calling the next card; a miss knocks a team out ----------
  var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var GIFT = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="10" width="18" height="11" rx="2" fill="#e63946"/><rect x="2" y="7" width="20" height="5" rx="1.500" fill="#ff6b6b"/><path d="M12 7v14" stroke="#ffd23f" stroke-width="3"/><path d="M12 7C9 1 3 4 8 7zM12 7c3-6 9-3 4 0z" fill="#ffd23f"/></svg>';
  var ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l12-8v16z" fill="currentColor"/></svg>';
  /** The next card, never the same number as the one showing, so there is always a right answer. */
  function nextCard(card, random) { var n = 1 + int(random, 12); return n >= card ? n + 1 : n; }
  register({
    id: 'highlow', name: 'Higher or Lower', short: 'Higher/Lower', practice: true,
    rules: function (a) {
      return ['Look at the card. Will the next one be higher or lower?', 'A is the lowest. K is the highest.',
        a.order.length === 2 ? 'Take turns. The first wrong call loses!' : 'A wrong call knocks you out. Last team in wins!'];
    },
    start: function (a, ctx) { a.turn = 0; a.out = []; a.cards = [1 + int(ctx.random, 13)]; },
    act: function (a, action, value, ctx) {
      if (action !== 'call' || (value !== 'high' && value !== 'low')) return;
      a.out = a.out || [];
      var card = a.cards[a.cards.length - 1], next = nextCard(card, ctx.random), id = a.order[a.turn];
      a.cards.push(next);
      var right = (value === 'high') === (next > card), shown = 'It was ' + RANKS[next - 1] + '.';
      if (right) ctx.say('good', 'CORRECT!', nick(a, id) + ': ' + shown, id);
      else {
        a.out.push(id);
        ctx.say('bad', 'WRONG!', nick(a, id) + ' is out. ' + shown, id);
      }
      var left = a.order.filter(function (t) { return a.out.indexOf(t) < 0; });
      if (left.length === 1) { ctx.win(left); return; }
      do { a.turn = (a.turn + 1) % a.order.length; } while (a.out.indexOf(a.order[a.turn]) >= 0);
    },
    play: function (a, req, ui) {
      var card = a.cards[a.cards.length - 1];
      var past = a.cards.slice(-5, -1).map(function (c) { return '<span class="km-mini-card">' + RANKS[c - 1] + '</span>'; }).join('');
      var alive = a.order.length > 2 ? '<div class="km-alive">' + a.order.map(function (id) { return '<span class="' + ((a.out || []).indexOf(id) >= 0 ? 'gone' : id === a.order[a.turn] ? 'now' : '') + '">' + ui.badge(id) + '</span>'; }).join('') + '</div>' : '';
      var ladder = '<ol class="km-ladder" aria-label="Card order: A is the lowest, K is the highest">' + RANKS.map(function (r, k) {
        return '<li' + (k === card - 1 ? ' class="here" aria-current="true"' : '') + '><b>' + r + '</b>' + (k === card - 1 ? (req.skin === 'xmas' ? GIFT : ARROW) : '') + '</li>';
      }).reverse().join('') + '</ol>';
      return {
        main: ladder + '<div class="km-cards">' + alive + '<div class="km-past">' + past + '</div><div class="km-card-big' + (ui.acted === 'call' ? ' turn' : '') + '" role="img" aria-label="Card ' + RANKS[card - 1] + '">' + RANKS[card - 1] + '</div><div class="km-calls">' +
          '<button type="button" class="btn km-high" data-a="call" data-v="high"' + (card === 13 ? ' disabled' : '') + '>Higher ▲</button><button type="button" class="btn km-low" data-a="call" data-v="low"' + (card === 1 ? ' disabled' : '') + '>Lower ▼</button></div></div>',
        side: player(a, ui, a.turn) + '<p class="km-hint">Higher or lower?</p>',
      };
    },
    after: function (a) {
      return '<div class="km-reveal">' + a.cards.slice(-2).map(function (c) { return '<span class="km-end-card">' + RANKS[c - 1] + '</span>'; }).join('<span aria-hidden="true">▶</span>') + '</div>';
    },
  });

  // ---------- Odd One Out: find the different shape, best of 3; two teams can be first at once ----------
  function shape(body) { return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>'; }
  /** [the common one, the different one] */
  var SHAPES = [
    ['<path d="M12 4v16M7 9l5-5 5 5"/>', '<path d="M12 4v16M7 9l5-5 5 5M12 20l5-5"/>'],
    ['<circle cx="12" cy="12" r="8"/><path d="M12 12h8"/>', '<circle cx="12" cy="12" r="8"/><path d="M12 12H4"/>'],
    ['<path d="M5 5h14v14H5zM5 12h14"/>', '<path d="M5 5h14v14H5zM12 5v14"/>'],
    ['<path d="M12 4 4 19h16zM12 10v5"/>', '<path d="M12 4 4 19h16zM9 15h6"/>'],
    ['<path d="M7 4v16h11"/>', '<path d="M17 4v16H6"/>'],
  ];
  var ODD_COUNT = 24;
  function grid(a, random) { a.odd = int(random, ODD_COUNT); a.shape = int(random, SHAPES.length); a.wrong = []; }
  function seconds(t) { return t === null ? 'no time' : t.toFixed(1) + ' s'; }
  /** Fastest first; a miss after every time; teams still to play last. */
  function ranking(a) {
    var rank = function (id) { var t = a.times[id]; return t === undefined ? 1e9 : t === null ? 1e8 : t; };
    return a.order.slice().sort(function (x, y) { return rank(x) - rank(y); });
  }
  function scoreboard(a, ui) {
    return '<div class="km-board">' + ranking(a).map(function (id) {
      var t = a.times[id];
      return '<div class="km-rank' + (id === a.queue[a.i] ? ' now' : '') + '" style="--c:' + ui.color(id) + '">' + ui.badge(id) + '<span class="km-nick">' + esc(ui.nick(id)) + '</span><b>' + (t === undefined ? '–' : t === null ? '✗' : t.toFixed(1)) + '</b></div>';
    }).join('') + '</div>';
  }
  register({
    id: 'odd', name: 'Odd One Out', short: 'Odd One', practice: true,
    rules: function () {
      return ['One shape is different. Find it and tap it!', 'One student at a time, one tap each.', 'The fastest wins. A tie: play again.'];
    },
    start: function (a, ctx) {
      a.queue = a.order.slice(); a.i = 0; a.times = {}; a.tie = 0; a.t0 = 0;
      a.phase = a.practice ? 'practice' : 'ready';
      if (a.practice) a.t0 = ctx.now;
      grid(a, ctx.random);
    },
    /** Closed in the middle of a turn: that student starts it again, on a new board. */
    resume: function (a) { if (a.phase === 'run') { a.phase = 'ready'; grid(a, Math.random); } },
    act: function (a, action, value, ctx) {
      var i = Number(value), id = a.queue[a.i];
      if (action === 'shape' && a.phase === 'practice') {
        if (i === a.odd) { ctx.say('good', 'FOUND IT!', 'Your time: ' + seconds(Math.round((ctx.now - a.t0) / 100) / 10) + '.'); ctx.win([]); }
        else if (a.wrong.indexOf(i) < 0) { a.wrong.push(i); ctx.say('bad', 'Not that one!', 'In the real game you get one tap.'); }
      } else if (action === 'run' && a.phase === 'ready') {
        a.t0 = ctx.now;
        a.phase = 'run';
      } else if (action === 'shape' && a.phase === 'run') {
        a.times[id] = i === a.odd ? Math.round((ctx.now - a.t0) / 100) / 10 : null;
        a.phase = 'done';
      } else if (action === 'next' && a.phase === 'done') {
        if (++a.i < a.queue.length) { a.phase = 'ready'; grid(a, ctx.random); return; }
        var found = a.queue.filter(function (t) { return a.times[t] !== null; });
        if (!found.length) { ctx.win(a.tie ? a.queue : []); return; } // nobody in a tiebreaker found it: they all share
        var best = Math.min.apply(null, found.map(function (t) { return a.times[t]; }));
        var fastest = found.filter(function (t) { return a.times[t] === best; });
        if (fastest.length === 1) { ctx.win(fastest); return; }
        a.queue = fastest; a.i = 0; a.tie++;
        fastest.forEach(function (t) { delete a.times[t]; });
        a.phase = 'ready';
        grid(a, ctx.random);
        ctx.say('good', 'A TIE!', 'Tiebreaker round.');
      }
    },
    play: function (a, req, ui) {
      var id = a.queue[a.i], pair = SHAPES[a.shape], cells = '';
      var clock = '<div class="km-stopwatch"><span data-since="' + a.t0 + '">0.0</span> s</div>';
      if (a.phase === 'ready' || a.phase === 'done') {
        var ready = a.phase === 'ready', t = a.times[id];
        return {
          main: '<div class="km-stage"><div class="km-banner">' + (a.tie ? 'Tiebreaker!' : 'Player ' + (a.i + 1) + ' of ' + a.queue.length) + '</div><div class="km-turncard" style="--c:' + ui.color(id) + '">' + ui.badge(id) + '<span class="km-nick">' + esc(ui.nick(id)) + '</span>' +
            (ready ? '<span class="km-none">You’re up! Take the phone.</span><button type="button" class="btn gold km-go km-pulse" data-a="run">Start ▶</button>'
              : '<span class="km-none">' + (t === null ? 'Not that one. No time this round.' : 'Done! Your time:') + '</span>' + (t === null ? '' : '<b class="km-time">' + seconds(t) + '</b>') +
                '<button type="button" class="btn gold km-go km-pulse" data-a="next">' + (a.i + 1 < a.queue.length ? 'Next player ▶' : 'Results ▶') + '</button>') +
            '</div></div>',
          side: scoreboard(a, ui),
        };
      }
      for (var i = 0; i < ODD_COUNT; i++) {
        var cls = a.wrong.indexOf(i) >= 0 ? ' miss' : '';
        cells += '<button type="button" class="km-odd' + cls + '" data-a="shape" data-v="' + i + '" aria-label="Shape ' + (i + 1) + '"' + (cls ? ' disabled' : '') + '>' + shape(pair[i === a.odd ? 1 : 0]) + '<i>' + (i + 1) + '</i></button>';
      }
      return {
        main: '<div class="km-odds">' + cells + '</div>',
        side: a.phase === 'run' ? clock + scoreboard(a, ui) : clock + '<p class="km-hint">Find the different one.</p>',
      };
    },
    after: function (a, ui) {
      return '<div class="km-called">' + ranking(a).map(function (t) { return '<span>' + ui.badge(t) + (a.times[t] === undefined ? '–' : seconds(a.times[t])) + '</span>'; }).join('') + '</div>';
    },
  });

  window.KruDuels = { register: register, closest: closest, guess: guess, nextCard: nextCard, line: line, player: player, SHAPES: SHAPES };
})();

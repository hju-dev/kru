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
      id: def.id, name: def.name, short: def.short, rules: def.rules, start: def.start, after: def.after,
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

  // ---------- Three-in-a-Row: 2 teams play best of 3 on 3 x 3; more teams share one bigger board ----------
  var sizeFor = function (teams) { return teams <= 2 ? 3 : Math.min(7, teams + 1); };
  var cache = {};
  function lines(size) {
    if (cache[size]) return cache[size];
    var out = [], dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
    for (var r = 0; r < size; r++) for (var c = 0; c < size; c++) dirs.forEach(function (d) {
      var er = r + 2 * d[0], ec = c + 2 * d[1];
      if (er >= 0 && er < size && ec >= 0 && ec < size) out.push([r * size + c, (r + d[0]) * size + c + d[1], er * size + ec]);
    });
    return (cache[size] = out);
  }
  var MARK = [
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#FF6B6B" stroke-width="3.6" stroke-linecap="round"><path d="M5 5l14 14M19 5 5 19"/></svg>',
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#4CC9F0" stroke-width="3.6"><circle cx="12" cy="12" r="7.500"/></svg>',
  ];
  function line(board_) {
    var size = Math.round(Math.sqrt(board_.length));
    return lines(size).filter(function (l) { return board_[l[0]] !== null && board_[l[0]] === board_[l[1]] && board_[l[1]] === board_[l[2]]; })[0] || null;
  }
  function newRound(a) {
    var size = sizeFor(a.order.length);
    a.board = [];
    while (a.board.length < size * size) a.board.push(null);
    a.turn = a.order.length === 2 ? a.round % 2 : 0;
    a.ended = null;
  }
  register({
    id: 'three', name: 'Three-in-a-Row', short: '3-in-a-Row',
    rules: function (a) {
      return a.order.length === 2
        ? ['Take turns. Call a number to mark that square.', 'Get three in a row to win the round.', 'Best of 3 rounds. A draw: both teams win.']
        : ['Take turns around the teams. Call a number.', 'Your mark is your team number. Get three in a row.', 'First line wins. Board full: a draw, everyone wins.'];
    },
    start: function (a) { a.round = 0; a.wins = zeros(a.order.length); newRound(a); },
    act: function (a, action, value, ctx) {
      var many = a.order.length > 2;
      if (action === 'cell' && !a.ended) {
        var i = Number(value);
        if (a.board[i] !== null) return;
        a.board[i] = a.turn;
        var won = line(a.board), id = a.order[a.turn];
        if (won) { a.wins[a.turn]++; a.ended = { winner: a.turn, line: won }; ctx.say('good', 'THREE IN A ROW!', nick(a, id) + (many ? ' wins it!' : ' takes the round!'), id); }
        else if (a.board.indexOf(null) < 0) { a.ended = { winner: null, line: [] }; ctx.say('flat', 'Board full!', 'No line this time.'); }
        else a.turn = (a.turn + 1) % a.order.length;
        if (!a.ended) return;
        a.round++;
        if (many || a.wins[0] === 2 || a.wins[1] === 2 || a.round === 3) a.ended.last = true;
      } else if (action === 'next' && a.ended) {
        if (!a.ended.last) { newRound(a); return; }
        var best = Math.max.apply(null, a.wins);
        ctx.win(a.order.filter(function (_, k) { return a.wins[k] === best; })); // nobody ahead: every team level on wins
      }
    },
    play: function (a, req, ui) {
      var many = a.order.length > 2, size = Math.round(Math.sqrt(a.board.length));
      var cells = a.board.map(function (m, i) {
        var lit = a.ended && a.ended.line.indexOf(i) >= 0 ? ' lit' : '';
        var mark = m === null ? i + 1 : many ? ui.badge(a.order[m]) : MARK[m];
        return '<button type="button" class="km-cell' + lit + '" data-a="cell" data-v="' + i + '" aria-label="Square ' + (i + 1) + (m === null ? '' : ', taken') + '"' + (m !== null || a.ended ? ' disabled' : '') + '>' + mark + '</button>';
      }).join('');
      var side = many ? '' : '<div class="km-duel">' + a.order.map(function (id, k) { return '<div class="km-duelist' + (!a.ended && a.turn === k ? ' now' : '') + '">' + ui.badge(id) + '<span class="km-mark">' + MARK[k] + '</span><b>' + a.wins[k] + '</b></div>'; }).join('') + '</div>';
      if (a.ended) side += '<button type="button" class="btn gold km-go km-pulse" data-a="next">' + (a.ended.last ? 'Result ▶' : 'Next round ▶') + '</button>';
      else side += player(a, ui, a.turn) + '<p class="km-hint">Call a number.</p>';
      return { main: '<div class="km-grid3" style="--n:' + size + '">' + cells + '</div>', side: side };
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
  /** The next match: pairs come off `pool`, winners go to `won`, and when a round is used up they play again. A round
   *  that starts with an odd number of teams spins one through first (the very first one goes straight to the final). */
  function advance(a) {
    a.wins = [0, 0];
    a.pair = null;
    if (!a.pool.length) { a.pool = a.won; a.won = []; }
    if (a.pool.length === 1 && a.finalist) { a.pool.push(a.finalist); a.finalist = null; }
    if (!a.won.length && a.pool.length % 2) { a.phase = 'spin'; return; }
    a.pair = [a.pool.shift(), a.pool.shift()];
    a.final = !a.pool.length && !a.won.length && !a.finalist;
    a.phase = 'match';
  }
  /** Sets the knockout up (also for a game saved when it was two teams: its throws are kept). */
  function bracket(a) {
    if (a.phase) return;
    var kept = a.wins;
    a.pool = a.order.slice(); a.won = []; a.finalist = null; a.spun = false;
    advance(a);
    if (kept) a.wins = kept;
  }
  register({
    id: 'rps', name: 'Rock-Paper-Scissors', short: 'Rock-Paper',
    rules: function (a) {
      var n = a.order.length;
      return ['Play it by hand: rock, paper, scissors… GO!', 'First to 2 wins takes the match. Same hand: again.',
        n === 2 ? 'One match. The winner takes it all.' : n % 2 ? 'Knockout. One team spins straight to the final!' : 'Knockout: winners play each other in the final.'];
    },
    start: function (a) { a.ties = 0; a.phase = ''; a.wins = null; bracket(a); },
    act: function (a, action, value, ctx) {
      bracket(a);
      if (action === 'spin' && a.phase === 'spin') {
        a.wheel = a.pool.slice();
        var k = int(ctx.random, a.pool.length), id = a.pool.splice(k, 1)[0];
        var first = !a.spun;
        a.spun = true;
        if (first) a.finalist = id; else a.won.push(id);
        a.lucky = id;
        a.phase = 'spun';
        ctx.say('good', nick(a, id) + ' goes through!', first ? 'Straight to the final!' : 'Straight to the next round!', id);
      } else if (action === 'next' && a.phase === 'spun') {
        a.lucky = null; a.wheel = null;
        advance(a);
      } else if (action === 'tie' && a.phase === 'match') a.ties++;
      else if (action === 'won' && a.phase === 'match' && (value === '0' || value === '1')) {
        var w = Number(value), winner = a.pair[w];
        a.wins[w]++;
        if (a.wins[w] < 2) { ctx.say('good', nick(a, winner) + ' wins that throw!', a.wins[0] + ' – ' + a.wins[1], winner); return; }
        if (a.final) { ctx.win([winner]); return; }
        a.won.push(winner);
        a.phase = 'between';
        ctx.say('good', nick(a, winner) + ' wins the match!', 'On to the next round.', winner);
      } else if (action === 'next' && a.phase === 'between') advance(a);
    },
    play: function (a, req, ui) {
      bracket(a);
      if (a.phase === 'spin' || a.phase === 'spun') {
        var ids = a.wheel || a.pool;
        return {
          main: '<div class="km-stage"><div class="km-banner">' + (a.phase === 'spun' ? nick(a, a.lucky) + ' goes through!' : a.spun ? 'Who skips this round?' : 'Who goes straight to the final?') + '</div><div class="km-wheel">' + ids.map(function (id) {
            return '<div class="km-slice' + (id === a.lucky ? ' hit' : '') + '" data-spin="' + esc(id) + '" style="--c:' + ui.color(id) + '">' + ui.badge(id) + '<span class="km-nick">' + esc(ui.nick(id)) + '</span></div>';
          }).join('') + '</div></div>',
          side: a.phase === 'spin' ? '<button type="button" class="btn gold km-go km-pulse" data-a="spin">🎡 Spin!</button>' : '<button type="button" class="btn gold km-go km-pulse" data-a="next">Play ▶</button>',
          anim: ui.acted === 'spin' ? function (box) { return spinWheel(box, a.lucky); } : null,
        };
      }
      var pair = a.pair, label = a.order.length === 2 ? 'Best of 3' : a.final ? '🏆 THE FINAL' : 'Knockout match';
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
  /** The next card, never the same number as the one showing, so there is always a right answer. */
  function nextCard(card, random) { var n = 1 + int(random, 12); return n >= card ? n + 1 : n; }
  register({
    id: 'highlow', name: 'Higher or Lower', short: 'Higher/Lower',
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
      return {
        main: '<div class="km-cards">' + alive + '<div class="km-past">' + past + '</div><div class="km-card-big' + (ui.acted === 'call' ? ' turn' : '') + '" role="img" aria-label="Card ' + RANKS[card - 1] + '">' + RANKS[card - 1] + '</div><div class="km-calls">' +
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
  function grid(a, random) { a.odd = int(random, ODD_COUNT); a.shape = int(random, SHAPES.length); a.wrong = []; a.found = false; a.multi = false; a.sel = []; }
  function oddState(a) { if (!a.wins) { a.wins = zeros(a.order.length); a.round = 0; a.sel = a.sel || []; } }
  register({
    id: 'odd', name: 'Odd One Out', short: 'Odd One',
    rules: function (a) {
      return ['One shape is different. Find it!', a.order.length === 2 ? 'Call its number before the other team.' : 'Every team plays at once. Call its number first.',
        'Best of 3. First at the same time? Both score.'];
    },
    start: function (a, ctx) { a.wins = null; oddState(a); grid(a, ctx.random); },
    act: function (a, action, value, ctx) {
      oddState(a);
      var i = Number(value);
      var score = function (ids) {
        ids.forEach(function (id) { a.wins[a.order.indexOf(id)]++; });
        a.round++;
        var best = Math.max.apply(null, a.wins), lead = a.order.filter(function (_, k) { return a.wins[k] === best; });
        ctx.say('good', ids.length > 1 ? 'AT THE SAME TIME!' : nick(a, ids[0]) + ' was first!', ids.length > 1 ? 'They all score.' : 'That round is theirs.', ids.length > 1 ? null : ids[0]);
        if ((best >= 2 && lead.length === 1) || a.round >= 3) ctx.win(lead);
        else grid(a, ctx.random);
      };
      if (action === 'shape' && !a.found) {
        if (i === a.odd) { a.found = true; ctx.say('good', 'FOUND IT!', 'Number ' + (i + 1) + '. Who called it first?'); }
        else if (a.wrong.indexOf(i) < 0) { a.wrong.push(i); ctx.say('bad', 'Not that one!', 'Number ' + (i + 1) + ' is the same as the rest.'); }
      } else if (a.found && action === 'first') {
        var id = a.order[i];
        if (!id) return;
        if (!a.multi) { score([id]); return; }
        var at = a.sel.indexOf(id);
        if (at < 0) a.sel.push(id); else a.sel.splice(at, 1);
      } else if (a.found && action === 'same') { a.multi = !a.multi; a.sel = []; }
      else if (a.found && action === 'give' && a.sel.length) score(a.sel.slice());
    },
    play: function (a, req, ui) {
      oddState(a);
      var stars = function (id, k) { return '<i class="km-wins">' + '★'.repeat(a.wins[k] || 0) + '</i>'; };
      if (a.found) {
        return {
          main: '<div class="km-stage"><div class="km-banner">' + (a.multi ? 'Tap every team that was first' : 'Who called it first?') + '</div><div class="km-firsts' + (a.order.length > 4 ? ' many' : '') + '">' + a.order.map(function (id, k) {
            return '<button type="button" class="km-pickteam' + (a.sel.indexOf(id) >= 0 ? ' on' : '') + '" data-a="first" data-v="' + k + '" style="--c:' + ui.color(id) + '" aria-pressed="' + (a.sel.indexOf(id) >= 0) + '">' + ui.badge(id) + '<span class="km-nick">' + esc(ui.nick(id)) + '</span>' + stars(id, k) + '</button>';
          }).join('') + '</div></div>',
          side: '<button type="button" class="btn km-go" data-a="same" aria-pressed="' + !!a.multi + '">' + (a.multi ? 'Just one team' : 'Same time!') + '</button>' +
            (a.multi ? '<button type="button" class="btn gold km-go" data-a="give"' + (a.sel.length ? '' : ' disabled') + '>Done ✓</button>' : ''),
        };
      }
      var pair = SHAPES[a.shape], cells = '';
      for (var i = 0; i < ODD_COUNT; i++) {
        var cls = a.wrong.indexOf(i) >= 0 ? ' miss' : '';
        cells += '<button type="button" class="km-odd' + cls + '" data-a="shape" data-v="' + i + '" aria-label="Shape ' + (i + 1) + '"' + (cls ? ' disabled' : '') + '>' + shape(pair[i === a.odd ? 1 : 0]) + '<i>' + (i + 1) + '</i></button>';
      }
      return { main: '<div class="km-odds">' + cells + '</div>', side: '<div class="km-duel">' + board(a, ui, -1, stars) + '</div><p class="km-hint">Round ' + (a.round + 1) + ' of 3</p>' };
    },
  });

  window.KruDuels = { register: register, closest: closest, guess: guess, nextCard: nextCard, line: line, lines: lines, sizeFor: sizeFor, player: player, SHAPES: SHAPES };
})();

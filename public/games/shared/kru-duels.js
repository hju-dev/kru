/**
 * The Wildcard duels (Henry, Dec 2026): quick games with no English, one random student per team (kru-mini.js).
 * Every duel runs the same way: pick the students, play, then a result screen. KruDuels.register() does that part;
 * a duel only says how it starts, what a tap does, what it looks like, and calls ctx.win(teamIds) ([] = a draw).
 *
 * store.active = { order: [team ids], i, step: pick | play | result, who: { teamId: nick }, winners, ...the duel's own }
 * store.data.queue = the teams still waiting to be an opponent (no repeats until every team has been one).
 * Everything random is drawn inside a tap and saved with it, so a reload never draws it again.
 */
(function () {
  'use strict';
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function int(random, n) { return Math.floor(random() * n); }

  /** The team with the Wildcard against a random other team; every team is an opponent once before any repeats.
   *  No team in particular (a Wildcard after a round): the first one is drawn the same way. */
  function opponents(store, order, active, random) {
    if (order.length < 2) return null;
    if (!active) {
      var waiting = (store.data.queue || []).filter(function (id) { return order.indexOf(id) >= 0; });
      if (!waiting.length) waiting = order.slice();
      active = waiting[int(random, waiting.length)];
      store.data.queue = waiting.filter(function (id) { return id !== active; });
    }
    var others = order.filter(function (id) { return id !== active; });
    if (!others.length) return null;
    var queue = (store.data.queue || []).filter(function (id) { return order.indexOf(id) >= 0; });
    if (!queue.some(function (id) { return id !== active; })) queue = queue.concat(order.filter(function (id) { return queue.indexOf(id) < 0; }));
    var free = queue.filter(function (id) { return id !== active; });
    var other = free[int(random, free.length)];
    store.data.queue = queue.filter(function (id) { return id !== other; });
    return [active, other];
  }

  /** def = { id, name, short, players?: 'all', start(a, ctx), act(a, action, value, ctx, req), play(a, req, ui) -> { main, side }, after?(a, ui) } */
  function register(def) {
    function setup(req, random) {
      if (req.order.length < 2) return null;
      var order = def.players === 'all' ? req.order.slice() : opponents(req.store, req.order, req.activeTeamId, random);
      if (!order) return null;
      return { order: order, i: 0, step: 'pick', who: {}, winners: null };
    }
    function act(req, action, value, ctx) {
      var a = req.store.active;
      if (action === 'picked' && a.step === 'pick') {
        a.who[a.order[a.i]] = value || '';
        a.i++;
        if (a.i >= a.order.length) { a.step = 'play'; a.i = 0; def.start(a, ctx); }
      } else if (a.step === 'play') {
        def.act(a, action, value, {
          now: ctx.now, random: ctx.random,
          win: function (ids) {
            a.step = 'result';
            a.winners = ids;
            ids.forEach(function (id) { ctx.award(id, req.store.set.bonus, ''); });
          },
        }, req);
      }
    }
    function view(req, ui) {
      var a = req.store.active;
      var head = '<div class="km-title">' + esc(def.name) + '</div>';
      var who = function (id) { return a.who[id] ? '<span class="km-nick">' + esc(a.who[id]) + '</span>' : ''; };
      if (a.step === 'pick') {
        var next = a.order[a.i];
        return {
          main: '<div class="km-vs' + (a.order.length > 2 ? ' many' : '') + '"><div class="km-wild">Wildcard!</div><div class="km-players">' + a.order.map(function (id) {
            return '<div class="km-player' + (id === next ? ' now' : '') + '">' + ui.badge(id) + (who(id) || '<span class="km-nick wait">?</span>') + '</div>';
          }).join('') + '</div></div>',
          side: head + '<div class="km-turn">' + ui.badge(next) + '</div><button type="button" class="btn gold km-go" data-a="pick">Pick a student</button>',
        };
      }
      if (a.step === 'result') {
        var rows = a.winners.map(function (id) { return '<div class="km-score">' + ui.badge(id) + who(id) + '<b>+' + req.store.set.bonus + '</b></div>'; }).join('');
        return {
          over: true,
          main: '<div class="km-result">' + (def.after ? def.after(a, ui) : '') + '<div class="km-big">' + (a.winners.length ? 'Duel winner!' : 'A draw') + '</div><div class="km-scores">' + (rows || '<div class="km-none">No bonus points.</div>') + '</div></div>',
          side: head + '<button type="button" class="btn gold km-go" data-a="done">Back to the game ▶</button>',
        };
      }
      var v = def.play(a, req, ui);
      return { main: v.main, side: head + v.side };
    }
    KruMini.register({ id: def.id, name: def.name, short: def.short, setup: setup, act: act, view: view });
  }
  /** The team whose go it is, with its student, for the side column. */
  function player(a, ui, k) { var id = a.order[k]; return '<div class="km-turn">' + ui.badge(id) + '</div>' + (a.who[id] ? '<div class="km-who">' + esc(a.who[id]) + '</div>' : ''); }

  // ---------- Three-in-a-Row: best of 3, the first move alternates; an even match pays nobody ----------
  var LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  var MARK = [
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#FF6B6B" stroke-width="3.6" stroke-linecap="round"><path d="M5 5l14 14M19 5 5 19"/></svg>',
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#4CC9F0" stroke-width="3.6"><circle cx="12" cy="12" r="7.500"/></svg>',
  ];
  function line(board) { return LINES.filter(function (l) { return board[l[0]] !== null && board[l[0]] === board[l[1]] && board[l[1]] === board[l[2]]; })[0] || null; }
  function newRound(a) { a.board = [null, null, null, null, null, null, null, null, null]; a.turn = a.round % 2; a.ended = null; }
  register({
    id: 'three', name: 'Three-in-a-Row', short: '3-in-a-Row',
    start: function (a) { a.round = 0; a.wins = [0, 0]; newRound(a); },
    act: function (a, action, value, ctx) {
      if (action === 'cell' && !a.ended) {
        var i = Number(value);
        if (a.board[i] !== null) return;
        a.board[i] = a.turn;
        var won = line(a.board);
        if (won) { a.wins[a.turn]++; a.ended = { winner: a.turn, line: won }; } else if (a.board.indexOf(null) < 0) a.ended = { winner: null, line: [] };
        else a.turn = 1 - a.turn;
        if (!a.ended) return;
        a.round++;
        if (a.wins[0] === 2 || a.wins[1] === 2 || a.round === 3) a.ended.last = true;
      } else if (action === 'next' && a.ended) {
        if (!a.ended.last) newRound(a);
        else ctx.win(a.wins[0] === a.wins[1] ? [] : [a.order[a.wins[0] > a.wins[1] ? 0 : 1]]);
      }
    },
    play: function (a, req, ui) {
      var cells = a.board.map(function (m, i) {
        var lit = a.ended && a.ended.line.indexOf(i) >= 0 ? ' lit' : '';
        return '<button type="button" class="km-cell' + lit + '" data-a="cell" data-v="' + i + '" aria-label="Square ' + (i + 1) + (m === null ? '' : m ? ', O' : ', X') + '"' + (m !== null || a.ended ? ' disabled' : '') + '>' + (m === null ? i + 1 : MARK[m]) + '</button>';
      }).join('');
      var side = '<div class="km-duel">' + a.order.map(function (id, k) { return '<div class="km-duelist' + (!a.ended && a.turn === k ? ' now' : '') + '">' + ui.badge(id) + '<span class="km-mark">' + MARK[k] + '</span><b>' + a.wins[k] + '</b></div>'; }).join('') + '</div>';
      if (a.ended) side += '<p class="km-hint">' + (a.ended.winner === null ? 'No line.' : 'Three in a row!') + '</p><button type="button" class="btn gold km-go" data-a="next">' + (a.ended.last ? 'Result ▶' : 'Next round ▶') + '</button>';
      else side += '<div class="km-who">' + esc(a.who[a.order[a.turn]] || '') + '</div><p class="km-hint">Call a number.</p>';
      return { main: '<div class="km-grid3">' + cells + '</div>', side: side };
    },
  });

  // ---------- Lucky Draw: every team calls a number from 1 to 100; the closest to the drawn number wins ----------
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
  register({
    id: 'lucky', name: 'Lucky Draw', players: 'all',
    start: function (a) { a.nums = {}; a.typed = ''; a.target = 0; },
    act: function (a, action, value, ctx) {
      var id = a.order[a.i];
      if (action === 'key' && id) {
        if (value === 'del') a.typed = a.typed.slice(0, -1);
        else if (Number(a.typed + value) >= 1 && Number(a.typed + value) <= 100) a.typed += value;
      } else if (action === 'ok' && id) {
        var n = guess(a.typed, a.nums);
        if (!n) return;
        a.nums[id] = n; a.typed = ''; a.i++;
      } else if (action === 'draw' && !id) {
        a.target = 1 + int(ctx.random, 100);
        ctx.win(closest(a.nums, a.target));
      }
    },
    play: function (a, req, ui) {
      var id = a.order[a.i];
      var list = '<div class="km-nums">' + a.order.map(function (t, k) {
        return '<div class="km-num' + (k === a.i ? ' now' : '') + '">' + ui.badge(t) + '<span class="km-nick">' + esc(a.who[t] || '') + '</span><b>' + (a.nums[t] || (k === a.i ? esc(a.typed || '_') : '')) + '</b></div>';
      }).join('') + '</div>';
      if (!id) return { main: list, side: '<p class="km-hint">All numbers are in.</p><button type="button" class="btn gold km-go" data-a="draw">Draw! 1 to 100</button>' };
      var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'].map(function (k) {
        if (k === 'ok') return '<button type="button" class="btn gold" data-a="ok"' + (guess(a.typed, a.nums) ? '' : ' disabled') + '>OK</button>';
        return '<button type="button" class="btn" data-a="key" data-v="' + k + '"' + (k === 'del' ? ' aria-label="Delete">⌫' : '>' + k) + '</button>';
      }).join('');
      var taken = Number(a.typed) && !guess(a.typed, a.nums);
      return { main: '<div class="km-lucky">' + list + '<div class="km-pad">' + keys + '</div></div>', side: player(a, ui, a.i) + '<p class="km-hint">' + (taken ? 'Taken. Choose another.' : 'Call a number, 1 to 100.') + '</p>' };
    },
    after: function (a, ui) {
      return '<div class="km-draw" aria-label="The number is ' + a.target + '">' + a.target + '</div><div class="km-called">' + a.order.map(function (t) { return '<span>' + ui.badge(t) + a.nums[t] + '</span>'; }).join('') + '</div>';
    },
  });

  // ---------- Rock-Paper-Scissors: played by hand, best of 3; Henry taps who won ----------
  register({
    id: 'rps', name: 'Rock-Paper-Scissors', short: 'Rock-Paper',
    start: function (a) { a.wins = [0, 0]; a.ties = 0; },
    act: function (a, action, value, ctx) {
      if (action === 'tie') a.ties++;
      else if (action === 'won' && (value === '0' || value === '1')) {
        a.wins[Number(value)]++;
        if (a.wins[Number(value)] === 2) ctx.win([a.order[Number(value)]]);
      }
    },
    play: function (a, req, ui) {
      var cards = a.order.map(function (id, k) {
        return '<button type="button" class="km-hand" data-a="won" data-v="' + k + '" aria-label="' + esc(a.who[id] || 'This team') + ' won this throw">' + ui.badge(id) + '<span class="km-nick">' + esc(a.who[id] || '') + '</span><b>' + a.wins[k] + '</b><small>Tap if they won</small></button>';
      }).join('<span class="km-v">vs</span>');
      return { main: '<div class="km-hands">' + cards + '</div>', side: '<p class="km-hint">Rock, paper, scissors… GO! First to 2 wins.</p><button type="button" class="btn km-go" data-a="tie">Same: again</button>' };
    },
  });

  // ---------- Higher or Lower: take turns calling the next card; the first miss loses ----------
  var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  /** The next card, never the same number as the one showing, so there is always a right answer. */
  function nextCard(card, random) { var n = 1 + int(random, 12); return n >= card ? n + 1 : n; }
  register({
    id: 'highlow', name: 'Higher or Lower', short: 'Higher/Lower',
    start: function (a, ctx) { a.turn = 0; a.cards = [1 + int(ctx.random, 13)]; },
    act: function (a, action, value, ctx) {
      if (action !== 'call' || (value !== 'high' && value !== 'low')) return;
      var card = a.cards[a.cards.length - 1], next = nextCard(card, ctx.random);
      a.cards.push(next);
      if ((value === 'high') === (next > card)) a.turn = 1 - a.turn;
      else ctx.win([a.order[1 - a.turn]]);
    },
    play: function (a, req, ui) {
      var card = a.cards[a.cards.length - 1];
      var past = a.cards.slice(-5, -1).map(function (c) { return '<span class="km-mini-card">' + RANKS[c - 1] + '</span>'; }).join('');
      return {
        main: '<div class="km-cards"><div class="km-past">' + past + '</div><div class="km-card-big' + (ui.acted === 'call' ? ' turn' : '') + '" role="img" aria-label="Card ' + RANKS[card - 1] + '">' + RANKS[card - 1] + '</div><div class="km-calls">' +
          '<button type="button" class="btn" data-a="call" data-v="high"' + (card === 13 ? ' disabled' : '') + '>Higher ▲</button><button type="button" class="btn" data-a="call" data-v="low"' + (card === 1 ? ' disabled' : '') + '>Lower ▼</button></div></div>',
        side: player(a, ui, a.turn) + '<p class="km-hint">A is low, K is high. A miss loses.</p>',
      };
    },
    after: function (a) {
      return '<div class="km-reveal">' + a.cards.slice(-2).map(function (c) { return '<span class="km-end-card">' + RANKS[c - 1] + '</span>'; }).join('<span aria-hidden="true">▶</span>') + '</div>';
    },
  });

  // ---------- Odd One Out: first to call the number of the different shape ----------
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
  register({
    id: 'odd', name: 'Odd One Out', short: 'Odd One',
    start: function (a, ctx) { a.odd = int(ctx.random, ODD_COUNT); a.shape = int(ctx.random, SHAPES.length); a.wrong = []; a.found = false; },
    act: function (a, action, value, ctx) {
      var i = Number(value);
      if (action === 'shape' && !a.found) {
        if (i === a.odd) a.found = true;
        else if (a.wrong.indexOf(i) < 0) a.wrong.push(i);
      } else if (action === 'first' && a.found && (i === 0 || i === 1)) ctx.win([a.order[i]]);
    },
    play: function (a, req, ui) {
      var pair = SHAPES[a.shape], cells = '';
      for (var i = 0; i < ODD_COUNT; i++) {
        var cls = a.found && i === a.odd ? ' lit' : a.wrong.indexOf(i) >= 0 ? ' miss' : '';
        cells += '<button type="button" class="km-odd' + cls + '" data-a="shape" data-v="' + i + '" aria-label="Shape ' + (i + 1) + '"' + (a.found || cls ? ' disabled' : '') + '>' + shape(pair[i === a.odd ? 1 : 0]) + '<i>' + (i + 1) + '</i></button>';
      }
      var side = a.found
        ? '<p class="km-hint">Who called it first?</p>' + a.order.map(function (id, k) { return '<button type="button" class="btn km-go km-pickteam" data-a="first" data-v="' + k + '">' + ui.badge(id) + esc(a.who[id] || '') + '</button>'; }).join('')
        : a.order.map(function (id) { return '<div class="km-duelist">' + ui.badge(id) + '<span class="km-nick">' + esc(a.who[id] || '') + '</span></div>'; }).join('') + '<p class="km-hint">Call the number of the different one.</p>';
      return { main: '<div class="km-odds">' + cells + '</div>', side: side };
    },
  });

  window.KruDuels = { register: register, opponents: opponents, closest: closest, guess: guess, nextCard: nextCard, line: line, player: player, SHAPES: SHAPES };
})();

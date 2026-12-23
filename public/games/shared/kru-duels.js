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
      id: def.id, name: def.name, short: def.short, goLabel: def.goLabel, rules: def.rules, start: def.start, after: def.after, practice: def.practice, resume: def.resume,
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
  /** The card scale, K at the top and A at the bottom; `card` (1-13) marks where the game is, 0 marks nothing. */
  function ladderHtml(card, req) {
    return '<ol class="km-ladder" aria-label="Card order: A is the lowest, K is the highest">' + RANKS.map(function (r, k) {
      return '<li' + (k === card - 1 ? ' class="here" aria-current="true"' : '') + '><b>' + r + '</b>' + (k === card - 1 ? (req.skin === 'xmas' ? GIFT : ARROW) : '') + '</li>';
    }).reverse().join('') + '</ol>';
  }
  function lucky(a) { a.i = a.i || 0; }
  register({
    id: 'lucky', name: 'Lucky Draw',
    rules: function (a) {
      return ['Each team calls a number from 1 to 100.', 'One draw: the closest number wins.', 'Two teams just as close: they both win!'];
    },
    start: function (a) { a.nums = {}; a.typed = ''; a.target = 0; a.i = 0; lucky(a); },
    act: function (a, action, value, ctx) {
      lucky(a);
      var id = a.order[a.i];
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
        if (near.length > 1) ctx.say('good', 'SAME DISTANCE!', 'The number is ' + a.target + '. They all win!');
        ctx.win(near);
      }
    },
    play: function (a, req, ui) {
      var id = a.order[a.i];
      var list = '<div class="km-nums' + (a.order.length > 5 ? ' many' : '') + '">' + a.order.map(function (t, k) {
        return '<div class="km-num' + (k === a.i ? ' now' : '') + '" style="--c:' + ui.color(t) + '">' + ui.badge(t) + ui.mascot(t) + '<span class="km-nick">' + esc(ui.nick(t)) + '</span><b>' + (a.nums[t] || (k === a.i ? esc(a.typed || '_') : '')) + '</b></div>';
      }).join('') + '</div>';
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

  // ---------- Rock-Paper-Scissors: a knockout for every team. One tap draws the whole bracket (Henry, Dec 23) ----------
  // a.order is already shuffled, so the bracket is built from it: match 1, match 2... An odd team goes straight to the
  // final. A slot is a team id, or { w: n } = the winner of match n.
  function buildBracket(order) {
    var pool = order.slice(), bye = pool.length > 2 && pool.length % 2 ? pool.pop() : null, matches = [], round = 0;
    function match(x, y) { matches.push({ s: [x, y], round: round, winner: null }); return { w: matches.length - 1 }; }
    while (pool.length > 1) {
      var next = [], i = 0;
      for (; i + 1 < pool.length; i += 2) next.push(match(pool[i], pool[i + 1]));
      if (i < pool.length) next.push(pool[i]);
      pool = next; round++;
    }
    if (bye !== null) match(pool[0], bye);
    return { matches: matches, bye: bye };
  }
  function slotTeam(a, slot) { return typeof slot === 'string' ? slot : a.matches[slot.w].winner; }
  /** Sets the knockout up. A two-team game saved before the bracket keeps its throws. */
  function bracket(a) {
    if (a.matches) return;
    var b = buildBracket(a.order), two = a.order.length === 2;
    a.matches = b.matches; a.bye = b.bye; a.m = 0;
    a.phase = two ? 'match' : 'bracket';
    a.wins = two && a.wins ? a.wins : [0, 0];
  }
  function pairOf(a) { return a.matches[a.m].s.map(function (s) { return slotTeam(a, s); }); }
  function bracketHtml(a, ui) {
    var rounds = [], n = 0, last = a.matches.length - 1;
    a.matches.forEach(function (m, i) { (rounds[m.round] = rounds[m.round] || []).push(i); });
    function slot(m, s) {
      var id = slotTeam(a, s), delay = ' style="--i:' + (n++) + (id ? ';--c:' + ui.color(id) : '') + '"';
      if (!id) return '<div class="km-br-slot open"' + delay + '>Winner ' + (s.w + 1) + '</div>';
      return '<div class="km-br-slot' + (m.winner ? (m.winner === id ? ' won' : ' lost') : '') + '"' + delay + '>' + ui.badge(id) + ui.mascot(id) + '<span class="km-nick">' + esc(ui.nick(id)) + '</span></div>';
    }
    return '<div class="km-bracket' + (a.order.length > 5 ? ' many' : '') + (ui.acted === 'go' ? ' deal' : '') + '">' + rounds.map(function (list, r) {
      return '<div class="km-br-col' + (list.length > 3 ? ' wide' : '') + '">' + list.map(function (i) {
        var m = a.matches[i];
        return '<div class="km-br-match' + (i === a.m ? ' now' : '') + '"><div class="km-br-label">' + (i === last ? '\uD83C\uDFC6 Final' : 'Match ' + (i + 1)) + '</div>' + slot(m, m.s[0]) + slot(m, m.s[1]) + '</div>';
      }).join('') + '</div>';
    }).join('') + '</div>';
  }
  register({
    id: 'rps', name: 'Rock-Paper-Scissors', short: 'Rock-Paper',
    goLabel: function (a) { return a.order.length > 2 ? '\uD83C\uDFB2 Draw the bracket' : ''; },
    rules: function (a) {
      var n = a.order.length;
      return ['Play it by hand: rock, paper, scissors… GO!', 'First to 2 wins takes the match. Same hand: again.',
        n === 2 ? 'One match. The winner takes it all.' : n % 2 ? 'Knockout. One team goes straight to the final!' : 'Knockout: winners play each other in the final.'];
    },
    start: function (a) { a.ties = 0; a.matches = null; a.wins = null; bracket(a); },
    act: function (a, action, value, ctx) {
      bracket(a);
      if (action === 'next' && a.phase === 'bracket') { a.phase = 'match'; a.wins = [0, 0]; }
      else if (action === 'tie' && a.phase === 'match') a.ties++;
      else if (action === 'won' && a.phase === 'match' && (value === '0' || value === '1')) {
        var w = Number(value), winner = pairOf(a)[w];
        a.wins[w]++;
        if (a.wins[w] < 2) { ctx.say('good', nick(a, winner) + ' wins that throw!', a.wins[0] + ' – ' + a.wins[1], winner); return; }
        a.matches[a.m].winner = winner;
        if (a.m === a.matches.length - 1) { ctx.win([winner]); return; }
        a.m++;
        a.phase = 'bracket';
        ctx.say('good', nick(a, winner) + ' wins the match!', 'On to the next match.', winner);
      }
    },
    play: function (a, req, ui) {
      bracket(a);
      var final = a.m === a.matches.length - 1;
      if (a.phase === 'bracket') {
        return {
          main: bracketHtml(a, ui),
          side: '<p class="km-hint">' + (a.bye && a.m === 0 ? esc(nick(a, a.bye)) + ' goes straight to the final!' : 'Here is the draw.') + '</p>' +
            '<button type="button" class="btn gold km-go km-pulse" data-a="next">' + (final ? 'Play the final ▶' : 'Play match ' + (a.m + 1) + ' ▶') + '</button>',
        };
      }
      var label = a.order.length === 2 ? 'Best of 3' : (final ? '\uD83C\uDFC6 THE FINAL' : 'Match ' + (a.m + 1)) + ' · Best of 3';
      var cards = pairOf(a).map(function (id, k) {
        return '<button type="button" class="km-hand" data-a="won" data-v="' + k + '" style="--c:' + ui.color(id) + '" aria-label="' + esc(ui.nick(id)) + ' won this throw">' +
          ui.badge(id) + ui.mascot(id) + '<span class="km-nick">' + esc(ui.nick(id)) + '</span><b>' + a.wins[k] + '</b><small>Tap if they won</small></button>';
      }).join('<span class="km-v">VS</span>');
      return {
        main: '<div class="km-stage"><div class="km-banner">' + label + '</div><div class="km-hands">' + cards + '</div></div>',
        side: '<p class="km-hint">Rock, paper, scissors… GO!</p><button type="button" class="btn km-go" data-a="tie">Same: again</button>',
      };
    },
  });

  // ---------- Higher or Lower: take turns calling the next card; a miss knocks a team out ----------
  var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var GIFT = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="10" width="18" height="11" rx="2" fill="#e63946"/><rect x="2" y="7" width="20" height="5" rx="1.500" fill="#ff6b6b"/><path d="M12 7v14" stroke="#ffd23f" stroke-width="3"/><path d="M12 7C9 1 3 4 8 7zM12 7c3-6 9-3 4 0z" fill="#ffd23f"/></svg>';
  var ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l12-8v16z" fill="currentColor"/></svg>';
  /** The next card, never the same number as the one showing, so there is always a right answer. */
  function nextCard(card, random) { var n = 1 + int(random, 12); return n >= card ? n + 1 : n; }
  register({
    id: 'highlow', name: 'Higher or Lower', short: 'Higher/Lower', practice: true,
    /** The A to K scale on the left of the How to play screen. */
    rulesAside: function (a, req) { return ladderHtml(0, req); },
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
      var ladder = ladderHtml(card, req);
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
          main: '<div class="km-stage"><div class="km-banner">' + (a.tie ? 'Tiebreaker!' : 'Player ' + (a.i + 1) + ' of ' + a.queue.length) + '</div><div class="km-turncard" style="--c:' + ui.color(id) + '">' + ui.badge(id) + '<div class="km-face">' + ui.mascot(id) + '<span class="km-nick">' + esc(ui.nick(id)) + '</span></div>' +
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
        side: a.phase === 'run' ? '<div class="km-turn">' + ui.badge(id) + ui.mascot(id) + '</div><div class="km-who" style="--c:' + ui.color(id) + '">' + esc(ui.nick(id)) + '</div>' + clock : clock + '<p class="km-hint">Find the different one.</p>',
      };
    },
    after: function (a, ui) {
      return '<div class="km-called">' + ranking(a).map(function (t) { return '<span>' + ui.badge(t) + (a.times[t] === undefined ? '–' : seconds(a.times[t])) + '</span>'; }).join('') + '</div>';
    },
  });

  // ---------- Quick Draw and Stop the Clock: one student at a time on the phone, the best time wins (Henry, Dec 21) ----------
  // Both use Odd One Out's flow: "You're up" -> the student plays -> "Done" -> next student -> results. A tie replays among the tied teams.
  function ms(t) { return t === null ? 'no time' : (t / 1000).toFixed(2) + ' s'; }
  /** Best (lowest) first; a miss after every time; teams still to play last. */
  function rankTimes(a) {
    var rank = function (id) { var t = a.times[id]; return t === undefined ? 1e9 : t === null ? 1e8 : t; };
    return a.order.slice().sort(function (x, y) { return rank(x) - rank(y); });
  }
  function timeBoard(a, ui, show) {
    return '<div class="km-board">' + rankTimes(a).map(function (id) {
      var t = a.times[id];
      return '<div class="km-rank' + (id === a.queue[a.i] ? ' now' : '') + '" style="--c:' + ui.color(id) + '">' + ui.badge(id) + '<span class="km-nick">' + esc(ui.nick(id)) + '</span><b>' + (t === undefined ? '–' : show(id, t)) + '</b></div>';
    }).join('') + '</div>';
  }
  function timeStart(a) {
    a.queue = a.practice ? [a.order[0]] : a.order.slice(); a.i = 0; a.times = {}; a.stops = {}; a.tie = 0; a.t0 = 0; a.delay = 0; a.phase = 'ready';
  }
  /** After the last student: the lowest time wins; a tie replays among the tied teams; nobody with a time = no winner. */
  function timeResults(a, ctx) {
    if (a.practice) { ctx.win([]); return; }
    var found = a.queue.filter(function (t) { return a.times[t] !== null; });
    if (!found.length) { ctx.win(a.tie ? a.queue : []); return; }
    var best = Math.min.apply(null, found.map(function (t) { return a.times[t]; }));
    var top = found.filter(function (t) { return a.times[t] === best; });
    if (top.length === 1) { ctx.win(top); return; }
    a.queue = top; a.i = 0; a.tie++;
    top.forEach(function (t) { delete a.times[t]; delete a.stops[t]; });
    a.phase = 'ready';
    ctx.say('good', 'A TIE!', 'Tiebreaker round.');
  }
  /** The "You're up" and "Done" cards, the same for both games. doneText(id, t) says what the student just did. */
  function turnCard(a, ui, doneText, board) {
    var id = a.queue[a.i], ready = a.phase === 'ready', t = a.times[id], last = a.i + 1 >= a.queue.length;
    return {
      main: '<div class="km-stage"><div class="km-banner">' + (a.practice ? 'Practice' : a.tie ? 'Tiebreaker!' : 'Player ' + (a.i + 1) + ' of ' + a.queue.length) + '</div><div class="km-turncard" style="--c:' + ui.color(id) + '">' + ui.badge(id) + '<div class="km-face">' + ui.mascot(id) + '<span class="km-nick">' + esc(ui.nick(id)) + '</span></div>' +
        (ready ? '<span class="km-none">You’re up! Take the phone.</span><button type="button" class="btn gold km-go km-pulse" data-a="run">Start ▶</button>'
          : '<span class="km-none">' + doneText(id, t) + '</span><button type="button" class="btn gold km-go km-pulse" data-a="next">' + (last ? 'Results ▶' : 'Next player ▶') + '</button>') +
        '</div></div>',
      side: board,
    };
  }
  /** The student's moment of tapping: before it begins nothing is on screen but the phase. */
  function timeAfter(show) {
    return function (a, ui) {
      return '<div class="km-called">' + rankTimes(a).map(function (t) { return '<span>' + ui.badge(t) + (a.times[t] === undefined ? '–' : show(t, a.times[t])) + '</span>'; }).join('') + '</div>';
    };
  }

  var QD_MIN = 2000, QD_SPREAD = 4001; // the wait before GO: 2 to 6 seconds
  var showQuick = function (id, t) { return t === null ? 'too early' : ms(t); };
  register({
    id: 'quick', name: 'Quick Draw', short: 'Quick Draw', practice: true,
    rules: function () { return ['One student at a time. Wait for it to turn green.', 'Then tap as fast as you can!', 'Too early? No time. The fastest wins.']; },
    start: function (a) { timeStart(a); },
    /** Closed while a student was waiting: that student starts again. */
    resume: function (a) { if (a.phase === 'wait') a.phase = 'ready'; },
    act: function (a, action, value, ctx) {
      var id = a.queue[a.i];
      if (action === 'run' && a.phase === 'ready') { a.delay = QD_MIN + int(ctx.random, QD_SPREAD); a.t0 = ctx.now; a.phase = 'wait'; }
      else if (action === 'tap' && a.phase === 'wait') {
        var since = ctx.now - a.t0;
        a.times[id] = since < a.delay ? null : Math.max(1, Math.round(since - a.delay));
        a.phase = 'done';
      } else if (action === 'next' && a.phase === 'done') {
        if (++a.i < a.queue.length) { a.phase = 'ready'; return; }
        timeResults(a, ctx);
      }
    },
    play: function (a, req, ui) {
      var id = a.queue[a.i];
      if (a.phase !== 'wait') return turnCard(a, ui, function (who, t) { return t === null ? 'Too early! No time.' : 'Your time: <b class="km-time">' + ms(t) + '</b>'; }, timeBoard(a, ui, showQuick));
      var left = Math.max(0, a.delay - (Date.now() - a.t0)); // the colour flips by CSS at the right moment, so no timer is needed
      return {
        main: '<button type="button" class="km-react" data-a="tap" style="--d:' + left + 'ms" aria-label="Tap when it turns green"><span class="w">Wait…</span><span class="g">TAP!</span></button>',
        side: '<div class="km-turn">' + ui.badge(id) + ui.mascot(id) + '</div><div class="km-who" style="--c:' + ui.color(id) + '">' + esc(ui.nick(id)) + '</div><p class="km-hint">Tap when it turns green.</p>',
      };
    },
    after: timeAfter(showQuick),
  });

  var CLOCK_TARGET = 5000;
  var showClock = function (id, t) { return '±' + (t / 1000).toFixed(2) + ' s'; };
  register({
    id: 'clock', name: 'Stop the Clock', short: 'Stop Clock', practice: true,
    rules: function () { return ['One student at a time. There are no numbers!', 'Tap once when you think 5 seconds have passed.', 'The closest to 5 seconds wins.']; },
    start: function (a) { timeStart(a); },
    resume: function (a) { if (a.phase === 'run') a.phase = 'ready'; },
    act: function (a, action, value, ctx) {
      var id = a.queue[a.i];
      if (action === 'run' && a.phase === 'ready') { a.t0 = ctx.now; a.phase = 'run'; }
      else if (action === 'stop' && a.phase === 'run') {
        var took = ctx.now - a.t0;
        a.stops[id] = Math.round(took / 10) * 10;
        a.times[id] = Math.round(Math.abs(took - CLOCK_TARGET) / 10) * 10;
        a.phase = 'done';
      } else if (action === 'next' && a.phase === 'done') {
        if (++a.i < a.queue.length) { a.phase = 'ready'; return; }
        timeResults(a, ctx);
      }
    },
    play: function (a, req, ui) {
      var id = a.queue[a.i];
      if (a.phase !== 'run') return turnCard(a, ui, function (who, t) { return 'You stopped at <b class="km-time">' + ms(a.stops[who]) + '</b>' + (t === 0 ? ' Perfect!' : ''); }, timeBoard(a, ui, showClock));
      return {
        main: '<button type="button" class="km-react km-ringbtn" data-a="stop" aria-label="Stop"><span class="km-ring" aria-hidden="true"></span><span class="km-stop">STOP</span></button>',
        side: '<div class="km-turn">' + ui.badge(id) + ui.mascot(id) + '</div><div class="km-who" style="--c:' + ui.color(id) + '">' + esc(ui.nick(id)) + '</div><p class="km-hint">Tap at 5 seconds. Count in your head!</p>',
      };
    },
    after: timeAfter(function (id, t) { return '±' + (t / 1000).toFixed(2) + ' s'; }),
  });


  window.KruDuels = { register: register, buildBracket: buildBracket, closest: closest, guess: guess, nextCard: nextCard, player: player, SHAPES: SHAPES };
})();

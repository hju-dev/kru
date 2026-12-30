/* Relic Raiders: the chest rules, with no screen code (tested in tests/relicRaiders.test.ts).
 *
 * Teams sit in a circle and are numbered 0 to n-1 in that order. Each team owns one relic of 5 tiles, but its chest
 * holds only 3 of them: one of its own tiles is in the chest of the team before it (i - 1) and one in the chest of the
 * team before that (i - 2). Seen from a chest: 3 own tiles, 1 of team i+1 and 1 of team i+2. So no team can finish its
 * relic from its own chest. Which two numbers a team gives away changes every game.
 *
 * Each chest also holds a 3-coin card and 2 power-ups. The order in a chest is fixed when it is dealt, so undoing a
 * draw and drawing again gives the same item (nobody can reroll). Nothing here changes the list it is given. */
(function () {
  'use strict';

  var RELICS = [
    { id: 'sun', name: 'Sun', color: '#ffb703', symbol: 'sun' },
    { id: 'serpent', name: 'Serpent', color: '#3ecf6e', symbol: 'serpent' },
    { id: 'moon', name: 'Moon', color: '#8ab4ff', symbol: 'moon' },
    { id: 'eagle', name: 'Eagle', color: '#ff6b5e', symbol: 'eagle' },
    { id: 'star', name: 'Star', color: '#c58bff', symbol: 'star' },
  ];
  var POWERS = ['shield', 'compass', 'hourglass', 'whip'];
  var TILES = [1, 2, 3, 4, 5];
  var MIN_TEAMS = 3, MAX_TEAMS = 5, COIN_CARD = 3;

  /** A small seeded random number generator (mulberry32), so tests get the same chests every time. */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(list, random) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(random() * (i + 1)), x = a[i];
      a[i] = a[j];
      a[j] = x;
    }
    return a;
  }

  /** The chests of a new game: one list of items per team, the next item to come out first.
   *  Items: { type: 'tile', relic, n } (relic = the owner's index) | { type: 'coins', n: 3 } | { type: 'power', kind } */
  function deal(teams, random) {
    if (!(teams >= MIN_TEAMS && teams <= MAX_TEAMS && teams === Math.floor(teams))) {
      throw new Error('Relic Raiders needs 3, 4 or 5 teams');
    }
    random = random || Math.random;
    // a balanced power-up deck: no kind appears more than once more often than another
    var kinds = shuffle(POWERS, random), deck = [];
    for (var p = 0; p < teams * 2; p++) deck.push(kinds[p % kinds.length]);
    deck = shuffle(deck, random);

    var chests = [];
    for (var c = 0; c < teams; c++) {
      chests.push([{ type: 'coins', n: COIN_CARD }, { type: 'power', kind: deck[c * 2] }, { type: 'power', kind: deck[c * 2 + 1] }]);
    }
    for (var owner = 0; owner < teams; owner++) {
      var numbers = shuffle(TILES, random);
      for (var k = 0; k < numbers.length; k++) {
        var back = k === 3 ? 1 : k === 4 ? 2 : 0; // the 4th and 5th go one and two places back round the circle
        chests[(owner - back + teams) % teams].push({ type: 'tile', relic: owner, n: numbers[k] });
      }
    }
    return chests.map(function (chest) { return shuffle(chest, random); });
  }

  /** Open a team's chest once: -> { item, chests }. item is null when that chest is empty. */
  function draw(chests, team) {
    var chest = chests[team];
    if (!chest) throw new Error('No such team: ' + team);
    if (!chest.length) return { item: null, chests: chests };
    var next = chests.slice();
    next[team] = chest.slice(1);
    return { item: chest[0], chests: next };
  }

  // ---------- the Dig rounds (phase 2) ----------
  // Phases: dig1 -> market1 -> dig2 -> lastdig -> market2 -> build -> end. Steps inside a dig: ask -> (steal) -> open -> shown.
  // Every function returns a new game and leaves the given one alone, so undo is just the earlier game.
  var TURNS = 3, MIN_TURNS = 1, MAX_TURNS = 4, START_COINS = 5, HISTORY = 12;

  function newGame(teams, seed) {
    return {
      v: 1, teams: teams, turnsPer: TURNS, phase: 'dig1', turn: 0, step: 'ask', opener: null, item: null, whipped: false,
      chests: deal(teams, rng(seed)), bags: Array.from({ length: teams }, function () { return []; }), history: [],
    };
  }
  function copy(g, changes) {
    var n = {};
    Object.keys(g).forEach(function (k) { n[k] = g[k]; });
    Object.keys(changes).forEach(function (k) { n[k] = changes[k]; });
    return n;
  }
  function digging(g) { return g.phase === 'dig1' || g.phase === 'dig2'; }
  /** The team whose turn it is (team order = the order they sit in). */
  function asker(g) { return g.turn % g.teams; }
  /** Who answers this turn: the asker, or the team that bought the asker's Turn Token. */
  function owner(g) { var t = g.tokens && g.tokens[asker(g)]; return typeof t === 'number' ? t : asker(g); }
  /** The team that answers now: this turn's team, or the team stealing. */
  function answering(g) { return g.step === 'steal' ? g.opener : owner(g); }
  function remember(g, next) {
    var before = copy(g, { history: [] });
    return copy(next, { history: g.history.concat([before]).slice(-HISTORY) });
  }
  function undo(g) {
    if (!g.history.length) return null;
    var last = g.history[g.history.length - 1];
    // the settings are not part of the move being undone
    var keep = { turnsPer: g.turnsPer, history: g.history.slice(0, -1) };
    if (last.phase === g.phase && marketing(g)) keep.left = g.left; // nor is the Market clock
    return copy(last, keep);
  }

  function nextTurn(g) {
    var turn = g.turn + 1, clear = { turn: turn, step: 'ask', opener: null, item: null, whipped: false };
    if (g.tokens && typeof g.tokens[asker(g)] === 'number') { // the sold turn has been played
      clear.tokens = copy(g.tokens, {});
      delete clear.tokens[asker(g)];
    }
    if (turn >= g.turnsPer * g.teams) clear.phase = g.phase === 'dig1' ? 'market1' : 'lastdig';
    var n = copy(g, clear);
    return n.phase === 'lastdig' ? lastDig(n, 0) : n;
  }
  /** The Last Dig: teams take it in turn to open what is left, starting at `from`. */
  function lastDig(g, from) {
    for (var k = 0; k < g.teams; k++) {
      var t = (from + k) % g.teams;
      if (g.chests[t].length) return copy(g, { phase: 'lastdig', step: 'open', opener: t, item: null });
    }
    return copy(g, { phase: 'market2', step: 'ask', opener: null, item: null });
  }

  /** Correct or Wrong for the team answering now. */
  function answer(g, correct) {
    if (!digging(g) || (g.step !== 'ask' && g.step !== 'steal')) return g;
    var next;
    if (correct) next = copy(g, { step: 'open', opener: answering(g) });
    else if (g.step === 'ask') {
      var steal = (asker(g) + 1) % g.teams;
      if (steal === owner(g)) steal = (steal + 1) % g.teams; // nobody steals from themselves
      next = copy(g, { step: 'steal', opener: steal });
    }
    else next = nextTurn(g);
    return remember(g, next);
  }
  function holds(g, team, kind) { return g.bags[team].some(function (i) { return i.type === 'power' && i.kind === kind; }); }
  /** Teams that may use a Whip to take this steal. */
  function whippers(g) {
    if (g.step !== 'steal' || g.whipped) return [];
    var out = [];
    for (var t = 0; t < g.teams; t++) if (t !== asker(g) && t !== owner(g) && t !== g.opener && holds(g, t, 'whip')) out.push(t);
    return out;
  }
  function whip(g, team) {
    if (whippers(g).indexOf(team) < 0) return g;
    var bags = g.bags.slice(), bag = bags[team].slice();
    for (var i = 0; i < bag.length; i++) if (bag[i].kind === 'whip') { bag.splice(i, 1); break; }
    bags[team] = bag;
    return remember(g, copy(g, { bags: bags, opener: team, whipped: true }));
  }
  /** Open the chest of the team that earned it. g.item is null when the chest is empty. */
  function open(g) {
    if (g.step !== 'open') return g;
    var r = draw(g.chests, g.opener), bags = g.bags.slice();
    if (r.item) bags[g.opener] = bags[g.opener].concat([r.item]);
    return remember(g, copy(g, { chests: r.chests, bags: bags, item: r.item, step: 'shown' }));
  }
  /** Past the item on screen, or past a Market screen. Not undoable on its own: undo goes back to before the draw. */
  function next(g) {
    if (marketing(g) && g.duel) return g; // a duel on screen is settled first
    if (g.phase === 'market1') return copy(g, { phase: 'dig2', turn: 0, step: 'ask', opener: null, item: null, whipped: false, left: null });
    if (g.phase === 'market2') return startBuild(copy(g, { lost: curse(g), left: null }));
    if (g.step !== 'shown') return g;
    return g.phase === 'lastdig' ? lastDig(g, g.opener + 1) : nextTurn(g);
  }
  function coins(g, team) {
    return g.bags[team].reduce(function (sum, i) { return sum + (i.type === 'coins' ? i.n : 0); }, START_COINS + ((g.paid && g.paid[team]) || 0));
  }
  function counts(g, team) {
    var bag = g.bags[team];
    return {
      tiles: bag.filter(function (i) { return i.type === 'tile'; }).length,
      powers: bag.filter(function (i) { return i.type === 'power'; }).length,
      coins: coins(g, team),
    };
  }

  // ---------- building the relic (phase 4) ----------
  // g.build = { team, stage: 'ready' -> 'look' -> 'build' -> 'done', pieces, left, limit, results }.
  // pieces[i] = what lies in place i: { n: 1-5, turn: 0-3 quarter turns, back: false }. Times are whole tenths of a
  // second counting DOWN, so a reload carries on with what was left. g.lost[team] = seconds taken by the Curse.
  var LOOK = 150, LOOK_MORE = 100, BUILD = 600, BUILD_MORE = 150, PENALTY = 50, MIN_BUILD = 150;

  function startBuild(g) {
    return copy(g, { phase: 'build', step: 'ask', history: [], build: { team: 0, go: 1, stage: 'ready', pieces: [], locked: [], left: 0, limit: 0, results: [] } });
  }
  /** Practice: every chest is emptied into its own team's bag and building starts. */
  function skipToBuild(g) {
    return startBuild(copy(g, {
      chests: g.chests.map(function () { return []; }),
      bags: g.bags.map(function (bag, t) { return bag.concat(g.chests[t]); }),
    }));
  }
  function step(g, changes) { return copy(g, { build: copy(g.build, changes) }); }
  function lookTime(g, team) { return LOOK + (holds(g, team, 'compass') ? LOOK_MORE : 0); }
  function buildTime(g, team) {
    var lost = (g.lost && g.lost[team]) || 0;
    return Math.max(MIN_BUILD, BUILD + (holds(g, team, 'hourglass') ? BUILD_MORE : 0) - lost * 10);
  }
  /** Show the blueprint. */
  function look(g) {
    if (g.phase !== 'build' || g.build.stage !== 'ready') return g;
    return step(g, { stage: 'look', left: lookTime(g, g.build.team) });
  }
  function solved(pieces) { return correct(pieces) === TILES.length; }
  function correct(pieces) { return pieces.filter(inPlace).length; }
  function inPlace(p, i) { return p.n === i + 1 && p.turn === 0 && !p.back; }
  function resultOf(g, team) { return g.build.results.filter(function (r) { return r.team === team; })[0]; }
  /** Hide the blueprint and lay the pieces out: shuffled, turned and on either face. */
  function scramble(random) {
    var pieces = shuffle(TILES, random).map(function (n) { return { n: n, turn: Math.floor(random() * 4), back: random() < 0.5 }; });
    if (solved(pieces)) pieces.push(pieces.shift());
    return pieces;
  }
  function begin(g, random) {
    if (g.phase !== 'build' || g.build.stage !== 'look') return g;
    var limit = buildTime(g, g.build.team);
    // a second go carries on where the first one stopped, with the right pieces locked
    var before = resultOf(g, g.build.team);
    var kept = before && before.pieces && before.pieces.length ? before.pieces : null;
    var pieces = kept || scramble(random || Math.random);
    var locked = kept ? pieces.map(function (p, i) { return inPlace(p, i) ? i : -1; }).filter(function (i) { return i > -1; }) : [];
    return step(g, { stage: 'build', pieces: pieces, locked: locked, left: limit, limit: limit });
  }
  function playing(g) { return g.phase === 'build' && g.build.stage === 'build'; }
  function isLocked(g, i) { return (g.build.locked || []).indexOf(i) > -1; }
  function change(g, i, make) {
    if (!playing(g) || !g.build.pieces[i] || isLocked(g, i)) return g;
    var pieces = g.build.pieces.slice();
    pieces[i] = make(pieces[i]);
    return step(g, { pieces: pieces });
  }
  function rotate(g, i) { return change(g, i, function (p) { return { n: p.n, turn: (p.turn + 1) % 4, back: p.back }; }); }
  // left to right as the class sees it: mirroring a turned picture also reverses the turn
  function flip(g, i) { return change(g, i, function (p) { return { n: p.n, turn: (4 - p.turn) % 4, back: !p.back }; }); }
  function swap(g, i, j) {
    if (!playing(g) || i === j || !g.build.pieces[i] || !g.build.pieces[j] || isLocked(g, i) || isLocked(g, j)) return g;
    var pieces = g.build.pieces.slice(), x = pieces[i];
    pieces[i] = pieces[j];
    pieces[j] = x;
    return step(g, { pieces: pieces });
  }
  function finish(g, done) {
    var b = g.build;
    var result = { team: b.team, go: b.go || 1, done: done, time: b.limit - b.left, limit: b.limit, correct: correct(b.pieces), pieces: b.pieces };
    var others = b.results.filter(function (r) { return r.team !== b.team; });
    return step(g, { stage: 'done', results: others.concat([result]) });
  }
  /** Check: right = finished; wrong = 5 seconds off the clock, and the team keeps building. */
  function check(g) {
    if (!playing(g)) return g;
    if (solved(g.build.pieces)) return finish(g, true);
    var next = step(g, { left: Math.max(0, g.build.left - PENALTY) });
    return next.build.left ? next : finish(next, false);
  }
  /** `tenths` of a second have passed. */
  function tick(g, tenths) {
    if (g.phase !== 'build' || tenths <= 0) return g;
    var b = g.build;
    if (b.stage !== 'look' && b.stage !== 'build') return g;
    var next = step(g, { left: Math.max(0, b.left - tenths) });
    if (next.build.left) return next;
    return b.stage === 'look' ? next : finish(next, solved(next.build.pieces)); // built but not checked still counts
  }
  function nextTeam(g) {
    if (g.phase !== 'build' || g.build.stage !== 'done') return g;
    var b = g.build, go = b.go || 1, team = b.team + 1;
    if (go > 1 || team >= g.teams) {
      // every team has had a turn: the unfinished ones get one more, in team order
      var waiting = b.results.filter(function (r) { return !r.done && (r.go || 1) === 1; }).map(function (r) { return r.team; }).sort();
      if (!waiting.length) return copy(g, { phase: 'end' });
      go = 2;
      team = waiting[0];
    }
    return step(g, { team: team, go: go, stage: 'ready', pieces: [], locked: [], left: 0, limit: 0 });
  }
  /** Finished first go, then finished second go (each by the share of their own time used); then by pieces in place. */
  function ranking(results) {
    function score(r) { return r.done ? (r.go || 1) - 1 + r.time / r.limit : 10 - r.correct; }
    var order = results.slice().sort(function (a, b) { return score(a) - score(b); });
    return order.map(function (r, i) {
      var first = i;
      while (first > 0 && score(order[first - 1]) === score(r)) first--;
      return { team: r.team, go: r.go || 1, done: r.done, time: r.time, limit: r.limit, correct: r.correct, rank: first + 1 };
    });
  }

  // ---------- the Market (phase 3) ----------
  // In a Market teams trade pieces, coins and (Market 1 only) a Turn Token, and may fight one Temple Duel a game.
  // g.paid[team] = coins won or lost by trading; g.tokens[giver] = the team that answers the giver's next turn;
  // g.sold[team] / g.dueled[team] = already used; g.left = tenths of a second left in this Market.
  var MARKET_TIME = 2400, ENVOY_TIME = 600, STAKE = 3, CURSE = 3, CURSE_SECONDS = 15, PLACE_POINTS = [10, 7, 5, 3, 3], PLACE_SHEET = [5, 3, 2, 1];
  function marketing(g) { return g.phase === 'market1' || g.phase === 'market2'; }
  function marketLeft(g) { return typeof g.left === 'number' ? g.left : MARKET_TIME; }
  /** Which envoy round (0-3) the clock is in: a new student goes every minute. */
  function envoyRound(g) { return Math.min(MARKET_TIME / ENVOY_TIME - 1, Math.floor((MARKET_TIME - marketLeft(g)) / ENVOY_TIME)); }
  function marketTick(g, tenths) {
    if (!marketing(g) || tenths <= 0 || !marketLeft(g)) return g;
    return copy(g, { left: Math.max(0, marketLeft(g) - tenths) });
  }
  function tileAt(bag, tile) {
    for (var i = 0; i < bag.length; i++) if (bag[i].type === 'tile' && bag[i].relic === tile.relic && bag[i].n === tile.n) return i;
    return -1;
  }
  function pay(paid, team, amount) { paid[team] = (paid[team] || 0) + amount; }
  function side(s) { return { team: s.team, tiles: s.tiles || [], coins: s.coins || 0, turn: !!s.turn }; }
  /** Why a deal cannot happen, or null. Each side = { team, tiles: [{ relic, n }], coins, turn }. */
  function dealProblem(g, one, two) {
    if (!marketing(g)) return { why: 'closed' };
    var sides = [side(one), side(two)];
    if (sides[0].team === sides[1].team) return { why: 'same' };
    if (!sides.some(function (s) { return s.tiles.length || s.coins || s.turn; })) return { why: 'empty' };
    for (var k = 0; k < 2; k++) {
      var s = sides[k];
      for (var i = 0; i < s.tiles.length; i++) {
        if (tileAt(g.bags[s.team], s.tiles[i]) < 0) return { why: 'tile', team: s.team, tile: s.tiles[i] };
      }
      if (s.coins < 0 || s.coins > coins(g, s.team)) return { why: 'coins', team: s.team };
      if (s.turn && (g.phase !== 'market1' || (g.sold && g.sold[s.team]))) return { why: 'turn', team: s.team };
    }
    return null;
  }
  function trade(g, one, two) {
    if (dealProblem(g, one, two)) return g;
    var sides = [side(one), side(two)];
    var bags = g.bags.map(function (bag) { return bag.slice(); }), paid = copy(g.paid || {}, {}), tokens = copy(g.tokens || {}, {}), sold = copy(g.sold || {}, {});
    sides.forEach(function (s, k) {
      var to = sides[1 - k].team;
      s.tiles.forEach(function (tile) { bags[to].push(bags[s.team].splice(tileAt(bags[s.team], tile), 1)[0]); });
      pay(paid, s.team, -s.coins);
      pay(paid, to, s.coins);
      if (s.turn) { tokens[s.team] = to; sold[s.team] = true; }
    });
    return remember(g, copy(g, { bags: bags, paid: paid, tokens: tokens, sold: sold }));
  }
  /** May this team start a Temple Duel? Once a game, and it must be able to pay if it loses. */
  function canDuel(g, team) { return marketing(g) && !(g.dueled && g.dueled[team]) && coins(g, team) >= STAKE; }
  /** The challenger names a team and one of its OWN relic's numbers.
   *  -> { game, outcome: 'refused' | 'missing' (not there: the duel is used up) | 'shield' (blocked) | 'fight' } */
  function challenge(g, team, holder, n) {
    if (!canDuel(g, team) || team === holder) return { game: g, outcome: 'refused' };
    var dueled = copy(g.dueled || {}, {});
    dueled[team] = true;
    var next = copy(g, { dueled: dueled });
    if (tileAt(g.bags[holder], { relic: team, n: n }) < 0) return { game: remember(g, next), outcome: 'missing' };
    if (holds(g, holder, 'shield')) {
      var bags = g.bags.slice(), bag = bags[holder].slice();
      for (var i = 0; i < bag.length; i++) if (bag[i].kind === 'shield') { bag.splice(i, 1); break; }
      bags[holder] = bag;
      return { game: remember(g, copy(next, { bags: bags })), outcome: 'shield' };
    }
    return { game: remember(g, copy(next, { duel: { team: team, holder: holder, n: n } })), outcome: 'fight' };
  }
  /** The duel's result: the challenger takes the piece, or pays the holder. */
  function duelResult(g, won) {
    var d = g.duel;
    if (!d) return g;
    var changes = { duel: null };
    if (won) {
      var bags = g.bags.map(function (bag) { return bag.slice(); });
      bags[d.team].push(bags[d.holder].splice(tileAt(bags[d.holder], { relic: d.team, n: d.n }), 1)[0]);
      changes.bags = bags;
    } else {
      var paid = copy(g.paid || {}, {});
      pay(paid, d.team, -STAKE);
      pay(paid, d.holder, STAKE);
      changes.paid = paid;
    }
    return copy(g, changes); // Undo goes back to before the challenge
  }
  /** How many other teams' pieces a team is still holding. */
  function rivals(g, team) { return g.bags[team].filter(function (i) { return i.type === 'tile' && i.relic !== team; }).length; }
  /** Seconds each team builds shorter: 15 for every one of its pieces another team kept. */
  function curse(g) {
    var lost = {};
    g.bags.forEach(function (bag, holder) {
      bag.forEach(function (i) { if (i.type === 'tile' && i.relic !== holder) lost[i.relic] = (lost[i.relic] || 0) + CURSE_SECONDS; });
    });
    return lost;
  }
  /** Final points: place (finished) or right pieces, +1 per 3 coins, -3 per kept piece, never below 0. */
  /** What the Sheet gets: 5/3/2/1 by final place (ties share it). Nothing before the end, or if nobody scored. */
  function placePoints(g, teamIds) {
    var all = g.phase === 'end' ? scores(g) : [];
    var best = Math.max.apply(null, [0].concat(all.map(function (s) { return s.total; })));
    return teamIds.map(function (id, t) {
      var mine = all.filter(function (x) { return x.team === t; })[0];
      if (!mine || !best) return { teamId: id, points: 0 };
      var above = all.filter(function (x) { return x.total > mine.total; }).length;
      return { teamId: id, points: PLACE_SHEET[Math.min(above, PLACE_SHEET.length - 1)] };
    });
  }

  function scores(g) {
    var places = {};
    ranking((g.build && g.build.results) || []).forEach(function (r) { places[r.team] = r; });
    return g.bags.map(function (_, t) {
      var r = places[t];
      var build = !r ? 0 : r.done ? PLACE_POINTS[r.rank - 1] : r.correct;
      var money = Math.floor(coins(g, t) / 3), kept = rivals(g, t) * CURSE;
      return { team: t, build: build, coins: money, curse: kept, total: Math.max(0, build + money - kept) };
    });
  }
  /** The moves that solve a board, one tap at a time, each with the board it leaves. Pieces already right never move. */
  function fix(pieces) {
    var now = pieces.map(function (p) { return { n: p.n, turn: p.turn, back: p.back }; });
    var game = function () { return { phase: 'build', build: { stage: 'build', locked: [], pieces: now } }; };
    var steps = [];
    var add = function (kind, after, i, j) { now = after.build.pieces; steps.push({ kind: kind, i: i, j: j, pieces: now }); };
    now.forEach(function (_, i) {
      var j = now.map(function (p) { return p.n; }).indexOf(i + 1);
      if (j !== i) add('swap', swap(game(), i, j), i, j);
      if (now[i].back) add('mirror', flip(game(), i), i);
      while (now[i].turn) add('rotate', rotate(game(), i), i);
    });
    return steps;
  }
  var api = {
    fix: fix, inPlace: inPlace,
    MARKET_TIME: MARKET_TIME, STAKE: STAKE, marketing: marketing, marketLeft: marketLeft, envoyRound: envoyRound, marketTick: marketTick,
    dealProblem: dealProblem, trade: trade, canDuel: canDuel, challenge: challenge, duelResult: duelResult, rivals: rivals, curse: curse, scores: scores, placePoints: placePoints, owner: owner,
    startBuild: startBuild, skipToBuild: skipToBuild, lookTime: lookTime, buildTime: buildTime, look: look, begin: begin,
    scramble: scramble, solved: solved, correct: correct, rotate: rotate, flip: flip, swap: swap, check: check, tick: tick,
    nextTeam: nextTeam, ranking: ranking,
    TURNS: TURNS, MIN_TURNS: MIN_TURNS, MAX_TURNS: MAX_TURNS, START_COINS: START_COINS,
    newGame: newGame, asker: asker, answering: answering, answer: answer, whippers: whippers, whip: whip, open: open, next: next,
    undo: undo, coins: coins, counts: counts,
    RELICS: RELICS, POWERS: POWERS, TILES: TILES, MIN_TEAMS: MIN_TEAMS, MAX_TEAMS: MAX_TEAMS, COIN_CARD: COIN_CARD,
    rng: rng, shuffle: shuffle, deal: deal, draw: draw,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.RelicLogic = api;
})();

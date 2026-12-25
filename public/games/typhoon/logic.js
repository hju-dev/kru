/* Typhoon rules, with no screen code (tested in tests/typhoon.test.ts). Numbers come from config.json.
 *
 * A "tile" is 'p10' ... 'p100' or a special: typhoon, steal, swap, double, shield, bonus, gift.
 * Hidden tiles live only in memory: a saved game keeps the OPENED squares, and after a reload the tiles that are left
 * are shuffled again over the closed squares, so there is nothing stored for anyone to read. */
(function () {
  'use strict';

  var LEVELS = ['easy', 'regular', 'hard', 'impossible'];
  var LETTERS = 'ABCDEF';

  /** A small seeded random number generator (mulberry32), so tests get the same board every time. */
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

  // ---------- the board ----------
  /** Battleship style, row by row: A1 B1 C1 ... then A2. Letters are columns, numbers are rows. */
  function coords(size) {
    var out = [];
    for (var r = 1; r <= size; r++) for (var c = 0; c < size; c++) out.push(LETTERS.charAt(c) + r);
    return out;
  }
  /** "c4" -> { col: 2, row: 3, index } or null when it is not on this board. */
  function parseCoord(text, size) {
    var m = /^\s*([A-Fa-f])\s*([1-6])\s*$/.exec(String(text));
    if (!m) return null;
    var col = LETTERS.indexOf(m[1].toUpperCase()), row = Number(m[2]) - 1;
    return col < size && row < size ? { col: col, row: row, index: row * size + col } : null;
  }
  function bag(grid) {
    var out = [];
    Object.keys(grid.points).forEach(function (p) { for (var i = 0; i < grid.points[p]; i++) out.push('p' + p); });
    Object.keys(grid.specials).forEach(function (s) { for (var i = 0; i < grid.specials[s]; i++) out.push(s); });
    return out;
  }
  /** What is under every CLOSED square: the tiles not opened yet, shuffled over the squares not opened yet. */
  function layout(grid, opened, random) {
    var left = bag(grid);
    Object.keys(opened).forEach(function (c) {
      var i = left.indexOf(opened[c]);
      if (i >= 0) left.splice(i, 1);
    });
    var mixed = shuffle(left, random), out = {};
    coords(grid.size).filter(function (c) { return !opened[c]; }).forEach(function (c, i) { out[c] = mixed[i]; });
    return out;
  }

  // ---------- the question bank ----------
  /** Checks a value against the parts of JSON Schema draft-07 the bank schema uses. */
  function check(value, schema, at, out) {
    if (schema.enum && schema.enum.indexOf(value) < 0) out.push(at + ': "' + value + '" is not allowed');
    if (schema.type === 'string' && typeof value !== 'string') out.push(at + ': should be text');
    if (schema.type === 'integer' && !(typeof value === 'number' && value % 1 === 0)) out.push(at + ': should be a whole number');
    if (schema.type === 'array') {
      if (!Array.isArray(value)) return out.push(at + ': should be a list');
      if (schema.minItems != null && value.length < schema.minItems) out.push(at + ': needs at least ' + schema.minItems);
      if (schema.maxItems != null && value.length > schema.maxItems) out.push(at + ': at most ' + schema.maxItems);
      if (schema.items) value.forEach(function (v, i) { check(v, schema.items, at + '[' + i + ']', out); });
    }
    if (schema.type === 'object') {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return out.push(at + ': should be an object');
      (schema.required || []).forEach(function (k) { if (value[k] === undefined) out.push(at + ': "' + k + '" is missing'); });
      Object.keys(schema.properties || {}).forEach(function (k) {
        if (value[k] !== undefined) check(value[k], schema.properties[k], at + '.' + k, out);
      });
    }
    return out;
  }
  var CAPS = /\b[A-Z]{2,}\b/g;
  /** Every problem in a bank, as readable lines ([] = good). */
  function validate(bank, schema) {
    var out = check(bank, schema, 'bank', []);
    if (out.length) return out;
    var seen = {};
    bank.questions.forEach(function (q) {
      if (seen[q.id]) out.push(q.id + ': the same id twice');
      seen[q.id] = true;
      if (q.type === 'mc' && (!q.options || q.options['ABCD'.indexOf(q.answer_letter)] !== q.answer)) out.push(q.id + ': answer_letter and answer do not match');
      if (q.type === 'referent') {
        if (!q.chips || q.chips.indexOf(q.answer) < 0) out.push(q.id + ': the answer is not one of the chips');
        if ((q.prompt.match(CAPS) || []).length !== 1) out.push(q.id + ': needs exactly one ALL-CAPS pronoun');
      }
      if (q.type === 'tf' && q.answer !== 'True' && q.answer !== 'False') out.push(q.id + ': the answer is True or False');
    });
    if (bank.count !== bank.questions.length) out.push('count says ' + bank.count + ', there are ' + bank.questions.length);
    return out;
  }
  /** A referent prompt split around its pronoun, which goes back to normal case ("THEY" at the start -> "They"). */
  function pronounParts(prompt) {
    var m = new RegExp(CAPS.source).exec(prompt);
    if (!m) return [prompt, '', ''];
    var before = prompt.slice(0, m.index), word = m[0].toLowerCase();
    if (!before.trim() || /[.!?]["']?\s+$/.test(before)) word = word.charAt(0).toUpperCase() + word.slice(1);
    return [before, word, prompt.slice(m.index + m[0].length)];
  }

  // ---------- choosing questions ----------
  function on(off, level) { return !(off && off[level]); }
  /** The questions not asked yet at the levels that are switched on. */
  function remaining(questions, used, off) {
    var gone = {};
    used.forEach(function (id) { gone[id] = true; });
    return questions.filter(function (q) { return !gone[q.id] && on(off, q.difficulty); });
  }
  function counts(questions) {
    var out = {};
    LEVELS.forEach(function (l) { out[l] = questions.filter(function (q) { return q.difficulty === l; }).length; });
    return out;
  }
  /** How many more questions a board needs before it can start: one per square, plus one held back per Bonus. */
  function shortfall(questions, off, grid) {
    var need = grid.size * grid.size + (grid.specials.bonus || 0);
    return Math.max(0, need - remaining(questions, [], off).length);
  }
  /** A level at random (of the switched-on ones that still have questions), then the next question type in the
   *  rotation that this level still has, then one of those at random. null = nothing left. */
  function pick(questions, used, off, types, turn, random) {
    var left = remaining(questions, used, off);
    if (!left.length) return null;
    var levels = LEVELS.filter(function (l) { return left.some(function (q) { return q.difficulty === l; }); });
    var level = levels[Math.floor(random() * levels.length)];
    var here = left.filter(function (q) { return q.difficulty === level; });
    for (var i = 0; i < types.length; i++) {
      var type = types[(turn + i) % types.length];
      var list = here.filter(function (q) { return q.type === type; });
      if (list.length) return list[Math.floor(random() * list.length)];
    }
    return here[Math.floor(random() * here.length)];
  }
  /** Questions an ordinary turn may use: what is left, minus one held back for every Bonus still hidden. */
  function turnsLeft(questions, used, off, grid, opened) {
    var open = Object.keys(opened).filter(function (c) { return opened[c] === 'bonus'; }).length;
    var held = Math.max(0, (grid.specials.bonus || 0) - open);
    return Math.max(0, remaining(questions, used, off).length - held);
  }

  // ---------- tile effects ----------
  /** The teams a Steal, Swap or Gift can go to. [] = nothing to choose (the tile has no effect). */
  function targets(tile, scores, order, me) {
    var others = order.filter(function (id) { return id !== me; });
    var of = function (id) { return scores[id] || 0; };
    if (tile === 'steal') return others.filter(function (id) { return of(id) > 0; });
    if (tile === 'swap') return order.every(function (id) { return of(id) === of(me); }) ? [] : others;
    if (tile === 'gift') return others;
    return [];
  }
  /** Opens a tile for team `me`. `target` is the chosen team (null = Skip, or nothing to choose).
   *  game = { scores, shields, order }. Returns new scores and shields plus what happened. */
  function apply(tile, game, me, target, effects, typhoonMode) {
    var scores = Object.assign({}, game.scores), shields = Object.assign({}, game.shields);
    var of = function (id) { return scores[id] || 0; };
    var set = function (id, v) { scores[id] = Math.max(0, v); };
    var result = { kind: tile, amount: 0, blocked: false, none: false, target: target || null };
    if (tile.charAt(0) === 'p' && /^p\d+$/.test(tile)) {
      result.kind = 'points';
      result.amount = Number(tile.slice(1));
      set(me, of(me) + result.amount);
    } else if (tile === 'typhoon') {
      if (shields[me]) {
        delete shields[me];
        result.blocked = true;
      } else {
        result.amount = typhoonMode === 'all' ? of(me) : Math.floor(of(me) / 2 / 10) * 10;
        result.none = !result.amount;
        set(me, of(me) - result.amount);
      }
    } else if (tile === 'steal') {
      if (targets(tile, scores, game.order, me).indexOf(target) < 0) result.none = true;
      else if (shields[target]) {
        delete shields[target];
        result.blocked = true;
      } else {
        result.amount = Math.min(effects.steal.amount, of(target));
        set(target, of(target) - result.amount);
        set(me, of(me) + result.amount);
      }
    } else if (tile === 'swap') {
      if (targets(tile, scores, game.order, me).indexOf(target) < 0) result.none = true;
      else {
        var mine = of(me), theirs = of(target);
        result.amount = theirs - mine;
        set(me, theirs);
        set(target, mine);
      }
    } else if (tile === 'double') {
      result.amount = Math.min(effects.double.cap, of(me));
      result.none = !result.amount;
      set(me, of(me) + result.amount);
    } else if (tile === 'shield') {
      if (shields[me]) {
        result.amount = effects.shield.extraPoints;
        set(me, of(me) + result.amount);
      } else shields[me] = true;
    } else if (tile === 'lightning') {
      if (shields[me]) { delete shields[me]; result.blocked = true; }
      else { result.amount = Math.min(effects.lightning.amount, of(me)); result.none = !result.amount; set(me, of(me) - result.amount); }
    } else if (tile === 'freeze') {
      if (shields[me]) { delete shields[me]; result.blocked = true; } else result.skip = true; // the team misses its next turn
    } else if (tile === 'treasure') {
      result.amount = effects.treasure.points;
      set(me, of(me) + result.amount);
    } else if (tile === 'goagain') {
      result.again = true; // the team picks another square, no question
    } else if (tile === 'recharge') {
      var spent = POWERS.filter(function (p) { return powerUsed(game.powers, me, p); });
      if (spent.length) result.restore = spent[0]; // one power-up comes back
      else { result.amount = effects.recharge.points; set(me, of(me) + result.amount); }
    } else if (tile === 'gift') {
      if (targets(tile, scores, game.order, me).indexOf(target) < 0) result.none = true;
      else {
        result.amount = effects.gift.points;
        set(target, of(target) + result.amount);
      }
    }
    // 'bonus' changes nothing here: it asks one more question (see bonus())
    return { scores: scores, shields: shields, result: result };
  }
  /** The Bonus question: right = points, wrong = nothing. */
  function bonus(scores, me, correct, effects) {
    var out = Object.assign({}, scores);
    if (correct) out[me] = (out[me] || 0) + effects.bonus.points;
    return out;
  }

  // ---------- undo and the end ----------
  var KEPT = ['scores', 'shields', 'opened', 'used', 'q', 'rot', 'turn', 'passed', 'shown', 'step', 'pending', 'bonusQ', 'powers', 'gone', 'risk', 'skip', 'rounds', 'stats', 'ans'];
  var DEPTH = 12;
  /** Call before a ✓ or ✗ is counted. */
  function remember(history, game) {
    var snap = {};
    KEPT.forEach(function (k) { if (game[k] !== undefined) snap[k] = JSON.parse(JSON.stringify(game[k])); });
    return history.concat([snap]).slice(-DEPTH);
  }
  /** One step back: the game as it was before the last ✓ or ✗, or null when there is nothing to undo. */
  function undo(game) {
    if (!game.history || !game.history.length) return null;
    var history = game.history.slice(), snap = history.pop();
    return Object.assign({}, game, snap, { history: history });
  }
  /** A random square nobody has opened yet (the square timer's choice at 0:00), or null when the board is full. */
  function randomSquare(size, opened, r) {
    var free = coords(size).filter(function (c) { return !opened[c]; });
    return free.length ? free[Math.min(free.length - 1, Math.floor(r() * free.length))] : null;
  }
  /** Rounds completed when the turn moves `steps` places on from team number `from` (frozen teams add steps). */
  function roundsEnded(from, steps, teams) { return teams > 0 ? Math.floor((from + steps) / teams) : 0; }
  /** Best first; teams with the same score share the rank (1, 1, 3). */
  function ranking(scores, order) {
    var list = order.map(function (id) { return { id: id, points: scores[id] || 0 }; }).sort(function (a, b) { return b.points - a.points; });
    list.forEach(function (t, i) { t.rank = i && t.points === list[i - 1].points ? list[i - 1].rank : i + 1; });
    return list;
  }

  /**
   * What Kru saves for each team: points for its place, not the big game score.
   * Tied teams both get the shared place; places past the list get its last number;
   * a game where nobody has a point gives nothing.
   */
  function placePoints(scores, order, table) {
    var list = ranking(scores, order);
    var played = list.some(function (t) { return t.points > 0; });
    return list.map(function (t) { return { teamId: t.id, points: played ? table[Math.min(t.rank, table.length) - 1] : 0 }; });
  }

  // ---------- answer cards and point prizes (Henry, Dec 14) ----------
  /** The pop-up lines. Short enough for one line on the card; kind to a team that missed. */
  var LINES = {
    right: ['CORRECT!', 'NAILED IT!', 'YOU GOT IT!', 'SPOT ON!', 'YES!', 'BRILLIANT!', 'WELL DONE!', 'THAT IS IT!', 'SUPER!', 'SHARP THINKING!', 'BOOM! RIGHT!', 'PERFECT!',
      'NICE ONE!', 'TOP ANSWER!', 'SO SMART!', 'EXACTLY!', 'GREAT WORK!', 'ON FIRE!', 'AWESOME!', 'BIG BRAIN!'],
    wrong: ['NOT QUITE', 'SO CLOSE!', 'GOOD TRY!', 'OOPS!', 'NOT THIS TIME', 'NICE EFFORT!', 'ALMOST!', 'KEEP GOING!', 'NEXT ONE!', 'SHAKE IT OFF!', 'TRICKY ONE!', 'NOT YET!',
      'CHIN UP!', 'STAY IN IT!', 'BRAVE TRY!'],
    small: ['NICE!', 'POINTS!', 'KEEP IT UP!', 'GOOD PICK!', 'ON THE BOARD!', 'COOL!', 'GOT SOME!', 'EVERY BIT HELPS!', 'SWEET!', 'ROLLING!', 'NICE FIND!', 'ADD IT UP!'],
    mid: ['GREAT PICK!', 'AMAZING!', 'FANTASTIC!', 'WHAT A FIND!', 'ON A ROLL!', 'WAY TO GO!', 'SUPERSTARS!', 'LOOK AT THAT!', 'WOW, NICE!', 'MOVING UP!', 'SHINING!', 'EXCELLENT!'],
    big: ['JACKPOT!', 'LEGENDARY!', 'UNSTOPPABLE!', 'HUGE!', 'INCREDIBLE!', 'CHAMPIONS!', 'MASSIVE WIN!', 'OH WOW!', 'EPIC!', 'KINGS AND QUEENS!', 'SKY HIGH!', 'UNBELIEVABLE!'],
  };
  /** One line of a list: every line is used once before any comes back, and never the same one twice in a row.
   *  state = the caller's memory for this list ({} at first). */
  function nextLine(state, list, random) {
    if (!state.left || !state.left.length) {
      state.left = shuffle(list, random);
      if (list.length > 1 && state.left[state.left.length - 1] === state.last) state.left.unshift(state.left.pop());
    }
    state.last = state.left.pop();
    return state.last;
  }
  /** 1 to 6: the more points, the cooler the prize (under 20, 20, 30, 50, 100, 200 and up). */
  function prizeTier(amount) { return [20, 30, 50, 100, 200].filter(function (n) { return amount >= n; }).length + 1; }

  // ---------- power-ups: one of each per team per game ----------
  var POWERS = ['fifty', 'time', 'free', 'risk'];
  function powerUsed(powers, id, p) { return !!(powers && powers[id] && powers[id][p]); }
  function powerLeft(powers, id) { return POWERS.filter(function (p) { return !powerUsed(powers, id, p); }).length; }
  function usePower(powers, id, p) {
    var next = JSON.parse(JSON.stringify(powers || {}));
    next[id] = next[id] || {}; next[id][p] = true;
    return next;
  }
  /** The wrong answers 50/50 may hide: multiple choice (letters) or four or more chips. */
  function fiftyPool(q) {
    if (!q) return [];
    if (q.type === 'mc') return 'ABCD'.slice(0, q.options.length).split('').filter(function (l) { return l !== q.answer_letter; });
    if (q.type === 'referent' && q.chips.length >= 4) return q.chips.filter(function (c) { return c !== q.answer; });
    return [];
  }
  /** Two wrong answers to hide, or none when the question cannot take it. */
  function fifty(q, random) { var pool = fiftyPool(q); return pool.length >= 2 ? shuffle(pool, random).slice(0, 2) : []; }
  /** Adds (or takes away) points; a score never goes below 0. */
  function bump(scores, id, n) { var next = Object.assign({}, scores); next[id] = Math.max(0, (next[id] || 0) + n); return next; }

  // ---------- question packs (Henry, Dec 9: every Kru question pack works in Typhoon) ----------
  /** A question from a unit, the built-in sets, the Quiz Grand Prix bank or the Sheet -> a Typhoon question.
   *  A-D choices = mc (True/False = tf); no choices = said or written out loud, the answer shows on Reveal. */
  function fromPack(q, set, id, bank) {
    var ch = Array.isArray(q.choices) ? q.choices.map(String) : null;
    var tier = LEVELS.indexOf(q.tier) >= 0 ? q.tier : bank ? 'regular' : (q.double || !ch ? 'hard' : 'regular');
    var out = { id: id, skill: 'grammar', lesson: 'L1', difficulty: tier, prompt: q.quote ? q.q + ' ' + q.quote : String(q.q), set: set || '' };
    var why = [q.why, q.read_aloud ? 'Read aloud: ' + q.read_aloud : ''].filter(Boolean).join(' ');
    if (why) out.explanation = why;
    var isTf = ch && ch.length === 2 && ch.map(function (c) { return c.toLowerCase(); }).sort().join() === 'false,true';
    if (isTf) { out.type = 'tf'; out.answer = ch[q.answer].toLowerCase() === 'true' ? 'True' : 'False'; }
    else if (ch && ch.length >= 2 && ch.length <= 4) { out.type = 'mc'; out.options = ch; out.answer_letter = 'ABCD'.charAt(q.answer); out.answer = ch[q.answer]; }
    else { out.type = 'fill'; out.task = 'Say it or write it'; out.answer = ch ? String(ch[q.answer]) : String(q.answer); }
    return out;
  }
  /** The questions of one deck key (the keys Quiz Island uses: unit, unit:<set>, bank, qb-all, qb:<set>, sheet:<set>).
   *  src = { unit: {sets}, builtIn: [{name, questions}], fromSheet: [...], bank: [questions] }. */
  function deckFor(key, src) {
    var lists = [], bank = false, m;
    var all = function (sets) { return (sets || []).map(function (x) { return { set: x.name, qs: x.questions }; }); };
    var one = function (sets, name) { return all((sets || []).filter(function (x) { return x.name === name; })); };
    if (key === 'unit') lists = all(src.unit && src.unit.sets);
    else if ((m = /^unit:(.*)$/.exec(key))) lists = one(src.unit && src.unit.sets, m[1]);
    else if (key === 'bank') { lists = [{ set: '', qs: src.bank || [] }]; bank = true; }
    else if (key === 'qb-all') lists = all(src.builtIn);
    else if ((m = /^qb:(.*)$/.exec(key))) lists = one(src.builtIn, m[1]);
    else if ((m = /^sheet:(.*)$/.exec(key))) lists = one(src.fromSheet, m[1]);
    var out = [];
    lists.forEach(function (l) { (l.qs || []).forEach(function (q) { out.push(fromPack(q, l.set, key + '#' + out.length, bank)); }); });
    return out;
  }

  var api = {
    fromPack: fromPack, deckFor: deckFor, LINES: LINES, nextLine: nextLine, prizeTier: prizeTier,
    LEVELS: LEVELS, rng: rng, shuffle: shuffle, coords: coords, parseCoord: parseCoord, bag: bag, layout: layout,
    validate: validate, pronounParts: pronounParts, remaining: remaining, counts: counts, shortfall: shortfall, pick: pick, turnsLeft: turnsLeft,
    targets: targets, apply: apply, bonus: bonus, remember: remember, undo: undo, ranking: ranking, placePoints: placePoints, roundsEnded: roundsEnded, randomSquare: randomSquare,
    POWERS: POWERS, powerUsed: powerUsed, powerLeft: powerLeft, usePower: usePower, fiftyPool: fiftyPool, fifty: fifty, bump: bump,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.TyphoonLogic = api;
})();
